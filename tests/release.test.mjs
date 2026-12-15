import test from "node:test";
import assert from "node:assert/strict";
import {
  fresh,
  roll,
  command,
  reachable,
  end,
  bot,
} from "../src/game/voyage.js";
import { privateView } from "../src/game/systems.js";
test("7 draws and 12 draws plus production even when isolated", (t) => {
  const s = fresh();
  t.mock.method(Math, "random", () => 0.99);
  s.ports.gold_coast = 2;
  s.blocks["lisbon--gold_coast"] = 1;
  roll(s);
  assert.deepEqual(s.dice, [6, 6]);
  assert.equal(s.hands[0].length, 2);
  assert.equal(s.cargo[2][4], 2);
  end(s);
  Math.random.mock.mockImplementationOnce(() => 0);
  roll(s);
  assert.deepEqual(s.dice, [1, 6]);
  assert.equal(s.hands[1].length, 2);
  assert.equal(s.cargo[1][4], 0);
});
test("exclusive construction, completion and limit", () => {
  const s = fresh(1);
  s.dice = [3, 3];
  s.cargo[1].fill(40);
  const build = (id) => command(s, 1, { type: "step", id });
  build("london--lisbon");
  build("london--virginia");
  assert.ok(!reachable(s).has("lisbon"));
  assert.throws(() => build("london--amsterdam"));
  s.turn = 0;
  assert.throws(() => command(s, 0, { type: "route", id: "london--lisbon" }));
  s.turn = 1;
  build("london--lisbon");
  assert.ok(reachable(s).has("lisbon"));
  build("london--amsterdam");
});
test("private cards, counter, stale acceptance, turn and item ownership", () => {
  const s = fresh();
  s.dice = [1, 3];
  s.cargo[1].fill(20);
  s.turn = 1;
  command(s, 1, { type: "craft", id: "Compass" });
  s.turn = 0;
  command(s, 1, { type: "trade", to: 2, give: "Compass", take: "Builder" });
  assert.deepEqual(privateView(s, 0).deals, []);
  assert.deepEqual(privateView(s, 0).hands[1], [null]);
  assert.throws(() => command(s, 2, { type: "accept", deal: 1 }));
  command(s, 2, { type: "trade", to: 1, give: "Builder", take: "Compass" });
  s.turn = 1;
  assert.throws(() => command(s, 2, { type: "accept", deal: 1 }));
  command(s, 1, { type: "accept", deal: 2 });
  assert.equal(s.vp[1], 2);
  assert.equal(s.relics.Compass.owner, 2);
  assert.equal(s.hands[2].length, 0);
  assert.throws(() => command(s, 1, { type: "craft", id: "Compass" }));
});
test("random numbers, timer, bot round progression both modes", () => {
  for (let i = 0; i < 50; i++) {
    const s = fresh(i % 4, { quick: i % 2, shuffle: true });
    assert.equal(s.seconds, i % 2 ? 45 : 180);
    const numbers = Object.values(s.production).map((a) => a[1]);
    assert.ok(
      numbers.every(
        (n) => n !== 7 && numbers.filter((k) => k === n).length <= 2,
      ),
    );
    for (let j = 0; j < 4 * s.limit && !s.over; j++) bot(s);
    assert.ok(s.over);
  }
});
test("spell costs, single use and winning craft", () => {
  const s = fresh();
  s.vp[0] = 7;
  s.dice = [2, 3];
  s.cargo[0].fill(10);
  command(s, 0, { type: "spell", id: "Builder" });
  command(s, 0, { type: "buy", id: "" });
  assert.throws(() => command(s, 0, { type: "spell", id: s.hands[0][0] }));
  command(s, 0, { type: "craft", id: "Ledger" });
  assert.equal(s.over, true);
});
