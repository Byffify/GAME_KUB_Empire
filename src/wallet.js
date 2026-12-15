// Browser wallet for binding a seat. Injected wallets only: KUB Wallet extension (EIP-6963, rdns com.kubwallet) or MetaMask.
// KUB Wallet on mobile needs WalletConnect, which needs a Reown project id (VITE_WALLETCONNECT_PROJECT_ID). Not wired yet.
const NETWORKS = {
  96: { chainId: "0x60", chainName: "KUB Chain", nativeCurrency: { name: "KUB", symbol: "KUB", decimals: 18 }, rpcUrls: ["https://rpc.bitkubchain.io"], blockExplorerUrls: ["https://www.kubscan.com"] },
  25925: { chainId: "0x6545", chainName: "KUB Testnet", nativeCurrency: { name: "tKUB", symbol: "tKUB", decimals: 18 }, rpcUrls: ["https://rpc-testnet.bitkubchain.io"], blockExplorerUrls: ["https://testnet.kubscan.com"] },
};

export function findProvider() {
  return new Promise((resolve) => {
    const found = [];
    const on = (e) => found.push(e.detail);
    window.addEventListener("eip6963:announceProvider", on);
    window.dispatchEvent(new Event("eip6963:requestProvider"));
    setTimeout(() => {
      window.removeEventListener("eip6963:announceProvider", on);
      const kub = found.find((p) => p.info.rdns === "com.kubwallet");
      resolve((kub ?? found[0])?.provider ?? window.ethereum ?? null);
    }, 150);
  });
}

export async function ensureChain(p, chainId) {
  const net = NETWORKS[chainId];
  if (!net) return;
  if ((await p.request({ method: "eth_chainId" })) === net.chainId) return;
  try {
    await p.request({ method: "wallet_switchEthereumChain", params: [{ chainId: net.chainId }] });
  } catch (e) {
    if (e.code !== 4902) throw e;
    await p.request({ method: "wallet_addEthereumChain", params: [net] });
  }
}

const hex = (text) => "0x" + [...new TextEncoder().encode(text)].map((b) => b.toString(16).padStart(2, "0")).join("");

/** Signs a server message (personal_sign, no gas, not a transaction). Returns { address, signature }. */
export async function signWithWallet(chainId, message) {
  const p = await findProvider();
  if (!p) throw Error("No wallet found. Install KUB Wallet or MetaMask.");
  try {
    const [address] = await p.request({ method: "eth_requestAccounts" });
    await ensureChain(p, chainId);
    await p.request({ method: "eth_requestAccounts" }); // newer wallets grant access per network
    const signature = await p.request({ method: "personal_sign", params: [hex(message), address] });
    return { address, signature };
  } catch (e) {
    if (e.code === 4001) throw Error("You cancelled the signature. Nothing was charged.");
    throw e;
  }
}
