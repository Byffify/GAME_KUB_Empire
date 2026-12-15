// Read-only check before a Mainnet deploy or switch. Sends nothing.
//   npx hardhat run scripts/preflight.js --network kubMainnet
const { ethers, network } = require("hardhat");
(async () => {
  const [deployer] = await ethers.getSigners();
  const net = await ethers.provider.getNetwork();
  const fee = await ethers.provider.getFeeData();
  const bal = await ethers.provider.getBalance(deployer.address);
  const relayer = process.env.RELAYER_ADDRESS;
  const rbal = ethers.isAddress(relayer) ? await ethers.provider.getBalance(relayer) : null;
  const rows = [
    ["chain id", String(net.chainId), net.chainId === BigInt(network.config.chainId)],
    ["deployer", deployer.address, true],
    ["deployer balance (KUB)", ethers.formatEther(bal), bal >= ethers.parseEther("0.3")],
    ["relayer", relayer ?? "(unset)", ethers.isAddress(relayer) && relayer !== deployer.address],
    ["relayer balance (KUB)", rbal == null ? "-" : ethers.formatEther(rbal), rbal != null && rbal >= ethers.parseEther("0.2")],
    ["gas price (wei)", String(fee.gasPrice), fee.gasPrice > 0n],
  ];
  for (const [k, v, ok] of rows) console.log((ok ? "OK   " : "FIX  ") + k.padEnd(24) + v);
  const bad = rows.some((r) => !r[2]);
  console.log(bad ? "\nNot ready. Fix the lines marked FIX." : "\nReady to deploy.");
  process.exit(bad ? 1 : 0);
})();
