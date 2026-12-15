import * as T from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import {
  HEX_MAP,
  BOARD_SCALE,
  BOARD_CENTRE,
  axialToWorld,
  hexCityPoint,
} from "../art/MODEL/kub-game-hexmap/src/world/hexMap.ts";
import {
  hexLaneRoutes,
  hexBoardLanes,
} from "../art/MODEL/kub-game-hexmap/src/world/hexLanes.ts";
import { lanes, cities } from "../src/game/map/board.mjs";
const source = (id) => id.replaceAll("_", "");
const base = "/art/MODEL/kub-game-hexmap/public/models/";
export async function paint() {
  const images = {},
    points = {},
    paths = {};
  const loader = new GLTFLoader(),
    renderer = new T.WebGLRenderer({
      antialias: true,
      alpha: true,
      preserveDrawingBuffer: true,
    });
  renderer.setSize(2460, 1230);
  const scene = new T.Scene(),
    camera = new T.OrthographicCamera(-26, 26, 13, -13, 0.01, 120);
  camera.position.set(0, 65, 14);
  camera.lookAt(0, 0, 0);
  const light = new T.DirectionalLight(0xfff0d6, 2.3);
  light.position.set(-17, 35, 16);
  scene.add(light, new T.HemisphereLight(0xffffff, 0xffe4cd, 1.9));
  const land = new T.Group();
  scene.add(land);
  const kit = (await loader.loadAsync(base + "hex/hex_tiles.glb")).scene;
  kit.traverse((m) => {
    if (m.isMesh) m.material.side = T.FrontSide;
  });
  function add(name, x, z, rot = 0) {
    const tile = kit.getObjectByName(name).clone();
    tile.position.set(x, 0, z);
    tile.rotation.y += rot;
    land.add(tile);
  }
  for (const t of HEX_MAP) {
    let [x, z] = axialToWorld(t.q, t.r);
    x -= BOARD_CENTRE[0];
    z -= BOARD_CENTRE[1];
    const hash = ((t.q * 73856093) ^ (t.r * 19349663)) >>> 0;
    add("hex_base", x, z);
    add("hex_rim", x, z);
    add(
      "hex_" + t.terrain + "_" + (hash % 2 ? "b" : "a"),
      x,
      z,
      (((hash >> 3) % 6) * Math.PI) / 3,
    );
    if (t.isCitySpot) add("city_pad", x, z);
  }
  renderer.render(scene, camera);
  images.hexboard = renderer.domElement.toDataURL("image/webp", 0.96);
  const project = ([x, z]) => {
    const p = new T.Vector3(x / BOARD_SCALE, 0.43, z / BOARD_SCALE).project(
      camera,
    );
    return [+((p.x + 1) * 50).toFixed(3), +((1 - p.y) * 50).toFixed(3)];
  };
  cities.forEach((id) => (points[id] = project(hexCityPoint(source(id)))));
  const routes = hexLaneRoutes();
  for (const { lane, parts, playable } of hexBoardLanes(
    lanes.map((l) => ({ ...l, from: source(l.from), to: source(l.to) })),
  )) {
    if (!playable) throw Error(lane.id);
    paths[lane.id] = parts.map((id) => routes.get(id).map(project));
  }
  scene.remove(land);
  renderer.setSize(384, 384);
  for (const [i, name] of [
    "Anne",
    "Henry",
    "Captain_Barbarossa",
    "Mako",
  ].entries()) {
    const model = (
      await loader.loadAsync(base + "quaternius/Characters_" + name + ".glb")
    ).scene;
    model.traverse((m) => {
      if (m.name.startsWith("Weapon")) m.visible = false;
    });
    scene.add(model);
    const bounds = new T.Box3().setFromObject(model, true),
      size = bounds.getSize(new T.Vector3()),
      center = bounds.getCenter(new T.Vector3());
    const radius = size.y * 0.35;
    const portrait = new T.OrthographicCamera(
      -radius,
      radius,
      radius,
      -radius,
      0.001,
      size.y * 15,
    );
    center.y = bounds.max.y - radius * 0.88;
    portrait.position
      .copy(center)
      .add(new T.Vector3(size.y * 0.8, size.y * 0.36, size.y * 3));
    portrait.lookAt(center);
    renderer.render(scene, portrait);
    images["captain-" + i] = renderer.domElement.toDataURL("image/webp", 0.96);
    scene.remove(model);
  }
  return { images, points, paths };
}
