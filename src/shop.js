// Skin purchases from the browser. Reads and writes go through the player's wallet, so the page needs no RPC access.
import { BrowserProvider } from "ethers";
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

/** Which of these skins the connected wallet owns. Needs a wallet that is already connected on the right network. */
export async function readOwned(shop, chainId, ids) {
  const { client, address } = await open(shop, chainId);
  const flags = await Promise.all(ids.map((id) => client.empires.owned(address, id)));
  return { address, owned: Object.fromEntries(ids.map((id, i) => [id, flags[i]])) };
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
