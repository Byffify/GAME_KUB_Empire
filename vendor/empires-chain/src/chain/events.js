// Server-side chain queue. The game calls emit()/startMatch()/endMatch() and never awaits a tx.
const { ethers } = require("ethers");

const KIND = { Delivery: 0, UniqueBuilt: 1, CityCaptured: 2 };
const coder = ethers.AbiCoder.defaultAbiCoder();

const newSeed = () => ethers.hexlify(ethers.randomBytes(32));
/** keccak256(abi.encode(bytes32 seed)). The contract checks the revealed seed against this. */
const seedHashOf = (seed) => ethers.keccak256(coder.encode(["bytes32"], [seed]));
/**
 * Drop-in dice source for the game server (same shape as localDiceSource):
 * { reveal, algorithm, seedHash, roll(playerIdx, rollNo) }. Pass the same seed to startMatch({ seed }).
 */
function chainDiceSource(seed = newSeed()) {
  return { reveal: seed, algorithm: "keccak-abi-v1", seedHash: seedHashOf(seed), roll: (playerIdx, rollNo) => rollDie(seed, playerIdx, rollNo) };
}

/** Deterministic die from the match seed. Same formula is used by the Verify dice button. */
function rollDie(seed, playerIdx, rollNo) {
  const h = ethers.keccak256(coder.encode(["bytes32", "uint8", "uint32"], [seed, playerIdx, rollNo]));
  return Number(BigInt(h) % 6n) + 1;
}

/**
 * @param {import("ethers").Contract} empires  Contract connected to the relayer signer
 * @param {{onConfirmed?:Function,onFailed?:Function,retries?:number,retryMs?:number,gapMs?:number}} [opt]
 */
function createChain(empires, opt = {}) {
  const { onConfirmed = () => {}, onFailed = () => {}, retries = 4, retryMs = 2000, gapMs = 0 } = opt;
  const matches = new Map(); // matchId -> { seed, seq, players }
  const jobs = [];
  let running = false;
  let idleWaiters = [];
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

  async function pump() {
    if (running) return;
    running = true;
    while (jobs.length) {
      const job = jobs.shift();
      for (let attempt = 0; ; attempt++) {
        try {
          const tx = await job.send();
          const rc = await tx.wait();
          onConfirmed({ job: job.label, hash: tx.hash, matchId: job.matchId, seq: job.seq, receipt: rc });
          job.done?.(null, tx.hash);
          break;
        } catch (e) {
          if (attempt >= retries) { onFailed({ job: job.label, matchId: job.matchId, seq: job.seq, error: e }); job.done?.(e); break; }
          await sleep(retryMs * (attempt + 1));
        }
      }
      if (gapMs) await sleep(gapMs);
    }
    running = false;
    idleWaiters.splice(0).forEach((r) => r());
  }
  const push = (job) => { jobs.push(job); pump(); };
  const idle = () => (!running && !jobs.length ? Promise.resolve() : new Promise((r) => idleWaiters.push(r)));

  return {
    idle,
    /**
     * players: address|null x4 (null = bot or a human without a wallet).
     * humans: real human seats incl. wallet-less ones (default = seats with a wallet). Payout needs humans >= 2.
     * Returns the seed hash only; the seed stays server-side.
     */
    startMatch(matchId, players, { humans, seed = newSeed() } = {}) {
      const id = ethers.id(matchId);
      const addrs = players.map((p) => p || ethers.ZeroAddress);
      humans ??= addrs.filter((a) => a !== ethers.ZeroAddress).length;
      matches.set(id, { seed, seq: 0, players: addrs });
      const seedHash = seedHashOf(seed);
      push({ label: "startMatch", matchId: id, send: () => empires.startMatch(id, matches.get(id).players, humans, seedHash) });
      return { matchId: id, seedHash };
    },
    /** Fire and forget. ev = {kind, player: address|index, a, b, round}. */
    emit(matchId, ev) {
      const id = ethers.id(matchId);
      const m = matches.get(id);
      if (!m) throw new Error("unknown match");
      const idx = typeof ev.player === "number" ? ev.player : m.players.findIndex((p) => p.toLowerCase() === String(ev.player).toLowerCase());
      if (idx < 0) throw new Error("player not in match");
      const seq = ++m.seq;
      const a = ev.a ?? 0, b = ev.b ?? 0, round = ev.round ?? 0;
      push({ label: ev.kind, matchId: id, seq, send: () => empires.recordEvent(id, seq, KIND[ev.kind], idx, a, b, round) });
      return seq;
    },
    /** Waits for the queue to drain, then reveals the seed. */
    /** finished: bool x4, false for seats that left early (default all true). */
    async endMatch(matchId, { vp, winner, uniqueHolder = [255, 255, 255, 255], chronicleHash = ethers.ZeroHash, rounds = 10, finished = [true, true, true, true] }) {
      const mask = finished.reduce((a, f, i) => a | (f ? 1 << i : 0), 0);
      const id = ethers.id(matchId);
      const m = matches.get(id);
      if (!m) throw new Error("unknown match");
      await idle();
      return new Promise((resolve, reject) => {
        push({
          label: "settleMatch", matchId: id,
          send: () => empires.settleMatch(id, vp, winner, uniqueHolder, m.seed, chronicleHash, rounds, mask),
          done: (err, hash) => (err ? reject(err) : resolve(hash)),
        });
      });
    },
    seedOf: (matchId) => matches.get(ethers.id(matchId))?.seed,
  };
}

module.exports = { createChain, rollDie, chainDiceSource, seedHashOf, newSeed, KIND };
