# Deploying the off-chain side on Vercel

Vercel serves `dist/` (the client) and `api/room.js` (the same room service the Node server uses).

## Set up
1. Import the repo in Vercel. `vercel.json` sets the build to `npm run build` and the output to `dist`.
2. Environment variables (Production), never committed:
   - `KUB_RPC`, `EMPIRES_ADDRESS`, `CROWN_ADDRESS`, `EMPIRES_BLOCK` (the deploy block, from `deployments/*.json`), `KUB_CHAIN_ID` (25925 Testnet, 96 Mainnet), `KUB_EXPLORER`
   - `RELAYER_KEY` (server only; Testnet key for Testnet, a fresh key for Mainnet)
3. Leave the variables unset to run with chain recording off.

## Limit you must know
Rooms live in the memory of one function instance. Vercel can run several instances, and it can freeze an
instance between requests. That breaks rooms (players land on different instances) and can cut the relayer
queue short. It is fine for a demo with one table, not for a reliable event.
Before Mainnet, pick one:
- move room state to a shared store (Upstash Redis or Vercel KV), or
- keep Vercel for the client and point `/api/room` at the Node server (`npm start`, `Dockerfile`) with a rewrite.
