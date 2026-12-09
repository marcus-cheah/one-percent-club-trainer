# 1% Club Trainer 🎬

A mobile web app (installable as a PWA) for training for **The 1% Club** (Australian format). It covers logic patterns, a full show simulation, daily challenges and adaptive drills.

## Features

- **Play the Show**: 15 questions from 90% down to 1%, with a 30s timer, AU rules (a $1,000 stake, one pass from 50%, a walk-away offer at 30%, and the $10k-share-or-pot choice at 1%), and simulated players and prize pot.
- **Daily Challenge**: 10 adaptive questions per day, with a streak counter.
- **Pattern Drills**: 9 logic patterns. Smart Mix targets your weak patterns and repeats questions you missed (spaced repetition).
- **Learn**: a guide to each pattern with techniques, worked examples and common traps, plus game-day strategy.
- **Stats**: accuracy by pattern and by difficulty tier, plus a 14-day trend.
- **Countdown and training plan** to show day.
- Works offline, with sound and vibration. Progress is stored on the device, with JSON export and import.

## Run locally

No build step: plain HTML, CSS and ES modules.

```bash
python3 -m http.server 8000   # then open http://localhost:8000
```

## Test

```bash
pip install playwright && python -m playwright install chromium
python tools/e2e_test.py --shots /tmp/opc_shots
```

The test checks question bank integrity (every accepted answer passes the checker), a drill, a perfect show run, a pass-then-lose run, the daily challenge and streak, every screen, persistence, and the service worker.

## Project layout

| Path | What |
|---|---|
| `js/questions.js` | Question bank (original questions tagged by pattern and tier) |
| `js/patterns.js` | Pattern guide and game-day strategy |
| `js/store.js` | Storage, answer checking, adaptive picker, daily and streak logic |
| `js/app.js` | Screens, quiz runner, show simulation |
| `js/fx.js` | Web Audio sounds, haptics, confetti |
| `sw.js` | Offline cache (network-first) |
| `tools/` | Icon generator and e2e test |

## Adding questions

Append to `QUESTIONS` in `js/questions.js`:

```js
Q('seq22', 'seq', 30, 'What comes next?\n…', ['answer', 'alt answer'], 'Why it works.'),
Q('trk21', 'trick', 40, 'Question?', 'Correct option', 'Why.', ['Option A', 'Correct option', 'Option C']),
```

Typed answers are compared case- and punctuation-insensitively. List alternative spellings in the answers array.

## Roadmap

- [ ] Photo import: snap a real question, and Claude vision extracts the question, answer and pattern (via a Cloudflare Worker proxy)
- [ ] "Seen on the show" set, built from research into real AU and UK questions, with sources
- [ ] More questions at the 5% and 1% tiers
