// 1% Club Trainer: photo → question extractor (Cloudflare Worker + Workers AI).
//
// Deploy: Cloudflare dashboard → Workers & Pages → Create → "Hello World" Worker →
// Edit code → paste this file → Deploy. Then Settings → Bindings → Add → Workers AI,
// variable name: AI. See worker/README.md.
//
// Endpoints
//   POST /extract   { image: "data:image/jpeg;base64,..." } → { ok, question: {...}, model }
//   GET  /selftest  runs a tiny vision call and reports which model/format works
//   GET  /          health check
//
// To swap to Claude later: implement callClaude() with an ANTHROPIC_API_KEY secret
// and put it first in ATTEMPTS. The app doesn't need to change.

const ALLOWED_ORIGINS = [
  'https://marcus-cheah.github.io',
  'http://localhost:8000',
  'http://127.0.0.1:8000',
];

const PATTERNS = ['seq', 'letters', 'words', 'maths', 'logic', 'visual', 'time', 'codes', 'trick'];
const TIERS = [90, 80, 70, 60, 50, 45, 40, 35, 30, 25, 20, 15, 10, 5, 1];

const PROMPT = `You are reading a photo of a question from the TV quiz show "The 1% Club" (logic and common-sense puzzles).
Extract it and reply with ONLY a JSON object, no other text:
{
  "question": "the full question text exactly as shown, including any sequence, grid or list (use \\n for line breaks)",
  "options": ["only if it is multiple choice, otherwise an empty array"],
  "answer": "the answer if it is shown on screen; otherwise your best solution",
  "answerShown": true or false (true only if the answer is visible in the photo),
  "explanation": "one or two sentences explaining the logic/trick",
  "pattern": one of ${JSON.stringify(PATTERNS)} (seq = number sequences, letters = letter patterns, words = wordplay, maths = maths traps, logic = deduction, visual = shapes/pictures, time = dates/clocks, codes = ciphers, trick = read-the-question traps),
  "tier": the percentage shown on screen if visible (one of ${JSON.stringify(TIERS)}), else your estimate,
  "needsImage": true if the question cannot be understood from the text alone (it depends on a picture)
}`;

const cors = (origin) => ({
  'Access-Control-Allow-Origin': ALLOWED_ORIGINS.includes(origin) ? origin : ALLOWED_ORIGINS[0],
  'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type',
  'Access-Control-Max-Age': '86400',
});

const json = (data, status, origin) =>
  new Response(JSON.stringify(data), { status, headers: { 'Content-Type': 'application/json', ...cors(origin) } });

function dataUrlToBytes(dataUrl) {
  const b64 = dataUrl.split(',')[1] || '';
  const bin = atob(b64);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return bytes;
}

function textOf(result) {
  if (!result) return '';
  if (typeof result === 'string') return result;
  if (typeof result.response === 'string') return result.response;
  if (result.response && typeof result.response === 'object') return JSON.stringify(result.response);
  if (result.choices?.[0]?.message?.content) return result.choices[0].message.content;
  return JSON.stringify(result);
}

function parseJson(text) {
  const start = text.indexOf('{'), end = text.lastIndexOf('}');
  if (start < 0 || end <= start) throw new Error('Model did not return JSON: ' + text.slice(0, 200));
  return JSON.parse(text.slice(start, end + 1));
}

function clean(q) {
  const tier = TIERS.includes(Number(q.tier)) ? Number(q.tier)
    : TIERS.reduce((best, t) => (Math.abs(t - Number(q.tier || 10)) < Math.abs(best - Number(q.tier || 10)) ? t : best), 10);
  return {
    question: String(q.question || '').replace(/\\n/g, '\n').trim(), // models sometimes double-escape line breaks
    options: Array.isArray(q.options) ? q.options.map(String).filter(Boolean).slice(0, 6) : [],
    answer: String(q.answer ?? '').trim(),
    answerShown: !!q.answerShown,
    explanation: String(q.explanation || '').trim(),
    pattern: PATTERNS.includes(q.pattern) ? q.pattern : 'trick',
    tier,
    needsImage: !!q.needsImage,
  };
}

// Each attempt = one model + one input format. The first one that returns text wins.
const SCOUT = '@cf/meta/llama-4-scout-17b-16e-instruct';
const LLAMA32 = '@cf/meta/llama-3.2-11b-vision-instruct';
const ATTEMPTS = [
  {
    name: 'llama-4-scout (messages + image_url)',
    run: (env, img, prompt) => env.AI.run(SCOUT, {
      messages: [{ role: 'user', content: [{ type: 'text', text: prompt }, { type: 'image_url', image_url: { url: img } }] }],
      max_tokens: 1024, temperature: 0.1,
    }),
  },
  {
    name: 'llama-3.2-vision (messages + image_url)',
    license: LLAMA32,
    run: (env, img, prompt) => env.AI.run(LLAMA32, {
      messages: [{ role: 'user', content: [{ type: 'text', text: prompt }, { type: 'image_url', image_url: { url: img } }] }],
      max_tokens: 1024, temperature: 0.1,
    }),
  },
  {
    name: 'llama-3.2-vision (prompt + image bytes)',
    license: LLAMA32,
    run: (env, img, prompt) => env.AI.run(LLAMA32, { prompt, image: [...dataUrlToBytes(img)], max_tokens: 1024, temperature: 0.1 }),
  },
];

async function runVision(env, img, prompt) {
  const errors = [];
  for (const a of ATTEMPTS) {
    try {
      let res;
      try {
        res = await a.run(env, img, prompt);
      } catch (e) {
        // Meta's Llama 3.2 needs a one-time licence acceptance per account.
        if (a.license && /agree|licen[cs]e/i.test(String(e?.message || e))) {
          await env.AI.run(a.license, { prompt: 'agree' });
          res = await a.run(env, img, prompt);
        } else throw e;
      }
      const text = textOf(res);
      if (text && text.trim()) return { text, model: a.name, errors };
      errors.push(`${a.name}: empty response`);
    } catch (e) {
      errors.push(`${a.name}: ${String(e?.message || e).slice(0, 300)}`);
    }
  }
  throw new Error('All vision attempts failed. ' + errors.join(' | '));
}

// 32×32 red PNG for the self-test.
const TEST_IMG = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAACAAAAAgCAIAAAD8GO2jAAAAK0lEQVR4nO3NQQEAAATAQGTQP5kwSvC7BdjldMdn9XoHAAAAAAAAAAAAhy3gIwFE6inHLwAAAABJRU5ErkJggg==';

export default {
  async fetch(request, env) {
    const origin = request.headers.get('Origin') || '';
    const url = new URL(request.url);
    if (request.method === 'OPTIONS') return new Response(null, { headers: cors(origin) });
    if (!env.AI) return json({ ok: false, error: 'Workers AI binding "AI" is missing. Add it under Settings → Bindings.' }, 500, origin);

    if (request.method === 'GET' && url.pathname === '/selftest') {
      try {
        const r = await runVision(env, TEST_IMG, 'What colour is this image? Reply with one word.');
        return json({ ok: true, model: r.model, reply: r.text.slice(0, 100), skipped: r.errors }, 200, origin);
      } catch (e) {
        return json({ ok: false, error: String(e.message || e) }, 500, origin);
      }
    }

    if (request.method === 'POST' && url.pathname === '/extract') {
      // Browsers always send Origin; block other sites from using your free quota.
      if (origin && !ALLOWED_ORIGINS.includes(origin)) return json({ ok: false, error: 'Origin not allowed' }, 403, origin);
      let body;
      try { body = await request.json(); } catch { return json({ ok: false, error: 'Send JSON: { image: dataURL }' }, 400, origin); }
      const img = body?.image;
      if (typeof img !== 'string' || !img.startsWith('data:image/')) return json({ ok: false, error: 'image must be a data:image/... URL' }, 400, origin);
      if (img.length > 2_500_000) return json({ ok: false, error: 'Image too large; resize to under ~1.8 MB' }, 413, origin);
      try {
        const r = await runVision(env, img, PROMPT);
        return json({ ok: true, model: r.model, question: clean(parseJson(r.text)) }, 200, origin);
      } catch (e) {
        return json({ ok: false, error: String(e.message || e) }, 502, origin);
      }
    }

    return json({ ok: true, service: '1% Club Trainer photo import', endpoints: ['POST /extract', 'GET /selftest'] }, 200, origin);
  },
};
