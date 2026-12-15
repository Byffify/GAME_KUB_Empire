import assert from "node:assert/strict";
import test from "node:test";
import { createHash } from "node:crypto";
import example from "../docs/examples/empires-match.v1.json" with { type: "json" };
import { cities } from "../src/game/map/board.mjs";
import { cityIds, skins } from "../src/game/chain-data.js";
import {
  auditedRoll,
  localDiceSource,
  localDie,
  markSeat,
  startAudit,
} from "../server/chain-match.js";
import { receipt } from "../server/finish.js";
import { bindDice } from "../src/game/engine.js";
import { command, fresh } from "../src/game/voyage.js";
import { privateView } from "../src/game/systems.js";

test("the chain registry covers the board, with distinct skin and city IDs", () => {
  assert.deepEqual(Object.keys(cityIds).sort(), [...cities].sort());
  assert.equal(new Set(Object.values(cityIds)).size, 18);
  assert.equal(new Set(skins.map((s) => s.id)).size, 12);
});

test("fixture uses actual voyage events, seat IDs, eligibility, and committed dice", async () => {
  const s = fresh(0, { spread: true });
  s.matchId = example.matchId;
  s.humans = [0, 1, 2];
  const seed = Buffer.from(example.dice.seed.slice(2), "hex");
  startAudit(s, localDiceSource(seed));
  bindDice(s, (p, source) => auditedRoll(s, p, source));
  s.cargo[0] = [6, 6, 4, 3, 6];
  command(s, 0, { type: "roll" });
  command(s, 0, { type: "route", id: "caribbean--brazil" });
  command(s, 0, { type: "deliver", id: "caribbean" });
  command(s, 0, { type: "craft", id: "Doubloon" });
  assert.throws(
    () => command(s, 0, { type: "craft", id: "Doubloon" }),
    /Already claimed/,
  );
  s.ports.caribbean = 1;
  s.vp[1]++;
  command(s, 0, { type: "attack", id: "caribbean" });
  markSeat(s, 2, "replaced");
  const view = privateView(s, 0);
  assert.equal(view.rolls, undefined);
  assert.ok(!JSON.stringify(view).includes(example.dice.seed));
  s.over = true;
  const { audit, chain } = await receipt(s, [0, 1, 2]);
  assert.equal(chain.status, "off");
  assert.deepEqual(audit, example);
  assert.equal(
    audit.start.seedHash,
    "0x" + createHash("sha256").update(seed).digest("hex"),
  );
  for (const { playerIdx, rollNo, value } of audit.dice.rolls)
    assert.equal(localDie(seed, playerIdx, rollNo), value);
  assert.deepEqual(audit.end.finished, [false, true, true, false]);
});
