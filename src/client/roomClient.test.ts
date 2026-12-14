import { afterEach, describe, expect, it, vi } from 'vitest';
import type { RoomView, ServerMessage } from '../server/protocol';
import { localTransport } from './localTransport';
import { createRoomClient, type Handlers, type Transport } from './roomClient';

function memory() {
  const data = new Map<string, string>();
  return { getItem: (k: string) => data.get(k) ?? null, setItem: (k: string, v: string) => void data.set(k, v) };
}
/** A transport the test drives by hand. */
function fake() {
  const sent: unknown[] = [];
  let handlers!: Handlers;
  const connect = (h: Handlers): Transport => {
    handlers = h;
    return { send: (m) => void sent.push(m), close: () => {} };
  };
  return { connect, sent, server: () => handlers };
}
const seats = { spain: null, england: null, portugal: null, netherlands: null };
const roomView = (you: RoomView['you']): ServerMessage => ({ type: 'room', seats, you, game: null, chain: null });

afterEach(() => vi.useRealTimers());

describe('room client', () => {
  it('publishes what the server says to its listeners', () => {
    const t = fake();
    const client = createRoomClient('r1', t.connect, memory());
    const listener = vi.fn();
    client.subscribe(listener);
    t.server().onOpen();
    t.server().onMessage(roomView('england'));
    expect(client.getState()).toMatchObject({ connected: true, view: { you: 'england' }, error: '' });
    t.server().onMessage({ type: 'error', message: 'That faction is taken' });
    expect(client.getState()).toMatchObject({ error: 'That faction is taken', view: { you: 'england' } });
    t.server().onClose();
    expect(client.getState().connected).toBe(false);
    expect(listener).toHaveBeenCalledTimes(4);
  });

  it('takes its old seat back after a reconnect, with the same secret', () => {
    const t = fake();
    const storage = memory();
    const client = createRoomClient('r1', t.connect, storage);
    t.server().onOpen();
    expect(t.sent).toHaveLength(0);
    client.join('spain', 'Ann');
    t.server().onMessage(roomView('spain'));
    t.server().onOpen();
    expect(t.sent).toHaveLength(2);
    expect(t.sent[1]).toEqual(t.sent[0]);
    expect((t.sent[0] as { token: string }).token.length).toBeGreaterThanOrEqual(8);
  });

  it('plays a game in the browser with bots, without a server', async () => {
    vi.useFakeTimers();
    const client = createRoomClient('local', localTransport(), memory());
    await vi.advanceTimersByTimeAsync(0);
    client.join('england', 'Ann');
    client.start();
    await vi.advanceTimersByTimeAsync(60_000);
    const { view } = client.getState();
    expect(view!.you).toBe('england');
    expect(view!.game!.log.length).toBeGreaterThan(3);
    client.close();
    expect(vi.getTimerCount()).toBe(0);
  });
});
