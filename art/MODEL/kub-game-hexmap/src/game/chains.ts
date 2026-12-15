// Public chain config only. The relayer private key lives on the server, never here
// and never in a VITE_* variable (those are bundled into the browser build).
export interface ChainConfig {
  chainId: number;
  name: string;
  nativeSymbol: 'KUB' | 'tKUB';
  rpcUrl: string;
  explorerUrl: string;
}

export const CHAINS = {
  mainnet: {
    chainId: 96,
    name: 'KUB Mainnet',
    nativeSymbol: 'KUB',
    rpcUrl: 'https://rpc.bitkubchain.io',
    explorerUrl: 'https://www.kubscan.com',
  },
  testnet: {
    chainId: 25925,
    name: 'KUB Testnet',
    nativeSymbol: 'tKUB',
    rpcUrl: 'https://rpc-testnet.bitkubchain.io',
    explorerUrl: 'https://testnet.kubscan.com',
  },
} as const satisfies Record<string, ChainConfig>;

export type ChainKey = keyof typeof CHAINS;

const requested = import.meta.env.VITE_CHAIN;
export const ACTIVE_CHAIN_KEY: ChainKey = requested === 'mainnet' ? 'mainnet' : 'testnet';
export const ACTIVE_CHAIN: ChainConfig = CHAINS[ACTIVE_CHAIN_KEY];

export const txUrl = (hash: string) => `${ACTIVE_CHAIN.explorerUrl}/tx/${hash}`;
