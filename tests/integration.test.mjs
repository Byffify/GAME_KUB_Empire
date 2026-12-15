import test from "node:test";
import assert from "node:assert/strict";
import { fresh, command, act } from "../src/game/voyage.js";
import { toEngine, vector, production } from "../src/game/engine.js";
import { lanes, cities, nodeId } from "../src/game/map/board.mjs";
import { receipt } from "../server/finish.js";
import { readFile } from "node:fs/promises";
test("all Blender markers, board routes and backend IDs agree", async () => {
  const layout = JSON.parse(await readFile("src/scene/hex.json", "utf8"));
  const game = toEngine(fresh());
  assert.deepEqual(Object.keys(layout.points).sort(), [...cities].sort());
  for (const l of lanes) {
    assert.ok(layout.paths[l.id]?.length);
    assert.equal(game.lanes[l.backendId].from, nodeId(l.from));
    assert.equal(game.lanes[l.backendId].to, nodeId(l.to));
  }
  assert.equal(game.nodes.goldcoast.diceNumber, 12);
  assert.equal(game.nodes.spiceislands.resource, "Spice");
  assert.equal(Object.keys(production).length, 13);
});
test("backend port, upgrade and deliveries keep GDD costs and bonuses", () => {
  const s = fresh();
  s.dice = [2, 1];
  s.cargo[0].fill(10);
  act(s, "route", "lisbon--gold_coast");
  act(s, "port", "gold_coast");
  assert.deepEqual(s.cargo[0], [9, 9, 9, 9, 10]);
  act(s, "colony", "gold_coast");
  assert.deepEqual(s.cargo[0], [9, 9, 7, 9, 7]);
  assert.equal(toEngine(s).nodes.goldcoast.building, "colony");
  act(s, "deliver", "gold_coast");
  assert.deepEqual(s.cargo[0], [7, 8, 7, 9, 7]);
  assert.equal(s.vp[0], 4);
});
test("cargo offer, bank, receipt use the correct faction and resource order", async () => {
  const s = fresh(1);
  s.matchId = "integration";
  s.humans = [0, 3];
  s.dice = [1, 2];
  command(s, 1, { type: "trade", to: -1, give: 0, take: 4 });
  assert.deepEqual(s.cargo[1], [0, 2, 1, 1, 1]);
  command(s, 0, { type: "trade", to: 1, give: 0, take: 4, qty: 2 });
  command(s, 1, { type: "accept", deal: 1 });
  assert.deepEqual(
    vector(toEngine(s).players.england.resources),
    [2, 2, 1, 1, 0],
  );
  s.over = true;
  s.vp = [8, 1, 2, 3];
  const { record } = await receipt(s);
  assert.deepEqual(record.vp, [2, 1, 8, 3]);
  assert.equal(record.winner, 2);
  assert.equal(record.humanSeats, 12);
});
test("discovery rewards once and preserves ownership after capture", (t) => {
  const s = fresh();
  s.dice = [1, 3];
  s.cargo[0].fill(12);
  s.edges = { "lisbon--brazil": 0, "brazil--cape": 0 };
  act(s, "port", "cape");
  assert.equal(s.vp[0], 3);
  s.turn = 2;
  s.ports.gold_coast = 2;
  s.cargo[2].fill(10);
  t.mock.method(Math, "random", () => 0);
  Math.random.mock.mockImplementationOnce(() => 0.99);
  act(s, "attack", "cape");
  assert.equal(s.ports.cape, 2);
  assert.equal(toEngine(s).nodes.cape.discoveredBy, "portugal");
  assert.equal(s.vp[0], 2);
});
