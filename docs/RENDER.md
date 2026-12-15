# Deploying on Render

One Docker web service serves the client, `/api/room` and the relayer queue (rooms stay in one process).

1. render.com, New, Blueprint, pick this repo. `render.yaml` fills in everything except the secret.
2. When asked, paste `RELAYER_KEY` (the Testnet relayer key). Do not add `DEPLOYER_KEY`.
3. Wait for the build (it runs the tests), then open `https://<name>.onrender.com/healthz`.

Free plan: the service sleeps after about 15 minutes without traffic, the next request takes up to a minute,
and a sleeping service loses its rooms. Use the Starter plan (always on) for the real event.
For Mainnet, change `KUB_*`, the two addresses and `EMPIRES_BLOCK`, and use a fresh relayer key.
