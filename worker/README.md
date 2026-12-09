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

## Notes

- Only `https://marcus-cheah.github.io` and localhost can call `/extract`. This stops other websites from using your free quota. A non-browser client can still fake the Origin header, but on the free plan the worst outcome is hitting the daily cap. You can't be charged.
- Models are tried in order: Llama 4 Scout first, then Llama 3.2 Vision. The first time Llama 3.2 is used, the Worker automatically accepts Meta's licence for your account.
- To switch to Claude later, add an `ANTHROPIC_API_KEY` secret and a Claude attempt at the top of `ATTEMPTS`. The app doesn't need any changes.
