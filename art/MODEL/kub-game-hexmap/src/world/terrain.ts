// Relief and biome colours for the land, painted on canvases from real geography.
// Everything here is in table space (x right, z down = south) via the same projection
// scripts/build-land.mjs used for the coastlines.
import countryData from './countryData.json';
import landData from './landData.json';

type Pt = [number, number];
type LonLat = [number, number];

const P = landData.projection;
export const SEA_W = P.SEA_W;
export const SEA_H = P.SEA_H;
// JSON tuples widen to number[][]; the build script always writes [x, z] pairs.
export const LAND_POLYGONS = (landData as unknown as { polygons: { outer: Pt[]; holes: Pt[][] }[] }).polygons;

const rad = (d: number) => (d * Math.PI) / 180;
const miller = (lat: number) => 1.25 * Math.log(Math.tan(Math.PI / 4 + 0.4 * rad(lat)));

/** Table position of a longitude/latitude. */
export function toTable([lon, lat]: LonLat): Pt {
  return [-SEA_W / 2 + P.offX + P.scale * rad(lon - P.LON_MIN), -SEA_H / 2 + P.offZ + P.scale * (P.yMax - miller(lat))];
}

// [path, peak height 0..1, half-width in degrees]
const RANGES: [LonLat[], number, number][] = [
  [[[-78, 9], [-77, 0], [-76, -9], [-71, -17], [-68.5, -24], [-70, -33], [-71.5, -41], [-73, -47]], 0.85, 2.2], // Andes
  [[[-132, 58], [-124, 52], [-117, 47], [-112, 42], [-107, 37], [-106, 31], [-104, 24], [-100, 19]], 0.6, 3.2], // Rockies
  [[[70, 36], [75, 35], [80, 31], [85, 28.5], [90, 28], [95, 29]], 1.0, 2.0], // Himalaya
  [[[78, 34], [85, 33], [92, 33], [98, 33]], 0.55, 4.5], // Tibetan plateau
  [[[6, 45], [9, 46.3], [12, 47], [15, 47]], 0.55, 1.2], // Alps
  [[[59, 50], [60, 57], [61, 63], [64, 68]], 0.3, 1.5], // Urals
  [[[-8, 31], [-2, 33], [4, 35.5], [9, 36.5]], 0.35, 1.5], // Atlas
  [[[44, 36], [48, 33], [53, 30], [57, 27.5]], 0.35, 1.8], // Zagros
  [[[40, 43], [45, 42], [49, 40.5]], 0.4, 1.0], // Caucasus
  [[[37, 13], [39, 9], [38, 4], [36.5, -2], [35, -8]], 0.4, 2.2], // Ethiopian and East African highlands
  [[[-85, 34], [-80, 37], [-76, 41], [-71, 44]], 0.25, 1.8], // Appalachians
  [[[6, 59], [10, 62], [14, 65], [18, 68.5]], 0.3, 1.5], // Scandinavian
  [[[147, -38], [150, -33], [151, -27], [146, -18]], 0.22, 1.6], // Great Dividing Range
  [[[96, 25], [99, 18], [101, 12]], 0.3, 1.5], // Indochina hills
];

// [centre, lon radius, lat radius] in degrees
const DESERTS: [LonLat, number, number][] = [
  [[8, 23], 22, 8],
  [[46, 23], 9, 7.5],
  [[71, 27], 4, 3],
  [[20, -23], 6, 5],
  [[133, -25], 15, 7],
  [[104, 43], 13, 4.5],
  [[83, 39], 7, 3],
  [[57, 32], 7, 4],
  [[-112, 34], 6, 5],
  [[-69, -24], 2, 6],
];
const FORESTS: [LonLat, number, number][] = [
  [[-62, -5], 14, 8],
  [[22, 0], 11, 6],
  [[104, 12], 8, 8],
  [[114, -1], 11, 5],
  [[-90, 15], 6, 5],
  [[80, 15], 6, 6],
];
const TAIGA: [LonLat, number, number][] = [
  [[100, 60], 45, 7],
  [[-95, 55], 30, 6],
  [[30, 60], 15, 5],
];
const ICE: [LonLat, number, number][] = [[[-41, 73], 14, 10]];

const TEX_W = 1600;
const TEX_H = Math.round((TEX_W * SEA_H) / SEA_W);
const px = (x: number) => ((x + SEA_W / 2) / SEA_W) * TEX_W;
const pz = (z: number) => ((z + SEA_H / 2) / SEA_H) * TEX_H;

function canvas() {
  const ctx = document.createElement('canvas').getContext('2d', { willReadFrequently: true })!;
  ctx.canvas.width = TEX_W;
  ctx.canvas.height = TEX_H;
  return ctx;
}

function landPath(ctx: CanvasRenderingContext2D) {
  ctx.beginPath();
  for (const p of LAND_POLYGONS) {
    for (const ring of [p.outer, ...p.holes]) {
      ring.forEach(([x, z], i) => (i ? ctx.lineTo(px(x), pz(z)) : ctx.moveTo(px(x), pz(z))));
      ctx.closePath();
    }
  }
}

function blob(ctx: CanvasRenderingContext2D, [c, rLon, rLat]: [LonLat, number, number], color: string) {
  const [cx, cz] = toTable(c);
  const [ex] = toTable([c[0] + rLon, c[1]]);
  const [, ez] = toTable([c[0], c[1] - rLat]);
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.ellipse(px(cx), pz(cz), Math.abs(px(ex) - px(cx)), Math.abs(pz(ez) - pz(cz)), 0, 0, Math.PI * 2);
  ctx.fill();
}

// Cheap smooth value noise for rolling hills and colour variation.
function noise(x: number, z: number) {
  return (
    Math.sin(x * 1.7 + Math.sin(z * 1.3)) * 0.5 +
    Math.sin(z * 2.3 + x * 0.7) * 0.3 +
    Math.sin((x + z) * 4.1) * 0.2
  ) * 0.5 + 0.5;
}

export interface Terrain {
  color: HTMLCanvasElement;
  /** 0..1 relief at a table position, already faded to 0 at the coast. */
  heightAt: (x: number, z: number) => number;
  /** 0 at the coast, 1 well inland. */
  inlandAt: (x: number, z: number) => number;
  /** 0..1 mountain relief only (no hills). */
  reliefAt: (x: number, z: number) => number;
}

export type NatureKind = 'pine' | 'broadleaf' | 'oak' | 'palm' | 'palmTall' | 'cactus' | 'bush' | 'rock' | 'rockTall';
export interface NatureItem { kind: NatureKind; x: number; z: number; rot: number; scale: number }

// Seeded random so the scatter is the same every load.
function rng(seed: number) {
  return () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296);
}

// [biome ellipse, kinds, count]
const SCATTER: [[LonLat, number, number], NatureKind[], number][] = [
  [[[-62, -5], 14, 8], ['broadleaf', 'oak', 'palmTall'], 70],
  [[[22, 0], 11, 6], ['broadleaf', 'oak', 'palmTall'], 50],
  [[[104, 12], 8, 8], ['palmTall', 'broadleaf', 'palm'], 30],
  [[[114, -1], 11, 5], ['palmTall', 'palm', 'broadleaf'], 28],
  [[[-90, 15], 6, 5], ['palm', 'broadleaf'], 14],
  [[[80, 15], 6, 6], ['palm', 'broadleaf'], 18],
  [[[100, 60], 45, 7], ['pine'], 80],
  [[[-95, 55], 30, 6], ['pine'], 60],
  [[[30, 60], 15, 5], ['pine', 'oak'], 26],
  [[[5, 49], 12, 5], ['oak', 'broadleaf'], 22],
  [[[-85, 38], 10, 6], ['oak', 'broadleaf', 'pine'], 26],
  [[[8, 23], 22, 8], ['cactus', 'rock', 'bush'], 22],
  [[[46, 23], 9, 7.5], ['cactus', 'rock'], 10],
  [[[133, -25], 15, 7], ['bush', 'rock', 'cactus'], 20],
  [[[-112, 34], 6, 5], ['cactus', 'rock'], 8],
  [[[-50, -15], 10, 8], ['bush', 'oak'], 18],
  [[[25, -15], 10, 7], ['bush', 'oak'], 18],
];

export function buildNature(t: Terrain): NatureItem[] {
  const rand = rng(7);
  const items: NatureItem[] = [];
  for (const [[c, rLon, rLat], kinds, count] of SCATTER) {
    let placed = 0;
    for (let tries = 0; placed < count && tries < count * 12; tries++) {
      const a = rand() * Math.PI * 2;
      const r = Math.sqrt(rand());
      const [x, z] = toTable([c[0] + Math.cos(a) * rLon * r, c[1] + Math.sin(a) * rLat * r]);
      // Keep clear of coastlines and off the high peaks.
      if (t.inlandAt(x, z) < 0.98 || t.reliefAt(x, z) > 0.35) continue;
      if (items.some((o) => Math.hypot(o.x - x, o.z - z) < 0.09)) continue;
      items.push({ kind: kinds[Math.floor(rand() * kinds.length)], x, z, rot: rand() * Math.PI * 2, scale: 0.8 + rand() * 0.45 });
      placed++;
    }
  }
  // Rocks along the mountain flanks.
  for (const [path] of RANGES) {
    for (const ll of path) {
      for (let k = 0; k < 2; k++) {
        const [x, z] = toTable([ll[0] + (rand() - 0.5) * 6, ll[1] + (rand() - 0.5) * 6]);
        const r = t.reliefAt(x, z);
        if (t.inlandAt(x, z) < 0.98 || r < 0.12 || r > 0.6) continue;
        items.push({ kind: rand() < 0.5 ? 'rock' : 'rockTall', x, z, rot: rand() * Math.PI * 2, scale: 0.8 + rand() * 0.6 });
      }
    }
  }
  return items;
}

let cached: Terrain | null = null;
/** Terrain is built once and shared by the relief, nature and city placement. */
export function getTerrain(): Terrain {
  return (cached ??= buildTerrain());
}

export function buildTerrain(): Terrain {
  // Coast fade: blurred land mask, so relief rises inland and is flat at the shore.
  const mask = canvas();
  mask.fillStyle = '#000';
  mask.fillRect(0, 0, TEX_W, TEX_H);
  mask.filter = 'blur(7px)';
  mask.fillStyle = '#fff';
  landPath(mask);
  mask.fill('evenodd');
  const maskData = mask.getImageData(0, 0, TEX_W, TEX_H).data;

  // Mountain heights from distance to each range's spine, with a jagged crest.
  const ranges = RANGES.map(([path, h, w]) => {
    const pts = path.map(toTable);
    const [wx] = toTable([path[0][0] + w, path[0][1]]);
    return { pts, h, width: Math.abs(wx - pts[0][0]) };
  });
  const mountainsAt = (x: number, z: number) => {
    let total = 0;
    for (const { pts, h, width } of ranges) {
      let best = Infinity;
      for (let i = 0; i < pts.length - 1; i++) {
        const [ax, az] = pts[i];
        const [bx, bz] = pts[i + 1];
        const dx = bx - ax;
        const dz = bz - az;
        const t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz)));
        best = Math.min(best, Math.hypot(x - ax - dx * t, z - az - dz * t));
      }
      if (best > width * 3) continue;
      const crest = 0.7 + 0.3 * noise(x * 9, z * 9);
      total += h * Math.exp(-(best * best) / (2 * width * width)) * crest;
    }
    return Math.min(1, total);
  };
  // Bake to a coarse grid once; vertices and the colour pass read it bilinearly.
  const GW = 480;
  const GH = Math.round((GW * SEA_H) / SEA_W);
  const grid = new Float32Array(GW * GH);
  for (let j = 0; j < GH; j++) {
    for (let i = 0; i < GW; i++) {
      grid[j * GW + i] = mountainsAt((i / (GW - 1) - 0.5) * SEA_W, (j / (GH - 1) - 0.5) * SEA_H);
    }
  }
  const reliefAt = (x: number, z: number) => {
    const fi = Math.min(GW - 1.001, Math.max(0, (x / SEA_W + 0.5) * (GW - 1)));
    const fj = Math.min(GH - 1.001, Math.max(0, (z / SEA_H + 0.5) * (GH - 1)));
    const i = Math.floor(fi);
    const j = Math.floor(fj);
    const u = fi - i;
    const v = fj - j;
    const g = (a: number, b: number) => grid[b * GW + a];
    return (g(i, j) * (1 - u) + g(i + 1, j) * u) * (1 - v) + (g(i, j + 1) * (1 - u) + g(i + 1, j + 1) * u) * v;
  };

  const sample = (data: Uint8ClampedArray, x: number, z: number) => {
    const i = Math.min(TEX_W - 1, Math.max(0, Math.round(px(x))));
    const j = Math.min(TEX_H - 1, Math.max(0, Math.round(pz(z))));
    return data[(j * TEX_W + i) * 4] / 255;
  };
  const inlandAt = (x: number, z: number) => Math.min(1, Math.max(0, (sample(maskData, x, z) - 0.5) * 2.2));
  const heightAt = (x: number, z: number) => {
    const m = inlandAt(x, z);
    if (m <= 0) return 0;
    const mountains = reliefAt(x, z);
    const hills = noise(x * 1.3, z * 1.3) * 0.08;
    return m * (mountains + hills);
  };

  // Biome colours, clipped to land, with a sand beach along every coast.
  const color = canvas();
  color.save();
  landPath(color);
  color.clip('evenodd');
  color.fillStyle = '#7ea94f';
  color.fillRect(0, 0, TEX_W, TEX_H);
  // Cooler, yellower land toward the poles.
  const [, z60] = toTable([0, 58]);
  const [, z68] = toTable([0, 68]);
  const tundra = color.createLinearGradient(0, pz(z68), 0, pz(z60));
  tundra.addColorStop(0, 'rgba(184,186,120,0.95)');
  tundra.addColorStop(1, 'rgba(184,186,120,0)');
  color.fillStyle = tundra;
  color.fillRect(0, 0, TEX_W, pz(z60));
  color.filter = 'blur(11px)';
  TAIGA.forEach((b) => blob(color, b, 'rgba(58,105,58,0.75)'));
  FORESTS.forEach((b) => blob(color, b, 'rgba(42,110,48,0.85)'));
  DESERTS.forEach((b) => blob(color, b, 'rgba(222,196,130,0.95)'));
  color.filter = 'blur(10px)';
  ICE.forEach((b) => blob(color, b, 'rgba(246,248,250,1)'));
  color.filter = 'none';
  // Beach: a sand stroke on the inside of the coastline.
  landPath(color);
  color.lineWidth = 5;
  color.strokeStyle = '#e8d49c';
  color.stroke();
  // Every country border, inked thin, like a political map.
  const countries = countryData as unknown as { rings: [number, Pt[]][] };
  color.beginPath();
  for (const [, ring] of countries.rings) {
    ring.forEach(([x, z], i) => (i ? color.lineTo(px(x), pz(z)) : color.moveTo(px(x), pz(z))));
    color.closePath();
  }
  color.lineWidth = 1.6;
  color.strokeStyle = 'rgba(60,40,22,0.75)';
  color.setLineDash([5, 3]);
  color.stroke();
  color.setLineDash([]);
  color.restore();

  // Rock and snow follow the relief; speckle adds a painted texture.
  const img = color.getImageData(0, 0, TEX_W, TEX_H);
  const d = img.data;
  for (let j = 0; j < TEX_H; j++) {
    for (let i = 0; i < TEX_W; i++) {
      const k = (j * TEX_W + i) * 4;
      if (!d[k + 3]) continue;
      const r = reliefAt((i / TEX_W - 0.5) * SEA_W, (j / TEX_H - 0.5) * SEA_H) * (0.85 + 0.3 * Math.random());
      const rock = Math.min(1, Math.max(0, (r - 0.18) * 2.4));
      const snow = Math.min(1, Math.max(0, (r - 0.55) * 4));
      const n = (Math.random() - 0.5) * 14;
      d[k] = d[k] * (1 - rock) + 132 * rock;
      d[k + 1] = d[k + 1] * (1 - rock) + 112 * rock;
      d[k + 2] = d[k + 2] * (1 - rock) + 92 * rock;
      d[k] = d[k] * (1 - snow) + 245 * snow + n;
      d[k + 1] = d[k + 1] * (1 - snow) + 245 * snow + n;
      d[k + 2] = d[k + 2] * (1 - snow) + 248 * snow + n;
    }
  }
  color.putImageData(img, 0, 0);

  return { color: color.canvas, heightAt, inlandAt, reliefAt };
}
