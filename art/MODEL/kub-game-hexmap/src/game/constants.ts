import type { FactionId, MapNode, ResourceType, SeaLane } from './gameTypes';

// Matches the Gemini reference build: same 18 places, dice numbers and resources.
export const FACTION_COLORS: Record<FactionId, string> = {
  spain: '#d8343a',
  england: '#4a74d9',
  portugal: '#1fb58f',
  netherlands: '#f08a24',
};

export const FACTION_TAG: Record<FactionId, string> = {
  spain: 'ES',
  england: 'EN',
  portugal: 'PT',
  netherlands: 'NL',
};

type NodeSeed = [
  id: string,
  name: string,
  resource: ResourceType | null,
  dice: number | null,
  pos3D: [number, number],
  opts?: { discovery?: boolean; home?: FactionId },
];

const SEEDS: NodeSeed[] = [
  ['london', 'London', null, null, [-2.9, -3.4], { home: 'england' }],
  ['amsterdam', 'Amsterdam', null, null, [-1.7, -3.6], { home: 'netherlands' }],
  ['lisbon', 'Lisbon', null, null, [-3.1, -2.5], { home: 'portugal' }],
  ['seville', 'Seville', null, null, [-2.1, -2.4], { home: 'spain' }],
  ['newfoundland', 'Newfoundland', 'Timber', 6, [-5.0, -3.4]],
  ['virginia', 'Virginia', 'Timber', 10, [-6.4, -2.6]],
  ['mexico', 'Mexico', 'Silver', 8, [-7.2, -1.4]],
  ['caribbean', 'Caribbean', 'Sugar', 6, [-5.9, -1.2]],
  ['peru', 'Peru', 'Gold', 5, [-6.9, 0.1], { discovery: true }],
  ['potosi', 'Potosí', 'Silver', 9, [-6.2, 1.4]],
  ['brazil', 'Brazil', 'Timber', 4, [-4.8, 0.0]],
  ['goldcoast', 'Gold Coast', 'Gold', 6, [-2.0, -0.9]],
  ['cape', 'Cape of Good Hope', null, null, [-0.8, 2.2], { discovery: true }],
  ['malabar', 'Malabar', 'Spice', 11, [2.2, -1.2]],
  ['ceylon', 'Ceylon', 'Spice', 9, [3.3, -0.2]],
  ['canton', 'Canton', 'Spice', 10, [4.6, -2.1]],
  ['java', 'Java', 'Sugar', 8, [4.9, 0.6]],
  ['spiceislands', 'Spice Islands', 'Spice', 5, [6.4, 0.1], { discovery: true }],
];

export const INITIAL_NODES: MapNode[] = SEEDS.map(([id, name, resource, dice, pos3D, opts]) => ({
  id,
  name,
  resource,
  diceNumber: dice,
  isDiscovery: opts?.discovery ?? false,
  discoveredBy: null,
  owner: opts?.home ?? null,
  building: opts?.home ? 'home' : null,
  plagueRounds: 0,
  goldRushRounds: 0,
  pos3D,
}));

const LANE_PAIRS: [string, string][] = [
  ['london', 'amsterdam'],
  ['london', 'newfoundland'],
  ['amsterdam', 'goldcoast'],
  ['lisbon', 'seville'],
  ['lisbon', 'brazil'],
  ['lisbon', 'goldcoast'],
  ['seville', 'caribbean'],
  ['seville', 'virginia'],
  ['newfoundland', 'virginia'],
  ['virginia', 'caribbean'],
  ['caribbean', 'mexico'],
  ['mexico', 'peru'],
  ['caribbean', 'brazil'],
  ['peru', 'potosi'],
  ['potosi', 'brazil'],
  ['brazil', 'goldcoast'],
  ['goldcoast', 'cape'],
  ['cape', 'malabar'],
  ['cape', 'java'],
  ['malabar', 'ceylon'],
  ['ceylon', 'java'],
  ['malabar', 'canton'],
  ['java', 'spiceislands'],
  ['canton', 'spiceislands'],
];

export const INITIAL_LANES: SeaLane[] = LANE_PAIRS.map(([from, to]) => ({
  id: `${from}-${to}`,
  from,
  to,
  owner: null,
  stormRounds: 0,
}));
