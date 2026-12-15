// Drives src/shop.js with a throwaway wallet on KUB Testnet: read prices, buy with KUB, see "owned".
// KEY=0x... EMPIRES_ADDRESS=... CROWN_ADDRESS=... EMPIRES_BLOCK=... node tools/shop-smoke.mjs
import { Wallet, JsonRpcProvider } from "ethers";
const rpc = new JsonRpcProvider("https://rpc-testnet.bitkubchain.io");
const wallet = new Wallet(process.env.KEY, rpc);
const ethereum = {
  async request({ method, params = [] }) {
    if (method === "eth_requestAccounts" || method === "eth_accounts") return [wallet.address];
    if (method === "eth_chainId") return "0x6545";
    if (method === "eth_sendTransaction") {
      const { to, data, value, gasPrice } = params[0];
      return (await wallet.sendTransaction({ to, data, value, type: 0, gasPrice })).hash;
    }
    return rpc.send(method, params);
  },
};
globalThis.window = { ethereum, addEventListener() {}, removeEventListener() {}, dispatchEvent() {} };
const { readOwned, buy } = await import("../src/shop.js");
const shop = { empires: process.env.EMPIRES_ADDRESS, crown: process.env.CROWN_ADDRESS, block: Number(process.env.EMPIRES_BLOCK) };
const skin = Number(process.env.SKIN || 1);
console.log("before", await readOwned(shop, 25925, [skin]));
await buy(shop, 25925, skin, "kub");
console.log("after ", await readOwned(shop, 25925, [skin]));
try { await buy(shop, 25925, skin, "kub"); } catch (e) { console.log("second buy:", e.message); }
