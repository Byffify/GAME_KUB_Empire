require("dotenv").config({ path: process.env.ENV_FILE || ".env" });
require("@nomicfoundation/hardhat-chai-matchers");
require("@nomicfoundation/hardhat-ethers");

const accounts = process.env.DEPLOYER_KEY ? [process.env.DEPLOYER_KEY] : [];
module.exports = {
  solidity: { version: "0.8.24", settings: { evmVersion: "istanbul", optimizer: { enabled: true, runs: 200 } } },
  networks: {
    kubTestnet: { url: process.env.KUB_TESTNET_RPC || "", chainId: 25925, accounts },
    kubMainnet: { url: process.env.KUB_MAINNET_RPC || "https://rpc.bitkubchain.io", chainId: 96, accounts },
  },
};
