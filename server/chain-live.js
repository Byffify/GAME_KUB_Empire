// Server-side bridge to KUB. Off unless KUB_RPC, RELAYER_KEY and EMPIRES_ADDRESS are set, so dev and tests behave as before.
// The game never waits for a transaction: events go into a queue and the room reads the status on each poll.
import { localDiceSource } from "./chain-match.js";
import { setEventSink, allSkins } from "../src/game/chain-data.js";

const EXPLORER = process.env.KUB_EXPLORER || "https://testnet.kubscan.com";

/**
 * @param sdk        the vendored empires-chain SDK (chainDiceSource)
 * @param makeChain  ({ onConfirmed, onFailed }) => chain queue with startMatch / emit / endMatch
 */
export function createLive(sdk, makeChain, { explorer = EXPLORER, auth = null, reader = null, shop = null, chainId = Number(process.env.KUB_CHAIN_ID || 25925) } = {}) {
  const matches = new Map(); // game.matchId -> { txs, failed, settle, settleHash, ended }
  const byChainId = new Map(); // hashed id used on chain -> game.matchId
  const chain = makeChain({
    onConfirmed: ({ job, hash, matchId }) => {
      const m = matches.get(byChainId.get(matchId));
      if (!m) return;
      m.txs.push({ job, hash });
      if (job === "settleMatch") m.settleHash = hash;
    },
    onFailed: ({ job, matchId, error }) => {
      const m = matches.get(byChainId.get(matchId));
      if (m) m.failed.push({ job, message: String(error?.shortMessage || error?.message || error).slice(0, 200) });
    },
  });
  let board = null, priced = null;
  const safe = (fn) => { try { return fn(); } catch (e) { console.error("chain:", e.message); } };

  return {
    enabled: true,
    explorer,
    shop, // { empires, crown, block } for the browser, so the wallet can buy skins
    /** Top players by CROWN earned. Cached, because every viewer would otherwise scan the logs. */
    async leaderboard() {
      if (!reader) throw Error("Leaderboard is offline");
      if (!board || Date.now() - board.at > 30000) {
        const rows = await reader.leaderboard({ limit: 10 });
        board = { at: Date.now(), rows: rows.map((r) => ({ address: r.address, earned: String(r.earned), wins: r.wins })) };
      }
      return board.rows;
    },
    /** Does this wallet own the skin on chain? Skins are soulbound, so a yes cannot be undone. */
    async owns(address, skin) {
      if (!reader) throw Error("Skins are offline");
      return Boolean(await reader.empires.owned(address, skin));
    },
    /** Skin prices straight from the contract (cached), so the store can show them before a wallet connects. */
    async store() {
      if (!reader || !shop) throw Error("Store is offline");
      if (!priced || Date.now() - priced.at > 60000) {
        const e = reader.empires;
        const prices = {};
        await Promise.all(allSkins.map(async ({ id }) => {
          const [crown, kub] = await Promise.all([e.skinPriceCrown(id), e.skinPriceKub(id)]);
          if (crown > 0n && kub > 0n) prices[id] = { crown: String(crown), kub: String(kub) }; // unpriced skins are not on sale yet
        }));
        priced = { at: Date.now(), prices };
      }
      return { chainId, crown: process.env.CROWN_ADDRESS || null, shop, prices: priced.prices };
    },
    chainId,
    crown: process.env.CROWN_ADDRESS || null,
    auth, // challenge / verify / release, or null when wallets are not offered
    /** Same shape as localDiceSource, so startAudit takes it unchanged. */
    diceSource: () => sdk.chainDiceSource(),
    /**
     * Commit the match on chain and start recording live events.
     * players: chain-order addresses or null per seat (bots, free seats, unbound wallets).
     */
    start(game, source, players = [null, null, null, null]) {
      const m = { txs: [], failed: [], settle: null, settleHash: null, ended: false };
      matches.set(game.matchId, m);
      safe(() => {
        const { matchId } = chain.startMatch(game.matchId, players, { humans: game.humans.length, seed: source.reveal });
        byChainId.set(matchId, game.matchId);
      });
      setEventSink(game, (ev) => safe(() => chain.emit(game.matchId, ev)));
    },
    /** Idempotent. Waits for the queue to drain, then reveals the seed. Never throws into the room. */
    finish(game, receipt) {
      const m = matches.get(game.matchId);
      if (!m || m.ended || !receipt?.audit) return;
      m.ended = true;
      const { vp, winner, rounds, finished, uniqueHolder, chronicleHash } = receipt.audit.end;
      m.settle = chain
        .endMatch(game.matchId, { vp, winner, rounds, finished, uniqueHolder, chronicleHash })
        .catch((e) => m.failed.push({ job: "settleMatch", message: String(e?.shortMessage || e?.message || e).slice(0, 200) }));
    },
    /** receipt.chain for the result screen: status off | pending | confirmed | failed, hash = settleMatch tx. */
    status(matchId) {
      const m = matches.get(matchId);
      if (!m) return { status: "off" };
      const status = m.failed.length ? "failed" : m.settleHash ? "confirmed" : "pending";
      return { status, hash: m.settleHash, txs: m.txs, failed: m.failed, explorer };
    },
  };
}

/** Loads the SDK and the relayer only when configured. Returns null when chain recording is off. */
export async function chainFromEnv(env = process.env) {
  const { KUB_RPC, RELAYER_KEY, EMPIRES_ADDRESS } = env;
  if (!KUB_RPC || !RELAYER_KEY || !EMPIRES_ADDRESS) return null;
  const sdk = await import("../vendor/empires-chain/sdk/index.js");
  const { JsonRpcProvider } = await import("ethers");
  const provider = new JsonRpcProvider(KUB_RPC);
  const auth = sdk.createAuth({ provider });
  const addresses = { empires: EMPIRES_ADDRESS, crown: env.CROWN_ADDRESS, block: Number(env.EMPIRES_BLOCK || 0) };
  const reader = env.CROWN_ADDRESS ? sdk.createClient({ provider, wallet: { address: null }, addresses }) : null;
  return createLive(
    sdk,
    (cb) => sdk.createRelayerChain({ RPC: KUB_RPC, RELAYER_KEY, EMPIRES: EMPIRES_ADDRESS }, { ...cb, gapMs: 500, retryMs: 3000 }),
    { auth, reader, shop: reader ? addresses : null },
  );
}

export const diceFor = (live) => (live ? live.diceSource() : localDiceSource());
