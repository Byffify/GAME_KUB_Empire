// Sends match records to KUB testnet. The relayer's key pays the gas and lives only in the
// server's environment: never import it into browser code.
import { createPublicClient, createWalletClient, http, type Hex, type Transport } from 'viem';
import { privateKeyToAccount } from 'viem/accounts';
import { bitkubTestnet } from 'viem/chains';
import ledger from './MatchLedger.json';
import type { Recorder } from './record';

const DEFAULT_RPC = 'https://rpc-testnet.bitkubchain.io';

export function makeRecorder({ transport, privateKey, address }: { transport: Transport; privateKey: Hex; address: Hex }): Recorder {
  const account = privateKeyToAccount(privateKey);
  const reader = createPublicClient({ chain: bitkubTestnet, transport });
  const wallet = createWalletClient({ account, chain: bitkubTestnet, transport });
  return async (r) => {
    // Simulating first turns a refusal into a readable error without spending gas.
    const { request } = await reader.simulateContract({
      account,
      address,
      abi: ledger.abi,
      functionName: 'record',
      args: [r.matchId, r.winner, r.vp, r.rounds, r.humanSeats, r.chronicleHash],
    });
    const hash = await wallet.writeContract(request);
    const receipt = await reader.waitForTransactionReceipt({ hash });
    if (receipt.status !== 'success') throw new Error(`Transaction ${hash} failed`);
    return hash;
  };
}

/** Null when recording is not configured. */
export function recorderFromEnv(env: Record<string, unknown>): Recorder | null {
  const { RELAYER_PRIVATE_KEY: key, LEDGER_ADDRESS: address, KUB_RPC_URL: rpc } = env;
  if (typeof key !== 'string' || typeof address !== 'string' || !key || !address) return null;
  return makeRecorder({
    transport: http(typeof rpc === 'string' && rpc ? rpc : DEFAULT_RPC),
    privateKey: key as Hex,
    address: address as Hex,
  });
}
