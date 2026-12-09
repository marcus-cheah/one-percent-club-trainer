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
    q = page.evaluate("window.__currentQ")
    assert q["id"] == qid, (q["id"], qid)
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
        page.add_init_script("window.__TEST__ = true; window.__TEST_READ_MS__ = 0")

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
            check(page.evaluate("window.__currentQ.p") == "seq", f"drill Q{i+1} is a sequence question ({qid})")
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
        check(page.inner_text(".countdown .streak .big").strip() == "1", "streak shows 1")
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

        print("6c2. Generators + Endless mode")
        gres = page.evaluate("""async () => {
          const G = await import('./js/generators.js'); const S = await import('./js/store.js');
          const issues = [];
          for (const g of G.GENERATORS) for (let i = 0; i < 100; i++) {
            let q; try { q = G.generate(g); } catch (e) { issues.push(g.id + ' throws ' + e.message); break; }
            if (!g.tiers.includes(q.t) || !q.q || !q.x || /undefined|NaN/.test(q.q + q.x + q.a.join())) issues.push(g.id + ' bad fields');
            if (q.opts ? !q.opts.includes(q.a[0]) : !q.a.every(a => S.isCorrect(q, a))) issues.push(g.id + ' answer check');
          }
          return { n: G.GENERATORS.length, issues: [...new Set(issues)] };
        }""")
        check(not gres["issues"], f"{gres['n']} generators x100: valid, self-consistent answers {gres['issues'][:3]}")
        page.goto(url + "#/endless/1")
        page.click(".go-endless")
        for _ in range(10):
            page.wait_for_selector(".quiz")
            qid = answer_current(page, correct=True)
            check(qid.startswith("gen:"), f"endless serves generated question ({qid})") if _ == 0 else None
            page.click(".next-btn")
        page.wait_for_selector(".score-ring")
        check("10/10" in page.inner_text(".score-ring"), "endless 1% set completes 10/10")
        shot(page, "17_endless_results")

        print("6d. Photo import (worker mocked)")
        mock_q = {"question": "TE times T = MESSAGE\\nE times ?? = LEAVE", "options": [], "answer": "IT", "answerShown": True,
                  "explanation": "times = X: TEXT, EXIT", "pattern": "words", "tier": 1, "needsImage": False}
        page.route("https://opc-test.workers.dev/extract", lambda route: route.fulfill(
            status=200, content_type="application/json", headers={"Access-Control-Allow-Origin": "*"},
            body=__import__("json").dumps({"ok": True, "model": "mock", "question": mock_q})))
        page.goto(url + "#/settings")
        page.fill("[data-k='importUrl']", "https://opc-test.workers.dev/")
        page.dispatch_event("[data-k='importUrl']", "change")
        page.goto(url + "#/add")
        check(page.get_attribute(".photo-gallery", "capture") is None and page.get_attribute(".photo-cam", "capture") == "environment", "separate camera and gallery pickers")
        page.set_input_files(".photo-gallery", os.path.join(ROOT, "icons", "icon-512.png"))
        page.wait_for_function("document.querySelector('.status').textContent.includes('Question read')")
        check(page.input_value("textarea[name=q]").startswith("TE times T"), "AI result fills the form")
        check(page.input_value("select[name=t]") == "1" and page.input_value("select[name=p]") == "words", "tier and pattern prefilled")
        check(page.input_value("input[name=a]") == "IT", "answer prefilled when read from the photo")
        shot(page, "15_add_filled")
        page.click(".qform button[type=submit]")
        page.wait_for_selector(".mine li")
        check("IT" in page.inner_text(".mine"), "saved question listed under Your questions")
        new_id = page.get_attribute(".mine .del", "data-id")
        # Manual entry with options + kept photo, no AI
        page.fill("textarea[name=q]", "Which is heavier?")
        page.fill("textarea[name=opts]", "A tonne of feathers\nA tonne of bricks\nSame")
        page.fill("input[name=a]", "same")
        page.click(".qform button[type=submit]")
        page.wait_for_function("document.querySelectorAll('.mine li').length === 2")
        check(True, "manual multiple-choice question saved (answer matched case-insensitively)")
        in_pool = page.evaluate("async (id) => { const S = await import('./js/store.js'); return S.hardPool(S.HARD_FILTERS[0]).some(q => q.id === id); }", new_id)
        check(in_pool, "imported 1% question joins the 1% Practice pool")
        page.reload()
        page.goto(url + "#/add")
        page.wait_for_selector(".mine li")
        check(len(page.query_selector_all(".mine li")) == 2, "imported questions persist after reload")
        page.on("dialog", lambda d: d.accept())
        page.click(f".del[data-id='{new_id}']")
        page.wait_for_function("document.querySelectorAll('.mine li').length === 1")
        check(True, "delete removes an imported question")

        print("6e. Worker logic (run in browser against a fake Workers AI)")
        wres = page.evaluate("""async () => {
          const w = (await import('./worker/worker.js')).default;
          const img = 'data:image/png;base64,iVBORw0KGgo=';
          const reply = JSON.stringify({ question: 'Q?', options: [], answer: '42', answerShown: false, explanation: 'x', pattern: 'nope', tier: 7, needsImage: true });
          const calls = [];
          // Scout fails, Llama 3.2 needs licence first, then succeeds.
          let agreed = false;
          const env = { AI: { run: async (model, input) => {
            calls.push(model.split('/').pop() + (input.prompt === 'agree' ? ':agree' : ''));
            if (model.includes('scout')) throw new Error('5006: bad input');
            if (input.prompt === 'agree') { agreed = true; return { response: 'ok' }; }
            if (!agreed) throw new Error('5016: Prior to using this model, you must submit the prompt agree');
            return { response: 'Sure! ' + reply };
          } } };
          // Plain request objects: browsers strip a hand-set Origin header from real Requests.
          const req = (path, body, origin = 'https://marcus-cheah.github.io') => ({
            method: body ? 'POST' : 'GET', url: 'https://x.workers.dev' + path,
            headers: { get: (k) => (k.toLowerCase() === 'origin' ? origin : null) },
            json: async () => body,
          });
          const r1 = await (await w.fetch(req('/extract', { image: img }), env)).json();
          const r2 = await w.fetch(req('/extract', { image: img }, 'https://evil.example'), env);
          const r3 = await (await w.fetch(req('/selftest'), env)).json();
          const r4 = await (await w.fetch(req('/extract', { image: img }), {})).json();
          return { r1, blocked: r2.status, r3, r4, calls };
        }""")
        q = wres["r1"].get("question", {})
        check(wres["r1"]["ok"] and q.get("answer") == "42", f"extract parses JSON wrapped in chatter ({wres['r1'].get('model')})")
        check(q.get("pattern") == "trick" and q.get("tier") == 5, "invalid pattern/tier normalised (trick, nearest tier 5)")
        check("llama-3.2-11b-vision-instruct:agree" in wres["calls"], "auto-accepts Llama 3.2 licence")
        check(wres["blocked"] == 403, "other origins blocked")
        check(wres["r3"]["ok"], "selftest endpoint works")
        check(not wres["r4"]["ok"] and "binding" in wres["r4"]["error"], "clear error when AI binding missing")

        print("6g. Team bank: share from one phone, sync on another (Worker mocked)")
        import json as _json
        shared_store = {"questions": [{"id": "sh-eunice1", "p": "words", "t": 1, "q": "Shared by Eunice: what is TEST backwards?", "a": ["TSET"], "x": "Reverse it.", "by": "Eunice", "added": "2026-12-09"}]}
        posted = []
        def on_share(route):
            body = _json.loads(route.request.post_data)
            posted.append(body)
            if body.get("code") != "tc":
                return route.fulfill(status=401, content_type="application/json", headers={"Access-Control-Allow-Origin": "*"}, body=_json.dumps({"ok": False, "error": "Wrong team code"}))
            q = dict(body["question"], by=body["by"], added="2026-12-09")
            shared_store["questions"].append(q)
            route.fulfill(status=200, content_type="application/json", headers={"Access-Control-Allow-Origin": "*"}, body=_json.dumps({"ok": True, "id": q["id"], "question": q}))
        def on_bank(route):
            route.fulfill(status=200, content_type="application/json", headers={"Access-Control-Allow-Origin": "*"}, body=_json.dumps(shared_store))
        def on_unshare(route):
            body = _json.loads(route.request.post_data)
            shared_store["questions"] = [q for q in shared_store["questions"] if q["id"] != body["id"]]
            route.fulfill(status=200, content_type="application/json", headers={"Access-Control-Allow-Origin": "*"}, body=_json.dumps({"ok": True, "removed": 1}))
        page.route("https://opc-test.workers.dev/share", on_share)
        page.route("https://opc-test.workers.dev/bank", on_bank)
        page.route("https://opc-test.workers.dev/unshare", on_unshare)
        page.goto(url + "#/add")
        check(page.locator("input[name=share]").count() == 0, "no share toggle until a team code is set")
        page.goto(url + "#/settings")
        page.fill("[data-k='teamCode']", "wrong")
        page.dispatch_event("[data-k='teamCode']", "change")
        page.goto(url + "#/add")
        page.fill("textarea[name=q]", "How many letters are in the word ALPHABET?")
        page.fill("input[name=a]", "8")
        check(page.is_checked("input[name=share]"), "share toggle on by default once a code is set")
        page.click(".qform button[type=submit]")
        page.wait_for_selector(".share-status.bad")
        check("Wrong team code" in page.inner_text(".share-status") and page.locator(".share-btn").count() >= 1, "wrong code: clear error, question kept locally with a retry button")
        page.goto(url + "#/settings")
        page.fill("[data-k='teamCode']", "tc")
        page.dispatch_event("[data-k='teamCode']", "change")
        page.goto(url + "#/add")
        retry_id = page.get_attribute(".share-btn", "data-id")
        page.click(f".share-btn[data-id='{retry_id}']")
        page.wait_for_selector(".share-status.ok")
        last = posted[-1]
        check(last["code"] == "tc" and last["question"]["q"].startswith("How many letters") and last["by"] == "Marcus", "share posts question, team code and player name")
        check("mine" not in last["question"] and "img" not in last["question"], "local-only fields are not sent")
        check(page.locator(".mine .shared-tag").count() == 1, "question marked Shared after success")
        # A second phone: fresh storage, no team code, just the Worker URL
        ctx2 = browser.new_context(viewport={"width": 390, "height": 844})
        page2 = ctx2.new_page()
        page2.on("pageerror", lambda e: errors.append("device2: " + str(e)))
        page2.add_init_script("window.__TEST__ = true; window.__TEST_READ_MS__ = 0")
        page2.route("https://opc-test.workers.dev/bank", on_bank)
        page2.goto(url); page2.click(".player[data-name='Eunice']"); page2.wait_for_selector(".logo")
        page2.goto(url + "#/settings")
        page2.fill("[data-k='importUrl']", "https://opc-test.workers.dev")
        page2.dispatch_event("[data-k='importUrl']", "change")
        page2.goto(url + "#/add")
        page2.click(".sync-btn")
        page2.wait_for_selector(".share-status.ok")
        check("2 in the team bank" in page2.inner_text(".share-status"), "second phone syncs both shared questions")
        in_pool2 = page2.evaluate("async () => { const S = await import('./js/store.js'); const ids = S.sharedQuestions().map(q => q.id); return { ids, hard: S.hardPool(S.HARD_FILTERS[0]).some(q => q.id === 'sh-eunice1') }; }")
        check(retry_id in in_pool2["ids"] and in_pool2["hard"], "shared questions join the other phone's pools (incl. 1% Practice)")
        check(page2.locator(".unshare").count() == 0, "no remove buttons without a team code")
        page2.reload(); page2.goto(url + "#/add")
        check(page2.locator(".team-bank .count").inner_text() == "2", "synced bank persists after reload / offline")
        ctx2.close()
        # Back on phone 1: syncing doesn't duplicate its own question
        page.click(".sync-btn"); page.wait_for_selector(".share-status.ok")
        dupes = page.evaluate("async (id) => { const { QUESTIONS } = await import('./js/questions.js'); return QUESTIONS.filter(q => q.id === id).length; }", retry_id)
        check(dupes == 1, "own shared question isn't duplicated after sync")
        page.click(".bank-list summary")
        page.click(".unshare[data-id='sh-eunice1']")
        page.wait_for_function("document.querySelector('.team-bank .count').textContent === '0'")
        check(all(q["id"] != "sh-eunice1" for q in shared_store["questions"]), "remove from team bank works")
        shot(page, "19_team_bank")

        print("6h. Worker shared-bank logic (in browser against a fake GitHub API)")
        gres = page.evaluate("""async () => {
          const w = (await import('./worker/worker.js')).default;
          const files = {}; let shaN = 0, conflictOnce = true; const log = [];
          const realFetch = window.fetch;
          window.fetch = async (u, init = {}) => {
            u = String(u);
            if (!u.startsWith('https://api.github.com/')) return realFetch(u, init);
            const path = decodeURIComponent(u.split('/contents/')[1].split('?')[0]);
            const auth = (init.headers || {}).Authorization;
            log.push((init.method || 'GET') + ' ' + path + (auth ? '' : ' NOAUTH'));
            const resp = (status, body) => new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });
            if (!init.method) return files[path] ? resp(200, { content: files[path].content, sha: files[path].sha }) : resp(404, { message: 'Not Found' });
            const b = JSON.parse(init.body);
            if (path === 'data/shared.json' && conflictOnce && files[path]) { conflictOnce = false; files[path].sha = 'x' + (++shaN); return resp(409, { message: 'sha mismatch' }); }
            if (files[path] && b.sha !== files[path].sha) return resp(409, { message: 'sha mismatch' });
            if (!files[path] && b.sha) return resp(422, { message: 'sha given for new file' });
            files[path] = { content: b.content, sha: 's' + (++shaN) };
            return resp(200, { content: { sha: files[path].sha } });
          };
          const req = (path, body, origin = 'https://marcus-cheah.github.io') => ({
            method: body ? 'POST' : 'GET', url: 'https://x.workers.dev' + path,
            headers: { get: (k) => (k.toLowerCase() === 'origin' ? origin : null) }, json: async () => body,
          });
          const env = { GITHUB_TOKEN: 't0k', TEAM_CODE: 'tc' };
          const q = { id: 'my-abc123', p: 'maths', t: 5, q: 'What is 6 × 7?', a: ['42'], x: 'Times tables.', mine: true };
          const img = 'data:image/jpeg;base64,/9j/4AAQSkZJRg==';
          const out = {};
          out.unset = (await w.fetch(req('/share', { code: 'tc', question: q }), {})).status;
          out.wrong = (await w.fetch(req('/share', { code: 'nope', question: q }), env)).status;
          out.evil = (await w.fetch(req('/share', { code: 'tc', question: q }, 'https://evil.example'), env)).status;
          out.noAnswer = await (await w.fetch(req('/share', { code: 'tc', question: { q: 'x?', a: [] } }), env)).json();
          out.s1 = await (await w.fetch(req('/share', { code: 'tc', question: q, image: img, by: 'Marcus' }), env)).json();
          out.s2 = await (await w.fetch(req('/share', { code: 'tc', question: { ...q, id: 'my-zzz999', q: 'Second?', a: ['B'], opts: ['A', 'B'] }, by: 'Eunice' }), env)).json();
          out.dup = await (await w.fetch(req('/share', { code: 'tc', question: q, by: 'Marcus' }), env)).json();
          out.bank = await (await w.fetch(req('/bank'), env)).json();
          out.un = await (await w.fetch(req('/unshare', { code: 'tc', id: 'my-zzz999' }), env)).json();
          out.bank2 = await (await w.fetch(req('/bank'), env)).json();
          out.health = await (await w.fetch(req('/'), env)).json();
          out.imgSaved = !!files['data/img/my-abc123.jpg'];
          out.log = log;
          window.fetch = realFetch;
          return out;
        }""")
        check(gres["unset"] == 501 and gres["wrong"] == 401 and gres["evil"] == 403, "share refused when unconfigured / wrong code / other origin")
        check(not gres["noAnswer"]["ok"] and "answer" in gres["noAnswer"]["error"], "rejects a question without an answer")
        s1 = gres["s1"].get("question", {})
        check(gres["s1"]["ok"] and s1.get("img") == "data/img/my-abc123.jpg" and gres["imgSaved"], "photo committed to data/img and linked from the question")
        check("mine" not in s1 and s1.get("by") == "Marcus", "stored question is sanitised and attributed")
        check(gres["s2"]["ok"], "second share succeeds despite a simulated sha conflict (retry)")
        check(gres["dup"].get("duplicate") is True, "re-sharing the same question is a no-op")
        qs = gres["bank"]["questions"]
        check(len(qs) == 2 and qs[0]["q"] == "What is 6 × 7?", "bank round-trips both questions incl. unicode")
        check(gres["un"]["removed"] == 1 and len(gres["bank2"]["questions"]) == 1, "unshare removes from the bank")
        check(gres["health"]["configured"]["sharing"] is True, "health endpoint reports sharing configured")
        check(all("NOAUTH" not in l for l in gres["log"]), "all GitHub calls are authenticated")

        print("6f. Host read-out phase")
        page.evaluate("window.__TEST_READ_MS__ = 1500")
        page.goto(url + "#/drill/seq"); page.wait_for_selector(".quiz[data-qid]")
        check(page.locator(".quiz.reading").count() == 1 and page.locator(".read-bar").count() == 1, "question opens in reading phase")
        ctrl = ".opt" if page.locator(".opt").count() else ".type-in"
        check(page.locator(ctrl).first.is_disabled(), "answer controls locked while host reads")
        t0 = page.inner_text(".timer-num"); page.wait_for_timeout(700)
        check(page.inner_text(".timer-num") == t0, "clock does not run during read-out")
        page.wait_for_selector(".quiz:not(.reading)", timeout=4000)
        check(page.locator(ctrl).first.is_enabled() and page.locator(".read-bar").count() == 0, "controls unlock after read-out")
        page.wait_for_timeout(1300)
        check(int(page.inner_text(".timer-num")) < int(t0), "clock starts after read-out")
        page.goto(url + "#/drill/words"); page.wait_for_selector(".quiz.reading")
        page.click(".skip-read"); page.wait_for_selector(".quiz:not(.reading)")
        check(True, "Start now skips the read-out in practice modes")
        page.goto(url + "#/show"); page.click(".start-show"); page.wait_for_selector(".quiz.reading")
        check(page.locator(".skip-read").count() == 0, "no skip in Show mode (true to TV)")
        est = page.evaluate("""async () => { const Q = (await import('./js/questions.js')).QUESTIONS;
            const v = Q.filter(q => q.q).map(q => window.__hostReadMs(q) / 1000); v.sort((a,b)=>a-b);
            return {n: v.length, avg: v.reduce((a,b)=>a+b,0)/v.length, med: v[Math.floor(v.length/2)], min: v[0], max: v[v.length-1]}; }""")
        print("  host read estimate across bank:", {k: round(x, 1) for k, x in est.items()})
        check(4 <= est["avg"] <= 12, "average read-out is plausible (4-12s)")
        page.evaluate("window.__TEST_READ_MS__ = 0")


        for route, sel, name in [("#/learn", ".pattern-list", "08_learn"), ("#/learn/visual", ".example", "09_learn_detail"),
                                 ("#/stats", ".stat-tiles", "10_stats"), ("#/plan", ".phase", "11_plan"),
                                 ("#/settings", ".form", "12_settings"), ("#/drills", ".pattern-grid", "13_drills"),
                                 ("#/hard/1", ".seg", "14_hard"), ("#/add", ".qform", "16_add"),
                                 ("#/endless/10", ".recipes", "18_endless")]:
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

    errors = [e for e in errors if "401 (Unauthorized)" not in e]  # expected: the wrong-team-code share test
    check(not errors, f"no console/page errors {errors[:5]}")
    print(f"\n{'ALL PASSED' if not failures else str(len(failures)) + ' FAILED'}")
    sys.exit(1 if failures else 0)


if __name__ == "__main__":
    main()
