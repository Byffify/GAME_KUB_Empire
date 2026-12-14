import { describe, expect, it } from 'vitest';
import { createGame } from '../engine/createGame';
import { matchRecord } from './record';

function finished() {
  const s = createGame({ id: 'room-1000', humans: { england: 'Ann', portugal: 'Bob' }, rng: () => 0 });
  Object.assign(s, { phase: 'ended', winner: 'england', round: 7 });
  s.players.england.vp = 8;
  s.players.spain.vp = 3;
  return s;
}

describe('match record', () => {
  it('lists seats in the order Spain, England, Portugal, Netherlands, without names', async () => {
    const record = await matchRecord(finished());
    expect(record).toMatchObject({ winner: 1, vp: [3, 8, 1, 1], rounds: 7, humanSeats: 0b0110 });
    expect(record.matchId).toMatch(/^0x[0-9a-f]{64}$/);
    expect(record.chronicleHash).toMatch(/^0x[0-9a-f]{64}$/);
    expect(JSON.stringify(record)).not.toMatch(/Ann|Bob|room-1000/);
  });

  it('changes the chronicle hash when the history changes, but not the match id', async () => {
    const game = finished();
    const before = await matchRecord(game);
    game.log[0].text = 'edited';
    const after = await matchRecord(game);
    expect(after.chronicleHash).not.toBe(before.chronicleHash);
    expect(after.matchId).toBe(before.matchId);
  });

  it('refuses a game that has not ended', async () => {
    await expect(matchRecord(createGame({ id: 'x', rng: () => 0 }))).rejects.toThrow();
  });
});
