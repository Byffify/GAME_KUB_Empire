import { matchRecord, FACTION_IDS } from "../src/game/backend.generated.mjs";
import { toEngine, factions } from "../src/game/engine.js";
import { ranking } from "../src/game/voyage.js";

// The ledger schema has its own seat order. Keep wallet, voice and chat data out.
export async function receipt(s) {
  if (!s.over) throw Error("Match still in progress");
  const state = toEngine(s);
  state.winner = factions[ranking(s)[0]];
  state.log = s.chronicle;
  const record = await matchRecord(state);
  return {
    record,
    seatOrder: FACTION_IDS,
    chronicle: state.log,
    chain: { status: "off" },
  };
}
