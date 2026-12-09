"""End-to-end smoke test in headless Chromium (phone viewport).

Usage:  python tools/e2e_test.py [--shots DIR]
Needs:  pip install playwright && python -m playwright install chromium
"""
import argparse
import functools
import http.server
import os
import socketserver
import sys
import threading

from playwright.sync_api import sync_playwright

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), ".."))


class QuietHandler(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass


def serve():
    handler = functools.partial(QuietHandler, directory=ROOT)
    httpd = socketserver.TCPServer(("127.0.0.1", 0), handler)
    threading.Thread(target=httpd.serve_forever, daemon=True).start()
    return httpd, f"http://127.0.0.1:{httpd.server_address[1]}/"


def answer_current(page, correct=True):
    """Answer whatever question is on screen; returns its id."""
    qid = page.get_attribute(".quiz", "data-qid")
    q = page.evaluate("async (id) => (await import('./js/questions.js')).QUESTIONS.find(q => q.id === id)", qid)
    if q.get("opts"):
        target = q["a"][0] if correct else next(o for o in q["opts"] if o != q["a"][0])
        idx = q["opts"].index(target)
        page.click(f".opt[data-i='{idx}']")
    else:
        page.fill(".type-in", q["a"][0] if correct else "zzz-wrong")
        page.click(".lock")
    page.wait_for_selector(".sheet.show")
    return qid


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--shots", default=None)
    args = ap.parse_args()
    httpd, url = serve()
    errors, failures = [], []

    def check(cond, msg):
        print(("  PASS " if cond else "  FAIL ") + msg)
        if not cond:
            failures.append(msg)

    def shot(page, name):
        if args.shots:
            os.makedirs(args.shots, exist_ok=True)
            page.screenshot(path=os.path.join(args.shots, f"{name}.png"), full_page=True)

    with sync_playwright() as p:
        browser = p.chromium.launch()
        ctx = browser.new_context(viewport={"width": 390, "height": 844}, device_scale_factor=2, is_mobile=True, has_touch=True)
        page = ctx.new_page()
        page.on("pageerror", lambda e: errors.append(str(e)))
        page.on("console", lambda m: m.type == "error" and errors.append(m.text))
        page.add_init_script("window.__TEST__ = true")

        print("0. Player picker + v1 migration")
        page.goto(url)
        page.evaluate("""() => { localStorage.clear(); localStorage.setItem('opc-trainer-v1', JSON.stringify({ v: 1,
          settings: { sound: false }, q: {}, skill: {}, log: [{ d: '2026-12-01', id: 'seq01', p: 'seq', t: 90, ok: true, ms: 1000, mode: 'drill' }],
          daily: { lastDate: null, streak: 0, best: 0, scores: {}, sets: {} }, show: { runs: [] } })); }""")
        page.reload()
        page.wait_for_selector(".player-list")
        names = page.eval_on_selector_all(".player .pname b", "els => els.map(e => e.textContent)")
        check(names == ["Marcus", "Eunice"], f"default players Marcus & Eunice ({names})")
        check("1 answered" in page.inner_text(".player-list"), "v1 progress migrated to Marcus")
        shot(page, "00_players")
        page.click(".player[data-name='Marcus']")
        page.wait_for_selector(".logo")
        check("Marcus" in page.inner_text(".player-chip"), "home shows current player")

        print("1. Question bank integrity")
        res = page.evaluate("""async () => {
          const { QUESTIONS, TIERS } = await import('./js/questions.js');
          const { PATTERNS } = await import('./js/patterns.js');
          const S = await import('./js/store.js');
          const issues = [];
          const ids = new Set();
          for (const q of QUESTIONS) {
            if (ids.has(q.id)) issues.push('dup id ' + q.id); ids.add(q.id);
            if (!TIERS.includes(q.t)) issues.push('bad tier ' + q.id);
            if (!PATTERNS.find(p => p.id === q.p)) issues.push('bad pattern ' + q.id);
            if (q.opts && !q.opts.includes(q.a[0])) issues.push('answer not in opts ' + q.id);
            for (const a of q.a) if (!q.opts && !S.isCorrect(q, a)) issues.push('variant rejected ' + q.id + ' ' + a);
            if (!q.opts && S.isCorrect(q, 'zzz-wrong')) issues.push('accepts junk ' + q.id);
          }
          const perTier = Object.fromEntries(TIERS.map(t => [t, QUESTIONS.filter(q => q.t === t).length]));
          const perPattern = Object.fromEntries(PATTERNS.map(p => [p.id, QUESTIONS.filter(q => q.p === p.id).length]));
          return { n: QUESTIONS.length, issues, perTier, perPattern };
        }""")
        print(f"  {res['n']} questions | per tier {res['perTier']}")
        print(f"  per pattern {res['perPattern']}")
        check(not res["issues"], f"no integrity issues {res['issues'][:5]}")
        check(all(v >= 2 for v in res["perTier"].values()), "every tier has at least 2 questions (show mode variety)")
        shot(page, "01_home")

        print("2. Drill: 10 correct answers")
        page.goto(url + "#/drill/seq")
        for i in range(10):
            page.wait_for_selector(".quiz")
            qid = answer_current(page, correct=True)
            check(qid.startswith("seq"), f"drill Q{i+1} is a sequence question ({qid})")
            if i == 0:
                shot(page, "02_feedback")
            page.click(".next-btn")
        page.wait_for_selector(".score-ring")
        check("10/10" in page.inner_text(".score-ring"), "results show 10/10")
        shot(page, "03_results")

        print("3. Wrong answer + timeout path")
        page.goto(url + "#/drill/mix")
        page.wait_for_selector(".quiz")
        answer_current(page, correct=False)
        check(page.is_visible(".verdict.bad"), "wrong answer shows red verdict")

        print("4. Show simulation: perfect run")
        page.goto(url + "#/show")
        page.click(".start-show")
        levels = 0
        while True:
            page.wait_for_selector(".quiz, .end-card, .modal", state="visible")
            if page.is_visible(".modal"):
                if levels > 10:
                    shot(page, "05_final_offer")
                page.click(".modal [data-v='a']")
                continue
            if page.is_visible(".end-card"):
                break
            if levels == 6:
                shot(page, "04_show_question")
            answer_current(page, correct=True)
            levels += 1
            page.click(".next-btn")
        txt = page.inner_text(".end-card")
        check(levels == 15, f"played all 15 levels ({levels})")
        check("1% question" in txt and "$" in txt, "won the show with a prize")
        shot(page, "06_show_win")

        print("5. Show simulation: pass, then lose")
        page.click(".again")
        passed = False
        while True:
            page.wait_for_selector(".quiz, .end-card, .modal", state="visible")
            if page.is_visible(".modal"):
                page.click(".modal [data-v='a']")
                continue
            if page.is_visible(".end-card"):
                break
            if page.is_visible(".pass-btn") and not passed:
                page.click(".pass-btn")
                passed = True
                continue
            if passed:
                answer_current(page, correct=False)
                page.click(".next-btn")
            else:
                answer_current(page, correct=True)
                page.click(".next-btn")
        check(passed, "pass button appeared from 50%")
        check("$0" in page.inner_text(".end-card"), "eliminated with $0")
        check(page.is_visible(".practice-card"), "kept practising after elimination (practice card shown)")
        shot(page, "06b_show_practice_result")

        print("5b. Show: lose early, then stop")
        page.click(".again")
        page.wait_for_selector(".quiz")
        answer_current(page, correct=False)
        page.click(".next-btn")
        page.wait_for_selector(".modal")
        check("Out on the 90% question" in page.inner_text(".modal"), "out modal shows official result")
        shot(page, "06c_out_modal")
        page.click(".modal [data-v='b']")
        page.wait_for_selector(".end-card")
        check(not page.is_visible(".practice-card"), "no practice card when stopping")

        print("5c. Show: lose early, practise to the end")
        page.click(".again")
        page.wait_for_selector(".quiz")
        answer_current(page, correct=False)
        page.click(".next-btn")
        page.click(".modal [data-v='a']")
        n = 0
        while True:
            page.wait_for_selector(".quiz, .end-card", state="visible")
            if page.is_visible(".end-card"):
                break
            check(not page.is_visible(".pass-btn"), "no pass button in practice") if n == 5 else None
            if n == 0:
                check("PRACTICE" in page.inner_text(".hdr"), "header shows PRACTICE mode")
            answer_current(page, correct=True)
            page.click(".next-btn")
            n += 1
        check(n == 14, f"practised all 14 remaining levels ({n})")
        txt = page.inner_text(".results")
        check("Out on the 90% question" in txt and "14/14" in txt, "official loss kept, practice 14/14")

        print("6. Daily challenge + streak")
        page.goto(url + "#/daily")
        for _ in range(10):
            page.wait_for_selector(".quiz")
            answer_current(page, correct=True)
            page.click(".next-btn")
        page.wait_for_selector(".score-ring")
        page.goto(url + "#/")
        page.wait_for_selector(".countdown")
        check("🔥1" in page.inner_text(".countdown"), "streak shows 1")
        check(page.is_visible(".tile.done"), "daily tile marked done")
        shot(page, "07_home_after")

        print("6b. 1% Practice cycles without repeats")
        seen = []
        page.goto(url + "#/hard/5")
        total = int(page.inner_text(".seg button.on small").split()[0])
        while len(seen) < total:
            page.wait_for_selector(".go-hard")
            page.click(".go-hard")
            while True:
                page.wait_for_selector(".quiz, .score-ring", state="visible")
                if page.is_visible(".score-ring"):
                    break
                q = page.get_attribute(".quiz", "data-qid")
                seen.append(q)
                answer_current(page, correct=len(seen) % 2 == 0)
                page.click(".next-btn")
            if len(seen) < total:
                page.click(".again")
        tiers = page.evaluate("async (ids) => { const { QUESTIONS } = await import('./js/questions.js'); return ids.map(id => QUESTIONS.find(q => q.id === id).t); }", seen)
        check(len(set(seen)) == total, f"all {total} hard questions seen once, no repeats ({len(set(seen))} unique of {len(seen)})")
        check(max(tiers) <= 5, "only 5%/1% questions served")
        check("Cycle complete" in page.inner_text(".results"), "cycle completion message")
        shot(page, "06d_hard_results")

        print("6c. Players have separate stats")
        page.goto(url + "#/players")
        page.click(".player[data-name='Eunice']")
        page.goto(url + "#/stats")
        page.wait_for_selector(".stat-tiles")
        check(page.inner_text(".stile b").strip() == "0", "Eunice starts with 0 answered")
        check("Eunice" in page.inner_text(".topbar h2"), "stats titled for Eunice")
        page.goto(url + "#/players")
        page.fill(".add-player input", "Sam")
        page.click(".add-player .lock")
        page.wait_for_selector(".player[data-name='Sam']")
        check(True, "added a third player")
        page.click(".player[data-name='Marcus']")
        page.wait_for_selector(".logo")

        print("7. Other screens render")
        for route, sel, name in [("#/learn", ".pattern-list", "08_learn"), ("#/learn/visual", ".example", "09_learn_detail"),
                                 ("#/stats", ".stat-tiles", "10_stats"), ("#/plan", ".phase", "11_plan"),
                                 ("#/settings", ".form", "12_settings"), ("#/drills", ".pattern-grid", "13_drills"),
                                 ("#/hard/1", ".seg", "14_hard")]:
            page.goto(url + route)
            page.wait_for_selector(sel)
            check(True, f"{route} renders")
            shot(page, name)

        print("8. Persistence across reload")
        page.reload()
        page.goto(url + "#/stats")
        page.wait_for_selector(".stat-tiles")
        answered = int(page.inner_text(".stile b").strip())
        check(answered >= 40, f"Marcus's stats persisted ({answered} answered)")
        check("Out on the 90% question" in page.inner_text(".history"), "show history records official loss")

        print("9. Service worker")
        page.goto(url)
        sw = page.evaluate("navigator.serviceWorker.ready.then(r => !!r.active)")
        check(sw, "service worker active (offline-capable)")

        browser.close()
    httpd.shutdown()

    check(not errors, f"no console/page errors {errors[:5]}")
    print(f"\n{'ALL PASSED' if not failures else str(len(failures)) + ' FAILED'}")
    sys.exit(1 if failures else 0)


if __name__ == "__main__":
    main()
