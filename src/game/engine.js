import { chainCity, chainSeatByGameSeat, matchEvent } from "./chain-data.js";
// Translate at the action boundary. Only the voyage state persists between commands.
import {
  createGame,
  applyAction,
  FACTIONS,
  FACTION_IDS,
  RESOURCE_TYPES,
  NODE_DEFS,
  COSTS,
  BANK_RATE,
  YIELD,
  canDeliverTo,
} from "./backend.generated.mjs";
import { lanesFor, spread, cityId, nodeId } from "./map/board.mjs";
export const factions = ["portugal", "england", "spain", "netherlands"];
export const goods = ["Timber", "Silver", "Sugar", "Spice", "Gold"];
export const nations = factions.map((f) => FACTIONS[f].name);
export const homes = factions.map((f) => cityId(FACTIONS[f].home));
export const vector = (r) => goods.map((k) => r[k] ?? 0);
export const bankRate = (p) => BANK_RATE[factions[p]];
export const price = (action) => vector(COSTS[action]);
// GDD: no production at home, 12 produces and draws, max two cities per roll.
export const production = Object.fromEntries(
  NODE_DEFS.filter((n) => n.resource && !homes.includes(cityId(n.id))).map(
    (n) => [
      cityId(n.id),
      [goods.indexOf(n.resource), n.id === "goldcoast" ? 12 : n.diceNumber],
    ],
  ),
);
if (
  RESOURCE_TYPES.some((t) => !goods.includes(t)) ||
  FACTION_IDS.some((f) => !factions.includes(f)) ||
  YIELD.port !== 2 ||
  YIELD.colony !== 4
)
  throw Error("Backend schema changed, review voyage adapter");
const frontierHomes = factions.map((f) => cityId(spread.starts[f]));
export const homesFor = (s) => (s?.spread ? frontierHomes : homes);
// Keep each dice total on at most two ports, including the four homes.
const worldDice = {
  seville: 3,
  goldcoast: 12,
  spiceislands: 4,
  ceylon: 11,
  potosi: 3,
};
export const productionFor = (s) =>
  s?.spread
    ? Object.fromEntries(
        spread.nodes
          .filter((n) => n.resource)
          .map((n) => [
            cityId(n.id),
            [goods.indexOf(n.resource), worldDice[n.id] ?? n.diceNumber],
          ]),
      )
    : production;
const base = createGame({ id: "template", rng: () => 0 });
export function toEngine(s, order) {
  const state = structuredClone(base);
  Object.assign(state, {
    id: s.matchId || "solo",
    phase: s.over ? "ended" : s.dice.length ? "action" : "roll",
    turnOrder: factions.slice(),
    turnIndex: s.turn,
    lastRoll: s.dice.length ? s.dice : null,
    round: s.round,
    deadline: s.deadline,
    log: [],
    order: null,
    routesBuiltThisTurn: s.built,
    attackedThisTurn: s.conflict,
    ceasefireRounds: Number(s.calm === s.round),
  });
  if (order) {
    const [dest, a, b] = order;
    state.order = {
      destination: nodeId(dest),
      vp: 2,
      needs: { [goods[a]]: 2, [goods[b]]: 1 },
      roundsLeft: s.left,
    };
  }
  for (const [p, f] of factions.entries()) {
    Object.assign(state.players[f], {
      vp: s.vp[p],
      deliveryVp: 2 * s.delivered[p],
      resources: Object.fromEntries(
        goods.map((name, i) => [name, s.cargo[p][i]]),
      ),
      isBot: !s.humans?.includes(p),
    });
  }
  for (const n of Object.values(state.nodes)) {
    const key = cityId(n.id),
      prod = s.production[key];
    n.owner = factions[s.ports[key]] ?? null;
    n.building = !n.owner
      ? null
      : homesFor(s).includes(key)
        ? "home"
        : s.colonies[key]
          ? "colony"
          : "port";
    n.resource = prod ? goods[prod[0]] : null;
    n.diceNumber = prod?.[1] ?? null;
    n.discoveredBy = factions[s.discoveredBy?.[key]] ?? null;
  }
  if (s.spread)
    state.lanes = Object.fromEntries(spread.lanes.map((l) => [l.id, { ...l }]));
  for (const l of lanesFor(s)) {
    const lane = state.lanes[l.backendId];
    lane.owner = factions[s.edges[l.id]] ?? null;
    lane.stormRounds = Number(s.blocks[l.id] >= s.round);
  }
  return state;
}
const diceSources = new WeakMap();
export function bindDice(state, source) {
  diceSources.set(state, source);
}
function run(state, action, p, rng) {
  const res = applyAction(state, action, factions[p], rng);
  if (!res.ok) throw Error(res.error);
  return res.state;
}
export function rollEngine(s) {
  const source = diceSources.get(s);
  const state = run(
    toEngine(s),
    { type: "ROLL" },
    s.turn,
    source ? () => source(s.turn, "turn") : undefined,
  );
  // The shared engine gives double GDD yield and double national bonuses.
  for (const [p, f] of factions.entries())
    for (const [i, n] of vector(state.players[f].resources).entries())
      // A home produces one unit, ordinary ports use the voyage half-rate.
      s.cargo[p][i] += Math.ceil((n - s.cargo[p][i]) / 2);
  return state.lastRoll;
}
export function delivers(s, dest) {
  return canDeliverTo(toEngine(s), factions[s.turn], nodeId(dest));
}
export function attackOrigin(s, id) {
  for (const l of lanesFor(s)) {
    const adjacent = id === l.from ? l.to : id === l.to ? l.from : null;
    if (
      adjacent &&
      s.ports[adjacent] === s.turn &&
      !(s.blocks[l.id] >= s.round)
    )
      return adjacent;
  }
}
export function applyCore(s, kind, id, order) {
  const p = s.turn;
  const action =
    kind === "deliver"
      ? { type: "DELIVER" }
      : kind === "attack"
        ? {
            type: "ATTACK",
            from: nodeId(attackOrigin(s, id)),
            target: nodeId(id),
          }
        : {
            type: kind === "port" ? "BUILD_PORT" : "UPGRADE",
            nodeId: nodeId(id),
          };
  const view = toEngine(s, order);
  const source = kind === "attack" && diceSources.get(s);
  const defender = s.ports[id];
  let die = 0;
  const state = run(
    view,
    action,
    p,
    source
      ? () => (die++ === 0 ? source(p, "attack") : source(defender, "defense"))
      : undefined,
  );
  s.cargo[p] = vector(state.players[factions[p]].resources);
  // Use score deltas: unique-item points and the short victory limit live in the GDD layer.
  if (kind === "deliver") {
    s.delivered[p]++;
    const vp =
      state.players[factions[p]].deliveryVp -
      view.players[factions[p]].deliveryVp;
    s.vp[p] += vp;
    matchEvent(s, "Delivery", p, chainCity(order[0]), vp);
  } else {
    const n = state.nodes[nodeId(id)],
      before = s.ports[id],
      after = factions.indexOf(n.owner);
    if (before !== after) {
      if (before != null) s.vp[before]--;
      s.vp[after]++;
      s.ports[id] = after;
      if (kind === "attack" && before != null)
        matchEvent(
          s,
          "CityCaptured",
          p,
          chainCity(id),
          chainSeatByGameSeat[before],
        );
    }
    if (n.building === "colony") s.colonies[id] = true;
    else delete s.colonies[id];
    if (n.discoveredBy && !s.discoveries.includes(id)) {
      s.discoveries.push(id);
      s.discoveredBy[id] = factions.indexOf(n.discoveredBy);
      s.vp[p]++;
    }
    if (kind === "attack") s.conflict = true;
  }
  return state.log.map((e) => e.text).join(" · ");
}
export function exchange(s, p, give, take) {
  const state = run(
    toEngine(s),
    { type: "BANK", give: goods[give], get: goods[take] },
    p,
  );
  s.cargo[p] = vector(state.players[factions[p]].resources);
}
export function transferGoods(s, o) {
  const view = toEngine(s);
  // Negotiation and counters can start off-turn. Execute the accepted exchange atomically.
  view.pendingTrade = {
    from: factions[o.from],
    to: factions[o.to],
    give: Object.fromEntries(
      (o.giveItems ?? [{ key: o.give, quantity: o.qty }]).map(
        ({ key, quantity }) => [goods[key], quantity],
      ),
    ),
    get: Object.fromEntries(
      (o.takeItems ?? [{ key: o.take, quantity: o.want }]).map(
        ({ key, quantity }) => [goods[key], quantity],
      ),
    ),
  };
  view.phase = "action";
  const state = run(view, { type: "TRADE_ACCEPT" }, o.to);
  for (const p of [o.from, o.to])
    s.cargo[p] = vector(state.players[factions[p]].resources);
}
