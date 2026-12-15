// Live check of every token action on a deployed server: bind wallet, play, settle, CROWN payout, buy skin with CROWN.
// URL=https://... KEYS=keys.json EMPIRES_ADDRESS=... CROWN_ADDRESS=... EMPIRES_BLOCK=... node tools/live-token-test.mjs
import { readFileSync } from "node:fs";
import { Wallet, JsonRpcProvider, Contract, formatEther } from "ethers";
const U = process.env.URL;
const rpc = new JsonRpcProvider("https://rpc-testnet.bitkubchain.io");
const wallets = JSON.parse(readFileSync(process.env.KEYS, "utf8")).map((k) => new Wallet(k, rpc));
const post = async (d) => { const r = await (await fetch(U + "/api/room", { method: "POST", headers: { "Content-Type": "application/json", Origin: U }, body: JSON.stringify(d) })).json(); if (r.error) throw Error(d.op + ": " + r.error); return r; };
const call = (op, u, extra = {}) => post({ op, code: u.code, token: u.token, rev: u.rev, ...extra });

const a = await post({ op: "create", name: "Ada", hidden: true });
const users = [a];
for (const n of ["Bob", "Cal", "Dan"]) users.push(await post({ op: "join", code: a.code, name: n }));
for (const [i, w] of wallets.entries()) {
  const ch = await call("wallet-challenge", users[i]);
  const r = await call("wallet-verify", users[i], { nonce: ch.nonce, address: w.address, signature: await w.signMessage(ch.message) });
  console.log("bound seat", i, r.wallet === w.address ? "ok" : "MISMATCH");
}
// token action: the same address cannot be bound to a second seat
try { const ch = await call("wallet-challenge", users[2]); await call("wallet-verify", users[2], { nonce: ch.nonce, address: wallets[0].address, signature: await wallets[0].signMessage(ch.message) }); console.log("duplicate bind: ALLOWED (bug)"); } catch (e) { console.log("duplicate bind refused:", e.message); }
for (let i = 1; i < 4; i++) await call("ready", await call("sync", users[i]));
let st = await call("start", await call("sync", a));
for (let i = 0; i < 40; i++) {
  const p = users[i % 4];
  st = await post({ op: "play", code: p.code, token: p.token, rev: st.rev, action: { type: "roll" } });
  st = await post({ op: "play", code: p.code, token: p.token, rev: st.rev, action: { type: "end" } });
}
console.log("match over:", st.game.over);
let c;
for (let i = 0; i < 40; i++) { c = (await call("sync", a)).receipt.chain; if (c.status !== "pending") break; await new Promise((r) => setTimeout(r, 3000)); }
console.log("chain:", c.status, c.hash ? c.explorer + "/tx/" + c.hash : "", c.failed?.length ? JSON.stringify(c.failed) : "");

const crown = new Contract(process.env.CROWN_ADDRESS, ["function balanceOf(address) view returns (uint256)"], rpc);
const bal = await Promise.all(wallets.map((w) => crown.balanceOf(w.address)));
bal.forEach((b, i) => console.log("CROWN seat", i, formatEther(b)));
const wi = bal[0] >= bal[1] ? 0 : 1;

globalThis.window = {
  ethereum: { async request({ method, params = [] }) {
    if (method === "eth_requestAccounts" || method === "eth_accounts") return [wallets[wi].address];
    if (method === "eth_chainId") return "0x6545";
    if (method === "eth_sendTransaction") { const { to, data, value, gasPrice } = params[0]; return (await wallets[wi].sendTransaction({ to, data, value, type: 0, gasPrice })).hash; }
    return rpc.send(method, params);
  } },
  addEventListener() {}, removeEventListener() {}, dispatchEvent() {},
};
const { readOwned, buy } = await import("../src/shop.js");
const shop = { empires: process.env.EMPIRES_ADDRESS, crown: process.env.CROWN_ADDRESS, block: Number(process.env.EMPIRES_BLOCK) };
const skin = 11;
console.log("offer before:", JSON.stringify(await readOwned(shop, 25925, [skin])));
await buy(shop, 25925, skin, "crown");
const after = await readOwned(shop, 25925, [skin]);
console.log("offer after: ", JSON.stringify(after));
try { await buy(shop, 25925, skin, "crown"); console.log("second buy: ALLOWED (bug)"); } catch (e) { console.log("second buy refused:", e.message); }
