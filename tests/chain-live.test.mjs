import { test } from "node:test";
import assert from "node:assert/strict";
import { createServer } from "node:http";
import * as sdk from "../vendor/empires-chain/sdk/index.js";
import { service } from "../server/rooms.js";
import { createLive, chainFromEnv } from "../server/chain-live.js";
import { matchEvent, chainSeatByGameSeat } from "../src/game/chain-data.js";
import { Wallet } from "ethers";
import { fresh } from "../src/game/voyage.js";

const CHAIN_ID = "0x" + "aa".repeat(32);
const TX = "0x" + "bc".repeat(32);

// A stand-in for the relayer queue: records every call, and lets the test play "tx confirmed" or "tx failed".
function fakeQueue() {
  const calls = { start: [], emit: [], end: [] };
  let cb;
  return {
    calls,
    make: (callbacks) => {
      cb = callbacks;
      return {
        startMatch: (id, players, opt) => (calls.start.push({ id, players, opt }), { matchId: CHAIN_ID }),
        emit: (id, ev) => calls.emit.push({ id, ev }),
        endMatch: async (id, args) => (calls.end.push({ id, args }), TX),
      };
    },
    confirm: (job, hash = TX) => cb.onConfirmed({ job, hash, matchId: CHAIN_ID }),
    fail: (job) => cb.onFailed({ job, matchId: CHAIN_ID, error: new Error("rpc down") }),
  };
}

test("chain recording stays off without configuration", async () => {
  assert.equal(await chainFromEnv({}), null);
  assert.equal(await chainFromEnv({ KUB_RPC: "x", RELAYER_KEY: "y" }), null);
});

test("game events reach the queue as chain events, in chain seat order, without awaiting", () => {
  const q = fakeQueue();
  const live = createLive(sdk, q.make);
  const game = fresh(0, { spread: true });
  game.matchId = "m1";
  game.humans = [0, 1];
  const source = live.diceSource();
  live.start(game, source);
  assert.deepEqual(q.calls.start[0].opt, { humans: 2, seed: source.reveal });
  assert.deepEqual(q.calls.start[0].players, [null, null, null, null]);
  matchEvent(game, "Delivery", 0, 5, 3); // game seat 0 is Portugal = chain seat 2
  matchEvent(game, "UniqueBuilt", 2, 1);
  assert.deepEqual(q.calls.emit.map((c) => c.ev), [
    { kind: "Delivery", player: 2, a: 5, round: game.round, b: 3 },
    { kind: "UniqueBuilt", player: 0, a: 1, round: game.round },
  ]);
  assert.equal(game.matchEvents.length, 2); // the local record is untouched
});

test("a chain failure never breaks the game loop", () => {
  const live = createLive(sdk, () => ({
    startMatch: () => { throw new Error("boom"); },
    emit: () => { throw new Error("boom"); },
    endMatch: async () => {},
  }));
  const game = fresh(0, { spread: true });
  game.matchId = "m2";
  game.humans = [0];
  const origError = console.error;
  console.error = () => {};
  try {
    live.start(game, live.diceSource());
    matchEvent(game, "Delivery", 0, 1, 1);
  } finally { console.error = origError; }
  assert.equal(game.matchEvents.length, 1);
});

async function playFullMatch(live) {
  const server = createServer(service({ chain: live }));
  await new Promise((r) => server.listen(0, "127.0.0.1", r));
  const post = async (op, user = {}, data = {}) =>
    (await fetch("http://127.0.0.1:" + server.address().port + "/api/room", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ op, code: user.code, token: user.token, rev: user.rev, ...data }),
    })).json();
  const a = await post("create", {}, { name: "Ada", hidden: true });
  const others = [];
  for (const name of ["Bob", "Cal", "Dan"]) others.push(await post("join", a, { name }));
  for (const o of others) await post("ready", await post("sync", o));
  let state = await post("start", await post("sync", a));
  const players = [a, ...others];
  for (let i = 0; i < 40; i++) {
    const p = players[i % 4];
    state = await post("play", { ...p, rev: state.rev }, { action: { type: "roll" } });
    state = await post("play", { ...p, rev: state.rev }, { action: { type: "end" } });
  }
  return { server, post, a, state };
}

test("online match: chain dice are committed, the match is recorded once, and the result screen follows the queue", async (t) => {
  const q = fakeQueue();
  const live = createLive(sdk, q.make);
  const { server, post, a, state } = await playFullMatch(live);
  t.after(() => server.close());
  assert.equal(state.game.over, true);

  assert.equal(q.calls.start.length, 1);
  assert.equal(q.calls.start[0].opt.humans, 4);
  const audit = state.receipt.audit;
  assert.equal(audit.dice.algorithm, "keccak-abi-v1");
  assert.equal(audit.start.seedHash, sdk.seedHashOf(q.calls.start[0].opt.seed));
  assert.equal(audit.dice.seed, q.calls.start[0].opt.seed);
  // every logged roll must reproduce from the revealed seed with the chain formula
  for (const r of audit.dice.rolls) assert.equal(sdk.rollDie(audit.dice.seed, r.playerIdx, r.rollNo), r.value);

  assert.equal(q.calls.end.length, 1, "settle is requested once even though the client polls");
  await post("sync", a); await post("sync", a);
  assert.equal(q.calls.end.length, 1);
  const end = q.calls.end[0].args;
  assert.deepEqual(end, { ...audit.end });
  assert.equal(end.rounds, 10);
  assert.deepEqual(end.finished, [true, true, true, true]);

  assert.equal(state.receipt.chain.status, "pending");
  q.confirm("settleMatch");
  const done = await post("sync", a);
  assert.equal(done.receipt.chain.status, "confirmed");
  assert.equal(done.receipt.chain.hash, TX);
  assert.equal(done.receipt.record.matchId, state.receipt.record.matchId);
});

test("online match: a failed relayer transaction shows as failed and keeps the local record", async (t) => {
  const q = fakeQueue();
  const { server, post, a } = await playFullMatch(createLive(sdk, q.make));
  t.after(() => server.close());
  q.fail("recordEvent");
  const r = await post("sync", a);
  assert.equal(r.receipt.chain.status, "failed");
  assert.equal(r.receipt.chain.failed[0].message, "rpc down");
  assert.ok(r.receipt.record && r.receipt.audit);
});

// ---- wallet binding ----

async function lobby(chain) {
  const server = createServer(service({ chain }));
  await new Promise((r) => server.listen(0, "127.0.0.1", r));
  const post = async (op, user = {}, data = {}) =>
    (await fetch(`http://127.0.0.1:${server.address().port}/api/room`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ op, code: user.code, token: user.token, rev: user.rev, ...data }),
    })).json();
  const a = await post("create", {}, { name: "Ada", hidden: true });
  const b = await post("join", a, { name: "Bob" });
  return { server, post, a, b };
}
const liveWithAuth = (q) =>
  createLive(sdk, q.make, { auth: sdk.createAuth({ provider: { getCode: async () => "0x" } }) });
async function bind(post, user, wallet) {
  const ch = await post("wallet-challenge", user);
  return post("wallet-verify", user, { nonce: ch.nonce, address: wallet.address, signature: await wallet.signMessage(ch.message) });
}

test("wallet binding: a signed message binds the wallet to the seat, and start snapshots it in chain order", async (t) => {
  const q = fakeQueue();
  const { server, post, a, b } = await lobby(liveWithAuth(q));
  t.after(() => server.close());
  const wa = Wallet.createRandom(), wb = Wallet.createRandom();
  assert.equal((await bind(post, a, wa)).wallet, wa.address);
  assert.equal((await bind(post, b, wb)).wallet, wb.address);
  const view = await post("sync", a);
  assert.equal(view.wallet, wa.address);
  assert.deepEqual(view.members.map((m) => m.bound), [true, true]);
  assert.ok(!JSON.stringify(view).includes(wb.address), "other captains' addresses are not shown");
  await post("ready", await post("sync", b));
  await post("start", await post("sync", a));
  const players = q.calls.start[0].players;
  assert.equal(players[chainSeatByGameSeat[view.me]], wa.address);
  assert.equal(players.filter(Boolean).length, 2);
  assert.equal(q.calls.start[0].opt.humans, 2);
  assert.ok((await post("wallet-challenge", a)).error, "no binding after the match has started");
});

test("wallet binding: a forged signature, a reused nonce, a stolen challenge and a second seat are all refused", async (t) => {
  const { server, post, a, b } = await lobby(liveWithAuth(fakeQueue()));
  t.after(() => server.close());
  const wa = Wallet.createRandom(), mallory = Wallet.createRandom();
  const ch = await post("wallet-challenge", a);
  const forged = await post("wallet-verify", a, { nonce: ch.nonce, address: wa.address, signature: await mallory.signMessage(ch.message) });
  assert.match(forged.error, /ลายเซ็นไม่ตรง/);
  assert.match((await post("wallet-verify", a, { nonce: ch.nonce, address: wa.address, signature: await wa.signMessage(ch.message) })).error, /หมดอายุหรือถูกใช้/);
  const ch2 = await post("wallet-challenge", a);
  const stolen = await post("wallet-verify", b, { nonce: ch2.nonce, address: wa.address, signature: await wa.signMessage(ch2.message) });
  assert.match(stolen.error, /another seat/);
  assert.equal((await bind(post, a, wa)).wallet, wa.address);
  assert.match((await bind(post, b, wa)).error, /1 กระเป๋าต่อ 1 ที่นั่ง/);
});

test("wallet binding: changing nation or clearing releases the wallet, and it is offline when chain recording is off", async (t) => {
  const { server, post, a, b } = await lobby(liveWithAuth(fakeQueue()));
  t.after(() => server.close());
  const wb = Wallet.createRandom();
  await bind(post, b, wb);
  const moved = await post("seat", await post("sync", b), { seat: 3 });
  assert.equal(moved.wallet, null);
  await bind(post, moved, wb);
  assert.equal((await post("wallet-clear", await post("sync", moved))).wallet, null);
  assert.equal((await bind(post, a, wb)).wallet, wb.address, "released wallet is free again");

  const off = await lobby(null);
  t.after(() => off.server.close());
  assert.match((await off.post("wallet-challenge", off.a)).error, /offline/);
});

test("leaderboard: served from a cached read, and offline when chain recording is off", async (t) => {
  let reads = 0;
  const reader = { leaderboard: async () => (reads++, [{ address: "0x" + "11".repeat(20), earned: 60n * 10n ** 18n, wins: 1 }]) };
  const live = createLive(sdk, fakeQueue().make, { reader, shop: { empires: "0x1", crown: "0x2", block: 5 } });
  const a = await lobby(live), b = await lobby(null);
  t.after(() => { a.server.close(); b.server.close(); });
  const rows = (await a.post("leaderboard")).rows;
  assert.deepEqual(rows, [{ address: "0x" + "11".repeat(20), earned: "60000000000000000000", wins: 1 }]);
  await a.post("leaderboard");
  assert.equal(reads, 1, "second view is cached");
  assert.deepEqual((await a.post("sync", a.a)).chain.shop, { empires: "0x1", crown: "0x2", block: 5 });
  assert.match((await b.post("leaderboard")).error, /offline/);
});

test("store: prices come from the contract through the server, and the store is offline without chain recording", async (t) => {
  const e = { skinPriceCrown: async (id) => BigInt(id) * 10n ** 18n, skinPriceKub: async () => 10n ** 16n }; // 12 character + 12 ship skins
  const shop = { empires: "0x1", crown: "0x2", block: 5 };
  const live = createLive(sdk, fakeQueue().make, { reader: { empires: e }, shop });
  const a = await lobby(live), b = await lobby(null);
  t.after(() => { a.server.close(); b.server.close(); });
  const r = await a.post("store");
  assert.equal(r.chainId, 25925);
  assert.deepEqual(r.shop, shop);
  assert.equal(Object.keys(r.prices).length, 24);
  assert.deepEqual(r.prices[21], { crown: String(21n * 10n ** 18n), kub: String(10n ** 16n) });
  assert.match((await b.post("store")).error, /offline/);
});

// ---- equip ----
const liveWithSkins = (owned) =>
  createLive(sdk, fakeQueue().make, {
    auth: sdk.createAuth({ provider: { getCode: async () => "0x" } }),
    reader: { empires: { owned: async (addr, id) => owned.has(addr + ":" + id), skinPriceCrown: async () => 0n, skinPriceKub: async () => 0n } },
    shop: { empires: "0x1", crown: "0x2", block: 5 },
  });
// seat 0 is Portugal, whose chain nation is 2: skins 21-23 and ships 121-123
test("equip: only skins the wallet owns on chain, for its own nation, and only after binding", async (t) => {
  const wa = Wallet.createRandom();
  const live = liveWithSkins(new Set([wa.address + ":21", wa.address + ":121", wa.address + ":11"]));
  const { server, post, a } = await lobby(live);
  t.after(() => server.close());
  const view = async () => (await post("sync", a)).members[0].equip;
  const eq = async (skin, kind) => post("equip", { ...(await post("sync", a)) }, { skin, kind });

  assert.match((await eq(21)).error, /Bind your wallet/);
  await bind(post, a, wa);
  assert.match((await eq(22)).error, /do not own/, "a skin the wallet does not own is refused");
  assert.match((await eq(11)).error, /another nation/, "an owned skin of another nation is refused");
  assert.match((await eq(999)).error, /Unknown skin/);
  assert.match((await eq("21; drop")).error, /Unknown skin/);
  assert.deepEqual(await view(), {});

  assert.ok(!(await eq(21)).error);
  assert.ok(!(await eq(121)).error);
  assert.deepEqual(await view(), { character: 21, ship: 121 });
  assert.ok(!(await eq(null, "ship")).error);
  assert.deepEqual(await view(), { character: 21 });
  // changing the wallet drops the equips, because the new wallet may not own them
  await post("wallet-clear", await post("sync", a));
  assert.deepEqual(await view(), {});
});

test("equip: skins are snapshotted into the match at Start and recorded in the audit seats", async (t) => {
  const wa = Wallet.createRandom();
  const live = liveWithSkins(new Set([wa.address + ":23", wa.address + ":122"]));
  const { server, post, a, b } = await lobby(live);
  t.after(() => server.close());
  await bind(post, a, wa);
  const seat = (await post("sync", a)).me;
  assert.equal(seat, 0);
  await post("equip", await post("sync", a), { skin: 23 });
  await post("equip", await post("sync", a), { skin: 122 });
  await post("ready", await post("sync", b));
  const st = await post("start", await post("sync", a));
  assert.deepEqual(st.game.skinIds, [23, null, null, null]);
  assert.deepEqual(st.game.shipSkinIds, [122, null, null, null]);
  assert.ok((await post("equip", st, { skin: 21 })).error, "no equipping once the match runs");
});

test("store: ship skins are listed only once they are priced", async (t) => {
  const priced = new Set([101, 111, 1, 2]);
  const e = { skinPriceCrown: async (id) => (priced.has(id) ? 5n * 10n ** 19n : 0n), skinPriceKub: async (id) => (priced.has(id) ? 10n ** 16n : 0n) };
  const live = createLive(sdk, fakeQueue().make, { reader: { empires: e }, shop: { empires: "0x1", crown: "0x2", block: 5 } });
  const { server, post } = await lobby(live);
  t.after(() => server.close());
  assert.deepEqual(Object.keys((await post("store")).prices).map(Number).sort((x, y) => x - y), [1, 2, 101, 111]);
});
