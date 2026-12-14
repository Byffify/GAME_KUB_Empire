// The one hook a screen needs. See docs/UI-GUIDE.md.
import PartySocket from 'partysocket';
import { useEffect, useMemo, useState, useSyncExternalStore } from 'react';
import type { Action, FactionId } from '../engine/gameTypes';
import { legalMoves } from '../engine/moves';
import { localTransport } from './localTransport';
import { createRoomClient, type ClientState, type Connect } from './roomClient';

// Same machine by default, so friends on the same network can open the page by IP.
const HOST = import.meta.env.VITE_PARTY_HOST ?? `${globalThis.location?.hostname}:1999`;

const onlineTransport = (room: string): Connect => (handlers) => {
  const socket = new PartySocket({ host: HOST, room });
  socket.addEventListener('open', handlers.onOpen);
  socket.addEventListener('close', handlers.onClose);
  socket.addEventListener('message', (event) => handlers.onMessage(JSON.parse(event.data)));
  return { send: (message) => socket.send(JSON.stringify(message)), close: () => socket.close() };
};

const EMPTY: ClientState = { connected: false, view: null, error: '' };
const noSeats = { spain: null, england: null, portugal: null, netherlands: null };

/** Join the room `roomId`, or play against bots in this browser when it is null. */
export function useRoom(roomId: string | null) {
  const [client, setClient] = useState<ReturnType<typeof createRoomClient> | null>(null);
  useEffect(() => {
    const connect = roomId === null ? localTransport() : onlineTransport(roomId);
    const next = createRoomClient(roomId ?? 'local', connect, sessionStorage);
    setClient(next);
    return () => next.close();
  }, [roomId]);

  const state = useSyncExternalStore(
    useMemo(() => client?.subscribe ?? (() => () => {}), [client]),
    () => client?.getState() ?? EMPTY,
  );
  const game = state.view?.game ?? null;
  const you = state.view?.you ?? null;
  const can = useMemo(() => legalMoves(game, you), [game, you]);

  return {
    connected: state.connected,
    error: state.error,
    seats: state.view?.seats ?? noSeats,
    chain: state.view?.chain ?? null,
    game,
    you,
    can,
    join: (faction: FactionId, name: string) => client?.join(faction, name),
    start: () => client?.start(),
    act: (action: Action) => client?.act(action),
  };
}
