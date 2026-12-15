// Prices skins on a deployed Empires contract. Dry run by default; add --send to spend gas.
//   node --env-file=.env scripts/add-skins.mjs --network testnet            (shows what would change)
//   node --env-file=.env scripts/add-skins.mjs --network mainnet --send
// Env: ADMIN_KEY (the Deployer key, the contract admin), EMPIRES_ADDRESS. RPC comes from the network flag.
// Flags: --ships (default) | --characters | --all, --crown 50, --kub 0.01
import { Wallet, JsonRpcProvider, Contract, parseEther, formatEther } from "ethers";
import { readFileSync } from "node:fs";
import { allSkins } from "../src/game/chain-data.js";

const arg = (name, fallback) => {
  const i = process.argv.indexOf("--" + name);
  return i < 0 ? fallback : process.argv[i + 1]?.startsWith("--") || process.argv[i + 1] === undefined ? true : process.argv[i + 1];
};
const NETWORKS = {
  testnet: { rpc: "https://rpc-testnet.bitkubchain.io", chainId: 25925n },
  mainnet: { rpc: "https://rpc.bitkubchain.io", chainId: 96n },
};
const net = NETWORKS[arg("network")];
if (!net) throw Error("Pass --network testnet or --network mainnet");
if (!process.env.ADMIN_KEY || !process.env.EMPIRES_ADDRESS) throw Error("Set ADMIN_KEY and EMPIRES_ADDRESS");

const kind = arg("all", false) ? null : arg("characters", false) ? "character" : "ship";
const ids = allSkins.filter((x) => !kind || x.kind === kind).map((x) => x.id);
const crownPrice = parseEther(String(arg("crown", "50")));
const kubPrice = parseEther(String(arg("kub", "0.01")));
const send = process.argv.includes("--send");

const abi = JSON.parse(readFileSync(new URL("../vendor/empires-chain/src/chain/abi.json", import.meta.url), "utf8")).Empires;
const provider = new JsonRpcProvider(net.rpc);
const chain = (await provider.getNetwork()).chainId;
if (chain !== net.chainId) throw Error(`RPC is chain ${chain}, expected ${net.chainId}`);
const admin = new Wallet(process.env.ADMIN_KEY, provider);
const empires = new Contract(process.env.EMPIRES_ADDRESS, abi, admin);
console.log(`${send ? "SENDING" : "dry run"} on chain ${chain} as ${admin.address}`);
console.log(`${ids.length} skins (${kind ?? "all"}) at ${formatEther(crownPrice)} CROWN / ${formatEther(kubPrice)} KUB`);

const { gasPrice } = await provider.getFeeData(); // KUB uses legacy gas
let sent = 0;
for (const id of ids) {
  const [c, k] = await Promise.all([empires.skinPriceCrown(id), empires.skinPriceKub(id)]);
  if (c === crownPrice && k === kubPrice) { console.log(id, "already priced"); continue; }
  console.log(id, send ? "pricing..." : "needs pricing (current " + formatEther(c) + " CROWN / " + formatEther(k) + " KUB)");
  if (!send) continue;
  if (c !== crownPrice) await (await empires.setSkinPrice(id, crownPrice, await empires.skinPriceUsdt(id), { type: 0, gasPrice })).wait();
  if (k !== kubPrice) await (await empires.setSkinKub(id, kubPrice, { type: 0, gasPrice })).wait();
  sent++;
}
if (send) {
  for (const id of ids) {
    const [c, k] = await Promise.all([empires.skinPriceCrown(id), empires.skinPriceKub(id)]);
    if (c !== crownPrice || k !== kubPrice) throw Error("Read-back mismatch for skin " + id);
  }
  console.log(`done, ${sent} skins priced, read back OK`);
}
