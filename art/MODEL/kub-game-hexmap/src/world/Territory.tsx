import { Suspense, useEffect, useLayoutEffect, useMemo, useRef } from 'react';
import { CanvasTexture, Euler, InstancedMesh, Matrix4, Quaternion, SRGBColorSpace, Vector3 } from 'three';
import { FACTION_COLORS } from '../game/constants';
import type { MapNode, ResourceType } from '../game/gameTypes';
import { useGame } from '../game/store';
import { Model } from './assets';
import { groundY, RELIEF_BASE_Y, reliefGeometry } from './Continents';
import { InstancedModel, type Placed } from './Nature';
import { HARBORS } from './places';
import { getTerrain, toTable } from './terrain';
import { getTiles, type Tile } from './tiles';
import { usePirate } from './worldApi';

const BIOME: Record<ResourceType | 'none', string> = {
  Gold: '#d2a43e',
  Silver: '#9ea4aa',
  Spice: '#b4552c',
  Sugar: '#a9cf5c',
  Timber: '#2f6d36',
  none: '#d9c68f',
};
const STONE = [118, 108, 96];

const hex = (c: string) => [parseInt(c.slice(1, 3), 16), parseInt(c.slice(3, 5), 16), parseInt(c.slice(5, 7), 16)];

/** Tile paint: terrain colour washed with the biome, an owner band inside a stone edge. */
function paintTiles(nodes: MapNode[]) {
  const f = getTiles();
  const ctx = document.createElement('canvas').getContext('2d', { willReadFrequently: true })!;
  ctx.canvas.width = f.GW;
  ctx.canvas.height = f.GH;
  ctx.drawImage(getTerrain().color, 0, 0, f.GW, f.GH);
  const img = ctx.getImageData(0, 0, f.GW, f.GH);
  const d = img.data;
  const biome = f.tiles.map((t) => hex(BIOME[t.resource ?? 'none']));
  const band = nodes.map((n) => (n.owner ? hex(FACTION_COLORS[n.owner]) : null));
  for (let k = 0; k < f.owner.length; k++) {
    const a = f.owner[k];
    const p = k * 4;
    if (a < 0) {
      d[p + 3] = 0;
      continue;
    }
    const e = f.edge[k];
    const [br, bg, bb] = biome[a];
    if (e < 0.014) {
      d[p] = STONE[0]; d[p + 1] = STONE[1]; d[p + 2] = STONE[2];
    } else if (e < 0.065 && band[a]) {
      const [r, g, b] = band[a]!;
      d[p] = r; d[p + 1] = g; d[p + 2] = b;
    } else {
      const w = 0.45;
      const shade = 1 - Math.max(0, 0.12 - e) * 1.2; // a little darker toward the rim
      d[p] = (d[p] * (1 - w) + br * w) * shade;
      d[p + 1] = (d[p + 1] * (1 - w) + bg * w) * shade;
      d[p + 2] = (d[p + 2] * (1 - w) + bb * w) * shade;
    }
    d[p + 3] = 255;
  }
  ctx.putImageData(img, 0, 0);
  const tex = new CanvasTexture(ctx.canvas);
  tex.colorSpace = SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

let tileGeom: ReturnType<typeof reliefGeometry> | null = null;
/** The relief surface lifted inside tiles, so each tile stands proud of the map. */
function tileGeometry() {
  if (tileGeom) return tileGeom;
  const g = reliefGeometry().clone();
  const pos = g.attributes.position;
  const f = getTiles();
  for (let i = 0; i < pos.count; i++) pos.setZ(i, pos.getZ(i) + f.liftAt(pos.getX(i), -pos.getY(i)));
  g.computeVertexNormals();
  return (tileGeom = g);
}

/** Stone kerb on a tile's outer edge, timber rail where two tiles meet. */
function Rim() {
  const stone = useRef<InstancedMesh>(null);
  const wood = useRef<InstancedMesh>(null);
  const { outer, shared } = useMemo(() => {
    const rim = getTiles().rim;
    return { outer: rim.filter((r) => !r.shared), shared: rim.filter((r) => r.shared) };
  }, []);
  useLayoutEffect(() => {
    const m = new Matrix4();
    const q = new Quaternion();
    const one = new Vector3(1, 1, 1);
    for (const [ref, list, h] of [[stone, outer, 0.065], [wood, shared, 0.08]] as const) {
      const im = ref.current;
      if (!im) continue;
      list.forEach((r, i) => {
        q.setFromEuler(new Euler(0, r.rot, 0));
        const s = 0.85 + ((i * 37) % 10) / 30; // slight size variety
        m.compose(new Vector3(r.x, groundY(r.x, r.z) + h / 2 - 0.01, r.z), q, one.clone().set(1, s, 1));
        im.setMatrixAt(i, m);
      });
      im.instanceMatrix.needsUpdate = true;
      im.computeBoundingSphere();
    }
  }, [outer, shared]);
  return (
    <group>
      <instancedMesh ref={stone} args={[undefined, undefined, outer.length]} castShadow receiveShadow raycast={() => null}>
        <boxGeometry args={[0.058, 0.065, 0.034]} />
        <meshStandardMaterial color="#8f8576" roughness={1} flatShading />
      </instancedMesh>
      <instancedMesh ref={wood} args={[undefined, undefined, shared.length]} castShadow receiveShadow raycast={() => null}>
        <boxGeometry args={[0.058, 0.08, 0.026]} />
        <meshStandardMaterial color="#6e4526" roughness={0.85} />
      </instancedMesh>
    </group>
  );
}

const pips = (n: number) => 6 - Math.abs(7 - n);
const tokenCache = new Map<string, CanvasTexture>();
/** Number token face: the roll, probability pips, red for the hot numbers 6 and 8. */
function tokenTexture(n: number | null, blocked: boolean) {
  const key = `${n}-${blocked}`;
  let t = tokenCache.get(key);
  if (t) return t;
  const ctx = document.createElement('canvas').getContext('2d')!;
  ctx.canvas.width = ctx.canvas.height = 256;
  const g = ctx.createRadialGradient(128, 110, 20, 128, 128, 128);
  g.addColorStop(0, blocked ? '#bdb3a0' : '#f6ecd2');
  g.addColorStop(1, blocked ? '#8f8678' : '#d9c79c');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(128, 128, 128, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#6b4a22';
  ctx.lineWidth = 8;
  ctx.beginPath();
  ctx.arc(128, 128, 112, 0, Math.PI * 2);
  ctx.stroke();
  const hot = n === 6 || n === 8;
  ctx.fillStyle = hot ? '#b3261e' : '#2a1b0e';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  if (n) {
    ctx.font = `900 ${hot ? 118 : 108}px Georgia, serif`;
    ctx.fillText(String(n), 128, 112);
    const count = pips(n);
    for (let i = 0; i < count; i++) {
      ctx.beginPath();
      ctx.arc(128 + (i - (count - 1) / 2) * 22, 192, 8, 0, Math.PI * 2);
      ctx.fill();
    }
  } else {
    ctx.font = '900 84px Georgia, serif';
    ctx.fillText('★', 128, 128);
  }
  t = new CanvasTexture(ctx.canvas);
  t.colorSpace = SRGBColorSpace;
  tokenCache.set(key, t);
  return t;
}

function Token({ tile, node, blocked }: { tile: Tile; node: MapNode; blocked: boolean }) {
  const [x, z] = tile.token;
  const y = groundY(x, z);
  return (
    <group position={[x, y, z]}>
      {/* brass rim */}
      <mesh position={[0, 0.02, 0]} castShadow raycast={() => null}>
        <cylinderGeometry args={[0.19, 0.2, 0.04, 32]} />
        <meshStandardMaterial color="#a77b34" metalness={0.75} roughness={0.35} />
      </mesh>
      <mesh position={[0, 0.042, 0]} rotation-x={-Math.PI / 2} raycast={() => null}>
        <circleGeometry args={[0.17, 32]} />
        <meshStandardMaterial map={tokenTexture(node.diceNumber, blocked)} roughness={0.8} />
      </mesh>
    </group>
  );
}

// Props that fill a tile with its resource, cycling through each list.
const CLUSTER: Record<ResourceType | 'none', { url: string; size: number }[]> = {
  Timber: [
    { url: '/models/nature/tree_pineRoundA.glb', size: 0.17 },
    { url: '/models/nature/tree_default.glb', size: 0.15 },
    { url: '/models/nature/log_stack.glb', size: 0.09 },
  ],
  Sugar: [
    { url: '/models/nature/crops_bambooStageB.glb', size: 0.12 },
    { url: '/models/nature/crops_cornStageD.glb', size: 0.11 },
  ],
  Spice: [
    { url: '/models/nature/crops_leafsStageB.glb', size: 0.08 },
    { url: '/models/nature/flower_redA.glb', size: 0.07 },
    { url: '/models/nature/plant_bush.glb', size: 0.07 },
  ],
  Gold: [
    { url: '/models/nature/rock_tallB.glb', size: 0.1 },
    { url: '/models/nature/tent_smallOpen.glb', size: 0.1 },
    { url: '/models/nature/rock_largeA.glb', size: 0.08 },
  ],
  Silver: [
    { url: '/models/nature/stone_tallC.glb', size: 0.12 },
    { url: '/models/nature/rock_tallA.glb', size: 0.09 },
    { url: '/models/nature/tent_smallOpen.glb', size: 0.1 },
  ],
  none: [
    { url: '/models/nature/flower_yellowA.glb', size: 0.06 },
    { url: '/models/nature/plant_bush.glb', size: 0.06 },
  ],
};

function Clusters() {
  const groups = useMemo(() => {
    const byUrl = new Map<string, { size: number; items: Placed[] }>();
    getTiles().tiles.forEach((t) => {
      const kinds = CLUSTER[t.resource ?? 'none'];
      t.spots.forEach(([x, z], i) => {
        const k = kinds[i % kinds.length];
        const g = byUrl.get(k.url) ?? { size: k.size, items: [] };
        g.items.push({ x, z, rot: (i * 2.39) % (Math.PI * 2), scale: 0.85 + ((i * 7) % 5) / 12 });
        byUrl.set(k.url, g);
      });
    });
    return [...byUrl];
  }, []);
  return (
    <>
      {groups.map(([url, g]) => (
        <Suspense key={url} fallback={null}>
          <InstancedModel url={url} size={g.size} items={g.items} groundAt={groundY} />
        </Suspense>
      ))}
    </>
  );
}

/** Pirate ship parked on the blockaded tile's token. */
function Pirate({ tile }: { tile: Tile }) {
  const [x, z] = tile.token;
  return (
    <group position={[x + 0.05, groundY(x, z) + 0.05, z - 0.08]} rotation-y={-0.6}>
      <Model name="pirateShip" size={0.5} />
    </group>
  );
}

const ICON: Record<ResourceType, string> = { Gold: '🪙', Silver: '⛏️', Spice: '🌶️', Sugar: '🍬', Timber: '🪵' };
const harborCache = new Map<string, CanvasTexture>();
function harborTexture(ratio: string, resource?: ResourceType) {
  const key = ratio + (resource ?? '');
  let t = harborCache.get(key);
  if (t) return t;
  const ctx = document.createElement('canvas').getContext('2d')!;
  ctx.canvas.width = 256;
  ctx.canvas.height = 256;
  ctx.fillStyle = '#f3e7c8';
  ctx.beginPath();
  ctx.arc(128, 128, 124, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#1f4f7a';
  ctx.lineWidth = 12;
  ctx.stroke();
  ctx.fillStyle = '#1f2f45';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = `900 ${resource ? 70 : 90}px Georgia, serif`;
  ctx.fillText(ratio, 128, resource ? 92 : 128);
  if (resource) {
    ctx.font = '80px "Segoe UI Emoji", sans-serif';
    ctx.fillText(ICON[resource], 128, 178);
  }
  t = new CanvasTexture(ctx.canvas);
  t.colorSpace = SRGBColorSpace;
  harborCache.set(key, t);
  return t;
}

/** Trade harbors: a Pirate Kit dock reaching from the coast, with its rate on a sign. */
function Harbors({ nodes }: { nodes: MapNode[] }) {
  return (
    <>
      {HARBORS.map((h, i) => {
        const [x, z] = toTable(h.at);
        const near = nodes.find((n) => n.id === h.near);
        const site = near ? getTiles().tiles.find((t) => t.id === near.id)?.site : undefined;
        const face = site ? Math.atan2(site[0] - x, site[1] - z) : 0;
        return (
          <group key={i} position={[x, 0.1, z]}>
            <group rotation-y={face}>
              <Model name="dock" size={0.42} />
            </group>
            <mesh position={[0, 0.3, 0]} raycast={() => null}>
              <cylinderGeometry args={[0.012, 0.012, 0.6, 6]} />
              <meshStandardMaterial color="#4a3423" />
            </mesh>
            <sprite position={[0, 0.66, 0]} scale={[0.34, 0.34, 1]} raycast={() => null}>
              <spriteMaterial map={harborTexture(h.ratio, h.resource)} depthWrite={false} />
            </sprite>
          </group>
        );
      })}
    </>
  );
}

export function Territory() {
  const nodes = useGame((s) => s.nodes);
  const pirate = usePirate((s) => s.tileId);
  const ownerKey = nodes.map((n) => n.owner ?? '-').join(',');
  // Repaint only when ownership changes.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const texture = useMemo(() => paintTiles(nodes), [ownerKey]);
  useEffect(() => () => texture.dispose(), [texture]);
  const geom = useMemo(tileGeometry, []);
  const tiles = getTiles().tiles;
  const byId = new Map(nodes.map((n) => [n.id, n]));
  const pirateTile = tiles.find((t) => t.id === pirate);
  return (
    <group>
      <mesh geometry={geom} rotation-x={-Math.PI / 2} position={[0, RELIEF_BASE_Y + 0.002, 0]} receiveShadow castShadow raycast={() => null}>
        <meshStandardMaterial map={texture} alphaTest={0.5} roughness={0.9} polygonOffset polygonOffsetFactor={-1} />
      </mesh>
      <Rim />
      <Clusters />
      {tiles.map((t) => {
        const n = byId.get(t.id);
        // Home ports never roll; discoveries without a number get a star token.
        return n && (n.diceNumber || n.isDiscovery) ? <Token key={t.id} tile={t} node={n} blocked={t.id === pirate} /> : null;
      })}
      <Harbors nodes={nodes} />
      {pirateTile && (
        <Suspense fallback={null}>
          <Pirate tile={pirateTile} />
        </Suspense>
      )}
    </group>
  );
}

