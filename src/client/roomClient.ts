// Everything a screen needs to talk to a room, with no React and no sockets in it.
import type { Action, FactionId } from '../engine/gameTypes';
import type { ClientMessage, RoomView, ServerMessage } from '../server/protocol';

export interface Handlers {
  onOpen(): void;
  onClose(): void;
  onMessage(message: ServerMessage): void;
}
export interface Transport {
  send(message: ClientMessage): void;
  close(): void;
}
export type Connect = (handlers: Handlers) => Transport;

export interface ClientState {
  connected: boolean;
  view: RoomView | null;
  error: string; // the last refusal, cleared by the next thing you do
}

type Store = Pick<Storage, 'getItem' | 'setItem'>;

export function createRoomClient(roomId: string, connect: Connect, storage: Store) {
  let state: ClientState = { connected: false, view: null, error: '' };
  const listeners = new Set<() => void>();
  const update = (change: Partial<ClientState>) => {
    state = { ...state, ...change };
    listeners.forEach((listener) => listener());
  };

  /** A secret that lets this browser tab take its seat back. */
  const token = () => {
    let value = storage.getItem('token');
    if (!value) {
      value = [...crypto.getRandomValues(new Uint32Array(4))].join('-');
      storage.setItem('token', value);
    }
    return value;
  };
  const send = (message: ClientMessage) => {
    if (state.error) update({ error: '' });
    transport.send(message);
  };
  const join = (faction: FactionId, name: string) => {
    storage.setItem('name', name);
    send({ type: 'join', faction, name, token: token() });
  };

  const transport: Transport = connect({
    onOpen: () => {
      update({ connected: true });
      const faction = storage.getItem(`seat:${roomId}`) as FactionId | null;
      if (faction) join(faction, storage.getItem('name') ?? '');
    },
    onClose: () => update({ connected: false }),
    onMessage: (message) => {
      if (message.type === 'error') return update({ error: message.message });
      if (message.you) storage.setItem(`seat:${roomId}`, message.you);
      const { type: _, ...view } = message;
      update({ view });
    },
  });

  return {
    getState: () => state,
    subscribe: (listener: () => void) => {
      listeners.add(listener);
      return () => void listeners.delete(listener);
    },
    join,
    start: () => send({ type: 'start' }),
    act: (action: Action) => send({ type: 'action', action }),
    close: () => transport.close(),
  };
}
