import test from "node:test";
import assert from "node:assert/strict";
import { fresh, act, end, roll, reachable } from "../src/game/voyage.js";
test("first shipment is gated, consumes goods once and resets turn", () => {
  const s = fresh();
  assert.throws(() => act(s, "route", "lisbon--gold_coast"));
  roll(s);
  assert.throws(() => act(s, "deliver"));
  act(s, "route", "lisbon--gold_coast");
  act(s, "deliver");
  assert.equal(s.vp[0], 3);
  assert.deepEqual(s.cargo[0].slice(0, 4), [1, 1, 1, 1]);
  assert.throws(() => act(s, "deliver"));
  end(s);
  assert.equal(s.turn, 1);
  for (let i = 1; i < 4; i++) {
    roll(s);
    end(s);
  }
  assert.equal(s.round, 2);
  assert.equal(s.dice.length, 0);
});
test("rival port allows arrival but blocks transit", () => {
  const s = fresh();
  s.edges = { "lisbon--brazil": 0, "brazil--cape": 0 };
  assert.ok(reachable(s).has("cape"));
  s.ports.brazil = 2;
  assert.ok(reachable(s).has("brazil"));
  assert.ok(!reachable(s).has("cape"));
});
test("game stops by round ten", () => {
  const s = fresh();
  for (let i = 0; i < 45; i++) {
    if (!s.over) roll(s);
    if (!s.over) end(s);
  }
  assert.ok(s.over && s.round <= 10);
});
