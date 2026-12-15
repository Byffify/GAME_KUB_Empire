# Deploying on Railway (recommended)

One Node process serves the client, `/api/room` and the relayer queue, so rooms live in one place.
Vercel cannot do this: rooms are lost between function instances (measured on the live site).

1. railway.com, New Project, Deploy from GitHub repo, pick this repo. `railway.json` selects the `Dockerfile`.
2. Variables (service Variables tab): `KUB_RPC`, `KUB_CHAIN_ID`, `KUB_EXPLORER`, `EMPIRES_ADDRESS`, `CROWN_ADDRESS`,
   `EMPIRES_BLOCK`, `RELAYER_KEY`. Do not set `PORT`; Railway sets it. Do not add `DEPLOYER_KEY`.
3. Settings, Networking, Generate Domain.
4. Check `https://<domain>/healthz`, then play a match.

Keep one replica. Rooms are in memory, and a redeploy ends running matches.
