import * as T from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { homes } from "../game/voyage.js";
import { lanes } from "../game/map/board.mjs";
const pirate =
    "patch-sand patch-grass patch-grass-foliage patch-sand-foliage palm-detailed-bend palm-detailed-straight rocks-sand-a rocks-sand-b rocks-a rocks-b ship-pirate-medium ship-large ship-pirate-large tower-complete-small tower-complete-large tower-watch structure-platform-dock structure-roof barrel crate chest flag-high boat-row-small grass-plant".split(
      " ",
    ),
  water = "boat-sail-a boat-sail-b buoy boat-house-a".split(" ");
const fleet = [0x15b483, 0x3581db, 0xff9242, 0xdf5973];
const pi = Math.PI;
function canvasTexture(draw) {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 512;
  draw(canvas.getContext("2d"));
  const texture = new T.CanvasTexture(canvas);
  texture.colorSpace = T.SRGBColorSpace;
  return texture;
}
function halo(color, opacity, edge) {
  const map = canvasTexture((c) => {
    const g = c.createRadialGradient(256, 256, 0, 256, 256, 256);
    g.addColorStop(0, "white");
    g.addColorStop(edge, "white");
    g.addColorStop(1, "transparent");
    c.fillStyle = g;
    c.fillRect(0, 0, 512, 512);
  });
  return new T.MeshBasicMaterial({
    map,
    color,
    opacity,
    transparent: true,
    depthWrite: false,
  });
}
export async function buildIslands(chart, hero = false, live = false) {
  let seed = 471;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  };
  const renderer = new T.WebGLRenderer({
    antialias: true,
    alpha: false,
    preserveDrawingBuffer: true,
  });
  renderer.setSize(
    live ? 1536 : hero ? 2304 : 1920,
    live ? 864 : hero ? 1296 : 1080,
    false,
  );
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = T.PCFShadowMap;
  const scene = new T.Scene(),
    camera = new T.OrthographicCamera(-16, 16, 9, -9, 0.1, 150);
  const angle = hero ? 0.61 : 0.93,
    sy = Math.sin(angle);
  camera.position.set(0, 70 * sy, 70 * Math.cos(angle));
  camera.lookAt(0, 0, 0);
  const sun = new T.DirectionalLight(0xfff2da, 2.42);
  sun.position.set(-14, 25, 12);
  sun.castShadow = true;
  Object.assign(sun.shadow.camera, {
    left: -25,
    right: 25,
    bottom: -25,
    top: 25,
    near: 0.1,
    far: 90,
  });
  sun.shadow.mapSize.set(2048, 2048);
  sun.shadow.bias = -0.00028;
  sun.shadow.normalBias = 0.018;
  sun.shadow.radius = 3;
  scene.add(sun, new T.HemisphereLight(0xfffaff, 0xffd9d3, 1.92));
  const fill = new T.DirectionalLight(0xbcf7ff, 1.3);
  fill.position.set(8, 12, -10);
  scene.add(fill);
  const loader = new GLTFLoader(),
    models = {};
  await Promise.all(
    [...pirate, ...water].map(async (name) => {
      const { scene: root } = await loader.loadAsync(
        "/models/" +
          (water.includes(name) ? "water" : "pirate") +
          "/" +
          name +
          ".glb",
      );
      root.traverse((c) => {
        if (c.isMesh) {
          c.castShadow = c.receiveShadow = true;
          c.material.roughness = 0.95;
          c.material.metalness = 0;
          if (c.material.map) {
            c.material.map.magFilter = T.NearestFilter;
            c.material.map.minFilter = T.NearestFilter;
          }
        }
      });
      models[name] = root;
    }),
  );
  const geom = {
    box: new T.BoxGeometry(),
    rock: new T.DodecahedronGeometry(1),
    plane: new T.PlaneGeometry(),
    post: new T.CylinderGeometry(0.5, 0.5, 1, 10),
  };
  const materials = new Map();
  function solid(color) {
    if (!materials.has(color))
      materials.set(
        color,
        new T.MeshStandardMaterial({ color, flatShading: true }),
      );
    return materials.get(color);
  }
  function place(parent, obj, x, y, z, scale = 1, rot = 0) {
    obj.position.set(x, y, z);
    obj.rotation.y = rot;
    if (Array.isArray(scale)) obj.scale.set(...scale);
    else obj.scale.setScalar(scale);
    parent.add(obj);
    return obj;
  }
  function block(g, shape, c, x, y, z, w, h, d, r = 0) {
    const m = new T.Mesh(geom[shape], solid(c));
    m.castShadow = m.receiveShadow = true;
    return place(g, m, x, y, z, [w, h, d], r);
  }
  const prop = (parent, key, ...a) => place(parent, models[key].clone(), ...a);
  const shadow = halo(0x633c26, 0.31, 0.25),
    lagoon = halo(0x52f8dd, 0.8, 0.6),
    foam = halo(0xe1fffd, 0.7, 0.84),
    deep = halo(0x036490, 0.22, 0.61);
  function decal(g, mat, x, y, z, w, d) {
    const o = place(g, new T.Mesh(geom.plane, mat), x, y, z, [w, d, 1]);
    o.rotation.x = -pi / 2;
    return o;
  }
  // Vertices carry a shallow-to-deep ocean gradient, with subtle faceted waves.
  const ocean = new T.PlaneGeometry(54, 49, 100, 85);
  ocean.rotateX(-pi / 2);
  const pos = ocean.attributes.position,
    colors = [];
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i),
      z = pos.getZ(i);
    const t = Math.max(
      0,
      Math.min(
        1,
        0.44 +
          z * 0.018 +
          Math.sin(x * 0.44 + z * 0.3) * 0.12 +
          Math.sin(x * 0.54 - z * 0.7) * 0.06,
      ),
    );
    const col = new T.Color(0x076fb4)
      .lerp(new T.Color(0x29e1da), t)
      .multiplyScalar(0.94 + rand() * 0.11);
    colors.push(col.r, col.g, col.b);
  }
  ocean.setAttribute("color", new T.Float32BufferAttribute(colors, 3));
  const sea = new T.Mesh(
    ocean,
    new T.MeshBasicMaterial({ vertexColors: true }),
  );
  scene.add(sea);
  const shade = new T.Mesh(
    new T.PlaneGeometry(50, 46),
    new T.ShadowMaterial({ opacity: 0.21, color: 0x003762 }),
  );
  shade.rotation.x = -pi / 2;
  shade.position.y = 0.012;
  shade.receiveShadow = true;
  scene.add(shade);
  const surf = new T.MeshBasicMaterial({
    color: 0xc8ffff,
    transparent: true,
    opacity: 0.65,
  });
  const stripe = new T.SphereGeometry(1, 6, 4);
  function ripple(x, z, w, h = 0.028, mat = surf) {
    return place(scene, new T.Mesh(stripe, mat), x, 0.038, z, [w, 0.012, h]);
  }
  const glints = new T.MeshBasicMaterial({ color: 0xfffee8 });
  for (let i = 0; i < 310; i++) {
    const x = rand() * 33 - 16.5,
      z = rand() * 34 - 17;
    const w = 0.055 + rand() ** 2 * 0.24;
    ripple(x, z, w);
    if (rand() < 0.24) ripple(x + 0.16, z + 0.13, w * 0.53);
    if (rand() < 0.12) {
      ripple(x, z, 0.107, 0.02, glints);
      ripple(x, z, 0.018, 0.14, glints);
    }
  }
  function house(g, x, z, size, rot, color) {
    const h = place(g, new T.Group(), x, 0.31, z, size, rot);
    decal(h, shadow, 0.08, 0.01, -0.08, 2.45, 1.95);
    block(h, "box", 0xffedc7, 0, 0.46, 0, 1.28, 0.88, 1.06);
    block(h, "box", 0x82412e, -0.22, 0.31, 0.537, 0.35, 0.62, 0.05);
    block(h, "box", 0x2c6671, 0.305, 0.505, 0.542, 0.28, 0.28, 0.05);
    block(h, "box", 0xffcc66, 0.305, 0.32, 0.575, 0.4, 0.07, 0.11);
    block(h, "box", 0xa3502c, 0.67, 0.5, 0.04, 0.09, 0.38, 0.37);
    for (const sign of [-1, 1])
      block(
        h,
        "box",
        color,
        0,
        1.06,
        0.315 * sign,
        1.58,
        0.165,
        0.87,
      ).rotation.x = sign * 0.62;
    block(h, "box", 0xffdeb5, 0.42, 1.31, -0.22, 0.21, 0.53, 0.22);
    block(h, "box", 0x99392b, 0.42, 1.59, -0.22, 0.29, 0.11, 0.29);
  }
  function island(x, z, size, index, home = -1) {
    const g = place(scene, new T.Group(), x, 0, z, size);
    decal(g, lagoon, 0, 0.015, 0, 11.4, 9.4);
    decal(g, foam, 0, 0.025, 0, 8.55, 6.8);
    decal(g, deep, 0.16, 0.03, -0.13, 7.72, 6.18);
    prop(g, "patch-sand", 0, 0.012, 0, [1, 1.2, 1], 0.13);
    prop(
      g,
      index % 2 ? "patch-grass" : "patch-grass-foliage",
      0,
      0.2,
      -0.44,
      [1.01, 0.73, 1],
      -0.21,
    );
    for (let i = 0; i < 25; i++) {
      const a = i * 2.4;
      const grain = ripple(
        x + Math.cos(a) * 3.88 * size,
        z + Math.sin(a) * 3.06 * size,
        (0.08 + rand() * 0.48) * size,
        0.069 * size,
        glints,
      );
      grain.rotation.y = pi / 2 - a;
    }
    for (let j = 0; j < 4; j++) {
      const t = rand() * pi * 2;
      ripple(
        x + Math.cos(t) * 4.4 * size,
        z + Math.sin(t) * 3.2 * size,
        0.36 * size,
        0.06 * size,
      );
    }
    const side = index % 2 ? 1 : -1;
    function palm(u, v, k, r) {
      decal(g, shadow, u, 0.391, v, 1.3, 1.1);
      prop(g, "palm-detailed-bend", u, 0.32, v, k, r);
    }
    palm(1.68 * side, -0.61, 0.69 + rand() * 0.31, side === 1 ? pi : 0);
    if (index % 3 !== 1) palm(1.15 * side, -1.3, 0.54, 1.4);
    prop(
      g,
      index % 3 === 0 ? "rocks-a" : "rocks-sand-b",
      -side * 2.1,
      0.19,
      -0.3,
      0.58,
      index,
    );
    prop(g, "grass-plant", side * 1.3, 0.28, 0.64, 0.53);
    prop(g, "structure-platform-dock", 0.52, -0.38, 2.52, 0.64, 0.08);
    prop(g, "barrel", 0.98, 0.44, 2.25, 0.42);
    prop(g, "crate", 1.47, 0.29, 1.31, 0.55, 0.25);
    for (let i = 0; i < 7; i++) {
      const u = rand() * 4.8 - 2.4,
        v = rand() * 1.6 + 0.17;
      block(g, "rock", i % 3 ? 0x97c843 : 0x56ad59, u, 0.31, v, 0.18, 0.2, 0.2);
    }
    if (home !== -1) {
      prop(g, "tower-complete-small", -0.27, 0.32, -0.73, 0.52, 0.22);
      house(g, -1.03, 0.64, 0.83, -0.5, fleet[home]);
      house(g, 0.55, 0.84, 0.65, 0.36, 0xf45d38);
    } else if (index % 4 === 0)
      prop(g, "tower-watch", 0, 0.27, -0.21, 0.94, 0.2);
    else if (index % 4 === 1)
      prop(g, "structure-roof", 0, 0.29, -0.22, 0.76, -0.18);
    else if (index % 4 === 2) {
      prop(g, "rocks-sand-a", -0.15, 0.26, -0.31, 0.95, 0.63);
      prop(g, "chest", -0.5, 0.28, 1.28, 0.84, -0.5);
    } else house(g, 0, -0.2, 1.2, 0.33, 0xf06838);
    return g;
  }
  const ships = [];
  function boat(key, x, z, size, rot) {
    const g = place(scene, new T.Group(), x, 0, z, 1, rot);
    const radius = size * (key.startsWith("ship") ? 5.6 : 2);
    decal(g, deep, 0, 0.031, 0, radius * 1.36, radius * 2.15);
    decal(g, foam, 0, 0.033, 0, radius * 0.78, radius * 2.08);
    for (let i = 0; i < 45; i++) {
      const a = rand() * pi * 2;
      place(
        g,
        new T.Mesh(stripe, glints),
        Math.cos(a) * radius * 0.41,
        0.049,
        Math.sin(a) * radius,
        [radius * (0.012 + rand() * 0.035), 0.015, radius * 0.035],
      );
    }
    const ship = prop(g, key, 0, -0.08 * size, 0, size);
    ships.push(ship);
    return ship;
  }
  const towns = {};
  if (hero) {
    const g = island(13.4, -7.8, 1.42, 4, 1);
    prop(g, "tower-complete-large", 1.5, 0.35, -1.24, 0.52, -0.3);
    prop(g, "palm-detailed-straight", 2.76, 0.16, 0.21, 0.99);
    island(-15.4, -15, 1.62, 3);
    island(-14.6, 15.8, 1.44, 1);
    island(15, 17.2, 1.88, 2);
    boat("ship-pirate-large", 5.88, 6.18, 1.07, -0.9);
    boat("boat-sail-a", 1.8, -9.8, 0.8, 0.76);
    boat("boat-row-small", 13.8, 6.4, 0.72, 0.6);
    for (let i = 0; i < 8; i++)
      prop(
        scene,
        "rocks-sand-b",
        rand() * 3 + 14,
        0.02,
        rand() * 3 - 1,
        0.25 + rand() * 0.45,
        rand() * 6,
      );
  } else {
    let index = 0;
    // Map labels sit just in front of their island docks.
    for (const [id, [u, v]] of Object.entries(chart)) {
      const home = homes.indexOf(id);
      const town = island(
        (u - 50) * 0.32,
        ((v - 50 - 6.1) * 0.18) / sy,
        home !== -1 ? 0.523 : 0.407 + rand() * 0.072,
        index++,
        home,
      );
      town.name = "Island_" + id;
      const marker = place(town, new T.Group(), 0.52, 0.46, 2.5);
      marker.name = "CITY_" + id;
      const port = place(town, new T.Group(), 0, 0, 0);
      prop(port, "flag-high", -1, 0.4, 1.18, 0.73);
      const fort = prop(port, "tower-complete-small", 0.65, 0.23, -1.1, 0.53);
      towns[id] = { port, fort, position: town.position };
    }
    for (const [name, x, z, k, r] of [
      ["ship-pirate-medium", -13, -7, 0.32, 0.76],
      ["ship-large", 5.45, -3.87, 0.32, -0.81],
      ["boat-sail-a", -4.25, 8, 0.52, 0.43],
      ["boat-sail-b", 12.57, -7, 0.51, 0.81],
      ["boat-house-a", 14.82, 8.3, 0.4, -0.41],
    ]) {
      boat(name, x, z, k, r);
    }
    for (const [x, z] of [
      [-15, 6],
      [4.6, -9.5],
      [-8.6, -4.9],
      [3.52, 7.78],
      [14, -2.5],
      [-12, 9.6],
      [-1.2, -9.5],
    ]) {
      prop(scene, "rocks-sand-b", x, 0, z, 0.36, rand() * 6);
      decal(scene, lagoon, x, 0.02, z, 2, 1.75);
    }
  }
  if (!hero) {
    place(scene, new T.Group(), -16, 0, towns.mexico.position.z).name =
      "EXIT_west";
    place(scene, new T.Group(), 16, 0, towns.canton.position.z).name =
      "EXIT_east";
  }
  const cargo = new T.Group();
  scene.add(cargo);
  let last = "";
  function update(s) {
    const key = JSON.stringify([s.ports, s.colonies, s.edges]);
    if (key === last) return;
    last = key;
    for (const [id, { port, fort }] of Object.entries(towns)) {
      port.visible = s.ports[id] != null;
      fort.visible = !!s.colonies[id];
    }
    cargo.clear();
    for (const l of lanes)
      if (s.edges[l.id] != null) {
        const a = towns[l.from].position,
          b = towns[l.to].position;
        const x = l.id === "mexico--canton" ? a.x - 2.2 : (a.x + b.x) / 2;
        const z = l.id === "mexico--canton" ? a.z : (a.z + b.z) / 2;
        prop(cargo, "buoy", x, 0, z, 0.38);
      }
    renderer.render(scene, camera);
  }
  update({ ports: {}, colonies: {}, edges: {} });
  if (live) {
    // Cache only stationary scenery. The hulls, masts and sails stay in 3D.
    ships.forEach((ship) => (ship.visible = false));
    renderer.render(scene, camera);
    const background = document.createElement("canvas");
    background.width = renderer.domElement.width;
    background.height = renderer.domElement.height;
    background.getContext("2d").drawImage(renderer.domElement, 0, 0);
    const active = new T.Scene();
    active.background = new T.CanvasTexture(background);
    active.background.colorSpace = T.SRGBColorSpace;
    for (const obj of [...scene.children]) if (obj.isLight) active.add(obj);
    const bases = ships.map((ship) => {
      ship.visible = true;
      active.attach(ship);
      return { y: ship.position.y, angle: ship.rotation.y };
    });
    renderer.shadowMap.enabled = false;
    let yaw = 0,
      pitch = 0;
    function step(t, px, py) {
      yaw += (px - yaw) * 0.08;
      pitch += (py - pitch) * 0.08;
      ships.forEach((ship, i) => {
        const phase = t * (1.35 + i * 0.28) + i * 2;
        ship.position.y = bases[i].y + Math.sin(phase) * 0.145;
        ship.rotation.set(
          Math.sin(phase + 0.5) * 0.024 + pitch * 0.07,
          bases[i].angle + Math.sin(phase * 0.43) * 0.025 + yaw * 0.17,
          Math.cos(phase) * 0.045,
          "YXZ",
        );
      });
      renderer.render(active, camera);
    }
    step(0, 0, 0);
    return { canvas: renderer.domElement, step };
  }
  return { canvas: renderer.domElement, points: chart, update, scene };
}
