// 1% Club Trainer: photo → question extractor (Cloudflare Worker + Workers AI).
//
// Deploy: Cloudflare dashboard → Workers & Pages → Create → "Hello World" Worker →
// Edit code → paste this file → Deploy. Then Settings → Bindings → Add → Workers AI,
// variable name: AI. See worker/README.md.
//
// Endpoints
//   POST /extract   { image: "data:image/jpeg;base64,..." } → { ok, question: {...}, model }
//   GET  /selftest  runs a tiny vision call and reports which model/format works
//   GET  /bank      the shared question bank (data/shared.json in the GitHub repo)
//   POST /share     { code, question, image? } → commits the question (and photo) to the repo
//   POST /unshare   { code, id } → removes a question from the shared bank
//   GET  /          health check + which features are configured
//
// Shared bank setup (Settings → Variables and Secrets, type "Secret"):
//   GITHUB_TOKEN  fine-grained token, only this repo, Contents: Read and write
//   TEAM_CODE     any passphrase; players type it once in the app to be allowed to share
//   GITHUB_REPO   optional, defaults to marcus-cheah/one-percent-club-trainer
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
  'Vary': 'Origin',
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

// ── Shared bank (GitHub contents API) ──
const DEFAULT_REPO = 'marcus-cheah/one-percent-club-trainer';
const BANK_PATH = 'data/shared.json';
const BRANCH = 'main';
const b64encode = (str) => { const bytes = new TextEncoder().encode(str); let bin = ''; for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000)); return btoa(bin); };
const b64decode = (b64) => new TextDecoder().decode(Uint8Array.from(atob(b64.replace(/\s/g, '')), (c) => c.charCodeAt(0)));

function gh(env, path, init = {}) {
  const repo = env.GITHUB_REPO || DEFAULT_REPO;
  return fetch(`https://api.github.com/repos/${repo}/contents/${path}${init.method ? '' : `?ref=${BRANCH}`}`, {
    ...init,
    headers: {
      Accept: 'application/vnd.github+json', 'User-Agent': 'opc-trainer-worker', 'X-GitHub-Api-Version': '2022-11-28',
      ...(env.GITHUB_TOKEN ? { Authorization: `Bearer ${env.GITHUB_TOKEN}` } : {}),
      ...(init.body ? { 'Content-Type': 'application/json' } : {}),
    },
  });
}

async function readBank(env) {
  const r = await gh(env, BANK_PATH);
  if (r.status === 404) return { bank: { v: 1, questions: [] }, sha: null };
  if (!r.ok) throw new Error(`GitHub read failed (${r.status})`);
  const file = await r.json();
  const bank = JSON.parse(b64decode(file.content || '') || '{"v":1,"questions":[]}');
  if (!Array.isArray(bank.questions)) bank.questions = [];
  return { bank, sha: file.sha };
}

const COMMITTER = { name: '1% Club Trainer', email: 'marcus-cheah@users.noreply.github.com' };
async function putFile(env, path, contentB64, message, sha) {
  return gh(env, path, { method: 'PUT', body: JSON.stringify({ message, content: contentB64, branch: BRANCH, committer: COMMITTER, ...(sha ? { sha } : {}) }) });
}

// Read-modify-write with retry: two phones sharing at once just retries on a sha clash.
async function updateBank(env, mutate, message) {
  for (let attempt = 0; attempt < 4; attempt++) {
    const { bank, sha } = await readBank(env);
    const result = mutate(bank);
    const r = await putFile(env, BANK_PATH, b64encode(JSON.stringify(bank, null, 1) + '\n'), message, sha);
    if (r.ok) return result;
    if (r.status !== 409 && r.status !== 422) throw new Error(`GitHub write failed (${r.status}): ${(await r.text()).slice(0, 200)}`);
  }
  throw new Error('GitHub kept rejecting the update; try again in a moment');
}

const str = (v, max) => String(v ?? '').trim().slice(0, max);
function cleanShared(q, by, hasImg) {
  const a = (Array.isArray(q.a) ? q.a : [q.a]).map((x) => str(x, 200)).filter(Boolean).slice(0, 10);
  const opts = Array.isArray(q.opts) ? q.opts.map((x) => str(x, 200)).filter(Boolean).slice(0, 6) : [];
  if (!a.length) throw new Error('Question needs an answer');
  if (!str(q.q, 10) && !hasImg) throw new Error('Question needs text or a photo');
  const out = {
    id: /^[a-z0-9-]{4,40}$/i.test(q.id || '') ? q.id : 'sh-' + Date.now().toString(36),
    p: PATTERNS.includes(q.p) ? q.p : 'trick',
    t: TIERS.includes(Number(q.t)) ? Number(q.t) : 10,
    q: str(q.q, 2000), a, x: str(q.x, 2000) || 'Shared without an explanation.',
    by: str(by, 40) || 'Someone', added: new Date().toISOString().slice(0, 10),
  };
  if (opts.length >= 2) out.opts = opts;
  if (q.src && typeof q.src === 'object') out.src = { c: str(q.src.c, 4) || 'AU', w: str(q.src.w, 80), u: '' };
  return out;
}

async function handleShare(request, env, origin) {
  if (!env.GITHUB_TOKEN || !env.TEAM_CODE) return json({ ok: false, error: 'Sharing is not set up on the Worker yet (needs GITHUB_TOKEN and TEAM_CODE secrets).' }, 501, origin);
  if (origin && !ALLOWED_ORIGINS.includes(origin)) return json({ ok: false, error: 'Origin not allowed' }, 403, origin);
  let body;
  try { body = await request.json(); } catch { return json({ ok: false, error: 'Send JSON' }, 400, origin); }
  if (str(body?.code, 200) !== env.TEAM_CODE) return json({ ok: false, error: 'Wrong team code' }, 401, origin);
  const path = new URL(request.url).pathname;
  try {
    if (path === '/unshare') {
      const id = str(body.id, 40);
      const removed = await updateBank(env, (bank) => {
        const before = bank.questions.length;
        bank.questions = bank.questions.filter((q) => q.id !== id);
        return before - bank.questions.length;
      }, `Unshare question ${id}`);
      return json({ ok: true, removed }, 200, origin);
    }
    const q = cleanShared(body.question || {}, body.by, !!body.image);
    const img = body.image;
    if (img) {
      if (typeof img !== 'string' || !/^data:image\/(jpeg|png|webp);base64,/.test(img)) return json({ ok: false, error: 'image must be a JPEG/PNG data URL' }, 400, origin);
      if (img.length > 2_000_000) return json({ ok: false, error: 'Photo too large to share' }, 413, origin);
    }
    const label = (q.q || 'photo question').split('\n')[0].slice(0, 50);
    let dup = false;
    const existing = (await readBank(env)).bank.questions.find((x) => x.id === q.id);
    if (existing) { if (existing.q === q.q) dup = true; else q.id += '-' + Math.random().toString(36).slice(2, 6); }
    if (dup) return json({ ok: true, id: q.id, duplicate: true }, 200, origin);
    if (img) {
      const ext = img.slice(11, img.indexOf(';')).replace('jpeg', 'jpg');
      const imgPath = `data/img/${q.id}.${ext}`;
      const r = await putFile(env, imgPath, img.split(',')[1], `Photo for shared question ${q.id}`);
      if (!r.ok && r.status !== 422) throw new Error(`GitHub photo upload failed (${r.status})`);
      q.img = imgPath;
    }
    await updateBank(env, (bank) => { bank.questions.push(q); }, `Shared question (${q.by}): ${label}`);
    return json({ ok: true, id: q.id, question: q }, 200, origin);
  } catch (e) {
    return json({ ok: false, error: String(e.message || e) }, 502, origin);
  }
}

export default {
  async fetch(request, env) {
    const origin = request.headers.get('Origin') || '';
    const url = new URL(request.url);
    if (request.method === 'OPTIONS') return new Response(null, { headers: cors(origin) });

    if (request.method === 'GET' && url.pathname === '/bank') {
      try {
        const { bank } = await readBank(env);
        return new Response(JSON.stringify(bank), { headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store', ...cors(origin) } });
      } catch (e) {
        return json({ ok: false, error: String(e.message || e) }, 502, origin);
      }
    }
    if (request.method === 'POST' && (url.pathname === '/share' || url.pathname === '/unshare')) return handleShare(request, env, origin);

    if ((url.pathname === '/extract' || url.pathname === '/selftest') && !env.AI) {
      return json({ ok: false, error: 'Workers AI binding "AI" is missing. Add it under Settings → Bindings.' }, 500, origin);
    }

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

    return json({
      ok: true, service: '1% Club Trainer photo import + shared bank',
      endpoints: ['POST /extract', 'GET /selftest', 'GET /bank', 'POST /share', 'POST /unshare'],
      configured: { photoImport: !!env.AI, sharing: !!(env.GITHUB_TOKEN && env.TEAM_CODE) },
    }, 200, origin);
  },
};
