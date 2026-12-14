import { describe, expect, it } from 'vitest';
import { createGame } from './createGame';
import type { GameState } from './gameTypes';
import { legalMoves } from './moves';

function setup(): GameState {
  const s = createGame({ id: 't', rng: () => 0 });
  s.turnOrder = ['england', 'spain', 'portugal', 'netherlands'];
  return s;
}
function acting(): GameState {
  const s = setup();
  s.phase = 'action';
  return s;
}

describe('legal moves', () => {
  it('offers only the roll at the start of your turn, and nothing to others', () => {
    const s = setup();
    expect(legalMoves(s, 'england')).toMatchObject({ roll: true, endTurn: false, routes: [], tradeWith: [] });
    expect(legalMoves(s, 'spain')).toMatchObject({ roll: false, routes: [], attacks: [] });
    expect(legalMoves(s, null)).toMatchObject({ roll: false });
  });

  it('lists what you can build and pay for', () => {
    const s = acting();
    expect(legalMoves(s, 'england').routes.sort()).toEqual(
      ['london-amsterdam', 'london-lisbon', 'london-newfoundland', 'london-virginia'],
    );
    s.players.england.resources.Timber = 0;
    expect(legalMoves(s, 'england').routes).toEqual([]);
    expect(legalMoves(s, 'england').endTurn).toBe(true);
  });

  it('points out enemy cities you can attack', () => {
    const s = acting();
    Object.assign(s.nodes.virginia, { owner: 'england', building: 'port' });
    Object.assign(s.nodes.caribbean, { owner: 'spain', building: 'port' });
    s.players.england.resources.Gold = 1;
    expect(legalMoves(s, 'england').attacks).toEqual([{ from: 'virginia', target: 'caribbean' }]);
    s.ceasefireRounds = 1;
    expect(legalMoves(s, 'england').attacks).toEqual([]);
  });

  it('lets the receiver answer a trade offer', () => {
    const s = acting();
    s.pendingTrade = { from: 'england', to: 'spain', give: { Timber: 1 }, get: { Silver: 1 } };
    expect(legalMoves(s, 'spain')).toMatchObject({ accept: true, decline: true });
    expect(legalMoves(s, 'portugal')).toMatchObject({ accept: false, decline: false });
  });

  it('does not change the game it looks at', () => {
    const s = acting();
    const before = JSON.stringify(s);
    legalMoves(s, 'england');
    expect(JSON.stringify(s)).toBe(before);
  });
});
