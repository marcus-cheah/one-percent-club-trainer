# Photo import Worker (Cloudflare Workers AI)

Reads a photo of a 1% Club question and returns the question text, answer, pattern and tier as JSON. It runs on Workers AI's free daily allowance, with no API key.

## Deploy (dashboard, about 5 minutes)

1. Go to https://dash.cloudflare.com and open **Workers & Pages**, then **Create**.
2. Choose **Start with Hello World** (or **Create Worker**). Name it `opc-photo-import`, then click **Deploy**.
3. Click **Edit code**, delete everything, paste the contents of [`worker.js`](worker.js), then click **Deploy**.
4. Go back to the Worker and open **Settings**, then **Bindings**. Choose **Add binding**, then **Workers AI**. Set the variable name to `AI`, then save and deploy.
5. Copy the Worker URL, which looks like `https://opc-photo-import.<your-subdomain>.workers.dev`.
6. Check it works by opening `<url>/selftest`. You should see `"ok": true`.
7. In the app, go to ⚙️ **Settings**, then **Photo import URL**, and paste the URL.

## Team bank (sharing questions between phones)

The same Worker can save shared questions into this GitHub repo: `data/shared.json`, with photos in `data/img/`. Every phone pulls them with **Sync** on the Add screen. The app also syncs on launch, at most every 10 minutes.

1. **Create a GitHub token.** Go to https://github.com/settings/personal-access-tokens/new and choose **Fine-grained token**.
   - **Repository access:** Only select repositories, then pick `one-percent-club-trainer`.
   - **Permissions:** Repository permissions, then **Contents: Read and write**. Leave everything else as no access.
   - **Expiration:** set it past the show date, for example 1 March 2027.
2. **Paste the latest [`worker.js`](worker.js) into the Worker.** Click **Edit code**, replace everything, then click **Deploy**.
3. **Add two secrets.** Open the Worker's **Settings**, then **Variables and Secrets**, then **Add**. Set the type to **Secret** for both:
   - `GITHUB_TOKEN`: the token from step 1.
   - `TEAM_CODE`: any passphrase you choose. Players need it to share or remove questions; syncing doesn't need it.
4. **Check it.** Open the Worker URL. It should show `"sharing": true`.
5. **Set up each phone.** In the app, go to **Settings**, then **Team code**, and enter the passphrase.

Each shared question becomes a commit by "1% Club Trainer" on `main`, and GitHub Pages rebuilds in about a minute. Phones read the bank live through the Worker's `/bank` endpoint, so they don't wait for the rebuild. Photos may take about a minute to appear.

## Notes

- Only `https://marcus-cheah.github.io` and localhost can call `/extract`. This stops other websites from using your free quota. A non-browser client can still fake the Origin header, but on the free plan the worst outcome is hitting the daily cap. You can't be charged.
- Models are tried in order: Llama 4 Scout first, then Llama 3.2 Vision. The first time Llama 3.2 is used, the Worker automatically accepts Meta's licence for your account.
- To switch to Claude later, add an `ANTHROPIC_API_KEY` secret and a Claude attempt at the top of `ATTEMPTS`. The app doesn't need any changes.
