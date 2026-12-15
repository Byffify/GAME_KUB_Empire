// Compiles the contract into src/chain/MatchLedger.json, which the server and tests use.
import { readFileSync, writeFileSync } from 'node:fs';
import solc from 'solc';

const input = {
  language: 'Solidity',
  sources: { 'MatchLedger.sol': { content: readFileSync('contracts/MatchLedger.sol', 'utf8') } },
  settings: {
    optimizer: { enabled: true, runs: 200 },
    evmVersion: 'paris', // no newer opcodes than older EVM chains understand
    outputSelection: { '*': { '*': ['abi', 'evm.bytecode.object'] } },
  },
};
const output = JSON.parse(solc.compile(JSON.stringify(input)));
for (const problem of output.errors ?? []) console.log(problem.formattedMessage);
const contract = output.contracts?.['MatchLedger.sol']?.MatchLedger;
if (!contract) process.exit(1);
const artifact = { abi: contract.abi, bytecode: `0x${contract.evm.bytecode.object}` };
writeFileSync('src/chain/MatchLedger.json', `${JSON.stringify(artifact, null, 2)}\n`);
console.log('Wrote src/chain/MatchLedger.json');
