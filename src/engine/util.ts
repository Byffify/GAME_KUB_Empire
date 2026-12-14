import { RESOURCE_TYPES } from './constants';
import type { FactionId, GameState, LogEntry, LogType, ResourceType, Resources } from './gameTypes';

export type Result = { ok: true; state: GameState } | { ok: false; error: string };
export const ok = (state: GameState): Result => ({ ok: true, state });
export const fail = (error: string): Result => ({ ok: false, error });

export type Rng = () => number; // [0, 1)
export const randInt = (rng: Rng, n: number) => Math.floor(rng() * n);
export const die = (rng: Rng) => 1 + randInt(rng, 6);

export const currentFaction = (s: GameState): FactionId => s.turnOrder[s.turnIndex];
export const totalResources = (r: Resources) => RESOURCE_TYPES.reduce((sum, t) => sum + r[t], 0);

export function addLog(
  s: GameState,
  type: LogType,
  actor: FactionId | null,
  text: string,
  extra: Pick<LogEntry, 'nodeId' | 'laneId'> = {},
) {
  s.log.push({ type, round: s.round, actor, text, ...extra });
}

/** Removes up to `count` random cards from a hand. */
export function discardRandom(r: Resources, count: number, rng: Rng) {
  for (let i = 0; i < count; i++) {
    const hand: ResourceType[] = RESOURCE_TYPES.flatMap((t) => Array<ResourceType>(r[t]).fill(t));
    if (hand.length === 0) return;
    r[hand[randInt(rng, hand.length)]] -= 1;
  }
}
