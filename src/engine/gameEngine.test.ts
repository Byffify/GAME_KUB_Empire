import { describe, expect, it } from 'vitest';
import { createGame } from './createGame';
import { applyEvent, applyFallbackCard } from './events';
import { applyAction, timeoutTurn } from './gameEngine';
import type { Action, FactionId, GameState } from './gameTypes';

const rich = { Gold: 9, Silver: 9, Spice: 9, Sugar: 9, Timber: 9 };

function setup(): GameState {
  const s = createGame({ id: 't', rng: () => 0 });
  s.turnOrder = ['england', 'spain', 'portugal', 'netherlands'];
  return s;
}
function inAction(): GameState {
  const s = setup();
  s.phase = 'action';
  s.players.england.resources = { ...rich };
  return s;
}
/** rng that makes the next two d6 show a and b */
function dice(...faces: number[]) {
  let i = 0;
  return () => (faces[i++ % faces.length] - 1) / 6 + 0.01;
}
function act(s: GameState, action: Action, actor: FactionId = s.turnOrder[s.turnIndex], rng = dice(1, 1)) {
  const r = applyAction(s, action, actor, rng);
  if (!r.ok) throw new Error(r.error);
  return r.state;
}
const fails = (s: GameState, action: Action, actor: FactionId = s.turnOrder[s.turnIndex]) =>
  expect(applyAction(s, action, actor).ok, JSON.stringify(action)).toBe(false);
function own(s: GameState, nodeId: string, faction: FactionId, building: 'port' | 'colony' = 'port') {
  Object.assign(s.nodes[nodeId], { owner: faction, building });
}

describe('turns and dice', () => {
  it('rejects actions from anyone but the current player, and building before rolling', () => {
    const s = setup();
    fails(s, { type: 'ROLL' }, 'spain');
    fails(s, { type: 'END_TURN' });
    fails(s, { type: 'BUILD_ROUTE', laneId: 'london-virginia' });
  });

  it('does not mutate the state it was given', () => {
    const s = setup();
    act(s, { type: 'ROLL' });
    expect(s.phase).toBe('roll');
    expect(s.log).toHaveLength(1); // only the opening order
  });

  it('produces 1 for a home, 2 for a port, 4 for a colony, with bonuses, plague and gold rush', () => {
    const s = setup();
    own(s, 'goldcoast', 'spain', 'colony'); // 6: (2 + 1 Spain bonus) doubled; Seville gives 1 Sugar
    own(s, 'caribbean', 'england'); // 6: 2
    own(s, 'newfoundland', 'portugal'); // 6: plagued
    s.nodes.newfoundland.plagueRounds = 1;
    const next = act(s, { type: 'ROLL' }, 'england', dice(3, 3));
    expect(next.players.spain.resources).toMatchObject({ Gold: 6, Sugar: 3 });
    expect(next.players.england.resources.Sugar).toBe(4);
    expect(next.players.portugal.resources.Timber).toBe(6);

    s.nodes.goldcoast.goldRushRounds = 1;
    expect(act(s, { type: 'ROLL' }, 'england', dice(3, 3)).players.spain.resources.Gold).toBe(12);
  });

  it('waits for an event on a 7 instead of producing', () => {
    const next = act(setup(), { type: 'ROLL' }, 'england', dice(3, 4));
    expect(next.awaitingEvent).toBe(true);
    fails(next, { type: 'END_TURN' });
  });

  it('asks for the twist event when round 5 starts', () => {
    const s = inAction();
    s.round = 4;
    s.turnIndex = 3;
    const next = act(s, { type: 'END_TURN' });
    expect(next).toMatchObject({ round: 5, turnIndex: 0, phase: 'roll', awaitingEvent: true });
    fails(next, { type: 'ROLL' });
  });

  it('ends after round 10, breaking a VP tie by total resources', () => {
    const s = inAction();
    s.round = 10;
    s.turnIndex = 3;
    s.players.england.resources = { ...s.players.spain.resources };
    s.players.portugal.resources.Gold = 5;
    expect(act(s, { type: 'END_TURN' })).toMatchObject({ phase: 'ended', winner: 'portugal' });
  });

  it('finishes a timed-out turn, rolling and resolving the event if needed', () => {
    const next = timeoutTurn(setup(), dice(3, 4));
    expect(next).toMatchObject({ turnIndex: 1, phase: 'roll', awaitingEvent: false });
  });
});

describe('building', () => {
  it('builds routes only from your network and charges for them', () => {
    const s = inAction();
    fails(s, { type: 'BUILD_ROUTE', laneId: 'caribbean-mexico' });
    fails(s, { type: 'BUILD_ROUTE', laneId: 'constructor' });
    const a = act(s, { type: 'BUILD_ROUTE', laneId: 'london-virginia' });
    expect(a.players.england.resources).toMatchObject({ Timber: 8, Silver: 8 });
    const b = act(a, { type: 'BUILD_ROUTE', laneId: 'virginia-caribbean' });
    expect(b.lanes['virginia-caribbean'].owner).toBe('england');
    fails(b, { type: 'BUILD_ROUTE', laneId: 'virginia-caribbean' });
  });

  it('gives Portugal the first route of each turn for free', () => {
    const s = inAction();
    s.turnIndex = 2;
    const a = act(s, { type: 'BUILD_ROUTE', laneId: 'lisbon-brazil' });
    expect(a.players.portugal.resources).toMatchObject({ Timber: 6, Silver: 4 });
    const b = act(a, { type: 'BUILD_ROUTE', laneId: 'lisbon-seville' });
    expect(b.players.portugal.resources).toMatchObject({ Timber: 5, Silver: 3 });
  });

  it('builds a port only where your route arrives, then upgrades it', () => {
    let s = inAction();
    fails(s, { type: 'BUILD_PORT', nodeId: 'virginia' });
    s = act(s, { type: 'BUILD_ROUTE', laneId: 'london-virginia' });
    s = act(s, { type: 'BUILD_PORT', nodeId: 'virginia' });
    expect(s.players.england.vp).toBe(2);
    s = act(s, { type: 'UPGRADE', nodeId: 'virginia' });
    expect(s.players.england.vp).toBe(2); // a colony is worth 1, like a port
    expect(s.players.england.resources).toMatchObject({ Gold: 6, Sugar: 6 });
    fails(s, { type: 'UPGRADE', nodeId: 'virginia' });
    fails(s, { type: 'UPGRADE', nodeId: 'london' });
  });

  it('awards the Discovery point to the first port only, and wins at 8 VP', () => {
    let s = inAction();
    s.lanes['brazil-cape'].owner = 'england';
    s = act(s, { type: 'BUILD_PORT', nodeId: 'cape' });
    expect(s.players.england.vp).toBe(3);
    own(s, 'virginia', 'england', 'colony');
    own(s, 'caribbean', 'england', 'colony');
    s.lanes['mexico-peru'].owner = 'england';
    s.players.england.deliveryVp = 1;
    const won = act(s, { type: 'BUILD_PORT', nodeId: 'peru' });
    expect(won).toMatchObject({ phase: 'ended', winner: 'england' });
    fails(won, { type: 'END_TURN' }, 'england');
  });
});

describe('bank and trade', () => {
  it('trades with the bank at 4:1, England at 3:1', () => {
    const s = inAction();
    expect(act(s, { type: 'BANK', give: 'Gold', get: 'Sugar' }).players.england.resources).toMatchObject({ Gold: 6, Sugar: 10 });
    fails(s, { type: 'BANK', give: 'Gold', get: 'Gold' });
    s.turnIndex = 1;
    s.players.spain.resources.Timber = 3;
    fails(s, { type: 'BANK', give: 'Timber', get: 'Gold' });
  });

  it('swaps resources only when the receiver accepts', () => {
    let s = inAction();
    s = act(s, { type: 'TRADE_OFFER', to: 'spain', give: { Gold: 2 }, get: { Timber: 1 } });
    fails(s, { type: 'TRADE_ACCEPT' }, 'portugal');
    s = act(s, { type: 'TRADE_ACCEPT' }, 'spain');
    expect(s.players.england.resources).toMatchObject({ Gold: 7, Timber: 10 });
    expect(s.players.spain.resources).toMatchObject({ Gold: 2, Timber: 5 });
    expect(s.players.spain.tradesCompleted).toBe(1);
    expect(s.pendingTrade).toBeNull();
  });

  it('rejects invalid offers', () => {
    const s = inAction();
    fails(s, { type: 'TRADE_OFFER', to: 'england', give: { Gold: 1 }, get: { Timber: 1 } });
    fails(s, { type: 'TRADE_OFFER', to: 'spain', give: { Gold: -1 }, get: { Timber: 1 } });
    fails(s, { type: 'TRADE_OFFER', to: 'spain', give: {}, get: { Timber: 1 } });
    fails(s, { type: 'TRADE_OFFER', to: 'spain', give: { Gold: 99 }, get: { Timber: 1 } });
    s.players.spain.embargoRounds = 1;
    fails(s, { type: 'TRADE_OFFER', to: 'spain', give: { Gold: 1 }, get: { Timber: 1 } });
  });
});

describe('attack', () => {
  const attack: Action = { type: 'ATTACK', from: 'virginia', target: 'caribbean' };
  function war() {
    const s = inAction();
    own(s, 'virginia', 'england');
    own(s, 'caribbean', 'spain', 'colony');
    return s;
  }

  it('captures on a higher total, downgrading a colony, once per turn', () => {
    const next = act(war(), attack, 'england', dice(6, 1));
    expect(next.nodes.caribbean).toMatchObject({ owner: 'england', building: 'port' });
    expect(next.lastBattle).toMatchObject({ attackTotal: 7, defenseTotal: 3, success: true });
    expect(next.players.england.resources).toMatchObject({ Silver: 7, Gold: 8 });
    expect([next.players.england.vp, next.players.spain.vp]).toEqual([3, 1]);
    fails(next, attack);
  });

  it('gives ties to the defender and still charges the attacker', () => {
    // Attack 3 + 1 (Virginia). Defence 2 + 1 (Seville) + 1 (colony).
    const tie = act(war(), attack, 'england', dice(3, 2));
    expect(tie.lastBattle).toMatchObject({ attackTotal: 4, defenseTotal: 4 });
    expect(tie.lastBattle).toMatchObject({ success: false });
    expect(tie.nodes.caribbean.owner).toBe('spain');
    expect(tie.players.england.resources.Silver).toBe(7);
  });

  it('is blocked by home ports, storms and ceasefire', () => {
    const s = war();
    own(s, 'newfoundland', 'england');
    fails(s, { type: 'ATTACK', from: 'newfoundland', target: 'london' });
    s.lanes['virginia-caribbean'].stormRounds = 1;
    fails(s, attack);
    s.lanes['virginia-caribbean'].stormRounds = 0;
    s.ceasefireRounds = 1;
    fails(s, attack);
  });
});

describe('events', () => {
  const base = { title: 'T', narration: 'N' };
  function waiting() {
    const s = inAction();
    s.awaitingEvent = true;
    return s;
  }
  const ok = (r: ReturnType<typeof applyEvent>) => {
    if (!r.ok) throw new Error(r.error);
    return r.state;
  };
  const endTurn = (s: GameState) => act({ ...s, phase: 'action', awaitingEvent: false }, { type: 'END_TURN' });

  it('lasts a full round per "round" of duration', () => {
    let s = ok(applyEvent(waiting(), { ...base, effect: 'Ceasefire' }));
    for (let i = 0; i < 3; i++) {
      s = endTurn(s);
      expect(s.ceasefireRounds).toBe(1);
    }
    expect(endTurn(s).ceasefireRounds).toBe(0);
  });

  it('clamps amounts to 2 and never goes below zero', () => {
    const s = waiting();
    s.players.spain.resources = { Gold: 1, Silver: 0, Spice: 0, Sugar: 0, Timber: 0 };
    const robbed = ok(applyEvent(s, { ...base, effect: 'Pirates', targetPlayer: 'spain', amount: 99 }));
    expect(Object.values(robbed.players.spain.resources)).toEqual([0, 0, 0, 0, 0]);
    const lucky = ok(applyEvent(s, { ...base, effect: 'Windfall', targetPlayer: 'spain', amount: 99 }));
    expect(Object.values(lucky.players.spain.resources).reduce((a, b) => a + b)).toBe(3);
  });

  it('rejects events nobody asked for or with unknown targets', () => {
    expect(applyEvent(inAction(), { ...base, effect: 'Ceasefire' }).ok).toBe(false);
    expect(applyEvent(waiting(), { ...base, effect: 'Plague', targetNode: 'atlantis' }).ok).toBe(false);
    expect(applyEvent(waiting(), { ...base, effect: 'Storm', targetLane: '__proto__' }).ok).toBe(false);
    expect(applyEvent(waiting(), { ...base, effect: 'Nuke' } as never).ok).toBe(false);
  });

  it('runs the fallback cards', () => {
    const s = waiting();
    s.players.spain.resources.Gold = 20;
    expect(ok(applyFallbackCard(s, 'Pirates')).players.spain.resources.Gold).toBe(19);
    expect(ok(applyFallbackCard(s, 'RoyalCharter')).players.england.resources.Gold).toBe(10);
    const stormed = ok(applyFallbackCard(s, 'Storm'));
    expect(Object.values(stormed.players.england.resources).reduce((a, b) => a + b)).toBe(23); // 45 - 22
    expect(stormed.awaitingEvent).toBe(false);
  });
});
