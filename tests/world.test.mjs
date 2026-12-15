import test from "node:test";
import assert from "node:assert/strict";
import terrain from "../src/scene/spread-terrain.json" with { type: "json" };
import { fresh, planDelivery, act, bot, reason } from "../src/game/voyage.js";
import { homesFor, delivers } from "../src/game/engine.js";
import { lanesFor, cityId } from "../src/game/map/board.mjs";
import { laneInfo } from "../src/game/systems.js";

test("world layout matches all playable cities and routes", () => {
  const s = fresh(0, { spread: true });
  const homes = homesFor(s);
  assert.deepEqual(homes, ["brazil", "london", "mexico", "java"]);
  const points = Object.keys(terrain.points).map(cityId);
  assert.equal(points.length, 18);
  assert.equal(lanesFor(s).length, 26);
  for (const { from, to, id, backendId } of lanesFor(s)) {
    assert.ok(points.includes(from) && points.includes(to));
    assert.ok(!homes.includes(from) || !homes.includes(to));
    if (laneInfo(s, id).kind === "Sea")
      assert.ok(terrain.paths[backendId].every((p) => p.length > 1));
  }
  for (const shuffle of [false, true]) {
    const rolls = Object.values(
      fresh(0, { spread: true, shuffle }).production,
    ).map(([, roll]) => roll);
    assert.equal(rolls.length, 17);
    for (const n of rolls)
      assert.ok(
        n >= 2 &&
          n <= 12 &&
          n !== 7 &&
          rolls.filter((x) => x === n).length <= 2,
      );
  }
});

for (let p = 0; p < 4; p++)
  test(
    "world home " + p + " can extend a route, deliver, settle and upgrade",
    () => {
      const s = fresh(p, { spread: true });
      s.dice = [2, 1];
      s.cargo[p].fill(20);
      const { id, from, to } = planDelivery(s, p).build[0];
      assert.equal(from, homesFor(s)[p]);
      assert.equal(delivers(s, to), false);
      act(s, "step", id);
      assert.equal(delivers(s, to), false);
      act(s, "route", id);
      assert.equal(delivers(s, to), true);
      assert.ok(reason(s, "route", id));
      act(s, "deliver");
      assert.equal(s.vp[p], 3);
      act(s, "port", to);
      assert.equal(s.ports[to], p);
      act(s, "colony", to);
      assert.equal(s.colonies[to], true);
    },
  );

test("world bots finish both match lengths", () => {
  for (const quick of [false, true]) {
    const s = fresh(0, { spread: true, quick });
    for (let i = 0; i < s.limit * 4 && !s.over; i++) bot(s);
    assert.equal(s.over, true);
    assert.ok(s.round === s.limit || Math.max(...s.vp) >= s.goal);
  }
});
