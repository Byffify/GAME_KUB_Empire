// Server (PartyKit) side: builds the chain queue from env. Key never leaves the server.
const { ethers } = require("ethers");
const abi = require("./abi.json");
const { createChain } = require("./events");

/** env: { RPC, RELAYER_KEY, EMPIRES } */
function createRelayerChain(env, opt) {
  const provider = new ethers.JsonRpcProvider(env.RPC, undefined, { batchMaxCount: 1 });
  const signer = new ethers.Wallet(env.RELAYER_KEY, provider);
  const empires = new ethers.Contract(env.EMPIRES, abi.Empires, signer);
  return createChain(empires, opt);
}
module.exports = { createRelayerChain };
