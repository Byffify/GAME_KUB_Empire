// Turns Natural Earth land (public domain) into table-space polygons for the 3D map.
// Run: node scripts/build-land.mjs  →  src/world/landData.json
// Table space: x right, z down (north = -z), centred on the sea plane.
import { readFileSync, writeFileSync } from 'node:fs';

const SRC = 'public/data/ne_50m_land.geojson';
const OUT = 'src/world/landData.json';

// Frame matching ref/: Americas left, Europe/Africa centre, Asia/Australia right, Greenland on top.
const LON_MIN = -128;
const LON_MAX = 162;
const LAT_MIN = -47;
const LAT_MAX = 80;
const SEA_W = 16.6; // must match Continents.tsx
const SEA_H = 9.6;
const TOLERANCE = 0.012; // Douglas-Peucker, table units
const MIN_AREA = 0.0025; // drop specks smaller than this (table units²)

const rad = (d) => (d * Math.PI) / 180;
const miller = (lat) => 1.25 * Math.log(Math.tan(Math.PI / 4 + 0.4 * rad(lat)));

const yMin = miller(LAT_MIN);
const yMax = miller(LAT_MAX);
const sx = SEA_W / rad(LON_MAX - LON_MIN);
const sy = SEA_H / (yMax - yMin);
const scale = Math.min(sx, sy);
const offX = (SEA_W - scale * rad(LON_MAX - LON_MIN)) / 2;
const offZ = (SEA_H - scale * (yMax - yMin)) / 2;

const project = ([lon, lat]) => [
  -SEA_W / 2 + offX + scale * rad(lon - LON_MIN),
  -SEA_H / 2 + offZ + scale * (yMax - miller(Math.max(Math.min(lat, 85), -85))),
];

// Sutherland–Hodgman against the sea rectangle.
function clip(ring) {
  const hx = SEA_W / 2;
  const hz = SEA_H / 2;
  const edges = [
    [(p) => p[0] >= -hx, (a, b) => lerpAt(a, b, 0, -hx)],
    [(p) => p[0] <= hx, (a, b) => lerpAt(a, b, 0, hx)],
    [(p) => p[1] >= -hz, (a, b) => lerpAt(a, b, 1, -hz)],
    [(p) => p[1] <= hz, (a, b) => lerpAt(a, b, 1, hz)],
  ];
  let out = ring;
  for (const [inside, cut] of edges) {
    const input = out;
    out = [];
    for (let i = 0; i < input.length; i++) {
      const cur = input[i];
      const prev = input[(i + input.length - 1) % input.length];
      if (inside(cur)) {
        if (!inside(prev)) out.push(cut(prev, cur));
        out.push(cur);
      } else if (inside(prev)) out.push(cut(prev, cur));
    }
    if (!out.length) return out;
  }
  return out;
}
function lerpAt(a, b, axis, v) {
  const t = (v - a[axis]) / (b[axis] - a[axis]);
  return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
}

function simplify(pts, tol) {
  if (pts.length < 4) return pts;
  const keep = new Uint8Array(pts.length);
  keep[0] = keep[pts.length - 1] = 1;
  const stack = [[0, pts.length - 1]];
  while (stack.length) {
    const [a, b] = stack.pop();
    let max = 0;
    let idx = -1;
    const [ax, az] = pts[a];
    const [bx, bz] = pts[b];
    const len = Math.hypot(bx - ax, bz - az) || 1e-9;
    for (let i = a + 1; i < b; i++) {
      const d = Math.abs((bx - ax) * (az - pts[i][1]) - (ax - pts[i][0]) * (bz - az)) / len;
      if (d > max) {
        max = d;
        idx = i;
      }
    }
    if (max > tol) {
      keep[idx] = 1;
      stack.push([a, idx], [idx, b]);
    }
  }
  return pts.filter((_, i) => keep[i]);
}

const area = (r) => Math.abs(r.reduce((s, p, i) => {
  const q = r[(i + 1) % r.length];
  return s + p[0] * q[1] - q[0] * p[1];
}, 0)) / 2;

const round = (r) => r.map(([x, z]) => [+x.toFixed(3), +z.toFixed(3)]);

function prepare(ring) {
  let r = ring.map(project);
  if (r.length > 1 && r[0][0] === r.at(-1)[0] && r[0][1] === r.at(-1)[1]) r.pop();
  r = clip(r);
  if (r.length < 3) return null;
  // A closed ring's endpoints coincide, so split it at the point farthest from the start.
  let far = 0;
  r.forEach((p, i) => {
    if (Math.hypot(p[0] - r[0][0], p[1] - r[0][1]) > Math.hypot(r[far][0] - r[0][0], r[far][1] - r[0][1])) far = i;
  });
  r = [...simplify(r.slice(0, far + 1), TOLERANCE).slice(0, -1), ...simplify([...r.slice(far), r[0]], TOLERANCE).slice(0, -1)];
  return r.length >= 3 ? r : null;
}

const geo = JSON.parse(readFileSync(SRC, 'utf8'));
const polygons = [];
for (const f of geo.features) {
  const g = f.geometry;
  const polys = g.type === 'Polygon' ? [g.coordinates] : g.type === 'MultiPolygon' ? g.coordinates : [];
  for (const [outer, ...holes] of polys) {
    const o = prepare(outer);
    if (!o || area(o) < MIN_AREA) continue;
    const hs = holes.map(prepare).filter((h) => h && area(h) >= MIN_AREA);
    polygons.push({ outer: round(o), holes: hs.map(round) });
  }
}

/** Table position of a lon/lat, exported so places can later be placed geographically. */
const projection = { LON_MIN, LON_MAX, LAT_MIN, LAT_MAX, SEA_W, SEA_H, scale, offX, offZ, yMax };
writeFileSync(OUT, JSON.stringify({ projection, polygons }));
const verts = polygons.reduce((s, p) => s + p.outer.length + p.holes.reduce((a, h) => a + h.length, 0), 0);
console.log(`${polygons.length} polygons, ${verts} vertices → ${OUT}`);
