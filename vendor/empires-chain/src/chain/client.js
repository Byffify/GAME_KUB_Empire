// Player-side chain client (browser or node). Works with any wallet reduced to {address, sendTx}.
const { ethers } = require("ethers");
const abi = require("./abi.json");
const { rollDie } = require("./events");

/** Wrap an ethers Signer. KUB uses legacy gas, so every tx is type 0 with the chain's gasPrice. */
function fromSigner(signer) {
  return {
    address: signer.address || null,
    async sendTx(req) {
      const { gasPrice } = await signer.provider.getFeeData();
      return signer.sendTransaction({ ...req, type: 0, gasPrice });
    },
    signer,
  };
}
/** KUB Wallet (WalletConnect EthereumProvider) and Privy embedded wallets both expose an EIP-1193 provider. */
async function fromEip1193(eip1193) {
  const w = fromSigner(await new ethers.BrowserProvider(eip1193).getSigner());
  w.address = await w.signer.getAddress();
  return w;
}

/** Turns wallet and revert errors into text a player can read. */
function friendlyError(e) {
  const codes = [e?.code, e?.error?.code, e?.info?.error?.code];
  if (codes.includes(4001) || codes.includes("ACTION_REJECTED")) return "คุณยกเลิกการยืนยันในกระเป๋า";
  if (codes.includes(4100)) return "กระเป๋ายังไม่อนุญาตให้เว็บนี้ทำรายการบนเครือข่ายนี้ กด Connect ใหม่ หรือเปิด MetaMask > Connected sites แล้วเพิ่ม KUB Testnet";
  // ethers wraps wallet/RPC errors as "could not coalesce error"; the useful text is one level down
  const inner = e?.error?.message || e?.info?.error?.message || e?.error?.data?.message;
  const msg = String(inner || e?.reason || e?.shortMessage || e?.message || e);
  if (/insufficient funds/i.test(msg)) return "KUB ในกระเป๋าไม่พอสำหรับค่า gas";
  if (/claimed/.test(msg)) return "กระเป๋านี้รับของเริ่มต้นไปแล้ว";
  if (/no skin/.test(msg)) return "ไม่มีสกินนี้ในร้าน";
  if (/owned/.test(msg)) return "คุณมีสกินนี้แล้ว";
  if (/no kub price/.test(msg)) return "สกินนี้ยังไม่เปิดขายด้วย KUB";
  if (/soulbound/.test(msg)) return "ของชิ้นนี้ผูกกับกระเป๋า โอนไม่ได้";
  if (/no usdt/.test(msg)) return "ร้านยังไม่เปิดขาย USDT";
  if (/burn amount exceeds balance|ERC20InsufficientBalance/.test(msg)) return "CROWN ไม่พอ";
  return "ทำรายการไม่สำเร็จ: " + msg.slice(0, 120);
}
class ChainError extends Error { constructor(e) { super(friendlyError(e)); this.cause = e; this.userRejected = [e?.code, e?.error?.code, e?.info?.error?.code].some((c) => c === 4001 || c === "ACTION_REJECTED"); } }

/**
 * @param {{provider, wallet?, addresses:{empires:string,crown:string,block?:number}, fromBlock?:number}} cfg
 * Log queries start at the deployment block (addresses.block). Scanning from block 0 times out on the public RPC.
 * onStep(label) is called before each wallet confirmation so the UI can say "step 1 of 2".
 */
function createClient({ provider, wallet, addresses, fromBlock = addresses.block ?? 0 }) {
  const iface = new ethers.Interface(abi.Empires);
  const erc20 = new ethers.Interface(abi.ERC20);
  const empires = new ethers.Contract(addresses.empires, abi.Empires, provider);
  const crown = new ethers.Contract(addresses.crown, abi.ERC20, provider);

  async function send(to, iface_, fn, args, onStep, label) {
    onStep?.(label);
    try {
      const tx = await wallet.sendTx({ to, data: iface_.encodeFunctionData(fn, args) });
      const rc = await tx.wait();
      if (rc.status !== 1) throw new Error("reverted");
      return rc;
    } catch (e) { throw new ChainError(e); }
  }

  return {
    empires,
    async status(address = wallet.address) {
      const logs = await empires.queryFilter(empires.filters.ItemMinted(address), fromBlock);
      const items = [];
      for (const l of logs) {
        const { id, kind, variant } = l.args;
        if ((await empires.ownerOf(id).catch(() => null)) === address) items.push({ id: Number(id), kind: Number(kind), variant: Number(variant) });
      }
      return { claimed: await empires.claimed(address), crown: await crown.balanceOf(address), items, wins: Number(await empires.wins(address)), earned: await empires.earned(address) };
    },
    /** Native KUB, fixed price (shown to the player before confirming; no refunds). */
    async buySkinKUB(skin, onStep) {
      const price = await empires.skinPriceKub(skin);
      if (price === 0n) throw new ChainError(new Error("no kub price"));
      if (await empires.owned(wallet.address, skin)) throw new ChainError(new Error("owned"));
      if ((await provider.getBalance(wallet.address)) < price) throw new ChainError(new Error("insufficient funds"));
      onStep?.("buy");
      try {
        const tx = await wallet.sendTx({ to: addresses.empires, data: iface.encodeFunctionData("buySkinKUB", [skin]), value: price });
        const rc = await tx.wait();
        if (rc.status !== 1) throw new Error("reverted");
        return rc;
      } catch (e) { throw new ChainError(e); }
    },
    claimStarter: (nation, onStep) => send(addresses.empires, iface, "claimStarter", [nation], onStep, "claim"),
    async buySkin(skin, onStep) {
      if (await empires.owned(wallet.address, skin)) throw new ChainError(new Error("owned"));
      return send(addresses.empires, iface, "buySkin", [skin], onStep, "buy");
    },
    /** Price for display. Prices are stored in raw token units, so decimals() is only needed to show them. */
    async quoteUsdt(skin) {
      const usdtAddr = await empires.usdt();
      if (usdtAddr === ethers.ZeroAddress) return null;
      const dec = Number(await new ethers.Contract(usdtAddr, abi.ERC20, provider).decimals());
      const raw = await empires.skinPriceUsdt(skin);
      return { raw, decimals: dec, text: ethers.formatUnits(raw, dec) };
    },
    /** Reads the price from chain, checks balance, approves only if needed, waits for each confirmation. */
    async buySkinUSDT(skin, onStep) {
      const usdtAddr = await empires.usdt();
      if (usdtAddr === ethers.ZeroAddress) throw new ChainError(new Error("no usdt"));
      const price = await empires.skinPriceUsdt(skin);
      if (price === 0n) throw new ChainError(new Error("no skin"));
      if (await empires.owned(wallet.address, skin)) throw new ChainError(new Error("owned"));
      const usdt = new ethers.Contract(usdtAddr, abi.ERC20, provider);
      if ((await usdt.balanceOf(wallet.address)) < price) throw new ChainError(new Error("USDT ไม่พอ"));
      const steps = (await usdt.allowance(wallet.address, addresses.empires)) < price ? 2 : 1;
      if (steps === 2) await send(usdtAddr, erc20, "approve", [addresses.empires, price], onStep, "approve");
      return send(addresses.empires, iface, "buySkinUSDT", [skin], onStep, "buy");
    },
    /** Top players by CROWN earned, from MatchStarted + playersOf + earned/wins. */
    async leaderboard({ fromBlock: from = fromBlock, limit = 10 } = {}) {
      const started = await empires.queryFilter(empires.filters.MatchStarted(), from);
      const seen = new Set();
      for (const l of started) for (const p of await empires.playersOf(l.args.matchId)) if (p !== ethers.ZeroAddress) seen.add(p);
      const rows = await Promise.all([...seen].map(async (a) => ({ address: a, earned: await empires.earned(a), wins: Number(await empires.wins(a)) })));
      return rows.sort((x, y) => (y.earned > x.earned ? 1 : y.earned < x.earned ? -1 : 0)).slice(0, limit);
    },
    /**
     * rolls = [{playerIdx, rollNo, value}] from the game's match log.
     * Valid only after settleMatch reveals the seed.
     */
    async verifyDice(matchId, rolls) {
      const id = ethers.id(matchId);
      const [st] = await empires.queryFilter(empires.filters.MatchStarted(id), fromBlock);
      if (!st) return { status: "unknown-match" };
      const [se] = await empires.queryFilter(empires.filters.MatchSettled(id), fromBlock);
      if (!se) return { status: "pending", seedHash: st.args.seedHash };
      const seed = se.args.seed;
      const seedOk = ethers.keccak256(ethers.AbiCoder.defaultAbiCoder().encode(["bytes32"], [seed])) === st.args.seedHash;
      const bad = rolls.filter((r) => rollDie(seed, r.playerIdx, r.rollNo) !== r.value);
      return { status: seedOk && !bad.length ? "verified" : "mismatch", seedOk, checked: rolls.length, mismatches: bad };
    },
  };
}

module.exports = { createClient, fromSigner, fromEip1193, friendlyError, ChainError };
