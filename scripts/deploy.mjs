// Deploys MatchLedger to KUB testnet and prints its address. Run with: npm run deploy:ledger
// The key is read from .env, which git ignores. Use a fresh test wallet funded by the faucet.
import { readFileSync } from 'node:fs';
import { createPublicClient, createWalletClient, formatEther, http } from 'viem';
import { privateKeyToAccount } from 'viem/accounts';
import { bitkubTestnet } from 'viem/chains';

const { abi, bytecode } = JSON.parse(readFileSync('src/chain/MatchLedger.json', 'utf8'));
const key = process.env.RELAYER_PRIVATE_KEY;
if (!key) {
  console.error('Put RELAYER_PRIVATE_KEY in .env first (see .env.example).');
  process.exit(1);
}

const account = privateKeyToAccount(key);
const transport = http(process.env.KUB_RPC_URL || 'https://rpc-testnet.bitkubchain.io');
const reader = createPublicClient({ chain: bitkubTestnet, transport });
const wallet = createWalletClient({ account, chain: bitkubTestnet, transport });

const balance = await reader.getBalance({ address: account.address });
console.log(`Relayer ${account.address} has ${formatEther(balance)} tKUB`);
if (balance === 0n) {
  console.error('No gas money. Get tKUB from https://faucet.kubchain.com');
  process.exit(1);
}
const hash = await wallet.deployContract({ abi, bytecode, args: [account.address] });
console.log(`Deploying: https://testnet.kubscan.com/tx/${hash}`);
const receipt = await reader.waitForTransactionReceipt({ hash });
if (receipt.status !== 'success') throw new Error('Deployment failed');
console.log(`Done. Add this line to .env:\nLEDGER_ADDRESS=${receipt.contractAddress}`);
