// The hex board: one entry per tile, pointy-top axial (q, r), 1 m centre-to-corner.
// Tiles are scenery for the 18 cities; play happens on the city points and lanes
// (src/game/constants.ts). The layout is drawn below as an offset grid (odd rows sit half
// a hex to the right) so it can be read and edited by eye; everything else is derived.
import { INITIAL_NODES } from '../game/constants';
import type { ResourceType } from '../game/gameTypes';

export type Terrain = 'gold' | 'silver' | 'spice' | 'sugar' | 'timber' | 'desert';

export type CityId =
  | 'london' | 'amsterdam' | 'lisbon' | 'seville' | 'newfoundland' | 'virginia' | 'caribbean'
  | 'mexico' | 'peru' | 'potosi' | 'brazil' | 'goldcoast' | 'cape' | 'malabar' | 'ceylon'
  | 'canton' | 'java' | 'spiceislands';

/** Board-only facts per city; resource, dice and Discovery come from the game constants. */
const CITY_BOARD: Record<CityId, { letter: string; flag: string; tiles: number }> = {
  london: { letter: 'E', flag: 'GB', tiles: 3 },
  amsterdam: { letter: 'A', flag: 'NL', tiles: 2 },
  lisbon: { letter: 'P', flag: 'PT', tiles: 2 },
  seville: { letter: 'S', flag: 'ES', tiles: 4 },
  newfoundland: { letter: 'N', flag: 'CA', tiles: 4 },
  virginia: { letter: 'V', flag: 'US', tiles: 6 },
  caribbean: { letter: 'C', flag: 'CU', tiles: 3 },
  mexico: { letter: 'X', flag: 'MX', tiles: 6 },
  peru: { letter: 'U', flag: 'PE', tiles: 4 },
  potosi: { letter: 'B', flag: 'BO', tiles: 3 },
  brazil: { letter: 'R', flag: 'BR', tiles: 9 },
  goldcoast: { letter: 'G', flag: 'GH', tiles: 3 },
  cape: { letter: 'K', flag: 'ZA', tiles: 4 },
  malabar: { letter: 'M', flag: 'IN', tiles: 7 },
  ceylon: { letter: 'L', flag: 'LK', tiles: 1 },
  canton: { letter: 'W', flag: 'CN', tiles: 6 },
  java: { letter: 'J', flag: 'ID', tiles: 3 },
  spiceislands: { letter: 'I', flag: 'ID', tiles: 2 },
};

// Neutral land (no city, no flag): d = desert, s = mountain (silver), t = forest (timber).
const NEUTRAL: Record<string, Terrain> = { d: 'desert', s: 'silver', t: 'timber' };

// Column = index in the string. Odd rows are drawn half a hex to the right.
//            0         1         2
//            012345678901234567890123456789
const GRID = [
  '...stNN.....EE..s.............', // 0  Canada · Newfoundland · London · Scandinavia
  '...tsNN.....E..ttds...........', // 1  Canada · Newfoundland · London · Europe · North Asia
  '...VVV........AA...ds.........', // 2  Virginia · Amsterdam · North Asia
  '...VVV........td....d.........', // 3  Virginia · France · North Asia
  '..XXX.......PPSS..d..ssWWW....', // 4  Mexico · Lisbon · Seville · Turkey · Himalaya · Canton
  '...XX.C.C.....SS..ddMMM.WW....', // 5  Mexico · Caribbean · Seville · Levant · Persia · Malabar · Canton
  '....X....C........d.MMM.W.....', // 6  Mexico · Caribbean · Egypt · Malabar · Canton
  '.....Utt.......ddd...M........', // 7  Peru · Sahara · Malabar
  '.....UURRR....Gdtt.........I..', // 8  Peru · Brazil · Gold Coast · Africa · Spice Islands
  '.....UBRRR....GGtt...L.JJJ.I..', // 9  Peru · Potosí · Brazil · Gold Coast · Ceylon · Java · Spice Islands
  '.....sBBRR.......dd...........', // 10 Potosí · Brazil · Kalahari
  '......sR.........t.......dd...', // 11 Brazil · Africa · Australia
  '......d.........KK.......ds...', // 12 Patagonia · Cape · Australia
  '................KK............', // 13 Cape
];

// The city point: the coastal tile nearest the city's lanes ([col, row] in GRID).
// Potosí is the one inland city, so its point sits inland.
const CITY_SPOT: Record<CityId, [number, number]> = {
  london: [12, 1], amsterdam: [14, 2], lisbon: [12, 4], seville: [14, 5],
  newfoundland: [6, 1], virginia: [5, 3], caribbean: [6, 5], mexico: [4, 6],
  peru: [5, 7], potosi: [6, 9], brazil: [9, 8], goldcoast: [14, 8], cape: [17, 13],
  malabar: [21, 7], ceylon: [21, 9], canton: [24, 6], java: [23, 9], spiceislands: [27, 8],
};

// Home ports and the Cape produce nothing: their tiles cycle through this mix.
const MIXED: Terrain[] = ['timber', 'silver', 'desert'];

export interface City {
  id: CityId;
  name: string;
  flag: string;
  resource: ResourceType | null;
  dice: number | null;
  discovery: boolean;
  tiles: number;
}

export interface HexTile {
  q: number;
  r: number;
  cityId: CityId | null;
  terrain: Terrain;
  /** The city's point (city_pad) sits on this tile. */
  isCitySpot: boolean;
  /** The number token sits on this tile (centre tile of a producing city). */
  hasToken: boolean;
  /** Gold star marker (on the token, or on an empty token for the Cape). */
  discovery: boolean;
}

export const CITIES: Record<CityId, City> = Object.fromEntries(
  (Object.keys(CITY_BOARD) as CityId[]).map((id) => {
    const node = INITIAL_NODES.find((n) => n.id === id);
    if (!node) throw new Error(`hexMap: city '${id}' is not in src/game/constants.ts`);
    const b = CITY_BOARD[id];
    return [id, { id, name: node.name, flag: b.flag, resource: node.resource, dice: node.diceNumber, discovery: node.isDiscovery, tiles: b.tiles }];
  }),
) as Record<CityId, City>;

const BY_LETTER = new Map(Object.entries(CITY_BOARD).map(([id, b]) => [b.letter, id as CityId]));

/** Odd-row offset (col, row) → axial (q, r), pointy-top. */
export const offsetToAxial = (col: number, row: number): [number, number] => [col - (row - (row & 1)) / 2, row];

/** Board position of a tile centre in metres (x east, z south), 1 m centre-to-corner. */
export const axialToWorld = (q: number, r: number): [number, number] => [Math.sqrt(3) * (q + r / 2), 1.5 * r];

const AXIAL_DIRS: [number, number][] = [[1, 0], [1, -1], [0, -1], [-1, 0], [-1, 1], [0, 1]];
export const neighbours = (q: number, r: number) => AXIAL_DIRS.map(([dq, dr]) => [q + dq, r + dr] as [number, number]);

function build(): HexTile[] {
  const tiles: HexTile[] = [];
  const mixedCount: Partial<Record<CityId, number>> = {};
  GRID.forEach((line, row) => {
    [...line].forEach((ch, col) => {
      if (ch === '.') return;
      const [q, r] = offsetToAxial(col, row);
      const cityId = BY_LETTER.get(ch) ?? null;
      let terrain: Terrain | undefined;
      if (cityId) {
        const res = CITIES[cityId].resource;
        if (res) terrain = res.toLowerCase() as Terrain;
        else terrain = MIXED[(mixedCount[cityId] = (mixedCount[cityId] ?? -1) + 1) % MIXED.length];
      } else terrain = NEUTRAL[ch];
      if (!terrain) throw new Error(`hexMap: unknown cell '${ch}' at ${col},${row}`);
      const [sc, sr] = cityId ? CITY_SPOT[cityId] : [-1, -1];
      tiles.push({ q, r, cityId, terrain, isCitySpot: sc === col && sr === row, hasToken: false, discovery: false });
    });
  });

  // Token tile: the one closest to the city's centroid (ties: most same-city neighbours).
  const key = (q: number, r: number) => `${q},${r}`;
  const byKey = new Map(tiles.map((t) => [key(t.q, t.r), t]));
  for (const c of Object.values(CITIES)) {
    const own = tiles.filter((t) => t.cityId === c.id);
    if (own.length !== c.tiles) throw new Error(`hexMap: ${c.id} has ${own.length} tiles, table says ${c.tiles}`);
    if (own.filter((t) => t.isCitySpot).length !== 1) throw new Error(`hexMap: ${c.id} city spot is not on its own tile`);
    if (c.dice === null && !c.discovery) continue;
    const pts = own.map((t) => axialToWorld(t.q, t.r));
    const cx = pts.reduce((s, p) => s + p[0], 0) / pts.length;
    const cz = pts.reduce((s, p) => s + p[1], 0) / pts.length;
    // The city_pad owns the clearing on its tile, so the token avoids it where it can.
    const score = (i: number) =>
      Math.hypot(pts[i][0] - cx, pts[i][1] - cz) +
      (own[i].isCitySpot && own.length > 1 ? 100 : 0) -
      0.01 * neighbours(own[i].q, own[i].r).filter(([q, r]) => byKey.get(key(q, r))?.cityId === c.id).length;
    let best = 0;
    own.forEach((_, i) => { if (score(i) < score(best)) best = i; });
    own[best].hasToken = true;
    own[best].discovery = c.discovery;
  }
  return tiles;
}

export const HEX_MAP: HexTile[] = build();

/** Board metres → table units. Fits the board to the old map's width. */
export const BOARD_SCALE = 0.36;
/** Top of city_pad in table units: where a city's marker stands. */
export const PAD_TOP = 0.43 * BOARD_SCALE;

/** Board centre in metres, so the board can sit on the table origin. */
export const BOARD_CENTRE = (() => {
  const xs = HEX_MAP.map((t) => axialToWorld(t.q, t.r)[0]);
  const zs = HEX_MAP.map((t) => axialToWorld(t.q, t.r)[1]);
  return [(Math.min(...xs) + Math.max(...xs)) / 2, (Math.min(...zs) + Math.max(...zs)) / 2] as const;
})();

/** Table [x, z] of a city's point: the centre of its city_pad (the approved hex pos3D). */
export function hexCityPoint(id: string): [number, number] | null {
  const t = HEX_MAP.find((h) => h.cityId === id && h.isCitySpot);
  if (!t) return null;
  const [x, z] = axialToWorld(t.q, t.r);
  return [(x - BOARD_CENTRE[0]) * BOARD_SCALE, (z - BOARD_CENTRE[1]) * BOARD_SCALE];
}
