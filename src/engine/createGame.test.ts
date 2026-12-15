import { describe, expect, it } from 'vitest';
import { FACTION_IDS, FACTIONS, LANE_DEFS, NODE_DEFS } from './constants';
import { createGame } from './createGame';

const byId = new Map(NODE_DEFS.map((n) => [n.id, n]));

describe('map data', () => {
  it('has 18 nodes and 26 lanes with unique ids', () => {
    expect(byId.size).toBe(18);
    expect(new Set(LANE_DEFS.map((l) => l.id)).size).toBe(26);
    expect(new Set(LANE_DEFS.map((l) => [l.from, l.to].sort().join('|'))).size).toBe(26);
  });

  it('only connects nodes that exist, and every node is reachable', () => {
    for (const lane of LANE_DEFS) {
      expect(byId.has(lane.from), lane.id).toBe(true);
      expect(byId.has(lane.to), lane.id).toBe(true);
    }
    const seen = new Set(['london']);
    for (let grew = true; grew; ) {
      grew = false;
      for (const { from, to } of LANE_DEFS) {
        if (seen.has(from) !== seen.has(to)) {
          seen.add(from).add(to);
          grew = true;
        }
      }
    }
    expect(seen.size).toBe(18);
  });

  it('gives a resource and a dice number (never 7) to exactly the producing nodes', () => {
    const producing = NODE_DEFS.filter((n) => n.resource !== null);
    expect(producing).toHaveLength(17); // every city but the Cape
    for (const n of NODE_DEFS) {
      expect(n.resource === null, n.id).toBe(n.diceNumber === null);
      expect(n.diceNumber, n.id).not.toBe(7);
    }
  });

  it('lets each home port produce one good on its own number', () => {
    const home = (id: string) => [byId.get(id)!.resource, byId.get(id)!.diceNumber];
    expect(home('seville')).toEqual(['Sugar', 6]);
    expect(home('london')).toEqual(['Spice', 8]);
    expect(home('lisbon')).toEqual(['Timber', 5]);
    expect(home('amsterdam')).toEqual(['Silver', 9]);
  });

  it('marks the three Discovery nodes', () => {
    const found = NODE_DEFS.filter((n) => n.isDiscovery).map((n) => n.id);
    expect(found.sort()).toEqual(['cape', 'peru', 'spiceislands']);
  });
});

describe('createGame', () => {
  const game = createGame({ id: 'g1', humans: { england: 'Ann' }, rng: () => 0 });

  it('seats all four factions and fills empty seats with bots', () => {
    expect([...game.turnOrder].sort()).toEqual([...FACTION_IDS].sort());
    expect(game.players.england).toMatchObject({ name: 'Ann', isBot: false });
    expect(game.players.spain.isBot).toBe(true);
  });

  it('gives each faction its home port, 1 VP and the starting resources', () => {
    for (const id of FACTION_IDS) {
      expect(game.nodes[FACTIONS[id].home]).toMatchObject({ owner: id, building: 'home' });
      expect(game.players[id].vp).toBe(1);
      expect(game.players[id].resources).toEqual({ Gold: 0, Silver: 4, Spice: 2, Sugar: 2, Timber: 6 });
    }
  });

  it('starts in round 1 waiting for the first roll', () => {
    expect(game).toMatchObject({ phase: 'roll', round: 1, turnIndex: 0, winner: null });
  });

  it('does not share mutable objects between players or games', () => {
    const other = createGame({ id: 'g2', rng: () => 0 });
    game.players.spain.resources.Gold = 9;
    expect(game.players.england.resources.Gold).toBe(0);
    expect(other.players.spain.resources.Gold).toBe(0);
  });
});
