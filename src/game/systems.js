import { matchEvent, uniqueGoods } from "./chain-data.js";
import { transferGoods, bankRate } from "./engine.js";
import { WIN_VP, MAX_ROUNDS } from "./backend.generated.mjs";
import { lanesFor } from "./map/board.mjs";
export const spells = {
  Treasure: "Collect 1 Gold.",
  Harvest: "Collect 2 Timber and 1 Sugar.",
  Tailwind: "Your next sea route segment is free this turn.",
  Ceasefire: "Prevent raids and blockades for this round.",
  Storm: "Close one rival sea lane for the rest of this round.",
  Protection:
    "Protect your network from raids, blockades and storms this round.",
  Builder: "Collect 1 Timber and 1 Silver.",
  Pirates:
    "Take 1 Silver from the bank. Rival sea construction costs 1 extra Silver this round.",
};
export const relics = {
  Compass: [
    "First paid segment each turn costs 1 less Timber.",
    [2, 1, 0, 1, 1],
  ],
  Ledger: ["Exchange cargo at the bank for one less.", [0, 2, 2, 0, 1]],
  Crown: ["Gain a Gold at the start of your turn.", [0, 0, 1, 2, 2]],
};
export function draw(s, p) {
  if (s.hands[p].length >= 5) return false;
  let names = Object.keys(spells);
  s.hands[p].push(names[Math.floor(Math.random() * names.length)]);
  return true;
}
export function settings(o = {}) {
  return {
    spread: o.spread === true,
    quick: !!o.quick && !o.long,
    long: o.long === true,
    seconds: [45, 90, 180, 300].includes(o.seconds)
      ? o.seconds
      : o.quick
        ? 45
        : 180,
    shuffle: !!o.shuffle,
  };
}
export function setup(o, production) {
  const config = settings(o);
  const pool = Object.values(production).map((v) => v[1]);
  if (config.shuffle)
    for (let i = pool.length - 1; i; i--) {
      let j = Math.floor(Math.random() * (i + 1));
      [pool[i], pool[j]] = [pool[j], pool[i]];
    }
  return {
    ...config,
    goal: config.long ? 10 : config.quick ? 5 : WIN_VP,
    limit: config.long ? 15 : config.quick ? 5 : MAX_ROUNDS,
    deadline: Date.now() + config.seconds * 1000,
    production: Object.fromEntries(
      Object.entries(production).map(([k, [i]], n) => [k, [i, pool[n]]]),
    ),
    hands: Array.from({ length: 4 }, () => ["Builder"]),
    used: false,
    partial: {},
    shield: {},
    relics: {},
    history: [],
    deals: [],
    serial: 0,
  };
}
const bridges = [
  "london--lisbon",
  "london--amsterdam",
  "malabar--ceylon",
  "lisbon--amsterdam",
];
const roads = [
  "lisbon--seville",
  "virginia--newfoundland",
  "mexico--peru",
  "peru--potosi",
  "brazil--potosi",
  "gold_coast--cape",
  "malabar--canton",
];
const singles = [
  "lisbon--gold_coast",
  "london--newfoundland",
  "seville--caribbean",
  "amsterdam--newfoundland",
  "peru--potosi",
  "lisbon--seville",
];
export function laneInfo(s, id) {
  const kind =
    s.spread &&
    ["peru--potosi", "brazil--potosi", "lisbon--seville"].includes(id)
      ? "Bridge"
      : roads.includes(id)
        ? "Road"
        : bridges.includes(id)
          ? "Bridge"
          : "Sea";
  const count = singles.includes(id)
    ? 1
    : [
          "mexico--canton",
          "brazil--cape",
          "potosi--cape",
          "gold_coast--malabar",
          "lisbon--brazil",
        ].includes(id)
      ? 3
      : 2;
  const done = s.partial[id]?.done || 0;
  return { kind, count, done, left: count - done };
}
export function fare(s, id, single = false) {
  const { kind, left } = laneInfo(s, id);
  let n = single ? 1 : left;
  if (s.turn === 0 && !s.built) n--;
  if (kind === "Sea" && s.wind && n > 0) n--;
  const discount =
    s.relics.Compass?.owner === s.turn && !s.discount && n > 0 ? 1 : 0;
  return [
    n * (kind === "Road" ? 2 : 1) - discount,
    kind === "Road"
      ? 0
      : n *
        (kind === "Sea" && s.pirate === s.round && s.pirateOwner !== s.turn
          ? 2
          : 1),
    0,
    kind === "Bridge" ? n : 0,
    0,
  ];
}
export function construct(s, id, single) {
  const { kind, count, done, left } = laneInfo(s, id);
  const n = single ? 1 : left;
  let paid = n - Number(!s.built && s.turn === 0);
  if (kind === "Sea" && paid && s.wind) {
    s.wind = false;
    paid--;
  }
  if (paid) s.discount = true;
  s.built += n;
  if (n < left) s.partial[id] = { owner: s.turn, done: done + n };
  else {
    delete s.partial[id];
    s.edges[id] = s.turn;
  }
}
export function spend(s, p, cost) {
  if (cost.some((n, i) => s.cargo[p][i] < n)) throw Error("Insufficient cargo");
  cost.forEach((n, i) => (s.cargo[p][i] -= n));
}
export function ability(s, p, type, id, target) {
  const stock = s.cargo[p];
  if (type === "buy") {
    if (s.hands[p].length >= 5) throw Error("Hand full");
    spend(s, p, [0, 1, 1, 0, 0]);
    draw(s, p);
    return "bought a spell";
  }
  if (type === "craft") {
    const unique = Object.hasOwn(uniqueGoods, id) ? uniqueGoods[id] : null;
    if ((!Object.hasOwn(relics, id) && !unique) || s.relics[id])
      throw Error("Already claimed");
    spend(s, p, unique?.recipe ?? relics[id][1]);
    s.relics[id] = { creator: p, owner: p };
    s.history.push({ id, owner: p, round: s.round });
    s.vp[p]++;
    if (unique) matchEvent(s, "UniqueBuilt", p, unique.id);
    s.over = s.vp[p] >= s.goal;
    return "created the " + id + " · +1 VP";
  }
  const i = s.hands[p].indexOf(id);
  if (s.used || i < 0) throw Error("Spell unavailable");
  if (id === "Storm") {
    const l = lanesFor(s).find((l) => l.id === target);
    if (
      !l ||
      laneInfo(s, target).kind !== "Sea" ||
      s.edges[target] == null ||
      s.edges[target] === p ||
      s.shield[s.edges[target]] === s.round ||
      s.calm === s.round ||
      s.blocks[target] >= s.round
    )
      throw Error("Select an open rival sea lane");
    s.blocks[target] = s.round;
  }
  if (id === "Treasure") stock[4]++;
  if (id === "Builder") {
    stock[0]++;
    stock[1]++;
  }
  if (id === "Harvest") {
    stock[0] += 2;
    stock[2]++;
  }
  if (id === "Tailwind") s.wind = true;
  if (id === "Ceasefire") s.calm = s.round;
  if (id === "Protection") s.shield[p] = s.round;
  if (id === "Pirates") {
    stock[1]++;
    s.pirate = s.round;
    s.pirateOwner = p;
  }
  s.hands[p].splice(i, 1);
  s.used = true;
  return "played " + id;
}
export function bank(s, p) {
  return bankRate(p) - Number(s.relics.Ledger?.owner === p);
}
export function asset(s, p, key) {
  if (Number.isInteger(key) && key >= 0 && key < 5) return s.cargo[p][key];
  if (typeof key !== "string") return 0;
  if (Object.hasOwn(spells, key)) return Number(s.hands[p].includes(key));
  return Number(s.relics[key]?.owner === p);
}
function transfer(s, p, q, key, n) {
  if (typeof key === "number") {
    s.cargo[p][key] -= n;
    s.cargo[q][key] += n;
  } else if (Object.hasOwn(spells, key)) {
    s.hands[p].splice(s.hands[p].indexOf(key), 1);
    s.hands[q].push(key);
  } else {
    s.relics[key].owner = q;
    s.history.push({ id: key, owner: q, round: s.round });
  }
}
export function tradeLines(offer, side) {
  return (
    offer[side + "Items"] ?? [
      {
        key: offer[side],
        quantity: offer[side === "give" ? "qty" : "want"] ?? 1,
      },
    ]
  );
}
const knownTradeItem = (key) =>
  (Number.isInteger(key) && key >= 0 && key < 5) ||
  (typeof key === "string" &&
    (Object.hasOwn(spells, key) ||
      Object.hasOwn(relics, key) ||
      Object.hasOwn(uniqueGoods, key)));

export function offerIssue(s, p, give, take) {
  const valid = (lines) =>
    Array.isArray(lines) &&
    lines.length > 0 &&
    lines.length <= 12 &&
    lines.every(
      (line) =>
        line &&
        knownTradeItem(line.key) &&
        Number.isInteger(line.quantity) &&
        line.quantity > 0 &&
        line.quantity <= (typeof line.key === "number" ? 99 : 1),
    );
  if (!valid(give) || !valid(take))
    return "Choose at least one valid item on each side.";
  const keys = [...give, ...take].map((line) => line.key);
  if (new Set(keys).size !== keys.length)
    return "Choose each item only once per offer.";
  if (give.some(({ key, quantity }) => asset(s, p, key) < quantity))
    return "Some items you are offering are no longer available.";
  return "";
}
export function deal(s, p, a) {
  const { type, to } = a;
  const offer = s.deals.find((x) => x.id === a.deal);
  if (type === "trade") {
    if (!Number.isInteger(to) || to < 0 || to > 3 || to === p)
      throw Error("Choose another captain");
    const giveItems = tradeLines(a, "give"),
      takeItems = tradeLines(a, "take");
    const issue = offerIssue(s, p, giveItems, takeItems);
    if (issue) throw Error(issue);
    s.deals = s.deals.filter(
      (x) => !((x.from === p && x.to === to) || (x.from === to && x.to === p)),
    );
    s.deals.push({ id: ++s.serial, from: p, to, giveItems, takeItems });
    return;
  }
  if (!offer || (type === "cancel" ? offer.from : offer.to) !== p)
    throw Error("Offer expired");
  if (type === "accept") {
    if (![offer.from, p].includes(s.turn))
      throw Error("Wait for either captain’s turn");
    const give = tradeLines(offer, "give"),
      take = tradeLines(offer, "take");
    for (const [captain, lines] of [
      [offer.from, give],
      [p, take],
    ]) {
      const missing = lines.find(
        ({ key, quantity }) => asset(s, captain, key) < quantity,
      );
      if (missing) {
        const labels = ["Timber", "Silver", "Sugar", "Spice", "Gold"];
        throw Error(
          (captain === p ? "You are" : "The other captain is") +
            " short on " +
            (labels[missing.key] ?? missing.key) +
            ". Revise the offer.",
        );
      }
    }
    const spellCount = (lines) =>
      lines.filter(({ key }) => Object.hasOwn(spells, key)).length;
    const delta = spellCount(give) - spellCount(take);
    if (s.hands[p].length + delta > 5 || s.hands[offer.from].length - delta > 5)
      throw Error("Hand full");
    if ([...give, ...take].every((line) => typeof line.key === "number"))
      transferGoods(s, offer);
    else {
      for (const { key, quantity } of give)
        transfer(s, offer.from, p, key, quantity);
      for (const { key, quantity } of take)
        transfer(s, p, offer.from, key, quantity);
    }
  }
  s.deals = s.deals.filter((x) => x !== offer);
}
export function privateView(s, p) {
  if (!s) return null;
  const { chronicle, matchEvents, rolls, ...view } = s;
  return {
    ...view,
    hands: s.hands.map((h, q) => (p === q ? h : h.map(() => null))),
    deals: s.deals.filter((o) => [o.from, o.to].includes(p)),
  };
}
