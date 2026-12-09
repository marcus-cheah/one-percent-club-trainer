// Local persistence + adaptive question selection.
import { QUESTIONS, TIERS } from './questions.js';
import { PATTERNS } from './patterns.js';

const KEY = 'opc-trainer-v1';
const LOG_CAP = 5000;

const defaultState = () => ({
  v: 1,
  settings: { sound: true, haptics: true, showDate: '2027-01-31', timer: 30, drillTimer: true },
  q: {},          // per-question: { seen, correct, box, lastOk, lastAt }
  skill: {},      // per-pattern: float index into TIERS (0 = 90%, 14 = 1%)
  log: [],        // { d, id, p, t, ok, ms, mode }
  daily: { lastDate: null, streak: 0, best: 0, scores: {}, sets: {} },
  show: { runs: [] },
});

let state = load();

function load() {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return defaultState();
    const s = JSON.parse(raw);
    const d = defaultState();
    return { ...d, ...s, settings: { ...d.settings, ...s.settings }, daily: { ...d.daily, ...s.daily }, show: { ...d.show, ...s.show } };
  } catch {
    return defaultState();
  }
}

export function save() { localStorage.setItem(KEY, JSON.stringify(state)); }
export function getState() { return state; }
export function settings() { return state.settings; }
export function setSetting(k, v) { state.settings[k] = v; save(); }

export function exportData() { return JSON.stringify(state, null, 2); }
export function importData(json) {
  const s = JSON.parse(json);
  if (!s || s.v !== 1) throw new Error('Not a valid backup file');
  state = { ...defaultState(), ...s };
  save();
}
export function resetAll() { state = defaultState(); save(); }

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
  const r = state.q[question.id] || { seen: 0, correct: 0, box: 0 };
  r.seen += 1;
  if (ok) { r.correct += 1; r.box = Math.min(r.box + 1, 5); } else { r.box = 0; }
  r.lastOk = ok; r.lastAt = Date.now();
  state.q[question.id] = r;

  const sk = state.skill[question.p] ?? 2;
  const qi = TIERS.indexOf(question.t);
  // Correct on a hard Q pushes skill up more; a miss on an easy Q drops it more.
  const delta = ok ? 0.35 + Math.max(0, qi - sk) * 0.15 : -0.6 - Math.max(0, sk - qi) * 0.15;
  state.skill[question.p] = Math.max(0, Math.min(TIERS.length - 1, sk + delta));

  state.log.push({ d: todayStr(), id: question.id, p: question.p, t: question.t, ok, ms, mode });
  if (state.log.length > LOG_CAP) state.log.splice(0, state.log.length - LOG_CAP);
  save();
}

export function patternStats(pid) {
  const entries = state.log.filter((l) => l.p === pid);
  const correct = entries.filter((l) => l.ok).length;
  return {
    answered: entries.length,
    acc: entries.length ? correct / entries.length : null,
    skillTier: TIERS[Math.round(state.skill[pid] ?? 2)],
  };
}

// ── Adaptive selection ──
function weightFor(q) {
  const sk = state.skill[q.p] ?? 2;
  const qi = TIERS.indexOf(q.t);
  // Aim slightly above current skill (stretch zone).
  const dist = Math.abs(qi - (sk + 1));
  let w = 1 / (1 + dist * dist * 0.5);
  const r = state.q[q.id];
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

// ── Daily challenge ──
export function dailySet() {
  const d = todayStr();
  if (!state.daily.sets[d]) {
    const seed = Number(d.replace(/-/g, ''));
    state.daily.sets = { [d]: pickAdaptive(10, { rand: mulberry32(seed) }).map((q) => q.id) };
    save();
  }
  return state.daily.sets[d].map((id) => QUESTIONS.find((q) => q.id === id)).filter(Boolean);
}
export function dailyDone() { return state.daily.scores[todayStr()] !== undefined; }
export function completeDaily(score) {
  const d = todayStr();
  if (state.daily.scores[d] !== undefined) return;
  state.daily.scores[d] = score;
  const gap = state.daily.lastDate ? daysBetween(state.daily.lastDate, d) : null;
  state.daily.streak = gap === 1 ? state.daily.streak + 1 : 1;
  state.daily.best = Math.max(state.daily.best, state.daily.streak);
  state.daily.lastDate = d;
  save();
}
export function currentStreak() {
  const { lastDate, streak } = state.daily;
  if (!lastDate) return 0;
  return daysBetween(lastDate, todayStr()) <= 1 ? streak : 0;
}

// ── Show runs ──
export function recordShowRun(run) { state.show.runs.push({ ...run, date: todayStr() }); save(); }

export function questionsForShowLevel(level, usedIds) {
  const unused = QUESTIONS.filter((q) => !usedIds.has(q.id));
  const leastSeen = (arr) => {
    const min = Math.min(...arr.map((q) => state.q[q.id]?.seen || 0));
    const c = arr.filter((q) => (state.q[q.id]?.seen || 0) === min);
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
