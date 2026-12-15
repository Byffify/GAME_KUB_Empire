// Plays one 4-captain online match through the real room service and records it on KUB.
// KUB_RPC=... RELAYER_KEY=... EMPIRES_ADDRESS=... node tools/chain-smoke.mjs
import { createServer } from "node:http";
import { service } from "../server/rooms.js";
import { chainFromEnv } from "../server/chain-live.js";
import { Wallet, JsonRpcProvider, Contract, formatEther } from "ethers";
import * as sdk from "../vendor/empires-chain/sdk/index.js";

const live = await chainFromEnv();
if (!live) { console.error("Set KUB_RPC, RELAYER_KEY and EMPIRES_ADDRESS"); process.exit(1); }
const server = createServer(service({ chain: live }));
await new Promise((r) => server.listen(0, "127.0.0.1", r));
const post = async (op, user = {}, data = {}) =>
  (await fetch(`http://127.0.0.1:${server.address().port}/api/room`, {
    method: "POST", headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ op, code: user.code, token: user.token, rev: user.rev, ...data }),
  })).json();
const a = await post("create", {}, { name: "Ada", hidden: true });
const others = [];
for (const name of ["Bob", "Cal", "Dan"]) others.push(await post("join", a, { name }));
// two captains bind fresh throwaway wallets (real signatures, nothing is funded)
const wallets = [Wallet.createRandom(), Wallet.createRandom()];
for (const [i, user] of [a, others[0]].entries()) {
  const ch = await post("wallet-challenge", user);
  const r = await post("wallet-verify", user, { nonce: ch.nonce, address: wallets[i].address, signature: await wallets[i].signMessage(ch.message) });
  if (r.error) throw Error(r.error);
}
for (const o of others) await post("ready", await post("sync", o));
let state = await post("start", await post("sync", a));
const players = [a, ...others];
for (let i = 0; i < 40; i++) {
  const p = players[i % 4];
  state = await post("play", { ...p, rev: state.rev }, { action: { type: "roll" } });
  state = await post("play", { ...p, rev: state.rev }, { action: { type: "end" } });
}
console.log("match over:", state.game.over, "| algorithm:", state.receipt.audit.dice.algorithm);
for (let i = 0; i < 40; i++) {
  const { receipt } = await post("sync", a);
  const c = receipt.chain;
  if (c.status !== "pending") {
    console.log("chain status:", c.status, c.failed?.length ? JSON.stringify(c.failed) : "");
    for (const t of c.txs) console.log(" ", t.job, `${c.explorer}/tx/${t.hash}`);
    break;
  }
  await new Promise((r) => setTimeout(r, 3000));
}
const provider = new JsonRpcProvider(process.env.KUB_RPC);
const empires = new Contract(process.env.EMPIRES_ADDRESS, sdk.abi.Empires, provider);
const crown = new Contract(await empires.crown(), sdk.abi.ERC20, provider);
for (const w of wallets) console.log("CROWN", w.address.slice(0, 10), formatEther(await crown.balanceOf(w.address)), "| wins", Number(await empires.wins(w.address)));
server.close();
