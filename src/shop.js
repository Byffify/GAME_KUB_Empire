// Skin purchases from the browser. Reads and writes go through the player's wallet, so the page needs no RPC access.
import { BrowserProvider, Contract, formatEther } from "ethers";
import { createClient, fromEip1193, friendlyError } from "../vendor/empires-chain/src/chain/client.js";
import { findProvider, ensureChain } from "./wallet.js";

/** @param shop { empires, crown, block } from room.chain.shop */
async function open(shop, chainId) {
  const p = await findProvider();
  if (!p) throw Error("No wallet found. Install KUB Wallet or MetaMask.");
  await p.request({ method: "eth_requestAccounts" });
  await ensureChain(p, chainId);
  const wallet = await fromEip1193(p);
  const provider = new BrowserProvider(p);
  const client = createClient({ provider, wallet, addresses: shop });
  return { client, provider, address: wallet.address };
}

/** What the player sees for one skin: prices, whether they own it, and their balances. */
export async function readOffer(shop, chainId, skin) {
  const { client, provider, address } = await open(shop, chainId);
  const token = new Contract(shop.crown, ["function balanceOf(address) view returns (uint256)"], provider);
  const e = client.empires;
  const [crownPrice, kubPrice, owned, crown] = await Promise.all([
    e.skinPriceCrown(skin),
    e.skinPriceKub(skin),
    e.owned(address, skin),
    token.balanceOf(address),
  ]);
  return { skin, owned, crown: formatEther(crown), crownPrice: formatEther(crownPrice), kubPrice: formatEther(kubPrice) };
}

export async function buy(shop, chainId, skin, currency) {
  const { client } = await open(shop, chainId);
  try {
    const tx = currency === "kub" ? await client.buySkinKUB(skin) : await client.buySkin(skin);
    return tx;
  } catch (e) {
    throw Error(friendlyError(e));
  }
}
