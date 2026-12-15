export interface DiceSource { reveal: string; algorithm: string; seedHash: string; roll(playerIdx: number, rollNo: number): number }
export function chainDiceSource(seed?: string): DiceSource;
export function seedHashOf(seed: string): string;
export function newSeed(): string;
export function rollDie(seed: string, playerIdx: number, rollNo: number): number;
export const KIND: { Delivery: 0; UniqueBuilt: 1; CityCaptured: 2 };
export function createChain(empires: unknown, opt?: Record<string, unknown>): any;
export function createRelayerChain(env: { RPC: string; RELAYER_KEY: string; EMPIRES: string }, opt?: Record<string, unknown>): any;
export function createAuth(cfg: { provider: unknown; ttlMs?: number; now?: () => number }): any;
export function createClient(cfg: { provider: unknown; wallet?: unknown; addresses: { empires: string; crown: string; block?: number }; fromBlock?: number }): any;
export function fromSigner(signer: unknown): any;
export function fromEip1193(provider: unknown): Promise<any>;
export function friendlyError(e: unknown): string;
export class ChainError extends Error { userRejected: boolean }
export const abi: Record<string, unknown>;
