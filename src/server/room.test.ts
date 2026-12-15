import { describe, expect, it } from 'vitest';
import { TURN_SECONDS } from '../engine/constants';
import { Room } from './room';

function seeded(seed: number) {
  return () => (seed = (seed * 9301 + 49297) % 233280) / 233280;
}
function setup(seed = 1) {
  const clock = { now: 1_000 };
  const room = new Room('r1', { rng: seeded(seed), now: () => clock.now });
  return { room, clock };
}
const join = (room: Room, conn: string, faction: string, token = `${conn}-token-123`) =>
  room.handle(conn, { type: 'join', faction, name: conn, token });
const action = (room: Room, conn: string, a: unknown) => room.handle(conn, { type: 'action', action: a });
/** Runs bot and system steps until a human has to do something. */
function settle(room: Room) {
  for (let i = 0; i < 500 && room.step(); i++);
}
/** A started game in which it is Ann's (England's) turn. */
function annsTurn() {
  const t = setup();
  join(t.room, 'ann', 'england');
  t.room.handle('ann', { type: 'start' });
  settle(t.room);
  return t;
}

describe('seats', () => {
  it('gives each faction to one player and never shows their token', () => {
    const { room } = setup();
    expect(join(room, 'ann', 'england')).toBeNull();
    expect(join(room, 'bob', 'england')).toBe('That faction is taken');
    expect(join(room, 'bob', 'spain')).toBeNull();
    const view = room.view('bob');
    expect(view.you).toBe('spain');
    expect(view.seats.england).toEqual({ name: 'ann', connected: true });
    expect(view.seats.portugal).toBeNull();
    expect(JSON.stringify(view)).not.toContain('ann-token-123');
  });

  it('moves a player who picks another faction before the start', () => {
    const { room } = setup();
    join(room, 'ann', 'england');
    join(room, 'ann', 'spain');
    expect(room.view('ann').seats.england).toBeNull();
    expect(room.view('ann').you).toBe('spain');
  });

  it('keeps a seat during the game so the same token can come back', () => {
    const { room } = annsTurn();
    room.leave('ann');
    expect(room.view('zed').seats.england).toEqual({ name: 'ann', connected: false });
    expect(join(room, 'zed', 'england')).toBe('That faction is taken');
    expect(join(room, 'ann2', 'england', 'ann-token-123')).toBeNull();
    expect(room.view('ann2').you).toBe('england');
  });

  it('rejects junk from the network', () => {
    const { room } = setup();
    for (const junk of [null, 'hi', 7, {}, { type: 'join' }, { type: 'join', faction: '__proto__', name: 'x', token: 'long-enough' }]) {
      expect(room.handle('x', junk), JSON.stringify(junk)).not.toBeNull();
    }
    const { room: started } = annsTurn();
    for (const junk of [null, {}, { type: 42 }, { type: 'BUILD_ROUTE' }, { type: 'TRADE_OFFER', to: 'spain' }]) {
      expect(action(started, 'ann', junk), JSON.stringify(junk)).not.toBeNull();
    }
  });
});

describe('the game in a room', () => {
  it('starts only for a seated player, with bots in the empty seats', () => {
    const { room } = setup();
    expect(room.handle('ann', { type: 'start' })).toBe('Join a faction first');
    join(room, 'ann', 'england');
    expect(room.handle('ann', { type: 'start' })).toBeNull();
    const game = room.view('ann').game!;
    expect(game.players.england).toMatchObject({ name: 'ann', isBot: false });
    expect(game.players.spain.isBot).toBe(true);
    expect(room.handle('ann', { type: 'start' })).toBe('The game is already running');
  });

  it('plays the bots until it is a human turn, then waits', () => {
    const { room } = annsTurn();
    const game = room.view('ann').game!;
    expect(game.turnOrder[game.turnIndex]).toBe('england');
    expect(game.awaitingEvent).toBe(false);
    expect(room.step()).toBe(false);
  });

  it('accepts actions only from the seat whose turn it is', () => {
    const { room } = annsTurn();
    expect(action(room, 'stranger', { type: 'ROLL' })).toBe('Join a faction first');
    join(room, 'bob', 'spain');
    expect(room.view('bob').you).toBeNull(); // no late joining of a running game
    expect(action(room, 'ann', { type: 'ROLL' })).toBeNull();
    expect(room.view('ann').game!.phase).toBe('action');
  });

  it('gives each turn a deadline and ends the turn when it passes', () => {
    const { room, clock } = annsTurn();
    const before = room.view('ann').game!;
    expect(before.deadline).toBe(clock.now + TURN_SECONDS * 1000);
    clock.now = before.deadline - 1;
    expect(room.step()).toBe(false);
    clock.now = before.deadline;
    expect(room.step()).toBe(true);
    const after = room.view('ann').game!;
    expect(after.turnOrder[after.turnIndex]).not.toBe('england');
  });

  it('keeps the same deadline while the player acts within the turn', () => {
    const { room, clock } = annsTurn();
    const deadline = room.view('ann').game!.deadline;
    clock.now += 5_000;
    action(room, 'ann', { type: 'ROLL' });
    expect(room.view('ann').game!.deadline).toBe(deadline);
  });

  it('runs a whole game when the human only ever times out, and can be restarted', () => {
    const { room, clock } = annsTurn();
    for (let i = 0; i < 20 && room.view('ann').game!.phase !== 'ended'; i++) {
      clock.now = room.view('ann').game!.deadline;
      settle(room);
    }
    expect(room.view('ann').game!.phase).toBe('ended');
    expect(room.step()).toBe(false);
    expect(room.handle('ann', { type: 'start' })).toBeNull();
    expect(room.view('ann').game!.round).toBe(1);
  });
});

describe('game ids', () => {
  it('are unique for each game played in a room, so each can be recorded', () => {
    const { room, clock } = annsTurn();
    const first = room.view('ann').game!.id;
    for (let i = 0; i < 20 && room.view('ann').game!.phase !== 'ended'; i++) {
      clock.now = room.view('ann').game!.deadline;
      settle(room);
    }
    room.handle('ann', { type: 'start' });
    expect(room.view('ann').game!.id).not.toBe(first);
  });
});
