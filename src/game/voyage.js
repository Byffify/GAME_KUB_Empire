import {
  setup,
  draw,
  fare,
  construct,
  laneInfo,
  deal,
  bank,
  ability,
} from "./systems.js";
import { lanesFor } from "./map/board.mjs";
import {
  nations,
  goods,
  homes,
  homesFor,
  productionFor,
  production,
  rollEngine,
  applyCore,
  exchange,
  price,
  delivers,
  attackOrigin,
  toEngine,
  factions,
} from "./engine.js";
import { canBuildRoute } from "./backend.generated.mjs";
export { nations, goods, homes, production };
const deck = [
  ["gold_coast", 0, 1],
  ["brazil", 0, 2],
  ["caribbean", 1, 0],
  ["newfoundland", 2, 3],
  ["cape", 0, 4],
  ["virginia", 2, 1],
  ["mexico", 0, 2],
];

export const title = (id) =>
  id.replaceAll("_", " ").replace(/\b\w/g, (c) => c.toUpperCase());
export const perks = [
  "First segment each turn is free",
  "Bank exchanges at 3 for 1",
  "Gold ports produce one extra",
  "Spice ports produce one extra",
];
export const fresh = (first = 0, config = {}) => ({
  ...setup(config, productionFor(config)),
  round: 1,
  first,
  turn: first,
  dice: [],
  built: 0,
  conflict: false,
  cargo: nations.map(() => [3, 2, 1, 1, 0]),
  vp: [1, 1, 1, 1],
  ports: Object.fromEntries(homesFor(config).map((h, i) => [h, i])),
  colonies: {},
  edges: {},
  blocks: {},
  discoveries: [],
  discoveredBy: {},
  card: config.spread
    ? [0, 1, 2, 6][first]
    : first === 1
      ? 3
      : first === 2
        ? 2
        : first === 3
          ? 3
          : 0,
  left: 2,
  over: false,
  log: [],
  chronicle: [],
  matchEvents: [],
  skinIds: [null, null, null, null],
  shipSkinIds: [null, null, null, null],
  event: null,
  delivered: [0, 0, 0, 0],
});
const spreadDeck = [
  ["caribbean", 0, 1],
  ["lisbon", 0, 2],
  ["peru", 1, 0],
  ["amsterdam", 2, 3],
  ["cape", 0, 4],
  ["virginia", 2, 1],
  ["malabar", 1, 2],
];
export const contract = (s) =>
  (s.spread ? spreadDeck : deck)[s.card % deck.length];
export const total = (stock) => stock.reduce((a, b) => a + b, 0);
export function ranking(s) {
  return [0, 1, 2, 3].sort(
    (a, b) =>
      s.vp[b] - s.vp[a] ||
      total(s.cargo[b]) - total(s.cargo[a]) ||
      ((a - s.first + 4) % 4) - ((b - s.first + 4) % 4),
  );
}
export function log(s, text) {
  s.chronicle.push({ round: s.round, text });
  s.log.unshift(text);
  s.log.length = Math.min(s.log.length, 50);
}
const other = (l, id) => (l.from === id ? l.to : l.to === id ? l.from : null);
function open(s, id, p) {
  return homesFor(s).includes(id) || s.ports[id] == null || s.ports[id] === p;
}
export function reachable(s, p = s.turn, delivery = false) {
  const seen = new Set([homesFor(s)[p]]);
  for (const id of seen)
    if (open(s, id, p)) {
      for (const l of lanesFor(s))
        if (s.edges[l.id] === p && !(s.blocks[l.id] >= s.round) && other(l, id))
          seen.add(other(l, id));
    }
  return seen;
}
export function options(s, p = s.turn) {
  const seen = reachable(s, p);
  return lanesFor(s).filter(
    (l) =>
      s.edges[l.id] == null &&
      (!s.partial[l.id] || s.partial[l.id].owner === p) &&
      [l.from, l.to].some((id) => seen.has(id) && open(s, id, p)),
  );
}

// Fewest purchases first, then fewest hops. An enemy port may be the destination.
export function planDelivery(s, p = s.turn, destination = contract(s)[0]) {
  const queue = [{ city: homesFor(s)[p], path: [], build: [] }],
    visited = new Set();
  while (queue.length) {
    queue.sort(
      (a, b) =>
        a.build.length - b.build.length || a.path.length - b.path.length,
    );
    const step = queue.shift();
    if (step.city === destination) return step;
    if (visited.has(step.city) || !open(s, step.city, p)) continue;
    visited.add(step.city);
    for (const l of lanesFor(s)) {
      const city = other(l, step.city),
        owner = s.edges[l.id];
      if (s.partial[l.id] && s.partial[l.id].owner !== p) continue;
      if (
        !city ||
        visited.has(city) ||
        s.blocks[l.id] >= s.round ||
        (owner != null && owner !== p)
      )
        continue;
      queue.push({
        city,
        path: [...step.path, l.id],
        build:
          owner === p
            ? step.build
            : [...step.build, { from: step.city, to: city, id: l.id }],
      });
    }
  }
  return null;
}

export const eventRounds = (s) =>
  s.long ? [3, 6, 9, 12] : s.quick ? [2] : [2, 5];

function event(s) {
  const p = s.turn;
  const storm =
    s.long &&
    s.round === 9 &&
    lanesFor(s).find(
      (l) =>
        s.edges[l.id] != null &&
        laneInfo(s, l.id).kind === "Sea" &&
        s.blocks[l.id] !== s.round,
    );
  let title, detail;
  if (s.round === 2) {
    for (const stock of s.cargo) stock[0]++;
    title = "Supply ships arrive";
    detail = "Every captain receives 1 Timber immediately.";
  } else if (storm) {
    s.blocks[storm.id] = s.round;
    title = "Sea storm";
    detail =
      storm.id
        .split("--")
        .map((x) => x.replaceAll("_", " "))
        .join(" – ") + " closes until the end of this round.";
  } else if (s.long ? s.round === 6 : Math.random() >= 0.5) {
    s.calm = s.round;
    title = "Ceasefire";
    detail = "All captains are protected from raids and blockades this round.";
  } else {
    s.cargo[p][4]++;
    title = "Sunken treasure";
    detail = nations[p] + " gains 1 Gold immediately.";
  }
  s.worldEvent = {
    round: s.round,
    title,
    detail,
    until: storm || s.calm === s.round ? s.round : null,
  };
  (s.worldEvents ??= []).push(s.worldEvent);
  s.event = title + " · " + detail;
  log(s, s.event);
}
export function roll(s) {
  if (s.dice.length || s.over) throw Error("Roll unavailable");
  s.dice = rollEngine(s);
  const n = total(s.dice);
  log(s, nations[s.turn] + " rolled " + n);
  s.event = null;
  if (n === 7 || n === 12) {
    s.event =
      nations[s.turn] + (draw(s, s.turn) ? " drew a spell" : " · Hand full");
    log(s, s.event);
    if (n === 7) return;
  }
}
export function cost(s, action, id) {
  const [, a, b] = contract(s);
  switch (action) {
    case "deliver":
      return goods.map((_, i) => (i === a ? 2 : i === b ? 1 : 0));
    case "port":
    case "attack":
    case "colony":
      return price(action);
    case "block":
      return [0, 1, 0, 0, 1];
    case "step":
    case "route":
      return fare(s, id, action === "step");
    default:
      throw Error("Unknown action");
  }
}
export function support(s, id, p) {
  return (
    lanesFor(s).filter((l) => other(l, id) && s.ports[other(l, id)] === p)
      .length + Number(s.ports[id] === p && !!s.colonies[id])
  );
}
export function reason(s, action, id) {
  if (s.over) return "Voyage complete";
  if (!s.dice.length) return "Roll the dice first";
  const p = s.turn;
  if (
    action === "step" &&
    !s.partial[id] &&
    laneInfo(s, id).left > 1 &&
    Object.values(s.partial).filter((x) => x.owner === p).length >= 2
  )
    return "Finish one of your two routes first";
  if (
    ["step", "route"].includes(action) &&
    !options(s).some((l) => l.id === id)
  )
    return "Connect to your network first";
  if (action === "port" && (s.ports[id] != null || !reachable(s).has(id)))
    return "Reach an empty port first";
  if (
    action === "colony" &&
    (s.ports[id] !== p || homesFor(s).includes(id) || s.colonies[id])
  )
    return "Select your own port";
  if (action === "deliver" && !delivers(s, contract(s)[0]))
    return "Connect to the destination first";
  if (action === "attack" || action === "block") {
    if (s.shield[action === "attack" ? s.ports[id] : s.edges[id]] === s.round)
      return "Protected this round";
    if (s.calm === s.round) return "Ceasefire in effect";
    if (s.conflict) return "One conflict per turn";
    if (
      action === "attack" &&
      (homesFor(s).includes(id) ||
        s.ports[id] == null ||
        s.ports[id] === p ||
        !attackOrigin(s, id))
    )
      return "Requires an adjacent friendly port";
    if (action === "block") {
      const l = lanesFor(s).find((l) => l.id === id);
      if (
        !l ||
        s.edges[id] == null ||
        s.edges[id] === p ||
        s.blocks[id] >= s.round - 1 ||
        ![l.from, l.to].some(
          (x) =>
            s.ports[x] === p ||
            lanesFor(s).some((y) => s.edges[y.id] === p && other(y, x)),
        )
      )
        return "Requires an adjacent rival route off cooldown";
    }
  }
  if (cost(s, action, id).some((n, i) => s.cargo[p][i] < n))
    return "Insufficient cargo";
  return "";
}
function next(s) {
  s.card++;
  s.left = 2;
}
export function act(s, action, id) {
  const error = reason(s, action, id);
  if (error) throw Error(error);
  const p = s.turn;
  if (["port", "attack", "colony", "deliver"].includes(action)) {
    const prior = s.discoveries.length;
    const text = applyCore(s, action, id, contract(s));
    if (s.discoveries.length > prior) draw(s, p);
    if (action === "deliver") next(s);
    log(s, text);
    s.over = s.vp[p] >= s.goal;
    return;
  }
  if (action === "route" || action === "step") {
    const lane = lanesFor(s).find((l) => l.id === id);
    if (!canBuildRoute(toEngine(s), factions[p], lane.backendId))
      throw Error("Route unavailable");
  }
  cost(s, action, id).forEach((n, i) => (s.cargo[p][i] -= n));
  let text = "";
  if (action === "step" || action === "route") {
    const segment = lanesFor(s).find((l) => l.id === id);
    const reverse = s.partial[id]?.reverse ?? !reachable(s).has(segment.from);
    construct(s, id, action === "step");
    if (s.partial[id]) s.partial[id].reverse = reverse;
    text =
      (s.partial[id] ? "extended " : "charted ") +
      id.split("--").map(title).join(" – ");
  }
  if (action === "block") {
    s.conflict = true;
    s.blocks[id] = s.round;
    text = "blockaded " + id.split("--").map(title).join(" – ");
  }
  log(s, nations[p] + " " + text);
  s.over = s.vp[p] >= s.goal;
}
export function end(s) {
  if (s.over || !s.dice.length) throw Error("Roll before ending the turn");
  s.turn = (s.turn + 1) % 4;
  s.dice = [];
  s.built = 0;
  s.conflict = false;
  s.event = null;
  if (s.turn === s.first) {
    if (s.round === s.limit) {
      s.over = true;
      return;
    }
    s.round++;
    if (!--s.left) next(s);
    if (eventRounds(s).includes(s.round)) event(s);
  }
  const stock = s.cargo[s.turn];
  if (s.round > 1) {
    stock[0]++;
    stock[1]++;
    stock[s.round % 2 ? 3 : 2]++;
  }
  s.used = s.discount = s.wind = false;
  if (s.relics.Crown?.owner === s.turn) stock[4]++;
  s.deadline = Date.now() + s.seconds * 1000;
}
export function command(s, p, a) {
  const { type, id, to, give, take } = a;
  if (s.over) throw Error("Voyage complete");
  if (
    ["accept", "decline", "cancel"].includes(type) ||
    (type === "trade" && to !== -1)
  ) {
    deal(s, p, a);
    if (type === "accept") log(s, "Trade completed");
    return;
  }
  if (p !== s.turn) throw Error("Wait for your turn");
  if (type === "roll") return roll(s);
  if (type === "end") return end(s);
  if (!s.dice.length) throw Error("Roll first");
  if (["spell", "craft", "buy"].includes(type)) {
    if (typeof id !== "string") throw Error("Invalid choice");
    log(s, nations[p] + " " + ability(s, p, type, id, a.target));
    return;
  }
  if (type === "trade") {
    if (
      ![give, take].every((i) => Number.isInteger(i) && i >= 0 && i < 5) ||
      give === take
    )
      throw Error("Select different goods");
    const rate = bank(s, p);
    if (s.cargo[p][give] < rate) throw Error("Insufficient cargo");
    if (s.relics.Ledger?.owner === p) {
      s.cargo[p][give] -= rate;
      s.cargo[p][take]++;
    } else exchange(s, p, give, take);
    log(s, nations[p] + " exchanged cargo at the bank");
    return;
  }
  if (
    !["step", "route", "port", "deliver", "attack", "block", "colony"].includes(
      type,
    ) ||
    typeof id !== "string"
  )
    throw Error("Unknown action");
  act(s, type, id);
}
export function bot(s) {
  if (!s.dice.length) roll(s);
  const target = contract(s)[0];
  const choices = options(s);
  const lane =
    planDelivery(s)?.build[0] ??
    choices.find((l) => other(l, target)) ??
    choices.find((l) => !homesFor(s).includes(l.to)) ??
    choices[0];
  if (reason(s, "deliver") && lane && !reason(s, "route", lane.id))
    act(s, "route", lane.id);
  else if (reason(s, "deliver") && lane && !reason(s, "step", lane.id))
    act(s, "step", lane.id);
  if (!reason(s, "deliver")) act(s, "deliver");
  else
    for (const id of reachable(s))
      if (!reason(s, "port", id)) {
        act(s, "port", id);
        break;
      }
  if (!s.over) end(s);
}
