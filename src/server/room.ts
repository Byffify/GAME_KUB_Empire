// One online room. The server is the only authority: it checks every message, runs the bots
// and the turn timer. It knows nothing about sockets, so any transport can drive it.
import { botMove } from '../engine/bot';
import { FACTIONS, FACTION_IDS, TURN_SECONDS } from '../engine/constants';
import { createGame } from '../engine/createGame';
import { applyFallbackCard, drawFallbackCard } from '../engine/events';
import { applyAction, timeoutTurn } from '../engine/gameEngine';
import type { Action, FactionId, GameState } from '../engine/gameTypes';
import { currentFaction, type Rng } from '../engine/util';
import type { ChainStatus, RoomView, Seat } from './protocol';

const MAX_NAME = 20;
const MIN_TOKEN = 8;

interface RoomOptions {
  rng?: Rng;
  now?: () => number; // epoch ms
}

const isObject = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null;
const isFaction = (v: unknown): v is FactionId => FACTION_IDS.includes(v as FactionId);
const noSeats = (): Record<FactionId, string | null> => ({ spain: null, england: null, portugal: null, netherlands: null });

export class Room {
  private game: GameState | null = null;
  private seats = noSeats(); // faction -> token
  private names: Partial<Record<FactionId, string>> = {};
  private connections = new Map<string, string>(); // connection id -> token
  private rng: Rng;
  private now: () => number;
  private chain: ChainStatus | null = null;

  constructor(private id: string, { rng = Math.random, now = Date.now }: RoomOptions = {}) {
    this.rng = rng;
    this.now = now;
  }

  /** Returns why the message was refused, or null if it was applied. */
  handle(connection: string, message: unknown): string | null {
    if (!isObject(message)) return 'Bad message';
    if (message.type === 'join') return this.join(connection, message);
    const faction = this.factionOf(connection);
    if (!faction) return 'Join a faction first';
    if (message.type === 'start') return this.start();
    if (message.type === 'action') return this.act(faction, message.action);
    return 'Bad message';
  }

  leave(connection: string) {
    this.connections.delete(connection);
  }

  view(connection: string): RoomView {
    const online = new Set(this.connections.values());
    const seats = {} as Record<FactionId, Seat | null>;
    for (const f of FACTION_IDS) {
      const token = this.seats[f];
      seats[f] = token ? { name: this.names[f]!, connected: online.has(token) } : null;
    }
    return { seats, you: this.factionOf(connection), game: this.game, chain: this.chain };
  }

  /**
   * Does one thing no human is needed for (a bot move, an event, an expired turn) and says
   * whether it did. The transport calls it repeatedly, with a pause so players can follow.
   */
  step(): boolean {
    const s = this.game;
    if (!s || s.phase === 'ended') return false;
    if (s.awaitingEvent) {
      // Until the AI Director is connected, events come from the fallback cards.
      const result = applyFallbackCard(s, drawFallbackCard(this.rng), this.rng);
      return result.ok && this.commit(result.state);
    }
    if (this.now() >= s.deadline) return this.commit(timeoutTurn(s, this.rng));
    const offer = s.pendingTrade;
    if (!s.players[currentFaction(s)].isBot && !(offer && s.players[offer.to].isBot)) return false;
    const { actor, action } = botMove(s);
    const result = applyAction(s, action, actor, this.rng);
    return result.ok && this.commit(result.state);
  }

  /** Hands a finished game to the caller for recording, only the first time it is asked. */
  takeFinished(): GameState | null {
    if (this.game?.phase !== 'ended' || this.chain) return null;
    this.chain = { status: 'pending' };
    return this.game;
  }

  /** Ignored if a new game has started since. */
  setChain(gameId: string, chain: ChainStatus) {
    if (this.game?.id === gameId) this.chain = chain;
  }

  private factionOf(connection: string): FactionId | null {
    const token = this.connections.get(connection);
    return (token && FACTION_IDS.find((f) => this.seats[f] === token)) || null;
  }

  private join(connection: string, { faction, name, token }: Record<string, unknown>): string | null {
    if (!isFaction(faction)) return 'Unknown faction';
    if (typeof token !== 'string' || token.length < MIN_TOKEN) return 'Bad token';
    const running = this.game !== null && this.game.phase !== 'ended';
    const holder = this.seats[faction];
    if (holder && holder !== token) return 'That faction is taken';
    if (running && holder !== token) return 'The game has already started';
    for (const other of FACTION_IDS) {
      if (other !== faction && this.seats[other] === token) this.seats[other] = null;
    }
    this.seats[faction] = token;
    this.names[faction] = (typeof name === 'string' && name.trim().slice(0, MAX_NAME)) || FACTIONS[faction].name;
    this.connections.set(connection, token);
    return null;
  }

  private start(): string | null {
    if (this.game && this.game.phase !== 'ended') return 'The game is already running';
    const humans = Object.fromEntries(FACTION_IDS.filter((f) => this.seats[f]).map((f) => [f, this.names[f]!]));
    this.game = null;
    this.chain = null;
    this.commit(createGame({ id: `${this.id}-${this.now()}`, humans, rng: this.rng }));
    return null;
  }

  private act(faction: FactionId, action: unknown): string | null {
    if (!this.game) return 'The game has not started';
    if (!isObject(action) || typeof action.type !== 'string') return 'Bad action';
    try {
      const result = applyAction(this.game, action as Action, faction, this.rng);
      if (!result.ok) return result.error;
      this.commit(result.state);
      return null;
    } catch {
      return 'Bad action';
    }
  }

  /** Stores the new state, starting the clock whenever the turn has passed on. */
  private commit(next: GameState): true {
    const last = this.game;
    const newTurn = !last || last.round !== next.round || last.turnIndex !== next.turnIndex;
    if (next.phase !== 'ended' && newTurn) next.deadline = this.now() + TURN_SECONDS * 1000;
    this.game = next;
    return true;
  }
}
