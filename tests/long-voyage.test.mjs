import test from "node:test";
import assert from "node:assert/strict";
import { command, end, fresh } from "../src/game/voyage.js";

const item = (key, quantity = 1) => ({ key, quantity });
test("bundle trades reject stale cargo without transferring any line", () => {
  const state = fresh();
  state.cargo[0] = [3, 2, 2, 1, 0];
  state.cargo[1] = [3, 2, 1, 1, 0];
  const giveItems = [item(0, 2), item(2)],
    takeItems = [item(1), item(3)];
  command(state, 0, { type: "trade", to: 1, giveItems, takeItems });
  const { id } = state.deals[0];
  state.cargo[1][3] = 0;
  const before = structuredClone(state.cargo);
  assert.throws(
    () => command(state, 1, { type: "accept", deal: id }),
    /short on Spice/,
  );
  assert.deepEqual(state.cargo, before);
  assert.equal(state.deals[0].id, id);
  state.cargo[1][3] = 1;
  command(state, 1, { type: "accept", deal: id });
  assert.deepEqual(state.cargo[0], [1, 3, 1, 2, 0]);
  assert.deepEqual(state.cargo[1], [5, 1, 2, 0, 0]);
  assert.equal(state.deals.length, 0);
});

test("bundle counters replace the previous offer and can include spell cards", () => {
  const state = fresh();
  command(state, 0, {
    type: "trade",
    to: 1,
    giveItems: [item(0), item("Builder")],
    takeItems: [item(1)],
  });
  const { id } = state.deals[0];
  command(state, 1, {
    type: "trade",
    to: 0,
    giveItems: [item(1)],
    takeItems: [item(0, 2), item("Builder")],
  });
  assert.throws(
    () => command(state, 1, { type: "accept", deal: id }),
    /expired/,
  );
  command(state, 0, { type: "accept", deal: state.deals[0].id });
  assert.deepEqual(state.hands[0], []);
  assert.deepEqual(state.hands[1], ["Builder", "Builder"]);
});

test("Long Voyage schedules four round events and preserves Classic rules", () => {
  const game = fresh(0, { long: true, spread: true });
  assert.equal(game.goal, 10);
  assert.equal(game.limit, 15);
  for (let i = 0; i < 60; i++) {
    game.dice = [2, 3];
    end(game);
  }
  assert.deepEqual(
    game.worldEvents.map((event) => event.round),
    [3, 6, 9, 12],
  );
  assert.equal(game.worldEvents[1].until, 6);
  assert.equal(game.over, true);
  assert.equal(game.round, 15);
  const classic = fresh();
  assert.equal(classic.goal, 8);
  assert.equal(classic.limit, 10);
});
test("short modes announce the early supply event and grant each seat one Timber", () => {
  for (const quick of [false, true]) {
    const state = fresh(0, { quick });
    for (let i = 0; i < 3; i++) {
      state.dice = [2, 3];
      end(state);
    }
    const before = state.cargo.map((row) => row[0]);
    state.dice = [2, 3];
    end(state);
    assert.equal(state.worldEvent.round, 2);
    assert.equal(state.worldEvent.title, "Supply ships arrive");
    // First seat also receives the ordinary start-of-turn cargo.
    assert.deepEqual(
      state.cargo.map((row) => row[0]),
      before.map((n, i) => n + (i === 0 ? 2 : 1)),
    );
  }
});
