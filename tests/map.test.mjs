import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { checkGLB, readScene } from "../src/scene/map/loadWorld.mjs";
import { anchorNames, validateNames } from "../src/scene/map/anchors.mjs";
import { lanes } from "../src/game/map/board.mjs";

test("hex map connects each playable lane to its two ports", async () => {
  const { points, paths } = JSON.parse(
    await readFile("src/scene/hex.json", "utf8"),
  );
  assert.equal(Object.keys(points).length, 18);
  assert.equal(Object.keys(paths).length, 26);
  for (const { id } of lanes) {
    const [a, b] = id.split("--");
    const path = paths[id];
    assert.equal(path.length, id === "mexico--canton" ? 2 : 1);
    assert.deepEqual(path[0][0], points[a], id);
    assert.deepEqual(path.at(-1).at(-1), points[b], id);
  }
});

const bytes = await readFile("art/city-markers.glb");
test("template loads through binary loader and CLI with identical coordinates", async () => {
  const gltf = await new GLTFLoader().parseAsync(
    Uint8Array.from(bytes).buffer,
    "",
  );
  const { positions, routes } = readScene(gltf);
  assert.deepEqual(positions, (await checkGLB(bytes)).positions);
  assert.equal(Object.keys(positions).length, 18);
  assert.equal(new Set(routes.map((r) => r.id)).size, 26);
  assert.deepEqual(
    routes.filter((r) => r.segments.length === 2).map((r) => r.id),
    ["mexico--canton"],
  );
  for (const route of routes)
    for (const segment of route.segments) assert.ok(segment.every(Boolean));
});
test("nested parent transform is applied once, external root transform excluded", async () => {
  const nodes = anchorNames.map((name, i) => ({
    name,
    translation: [i, 0, 1],
  }));
  nodes.push({
    children: nodes.map((_, i) => i),
    translation: [3, 4, 5],
    scale: [2, 2, 2],
  });
  const gltf = await new GLTFLoader().parseAsync(
    { asset: { version: "2.0" }, nodes, scenes: [{ nodes: [18] }] },
    "",
  );
  gltf.scene.position.x = 100;
  assert.deepEqual(readScene(gltf).positions.lisbon, [5, 4, 7]);
});
test("reject incomplete or ambiguous exports", async () => {
  assert.throws(
    () => validateNames(anchorNames.slice(1)),
    /Missing CITY_london/,
  );
  assert.throws(
    () => validateNames([...anchorNames, "CITY_london"]),
    /Duplicate/,
  );
  assert.throws(
    () => validateNames([...anchorNames, "CITY_london.001"]),
    /Unknown/,
  );
  assert.throws(
    () => validateNames([...anchorNames, "EXIT_west"]),
    /both EXIT/,
  );
  await assert.rejects(checkGLB(bytes.subarray(0, 50)), /complete/);
});
