import { describe, expect, it } from 'vitest';
import { FACTIONS, FACTION_IDS } from './constants';
import { createGame } from './createGame';
import { applyAction } from './gameEngine';
import type { Action, FactionId, GameState, ResourceType } from './gameTypes';
import { orderVp } from './orders';

const HOMES: string[] = FACTION_IDS.map((f) => FACTIONS[f].home);
/** rng that walks through [0, 1) so different seeds give different orders */
function seeded(seed: number) {
  return () => (seed = (seed * 9301 + 49297) % 233280) / 233280;
}

/** England to act, with one known order: Gold Coast wants 2 Timber + 1 Silver. */
function setup(): GameState {
  const s = createGame({ id: 't', rng: () => 0 });
  s.turnOrder = ['england', 'spain', 'portugal', 'netherlands'];
  s.phase = 'action';
  s.order = { destination: 'goldcoast', needs: { Timber: 2, Silver: 1 }, vp: 2, roundsLeft: 2 };
  s.effectSeats.order = 0;
  return s;
}
function route(s: GameState, faction: FactionId, ...lanes: string[]) {
  for (const id of lanes) s.lanes[id].owner = faction;
}
const toGoldCoast = (s: GameState) => route(s, 'england', 'london-lisbon', 'lisbon-goldcoast');
function act(s: GameState, action: Action) {
  const r = applyAction(s, action, s.turnOrder[s.turnIndex], () => 0.3);
  if (!r.ok) throw new Error(r.error);
  return r.state;
}
const delivers = (s: GameState) => applyAction(s, { type: 'DELIVER' }, 'england').ok;

describe('delivery orders', () => {
  it('starts with an order for goods the destination does not make, never at a home port', () => {
    for (let seed = 1; seed <= 300; seed++) {
      const s = createGame({ id: 't', rng: seeded(seed) });
      const order = s.order!;
      const node = s.nodes[order.destination];
      expect(HOMES).not.toContain(order.destination);
      expect(Object.values(order.needs).sort()).toEqual([1, 2]);
      expect(Object.keys(order.needs) as ResourceType[]).not.toContain(node.resource);
      expect(order.vp).toBe(orderVp(s, order.destination));
      expect(order.roundsLeft).toBe(2);
    }
  });

  it('pays 2 VP up to two lanes from the nearest home port, 3 VP beyond', () => {
    const s = setup();
    expect(orderVp(s, 'virginia')).toBe(2);
    expect(orderVp(s, 'cape')).toBe(2);
    expect(orderVp(s, 'malabar')).toBe(3);
    expect(orderVp(s, 'canton')).toBe(3);
  });

  it('delivers along your own route without a port there, spending the goods once', () => {
    const s = setup();
    toGoldCoast(s);
    const next = act(s, { type: 'DELIVER' });
    expect(next.players.england.resources).toMatchObject({ Timber: 4, Silver: 3 });
    expect(next.players.england).toMatchObject({ deliveryVp: 2, vp: 3 });
    expect(next.order).toBeNull();
    expect(delivers(next)).toBe(false);
  });

  it('needs the goods and an unbroken route of your own from your home port', () => {
    const none = setup();
    expect(delivers(none)).toBe(false);

    const gap = setup();
    route(gap, 'england', 'lisbon-goldcoast');
    expect(delivers(gap)).toBe(false);

    const borrowed = setup();
    route(borrowed, 'england', 'london-lisbon');
    route(borrowed, 'portugal', 'lisbon-goldcoast');
    expect(delivers(borrowed)).toBe(false);

    const poor = setup();
    toGoldCoast(poor);
    poor.players.england.resources.Timber = 1;
    expect(delivers(poor)).toBe(false);
  });

  it('cannot pass a storm or an enemy port, but may end at one', () => {
    const stormed = setup();
    toGoldCoast(stormed);
    stormed.lanes['lisbon-goldcoast'].stormRounds = 1;
    expect(delivers(stormed)).toBe(false);

    const blocked = setup();
    route(blocked, 'england', 'london-virginia', 'virginia-caribbean', 'caribbean-brazil');
    blocked.order!.destination = 'brazil';
    Object.assign(blocked.nodes.caribbean, { owner: 'spain', building: 'port' });
    expect(delivers(blocked)).toBe(false);
    blocked.order!.destination = 'caribbean';
    expect(delivers(blocked)).toBe(true);
  });

  it('announces the next order when the turn of the delivery ends', () => {
    const s = setup();
    toGoldCoast(s);
    const next = act(act(s, { type: 'DELIVER' }), { type: 'END_TURN' });
    expect(next.order).toMatchObject({ roundsLeft: 2 });
  });

  it('replaces an order nobody filled after two full rounds', () => {
    let s = setup();
    const first = s.order;
    for (let turn = 1; turn <= 8; turn++) {
      s = act({ ...s, phase: 'action', awaitingEvent: false }, { type: 'END_TURN' });
      if (turn < 8) expect(s.order?.destination, `turn ${turn}`).toBe(first!.destination);
    }
    expect(s.order).not.toEqual({ ...first, roundsLeft: 0 });
    expect(s.order).toMatchObject({ roundsLeft: 2 });
    expect(s.log.at(-1)).toMatchObject({ type: 'order' });
  });

  it('wins the game when a delivery reaches 8 VP', () => {
    const s = setup();
    toGoldCoast(s);
    s.players.england.deliveryVp = 5;
    expect(act(s, { type: 'DELIVER' })).toMatchObject({ phase: 'ended', winner: 'england' });
  });
});
