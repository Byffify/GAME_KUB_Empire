// Messages between the browser and the room server. Both sides import this file.
import type { Action, FactionId, GameState } from '../engine/gameTypes';

export type ClientMessage =
  /** Take a seat, or reclaim it: the token is a random secret the browser keeps. */
  | { type: 'join'; faction: FactionId; name: string; token: string }
  /** Start (or restart after the end) with bots in the empty seats. */
  | { type: 'start' }
  | { type: 'action'; action: Action };

export interface Seat {
  name: string;
  connected: boolean;
}

/** Where the finished game is on its way to the chain. 'off': no relayer is configured. */
export interface ChainStatus {
  status: 'pending' | 'recorded' | 'failed' | 'off';
  tx?: string;
}

/** What one connection is allowed to see. */
export interface RoomView {
  seats: Record<FactionId, Seat | null>;
  you: FactionId | null;
  game: GameState | null;
  chain: ChainStatus | null; // null until a game ends
}

export type ServerMessage = ({ type: 'room' } & RoomView) | { type: 'error'; message: string };
