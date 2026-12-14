import { describe, expect, it } from 'vitest';
import { createGame } from './createGame';
import { canBuildRoute } from './gameEngine';
import type { FactionId, GameState } from './gameTypes';

const setup = () => createGame({ id: 't', rng: () => 0 });
function own(s: GameState, nodeId: string, faction: FactionId) {
  Object.assign(s.nodes[nodeId], { owner: faction, building: 'port' });
}
function route(s: GameState, faction: FactionId, ...lanes: string[]) {
  for (const id of lanes) s.lanes[id].owner = faction;
}

describe("another player's port blocks the way", () => {
  it('lets a route arrive there but not continue past it', () => {
    const s = setup();
    route(s, 'portugal', 'lisbon-brazil');
    expect(canBuildRoute(s, 'portugal', 'brazil-potosi')).toBe(true);
    own(s, 'brazil', 'spain');
    expect(canBuildRoute(s, 'portugal', 'brazil-potosi')).toBe(false);
  });

  it('still lets you extend from a route you already have beyond it', () => {
    const s = setup();
    route(s, 'portugal', 'lisbon-brazil', 'brazil-potosi');
    own(s, 'brazil', 'spain');
    expect(canBuildRoute(s, 'portugal', 'peru-potosi')).toBe(true);
  });

  it('does not apply to home ports', () => {
    const s = setup();
    route(s, 'portugal', 'lisbon-seville');
    expect(canBuildRoute(s, 'portugal', 'seville-caribbean')).toBe(true);
  });
});
