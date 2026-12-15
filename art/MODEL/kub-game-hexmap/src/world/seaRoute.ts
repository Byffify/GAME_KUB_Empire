// Routes over water on a coarse grid of the land mask (A*), so ships never cross land and
// sea lanes bend around continents the way real voyages did.
import { getTerrain, SEA_H, SEA_W } from './terrain';

const GW = 330;
const GH = Math.round((GW * SEA_H) / SEA_W);
const CELL = SEA_W / GW;

type Pt = [number, number];

let grid: { land: Uint8Array; shore: Uint8Array; ocean: Uint8Array } | null = null;
function getGrid() {
  if (grid) return grid;
  const t = getTerrain();
  const land = new Uint8Array(GW * GH);
  for (let j = 0; j < GH; j++) {
    for (let i = 0; i < GW; i++) {
      const [x, z] = toXZ(i, j);
      // A little margin so routes keep off the cliffs.
      if (t.inlandAt(x, z) > 0 || t.inlandAt(x + CELL * 0.6, z) > 0 || t.inlandAt(x - CELL * 0.6, z) > 0 || t.inlandAt(x, z + CELL * 0.6) > 0 || t.inlandAt(x, z - CELL * 0.6) > 0) land[j * GW + i] = 1;
    }
  }
  // Cells next to land cost more, so routes sail in open water when they can.
  const shore = new Uint8Array(GW * GH);
  for (let j = 0; j < GH; j++) {
    for (let i = 0; i < GW; i++) {
      for (let dj = -2; dj <= 2 && !shore[j * GW + i]; dj++) {
        for (let di = -2; di <= 2; di++) {
          const a = i + di;
          const b = j + dj;
          if (a >= 0 && b >= 0 && a < GW && b < GH && land[b * GW + a]) {
            shore[j * GW + i] = 1;
            break;
          }
        }
      }
    }
  }
  // The open ocean: water connected to the map edge. Lakes and closed seas are left out,
  // so a city's harbour is always somewhere a voyage can leave from.
  const ocean = new Uint8Array(GW * GH);
  const stack: number[] = [];
  for (let i = 0; i < GW; i++) stack.push(i, (GH - 1) * GW + i);
  for (let j = 0; j < GH; j++) stack.push(j * GW, j * GW + GW - 1);
  while (stack.length) {
    const k = stack.pop()!;
    if (land[k] || ocean[k]) continue;
    ocean[k] = 1;
    const i = k % GW;
    if (i > 0) stack.push(k - 1);
    if (i < GW - 1) stack.push(k + 1);
    if (k >= GW) stack.push(k - GW);
    if (k < GW * (GH - 1)) stack.push(k + GW);
  }
  return (grid = { land, shore, ocean });
}

const toXZ = (i: number, j: number): Pt => [((i + 0.5) / GW - 0.5) * SEA_W, ((j + 0.5) / GH - 0.5) * SEA_H];
const toIJ = ([x, z]: Pt): [number, number] => [
  Math.min(GW - 1, Math.max(0, Math.floor((x / SEA_W + 0.5) * GW))),
  Math.min(GH - 1, Math.max(0, Math.floor((z / SEA_H + 0.5) * GH))),
];

export function isSea([x, z]: Pt) {
  const [i, j] = toIJ([x, z]);
  return !getGrid().land[j * GW + i];
}

/** Nearest water cell to a point (cities sit on land; their harbour is the closest sea). */
function nearestSea(p: Pt): number {
  const { ocean } = getGrid();
  const [i0, j0] = toIJ(p);
  for (let r = 0; r < 80; r++) {
    let best = -1;
    let bestD = Infinity;
    for (let dj = -r; dj <= r; dj++) {
      for (let di = -r; di <= r; di++) {
        if (Math.max(Math.abs(di), Math.abs(dj)) !== r) continue;
        const i = i0 + di;
        const j = j0 + dj;
        if (i < 0 || j < 0 || i >= GW || j >= GH || !ocean[j * GW + i]) continue;
        const d = di * di + dj * dj;
        if (d < bestD) {
          bestD = d;
          best = j * GW + i;
        }
      }
    }
    if (best >= 0) return best;
  }
  return j0 * GW + i0;
}

/** A* over the grid. landCost = Infinity keeps strictly to water. */
function astar(start: number, goal: number, landCost: number, avoid?: Float32Array): number[] {
  const { land, shore } = getGrid();
  const n = GW * GH;
  const g = new Float32Array(n).fill(Infinity);
  const came = new Int32Array(n).fill(-1);
  const closed = new Uint8Array(n);
  const open: number[] = [start]; // binary heap on f
  const f = new Float32Array(n).fill(Infinity);
  const gx = goal % GW;
  const gy = Math.floor(goal / GW);
  const h = (k: number) => Math.hypot((k % GW) - gx, Math.floor(k / GW) - gy);
  g[start] = 0;
  f[start] = h(start);
  const push = (k: number) => {
    open.push(k);
    let c = open.length - 1;
    while (c > 0) {
      const p = (c - 1) >> 1;
      if (f[open[p]] <= f[open[c]]) break;
      [open[p], open[c]] = [open[c], open[p]];
      c = p;
    }
  };
  const pop = () => {
    const top = open[0];
    const last = open.pop()!;
    if (open.length) {
      open[0] = last;
      let c = 0;
      for (;;) {
        const l = 2 * c + 1;
        const r = l + 1;
        let m = c;
        if (l < open.length && f[open[l]] < f[open[m]]) m = l;
        if (r < open.length && f[open[r]] < f[open[m]]) m = r;
        if (m === c) break;
        [open[m], open[c]] = [open[c], open[m]];
        c = m;
      }
    }
    return top;
  };
  while (open.length) {
    const k = pop();
    if (k === goal) break;
    if (closed[k]) continue;
    closed[k] = 1;
    const ki = k % GW;
    const kj = Math.floor(k / GW);
    for (let dj = -1; dj <= 1; dj++) {
      for (let di = -1; di <= 1; di++) {
        if (!di && !dj) continue;
        const i = ki + di;
        const j = kj + dj;
        if (i < 0 || j < 0 || i >= GW || j >= GH) continue;
        const m = j * GW + i;
        const step = di && dj ? Math.SQRT2 : 1;
        const cost = (land[m] ? landCost : shore[m] ? 1.6 : 1) + (avoid ? avoid[m] : 0);
        if (!Number.isFinite(cost)) continue;
        const ng = g[k] + step * cost;
        if (ng < g[m]) {
          g[m] = ng;
          f[m] = ng + h(m);
          came[m] = k;
          push(m);
        }
      }
    }
  }
  const path: number[] = [];
  for (let k = goal; k >= 0; k = came[k]) {
    path.push(k);
    if (k === start) break;
  }
  // No way through (e.g. a closed strait on this grid): report failure, never a jump.
  return path[path.length - 1] === start ? path.reverse() : [];
}

/** Drop grid points while the straight line between kept points stays on water. */
function stringPull(pts: Pt[]): Pt[] {
  if (pts.length < 3) return pts;
  const clear = (a: Pt, b: Pt) => {
    const steps = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / (CELL * 0.5));
    for (let s = 1; s < steps; s++) {
      const t = s / steps;
      if (!isSea([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t])) return false;
    }
    return true;
  };
  const out: Pt[] = [pts[0]];
  let i = 0;
  while (i < pts.length - 1) {
    let j = pts.length - 1;
    while (j > i + 1 && !clear(pts[i], pts[j])) j--;
    out.push(pts[j]);
    i = j;
  }
  return out;
}

/** Evenly spaced points along a polyline, rounded at the corners. */
function resample(pts: Pt[], spacing: number): Pt[] {
  // Chaikin corner cutting, then even spacing.
  let p = pts;
  for (let r = 0; r < 2; r++) {
    const next: Pt[] = [p[0]];
    for (let i = 0; i < p.length - 1; i++) {
      const [a, b] = [p[i], p[i + 1]];
      next.push([a[0] * 0.75 + b[0] * 0.25, a[1] * 0.75 + b[1] * 0.25], [a[0] * 0.25 + b[0] * 0.75, a[1] * 0.25 + b[1] * 0.75]);
    }
    next.push(p[p.length - 1]);
    p = next;
  }
  const out: Pt[] = [p[0]];
  let carry = 0;
  for (let i = 0; i < p.length - 1; i++) {
    const [a, b] = [p[i], p[i + 1]];
    const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
    let d = spacing - carry;
    while (d <= len) {
      out.push([a[0] + ((b[0] - a[0]) * d) / len, a[1] + ((b[1] - a[1]) * d) / len]);
      d += spacing;
    }
    carry = len - (d - spacing);
  }
  out.push(p[p.length - 1]);
  return out;
}

const cache = new Map<string, Pt[]>();
/**
 * A voyage from one place to another. Starts and ends at the places themselves; in between
 * it keeps to water (strict) or strongly prefers it (landCost finite, for inland places).
 */
export function seaRoute(from: Pt, to: Pt, opts: { strict?: boolean; spacing?: number } = {}): Pt[] {
  const key = `${from}|${to}|${opts.strict}|${opts.spacing}`;
  const hit = cache.get(key);
  if (hit) return hit;
  const s = nearestSea(from);
  const e = nearestSea(to);
  const cells = astar(s, e, opts.strict ? Infinity : 12);
  if (cells.length < 2) {
    const none: Pt[] = opts.strict ? [] : [from, to];
    cache.set(key, none);
    return none;
  }
  const mid = stringPull(cells.map((k) => toXZ(k % GW, Math.floor(k / GW))));
  const raw = opts.strict ? mid : [from, ...mid, to];
  const out = resample(raw, opts.spacing ?? 0.12);
  cache.set(key, out);
  return out;
}

/**
 * Many voyages at once, keeping to the open ocean between each place's harbour, and steering
 * each new route away from water earlier routes already use, so lanes don't stack up.
 * Each route runs place → harbour → open water → harbour → place.
 */
export function seaRoutes(pairs: [Pt, Pt][], spacing = 0.12): Pt[][] {
  const avoid = new Float32Array(GW * GH);
  const R = 3; // cells of breathing room around a used route
  // Longest first: the long voyages take the open ocean, the short hops work around them.
  const order = pairs.map((_, i) => i).sort((a, b) => Math.hypot(pairs[b][1][0] - pairs[b][0][0], pairs[b][1][1] - pairs[b][0][1]) - Math.hypot(pairs[a][1][0] - pairs[a][0][0], pairs[a][1][1] - pairs[a][0][1]));
  const out: Pt[][] = [];
  for (const idx of order) {
    const [from, to] = pairs[idx];
    // Neighbours on one landmass (Lisbon–Seville): a short overland link, not a sea detour
    // that would retrace the harbour legs of every other lane from there.
    if (Math.hypot(to[0] - from[0], to[1] - from[1]) < 0.9) {
      out[idx] = resample([from, to], spacing);
      continue;
    }
    const s = nearestSea(from);
    const e = nearestSea(to);
    const cells = astar(s, e, Infinity, avoid);
    if (cells.length < 2) {
      out[idx] = [from, to];
      continue;
    }
    for (const k of cells) {
      const ci = k % GW;
      const cj = Math.floor(k / GW);
      for (let dj = -R; dj <= R; dj++) {
        for (let di = -R; di <= R; di++) {
          const i = ci + di;
          const j = cj + dj;
          if (i < 0 || j < 0 || i >= GW || j >= GH) continue;
          const d = Math.hypot(di, dj);
          if (d <= R) avoid[j * GW + i] = Math.max(avoid[j * GW + i], 0) + 0.9 * (1 - d / (R + 1));
        }
      }
    }
    const mid = shortPull(cells.map((k) => toXZ(k % GW, Math.floor(k / GW))));
    out[idx] = resample([from, ...mid, to], spacing);
  }
  return out;
}

/** String-pull over short spans only, so a lane keeps the room A* found for it. */
function shortPull(pts: Pt[]): Pt[] {
  if (pts.length < 3) return pts;
  const ok = (a: Pt, b: Pt) => {
    const steps = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / (CELL * 0.5));
    for (let s = 1; s < steps; s++) {
      const t = s / steps;
      const p: Pt = [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
      if (!isSea(p)) return false;
    }
    return true;
  };
  const out: Pt[] = [pts[0]];
  let i = 0;
  while (i < pts.length - 1) {
    // Short pulls only: long straight shortcuts would cut back across other lanes.
    let j = Math.min(pts.length - 1, i + 14);
    while (j > i + 1 && !ok(pts[i], pts[j])) j--;
    out.push(pts[j]);
    i = j;
  }
  return out;
}
