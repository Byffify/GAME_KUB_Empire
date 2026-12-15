import { auditReceipt } from "./chain-match.js";
import { matchRecord, FACTION_IDS } from "../src/game/backend.generated.mjs";
import { toEngine, factions } from "../src/game/engine.js";
import { ranking } from "../src/game/voyage.js";

// The ledger schema has its own seat order. Keep wallet, voice and chat data out.
export async function receipt(s, presentAtEnd) {
  if (!s.over) throw Error("Match still in progress");
  const state = toEngine(s);
  const winner = ranking(s)[0];
  state.winner = factions[winner];
  state.log = s.chronicle;
  const record = await matchRecord(state);
  return {
    record,
    seatOrder: FACTION_IDS,
    chronicle: state.log,
    audit: auditReceipt(s, winner, record.chronicleHash, presentAtEnd),
    chain: { status: "off" },
  };
}
