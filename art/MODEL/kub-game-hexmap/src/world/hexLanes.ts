// Sea lanes on the hex board: each lane is a voyage between two city pads that goes around
// other land, found by A* on a fine grid over the board, then smoothed.
import type { SeaLane } from '../game/gameTypes';
import { axialToWorld, BOARD_CENTRE, BOARD_SCALE, HEX_MAP, PAD_TOP } from './hexMap';

/** Lane height on the hex board, table units: just above city pads and tile rims. */
export const HEX_LANE_Y = PAD_TOP + 0.012;

const CELL = 0.25; // board metres
const MARGIN = 3; // sea around the land, metres
const COAST = 1.12; // a cell this close to a tile (in hex radii) counts as that tile's land
const SHORE = 1.7; // sea closer than this to land costs more, so lanes keep off the coast
const SHORE_COST = 4; // extra cost right at the coast, fading to 0 at SHORE
const LAND = 400; // any land a lane may not use: in practice it always sails around
const DOCK = 2; // the city pad's own tile, where the lane docks
const CARAVAN = 6; // an inland city's lanes cross its and its partner's land (Potosí)
/** Inland cities: their Routes are caravan trails over land (ref/requirement.pdf, "Route"). */
const INLAND = new Set(['potosi']);
const CROWD = 10; // extra cost of sailing next to an earlier lane
const BERTH = 3; // cells (0.75 m) around an earlier lane that count as next to it

// Hex-shaped distance from a tile centre (1 on the tile's edge), pointy-top.
const hexDist = (dx: number, dz: number) => Math.max(Math.abs(dx), 0.5 * Math.abs(dx) + 0.866 * Math.abs(dz)) / 0.866;

const tiles = HEX_MAP.map((t) => ({ city: t.cityId, at: axialToWorld(t.q, t.r) }));
const pad = (id: string) => {
  const t = HEX_MAP.find((h) => h.cityId === id && h.isCitySpot);
  return t ? axialToWorld(t.q, t.r) : null;
};

const xs = tiles.map((t) => t.at[0]);
const zs = tiles.map((t) => t.at[1]);
const X0 = Math.min(...xs) - MARGIN;
const Z0 = Math.min(...zs) - MARGIN;
const W = Math.ceil((Math.max(...xs) + MARGIN - X0) / CELL) + 1;
const H = Math.ceil((Math.max(...zs) + MARGIN - Z0) / CELL) + 1;

// Per cell: the nearest tile (index into tiles) and how far it is, in hex radii.
const nearTile = new Int16Array(W * H);
const nearDist = new Float32Array(W * H);
for (let j = 0; j < H; j++) {
  for (let i = 0; i < W; i++) {
    const x = X0 + i * CELL;
    const z = Z0 + j * CELL;
    let best = Infinity;
    tiles.forEach((t, k) => {
      const d = hexDist(x - t.at[0], z - t.at[1]);
      if (d < best) {
        best = d;
        nearTile[j * W + i] = k;
      }
    });
    nearDist[j * W + i] = best;
  }
}

/** Land tiles a lane may use, with their cost: its two pad tiles, plus caravan land for an inland city. */
function allowedLand(from: string, to: string) {
  const ok = new Map<number, number>();
  const caravan = INLAND.has(from) || INLAND.has(to);
  HEX_MAP.forEach((h, k) => {
    if (h.cityId !== from && h.cityId !== to) return;
    if (h.isCitySpot) ok.set(k, DOCK);
    else if (caravan) ok.set(k, CARAVAN);
  });
  return ok;
}

/** Step cost of a cell for a lane, or the land penalty. */
function cellCost(n: number, ok: Map<number, number>) {
  const d = nearDist[n];
  if (d < COAST) return ok.get(nearTile[n]) ?? LAND;
  return d < SHORE ? 1 + (SHORE_COST * (SHORE - d)) / (SHORE - COAST) : 1;
}

const toCell = ([x, z]: readonly [number, number]) => [Math.round((x - X0) / CELL), Math.round((z - Z0) / CELL)] as const;

function search(a: readonly [number, number], b: readonly [number, number], ok: Map<number, number>, crowd: Uint8Array) {
  const [si, sj] = toCell(a);
  const [gi, gj] = toCell(b);
  const start = sj * W + si;
  const goal = gj * W + gi;
  // 64-bit: rounding in a 32-bit array made equal costs look cheaper again, so the search never ended.
  const g = new Float64Array(W * H).fill(Infinity);
  const done = new Uint8Array(W * H);
  const from = new Int32Array(W * H).fill(-1);
  const heap: [number, number][] = [];
  const push = (n: number, f: number) => {
    heap.push([f, n]);
    let k = heap.length - 1;
    while (k > 0) {
      const p = (k - 1) >> 1;
      if (heap[p][0] <= heap[k][0]) break;
      [heap[p], heap[k]] = [heap[k], heap[p]];
      k = p;
    }
  };
  const pop = () => {
    const top = heap[0];
    const last = heap.pop()!;
    if (heap.length) {
      heap[0] = last;
      let k = 0;
      for (;;) {
        const l = 2 * k + 1;
        const r = l + 1;
        let m = k;
        if (l < heap.length && heap[l][0] < heap[m][0]) m = l;
        if (r < heap.length && heap[r][0] < heap[m][0]) m = r;
        if (m === k) break;
        [heap[m], heap[k]] = [heap[k], heap[m]];
        k = m;
      }
    }
    return top[1];
  };
  const h = (n: number) => Math.hypot((n % W) - gi, Math.floor(n / W) - gj);
  g[start] = 0;
  push(start, h(start));
  while (heap.length) {
    const n = pop();
    if (n === goal) break;
    if (done[n]) continue; // a stale heap entry
    done[n] = 1;
    const ni = n % W;
    const nj = Math.floor(n / W);
    for (let dj = -1; dj <= 1; dj++) {
      for (let di = -1; di <= 1; di++) {
        if (!di && !dj) continue;
        const i = ni + di;
        const j = nj + dj;
        if (i < 0 || j < 0 || i >= W || j >= H) continue;
        const m = j * W + i;
        const step = cellCost(m, ok);
        const cost = g[n] + (di && dj ? Math.SQRT2 : 1) * (step + (crowd[m] ? CROWD : 0));
        if (cost < g[m]) {
          g[m] = cost;
          from[m] = n;
          push(m, cost + h(m));
        }
      }
    }
  }
  const path: number[] = [];
  for (let n = goal; n !== -1; n = from[n]) path.push(n);
  return path.reverse();
}

/** true if no point along the path lies on land the lane may not use (tile edge included). */
function staysOffLand(pts: [number, number][], ok: Map<number, number>) {
  for (let i = 0; i < pts.length - 1; i++) {
    for (let t = 0; t < 1; t += 0.2) {
      const x = pts[i][0] + (pts[i + 1][0] - pts[i][0]) * t;
      const z = pts[i][1] + (pts[i + 1][1] - pts[i][1]) * t;
      for (let k = 0; k < tiles.length; k++) {
        if (!ok.has(k) && hexDist(x - tiles[k].at[0], z - tiles[k].at[1]) < 1.02) return false;
      }
    }
  }
  return true;
}

/** Corner-cutting smoothing that keeps both ends where they are. */
function chaikin(pts: [number, number][], rounds: number) {
  for (let r = 0; r < rounds; r++) {
    const out: [number, number][] = [pts[0]];
    for (let i = 0; i < pts.length - 1; i++) {
      const [ax, az] = pts[i];
      const [bx, bz] = pts[i + 1];
      out.push([ax * 0.75 + bx * 0.25, az * 0.75 + bz * 0.25], [ax * 0.25 + bx * 0.75, az * 0.25 + bz * 0.75]);
    }
    out.push(pts[pts.length - 1]);
    pts = out;
  }
  return pts;
}

/** The agreed 26 lanes (ref/requirement.pdf, section "แมพ"). */
export const BOARD_LANES: [string, string][] = [
  ['london', 'virginia'], ['london', 'lisbon'], ['london', 'amsterdam'], ['london', 'newfoundland'],
  ['lisbon', 'seville'], ['lisbon', 'brazil'], ['lisbon', 'goldcoast'], ['lisbon', 'amsterdam'],
  ['seville', 'caribbean'], ['virginia', 'caribbean'], ['virginia', 'newfoundland'], ['caribbean', 'mexico'],
  ['caribbean', 'brazil'], ['mexico', 'peru'], ['peru', 'potosi'], ['brazil', 'potosi'], ['brazil', 'cape'],
  ['goldcoast', 'cape'], ['cape', 'malabar'], ['malabar', 'ceylon'], ['malabar', 'canton'], ['ceylon', 'java'],
  ['java', 'spiceislands'], ['canton', 'spiceislands'], ['amsterdam', 'newfoundland'], ['mexico', 'canton'],
];

/** Crosses the Pacific: drawn as two legs that leave the board's west and east edges. */
const WRAP = new Set(['canton|mexico']);
const pairKey = (a: string, b: string) => [a, b].sort().join('|');

export interface BoardLane {
  lane: SeaLane;
  /** The game's rules know this lane, so it takes clicks. */
  playable: boolean;
  /** Route ids in hexLaneRoutes(): one, or two for a lane that wraps around the board. */
  parts: string[];
}

/** The board's 26 lanes, each matched to the game's lane of the same two cities when there is one. */
export function hexBoardLanes(game: SeaLane[]): BoardLane[] {
  const byPair = new Map(game.map((l) => [pairKey(l.from, l.to), l]));
  return BOARD_LANES.map(([from, to]) => {
    const k = pairKey(from, to);
    const g = byPair.get(k);
    return {
      lane: g ?? { id: `${from}-${to}`, from, to, owner: null, stormRounds: 0 },
      playable: !!g,
      parts: WRAP.has(k) ? [`${k}#west`, `${k}#east`] : [k],
    };
  });
}

let cache: Map<string, [number, number][]> | null = null;
const signs: { at: [number, number]; text: string }[] = [];

/** Where a lane runs off the board edge: a sign naming the city it reaches on the far side. */
export function hexWrapSigns() {
  hexLaneRoutes();
  return signs;
}
/** Table [x, z] route of every board lane, keyed by the part ids of hexBoardLanes(). */
export function hexLaneRoutes() {
  if (cache) return cache;
  const routes = new Map<string, [number, number][]>();
  const crowd = new Uint8Array(W * H);
  const toTable = (pts: [number, number][]) =>
    pts.map(([x, z]) => [(x - BOARD_CENTRE[0]) * BOARD_SCALE, (z - BOARD_CENTRE[1]) * BOARD_SCALE] as [number, number]);
  const trace = (a: [number, number], b: [number, number], ok: Map<number, number>) => {
    const cells = search(a, b, ok, crowd);
    // Mark a berth around this lane so later lanes keep their distance instead of sharing its water.
    for (const n of cells) {
      const ci = n % W;
      const cj = Math.floor(n / W);
      for (let dj = -BERTH; dj <= BERTH; dj++) {
        for (let di = -BERTH; di <= BERTH; di++) {
          const i = ci + di;
          const j = cj + dj;
          if (i >= 0 && j >= 0 && i < W && j < H && di * di + dj * dj <= BERTH * BERTH) crowd[j * W + i] = 1;
        }
      }
    }
    const at = (n: number): [number, number] => [X0 + (n % W) * CELL, Z0 + Math.floor(n / W) * CELL];
    // Smoothing cuts corners; keep the smoothest version that still stays off forbidden land.
    for (const [every, rounds] of [[4, 3], [2, 2], [1, 1], [1, 0]] as const) {
      const raw: [number, number][] = [a];
      for (let k = every; k < cells.length - every; k += every) raw.push(at(cells[k]));
      raw.push(b);
      const pts = chaikin(raw, rounds);
      if (rounds === 0 || staysOffLand(pts, ok)) return pts;
    }
    return [a, b];
  };
  const legs: { key: string; a: [number, number]; b: [number, number]; ok: Map<number, number>; wrap?: 'west' | 'east' }[] = [];
  for (const [from, to] of BOARD_LANES) {
    const a = pad(from);
    const b = pad(to);
    if (!a || !b) continue;
    const k = pairKey(from, to);
    const ok = allowedLand(from, to);
    if (WRAP.has(k)) {
      // Each city sails straight off its own edge of the board.
      const [west, east] = a[0] < b[0] ? [a, b] : [b, a];
      legs.push({ key: `${k}#west`, a: west, b: [X0 + CELL, west[1]], ok, wrap: 'west' });
      legs.push({ key: `${k}#east`, a: east, b: [X0 + (W - 2) * CELL, east[1]], ok, wrap: 'east' });
    } else legs.push({ key: k, a, b, ok });
  }
  // Long voyages first: they need the open water; short hops then fit around them.
  legs.sort((u, v) => Math.hypot(v.b[0] - v.a[0], v.b[1] - v.a[1]) - Math.hypot(u.b[0] - u.a[0], u.b[1] - u.a[1]));
  for (const leg of legs) {
    const pts = trace(leg.a, leg.b, leg.ok);
    // Wrapping legs run on past the board edge so they read as leaving the map.
    if (leg.wrap) {
      const [x, z] = pts[pts.length - 1];
      const dir = leg.wrap === 'west' ? -1 : 1;
      for (let i = 1; i <= 2; i++) pts.push([x + dir * i, z]);
      const other = leg.wrap === 'west' ? 'Canton' : 'Mexico';
      signs.push({ at: toTable([[x + dir * 2.6, z]])[0], text: leg.wrap === 'west' ? `\u2190 ${other}` : `${other} \u2192` });
      // The voyage runs west from Mexico and comes back in from the east to Canton.
      if (leg.wrap === 'east') pts.reverse();
    }
    routes.set(leg.key, toTable(pts));
  }
  return (cache = routes);
}
