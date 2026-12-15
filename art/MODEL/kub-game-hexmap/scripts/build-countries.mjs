// Natural Earth countries (public domain) → simplified table-space outlines for the map.
// Run: node scripts/build-countries.mjs  →  src/world/countryData.json
// Uses the same projection as scripts/build-land.mjs (read back from landData.json).
import { readFileSync, writeFileSync } from 'node:fs';

const SRC = 'public/data/ne_50m_admin_0_countries.geojson';
const OUT = 'src/world/countryData.json';
const P = JSON.parse(readFileSync('src/world/landData.json', 'utf8')).projection;
const TOLERANCE = 0.01;
const MIN_AREA = 0.0015;

const rad = (d) => (d * Math.PI) / 180;
const miller = (lat) => 1.25 * Math.log(Math.tan(Math.PI / 4 + 0.4 * rad(lat)));
const project = ([lon, lat]) => [
  -P.SEA_W / 2 + P.offX + P.scale * rad(lon - P.LON_MIN),
  -P.SEA_H / 2 + P.offZ + P.scale * (P.yMax - miller(Math.max(Math.min(lat, 85), -85))),
];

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
      if (d > max) { max = d; idx = i; }
    }
    if (max > tol) { keep[idx] = 1; stack.push([a, idx], [idx, b]); }
  }
  return pts.filter((_, i) => keep[i]);
}
const area = (r) => Math.abs(r.reduce((s, p, i) => { const q = r[(i + 1) % r.length]; return s + p[0] * q[1] - q[0] * p[1]; }, 0)) / 2;

const geo = JSON.parse(readFileSync(SRC, 'utf8'));
const codes = [];
const rings = []; // [codeIndex, [[x,z],...]]
for (const f of geo.features) {
  const code = f.properties.ADM0_A3;
  const g = f.geometry;
  const polys = g.type === 'Polygon' ? [g.coordinates] : g.type === 'MultiPolygon' ? g.coordinates : [];
  let ci = -1;
  for (const [outer] of polys) {
    let r = outer.map(project);
    if (r.length > 1 && r[0][0] === r.at(-1)[0] && r[0][1] === r.at(-1)[1]) r.pop();
    let far = 0;
    r.forEach((p, i) => { if (Math.hypot(p[0] - r[0][0], p[1] - r[0][1]) > Math.hypot(r[far][0] - r[0][0], r[far][1] - r[0][1])) far = i; });
    r = [...simplify(r.slice(0, far + 1), TOLERANCE).slice(0, -1), ...simplify([...r.slice(far), r[0]], TOLERANCE).slice(0, -1)];
    if (r.length < 3 || area(r) < MIN_AREA) continue;
    if (ci < 0) { ci = codes.length; codes.push(code); }
    rings.push([ci, r.map(([x, z]) => [+x.toFixed(3), +z.toFixed(3)])]);
  }
}
writeFileSync(OUT, JSON.stringify({ codes, rings }));
console.log(`${codes.length} countries, ${rings.length} rings, ${rings.reduce((s, r) => s + r[1].length, 0)} vertices → ${OUT}`);
