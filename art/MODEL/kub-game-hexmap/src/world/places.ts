// Where each place sits on the real-coastline map. src/game/constants.ts keeps its own
// pos3D (owned by the game layer); the 3D world places nodes from these lon/lat instead.
import type { MapNode, ResourceType } from '../game/gameTypes';
import type { ModelKey } from './assets';
import { HEX_BOARD } from './flags';
import { hexCityPoint } from './hexMap';
import { toTable } from './terrain';

// [longitude, latitude]. Nudged a little inland, and apart where cities crowd (Iberia, India).
const GEO: Record<string, [number, number]> = {
  london: [-3.8, 56.2],
  amsterdam: [6.4, 52.8],
  lisbon: [-8.3, 40.9],
  seville: [0.2, 40.8],
  newfoundland: [-73, 51],
  virginia: [-92, 38],
  mexico: [-103, 24],
  caribbean: [-78.5, 21.8],
  peru: [-76, -8],
  potosi: [-63.5, -18],
  brazil: [-47, -12],
  goldcoast: [-1.5, 7.5],
  cape: [24, -30],
  malabar: [77.5, 26],
  ceylon: [80.8, 7.4],
  canton: [106, 31],
  java: [110.5, -7.4],
  spiceislands: [128.5, -3.2],
};

/** Table [x, z] of a node: from its real location when known, else its game pos3D. */
export function posOf(node: Pick<MapNode, 'id' | 'pos3D'>): [number, number] {
  // Hex board: the centre of the city's city_pad (approved 2026-12-14, ref/hexmap_pos3d_proposal.md).
  const h = HEX_BOARD ? hexCityPoint(node.id) : null;
  if (h) return h;
  const g = GEO[node.id];
  return g ? toTable(g) : [node.pos3D[0], node.pos3D[1]];
}

/** Label nudge (marker-local x, z) for cities whose labels would collide with a neighbour's. */
export const LABEL_NUDGE: Record<string, [number, number]> = {
  london: [-0.75, -0.25],
  amsterdam: [0.85, -0.25],
  lisbon: [-0.85, 0.1],
  seville: [0.8, 0.1],
};

/** Each place's signature goods, shown beside it: [main, accent]. */
export const PLACE_GOODS: Record<string, ModelKey[]> = {
  london: ['tea', 'crate'],
  amsterdam: ['cheese', 'crate'],
  lisbon: ['wine', 'barrel'],
  seville: ['orange', 'barrel'],
  newfoundland: ['fish', 'wood'],
  virginia: ['wood', 'corn'],
  mexico: ['pirateChest', 'ore'],
  caribbean: ['pineapple', 'barrel'],
  peru: ['treasure', 'coins'],
  potosi: ['ore', 'pirateChest'],
  brazil: ['wood', 'banana'],
  goldcoast: ['treasure', 'coins'],
  cape: ['grapes', 'barrel'],
  malabar: ['pepperMill', 'spiceBag'],
  ceylon: ['tea', 'mortar'],
  canton: ['tea', 'spiceBag'],
  java: ['coconut', 'pineapple'],
  spiceislands: ['spiceBag', 'mortar'],
};

/** Trade harbors in the water off a coast: 3:1 any goods, or 2:1 for one resource. */
export const HARBORS: { at: [number, number]; ratio: '3:1' | '2:1'; resource?: ResourceType; near: string }[] = [
  { at: [-20, 14], ratio: '3:1', near: 'goldcoast' },
  { at: [3, 2.5], ratio: '2:1', resource: 'Gold', near: 'goldcoast' },
  { at: [-33, -9], ratio: '2:1', resource: 'Timber', near: 'brazil' },
  { at: [-73, 16], ratio: '2:1', resource: 'Sugar', near: 'caribbean' },
  { at: [-108, 16], ratio: '2:1', resource: 'Silver', near: 'mexico' },
  { at: [18, -37], ratio: '3:1', near: 'cape' },
  { at: [71, 9], ratio: '2:1', resource: 'Spice', near: 'malabar' },
  { at: [107, -11], ratio: '3:1', near: 'java' },
  { at: [-12, 45], ratio: '3:1', near: 'lisbon' },
];
