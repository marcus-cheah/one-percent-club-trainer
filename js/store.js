// Local persistence + adaptive question selection, with per-player progress.
import { QUESTIONS, TIERS } from './questions.js';
import { PATTERNS } from './patterns.js';

const KEY = 'opc-trainer-v2';
const LEGACY_KEY = 'opc-trainer-v1';
const LOG_CAP = 5000;
const DEFAULT_PLAYERS = ['Marcus', 'Eunice'];
export const DEFAULT_IMPORT_URL = 'https://opc-photo-import.marcus332338.workers.dev';

const newPlayer = () => ({
  q: {},          // per-question: { seen, correct, box, lastOk, lastAt }
  skill: {},      // per-pattern: float index into TIERS (0 = 90%, 14 = 1%)
  log: [],        // { d, id, p, t, ok, ms, mode }
  daily: { lastDate: null, streak: 0, best: 0, scores: {}, sets: {} },
  show: { runs: [] }, // official results only: { date, reached, prize, won, how }
  hard: {},       // hard-practice cycle queues: { [filterKey]: [remaining ids] }
});

// Settings are per device (sound, timer, show date); progress is per player.
const defaultState = () => ({
  v: 2,
  settings: { sound: true, haptics: true, showDate: '2027-01-31', timer: 30, drillTimer: true, readOut: true, importUrl: DEFAULT_IMPORT_URL, teamCode: '', autoShare: true },
  players: Object.fromEntries(DEFAULT_PLAYERS.map((n) => [n, newPlayer()])),
  order: [...DEFAULT_PLAYERS],
  current: null,
});

let state = load();

function hydratePlayer(p) {
  const d = newPlayer();
  return { ...d, ...p, daily: { ...d.daily, ...(p.daily || {}) }, show: { ...d.show, ...(p.show || {}) }, hard: { ...(p.hard || {}) } };
}

function fromRaw(s) {
  const d = defaultState();
  if (s.v === 1) {
    // Migrate single-player v1 data to Marcus.
    const { settings: st, q, skill, log, daily, show } = s;
    d.settings = { ...d.settings, ...st };
    d.players.Marcus = hydratePlayer({ q, skill, log, daily, show });
    return d;
  }
  const players = Object.fromEntries(Object.entries(s.players || {}).map(([n, p]) => [n, hydratePlayer(p)]));
  const order = (s.order || Object.keys(players)).filter((n) => players[n]);
  return { ...d, ...s, settings: { ...d.settings, ...s.settings }, players, order, current: players[s.current] ? s.current : null };
}

function load() {
  try {
    const raw = localStorage.getItem(KEY) || localStorage.getItem(LEGACY_KEY);
    return raw ? fromRaw(JSON.parse(raw)) : defaultState();
  } catch {
    return defaultState();
  }
}

export function save() { localStorage.setItem(KEY, JSON.stringify(state)); }
if (!state.settings.importUrl) state.settings.importUrl = DEFAULT_IMPORT_URL; // older saves stored ''
save();

const P = () => state.players[state.current];
export function getState() { return state; }
export function me() { return P(); }
export function settings() { return state.settings; }
export function setSetting(k, v) { state.settings[k] = v; save(); }

// ── Players ──
export function players() { return state.order; }
export function currentPlayer() { return state.current; }
export function setPlayer(name) { if (state.players[name]) { state.current = name; save(); } }
export function addPlayer(raw) {
  const name = String(raw || '').trim().slice(0, 20);
  if (!name) throw new Error('Enter a name');
  if (Object.keys(state.players).some((n) => n.toLowerCase() === name.toLowerCase())) throw new Error(`${name} already exists`);
  state.players[name] = newPlayer();
  state.order.push(name);
  save();
  return name;
}
export function removePlayer(name) {
  delete state.players[name];
  state.order = state.order.filter((n) => n !== name);
  if (state.current === name) state.current = null;
  save();
}
export function resetPlayer(name) { state.players[name] = newPlayer(); save(); }

// ── Imported questions (device-wide, shared by all players; kept in their own key because photos are big) ──
const CUSTOM_KEY = 'opc-custom-v1';
function loadCustom() {
  try { return JSON.parse(localStorage.getItem(CUSTOM_KEY) || '[]'); } catch { return []; }
}
let custom = loadCustom();
QUESTIONS.push(...custom); // imported questions join every mode's pool
function saveCustom() {
  try { localStorage.setItem(CUSTOM_KEY, JSON.stringify(custom)); }
  catch { throw new Error('Phone storage is full. Delete some imported questions or untick "keep photo".'); }
}
export function customQuestions() { return custom; }
export function addCustom(q) {
  const item = { ...q, id: 'my-' + Date.now().toString(36), mine: true };
  custom.push(item);
  try { saveCustom(); } catch (e) { custom.pop(); throw e; }
  QUESTIONS.push(item);
  return item;
}
export function deleteCustom(id) {
  custom = custom.filter((q) => q.id !== id);
  saveCustom();
  const i = QUESTIONS.findIndex((q) => q.id === id);
  if (i >= 0) QUESTIONS.splice(i, 1);
}

// ── Shared bank: questions any device has shared via the Worker → GitHub repo ──
const SHARED_KEY = 'opc-shared-v1';
const SHARED_META_KEY = 'opc-shared-meta-v1';
function loadShared() {
  try { return JSON.parse(localStorage.getItem(SHARED_KEY) || '[]'); } catch { return []; }
}
let shared = [];
let sharedMeta = (() => { try { return JSON.parse(localStorage.getItem(SHARED_META_KEY) || '{}'); } catch { return {}; } })();
function applyShared(list) {
  // Drop the previous shared copies from the pool, then add the new ones (skipping any we hold locally).
  for (let i = QUESTIONS.length - 1; i >= 0; i--) if (QUESTIONS[i].shared) QUESTIONS.splice(i, 1);
  const local = new Set(custom.flatMap((q) => [q.id, q.sharedId].filter(Boolean)));
  const builtIn = new Set(QUESTIONS.map((q) => q.id));
  shared = list
    .filter((q) => q && q.id && Array.isArray(q.a) && q.a.length && !local.has(q.id) && !builtIn.has(q.id))
    .map((q) => ({ ...q, shared: true }));
  QUESTIONS.push(...shared);
}
applyShared(loadShared());

export function sharedQuestions() { return shared; }
export function sharedInfo() { return { count: shared.length, syncedAt: sharedMeta.syncedAt || null }; }
export function canShare() { return !!(state.settings.importUrl && state.settings.teamCode); }
const workerBase = () => (state.settings.importUrl || '').replace(/\/+$/, '').replace(/\/extract$/, '');

// Pull the latest shared bank: Worker first (fresh from GitHub), then the Pages copy (works offline via the SW cache).
export async function syncShared({ maxAgeMs = 0 } = {}) {
  if (maxAgeMs && sharedMeta.syncedAt && Date.now() - sharedMeta.syncedAt < maxAgeMs) return { skipped: true, count: shared.length };
  const before = new Set(shared.map((q) => q.id));
  let bank = null, from = '';
  const base = workerBase();
  if (base) {
    try {
      const r = await fetch(base + '/bank', { cache: 'no-store' });
      if (r.ok) { bank = await r.json(); from = 'live'; }
    } catch { /* offline or Worker down: fall back below */ }
  }
  if (!bank) {
    const r = await fetch('data/shared.json', { cache: 'no-store' });
    if (!r.ok) throw new Error('Could not load the shared bank');
    bank = await r.json(); from = 'cached';
  }
  const list = Array.isArray(bank.questions) ? bank.questions : [];
  applyShared(list);
  localStorage.setItem(SHARED_KEY, JSON.stringify(list));
  sharedMeta = { syncedAt: Date.now(), from };
  localStorage.setItem(SHARED_META_KEY, JSON.stringify(sharedMeta));
  const added = shared.filter((q) => !before.has(q.id)).length;
  return { count: shared.length, added, from };
}

async function post(path, body) {
  const base = workerBase();
  if (!base) throw new Error('Add the Worker URL in Settings first');
  let r;
  try {
    r = await fetch(base + path, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ code: state.settings.teamCode || '', ...body }) });
  } catch { throw new Error('No connection. Try sharing again when you are online'); }
  const data = await r.json().catch(() => ({}));
  if (!r.ok || !data.ok) throw new Error(data.error || `Share failed (${r.status})`);
  return data;
}

// Share one of this device's questions with every device.
export async function shareCustom(id) {
  const q = custom.find((x) => x.id === id);
  if (!q) throw new Error('Question not found');
  const { img, mine, sharedAt, ...rest } = q;
  const data = await post('/share', { question: rest, image: img && img.startsWith('data:') ? img : undefined, by: state.current || 'Someone' });
  q.sharedAt = new Date().toISOString().slice(0, 10);
  if (data.id && data.id !== q.id) q.sharedId = data.id;
  saveCustom();
  return data;
}
export async function unshare(id) {
  const data = await post('/unshare', { id });
  const q = custom.find((x) => x.id === id || x.sharedId === id);
  if (q) { delete q.sharedAt; delete q.sharedId; saveCustom(); }
  applyShared(shared.filter((x) => x.id !== id));
  localStorage.setItem(SHARED_KEY, JSON.stringify(shared));
  return data;
}

export function exportData() { return JSON.stringify({ ...state, custom }, null, 2); }
export function importData(json) {
  const s = JSON.parse(json);
  if (!s || (s.v !== 1 && s.v !== 2)) throw new Error('Not a valid backup file');
  if (Array.isArray(s.custom)) {
    const have = new Set(custom.map((q) => q.id));
    const incoming = s.custom.filter((q) => q && q.id && !have.has(q.id));
    custom.push(...incoming); saveCustom(); QUESTIONS.push(...incoming);
  }
  delete s.custom;
  state = fromRaw(s);
  save();
}

// ── Dates (local time, so "today" matches the phone in AEST/AEDT) ──
export function todayStr(d = new Date()) {
  const p = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}
export function daysBetween(a, b) {
  const da = new Date(a + 'T00:00:00'), db = new Date(b + 'T00:00:00');
  return Math.round((db - da) / 86400000);
}

// ── Answer checking ──
const norm = (s) => String(s).toLowerCase().trim().replace(/^(the|a|an)\s+/, '').replace(/[^a-z0-9.]/g, '');
export function isCorrect(question, given) {
  if (question.opts) return given === question.a[0];
  const g = norm(given);
  return g.length > 0 && question.a.some((ans) => norm(ans) === g);
}

// ── Recording results ──
export function record(question, ok, ms, mode) {
  const pl = P();
  const r = pl.q[question.id] || { seen: 0, correct: 0, box: 0 };
  r.seen += 1;
  if (ok) { r.correct += 1; r.box = Math.min(r.box + 1, 5); } else { r.box = 0; }
  r.lastOk = ok; r.lastAt = Date.now();
  pl.q[question.id] = r;

  const sk = pl.skill[question.p] ?? 2;
  const qi = TIERS.indexOf(question.t);
  // Correct on a hard Q pushes skill up more; a miss on an easy Q drops it more.
  const delta = ok ? 0.35 + Math.max(0, qi - sk) * 0.15 : -0.6 - Math.max(0, sk - qi) * 0.15;
  pl.skill[question.p] = Math.max(0, Math.min(TIERS.length - 1, sk + delta));

  pl.log.push({ d: todayStr(), id: question.id, p: question.p, t: question.t, ok, ms, mode });
  if (pl.log.length > LOG_CAP) pl.log.splice(0, pl.log.length - LOG_CAP);
  save();
}

export function patternStats(pid) {
  const pl = P();
  const entries = pl.log.filter((l) => l.p === pid);
  const correct = entries.filter((l) => l.ok).length;
  return {
    answered: entries.length,
    acc: entries.length ? correct / entries.length : null,
    skillTier: TIERS[Math.round(pl.skill[pid] ?? 2)],
  };
}

// ── Adaptive selection ──
function weightFor(q) {
  const pl = P();
  const sk = pl.skill[q.p] ?? 2;
  const qi = TIERS.indexOf(q.t);
  // Aim slightly above current skill (stretch zone).
  const dist = Math.abs(qi - (sk + 1));
  let w = 1 / (1 + dist * dist * 0.5);
  const r = pl.q[q.id];
  if (!r) w *= 1.6;                       // unseen
  else if (r.lastOk === false) w *= 3;    // recently missed → spaced repetition
  else w *= 1 / (1 + r.box * 0.8);        // mastered → rarer
  const ps = patternStats(q.p);
  if (ps.acc !== null) w *= 1.6 - ps.acc; // weaker patterns more often
  return w;
}

export function mulberry32(seed) {
  return function () {
    seed |= 0; seed = (seed + 0x6D2B79F5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function pickAdaptive(n, { patterns = null, rand = Math.random } = {}) {
  let pool = QUESTIONS.filter((q) => !patterns || patterns.includes(q.p));
  const out = [];
  while (out.length < n && pool.length) {
    const weights = pool.map(weightFor);
    const total = weights.reduce((a, b) => a + b, 0);
    let x = rand() * total, i = 0;
    while (x > weights[i] && i < pool.length - 1) { x -= weights[i]; i++; }
    out.push(pool[i]);
    pool = pool.filter((_, j) => j !== i);
  }
  return out;
}

// ── Hard practice: cycle through every question at or below a tier, no repeats until all seen ──
export const HARD_FILTERS = [
  { key: '1', label: '1% only', test: (q) => q.t <= 1 },
  { key: '5', label: '5% & 1%', test: (q) => q.t <= 5 },
  { key: '10', label: '10% & below', test: (q) => q.t <= 10 },
  { key: 'real', label: '📺 Seen on TV', test: (q) => !!q.src },
];
export function hardPool(f) { return QUESTIONS.filter(f.test); }
function shuffle(arr) {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
}
export function hardProgress(key) {
  const f = HARD_FILTERS.find((x) => x.key === key);
  const total = hardPool(f).length;
  const valid = new Set(hardPool(f).map((q) => q.id));
  const left = (P().hard[key] || []).filter((id) => valid.has(id)).length;
  return { total, done: left ? total - left : 0 };
}
export function nextHardBatch(key, n = 10) {
  const f = HARD_FILTERS.find((x) => x.key === key);
  const pool = hardPool(f);
  const valid = new Set(pool.map((q) => q.id));
  let queue = (P().hard[key] || []).filter((id) => valid.has(id));
  if (!queue.length) queue = shuffle(pool.map((q) => q.id)); // new cycle
  const batch = queue.slice(0, n);
  P().hard[key] = queue.slice(n);
  save();
  return batch.map((id) => QUESTIONS.find((q) => q.id === id));
}

// ── Daily challenge ──
export function dailySet() {
  const d = todayStr(), daily = P().daily;
  if (!daily.sets[d]) {
    // Seed with the date + player name so each player gets their own adaptive set.
    const seed = Number(d.replace(/-/g, '')) + [...state.current].reduce((a, c) => a + c.charCodeAt(0), 0);
    daily.sets = { [d]: pickAdaptive(10, { rand: mulberry32(seed) }).map((q) => q.id) };
    save();
  }
  return daily.sets[d].map((id) => QUESTIONS.find((q) => q.id === id)).filter(Boolean);
}
export function dailyDone() { return P().daily.scores[todayStr()] !== undefined; }
export function completeDaily(score) {
  const d = todayStr(), daily = P().daily;
  if (daily.scores[d] !== undefined) return;
  daily.scores[d] = score;
  const gap = daily.lastDate ? daysBetween(daily.lastDate, d) : null;
  daily.streak = gap === 1 ? daily.streak + 1 : 1;
  daily.best = Math.max(daily.best, daily.streak);
  daily.lastDate = d;
  save();
}
export function currentStreak() {
  const { lastDate, streak } = P().daily;
  if (!lastDate) return 0;
  return daysBetween(lastDate, todayStr()) <= 1 ? streak : 0;
}

// ── Show runs (official result only; practice continuation is not a new run) ──
export function recordShowRun(run) { P().show.runs.push({ ...run, date: todayStr() }); save(); }

export function questionsForShowLevel(level, usedIds) {
  const pl = P();
  const unused = QUESTIONS.filter((q) => !usedIds.has(q.id));
  const leastSeen = (arr) => {
    const min = Math.min(...arr.map((q) => pl.q[q.id]?.seen || 0));
    const c = arr.filter((q) => (pl.q[q.id]?.seen || 0) === min);
    return c[Math.floor(Math.random() * c.length)];
  };
  const exact = unused.filter((q) => q.t === level);
  if (exact.length) return leastSeen(exact);
  const li = TIERS.indexOf(level);
  for (let d = 1; d < TIERS.length; d++) {
    const near = unused.filter((q) => Math.abs(TIERS.indexOf(q.t) - li) === d);
    if (near.length) return leastSeen(near);
  }
  return null;
}

export { PATTERNS, QUESTIONS, TIERS };
