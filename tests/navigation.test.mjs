import { test } from "node:test";
import assert from "node:assert/strict";
import { fresh, planDelivery, homes } from "../src/game/voyage.js";
import { cities } from "../src/game/map/board.mjs";
import { chart } from "../src/scene/view.js";
import { readFile } from "node:fs/promises";
import { checkGLB } from "../src/scene/map/loadWorld.mjs";

test("all four starting ports have a connected path to all 18 visible towns", () => {
  assert.deepEqual(Object.keys(chart).sort(), [...cities].sort());
  for (const [p, home] of homes.entries())
    for (const city of cities) {
      const plan = planDelivery(fresh(), p, city);
      assert.ok(plan, home + " → " + city);
      if (city !== home) assert.equal(plan.build[0].from, home);
    }
});
test("planner respects port obstructions, blockades, ownership and Pacific crossing", () => {
  const s = fresh(2);
  s.edges = { "seville--caribbean": 2, "caribbean--mexico": 2 };
  assert.deepEqual(
    planDelivery(s, 2, "canton").build.map((b) => b.id),
    ["mexico--canton"],
  );
  s.ports.mexico = 0;
  assert.equal(planDelivery(s, 2, "mexico").build.length, 0);
  assert.ok(!planDelivery(s, 2, "canton").path.includes("mexico--canton"));
  s.blocks["seville--caribbean"] = 1;
  s.edges["lisbon--seville"] = 0;
  assert.equal(planDelivery(s, 2, "mexico"), null);
});
test("Blender scene includes every dock and textured geometry", async () => {
  const scene = await checkGLB(await readFile("art/blender/Archipelago.glb"));
  assert.equal(Object.keys(scene.positions).length, 18);
  assert.equal(scene.routes.length, 26);
  assert.ok(scene.meshCount > 20);
});
