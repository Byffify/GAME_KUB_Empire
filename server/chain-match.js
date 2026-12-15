import { createHash, createHmac, randomBytes } from "node:crypto";
import {
  chainSeatByGameSeat,
  inChainOrder,
  uniqueGoods,
} from "../src/game/chain-data.js";

const diceByGame = new WeakMap();
export const localDiceVersion = "local-hmac-sha256-v1";
export function localDiceSource(seed = randomBytes(32)) {
  const bytes = Buffer.from(seed);
  const reveal = "0x" + bytes.toString("hex");
  return {
    reveal,
    algorithm: localDiceVersion,
    seedHash: "0x" + createHash("sha256").update(bytes).digest("hex"),
    roll: (playerIdx, rollNo) => localDie(bytes, playerIdx, rollNo),
  };
}
export function startAudit(game, source = localDiceSource()) {
  diceByGame.set(game, source);
  game.diceCommitment = {
    algorithm: source.algorithm,
    seedHash: source.seedHash,
  };
  game.auditSeats = [0, 1, 2, 3].map((i) => ({
    human: game.humans.includes(i),
    left: false,
    replaced: false,
    skinId: null,
  }));
  game.rolls = [];
}
export function markSeat(game, index, field) {
  const seat = game?.auditSeats?.[index];
  if (!game?.over && seat?.human) seat[field] = true;
}
export function localDie(seed, playerIdx, rollNo) {
  const bytes = createHmac("sha256", seed)
    .update(playerIdx + ":" + rollNo)
    .digest();
  return (bytes.readUInt32BE() % 6) + 1;
}
const counters = new WeakMap();
export function auditedRoll(game, index, source = "turn") {
  const sourceDice = diceByGame.get(game);
  if (!sourceDice) throw Error("Match dice are not initialized");
  const playerIdx = chainSeatByGameSeat[index];
  if (!counters.has(game)) counters.set(game, [0, 0, 0, 0]);
  const counts = counters.get(game);
  const rollNo = counts[playerIdx];
  const value = sourceDice.roll(playerIdx, rollNo);
  if (!Number.isInteger(value) || value < 1 || value > 6)
    throw Error("Dice source returned an invalid face");
  counts[playerIdx]++;

  game.rolls.push({ playerIdx, rollNo, value, round: game.round, source });
  return (value - 0.5) / 6;
}
export function auditReceipt(game, winner, chronicleHash, presentAtEnd) {
  if (!game.diceCommitment) return undefined;
  const uniqueHolder = Array(4).fill(255);
  for (const [key, good] of Object.entries(uniqueGoods))
    uniqueHolder[good.id] = chainSeatByGameSeat[game.relics[key]?.owner] ?? 255;
  return {
    schemaVersion: 1,
    matchId: game.matchId,
    start: {
      players: [null, null, null, null],
      humans: game.humans.length,
      seedHash: game.diceCommitment.seedHash,
    },
    events: game.matchEvents,
    seats: inChainOrder(game.auditSeats).map(({ human, left, replaced }) => ({
      human,
      left,
      replaced,
    })),
    dice: {
      algorithm: game.diceCommitment.algorithm,
      seed: diceByGame.get(game).reveal,
      rolls: game.rolls,
    },
    end: {
      vp: inChainOrder(game.vp),
      winner: chainSeatByGameSeat[winner],
      rounds: game.round,
      finished: inChainOrder(
        game.auditSeats.map(
          (s, i) =>
            s.human &&
            !s.left &&
            !s.replaced &&
            (!presentAtEnd || presentAtEnd.includes(i)),
        ),
      ),
      uniqueHolder,
      chronicleHash,
    },
  };
}
