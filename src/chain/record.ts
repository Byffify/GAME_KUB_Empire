// What goes on the chain when a match ends. No names or other personal data: it is public
// and cannot be deleted.
import { FACTION_IDS } from '../engine/constants';
import type { GameState } from '../engine/gameTypes';

type Hex = `0x${string}`;

export interface MatchRecord {
  matchId: Hex;
  winner: number; // seat index, in FACTION_IDS order
  vp: [number, number, number, number];
  rounds: number;
  humanSeats: number; // bit i set: seat i was a person, not a bot
  chronicleHash: Hex; // fingerprint of the match history
}

/** Sends a record to the chain and resolves to the transaction hash. */
export type Recorder = (record: MatchRecord) => Promise<string>;

async function sha256(text: string): Promise<Hex> {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
  return `0x${[...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, '0')).join('')}`;
}

export async function matchRecord(game: GameState): Promise<MatchRecord> {
  if (game.phase !== 'ended' || !game.winner) throw new Error('The game has not ended');
  return {
    matchId: await sha256(game.id),
    winner: FACTION_IDS.indexOf(game.winner),
    vp: FACTION_IDS.map((f) => game.players[f].vp) as MatchRecord['vp'],
    rounds: game.round,
    humanSeats: FACTION_IDS.reduce((bits, f, i) => (game.players[f].isBot ? bits : bits | (1 << i)), 0),
    chronicleHash: await sha256(JSON.stringify(game.log)),
  };
}
