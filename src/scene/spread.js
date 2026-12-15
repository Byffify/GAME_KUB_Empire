import * as T from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { boardCamera } from "./boardCamera.js";
import { cityId, nodeId, lanesFor } from "../game/map/board.mjs";
import { factions, goods, homesFor } from "../game/engine.js";
import { laneInfo } from "../game/systems.js";
import terrainURL from "./spread-terrain.json?url";
import kit from "../../art/PortKit/manifest.json";

const urls = import.meta.glob("../../art/PortKit/glb/*.glb", {
  eager: true,
  query: "?url",
  import: "default",
});
const colors = [0x22c987, 0xef5149, 0xfcbc33, 0x7884ff];
const world = ([x, z], y = 0.45) => new T.Vector3(x, y, z);
function ground(scene, meshes) {
  const paint = new T.MeshLambertMaterial({ side: T.DoubleSide });
  const small = [];
  const coloredPaint = new T.MeshLambertMaterial({side:T.DoubleSide,vertexColors:true});
  for (const { v, i, instances, colors } of meshes) {
    const raw = new T.BufferGeometry();
    raw.setAttribute("position", new T.Float32BufferAttribute(v, 3));
    raw.setIndex(i);
    const geo = raw.toNonIndexed();
    geo.computeVertexNormals();
    const facePaint = new T.Color();
    const palette = new Float32Array(geo.attributes.position.count * 3);
    colors?.forEach((hex, index) => {
      facePaint.set(hex);
      for (let j = 0; j < 3; j++) facePaint.toArray(palette, index * 9 + j * 3);
    });
    if (colors) geo.setAttribute("color", new T.BufferAttribute(palette,3));
    const batch = new T.InstancedMesh(geo, colors ? coloredPaint : paint, instances.length);
    instances.forEach(([hex, ...m], index) => {
      const mat = new T.Matrix4().fromArray(m),
        color = new T.Color(hex);
      if (instances.length < 10) {
        const part = geo.clone().applyMatrix4(mat);
        const values = new Float32Array(part.attributes.position.count * 3);
        for (let j = 0; j < values.length; j += 3) color.toArray(values, j);
        if (!colors) part.setAttribute("color", new T.BufferAttribute(values, 3));
        small.push(part);
      } else {
        batch.setMatrixAt(index, mat);
        batch.setColorAt(index, color);
      }
    });
    if (instances.length >= 10) scene.add(batch);
  }
  if (small.length)
    scene.add(
      new T.Mesh(
        mergeGeometries(small),
        new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide }),
      ),
    );
}
export async function spreadBoard() {
  const loader = new GLTFLoader(),
    library = {};
  const [data] = await Promise.all([
    fetch(terrainURL).then((r) => r.json()),
    ...kit
      .filter(
        (m) =>
          ![
            "crew-walk",
            "crew-harvest",
            "crew-idle",
            "coral",
            "reef-fish",
            "gull",
            "bell-arch",
            "scaffold",
            "shipment",
          ].includes(m.id),
      )
      .map(async (m) => {
        library[m.id] = {
          ...(await loader.loadAsync(urls["../../art/PortKit/" + m.glb])),
          scale: m.scale,
        };
      }),
  ]);
  const renderer = new T.WebGLRenderer({ antialias: true, alpha: true }),
    canvas = renderer.domElement;
  canvas.dataset.engine = "three";
  canvas.dataset.board = "world";
  const scene = new T.Scene(),
    camera = new T.OrthographicCamera(-60, 60, 30, -30, 0.1, 320);
  const sun = new T.DirectionalLight(0xfff1d4, 2.35);
  sun.position.set(-40, 85, 30);
  const pieces = new T.Group(),
    ghost = new T.Group();
  scene.add(new T.HemisphereLight(0xfff9ee, 0x95b4c0, 1.13), sun, pieces, ghost);
  ground(scene, data.meshes);
  const layout = { points: {}, paths: {} },
    routes = [];
  for (const [k, p] of Object.entries(data.points))
    layout.points[cityId(k)] = p;
  for (const l of lanesFor({ spread: true })) {
    const { kind } = laneInfo({ spread: true, partial: {} }, l.id);
    const a = layout.points[l.from],
      b = layout.points[l.to];
    const segments = kind === "Sea" ? data.paths[l.backendId] : [[a, b]];
    layout.paths[l.id] = segments.map((seg, i) => [
      ...(i === 0 ? [a] : []),
      ...seg,
      ...(i === segments.length - 1 ? [b] : []),
    ]);
    routes.push({ ...l, kind, a, b, segments });
  }
  const tints = new Map(),
    reduced = matchMedia("(prefers-reduced-motion: reduce)");
  const preview = new T.MeshBasicMaterial({
    color: 0x80ffbe,
    transparent: true,
    opacity: 0.66,
  });
  let mixers = [],
    ships = [],
    running = false,
    last = 0,
    key;
  function place(
    id,
    x,
    z,
    owner,
    y = 0.46,
    angle = 0,
    scale = 1,
    parent = pieces,
  ) {
    const asset = library[id],
      o = asset.scene.clone();
    o.position.set(x, y, z);
    o.rotation.y = angle;
    o.scale.multiplyScalar(asset.scale * scale);
    o.traverse((n) => {
      if (!n.isMesh) return;
      if (parent === ghost) n.material = preview;
      else if (n.material.name === "OwnerTint") {
        const k = n.material.uuid + "-" + owner;
        if (!tints.has(k)) {
          const m = n.material.clone();
          m.color.set(colors[owner] ?? 0xad8058);
          tints.set(k, m);
        }
        n.material = tints.get(k);
      }
    });
    if (asset.animations.length && parent !== ghost) {
      const mixer = new T.AnimationMixer(o);
      mixer.clipAction(asset.animations[0]).play();
      mixers.push(mixer);
    }
    parent.add(o);
    return o;
  }
  function building(id, upgrade, p, parent) {
    const [x, z] = layout.points[id],
      dock = data.docks[nodeId(id)];
    if (dock)
      place(
        upgrade ? "port-02" : "port-01",
        dock[0],
        dock[1],
        p,
        0.45,
        dock[2],
        1,
        parent,
      );
    else
      place(
        upgrade ? "warehouse" : "market",
        x,
        z + 1.35,
        p,
        0.46,
        0,
        1,
        parent,
      );
    if (upgrade) place("house-03", x + 0.38, z - 1.45, p, 0.46, 0, 1, parent);
  }
  function draw(s) {
    pieces.clear();
    mixers = [];
    ships = [];
    for (const [id, [x, z]] of Object.entries(layout.points)) {
      const p = s.ports[id],
        home = homesFor(s).includes(id),
        prod = s.production[id];
      place(
        id === "cape"
          ? "lighthouse"
          : home
            ? "clock-house"
            : s.colonies[id]
              ? "house-02"
              : "house-01",
        x - 0.35,
        z - 0.42,
        p,
      );
      if (prod) place(goods[prod[0]].toLowerCase(), x + 1.43, z, p);
      if (id === "amsterdam") place("windmill", x + 1.16, z - 1.84, p);
      if (p != null) {
        building(id, home || s.colonies[id], p, pieces);
        place("standard", x - 1.8, z - 0.55, p, 0.46, 0, 1.36);
        place("crew-carry", x - 0.55, z + 0.62, p);
      }
    }
    for (const { id, a, b, segments, kind } of routes) {
      const partial = s.partial[id],
        p = partial?.owner ?? s.edges[id];
      if (p == null) continue;
      const { count } = laneInfo(s, id);
      const from = world(a),
        to = world(b);
      if (partial?.reverse) {
        const temp = from.clone();
        from.copy(to);
        to.copy(temp);
      }
      if (kind === "Bridge" && !partial) {
        const mid = from.clone().lerp(to, 0.5);
        place(
          "bridge",
          mid.x,
          mid.z,
          p,
          0.51,
          Math.atan2(from.z - to.z, to.x - from.x),
        );
      } else if (kind !== "Sea") {
        const n = Math.ceil(from.distanceTo(to) / 1.3);
        for (let j = 1; j < n * (partial ? partial.done / count : 1); j++) {
          const pos = from.clone().lerp(to, j / n);
          place("standard", pos.x, pos.z, p, 0.56, 0, 0.36);
        }
      } else {
        const paths = partial?.reverse ? segments.slice().reverse() : segments;
        paths.forEach((path, i) => {
          const curve = new T.CatmullRomCurve3(
            (partial?.reverse ? path.slice().reverse() : path).map((v) =>
              world(v, 0.1),
            ),
          );
          if (partial) {
            const t = (partial.done / count) * paths.length - i;
            if (t > 0 && t <= 1) {
              const v = curve.getPointAt(t);
              place("buoy", v.x, v.z, p, 0.1);
            }
          } else {
            const boat = place(
              "merchant-" + factions[p],
              0,
              0,
              p,
              0.1,
              0,
              0.82,
            );
            ships.push({ boat, curve, blocked: s.blocks[id] >= s.round });
          }
        });
      }
    }
    canvas.dataset.ships = String(ships.length);
  }
  function frame(ms) {
    if (!canvas.isConnected) {
      running = false;
      return;
    }
    requestAnimationFrame(frame);
    if (reduced.matches || ms - last < 33) return;
    for (const m of mixers) m.update(Math.min(0.1, (ms - last) / 1000));
    last = ms;
    sail(ms);
    renderer.render(scene, camera);
  }
  function sail(ms) {
    for (const { boat, curve, blocked } of ships) {
      const phase = blocked ? Math.PI / 2 : (ms * 0.002) / curve.getLength();
      const t = 0.5 - 0.49 * Math.cos(phase),
        v = curve.getTangentAt(t);
      boat.position.copy(curve.getPointAt(t));
      boat.rotation.y =
        Math.atan2(v.x, v.z) + (Math.sin(phase) < 0 ? Math.PI : 0);
      boat.rotation.z = 0.045 * Math.sin(ms * 0.0025);
    }
  }
  const api = {
    hex: true,
    live: true,
    canvas,
    points: {},
    paths: {},
    ...boardCamera({
      layout,
      world,
      camera,
      renderer,
      scene,
      canvas,
      sizeX: 115,
      sizeZ: 66,
      distance: 150,
      startPitch: 1.02,
    }),
    preview(id, kind) {
      ghost.clear();
      if (layout.points[id]) building(id, kind === "colony", null, ghost);
      renderer.render(scene, camera);
    },
    update(s) {
      ghost.clear();
      const next = JSON.stringify([
        s.ports,
        s.colonies,
        s.production,
        s.edges,
        s.partial,
        s.blocks,
        s.round,
      ]);
      if (next !== key) {
        draw(s);
        key = next;
        sail(performance.now());
      }
      if (!running) {
        running = true;
        requestAnimationFrame(frame);
      }
    },
  };
  api.reset();
  api.project(1200, 570);
  return api;
}
