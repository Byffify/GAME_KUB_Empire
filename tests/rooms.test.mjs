import { test } from "node:test";
import assert from "node:assert/strict";
import { createServer } from "node:http";
import { service } from "../server/rooms.js";

test("private room, seat validation, all turns and lobby rematch", async (t) => {
  const server = createServer(service());
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  t.after(() => server.close());
  const post = async (op, user = {}, data = {}) => {
    const { code, token, rev } = user;
    const r = await fetch(
      "http://127.0.0.1:" + server.address().port + "/api/room",
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ op, code, token, rev, ...data }),
      },
    );
    return r.json();
  };
  const a = await post("create", {}, { name: "Ada", hidden: true });
  assert.equal((await post("list")).rooms.length, 0);
  let b = await post("join", a, { name: "Bob" });
  assert.notEqual(b.token, a.token);
  assert.ok(!JSON.stringify(b).includes(a.token));
  assert.ok((await post("start", a)).error);
  assert.ok((await post("seat", b, { seat: 0 })).error);
  b = await post("ready", b);
  const c = await post("join", a, { name: "Cal" });
  const d = await post("join", a, { name: "Dan" });
  assert.ok((await post("join", a, { name: "Eve" })).error);
  await post("ready", await post("sync", c));
  await post("ready", await post("sync", d));
  let state = await post("start", await post("sync", a));
  const play = (user, type) =>
    post("play", { ...user, rev: state.rev }, { action: { type } });
  assert.ok((await play(b, "roll")).error);
  const players = [a, b, c, d];
  for (let i = 0; i < 40; i++) {
    const player = players[i % 4];
    assert.equal(state.game.turn, i % 4);
    const old = state;
    state = await play(player, "roll");
    assert.ok(
      (
        await post(
          "play",
          { ...player, rev: old.rev },
          { action: { type: "end" } },
        )
      ).error,
    );
    state = await play(player, "end");
  }
  assert.equal(state.game.over, true);
  const { record, chronicle, seatOrder, audit } = state.receipt;
  assert.equal(audit.start.seedHash, state.game.diceCommitment.seedHash);
  assert.equal(audit.dice.rolls.length, 80);
  assert.equal(audit.end.rounds, 10);
  assert.deepEqual(audit.end.finished, [true, true, true, true]);
  assert.equal(state.game.rolls, undefined);
  assert.equal(record.humanSeats, 15);
  assert.deepEqual(seatOrder, ["spain", "england", "portugal", "netherlands"]);
  assert.equal(record.rounds, 10);
  assert.equal(
    record.chronicleHash,
    "0x" +
      (await import("node:crypto"))
        .createHash("sha256")
        .update(JSON.stringify(chronicle))
        .digest("hex"),
  );
  assert.equal((await post("sync", b)).receipt.record.matchId, record.matchId);
  assert.ok(!JSON.stringify(state.receipt).includes(a.token));
  assert.equal(state.game.chronicle, undefined);
  assert.equal((await post("return", await post("sync", a))).game, null);
  assert.equal((await post("sync", b)).members[1].ready, false);
});
