# 1% Club Trainer 🎬

A mobile web app (installable as a PWA) for training for **The 1% Club** (Australian format). It covers logic patterns, a full show simulation, daily challenges and adaptive drills.

## Features

- **Play the Show**: 15 questions from 90% down to 1%, with a 30s timer, AU rules (a $1,000 stake, one pass from 50%, a walk-away offer at 30%, and the $10k-share-or-pot choice at 1%), and simulated players and prize pot.
- **Daily Challenge**: 10 adaptive questions per day, with a streak counter.
- **1% Practice**: works through every 1%, ≤5% or ≤10% question, or only the real 📺 questions, with no repeats until you've seen them all.
- **Players**: separate progress per player (Marcus and Eunice to start; add more on the player screen).
- **Practice after elimination**: in the show, your official result is saved when you're out, but you can keep playing the rest of the ladder.
- **♾️ Endless**: brand-new questions from 17 code-based recipes that mirror real 1% questions (month codes, number-name sequences, digit-letter codes, self-counting questions and more). The code works out every answer. About a third of Show questions at 10% and below are also generated.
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
| `js/generators.js` | Endless question recipes with computed answers |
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

## Fresh-question batches

Every week or two, export a backup (⚙️ Settings, then Export) and upload it to this folder, or share the photos. Then ask Claude for a new batch. It writes 20–30 checked originals in the style of your imported questions and adds them to `js/questions.js`.

## Roadmap

- [x] Photo import: snap a question, and Cloudflare Workers AI (free) fills in the question, answer, pattern and tier. See [worker/README.md](worker/README.md). It can be swapped to Claude later.
- [x] Team bank: share questions from any phone. The Worker commits them to `data/shared.json` in this repo, and every phone syncs them. See [worker/README.md](worker/README.md#team-bank-sharing-questions-between-phones).
- [x] "Seen on the show" set: 35 real AU, UK and US questions, reworded, answer-checked and linked to sources
- [x] More 5% and 1% questions, plus a "hard end" playbook in Learn
- [ ] Picture-based real questions (most AU ones need the on-screen image)
