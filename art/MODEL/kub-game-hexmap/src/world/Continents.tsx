import { useFrame } from '@react-three/fiber';
import { useMemo, useRef } from 'react';
import { CanvasTexture, ExtrudeGeometry, Path, PlaneGeometry, RepeatWrapping, Shape, SRGBColorSpace, Vector2, type Group, type Mesh } from 'three';
import { buildNature, getTerrain, LAND_POLYGONS, SEA_H, SEA_W, toTable } from './terrain';
import { Nature } from './Nature';
import { Suspense } from 'react';
import { SHOW } from './flags';
import type { MapNode } from '../game/gameTypes';
import { BOARD_H, BOARD_W } from './Room';
import { Model, RESOURCE_MODELS, type ModelKey } from './assets';
import { PLACE_GOODS, posOf } from './places';
import { seaRoute } from './seaRoute';
import { useGame } from '../game/store';
import { getTiles } from './tiles';

export const SEA_Y = 0.1;
const SAND_D = 0.05;
const CLIFF_D = 0.16;
const GRASS_D = 0.04;
/** Top surface of the grass layer: where nodes stand. */
export const LAND_Y = SEA_Y + SAND_D + CLIFF_D + GRASS_D + 0.02;


type Pt = [number, number]; // world [x, z]

// Real coastlines from Natural Earth, projected by scripts/build-land.mjs.
const LANDS: Pt[][] = LAND_POLYGONS.map((p) => p.outer);
const SLAB_TOP = SEA_Y + SAND_D + CLIFF_D + GRASS_D;
const RELIEF_H = 0.55; // world height of the highest peak above the slab

let reliefGeom: PlaneGeometry | null = null;
/** The displaced land surface, shared by the terrain and the territory overlay. */
export function reliefGeometry() {
  if (reliefGeom) return reliefGeom;
  const t = getTerrain();
  const g = new PlaneGeometry(SEA_W, SEA_H, 480, 280);
  const pos = g.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    // Plane is in XY before the -90° x rotation, so world z = -y.
    pos.setZ(i, t.heightAt(pos.getX(i), -pos.getY(i)) * RELIEF_H);
  }
  g.computeVertexNormals();
  return (reliefGeom = g);
}
export const RELIEF_BASE_Y = SLAB_TOP + 0.003;

/** World y of the land surface (slab plus relief) at a table position. */
export function groundY(x: number, z: number) {
  return SLAB_TOP + 0.003 + getTerrain().heightAt(x, z) * RELIEF_H + getTiles().liftAt(x, z);
}

function shapeOf(outer: Pt[], holes: Pt[][] = []) {
  // Shape y = -world z (the slab is rotated -90° about x).
  const s = new Shape(outer.map(([x, z]) => new Vector2(x, -z)));
  s.holes = holes.map((h) => new Path(h.map(([x, z]) => new Vector2(x, -z))));
  return s;
}

/** The land as a raised slab with brown cliff sides; the beach is painted on the relief. */
function Slab() {
  const geom = useMemo(
    () =>
      new ExtrudeGeometry(
        LAND_POLYGONS.map((p) => shapeOf(p.outer, p.holes)),
        { depth: SLAB_TOP - SEA_Y, bevelEnabled: false },
      ),
    [],
  );
  return (
    <mesh geometry={geom} rotation-x={-Math.PI / 2} position={[0, SEA_Y, 0]} castShadow receiveShadow>
      {/* group 0 = caps (hidden under the terrain), group 1 = sides */}
      <meshStandardMaterial attach="material-0" color="#e3cf98" roughness={0.95} />
      <meshStandardMaterial attach="material-1" color="#8a6244" roughness={0.95} flatShading />
    </mesh>
  );
}

/** Relief on top of the slab: a displaced grid, cut to the coastline by the colour map's alpha. */
function Relief() {
  const { geom, tex, nature, groundAt } = useMemo(() => {
    const t = getTerrain();
    const groundAt = groundY;
    // Tiles carry their own resource props, so the wild scatter stays outside them.
    const nature = buildNature(t).filter((it) => getTiles().tileAt(it.x, it.z) < 0);
    const g = reliefGeometry();
    const tex = new CanvasTexture(t.color);
    tex.colorSpace = SRGBColorSpace;
    tex.anisotropy = 8;
    return { geom: g, tex, nature, groundAt };
  }, []);
  return (
    <>
    <mesh geometry={geom} rotation-x={-Math.PI / 2} position={[0, SLAB_TOP + 0.003, 0]} castShadow receiveShadow>
      <meshStandardMaterial map={tex} alphaTest={0.5} roughness={0.9} />
    </mesh>
      {SHOW.nature && (
        <Suspense fallback={null}>
          <Nature items={nature} groundAt={groundAt} />
        </Suspense>
      )}
    </>
  );
}

function Land() {
  return (
    <group>
      <Slab />
      <Relief />
    </group>
  );
}

const TEX_W = 2048;
const TEX_H = Math.round((TEX_W * SEA_H) / SEA_W);

function canvas2d(w: number, h: number) {
  const ctx = document.createElement('canvas').getContext('2d')!;
  ctx.canvas.width = w;
  ctx.canvas.height = h;
  return ctx;
}

function finish(ctx: CanvasRenderingContext2D, repeat = false) {
  const t = new CanvasTexture(ctx.canvas);
  t.colorSpace = SRGBColorSpace;
  t.anisotropy = 8;
  if (repeat) t.wrapS = t.wrapT = RepeatWrapping;
  return t;
}

/** A classic compass rose: 32 rhumb lines, 16 points, fleur-de-lis north. */
function compassRose(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, ink: string, rhumbs: number) {
  ctx.save();
  ctx.translate(x, y);
  if (rhumbs > 0) {
    ctx.strokeStyle = ink;
    ctx.globalAlpha = 0.18;
    ctx.lineWidth = 1.5;
    for (let i = 0; i < 32; i++) {
      const a = (i / 32) * Math.PI * 2;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(Math.cos(a) * rhumbs, Math.sin(a) * rhumbs);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
  }
  ctx.lineWidth = Math.max(1.5, r * 0.02);
  ctx.strokeStyle = ink;
  for (const [rr, w] of [[r * 1.05, 2], [r * 0.95, 1], [r * 0.35, 1]] as const) {
    ctx.lineWidth = w * Math.max(1, r / 80);
    ctx.beginPath();
    ctx.arc(0, 0, rr, 0, Math.PI * 2);
    ctx.stroke();
  }
  // Tick ring.
  for (let i = 0; i < 64; i++) {
    const a = (i / 64) * Math.PI * 2;
    ctx.beginPath();
    ctx.moveTo(Math.cos(a) * r * 0.95, Math.sin(a) * r * 0.95);
    ctx.lineTo(Math.cos(a) * r * (i % 4 ? 1.0 : 1.05), Math.sin(a) * r * (i % 4 ? 1.0 : 1.05));
    ctx.stroke();
  }
  const point = (a: number, len: number, wid: number, light: string, dark: string) => {
    const tip: [number, number] = [Math.cos(a) * len, Math.sin(a) * len];
    const l: [number, number] = [Math.cos(a - Math.PI / 2) * wid, Math.sin(a - Math.PI / 2) * wid];
    const rt: [number, number] = [Math.cos(a + Math.PI / 2) * wid, Math.sin(a + Math.PI / 2) * wid];
    ctx.fillStyle = light;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(...tip);
    ctx.lineTo(...l);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = dark;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(...tip);
    ctx.lineTo(...rt);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  };
  ctx.lineWidth = Math.max(1, r / 120);
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2 - Math.PI / 2;
    const tier = i % 4 === 0 ? 0 : i % 2 === 0 ? 1 : 2;
    if (tier !== 2) continue;
    point(a, r * 0.6, r * 0.06, '#efe2c0', '#7a5a34');
  }
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2 - Math.PI / 2;
    if (i % 2 === 0) continue;
    point(a, r * 0.75, r * 0.09, '#f3e6c4', '#3e6b6a');
  }
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 - Math.PI / 2;
    point(a, i === 0 ? r * 1.0 : r * 0.92, r * 0.12, '#f6ead0', i === 0 ? '#a8322c' : '#2e3f52');
  }
  ctx.fillStyle = '#b08a3e';
  ctx.beginPath();
  ctx.arc(0, 0, r * 0.06, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  // N above the rose.
  ctx.fillStyle = ink;
  ctx.font = `bold ${Math.round(r * 0.22)}px Georgia, serif`;
  ctx.textAlign = 'center';
  ctx.fillText('N', 0, -r * 1.12);
  ctx.restore();
}

function seaTexture() {
  const W = TEX_W;
  const H = TEX_H;
  const ctx = canvas2d(W, H);
  const px = (x: number) => ((x + SEA_W / 2) / SEA_W) * W;
  const py = (z: number) => ((z + SEA_H / 2) / SEA_H) * H;
  const landPath = () => {
    ctx.beginPath();
    for (const ring of LANDS) {
      ring.forEach(([x, z], i) => (i ? ctx.lineTo(px(x), py(z)) : ctx.moveTo(px(x), py(z))));
      ctx.closePath();
    }
  };

  // Deep ocean, a little lighter toward the middle of each basin.
  const g = ctx.createRadialGradient(W / 2, H * 0.55, H * 0.1, W / 2, H / 2, W * 0.7);
  g.addColorStop(0, '#1d5f8c');
  g.addColorStop(1, '#0f3a63');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);

  // Shallow shelves: the land shape blurred wide, then narrower and lighter.
  for (const [blur, grow, color] of [
    [60, 40, 'rgba(32,110,150,0.55)'],
    [30, 18, 'rgba(40,140,165,0.6)'],
    [12, 8, 'rgba(70,175,180,0.7)'],
    [4, 3, 'rgba(120,205,195,0.8)'],
  ] as const) {
    ctx.filter = `blur(${blur}px)`;
    ctx.fillStyle = color;
    ctx.strokeStyle = color;
    ctx.lineWidth = grow * 2;
    ctx.lineJoin = 'round';
    landPath();
    ctx.fill();
    ctx.stroke();
  }
  ctx.filter = 'none';

  // Shore foam: a bright line and a broken outer line.
  ctx.lineJoin = 'round';
  ctx.strokeStyle = 'rgba(245,250,245,0.85)';
  ctx.lineWidth = 3;
  landPath();
  ctx.stroke();
  ctx.setLineDash([6, 9]);
  ctx.strokeStyle = 'rgba(235,248,245,0.45)';
  ctx.lineWidth = 12;
  ctx.filter = 'blur(1.5px)';
  landPath();
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.filter = 'none';

  // Compass roses in open water, as on the reference.
  const rose = (lon: number, lat: number, r: number) => {
    const [x, z] = toTable([lon, lat]);
    compassRose(ctx, px(x), py(z), r, 'rgba(235,225,195,0.9)', r * 9);
  };
  rose(-118, -30, 95);
  rose(-35, 15, 55);
  rose(82, -33, 70);

  // Subtle painted wave flicks, only in deep water.
  ctx.strokeStyle = 'rgba(210,235,245,0.18)';
  ctx.lineWidth = 2;
  let seed = 3;
  const rand = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  for (let i = 0; i < 220; i++) {
    const x = rand() * W;
    const y = rand() * H;
    const s = 8 + rand() * 10;
    ctx.beginPath();
    ctx.moveTo(x - s, y);
    ctx.quadraticCurveTo(x - s / 2, y - s / 2, x, y);
    ctx.quadraticCurveTo(x + s / 2, y + s / 2, x + s, y);
    ctx.stroke();
  }
  return finish(ctx);
}

/** Tileable soft ripples, scrolled slowly over the sea for gentle motion. */
function rippleTexture() {
  const S = 512;
  const ctx = canvas2d(S, S);
  ctx.clearRect(0, 0, S, S);
  let seed = 11;
  const rand = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  ctx.strokeStyle = 'rgba(255,255,255,0.22)';
  ctx.lineWidth = 1.6;
  for (let i = 0; i < 70; i++) {
    const x = rand() * S;
    const y = rand() * S;
    const w = 14 + rand() * 26;
    for (const [dx, dy] of [[0, 0], [S, 0], [-S, 0], [0, S], [0, -S]]) {
      ctx.beginPath();
      ctx.moveTo(x + dx - w, y + dy);
      ctx.bezierCurveTo(x + dx - w / 3, y + dy - 4, x + dx + w / 3, y + dy + 4, x + dx + w, y + dy);
      ctx.stroke();
    }
  }
  return finish(ctx, true);
}

function parchmentTexture() {
  const W = 2048;
  const H = Math.round((W * BOARD_H) / BOARD_W);
  const ctx = canvas2d(W, H);
  const k = W / BOARD_W; // px per table unit
  ctx.fillStyle = '#e6d2a4';
  ctx.fillRect(0, 0, W, H);
  // Fibres and stains.
  let seed = 5;
  const rand = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  for (let i = 0; i < 90; i++) {
    const x = rand() * W;
    const y = rand() * H;
    const r = 20 + rand() * 140;
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, `rgba(140,100,55,${0.05 + rand() * 0.1})`);
    g.addColorStop(1, 'rgba(140,100,55,0)');
    ctx.fillStyle = g;
    ctx.fillRect(x - r, y - r, r * 2, r * 2);
  }
  for (let i = 0; i < 1400; i++) {
    ctx.fillStyle = `rgba(110,80,45,${rand() * 0.08})`;
    ctx.fillRect(rand() * W, rand() * H, 1 + rand() * 3, 1);
  }
  // Burnt, darker rim.
  const edge = ctx.createRadialGradient(W / 2, H / 2, H * 0.48, W / 2, H / 2, W * 0.6);
  edge.addColorStop(0, 'rgba(90,55,20,0)');
  edge.addColorStop(1, 'rgba(90,55,20,0.5)');
  ctx.fillStyle = edge;
  ctx.fillRect(0, 0, W, H);

  // Neatline: ink frame around the sea with a black/white degree band.
  const sx = ((BOARD_W - SEA_W) / 2) * k;
  const sy = ((BOARD_H - SEA_H) / 2) * k;
  const band = 0.14 * k;
  ctx.strokeStyle = '#3d2a16';
  ctx.lineWidth = 3;
  ctx.strokeRect(sx - band, sy - band, W - 2 * (sx - band), H - 2 * (sy - band));
  ctx.lineWidth = 2;
  ctx.strokeRect(sx - band * 1.6, sy - band * 1.6, W - 2 * (sx - band * 1.6), H - 2 * (sy - band * 1.6));
  const step = 0.4 * k;
  ctx.fillStyle = '#3d2a16';
  for (let x = sx, i = 0; x < W - sx; x += step, i++) {
    if (i % 2) continue;
    ctx.fillRect(x, sy - band, Math.min(step, W - sx - x), band * 0.5);
    ctx.fillRect(x, H - sy + band * 0.5, Math.min(step, W - sx - x), band * 0.5);
  }
  for (let y = sy, i = 0; y < H - sy; y += step, i++) {
    if (i % 2) continue;
    ctx.fillRect(sx - band, y, band * 0.5, Math.min(step, H - sy - y));
    ctx.fillRect(W - sx + band * 0.5, y, band * 0.5, Math.min(step, H - sy - y));
  }
  // Corner compass roses and scrollwork flourishes.
  const cr = Math.min(sx, sy) * 0.55;
  for (const [cx, cy] of [[sx / 2, sy / 2], [W - sx / 2, sy / 2], [sx / 2, H - sy / 2], [W - sx / 2, H - sy / 2]]) {
    compassRose(ctx, cx, cy, cr, '#3d2a16', 0);
  }
  ctx.strokeStyle = 'rgba(61,42,22,0.7)';
  ctx.lineWidth = 2.5;
  const curl = (x: number, y: number, dir: number) => {
    ctx.beginPath();
    for (let t = 0; t < 1; t += 0.02) {
      const a = t * Math.PI * 3;
      const r = (1 - t) * 0.22 * k;
      const X = x + dir * (t * 1.6 * k) + Math.cos(a) * r * 0.4;
      const Y = y + Math.sin(a) * r;
      t ? ctx.lineTo(X, Y) : ctx.moveTo(X, Y);
    }
    ctx.stroke();
  };
  for (const y of [sy / 2, H - sy / 2]) {
    curl(sx + 0.3 * k, y, 1);
    curl(W - sx - 0.3 * k, y, -1);
    curl(W / 2 - 0.4 * k, y, -1);
    curl(W / 2 + 0.4 * k, y, 1);
  }
  ctx.fillStyle = '#3d2a16';
  ctx.font = `italic bold ${Math.round(sy * 0.42)}px Georgia, serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('Orbis Terrarum', W / 2, sy / 2);
  return finish(ctx);
}

function Sea() {
  const sea = useMemo(seaTexture, []);
  const parchment = useMemo(parchmentTexture, []);
  const ripples = useMemo(() => {
    const t = rippleTexture();
    t.repeat.set(8, 5);
    return t;
  }, []);
  useFrame(({ clock }) => {
    const t = clock.elapsedTime;
    ripples.offset.set(t * 0.006, Math.sin(t * 0.2) * 0.01 + t * 0.003);
  });
  return (
    <group>
      <mesh position={[0, SEA_Y - 0.02, 0]} rotation-x={-Math.PI / 2} receiveShadow>
        <planeGeometry args={[BOARD_W, BOARD_H]} />
        <meshStandardMaterial map={parchment} roughness={1} />
      </mesh>
      <mesh position={[0, SEA_Y, 0]} rotation-x={-Math.PI / 2} receiveShadow>
        <planeGeometry args={[SEA_W, SEA_H]} />
        <meshStandardMaterial map={sea} roughness={0.35} metalness={0.1} />
      </mesh>
      <mesh position={[0, SEA_Y + 0.004, 0]} rotation-x={-Math.PI / 2} raycast={() => null}>
        <planeGeometry args={[SEA_W, SEA_H]} />
        <meshBasicMaterial map={ripples} transparent opacity={0.55} depthWrite={false} />
      </mesh>
    </group>
  );
}

/** Ships sailing back and forth on real sea routes between two places. */
const SHIP_ROUTES: { model: ModelKey; size: number; from: string; to: string; speed: number; phase: number }[] = [
  { model: 'shipLarge', size: 0.75, from: 'lisbon', to: 'brazil', speed: 0.05, phase: 0 },
  { model: 'shipSmall', size: 0.55, from: 'london', to: 'newfoundland', speed: 0.06, phase: 0.4 },
  { model: 'shipLarge', size: 0.7, from: 'cape', to: 'malabar', speed: 0.05, phase: 0.7 },
  { model: 'shipSmall', size: 0.5, from: 'java', to: 'canton', speed: 0.07, phase: 0.2 },
];

function SailingShip({ route }: { route: (typeof SHIP_ROUTES)[number] }) {
  const ref = useRef<Group>(null);
  const nodes = useGame((s) => s.nodes);
  const path = useMemo(() => {
    const a = nodes.find((n) => n.id === route.from);
    const b = nodes.find((n) => n.id === route.to);
    return a && b ? seaRoute(posOf(a), posOf(b), { strict: true, spacing: 0.05 }) : [];
  }, [nodes, route.from, route.to]);
  useFrame(({ clock }) => {
    const g = ref.current;
    if (!g || path.length < 2) return;
    // Ping-pong along the path: 0 → 1 → 0.
    const cycle = (clock.elapsedTime * route.speed + route.phase) % 2;
    const u = cycle < 1 ? cycle : 2 - cycle;
    const f = u * (path.length - 1);
    const i = Math.min(path.length - 2, Math.floor(f));
    const t = f - i;
    const [ax, az] = path[i];
    const [bx, bz] = path[i + 1];
    g.position.set(ax + (bx - ax) * t, SEA_Y + Math.sin(clock.elapsedTime * 1.6 + route.phase) * 0.01, az + (bz - az) * t);
    const dir = cycle < 1 ? 1 : -1;
    g.rotation.y = Math.atan2((bx - ax) * dir, (bz - az) * dir) + Math.PI / 2;
    g.rotation.z = Math.sin(clock.elapsedTime * 1.2 + route.phase) * 0.04;
  });
  return (
    <group ref={ref}>
      <Model name={route.model} size={route.size} />
    </group>
  );
}

/** A place's signature goods beside it, plus a palm or rocks to suit the climate. */
export function Landmark({ node }: { node: MapNode }) {
  const goods: ModelKey[] = PLACE_GOODS[node.id] ?? (node.resource ? [RESOURCE_MODELS[node.resource]] : []);
  const tropical = ['caribbean', 'java', 'spiceislands', 'ceylon', 'brazil', 'malabar', 'goldcoast'].includes(node.id);
  return (
    <group>
      {goods[0] && (
        <group position={[-0.5, 0, 0.2]} rotation-y={0.5}>
          <Model name={goods[0]} size={0.42} />
        </group>
      )}
      {goods[1] && (
        <group position={[-0.25, 0, 0.45]} rotation-y={-0.4}>
          <Model name={goods[1]} size={0.28} />
        </group>
      )}
      {tropical && (
        <group position={[0.45, 0, 0.25]}>
          <Model name={node.id.length % 2 ? 'palm' : 'palmB'} size={0.45} />
        </group>
      )}
    </group>
  );
}

export function DiscoveryRing() {
  const ref = useRef<Mesh>(null);
  useFrame((_, dt) => {
    if (ref.current) ref.current.rotation.z += dt * 0.8;
  });
  return (
    <mesh ref={ref} rotation-x={-Math.PI / 2} position={[0, 0.03, 0]}>
      <torusGeometry args={[0.5, 0.035, 8, 48]} />
      <meshStandardMaterial color="#f5c542" emissive="#f5b400" emissiveIntensity={0.9} metalness={0.6} />
    </mesh>
  );
}

export function Board() {
  return (
    <group>
      <Sea />
      <Land />
      {/* Dice resting on the parchment margin, bottom right. */}
      <group position={[BOARD_W / 2 - 1.1, SEA_Y - 0.02, BOARD_H / 2 - 0.5]} rotation-y={0.4}>
        <Model name="dice" size={0.75} />
      </group>
      {SHOW.ships && SHIP_ROUTES.map((r, i) => (
        <SailingShip key={i} route={r} />
      ))}
    </group>
  );
}
