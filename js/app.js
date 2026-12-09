import * as S from './store.js';
import { sfx, buzz, confetti } from './fx.js';
import { GENERAL_STRATEGY, HARD_END } from './patterns.js';
import { GENERATORS, generateSet, generateForTier, generate } from './generators.js';
import { icon, tierRing, avatar } from './icons.js';

const { PATTERNS, QUESTIONS, TIERS } = S;
const app = document.getElementById('app');
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const pat = (id) => PATTERNS.find((p) => p.id === id);
const money = (n) => '$' + Math.round(n).toLocaleString('en-AU');
const pct = (x) => (x === null || x === undefined ? '–' : Math.round(x * 100) + '%');

let cleanups = [];
const onCleanup = (fn) => cleanups.push(fn);

function render(html) {
  app.innerHTML = html;
  app.scrollTop = 0; window.scrollTo(0, 0);
  app.querySelectorAll('[data-go]').forEach((el) => el.addEventListener('click', () => { sfx.tap(); location.hash = el.dataset.go; }));
}
const backBtn = (to = '#/') => `<button class="icon-btn" data-go="${to}" aria-label="Back">${icon('back')}</button>`;
const kicker = (txt, ic) => `<p class="kicker">${ic ? icon(ic) : ''}${txt}</p>`;
const patTag = (p) => `<span class="pat-tag">${icon(p.id)}${esc(p.name)}</span>`;
const topbar = (title, to = '#/', right = '') => `<header class="topbar">${backBtn(to)}<h2>${esc(title)}</h2><div class="topbar-right">${right}</div></header>`;

// ───────────── Router ─────────────
function route() {
  cleanups.forEach((f) => f()); cleanups = [];
  const [path = '', arg] = location.hash.replace(/^#\/?/, '').split('/');
  // Everything except the player picker needs someone signed in.
  if (!S.currentPlayer() && path !== 'players') return playersView();
  const routes = {
    '': home, players: playersView, add: addView, endless: () => endless(arg), drills, drill: () => drill(arg), daily, show, hard: () => hard(arg),
    learn: () => (arg ? learnDetail(arg) : learn()), stats, settings: settingsView, plan,
  };
  (routes[path] || home)();
}
window.addEventListener('hashchange', route);

// ───────────── Player picker ─────────────
function playersView() {
  const cur = S.currentPlayer();
  render(`<section class="players">
    ${cur ? topbar('Switch player') : '<div class="wordmark small"><span class="wm-num">1<em>%</em></span><span class="wm-label">Club<br>Trainer</span></div>'}
    <h2 class="who">Who's playing?</h2>
    <div class="player-list">
      ${S.players().map((n, i) => {
        const pl = S.getState().players[n];
        const answered = pl.log.length;
        return `<button class="player ${n === cur ? 'cur' : ''}" data-name="${esc(n)}">
          ${avatar(n, i)}
          <span class="pname"><b>${esc(n)}</b><small>${answered ? `${answered} answered · ${pl.daily.streak}-day streak` : 'New player'}</small></span>
          ${n === cur ? '<span class="chip">Playing</span>' : `<span class="chev">${icon('chevron')}</span>`}
        </button>`;
      }).join('')}
    </div>
    <form class="add-player">
      <input class="type-in" maxlength="20" placeholder="Add a player…" autocomplete="off" />
      <button class="lock" type="submit" aria-label="Add player">${icon('plus')}</button>
    </form>
  </section>`);
  app.querySelectorAll('.player').forEach((b) => b.addEventListener('click', () => {
    sfx.tap(); S.setPlayer(b.dataset.name);
    if (location.hash === '#/' || location.hash === '') route(); else location.hash = '#/';
  }));
  app.querySelector('.add-player').addEventListener('submit', (e) => {
    e.preventDefault();
    try { S.addPlayer(e.target.querySelector('input').value); sfx.correct(); playersView(); } catch (err) { alert(err.message); }
  });
}

// ───────────── Home ─────────────
function daysToShow() { return S.daysBetween(S.todayStr(), S.settings().showDate); }

function home() {
  const days = daysToShow();
  const streak = S.currentStreak();
  const done = S.dailyDone();
  const who = S.currentPlayer();
  const idx = S.players().indexOf(who);
  const row = (go, ic, title, sub, cls = '') => `<button class="tile ${cls}" data-go="${go}"><span class="tile-ic">${icon(ic)}</span><span class="tile-txt"><b>${title}</b><small>${sub}</small></span><span class="chev">${icon('chevron')}</span></button>`;
  render(`
  <section class="home">
    <div class="home-top">
      <button class="player-chip" data-go="#/players">${avatar(who, idx)}<span>${esc(who)}</span></button>
      <button class="icon-btn ghost" data-go="#/settings" aria-label="Settings">${icon('sliders')}</button>
    </div>

    <div class="wordmark logo">
      <span class="wm-num">1<em>%</em></span>
      <span class="wm-label">Club<br>Trainer</span>
    </div>

    <div class="countdown" data-go="#/plan">
      <div class="cd-item"><b class="big">${days >= 0 ? days : 0}</b><span class="label">${days > 0 ? 'days to show day' : days === 0 ? 'Show day' : 'Show day passed'}</span></div>
      <div class="cd-item streak ${streak ? 'on' : ''}"><b class="big">${icon('flame')}${streak}</b><span class="label">day streak</span></div>
      <span class="chev">Plan${icon('chevron')}</span>
    </div>

    <button class="feature show-feature hero-btn" data-go="#/show">
      <span class="ladder-art" aria-hidden="true">${TIERS.map((t) => `<i>${t}</i>`).join('')}</span>
      <span class="feature-body">
        <span class="kicker">${icon('spotlight')}Full episode</span>
        <b>Play the Show</b>
        <small>Aussie rules · 15 questions · ${S.settings().timer}s each</small>
      </span>
      <span class="feature-cta">${icon('play')}</span>
    </button>

    <button class="feature hard-feature hero-btn hard-btn" data-go="#/hard/1">
      <span class="feature-body">
        <span class="kicker gold">${icon('sliver')}Hardest only</span>
        <b>1% Practice</b>
        <small>Works through every 1% question with no repeats</small>
      </span>
      <span class="feature-cta">${icon('chevron')}</span>
    </button>

    <div class="tile-list">
      ${row('#/daily', done ? 'check' : 'calendar', 'Daily', done ? 'Done today. Back tomorrow' : '10 questions picked for you', done ? 'done' : 'pulse')}
      ${row('#/drills', 'target', 'Drills', 'Practise one pattern at a time')}
      ${row('#/endless', 'infinity', 'Endless', 'Fresh questions every time')}
      ${row('#/learn', 'book', 'Learn', 'How each pattern works')}
      ${row('#/stats', 'bars', 'Stats', 'Accuracy, streaks, show history')}
      ${row('#/add', 'camera', 'Add a question', 'From a photo or screenshot')}
    </div>
    <p class="foot">${QUESTIONS.length} questions · ${GENERATORS.length} endless recipes · ${PATTERNS.length} patterns</p>
  </section>`);
}

// ───────────── Generic question runner ─────────────
// Resolves { ok, given, ms, passed } after the user dismisses feedback.
// Host read-out: on the show the host reads the question (and options) aloud before the
// 30s clock starts. Proxy: ~2.4 spoken words/sec (deliberate TV delivery), counting every
// number as a word, plus an intro line ("Here's the 40% question"), a beat per option, and
// extra for picture questions. Clamped to 4-18s.
const HOST = { wordsPerSec: 2.4, introSec: 2, perOptionSec: 0.6, imageSec: 3, min: 4, max: 18 };
export function hostReadMs(q) {
  const text = [q.q || '', ...(q.opts || [])].join(' ');
  const words = (text.match(/[A-Za-z\u00C0-\u024F']+|\d+/g) || []).length;
  const sec = HOST.introSec + words / HOST.wordsPerSec + (q.opts ? q.opts.length * HOST.perOptionSec : 0) + (q.img ? HOST.imageSec : 0);
  return Math.round(Math.min(HOST.max, Math.max(HOST.min, sec)) * 1000);
}
if (window.__TEST__) window.__hostReadMs = hostReadMs;

function runQuestion(q, { header = '', timed = true, mode = 'drill', allowPass = false, nextLabel = 'Next', exitTo = '#/' } = {}) {
  return new Promise((resolve) => {
    const p = pat(q.p);
    const limit = S.settings().timer;
    const numeric = !q.opts && q.a.every((a) => /^[0-9.]+$/.test(a));
    const readMs = timed && S.settings().readOut ? (window.__TEST_READ_MS__ ?? hostReadMs(q)) : 0;
    render(`
      <section class="quiz${readMs ? ' reading' : ''}" data-qid="${q.id}">
        <header class="topbar">${backBtn(exitTo)}<div class="hdr">${header}</div></header>
        <div class="q-meta">
          ${tierRing(q.t)}
          <div class="q-meta-txt">
            ${patTag(p)}
            ${q.src ? `<span class="tv-tag">${icon('tv')}Seen on TV · ${esc(q.src.c)}</span>` : q.gen ? `<span class="tv-tag gen">${icon('infinity')}Fresh</span>` : ''}
          </div>
          ${timed ? `<div class="timer-num">${limit}</div>` : ''}
        </div>
        ${timed ? `<div class="timer"><div class="timer-fill"></div></div>` : ''}
        ${readMs ? `<div class="read-bar"><span class="read-label">${icon('sound')}Host is reading the question</span>${mode !== 'show' ? '<button class="skip-read">Start now</button>' : ''}<div class="read-track"><i style="animation-duration:${readMs}ms"></i></div></div>` : ''}
        ${q.img ? `<img class="q-img" src="${q.img}" alt="Question photo">` : ''}
        ${q.q ? `<div class="q-text">${esc(q.q)}</div>` : ''}
        <div class="answers">
          ${q.opts
            ? q.opts.map((o, i) => `<button class="opt" data-i="${i}"><span class="key">${'ABCDEF'[i]}</span><span class="opt-txt">${esc(o)}</span></button>`).join('')
            : `<form class="type-form"><input class="type-in" autocomplete="off" autocapitalize="off" spellcheck="false" ${numeric ? 'inputmode="decimal"' : ''} placeholder="Your answer"/><button class="lock" type="submit">${icon('lock')}Lock in</button></form>`}
        </div>
        ${allowPass ? `<button class="pass-btn">${icon('buoy')}Use your pass</button>` : ''}
        <div class="sheet hidden"></div>
      </section>`);

    if (window.__TEST__) window.__currentQ = q; // lets the e2e test answer generated questions
    let start = performance.now();
    let finished = false, iv = null, readT = null, reading = readMs > 0, lastSec = limit;
    const stop = () => { if (iv) clearInterval(iv); iv = null; if (readT) clearTimeout(readT); readT = null; };
    onCleanup(stop);
    const input = app.querySelector('.type-in');
    const controls = () => [...app.querySelectorAll('.opt, .type-in, .lock, .pass-btn')];

    // Answer phase: unlock controls, then start the countdown.
    function go() {
      if (finished) return;
      reading = false;
      if (readT) clearTimeout(readT); readT = null;
      app.querySelector('.quiz')?.classList.remove('reading');
      app.querySelector('.read-bar')?.remove();
      controls().forEach((c) => { c.disabled = false; });
      if (readMs) { sfx.tap(); buzz(20); }
      start = performance.now();
      if (timed) startClock();
      if (input) setTimeout(() => input.focus(), 50);
    }

    if (reading) {
      controls().forEach((c) => { c.disabled = true; });
      app.querySelector('.skip-read')?.addEventListener('click', go);
      readT = setTimeout(go, readMs);
    }

    function startClock() {
      const fill = app.querySelector('.timer-fill'), num = app.querySelector('.timer-num');
      iv = setInterval(() => {
        const left = Math.max(0, limit - (performance.now() - start) / 1000);
        fill.style.width = (left / limit) * 100 + '%';
        const sec = Math.ceil(left);
        if (sec !== lastSec) {
          lastSec = sec; num.textContent = sec;
          if (sec <= 5 && sec > 0) { sfx.urgent(); buzz(30); app.querySelector('.timer').classList.add('urgent'); }
          else if (sec <= 10 && sec > 0) sfx.tick();
        }
        if (left <= 0) submit(null);
      }, 100);
    }
    if (!reading) go();

    function submit(given, passed = false) {
      if (finished || reading) return;
      finished = true; stop();
      const ms = Math.round(performance.now() - start);
      if (passed) { resolve({ ok: null, given: null, ms, passed: true }); return; }
      const ok = given !== null && S.isCorrect(q, given);
      S.record(q, ok, ms, mode);
      ok ? (sfx.correct(), buzz(40)) : (sfx.wrong(), buzz([80, 60, 120]));

      app.querySelectorAll('.opt').forEach((b) => {
        b.disabled = true;
        const o = q.opts[+b.dataset.i];
        if (o === q.a[0]) b.classList.add('right');
        else if (o === given) b.classList.add('wrong');
      });
      if (input) { input.disabled = true; input.classList.add(ok ? 'right' : 'wrong'); }
      app.querySelector('.pass-btn')?.remove();

      const sheet = app.querySelector('.sheet');
      sheet.classList.add(ok ? 'is-ok' : 'is-bad');
      sheet.innerHTML = `
        <div class="verdict ${ok ? 'ok' : 'bad'}"><span class="v-ic">${icon(ok ? 'check' : given === null ? 'clock' : 'cross')}</span>${ok ? 'Correct' : given === null ? 'Out of time' : 'Not quite'}</div>
        ${!ok ? `<div class="answer-line"><span class="label">Answer</span><b>${esc(q.a[0])}</b></div>` : ''}
        <p class="explain">${esc(q.x)}</p>
        ${q.src ? `<p class="src">${icon('tv')}Seen on The 1% Club ${esc(q.src.c)}${q.src.w ? ' · ' + esc(q.src.w) : ''}${q.src.u ? ` · <a href="${esc(q.src.u)}" target="_blank" rel="noopener">source</a>` : ''}${q.mine ? ' · added by you' : q.shared ? ' · shared by ' + esc(q.by || 'the team') : ''}</p>` : q.mine ? `<p class="src">${icon('camera')}Added by you</p>` : q.shared ? `<p class="src">${icon('users')}Shared by ${esc(q.by || 'the team')}</p>` : ''}
        <details class="pattern-tip"><summary>${icon('search')}How to spot ${esc(p.name)}</summary>
          <p>${esc(p.spot)}</p><ul>${p.tips.slice(0, 3).map((t) => `<li>${esc(t)}</li>`).join('')}</ul>
        </details>
        <button class="next-btn">${esc(nextLabel)}${icon('chevron')}</button>`;
      sheet.classList.remove('hidden');
      requestAnimationFrame(() => sheet.classList.add('show'));
      sheet.querySelector('.next-btn').addEventListener('click', () => { sfx.tap(); resolve({ ok, given, ms, passed: false }); });
    }

    app.querySelectorAll('.opt').forEach((b) => b.addEventListener('click', () => submit(q.opts[+b.dataset.i])));
    app.querySelector('.type-form')?.addEventListener('submit', (e) => { e.preventDefault(); if (input.value.trim()) submit(input.value); });
    app.querySelector('.pass-btn')?.addEventListener('click', () => { sfx.tap(); submit(null, true); });
  });
}

async function runQuiz({ questions, mode, title, exitTo, timed }) {
  const results = [];
  for (let i = 0; i < questions.length; i++) {
    const q = questions[i];
    const dots = questions.map((_, j) => `<i class="${j < i ? (results[j].ok ? 'ok' : 'bad') : j === i ? 'cur' : ''}"></i>`).join('');
    const r = await runQuestion(q, {
      header: `<div class="hdr-title">${esc(title)} · ${i + 1}/${questions.length}</div><div class="dots">${dots}</div>`,
      timed, mode, exitTo, nextLabel: i === questions.length - 1 ? 'See results' : 'Next',
    });
    results.push({ q, ...r });
  }
  return results;
}

function resultsView(results, { title, again, exitTo = '#/', extra = '' }) {
  const score = results.filter((r) => r.ok).length;
  const ratio = score / results.length;
  if (ratio >= 0.8) { sfx.win(); confetti(); }
  render(`
    <section class="results">
      ${topbar(title, exitTo)}
      <div class="score-ring" style="--p:${ratio * 100}"><span>${score}<small>/${results.length}</small></span></div>
      <p class="score-msg">${ratio === 1 ? 'Perfect. That\'s 1% material.' : ratio >= 0.8 ? 'Strong set.' : ratio >= 0.5 ? 'Solid. Go through the misses below.' : 'Tough set. The explanations are where the learning is.'}</p>
      ${extra}
      <ul class="review">
        ${results.map((r) => `<li class="${r.ok ? 'ok' : 'bad'}"><span class="mark">${icon(r.ok ? 'check' : 'cross')}</span><div><small>${r.q.t}% · ${esc(pat(r.q.p).name)}</small><p>${esc((r.q.q || 'Photo question').split('\n')[0])}</p>${r.ok ? '' : `<p class="ans">Answer: <b>${esc(r.q.a[0])}</b>. ${esc(r.q.x)}</p>`}</div></li>`).join('')}
      </ul>
      <div class="row">
        ${again ? '<button class="btn primary again">Go again</button>' : ''}
        <button class="btn" data-go="#/">Home</button>
      </div>
    </section>`);
  app.querySelector('.again')?.addEventListener('click', again);
}

// ───────────── Daily ─────────────
async function daily() {
  if (S.dailyDone()) {
    const sc = S.me().daily.scores[S.todayStr()];
    render(`<section>${topbar('Daily Challenge')}
      <div class="card center"><div class="hero-ic ok">${icon('check')}</div><h3>Done for today: ${sc}/10</h3>
      <p class="streak-line">${icon('flame')}${S.currentStreak()}-day streak <span class="muted">· best ${S.me().daily.best}</span></p>
      <p class="muted">A new set unlocks at midnight. Want more practice?</p>
      <div class="row"><button class="btn primary" data-go="#/drill/mix">Smart Mix drill</button><button class="btn" data-go="#/show">Play the Show</button></div></div></section>`);
    return;
  }
  const qs = S.dailySet();
  const results = await runQuiz({ questions: qs, mode: 'daily', title: 'Daily', exitTo: '#/', timed: S.settings().drillTimer });
  const score = results.filter((r) => r.ok).length;
  S.completeDaily(score);
  resultsView(results, { title: 'Daily Challenge', extra: `<p class="center streak-line">${icon('flame')}<b>${S.currentStreak()}</b>-day streak</p>` });
}

// ───────────── Drills ─────────────
function drills() {
  render(`<section>${topbar('Pattern Drills')}
    <button class="feature hero-btn small" data-go="#/drill/mix"><span class="feature-body"><span class="kicker">${icon('target')}Adaptive</span><b>Smart Mix</b><small>Leans on your weak spots and replays misses</small></span><span class="feature-cta">${icon('play')}</span></button>
    <div class="pattern-grid">
      ${PATTERNS.map((p) => {
        const s = S.patternStats(p.id);
        const n = QUESTIONS.filter((q) => q.p === p.id).length;
        return `<button class="ptile" data-go="#/drill/${p.id}">
          <span class="tile-ic">${icon(p.id)}</span><b>${esc(p.name)}</b>
          <small>${n} Qs · ${s.answered ? pct(s.acc) + ' correct' : 'not started'}</small>
          <div class="meter"><i style="width:${s.acc === null ? 0 : s.acc * 100}%"></i></div>
        </button>`;
      }).join('')}
    </div></section>`);
}

async function drill(pid) {
  const isMix = pid === 'mix' || !pat(pid);
  const gens = GENERATORS.filter((g) => isMix || g.p === pid);
  const nGen = gens.length ? (isMix ? 2 : 3) : 0;
  const qs = [...S.pickAdaptive(10 - nGen, { patterns: isMix ? null : [pid] }), ...[...Array(nGen)].map(() => generate(gens[Math.floor(Math.random() * gens.length)]))]
    .sort(() => Math.random() - 0.5);
  const title = isMix ? 'Smart Mix' : pat(pid).name;
  const results = await runQuiz({ questions: qs, mode: 'drill', title, exitTo: '#/drills', timed: S.settings().drillTimer });
  resultsView(results, { title, exitTo: '#/drills', again: () => (location.hash === `#/drill/${pid}` ? drill(pid) : (location.hash = `#/drill/${pid}`)) });
}

// ───────────── Show simulation (Australian rules) ─────────────
function offer(title, body, a, b) {
  return new Promise((resolve) => {
    const div = document.createElement('div');
    div.className = 'modal';
    div.innerHTML = `<div class="modal-card"><h3>${title}</h3><p>${body}</p><div class="col"><button class="btn primary" data-v="a">${a}</button><button class="btn" data-v="b">${b}</button></div></div>`;
    document.body.appendChild(div);
    onCleanup(() => div.remove());
    div.querySelectorAll('button').forEach((btn) => btn.addEventListener('click', () => { sfx.tap(); div.remove(); resolve(btn.dataset.v); }));
  });
}

function show() {
  render(`<section>${topbar('Play the Show')}
    <div class="card rules">
      <h3>How the Australian show works</h3>
      <ul>
        <li>You're one of <b>100 players</b>, each with a <b>$1,000</b> stake.</li>
        <li>15 questions from <b>90%</b> down to <b>1%</b>. The host reads each question out first, then you get <b>${S.settings().timer}s</b> to answer.</li>
        <li>A wrong answer and you're out. Your $1,000 goes into the prize pot.</li>
        <li>From the <b>50%</b> question you get <b>one pass</b>, but using it puts your $1,000 into the pot.</li>
        <li>At <b>30%</b>, if you haven't passed, you can walk away with your $1,000.</li>
        <li>At <b>1%</b>, take a share of <b>$10,000</b> or play for a share of the pot (up to $100,000).</li>
      </ul>
      <p class="muted small">Based on the Seven Network format (Seasons 1–4). Other players are simulated.</p>
    </div>
    <button class="btn primary big start-show">${icon('play')}Start the show</button>
  </section>`);
  app.querySelector('.start-show').addEventListener('click', () => { sfx.tap(); showGame(); });
}

function ladder(i) {
  return `<div class="ladder">${TIERS.map((t, j) => `<i class="${j < i ? 'past' : j === i ? 'cur' : ''}">${t}</i>`).join('')}</div>`;
}

// The official result is locked in (and saved to stats) the moment you're out, walk away,
// or take the $10k share. After that you can keep playing the rest of the ladder as practice:
// those answers still count toward question/pattern stats, but never change the official result.
async function showGame() {
  const used = new Set();
  let passUsed = false, remaining = 100, pot = 0;
  let official = null;
  const practice = { answered: 0, correct: 0, wouldReach: null };

  const lockOfficial = (e) => {
    official = e;
    S.recordShowRun({ reached: e.reached, prize: Math.round(e.prize), won: !!e.won, how: e.how });
  };
  const askPractice = async (title, msg) => (await offer(title,
    `${msg}<br><br>Official result saved: <b>${esc(official.how)}</b> (${money(official.prize)}).<br><br>Keep playing the rest of the ladder for practice? Your stats will still show this result.`,
    'Keep practising', 'See result')) === 'a';

  for (let i = 0; i < TIERS.length; i++) {
    const level = TIERS[i];
    const isLast = i === TIERS.length - 1;
    let finalists = remaining;

    if (!official && level === 30 && !passUsed) {
      const v = await offer(`${icon('door')}Walk-away offer`, `You haven't used your pass. You can leave now with your <b>$1,000</b>, or keep playing.<br><br>Players left: <b>${remaining}</b> · Pot: <b>${money(pot)}</b>`, 'Keep playing', 'Take $1,000 and leave');
      if (v === 'b') {
        lockOfficial({ reached: level, prize: 1000, how: 'Walked away at 30%' });
        if (!(await askPractice(`${icon('door')}You walked away`, 'Smart money.'))) break;
      }
    }

    if (!official && level === 1) {
      const share = 10000 / finalists, potShare = pot / finalists;
      const v = await offer(`${icon('trophy')}The 1% question`, `You're one of <b>${finalists}</b> finalist${finalists > 1 ? 's' : ''}.<br><br>Take <b>${money(share)}</b> (your share of $10,000) and leave, or play the 1% question for <b>${money(potShare)}</b>${passUsed ? '' : ' + your $1,000'}?<br><br>${passUsed ? 'You used your pass, so a wrong answer means you leave with nothing.' : 'Your pass is unused, so you keep $1,000 even if you get it wrong.'}`, `Play for ${money(potShare)}`, `Take ${money(share)}`);
      if (v === 'b') {
        lockOfficial({ reached: level, prize: share, how: 'Took the $10,000 share' });
        if (!(await askPractice(`${icon('coins')}You took the money`, 'Want to see if you\'d have got the 1% question?'))) break;
      }
    }

    // At 10% and below, about a third of questions are freshly generated so the hard end never goes stale.
    const q = (level <= 10 && Math.random() < 0.35 && generateForTier(level)) || S.questionsForShowLevel(level, used);
    used.add(q.id);
    const r = await runQuestion(q, {
      header: official
        ? `<div class="hdr-title practice-tag">PRACTICE · ${esc(official.how)}</div>${ladder(i)}`
        : `<div class="hdr-title"><span class="pot">${icon('coins')}${money(pot)}</span><span>${icon('user')}${remaining} left</span>${passUsed ? '<span class="muted">pass used</span>' : ''}</div>${ladder(i)}`,
      timed: true, mode: official ? 'show-practice' : 'show', exitTo: '#/show',
      allowPass: !official && level <= 50 && level !== 1 && !passUsed,
      nextLabel: isLast ? (official ? 'Finish' : 'Reveal') : `Next: ${TIERS[i + 1]}%`,
    });

    if (official) {
      practice.answered += 1;
      if (r.ok) practice.correct += 1;
      else if (practice.wouldReach === null) practice.wouldReach = level;
      continue;
    }

    if (r.passed) {
      passUsed = true; pot = Math.min(100000, pot + 1000);
      buzz(50);
    } else if (!r.ok) {
      if (level === 1) { lockOfficial({ reached: 1, prize: passUsed ? 0 : 1000, how: 'Missed the 1% question' }); break; }
      lockOfficial({ reached: level, prize: 0, how: `Out on the ${level}% question` });
      if (!(await askPractice(`${icon('cross')}You're out`, `That was the ${level}% question.`))) break;
      continue;
    }

    if (level === 1) {
      lockOfficial({ reached: 1, prize: pot / finalists + (passUsed ? 0 : 1000), how: 'Answered the 1% question!', won: true });
      break;
    }
    // Simulate other players dropping out.
    const next = TIERS[i + 1];
    const target = Math.max(1, Math.round(next * (0.8 + Math.random() * 0.4)));
    const newRemaining = Math.max(1, Math.min(remaining, target));
    pot = Math.min(100000, pot + (remaining - newRemaining) * 1000);
    remaining = newRemaining;
  }

  const end = official;
  if (end.prize > 0) { sfx.win(); confetti(end.won ? 160 : 60); }
  const practiceCard = practice.answered ? `
    <div class="card practice-card">
      <h3>Practice after the official result</h3>
      <p><b>${practice.correct}/${practice.answered}</b> correct on the rest of the ladder.</p>
      <p class="muted small">${practice.wouldReach === null ? 'You got every remaining question right.' : `Your next miss was at the ${practice.wouldReach}% question.`} Practice answers count toward your pattern stats, not your show result.</p>
    </div>` : '';
  render(`<section class="results">${topbar('Show Result', '#/show')}
    <div class="card center end-card ${end.won ? 'won' : ''}">
      <div class="hero-ic ${end.won ? 'gold' : end.prize > 0 ? 'gold' : 'bad'}">${icon(end.won ? 'trophy' : end.prize > 0 ? 'coins' : 'cross')}</div>
      <h3>${esc(end.how)}</h3>
      <div class="prize">${money(end.prize)}</div>
      <p class="muted">Official result · reached the <b>${end.reached}%</b> question</p>
    </div>
    ${practiceCard}
    <div class="row"><button class="btn primary again">Play again</button><button class="btn" data-go="#/">Home</button></div>
  </section>`);
  app.querySelector('.again').addEventListener('click', () => { sfx.tap(); showGame(); });
}

// ───────────── 1% Practice: cycle through the hardest questions ─────────────
async function hard(key) {
  const f = S.HARD_FILTERS.find((x) => x.key === key) || S.HARD_FILTERS[0];
  const prog = S.hardProgress(f.key);
  render(`<section>${topbar('1% Practice')}
    <div class="card center">
      <div class="hero-ic gold">${icon('sliver')}</div>
      <p class="lead">Only the hardest questions. Every one comes up before any repeats.</p>
      <div class="seg">${S.HARD_FILTERS.map((x) => `<button class="${x.key === f.key ? 'on' : ''}" data-go="#/hard/${x.key}">${x.label}<small>${S.hardPool(x).length} Qs</small></button>`).join('')}</div>
      <p class="muted small">This cycle: <b>${prog.done}/${prog.total}</b> seen${prog.done === 0 ? ' (a new shuffle)' : ''}</p>
    </div>
    <button class="btn primary big go-hard">${icon('play')}Start a set of ${Math.min(10, prog.total - prog.done || prog.total)}</button>
    <p class="center muted small">${S.settings().drillTimer ? S.settings().timer + 's per question' : 'Untimed'} · keep going even if you miss</p>
  </section>`);
  app.querySelector('.go-hard').addEventListener('click', async () => {
    sfx.tap();
    const qs = S.nextHardBatch(f.key, 10);
    const results = await runQuiz({ questions: qs, mode: 'hard', title: `1% Practice (${f.label})`, exitTo: `#/hard/${f.key}`, timed: S.settings().drillTimer });
    const p2 = S.hardProgress(f.key);
    resultsView(results, {
      title: '1% Practice', exitTo: `#/hard/${f.key}`,
      extra: `<p class="center muted">Cycle progress: <b>${p2.done || p2.total}/${p2.total}</b>${p2.done === 0 ? '. Cycle complete. The next set starts a fresh shuffle.' : ''}</p>`,
      again: () => hard(f.key),
    });
  });
}

// ───────────── Add a question (photo import) ─────────────
function resizeImage(file, max, quality) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => {
      const scale = Math.min(1, max / Math.max(img.width, img.height));
      const c = document.createElement('canvas');
      c.width = Math.round(img.width * scale); c.height = Math.round(img.height * scale);
      c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
      URL.revokeObjectURL(img.src);
      resolve(c.toDataURL('image/jpeg', quality));
    };
    img.onerror = () => reject(new Error('Could not read that image'));
    img.src = URL.createObjectURL(file);
  });
}

function addView() {
  const url = S.settings().importUrl;
  const mine = S.customQuestions();
  const opt = (v, label, sel) => `<option value="${v}" ${sel ? 'selected' : ''}>${label}</option>`;
  render(`<section class="add">${topbar('Add a question')}
    <div class="card">
      <div class="photo-pick">
        <label><input type="file" accept="image/*" capture="environment" class="photo-in photo-cam" hidden><span class="photo-btn">${icon('camera')}Take photo</span></label>
        <label><input type="file" accept="image/*" class="photo-in photo-gallery" hidden><span class="photo-btn">${icon('image')}Choose from gallery</span></label>
      </div>
      <img class="preview hidden" alt="">
      <p class="status muted small">${url ? 'The AI reads the photo and fills in the form below. Always check it before saving.' : 'Tip: add your Photo import URL in Settings so the AI can fill this in. You can also type it in yourself.'}</p>
    </div>
    <form class="card form qform">
      <label class="stack"><span>Question</span><textarea name="q" rows="4" placeholder="Type or paste the question"></textarea></label>
      <label class="stack"><span>Options (multiple choice only, one per line)</span><textarea name="opts" rows="3" placeholder="Leave empty for a typed answer"></textarea></label>
      <label class="stack"><span>Answer</span><input name="a" autocomplete="off"></label>
      <label class="stack"><span>Other accepted answers (comma separated)</span><input name="alt" autocomplete="off" placeholder="e.g. 50, fifty"></label>
      <label class="stack"><span>Why? (explanation)</span><textarea name="x" rows="2"></textarea></label>
      <div class="two">
        <label class="stack"><span>Pattern</span><select name="p">${PATTERNS.map((p) => opt(p.id, p.name, p.id === 'trick')).join('')}</select></label>
        <label class="stack"><span>Tier</span><select name="t">${TIERS.map((t) => opt(t, t + '%', t === 1)).join('')}</select></label>
      </div>
      <label class="toggle"><span>Seen on the show</span><input type="checkbox" name="real" checked></label>
      <div class="two real-fields">
        <label class="stack"><span>Country</span><select name="c">${['AU', 'UK', 'US'].map((c) => opt(c, c, c === 'AU')).join('')}</select></label>
        <label class="stack"><span>When</span><input name="w" placeholder="e.g. S4 2026"></label>
      </div>
      <label class="toggle"><span>Keep the photo with the question</span><input type="checkbox" name="keep"></label>
      ${S.canShare() ? `<label class="toggle"><span>${icon('users')}Share with the team bank</span><input type="checkbox" name="share" ${S.settings().autoShare ? 'checked' : ''}></label>` : ''}
      <button class="btn primary" type="submit">Save question</button>
    </form>
    <p class="share-status small hidden" role="status"></p>
    <div class="card"><h3>Your questions <span class="count">${mine.length}</span></h3>
      ${mine.length ? `<ul class="mine">${mine.slice().reverse().map((q) => `<li><div><small>${q.t}% · ${esc(pat(q.p).name)}${q.img ? ' · with photo' : ''}${q.sharedAt ? ` · <span class="shared-tag">${icon('users')}Shared</span>` : ''}</small><p>${esc((q.q || '(photo question)').split('\n')[0])}</p><p class="ans">Answer: <b>${esc(q.a[0])}</b></p></div>${!q.sharedAt && S.canShare() ? `<button class="icon-btn share-btn" data-id="${q.id}" aria-label="Share with the team">${icon('share')}</button>` : ''}<button class="icon-btn del" data-id="${q.id}" aria-label="Delete">${icon('trash')}</button></li>`).join('')}</ul>` : '<p class="muted small">None yet. Imported questions go into every mode, including 1% Practice and the Show.</p>'}
      ${mine.length && !S.canShare() ? '<p class="muted small">To share these with other phones, add the team code in Settings.</p>' : ''}
    </div>
    ${teamBankCard()}
  </section>`);

  const form = app.querySelector('.qform'), status = app.querySelector('.status'), preview = app.querySelector('.preview');
  let photo = null;
  const syncReal = () => app.querySelector('.real-fields').classList.toggle('hidden', !form.real.checked);
  form.real.addEventListener('change', syncReal);

  // Two inputs: "capture" forces the camera on phones, so the gallery one omits it.
  const onPhoto = async (e) => {
    const file = e.target.files[0];
    e.target.value = ''; // allow picking the same file again
    if (!file) return;
    try {
      photo = await resizeImage(file, 1000, 0.72);           // stored with the question if kept
      preview.src = photo; preview.classList.remove('hidden');
      if (!url) { status.textContent = 'Photo attached. Fill in the details below (no import URL set).'; form.keep.checked = true; return; }
      status.innerHTML = '<span class="spinner"></span> Reading the photo…';
      const big = await resizeImage(file, 1400, 0.85);        // sharper copy for the AI
      const res = await fetch(url + '/extract', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ image: big }) });
      const data = await res.json();
      if (!data.ok) throw new Error(data.error || 'Import failed');
      const r = data.question;
      form.q.value = r.question; form.opts.value = r.options.join('\n'); form.p.value = r.pattern; form.t.value = String(r.tier);
      if (r.answerShown) { form.a.value = r.answer; form.x.value = r.explanation; }
      else {
        // The free model is poor at SOLVING hard puzzles, so keep its guess out of the saved answer.
        form.a.value = ''; form.x.value = '';
        form.a.placeholder = r.answer ? `AI guess: ${r.answer} (often wrong)` : 'Type the answer from the reveal';
        form.x.placeholder = 'Add the explanation from the reveal';
      }
      form.keep.checked = r.needsImage;
      status.innerHTML = `<b>Question read.</b> ${r.answerShown ? 'The answer was read from the photo, so check it.' : 'There\'s no answer in the photo. Type in the real one from the reveal (the AI\'s guess is shown faintly).'}${r.needsImage ? ' This one needs the picture, so the photo will be kept.' : ''}`;
      sfx.correct();
    } catch (err) {
      status.textContent = err.message + '. You can still fill it in yourself.';
      form.keep.checked = true;
    }
  };
  app.querySelectorAll('.photo-in').forEach((inp) => inp.addEventListener('change', onPhoto));

  form.addEventListener('submit', (e) => {
    e.preventDefault();
    const qText = form.q.value.trim();
    const opts = form.opts.value.split('\n').map((s) => s.trim()).filter(Boolean);
    let answer = form.a.value.trim();
    const keepImg = form.keep.checked && photo;
    if (!qText && !keepImg) return alert('Add the question text, or keep the photo.');
    if (!answer) return alert('Add the answer.');
    if (opts.length) {
      const match = opts.find((o) => o.toLowerCase() === answer.toLowerCase());
      if (!match) return alert('The answer must be one of the options, written exactly the same way.');
      answer = match;
    }
    const alts = opts.length ? [] : form.alt.value.split(',').map((s) => s.trim()).filter(Boolean);
    const q = {
      p: form.p.value, t: Number(form.t.value), q: qText, a: [answer, ...alts],
      x: form.x.value.trim() || 'Added from your own photo.',
      ...(opts.length ? { opts } : {}),
      ...(keepImg ? { img: photo } : {}),
      ...(form.real.checked ? { src: { c: form.c.value, w: form.w.value.trim(), u: '' } } : {}),
    };
    const share = !!form.share?.checked;
    if (form.share) S.setSetting('autoShare', share);
    let item;
    try { item = S.addCustom(q); } catch (err) { return alert(err.message); }
    sfx.win(); addView();
    if (share) shareAndReport(item.id);
  });

  app.querySelectorAll('.share-btn').forEach((b) => b.addEventListener('click', () => shareAndReport(b.dataset.id)));
  wireTeamBank(addView);

  app.querySelectorAll('.del').forEach((b) => b.addEventListener('click', () => {
    if (confirm('Delete this question?')) { S.deleteCustom(b.dataset.id); addView(); }
  }));
}

// ───────────── Endless: generated questions ─────────────
const ENDLESS_LEVELS = [
  { key: 'all', label: 'All', max: 100 },
  { key: '10', label: '10% & below', max: 10 },
  { key: '1', label: '1% only', max: 1 },
];
// ── Team bank (shared across phones via the Worker → GitHub) ──
function timeAgo(ms) {
  if (!ms) return 'never';
  const m = Math.round((Date.now() - ms) / 60000);
  return m < 1 ? 'just now' : m < 60 ? `${m} min ago` : m < 1440 ? `${Math.round(m / 60)} h ago` : `${Math.round(m / 1440)} d ago`;
}
function teamBankCard() {
  const list = S.sharedQuestions(), info = S.sharedInfo();
  return `<div class="card team-bank">
    <h3>${icon('users')}Team bank <span class="count">${list.length}</span></h3>
    <p class="muted small">Questions shared from any phone. They join every mode on every device after a sync. <span class="synced">Synced ${timeAgo(info.syncedAt)}.</span></p>
    <button class="btn sync-btn">${icon('refresh')}Sync now</button>
    ${list.length ? `<details class="bank-list"><summary>See shared questions</summary><ul class="mine">${list.slice().reverse().map((q) => `<li><div><small>${q.t}% · ${esc(pat(q.p).name)} · ${esc(q.by || 'Someone')}${q.added ? ', ' + esc(q.added) : ''}</small><p>${esc((q.q || '(photo question)').split('\n')[0])}</p></div>${S.canShare() ? `<button class="icon-btn unshare" data-id="${q.id}" aria-label="Remove from team bank">${icon('trash')}</button>` : ''}</li>`).join('')}</ul></details>` : ''}
  </div>`;
}
function setShareStatus(msg, kind = '') {
  const el = app.querySelector('.share-status');
  if (!el) return;
  el.className = `share-status small ${kind}`;
  el.innerHTML = msg;
}
async function shareAndReport(id) {
  setShareStatus('<span class="spinner"></span> Sharing with the team…');
  try {
    const r = await S.shareCustom(id);
    if (location.hash.startsWith('#/add')) addView();
    setShareStatus(`${icon('check')}${r.duplicate ? 'Already in the team bank.' : 'Shared. Other phones get it on their next sync.'}`, 'ok');
  } catch (err) {
    setShareStatus(`${icon('alert')}Not shared: ${esc(err.message)}. It's still saved on this phone; tap the share icon to retry.`, 'bad');
  }
}
function wireTeamBank(rerender) {
  app.querySelector('.sync-btn')?.addEventListener('click', async (e) => {
    const b = e.currentTarget;
    b.disabled = true; b.innerHTML = '<span class="spinner"></span> Syncing…';
    try {
      const r = await S.syncShared();
      rerender();
      setShareStatus(`${icon('check')}${r.added ? `${r.added} new question${r.added === 1 ? '' : 's'} from the team.` : 'Up to date.'} ${r.count} in the team bank${r.from === 'cached' ? ' (offline copy)' : ''}.`, 'ok');
    } catch (err) {
      rerender();
      setShareStatus(`${icon('alert')}${esc(err.message)}`, 'bad');
    }
  });
  app.querySelectorAll('.unshare').forEach((b) => b.addEventListener('click', async () => {
    if (!confirm('Remove this question from the team bank for everyone?')) return;
    try { await S.unshare(b.dataset.id); rerender(); setShareStatus(`${icon('check')}Removed from the team bank.`, 'ok'); }
    catch (err) { setShareStatus(`${icon('alert')}${esc(err.message)}`, 'bad'); }
  }));
}

function endless(key) {
  const lvl = ENDLESS_LEVELS.find((x) => x.key === key) || ENDLESS_LEVELS[1];
  const recipes = GENERATORS.filter((g) => g.tiers.some((t) => t <= lvl.max));
  render(`<section>${topbar('Endless')}
    <div class="card center">
      <div class="hero-ic">${icon('infinity')}</div>
      <p class="lead">Brand-new questions every time, built from the recipes real 1% questions use.</p>
      <p class="muted small">The app works out every answer itself, so they're always right.</p>
      <div class="seg">${ENDLESS_LEVELS.map((x) => `<button class="${x.key === lvl.key ? 'on' : ''}" data-go="#/endless/${x.key}">${x.label}</button>`).join('')}</div>
    </div>
    <button class="btn primary big go-endless">${icon('play')}Start a fresh set of 10</button>
    <p class="center muted small">${recipes.length} recipes · keep going even if you miss</p>
    <div class="card"><h3>Recipes in this mix</h3><ul class="recipes">${recipes.map((g) => `<li>${icon(g.p)}<span>${esc(g.name)}</span><small>${g.tiers.filter((t) => t <= lvl.max).map((t) => t + '%').join(' / ')}</small></li>`).join('')}</ul></div>
  </section>`);
  app.querySelector('.go-endless').addEventListener('click', async () => {
    sfx.tap();
    const qs = generateSet(10, { maxTier: lvl.max });
    const results = await runQuiz({ questions: qs, mode: 'endless', title: `Endless (${lvl.label})`, exitTo: `#/endless/${lvl.key}`, timed: S.settings().drillTimer });
    resultsView(results, { title: 'Endless', exitTo: `#/endless/${lvl.key}`, again: () => endless(lvl.key) });
  });
}

// ───────────── Learn ─────────────
function learn() {
  render(`<section>${topbar('Pattern Guide')}
    <div class="card">
      <h3>${icon('compass')}Game-day strategy</h3>
      ${GENERAL_STRATEGY.map((g) => `<details class="strat"><summary>${esc(g.t)}</summary><p>${esc(g.d)}</p></details>`).join('')}
    </div>
    <div class="card hard-card">
      <h3>${icon('sliver')}The hard end: 10% to 1%</h3>
      <p class="muted small">From analysing real AU, UK and US questions at the bottom of the ladder.</p>
      ${HARD_END.map((g) => `<details class="strat"><summary>${esc(g.t)}</summary><p>${esc(g.d)}</p>${g.ex ? `<p class="ex">e.g. ${esc(g.ex)}</p>` : ''}</details>`).join('')}
    </div>
    <div class="pattern-list">
      ${PATTERNS.map((p) => `<button class="plist" data-go="#/learn/${p.id}"><span class="tile-ic">${icon(p.id)}</span><div><b>${esc(p.name)}</b><small>${esc(p.summary)}</small></div><span class="chev">${icon('chevron')}</span></button>`).join('')}
    </div></section>`);
}

function learnDetail(pid) {
  const p = pat(pid);
  if (!p) return learn();
  const s = S.patternStats(pid);
  render(`<section class="learn">${topbar(p.name, '#/learn')}
    <div class="card"><div class="hero-ic">${icon(p.id)}</div><p class="lead">${esc(p.summary)}</p>
      <p class="spot">${icon('search')}<span><b>How to spot it.</b> ${esc(p.spot)}</span></p>
      <p class="muted small">You: ${s.answered ? `${pct(s.acc)} correct over ${s.answered} answers · working at about the ${s.skillTier}% level` : 'not attempted yet'}</p></div>
    <div class="card"><h3>Techniques</h3><ol>${p.tips.map((t) => `<li>${esc(t)}</li>`).join('')}</ol></div>
    <div class="card example"><h3>${icon('puzzle')}Worked example</h3><p class="q-mini">${esc(p.example.q)}</p>
      <details><summary>Tap to reveal</summary><p><b>${esc(p.example.a)}</b>. ${esc(p.example.why)}</p></details></div>
    <div class="card warn"><h3>${icon('alert')}Common traps</h3><ul>${p.traps.map((t) => `<li>${esc(t)}</li>`).join('')}</ul></div>
    <button class="btn primary big" data-go="#/drill/${p.id}">${icon('target')}Drill this pattern</button>
  </section>`);
}

// ───────────── Stats ─────────────
function stats() {
  const st = S.me();
  const log = st.log;
  const total = log.length, correct = log.filter((l) => l.ok).length;
  const avg = total ? log.reduce((a, l) => a + l.ms, 0) / total / 1000 : 0;
  const runs = st.show.runs;
  const bestRun = runs.reduce((b, r) => (!b || r.reached < b.reached || (r.reached === b.reached && r.prize > b.prize) ? r : b), null);

  const days = [...Array(14)].map((_, i) => { const d = new Date(); d.setDate(d.getDate() - (13 - i)); return S.todayStr(d); });
  const perDay = days.map((d) => { const e = log.filter((l) => l.d === d); return { d, n: e.length, acc: e.length ? e.filter((l) => l.ok).length / e.length : null }; });
  const maxN = Math.max(1, ...perDay.map((x) => x.n));

  render(`<section class="stats">${topbar(`${S.currentPlayer()}'s Stats`, '#/', '<button class="player-chip" data-go="#/players">Switch</button>')}
    <div class="stat-tiles">
      <div class="stile"><b>${total}</b><small>answered</small></div>
      <div class="stile"><b>${total ? pct(correct / total) : '–'}</b><small>accuracy</small></div>
      <div class="stile"><b>${avg ? avg.toFixed(1) + 's' : '–'}</b><small>avg time</small></div>
      <div class="stile"><b>${S.currentStreak()}</b><small>streak · best ${st.daily.best}</small></div>
      <div class="stile"><b>${runs.length}</b><small>shows played</small></div>
      <div class="stile"><b>${bestRun ? bestRun.reached + '%' : '–'}</b><small>best show level</small></div>
    </div>

    <div class="card"><h3>Last 14 days</h3>
      <div class="bars">${perDay.map((x) => `<div class="bar" title="${x.d}: ${x.n} answered${x.n ? ', ' + pct(x.acc) + ' correct' : ''}"><i style="height:${(x.n / maxN) * 100}%"></i><small>${x.d.slice(8)}</small></div>`).join('')}</div>
      <p class="muted small">Questions answered per day. Tap or hover a bar for accuracy.</p>
    </div>

    <div class="card"><h3>By pattern</h3>
      ${PATTERNS.map((p) => { const s = S.patternStats(p.id); return `<div class="prow"><span>${icon(p.id)}${esc(p.name)}</span><div class="meter"><i style="width:${(s.acc ?? 0) * 100}%"></i></div><b>${pct(s.acc)}</b></div><div class="psub">${s.answered} answered · level ≈ ${s.skillTier}%</div>`; }).join('')}
    </div>

    <div class="card"><h3>Show history <span class="muted small">official results</span></h3>
      ${runs.length ? `<ul class="history">${runs.slice(-10).reverse().map((r) => `<li class="${r.won ? 'won' : r.prize > 0 ? 'paid' : 'out'}"><span>${icon(r.won ? 'trophy' : r.prize > 0 ? 'coins' : 'cross')}${esc(r.how || `Reached ${r.reached}%`)}</span><b>${money(r.prize)}</b><small>${r.date}</small></li>`).join('')}</ul>` : '<p class="muted small">No shows played yet.</p>'}
    </div>

    <div class="card"><h3>By difficulty</h3>
      ${TIERS.map((t) => { const e = log.filter((l) => l.t === t); const a = e.length ? e.filter((l) => l.ok).length / e.length : null; return `<div class="prow"><span>${t}%</span><div class="meter"><i style="width:${(a ?? 0) * 100}%"></i></div><b>${pct(a)}</b></div>`; }).join('')}
    </div>
  </section>`);
}

// ───────────── Settings ─────────────
function settingsView() {
  const s = S.settings();
  render(`<section>${topbar('Settings')}
    <div class="card form">
      <label class="toggle"><span>${icon('sound')}Sound</span><input type="checkbox" data-k="sound" ${s.sound ? 'checked' : ''}></label>
      <label class="toggle"><span>${icon('vibrate')}Vibration</span><input type="checkbox" data-k="haptics" ${s.haptics ? 'checked' : ''}></label>
      <label class="toggle"><span>${icon('sound')}Host read-out before the clock</span><input type="checkbox" data-k="readOut" ${s.readOut ? 'checked' : ''}></label>
      <label class="toggle"><span>${icon('timer')}Timer in drills and daily</span><input type="checkbox" data-k="drillTimer" ${s.drillTimer ? 'checked' : ''}></label>
      <label class="field"><span>${icon('clock')}Seconds per question</span>
        <select data-k="timer">${[20, 30, 45, 60].map((n) => `<option ${s.timer === n ? 'selected' : ''}>${n}</option>`).join('')}</select></label>
      <label class="field"><span>${icon('flag')}Show day</span><input type="date" data-k="showDate" value="${s.showDate}"></label>
      <label class="field col-field"><span>${icon('camera')}Photo import URL</span><input type="url" data-k="importUrl" value="${esc(s.importUrl)}" placeholder="https://opc-photo-import….workers.dev"></label>
      <label class="field col-field"><span>${icon('users')}Team code (for sharing questions)</span><input type="text" data-k="teamCode" value="${esc(s.teamCode || '')}" autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="Ask whoever set up the Worker"></label>
    </div>
    <div class="card form">
      <h3>Backup</h3>
      <p class="muted small">Progress is saved on this device only. Export a backup now and then.</p>
      <div class="row"><button class="btn export">${icon('download')}Export</button><label class="btn">${icon('upload')}Import<input type="file" accept="application/json" class="import" hidden></label></div>
      <p class="muted small">The backup includes every player.</p>
    </div>
    <div class="card form">
      <h3>${avatar(S.currentPlayer(), S.players().indexOf(S.currentPlayer()))}${esc(S.currentPlayer())}</h3>
      <button class="btn danger reset">Reset ${esc(S.currentPlayer())}'s progress</button>
      ${S.players().length > 1 ? `<button class="btn danger remove">Remove ${esc(S.currentPlayer())} from this device</button>` : ''}
    </div></section>`);

  app.querySelectorAll('[data-k]').forEach((el) => el.addEventListener('change', () => {
    const k = el.dataset.k;
    S.setSetting(k, el.type === 'checkbox' ? el.checked : k === 'timer' ? Number(el.value) : k === 'importUrl' ? el.value.trim().replace(/\/+$/, '') : k === 'teamCode' ? el.value.trim() : el.value);
  }));
  app.querySelector('.export').addEventListener('click', () => {
    const blob = new Blob([S.exportData()], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob); a.download = `1pct-trainer-backup-${S.todayStr()}.json`; a.click();
  });
  app.querySelector('.import').addEventListener('change', async (e) => {
    try { S.importData(await e.target.files[0].text()); alert('Backup restored.'); route(); } catch (err) { alert('Import failed: ' + err.message); }
  });
  const who = S.currentPlayer();
  app.querySelector('.reset').addEventListener('click', () => { if (confirm(`Delete ALL of ${who}'s progress? This cannot be undone.`)) { S.resetPlayer(who); route(); } });
  app.querySelector('.remove')?.addEventListener('click', () => { if (confirm(`Remove ${who} and all their progress?`)) { S.removePlayer(who); location.hash = '#/players'; } });
}

// ───────────── Training plan ─────────────
function plan() {
  const today = S.todayStr(), showDate = S.settings().showDate;
  const total = Math.max(1, S.daysBetween(today, showDate));
  const addDays = (n) => { const d = new Date(today + 'T00:00:00'); d.setDate(d.getDate() + n); return d.toLocaleDateString('en-AU', { day: 'numeric', month: 'short' }); };
  const taper = Math.min(7, Math.max(1, Math.round(total * 0.12)));
  const rest = total - taper;
  const p1 = Math.round(rest * 0.3), p2 = Math.round(rest * 0.4), p3 = rest - p1 - p2;
  const phases = [
    { n: 'Foundations', d: p1, todo: ['Read one pattern in Learn each day', 'One pattern drill per day, rotating through all 9', 'Daily challenge'] },
    { n: 'Weak-spot grind', d: p2, todo: ['2× Smart Mix drills a day (it targets your misses)', 'Daily challenge, keep the streak', 'Play the Show 2–3× a week'] },
    { n: 'Show conditions', d: p3, todo: ['Play the Show daily, on the clock', 'Re-read the explanations for every miss', 'Practise strategy: when to pass, when to walk'] },
    { n: 'Taper', d: taper, todo: ['Light daily challenge only', 'Re-read Game-day strategy', 'Sleep well. Calm brains read questions properly'] },
  ];
  let cursor = 0;
  render(`<section>${topbar('Training Plan')}
    <div class="card center"><div class="big">${S.daysBetween(today, showDate)}</div><div class="label">days until ${new Date(showDate + 'T00:00:00').toLocaleDateString('en-AU', { weekday: 'long', day: 'numeric', month: 'long' })}</div>
    <p class="muted small">Change the date in Settings.</p></div>
    <ol class="timeline">${phases.map((ph, n) => {
      const from = cursor; cursor += ph.d;
      const current = from === 0 && ph.d > 0; // plan always starts today, so the first non-empty phase is "now"
      return `<li class="card phase ${current ? 'current' : ''}"><span class="step">${n + 1}</span><h3>${ph.n}${current ? ' <span class="chip">Now</span>' : ''}</h3>
        <p class="muted small">${ph.d > 0 ? `${addDays(from)} – ${addDays(cursor - 1)} · ${ph.d} day${ph.d > 1 ? 's' : ''}` : 'skipped (not enough time)'}</p>
        <ul>${ph.todo.map((t) => `<li>${esc(t)}</li>`).join('')}</ul></li>`;
    }).join('')}</ol>
  </section>`);
}

route();
// Quietly pull the team bank on launch (at most every 10 minutes); the Add screen has a manual Sync.
if (!window.__TEST__) S.syncShared({ maxAgeMs: 10 * 60 * 1000 }).catch(() => {});
