// The board's tiles: each place owns the land nearest to it (a Voronoi cell clipped to the
// coast, up to REACH). Pure data, built once from the fixed place positions; ownership
// only changes how tiles are painted (Territory.tsx), never their shape.
import { INITIAL_NODES } from '../game/constants';
import type { ResourceType } from '../game/gameTypes';
import { posOf } from './places';
import countryData from './countryData.json';
import { getTerrain, SEA_H, SEA_W } from './terrain';

export const REACH = 1.15;
/** How high a tile sits above the surrounding land. */
export const LIFT = 0.05;
const GW = 1100;
const GH = Math.round((GW * SEA_H) / SEA_W);
const UNIT = SEA_W / GW;

export interface RimPiece { x: number; z: number; rot: number; shared: boolean }
export interface Tile {
  id: string;
  site: [number, number];
  token: [number, number];
  resource: ResourceType | null;
  /** Spots inside the tile, clear of the city and the token, for resource props. */
  spots: [number, number][];
}

export interface TileField {
  tiles: Tile[];
  rim: RimPiece[];
  /** Tile index per grid cell (-1 = not part of any tile). */
  owner: Int8Array;
  /** Distance to the tile's edge per grid cell. */
  edge: Float32Array;
  GW: number;
  GH: number;
  liftAt: (x: number, z: number) => number;
  tileAt: (x: number, z: number) => number;
}

function rng(seed: number) {
  return () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296);
}

let cached: TileField | null = null;
export function getTiles(): TileField {
  return (cached ??= buildTiles());
}

// Which real countries make up each place's tile. Huge countries are cut off at `reach`
// (table units from the place); a country shared by two places is split between them.
const PLACE_COUNTRIES: Record<string, { codes: string[]; reach: number }> = {
  london: { codes: ['GBR', 'IRL', 'ISL', 'NOR'], reach: 1.5 },
  amsterdam: { codes: ['NLD', 'BEL', 'LUX', 'DEU', 'DNK'], reach: 1.5 },
  lisbon: { codes: ['PRT'], reach: 1.2 },
  seville: { codes: ['ESP', 'AND'], reach: 1.3 },
  newfoundland: { codes: ['CAN'], reach: 2.4 },
  virginia: { codes: ['USA'], reach: 2.2 },
  mexico: { codes: ['MEX', 'GTM', 'BLZ', 'HND', 'SLV'], reach: 2.0 },
  caribbean: { codes: ['CUB', 'JAM', 'HTI', 'DOM', 'BHS', 'PRI'], reach: 1.6 },
  peru: { codes: ['PER', 'ECU'], reach: 1.8 },
  potosi: { codes: ['BOL', 'CHL', 'PRY'], reach: 1.8 },
  brazil: { codes: ['BRA'], reach: 2.4 },
  goldcoast: { codes: ['GHA', 'CIV', 'TGO', 'BEN', 'BFA'], reach: 1.6 },
  cape: { codes: ['ZAF', 'LSO', 'SWZ', 'NAM', 'BWA'], reach: 1.8 },
  malabar: { codes: ['IND'], reach: 2.0 },
  ceylon: { codes: ['LKA'], reach: 0.7 },
  canton: { codes: ['CHN', 'TWN', 'HKG'], reach: 2.4 },
  java: { codes: ['IDN', 'MYS', 'SGP'], reach: 1.6 },
  spiceislands: { codes: ['IDN', 'TLS', 'PNG'], reach: 1.6 },
};

type Ring = [number, number][];
function pointInRing(x: number, z: number, r: Ring) {
  let inside = false;
  for (let i = 0, j = r.length - 1; i < r.length; j = i++) {
    const [xi, zi] = r[i];
    const [xj, zj] = r[j];
    if (zi > z !== zj > z && x < ((xj - xi) * (z - zi)) / (zj - zi) + xi) inside = !inside;
  }
  return inside;
}

function buildTiles(): TileField {
  const t = getTerrain();
  const nodes = INITIAL_NODES;
  const sites = nodes.map(posOf);
  const owner = new Int8Array(GW * GH).fill(-1);
  const edge = new Float32Array(GW * GH);
  const rimRaw: { x: number; z: number; rot: number; shared: boolean }[] = [];

  // Rings of every country some place claims, with bounding boxes for quick rejects.
  const data = countryData as unknown as { codes: string[]; rings: [number, Ring][] };
  const claimants = new Map<string, number[]>();
  nodes.forEach((n, a) => PLACE_COUNTRIES[n.id]?.codes.forEach((c) => claimants.set(c, [...(claimants.get(c) ?? []), a])));
  const rings = data.rings
    .filter(([ci]) => claimants.has(data.codes[ci]))
    .map(([ci, r]) => {
      const xs = r.map((p) => p[0]);
      const zs = r.map((p) => p[1]);
      return { places: claimants.get(data.codes[ci])!, r, x0: Math.min(...xs), x1: Math.max(...xs), z0: Math.min(...zs), z1: Math.max(...zs) };
    });

  for (let j = 0; j < GH; j++) {
    const z = (j / GH - 0.5) * SEA_H;
    for (let i = 0; i < GW; i++) {
      const x = (i / GW - 0.5) * SEA_W;
      if (t.inlandAt(x, z) <= 0.02) continue;
      for (const ring of rings) {
        if (x < ring.x0 || x > ring.x1 || z < ring.z0 || z > ring.z1 || !pointInRing(x, z, ring.r)) continue;
        // Nearest claiming place within its reach.
        let best = -1;
        let bestD = Infinity;
        for (const a of ring.places) {
          const d = Math.hypot(x - sites[a][0], z - sites[a][1]);
          if (d < PLACE_COUNTRIES[nodes[a].id].reach && d < bestD) {
            bestD = d;
            best = a;
          }
        }
        if (best >= 0) owner[j * GW + i] = best;
        break;
      }
    }
  }

  // Distance to the tile edge (two-pass chamfer), and rim samples along every edge.
  const INF = 1e9;
  const dist = new Float32Array(GW * GH).fill(INF);
  for (let j = 0; j < GH; j++) {
    for (let i = 0; i < GW; i++) {
      const k = j * GW + i;
      const a = owner[k];
      if (a < 0) continue;
      let nx = 0;
      let nz = 0;
      let shared = false;
      for (let dj = -1; dj <= 1; dj++) {
        for (let di = -1; di <= 1; di++) {
          if (!di && !dj) continue;
          const ii = i + di;
          const jj = j + dj;
          const o = ii < 0 || jj < 0 || ii >= GW || jj >= GH ? -1 : owner[jj * GW + ii];
          if (o === a) continue;
          nx += di;
          nz += dj;
          if (o >= 0) shared = true;
        }
      }
      if (nx || nz || shared) {
        dist[k] = 0;
        const [x, z] = [(i / GW - 0.5) * SEA_W, (j / GH - 0.5) * SEA_H];
        rimRaw.push({ x, z, rot: Math.atan2(nx, nz) + Math.PI / 2, shared });
      }
    }
  }
  const relax = (k: number, m: number, w: number) => {
    if (dist[m] + w < dist[k]) dist[k] = dist[m] + w;
  };
  for (let j = 0; j < GH; j++) {
    for (let i = 0; i < GW; i++) {
      const k = j * GW + i;
      if (owner[k] < 0) continue;
      if (i > 0) relax(k, k - 1, 1);
      if (j > 0) relax(k, k - GW, 1);
      if (i > 0 && j > 0) relax(k, k - GW - 1, Math.SQRT2);
      if (i < GW - 1 && j > 0) relax(k, k - GW + 1, Math.SQRT2);
    }
  }
  for (let j = GH - 1; j >= 0; j--) {
    for (let i = GW - 1; i >= 0; i--) {
      const k = j * GW + i;
      if (owner[k] < 0) continue;
      if (i < GW - 1) relax(k, k + 1, 1);
      if (j < GH - 1) relax(k, k + GW, 1);
      if (i < GW - 1 && j < GH - 1) relax(k, k + GW + 1, Math.SQRT2);
      if (i > 0 && j < GH - 1) relax(k, k + GW - 1, Math.SQRT2);
    }
  }
  for (let k = 0; k < edge.length; k++) edge[k] = owner[k] >= 0 ? (dist[k] + 0.5) * UNIT : 0;

  // Thin rim samples to one piece per ~0.05.
  const rim: RimPiece[] = [];
  const bucket = new Map<string, RimPiece[]>();
  const keyOf = (x: number, z: number) => `${Math.floor(x / 0.1)},${Math.floor(z / 0.1)}`;
  for (const p of rimRaw) {
    let near = false;
    for (let dx = -1; dx <= 1 && !near; dx++) {
      for (let dz = -1; dz <= 1 && !near; dz++) {
        const list = bucket.get(`${Math.floor(p.x / 0.1) + dx},${Math.floor(p.z / 0.1) + dz}`);
        if (list?.some((o) => Math.hypot(o.x - p.x, o.z - p.z) < 0.05)) near = true;
      }
    }
    if (near) continue;
    rim.push(p);
    const key = keyOf(p.x, p.z);
    bucket.set(key, [...(bucket.get(key) ?? []), p]);
  }

  const cellXZ = (k: number): [number, number] => [((k % GW) / GW - 0.5) * SEA_W, (Math.floor(k / GW) / GH - 0.5) * SEA_H];

  // Token: the roomiest spot in the tile that is not on top of the city.
  const best = nodes.map(() => ({ k: -1, score: -Infinity }));
  for (let k = 0; k < owner.length; k++) {
    const a = owner[k];
    if (a < 0) continue;
    const [x, z] = cellXZ(k);
    const fromCity = Math.hypot(x - sites[a][0], z - sites[a][1]);
    if (fromCity < 0.3) continue;
    // Prefer about 0.6 from the city (clear of its label), well inside the tile.
    const score = Math.min(edge[k], 0.25) - Math.abs(fromCity - 0.6) * 0.5;
    if (score > best[a].score) best[a] = { k, score };
  }

  const rand = rng(21);
  const tiles: Tile[] = nodes.map((n, a) => {
    const token: [number, number] = best[a].k >= 0 ? cellXZ(best[a].k) : [sites[a][0] + 0.45, sites[a][1] + 0.2];
    const spots: [number, number][] = [];
    for (let tries = 0; tries < 4000 && spots.length < 22; tries++) {
      const ang = rand() * Math.PI * 2;
      const r = Math.sqrt(rand()) * (PLACE_COUNTRIES[n.id]?.reach ?? REACH);
      const x = sites[a][0] + Math.cos(ang) * r;
      const z = sites[a][1] + Math.sin(ang) * r;
      const i = Math.floor((x / SEA_W + 0.5) * GW);
      const j = Math.floor((z / SEA_H + 0.5) * GH);
      if (i < 0 || j < 0 || i >= GW || j >= GH) continue;
      const k = j * GW + i;
      if (owner[k] !== a || edge[k] < 0.09) continue;
      if (Math.hypot(x - sites[a][0], z - sites[a][1]) < 0.36) continue;
      if (Math.hypot(x - token[0], z - token[1]) < 0.24) continue;
      if (spots.some(([sx, sz]) => Math.hypot(sx - x, sz - z) < 0.12)) continue;
      spots.push([x, z]);
    }
    return { id: n.id, site: sites[a], token, resource: n.resource, spots };
  });

  const index = (x: number, z: number) => {
    const i = Math.floor((x / SEA_W + 0.5) * GW);
    const j = Math.floor((z / SEA_H + 0.5) * GH);
    return i < 0 || j < 0 || i >= GW || j >= GH ? -1 : j * GW + i;
  };
  const tileAt = (x: number, z: number) => {
    const k = index(x, z);
    return k < 0 ? -1 : owner[k];
  };
  const liftAt = (x: number, z: number) => {
    const k = index(x, z);
    if (k < 0 || owner[k] < 0) return 0;
    const e = Math.min(1, edge[k] / 0.035);
    return LIFT * e * e * (3 - 2 * e);
  };
  return { tiles, rim, owner, edge, GW, GH, liftAt, tileAt };
}
