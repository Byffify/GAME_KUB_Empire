// Makes the two Mainnet wallets (Deployer and Relayer) and writes their keys to chain/.env.mainnet.
// The keys never print. Only the addresses do. .env.mainnet is gitignored, so never send or commit it.
//   node scripts/new-wallets.js
const { Wallet } = require("ethers");
const fs = require("fs");
const file = ".env.mainnet";
if (fs.existsSync(file)) throw new Error(file + " already exists. Delete it yourself first if you really want new wallets.");
const deployer = Wallet.createRandom();
const relayer = Wallet.createRandom();
fs.writeFileSync(
  file,
  [
    "# Mainnet secrets. Never commit or send this file.",
    "DEPLOYER_KEY=" + deployer.privateKey,
    "RELAYER_KEY=" + relayer.privateKey,
    "RELAYER_ADDRESS=" + relayer.address,
    "KUB_MAINNET_RPC=https://rpc.bitkubchain.io",
    "",
  ].join("\n"),
  { mode: 0o600 },
);
console.log("Deployer (pays deploy gas, becomes admin):", deployer.address);
console.log("Relayer  (pays match-record gas, key goes to Render only):", relayer.address);
console.log("Saved keys to chain/" + file + ". Back it up somewhere private. Losing it loses admin control.");
