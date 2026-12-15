import type { FactionId, MapNode, ResourceType, Resources, SeaLane } from './gameTypes';

export const FACTION_IDS: readonly FactionId[] = ['spain', 'england', 'portugal', 'netherlands'];
export const RESOURCE_TYPES: readonly ResourceType[] = ['Gold', 'Silver', 'Spice', 'Sugar', 'Timber'];

export const FACTIONS: Record<FactionId, { name: string; home: string; color: string; bonus: string }> = {
  spain: { name: 'Spain', home: 'seville', color: '#F29422', bonus: '+1 from Gold nodes' },
  england: { name: 'England', home: 'london', color: '#E2492F', bonus: 'Bank trades at 3:1' },
  portugal: { name: 'Portugal', home: 'lisbon', color: '#2F9E55', bonus: 'First route each turn is free' },
  netherlands: { name: 'Netherlands', home: 'amsterdam', color: '#2E86E0', bonus: '+1 from Spice nodes' },
};

export const START_RESOURCES: Resources = { Gold: 0, Silver: 4, Spice: 2, Sugar: 2, Timber: 6 };

export const COSTS: Record<'route' | 'port' | 'colony' | 'attack', Partial<Resources>> = {
  route: { Timber: 1, Silver: 1 },
  port: { Timber: 1, Silver: 1, Sugar: 1, Spice: 1 },
  colony: { Gold: 3, Sugar: 2 },
  attack: { Silver: 2, Gold: 1 },
};

// How many goods each kind of city makes when its number is rolled.
export const YIELD = { home: 1, port: 2, colony: 4 } as const;

export const BANK_RATE: Record<FactionId, number> = { spain: 4, england: 3, portugal: 4, netherlands: 4 };

export const MAX_ROUNDS = 10;
export const WIN_VP = 8;
export const TURN_SECONDS = 45;
export const TWIST_ROUND = 5; // the AI Director also acts at the start of this round

type NodeDef = Pick<MapNode, 'id' | 'name' | 'lore' | 'resource' | 'diceNumber' | 'isDiscovery' | 'pos3D'>;

// pos3D values are a starting layout (x: west to east, z: north to south). The 3D board may move them.
function node(
  id: string,
  name: string,
  resource: ResourceType | null,
  diceNumber: number | null,
  pos3D: [number, number],
  lore: string,
  isDiscovery = false,
): NodeDef {
  return { id, name, resource, diceNumber, pos3D, lore, isDiscovery };
}

export const NODE_DEFS: readonly NodeDef[] = [
  node('london', 'London', 'Spice', 8, [-0.6, -2.85], 'Home port of England.'),
  node('amsterdam', 'Amsterdam', 'Silver', 9, [1.55, -2.85], 'Home port of the Netherlands.'),
  node('lisbon', 'Lisbon', 'Timber', 5, [-0.6, -1.1], 'Home port of Portugal.'),
  node('seville', 'Seville', 'Sugar', 6, [1.55, 0.2], 'Home port of Spain.'),
  node('caribbean', 'Caribbean', 'Sugar', 6, [-4.0, -1.0], 'Cane plantations that made sugar the sweetest fortune of the age.'),
  node('mexico', 'Mexico', 'Silver', 8, [-6.5, -0.5], 'Silver mines feeding the treasure fleets bound for Seville.'),
  node('peru', 'Peru', 'Gold', 5, [-6.5, 1.9], 'Andean highlands rich in gold and silver.', true),
  node('potosi', 'Potosí', 'Silver', 9, [-4.55, 3.15], 'The Silver Mountain, richest mine of its age.'),
  node('brazil', 'Brazil', 'Timber', 4, [-3.0, 1.15], 'Brazilwood, the red dyewood that gave the land its name.'),
  node('virginia', 'Virginia', 'Timber', 10, [-6.05, -2.6], 'Tall pines for ship masts and the first tobacco fields.'),
  node('newfoundland', 'Newfoundland', 'Timber', 6, [-3.2, -3.0], 'Cod-rich banks and forests of ship timber.'),
  node('goldcoast', 'Gold Coast', 'Gold', 6, [0.35, 1.5], 'Gold dust traded along the West African coast.'),
  node('cape', 'Cape of Good Hope', null, null, [0.5, 3.35], 'The stormy cape that opened the sea road to the East.', true),
  node('malabar', 'Malabar Coast', 'Spice', 11, [3.65, 1.35], 'Black pepper, the prize that launched the sea road to India.'),
  node('spiceislands', 'Spice Islands', 'Spice', 5, [6.4, -0.3], 'Cloves and nutmeg, found nowhere else on Earth.', true),
  node('ceylon', 'Ceylon', 'Spice', 9, [3.9, 3.35], 'Cinnamon groves prized in every market of Europe.'),
  node('java', 'Java', 'Sugar', 8, [6.45, 2.6], 'A crossroads port of the Java Sea trade.'),
  node('canton', 'Canton', 'Spice', 10, [4.2, -2.15], 'Silk, porcelain and tea, bought with silver from the New World.'),
];

const lane = (from: string, to: string): Pick<SeaLane, 'id' | 'from' | 'to'> => ({ id: `${from}-${to}`, from, to });

export const LANE_DEFS: readonly Pick<SeaLane, 'id' | 'from' | 'to'>[] = [
  lane('london', 'virginia'),
  lane('london', 'lisbon'),
  lane('london', 'amsterdam'),
  lane('london', 'newfoundland'),
  lane('lisbon', 'seville'),
  lane('lisbon', 'brazil'),
  lane('lisbon', 'goldcoast'),
  lane('lisbon', 'amsterdam'),
  lane('seville', 'caribbean'),
  lane('virginia', 'caribbean'),
  lane('virginia', 'newfoundland'),
  lane('caribbean', 'mexico'),
  lane('caribbean', 'brazil'),
  lane('mexico', 'peru'),
  lane('peru', 'potosi'),
  lane('brazil', 'potosi'),
  lane('brazil', 'cape'),
  lane('goldcoast', 'cape'),
  lane('cape', 'malabar'),
  lane('malabar', 'ceylon'),
  lane('malabar', 'canton'),
  lane('ceylon', 'java'),
  lane('java', 'spiceislands'),
  lane('canton', 'spiceislands'),
  lane('amsterdam', 'newfoundland'),
  lane('mexico', 'canton'), // across the Pacific: draw it off one edge of the map and in from the other
];
