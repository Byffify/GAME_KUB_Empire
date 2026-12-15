import { describe, expect, it } from 'vitest';
import { inviteLink, newRoomCode, parseRoomCode } from './invite';

describe('invite codes', () => {
  it('makes short codes without look-alike characters', () => {
    const codes = Array.from({ length: 200 }, () => newRoomCode());
    expect(codes.every((c) => /^[A-HJKMNP-Z2-9]{5}$/.test(c))).toBe(true);
    expect(new Set(codes).size).toBeGreaterThan(190);
  });

  it('accepts what people actually type or paste', () => {
    expect(parseRoomCode(' k7p2m ')).toBe('K7P2M');
    expect(parseRoomCode('K7P-2M')).toBe('K7P2M');
    expect(parseRoomCode('http://192.168.1.46:5173/?room=k7p2m')).toBe('K7P2M');
    expect(parseRoomCode('demo')).toBe('DEMO');
    expect(parseRoomCode('   ')).toBeNull();
    expect(parseRoomCode('https://example.com/no-code')).toBeNull();
  });

  it('builds a link that leads back to the same room', () => {
    const link = inviteLink('K7P2M', 'https://game.example/play?local#x');
    expect(link).toBe('https://game.example/play?room=K7P2M');
    expect(parseRoomCode(link)).toBe('K7P2M');
  });
});
