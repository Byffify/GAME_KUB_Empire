import * as T from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { clone } from "three/addons/utils/SkeletonUtils.js";
import {
  HEX_MAP,
  BOARD_CENTRE,
  axialToWorld,
} from "../../art/MODEL/kub-game-hexmap/src/world/hexMap.ts";
import layout from "./hex.json";
import { homes } from "../game/voyage.js";
import { laneInfo } from "../game/systems.js";
import { arrangeLabels } from "./hexBoard.js";

const colors = [0x22c987, 0xef5149, 0xfcbc33, 0x7884ff];
const reduce = matchMedia("(prefers-reduced-motion: reduce)");
const world = ([u, v], y = 0.46) =>
  new T.Vector3((u - 50) * 0.52, y, (v - 50) * 0.2659 + 0.093);
export async function diorama() {
  const load = new GLTFLoader(),
    library = {};
  await Promise.all(
    [
      "hex/hex_tiles",
      "quaternius/Environment_House1",
      "quaternius/Environment_PalmTree_1",
      "pirate/home",
      "pirate/port",
      "pirate/colony",
      "pirate/ship",
      "pirate/tower-watch",
      "nature/tree_oak",
      "nature/tree_palmTall",
      "nature/tree_pineRoundA",
      "nature/rock_tallA",
      "nature/crops_cornStageD",
      "nature/tent_smallOpen",
      "worker/character-worker",
      "quaternius/Prop_Coins",
    ].map(async (file) => {
      const gltf = await load.loadAsync("/diorama/" + file + ".glb");
      library[file.split("/")[1]] = gltf;
    }),
  );
  const scene = new T.Scene(),
    renderer = new T.WebGLRenderer({ alpha: true, antialias: true }),
    canvas = renderer.domElement;
  canvas.dataset.engine = "three";
  const camera = new T.OrthographicCamera(-26, 26, 13, -13, 0.1, 200);
  const sun = new T.DirectionalLight(0xffedcb, 2.3);
  sun.position.set(-18, 36, 15);
  scene.add(sun, new T.HemisphereLight(0xfffaff, 0xffd6b2, 1.9));
  const land = new T.Group(),
    kit = library.hex_tiles.scene;
  const workers = [],
    fleet = [],
    sites = {},
    anim = [];
  function prop(group, name, x, z, size, y = 0.49) {
    const raw = library[name].scene,
      obj = name === "character-worker" ? clone(raw) : raw.clone();
    const box = new T.Box3().setFromObject(obj),
      v = box.getSize(new T.Vector3()),
      mid = box.getCenter(new T.Vector3());
    const k = size / Math.max(v.x, v.y, v.z);
    const root = new T.Group();
    obj.scale.multiplyScalar(k);
    obj.position.set(-mid.x * k, -box.min.y * k, -mid.z * k);
    root.position.set(x, y, z);
    root.add(obj);
    group.add(root);
    return root;
  }
  for (const t of HEX_MAP) {
    const [a, b] = axialToWorld(t.q, t.r),
      x = a - BOARD_CENTRE[0],
      z = b - BOARD_CENTRE[1],
      h = Math.abs(t.q * 53 + t.r * 37);
    for (const n of [
      "hex_base",
      "hex_rim",
      "hex_" + t.terrain + "_" + (h % 2 ? "a" : "b"),
    ]) {
      const tile = kit.getObjectByName(n).clone();
      tile.position.set(x, 0, z);
      if (n.startsWith("hex_" + t.terrain))
        tile.rotation.y += (h * Math.PI) / 3;
      land.add(tile);
    }
    if (!t.isCitySpot && h % 5 !== 0) {
      const kind =
        {
          timber: "tree_pineRoundA",
          gold: "Prop_Coins",
          silver: "rock_tallA",
          sugar: "crops_cornStageD",
          spice: "tree_palmTall",
        }[t.terrain] || "tree_oak";
      prop(land, kind, x, z, 0.65 + (h % 4) * 0.17).rotation.y = h;
      if (h % 3 === 0) prop(land, "tree_oak", x + 0.4, z + 0.34, 0.58);
    }
  }
  // Keep draw calls proportional to mesh types instead of island count.
  const batches = new Map();
  land.updateMatrixWorld(true);
  land.traverse((m) => {
    if (!m.isMesh) return;
    const key = m.geometry.uuid;
    if (!batches.has(key)) batches.set(key, { m, matrices: [] });
    batches.get(key).matrices.push(m.matrixWorld);
  });
  for (const { m, matrices } of batches.values()) {
    const batch = new T.InstancedMesh(m.geometry, m.material, matrices.length);
    matrices.forEach((mat, i) => batch.setMatrixAt(i, mat));
    scene.add(batch);
  }
  const ghost = new T.Group();
  scene.add(ghost);
  const previewMaterial = new T.MeshBasicMaterial({
    color: 0xaffff9,
    transparent: true,
    opacity: 0.62,
    depthWrite: false,
  });
  const pole = new T.CylinderGeometry(0.026, 0.035, 1.45, 6),
    banner = new T.BoxGeometry(0.64, 0.39, 0.06);
  const paint = (c) => new T.MeshStandardMaterial({ color: c });
  const wood = paint(0x74442e),
    national = colors.map(paint);
  function town(id, state) {
    const owner = state.ports[id],
      key = owner + "-" + !!state.colonies[id],
      old = sites[id];
    if (old?.key === key) return;
    if (old) scene.remove(old.group);
    const group = new T.Group(),
      v = world(layout.points[id], 0);
    group.position.copy(v);
    sites[id] = { key, group };
    scene.add(group);
    if (owner == null) prop(group, "Environment_House1", 0, 0, 1.3);
    else {
      const capital = homes.includes(id);
      prop(
        group,
        capital ? "Environment_House1" : state.colonies[id] ? "colony" : "port",
        0,
        0,
        capital ? 2.1 : 1.32,
      );
      if (capital || state.colonies[id])
        prop(group, "home", -0.56, -0.33, 1.15);
      const post = new T.Mesh(pole, wood),
        flag = new T.Mesh(banner, national[owner]);
      post.position.set(0.35, 1.2, 0);
      flag.position.set(0.67, 1.72, 0);
      group.add(post, flag);
    }
    if (old && !reduce.matches) anim.push({ group, start: performance.now() });
  }
  for (const id of ["london", "brazil", "cape", "java", "mexico", "malabar"]) {
    const v = world(layout.points[id]),
      npc = prop(scene, "character-worker", v.x, v.z, 0.53);
    const mixer = new T.AnimationMixer(npc.children[0]);
    const clip = library["character-worker"].animations.find(
      (c) => c.name.toLowerCase() === "walk",
    );
    if (clip) mixer.clipAction(clip).play();
    workers.push({ v, npc, mixer });
  }
  const planks = new T.BoxGeometry(0.28, 0.12, 0.35);
  let yaw = 0,
    pitch = 0.86,
    last = 0,
    running = false,
    signature = "",
    phase = 0;
  const api = {
    hex: true,
    live: true,
    canvas,
    points: {},
    paths: {},
    preview(id, kind) {
      ghost.clear();
      if (!id || !layout.points[id]) {
        renderer.render(scene, camera);
        return;
      }
      ghost.position.copy(world(layout.points[id], 0));
      const model = prop(
        ghost,
        kind === "port" ? "port" : "colony",
        0,
        0,
        2.1,
        0.85,
      );
      model.traverse((x) => {
        if (x.isMesh) x.material = previewMaterial;
      });
      renderer.render(scene, camera);
    },
    update(s) {
      ghost.clear();
      for (const id in layout.points) town(id, s);
      phase = s.round / s.limit;
      sun.color.set(
        phase > 0.75 ? 0xffbf83 : phase < 0.35 ? 0xffe3b9 : 0xfff7ed,
      );
      const sig = JSON.stringify([s.edges, s.partial, s.blocks, s.round]);
      if (sig !== signature) {
        signature = sig;
        for (const { group } of fleet) scene.remove(group);
        fleet.length = 0;
        for (const id of [...Object.keys(s.edges), ...Object.keys(s.partial)]) {
          const q = s.partial[id],
            p = q?.owner ?? s.edges[id],
            { kind, count } = laneInfo(s, id);
          for (const [index, segment] of layout.paths[id].entries()) {
            const path = new T.CatmullRomCurve3(
              (q?.reverse ? [...segment].reverse() : segment).map((v) =>
                world(v, kind === "Sea" ? 0.13 : 0.69),
              ),
            );
            const group = new T.Group(),
              limit = q
                ? T.MathUtils.clamp(
                    (q.done / count) * layout.paths[id].length -
                      (q.reverse ? layout.paths[id].length - 1 - index : index),
                    0,
                    1,
                  )
                : 1;
            scene.add(group);
            let ship;
            if (kind === "Sea" && !q) ship = prop(group, "ship", 0, 0, 1.28, 0);
            const len = Math.ceil(
              path.getLength() / (kind === "Sea" ? 1 : 0.31),
            );
            for (let i = 0; i < len * limit; i++) {
              const part = new T.Mesh(planks, national[p]),
                t = i / len;
              part.position.copy(path.getPointAt(t));
              part.lookAt(path.getPointAt(Math.min(1, t + 0.01)));
              if (kind === "Sea") part.scale.set(0.6, 1, 0.5);
              else if (kind === "Bridge") part.scale.set(2, 1.8, 0.82);
              group.add(part);
            }
            fleet.push({ group, path, ship, blocked: s.blocks[id] >= s.round });
          }
        }
      }
      if (!running) {
        running = true;
        requestAnimationFrame(frame);
      }
    },
    orbit(delta, tilt = 0) {
      yaw += delta;
      pitch = T.MathUtils.clamp(pitch + tilt, 0.48, 1.53);
    },
    orient(n) {
      yaw = (n * Math.PI) / 2;
    },
    reset() {
      yaw = innerWidth < 700 ? Math.PI / 2 : 0;
      pitch = 0.86;
    },
    tilt(flat) {
      pitch = flat ? 1.48 : 0.86;
    },
    project(w, h) {
      const cx = Math.cos(yaw),
        sx = Math.sin(yaw),
        sy = Math.sin(pitch);
      const width = 49 * Math.abs(cx) + 24 * Math.abs(sx),
        height = (49 * Math.abs(sx) + 24 * Math.abs(cx)) * sy + 3.4;
      const span = Math.max(width, h ? (height * w) / h : width);
      camera.left = -span / 2;
      camera.right = span / 2;
      camera.top = (span * h) / w / 2;
      camera.bottom = -camera.top;
      camera.position.set(
        sx * Math.cos(pitch) * 80,
        sy * 80,
        cx * Math.cos(pitch) * 80,
      );
      camera.lookAt(0, 0, 0);
      camera.updateProjectionMatrix();
      camera.updateMatrixWorld();
      const project = (v) => {
        v.project(camera);
        return [(v.x + 1) * 50, (1 - v.y) * 50];
      };
      for (const [id, v] of Object.entries(layout.points))
        api.points[id] = project(world(v, 0.9));
      for (const [id, segments] of Object.entries(layout.paths))
        api.paths[id] = segments.map((seg) =>
          seg
            .filter((_, i) => i % 4 === 0 || i === seg.length - 1)
            .map((pt) =>
              project(world(pt, 0.15))
                .map((n) => n.toFixed(2))
                .join(","),
            )
            .join(" "),
        );
    },
    fit(el, w, h) {
      if (el.dataset.frame === [yaw, pitch, w, h].join()) return;
      el.dataset.frame = [yaw, pitch, w, h].join();
      api.project(w, h);
      const scale = Math.min(1.5, devicePixelRatio, 2096 / w, 1500 / h);
      if (
        canvas.width !== Math.floor(w * scale) ||
        canvas.height !== Math.floor(h * scale)
      )
        renderer.setSize(w * scale, h * scale, false);
      for (const [id, [u, v]] of Object.entries(api.points)) {
        for (const node of el.querySelectorAll(
          '[data-stem="' + id + '"],.port-dot[data-a="city:' + id + '"]',
        )) {
          node.style.left = u + "%";
          node.style.top = v + "%";
        }
      }
      const lines = Object.values(api.paths).flat();
      el.querySelectorAll("polyline").forEach((line, i) =>
        line.setAttribute("points", lines[i]),
      );
      arrangeLabels(el, api.points);
      renderer.render(scene, camera);
    },
  };
  function frame(ms) {
    if (!canvas.isConnected) {
      running = false;
      return;
    }
    requestAnimationFrame(frame);
    if (document.hidden || ms - last < 40 || (reduce.matches && !anim.length))
      return;
    const dt = Math.min(0.1, (ms - last) / 1000);
    last = ms;
    workers.forEach(({ v, npc, mixer }, i) => {
      const a = ms * 0.00063 + i;
      npc.position.set(
        v.x + Math.cos(a) * 0.85,
        0.49,
        v.z + Math.sin(a) * 0.82,
      );
      npc.rotation.y = -a;
      mixer.update(dt);
    });
    for (const { ship, path, blocked } of fleet)
      if (ship) {
        const a = blocked ? 0.45 : 1 - Math.abs(((ms * 0.00009) % 2) - 1);
        ship.position.copy(path.getPointAt(a));
        ship.lookAt(path.getPointAt(Math.min(1, a + 0.01)));
        if (!blocked && (ms * 0.00009) % 2 > 1) ship.rotateY(Math.PI);
        ship.rotation.z = Math.sin(ms * 0.003) * 0.08;
      }
    for (let i = anim.length - 1; i >= 0; i--) {
      const { group, start } = anim[i],
        t = Math.min(1, (ms - start) / 650);
      group.scale.setScalar(t + Math.sin(Math.PI * t) * 0.28);
      if (t >= 1) anim.splice(i, 1);
    }
    renderer.render(scene, camera);
  }
  api.reset();
  api.project(1200, 570);
  return api;
}
