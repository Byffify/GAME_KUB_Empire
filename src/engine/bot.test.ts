import { describe, expect, it } from 'vitest';
import { botMove } from './bot';
import { createGame } from './createGame';
import { applyFallbackCard, drawFallbackCard } from './events';
import { applyAction } from './gameEngine';
import type { GameState } from './gameTypes';

function seeded(seed: number) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function play(seed: number): GameState {
  const rng = seeded(seed);
  let s = createGame({ id: `sim${seed}`, rng });
  for (let step = 0; step < 2000 && s.phase !== 'ended'; step++) {
    let r;
    if (s.awaitingEvent) {
      r = applyFallbackCard(s, drawFallbackCard(rng), rng);
    } else {
      const move = botMove(s);
      r = applyAction(s, move.action, move.actor, rng);
    }
    if (!r.ok) throw new Error(`seed ${seed}: ${r.error}`);
    s = r.state;
    for (const p of Object.values(s.players)) {
      for (const n of Object.values(p.resources)) expect(n).toBeGreaterThanOrEqual(0);
    }
  }
  return s;
}

describe('bots', () => {
  it('play 300 games to the end using only legal moves', () => {
    for (let seed = 1; seed <= 300; seed++) {
      const s = play(seed);
      expect(s.phase, `seed ${seed}`).toBe('ended');
      expect(s.winner).not.toBeNull();
    }
  }, 60_000);

  it('actually expand', () => {
    let ports = 0;
    for (let seed = 1; seed <= 20; seed++) {
      ports += Object.values(play(seed).nodes).filter((n) => n.building === 'port' || n.building === 'colony').length;
    }
    expect(ports).toBeGreaterThan(20);
  });
});

describe('bots and delivery orders', () => {
  function english() {
    const s = createGame({ id: 't', rng: () => 0 });
    s.turnOrder = ['england', 'spain', 'portugal', 'netherlands'];
    s.phase = 'action';
    s.order = { destination: 'goldcoast', needs: { Timber: 2, Silver: 1 }, vp: 2, roundsLeft: 2 };
    return s;
  }

  it('deliver as soon as they can', () => {
    const s = english();
    s.lanes['london-lisbon'].owner = 'england';
    s.lanes['lisbon-goldcoast'].owner = 'england';
    expect(botMove(s).action).toEqual({ type: 'DELIVER' });
  });

  it('build toward the destination once they have ports to live on', () => {
    const s = english();
    for (const id of ['virginia', 'newfoundland']) {
      Object.assign(s.nodes[id], { owner: 'england', building: 'port' });
    }
    s.lanes['london-lisbon'].owner = 'england';
    expect(botMove(s).action).toEqual({ type: 'BUILD_ROUTE', laneId: 'lisbon-goldcoast' });
  });

  it('buy missing order goods from the bank with what they can spare', () => {
    const s = english();
    s.lanes['london-lisbon'].owner = 'england';
    s.lanes['lisbon-goldcoast'].owner = 'england';
    s.players.england.resources = { Gold: 3, Silver: 1, Spice: 0, Sugar: 0, Timber: 1 };
    expect(botMove(s).action).toEqual({ type: 'BANK', give: 'Gold', get: 'Timber' });
  });

  it('fill orders in real games', () => {
    let delivered = 0;
    for (let seed = 1; seed <= 20; seed++) delivered += play(seed).log.filter((e) => e.type === 'delivery').length;
    expect(delivered).toBeGreaterThan(20);
  });
});
