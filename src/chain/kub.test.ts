import ganache from 'ganache';
import { createPublicClient, createWalletClient, custom, decodeErrorResult, type Hex } from 'viem';
import { privateKeyToAccount } from 'viem/accounts';
import { bitkubTestnet } from 'viem/chains';
import { beforeAll, describe, expect, it } from 'vitest';
import { makeRecorder, recorderFromEnv } from './kub';
import ledger from './MatchLedger.json';
import type { MatchRecord } from './record';

const record: MatchRecord = {
  matchId: `0x${'11'.repeat(32)}`,
  winner: 1,
  vp: [3, 8, 1, 2],
  rounds: 7,
  humanSeats: 0b0010,
  chronicleHash: `0x${'22'.repeat(32)}`,
};
const abi = ledger.abi;

// A throwaway chain in memory with its own funded test accounts.
const provider = ganache.provider({ chain: { chainId: bitkubTestnet.id }, logging: { quiet: true } });
const transport = custom(provider as never);
const reader = createPublicClient({ chain: bitkubTestnet, transport, pollingInterval: 20 });
let relayerKey: Hex;
let strangerKey: Hex;
let address: Hex;

beforeAll(async () => {
  [relayerKey, strangerKey] = Object.values(provider.getInitialAccounts()).map((a) => a.secretKey as Hex);
  const account = privateKeyToAccount(relayerKey);
  const wallet = createWalletClient({ account, chain: bitkubTestnet, transport });
  const hash = await wallet.deployContract({ abi, bytecode: ledger.bytecode as Hex, args: [account.address] });
  address = (await reader.waitForTransactionReceipt({ hash })).contractAddress!;
});

/** Why the contract refused. The simulated chain returns the raw error code, not its name. */
async function refusal(promise: Promise<unknown>): Promise<string> {
  const error = await promise.then(() => null, (e) => e);
  for (let cause = error; cause; cause = cause.cause) {
    if (typeof cause.data === 'string') return decodeErrorResult({ abi, data: cause.data as Hex }).errorName;
  }
  return error ? 'unknown error' : 'accepted';
}

describe('MatchLedger on a chain', () => {
  it('stores a result sent by the relayer and returns the transaction hash', async () => {
    const tx = await makeRecorder({ transport, privateKey: relayerKey, address })(record);
    expect(tx).toMatch(/^0x[0-9a-f]{64}$/);
    const stored = await reader.readContract({ address, abi, functionName: 'resultOf', args: [record.matchId] });
    expect(stored).toMatchObject({ winner: 1, vp: [3, 8, 1, 2], rounds: 7, humanSeats: 2, chronicleHash: record.chronicleHash });
  });

  it('refuses to record the same match twice', async () => {
    const send = makeRecorder({ transport, privateKey: relayerKey, address });
    expect(await refusal(send({ ...record, winner: 0 }))).toBe('AlreadyRecorded');
  });

  it('refuses anyone but the relayer, and a seat that does not exist', async () => {
    const other = { ...record, matchId: `0x${'33'.repeat(32)}` as Hex };
    expect(await refusal(makeRecorder({ transport, privateKey: strangerKey, address })(other))).toBe('NotRelayer');
    expect(await refusal(makeRecorder({ transport, privateKey: relayerKey, address })({ ...other, winner: 4 }))).toBe('BadSeat');
  });

  it('is only switched on when both the key and the contract address are set', () => {
    expect(recorderFromEnv({})).toBeNull();
    expect(recorderFromEnv({ RELAYER_PRIVATE_KEY: relayerKey })).toBeNull();
    expect(recorderFromEnv({ LEDGER_ADDRESS: address })).toBeNull();
    expect(recorderFromEnv({ RELAYER_PRIVATE_KEY: relayerKey, LEDGER_ADDRESS: address })).toBeTypeOf('function');
  });
});
