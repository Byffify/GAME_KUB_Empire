# Going live on KUB Mainnet

Mainnet spends real KUB. Do each step in order and stop at the first FIX or error.
The game and the contracts are separate, so friends adding sound or 3D models never change anything here.

## What you need
- About 1 KUB for the Deployer (deploy plus pricing 24 skins) and about 0.5 KUB for the Relayer (it pays gas to record each match).
- A Render service (Starter plan for the event, because Free sleeps and loses rooms).
- Never share keys. `DEPLOYER_KEY` stays on your computer. Only `RELAYER_KEY` goes to Render.

## 1. Make fresh wallets (never reuse Testnet keys)
```powershell
cd chain
npm ci
node scripts/new-wallets.js
```
It writes `chain/.env.mainnet` (gitignored) and prints two addresses. Back that file up privately.
Send KUB to both addresses from your own wallet.

## 2. Preflight (read only)
```powershell
$env:ENV_FILE=".env.mainnet"; npx hardhat run scripts/preflight.js --network kubMainnet
```
Every line must say OK. Chain id must be 96.

## 3. Deploy (spends KUB)
```powershell
$env:ENV_FILE=".env.mainnet"; $env:CONFIRM_MAINNET="yes"; npx hardhat run scripts/deploy.js --network kubMainnet
```
This deploys `Crown` and `Empires`, links them, and prices 12 character skins and 12 ship skins at 50 CROWN or 0.01 KUB. It reads every price back and fails if one is wrong.
Save the output. `chain/deployments/kubMainnet.json` holds the addresses and the deploy block.
Copy the contract addresses and the deploy tx hash from KUB Scan for the submission form.

## 4. Verify the source on KUB Scan
Open each contract on https://www.kubscan.com, choose Verify and Publish, compiler 0.8.24, optimizer on with 200 runs, EVM version istanbul. Use the flattened source: `npx hardhat flatten contracts/Empires.sol`. Verification flow is the explorer's own, so check its current form.

## 5. USDT (only when the organizers announce it)
Do not guess the address. When announced, call `setUsdt(address)` as the admin, then set USDT prices with `setSkinPrice`.

## 6. Point Render at Mainnet
In the Render dashboard, set these environment variables, then redeploy:

| Key | Value |
|---|---|
| `KUB_CHAIN_ID` | `96` |
| `KUB_RPC` | `https://rpc.bitkubchain.io` |
| `KUB_EXPLORER` | `https://www.kubscan.com` |
| `EMPIRES_ADDRESS` | from `kubMainnet.json` |
| `CROWN_ADDRESS` | from `kubMainnet.json` |
| `EMPIRES_BLOCK` | `block` from `kubMainnet.json` |
| `RELAYER_KEY` | the Relayer key from `.env.mainnet` (type it into Render yourself) |

Then open `/healthz` and the Store. The Store must show KUB Chain and skin prices.

## 7. Rehearse with small amounts
1. Open the site with a wallet on KUB Chain (chain 96) and play a 2 player match with both wallets bound.
2. Check the result link opens a confirmed tx on KUB Scan, and CROWN arrived (20 + 10 per VP + 30 for the winner).
3. Buy one skin with CROWN and one with 0.01 KUB. A second buy of the same skin must be refused.
4. Equip the skin, start a match, and check the portrait changes for everyone.

## 8. Collect for the submission form
Contract addresses, the deploy tx hash, one `startMatch`/`settleMatch` tx hash from the rehearsal, the public GitHub repo, and the KUB Developer Center link.

## Adding skins later (no new deploy)
Skin ids are 1-33 for characters (`nation*10+style`) and 101-133 for ships. To list new ones:
```powershell
$env:ADMIN_KEY="<deployer key>"; $env:EMPIRES_ADDRESS="0x..."
node scripts/add-skins.mjs --network mainnet --ships            # dry run
node scripts/add-skins.mjs --network mainnet --ships --send     # spends gas
```
A skin appears in the Store only once it has a price.
