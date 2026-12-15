import { formatUnits } from "viem";

export const KUB_TESTNET_ID = 25925n;
const crownAddress = "0x9CD63E0d5d634192905E8f9B8C6e2759BD08C919";
const addressPattern = /^0x[0-9a-f]{40}$/i;
const readWord = (value) => {
  if (typeof value !== "string" || !/^0x[0-9a-f]{64}$/i.test(value))
    throw Error("Token did not return a balance");
  return BigInt(value);
};

// crown and chainId come from the server (room.chain); the defaults keep the old Testnet token for offline use.
export async function readWallet(
  provider,
  { connect = false, crown = crownAddress, chainId = KUB_TESTNET_ID } = {},
) {
  if (!provider?.request) return { status: "unavailable" };
  const rpc = async (method, params) =>
    provider.request(params ? { method, params } : { method });
  try {
    const accounts = await rpc(
      connect ? "eth_requestAccounts" : "eth_accounts",
    );
    const address = accounts?.[0];
    if (typeof address !== "string" || !addressPattern.test(address))
      return { status: "disconnected" };
    const chain = await rpc("eth_chainId");
    if (BigInt(chain) !== BigInt(chainId))
      return { status: "wrong-network", address };
    const tokenRead = (data) =>
      rpc("eth_call", [{ to: crown, data }, "latest"]);
    const [native, token] = await Promise.allSettled([
      rpc("eth_getBalance", [address, "latest"]).then((value) => {
        if (typeof value !== "string" || !/^0x[0-9a-f]+$/i.test(value))
          throw Error("Invalid KUB response");
        return formatUnits(BigInt(value), 18);
      }),
      Promise.all([
        tokenRead(
          "0x70a08231" + address.slice(2).toLowerCase().padStart(64, "0"),
        ),
        tokenRead("0x313ce567"),
      ]).then(([value, decimals]) => {
        const places = readWord(decimals);
        if (places > 255n) throw Error("Invalid token decimals");
        return formatUnits(readWord(value), Number(places));
      }),
    ]);
    return {
      status: "connected",
      address,
      kub: native.status === "fulfilled" ? native.value : null,
      crown: token.status === "fulfilled" ? token.value : null,
    };
  } catch (error) {
    return { status: Number(error?.code) === 4001 ? "rejected" : "error" };
  }
}
