import { afterEach, describe, expect, it, vi } from 'vitest';
import type { MatchRecord, Recorder } from '../chain/record';
import GameServer from './party';
import type { ServerMessage } from './protocol';

function harness(recorder: Recorder | null = null) {
  const conns = new Map<string, { id: string; got: ServerMessage[]; send: (raw: string) => void }>();
  const room = { id: 'r1', getConnections: () => conns.values() };
  const server = new GameServer(room as never, recorder);
  const connect = (id: string) => {
    const conn = { id, got: [] as ServerMessage[], send: (raw: string) => conn.got.push(JSON.parse(raw)) };
    conns.set(id, conn);
    server.onConnect(conn as never);
    return conn;
  };
  const send = (conn: { id: string }, message: unknown) =>
    server.onMessage(typeof message === 'string' ? message : JSON.stringify(message), conn as never);
  const close = (conn: { id: string }) => {
    conns.delete(conn.id);
    server.onClose(conn as never);
  };
  return { connect, send, close };
}
const join = (faction: string) => ({ type: 'join', faction, name: faction, token: `${faction}-secret-token` });
const last = (conn: { got: ServerMessage[] }) => conn.got.at(-1)!;

afterEach(() => vi.useRealTimers());

describe('PartyKit adapter', () => {
  it('sends each connection its own view after a change', () => {
    const { connect, send } = harness();
    const ann = connect('a');
    const bob = connect('b');
    send(ann, join('england'));
    expect(last(ann)).toMatchObject({ type: 'room', you: 'england' });
    expect(last(bob)).toMatchObject({ type: 'room', you: null, seats: { england: { name: 'england' } } });
  });

  it('tells only the sender why a message was refused', () => {
    const { connect, send } = harness();
    const ann = connect('a');
    const bob = connect('b');
    const before = bob.got.length;
    send(ann, 'not json');
    expect(last(ann)).toEqual({ type: 'error', message: 'Bad message' });
    expect(bob.got).toHaveLength(before);
  });

  it('keeps the bots moving on its own clock, and stops when the room is empty', () => {
    vi.useFakeTimers();
    const { connect, send, close } = harness();
    const ann = connect('a');
    send(ann, join('england'));
    send(ann, { type: 'start' });
    const before = ann.got.length;
    vi.advanceTimersByTime(60_000);
    expect(ann.got.length).toBeGreaterThan(before);
    close(ann);
    expect(vi.getTimerCount()).toBe(0);
  });
});

describe('recording results', () => {
  /** Plays a whole game in which the human only ever times out. */
  async function playOut(recorder: Recorder | null) {
    vi.useFakeTimers();
    const t = harness(recorder);
    const ann = t.connect('a');
    t.send(ann, join('england'));
    t.send(ann, { type: 'start' });
    await vi.advanceTimersByTimeAsync(20 * 60_000);
    vi.useRealTimers();
    await vi.waitFor(() => expect((last(ann) as { chain?: { status: string } }).chain?.status).not.toBe('pending'));
    return { ...t, ann };
  }

  it('records a finished game once and tells players the transaction', async () => {
    const sent: MatchRecord[] = [];
    const { ann } = await playOut(async (record) => {
      sent.push(record);
      return '0xabc';
    });
    expect(sent).toHaveLength(1);
    expect(last(ann)).toMatchObject({ game: { phase: 'ended' }, chain: { status: 'recorded', tx: '0xabc' } });
  });

  it('shows a failure instead of crashing the room', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    const { ann } = await playOut(async () => {
      throw new Error('rpc down');
    });
    expect(last(ann)).toMatchObject({ chain: { status: 'failed' } });
    vi.restoreAllMocks();
  });

  it('says recording is off when no relayer is configured', async () => {
    const { ann } = await playOut(null);
    expect(last(ann)).toMatchObject({ chain: { status: 'off' } });
  });
});
