// npx hardhat run scripts/deploy.js --network kubTestnet
// Mainnet also needs CONFIRM_MAINNET=yes, because it spends real KUB.
const fs = require("fs");
const { ethers, network } = require("hardhat");

// Character skins are nation*10 + style (1-33). Ship skins are the same numbers + 100 (101-133).
const CHARACTERS = [1, 2, 3, 11, 12, 13, 21, 22, 23, 31, 32, 33];
const SKINS = [...CHARACTERS, ...CHARACTERS.map((id) => id + 100)];

async function main() {
  const [deployer] = await ethers.getSigners();
  const relayer = process.env.RELAYER_ADDRESS || (network.name === "hardhat" ? (await ethers.getSigners())[1].address : "");
  if (!ethers.isAddress(relayer)) throw new Error("set RELAYER_ADDRESS in .env");
  if (relayer === deployer.address) console.warn("warning: relayer == deployer");
  if (network.config.chainId === 96) {
    // Guards for real money: an explicit yes, a separate relayer, and enough KUB for the whole run.
    if (process.env.CONFIRM_MAINNET !== "yes") throw new Error("Mainnet spends real KUB. Set CONFIRM_MAINNET=yes to continue.");
    if (relayer === deployer.address) throw new Error("On Mainnet the relayer must be a different wallet from the deployer.");
    if ((await ethers.provider.getBalance(deployer.address)) < ethers.parseEther(process.env.MIN_DEPLOY_KUB || "0.3")) throw new Error("Deployer balance is below MIN_DEPLOY_KUB (default 0.3).");
  }

  // KUB uses legacy gas: send every tx as type 0 with the chain's gasPrice
  const fee = await ethers.provider.getFeeData();
  const ov = { type: 0, gasPrice: fee.gasPrice };
  const bal = await ethers.provider.getBalance(deployer.address);
  console.log(`network ${network.name} | deployer ${deployer.address} | balance ${ethers.formatEther(bal)} | gasPrice ${fee.gasPrice}`);

  const crown = await (await ethers.getContractFactory("Crown")).deploy(ov);
  await crown.waitForDeployment();
  console.log("Crown   ", crown.target);

  const empires = await (await ethers.getContractFactory("Empires")).deploy(crown.target, relayer, ov);
  await empires.waitForDeployment();
  console.log("Empires ", empires.target);

  await (await crown.setGame(empires.target, ov)).wait();
  // Skin ids from the game's table (nation*10 + style): 50 CROWN or 0.01 KUB, same item either way.
  // USDT price stays 0 until the organizers announce the USDT address and decimals.
  for (const skin of SKINS) {
    await (await empires.setSkinPrice(skin, ethers.parseEther("50"), 0, ov)).wait();
    await (await empires.setSkinKub(skin, ethers.parseEther("0.01"), ov)).wait();
  }
  for (const skin of SKINS) {
    if ((await empires.skinPriceCrown(skin)) !== ethers.parseEther("50") || (await empires.skinPriceKub(skin)) !== ethers.parseEther("0.01"))
      throw new Error("skin price not set for " + skin);
  }
  console.log("skins priced:", SKINS.join(","));

  if ((await crown.game()) !== empires.target) throw new Error("setGame failed");

  fs.mkdirSync("deployments", { recursive: true });
  const out = { network: network.name, chainId: Number(network.config.chainId), crown: crown.target, empires: empires.target, relayer, admin: deployer.address, block: await ethers.provider.getBlockNumber() };
  fs.writeFileSync(`deployments/${network.name}.json`, JSON.stringify(out, null, 2));
  console.log("saved deployments/" + network.name + ".json");
}
main().catch((e) => { console.error(e); process.exit(1); });
