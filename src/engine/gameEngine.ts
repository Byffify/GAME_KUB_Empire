// The rules. Pure functions: state in, new state out. The server is the authority and calls
// applyAction with the sender's faction.
import { BANK_RATE, COSTS, FACTIONS, MAX_ROUNDS, RESOURCE_TYPES, TWIST_ROUND, WIN_VP, YIELD } from './constants';
import { applyFallbackCard, drawFallbackCard, tickEffects } from './events';
import type { Action, FactionId, GameState, ResourceType, Resources, TradeOffer } from './gameTypes';
import { canDeliverTo, isBlocked, neighbours } from './network';
import { tickOrder } from './orders';
import { addLog, currentFaction, die, fail, ok, totalResources, type Result, type Rng } from './util';

export type { Result, Rng } from './util';

const has = (record: object, key: string) => Object.prototype.hasOwnProperty.call(record, key);
const nameOf = (f: FactionId) => FACTIONS[f].name;

export function canAfford(have: Resources, cost: Partial<Resources>) {
  return RESOURCE_TYPES.every((t) => have[t] >= (cost[t] ?? 0));
}
function move(from: Resources | null, to: Resources | null, amounts: Partial<Resources>) {
  for (const t of RESOURCE_TYPES) {
    if (from) from[t] -= amounts[t] ?? 0;
    if (to) to[t] += amounts[t] ?? 0;
  }
}

const laneBetween = (s: GameState, a: string, b: string) =>
  Object.values(s.lanes).find((l) => (l.from === a && l.to === b) || (l.from === b && l.to === a));
const touchesMyRoute = (s: GameState, f: FactionId, nodeId: string) =>
  Object.values(s.lanes).some((l) => l.owner === f && (l.from === nodeId || l.to === nodeId));

export const routeCost = (s: GameState, f: FactionId): Partial<Resources> =>
  f === 'portugal' && s.routesBuiltThisTurn === 0 ? {} : COSTS.route;

export function canBuildRoute(s: GameState, f: FactionId, laneId: string): boolean {
  if (!has(s.lanes, laneId) || s.lanes[laneId].owner) return false;
  const { from, to } = s.lanes[laneId];
  return [from, to].some((n) => s.nodes[n].owner === f || (touchesMyRoute(s, f, n) && !isBlocked(s, f, n)));
}
export const canPlacePort = (s: GameState, f: FactionId, nodeId: string) =>
  has(s.nodes, nodeId) && !s.nodes[nodeId].owner && touchesMyRoute(s, f, nodeId);

function updateScores(s: GameState) {
  const nodes = Object.values(s.nodes);
  for (const p of Object.values(s.players)) {
    p.vp = nodes.reduce(
      (vp, n) =>
        vp +
        (n.owner === p.id ? 1 : 0) + // a colony produces double but is worth the same
        (n.discoveredBy === p.id ? 1 : 0), // stays with the discoverer after capture
      p.deliveryVp,
    );
  }
}

function endGame(s: GameState, winner: FactionId) {
  s.phase = 'ended';
  s.winner = winner;
  s.pendingTrade = null;
  s.awaitingEvent = false;
  s.deadline = 0;
  addLog(s, 'win', winner, `${nameOf(winner)} wins with ${s.players[winner].vp} VP`);
}

function produce(s: GameState, sum: number) {
  for (const n of Object.values(s.nodes)) {
    if (n.diceNumber !== sum || !n.resource || !n.owner || !n.building || n.plagueRounds > 0) continue;
    const bonus = (n.owner === 'spain' && n.resource === 'Gold') || (n.owner === 'netherlands' && n.resource === 'Spice') ? 1 : 0;
    // The faction bonus is doubled like the yield: a Spanish Gold port makes 2 + 2. Homes make no bonus resource.
    const amount = YIELD[n.building] + bonus * 2;
    s.players[n.owner].resources[n.resource] += amount * (n.goldRushRounds > 0 ? 2 : 1);
  }
}

function attack(s: GameState, f: FactionId, from: string, target: string, rng: Rng): string | null {
  if (s.attackedThisTurn) return 'Only one attack per turn';
  if (s.ceasefireRounds > 0) return 'Ceasefire: no attacks';
  if (!has(s.nodes, from) || !has(s.nodes, target)) return 'Unknown node';
  const a = s.nodes[from];
  const b = s.nodes[target];
  const defender = b.owner;
  if (a.owner !== f) return 'Attack from a node you own';
  if (!defender || defender === f) return 'Target an enemy node';
  if (b.building === 'home') return 'Home ports cannot be attacked';
  const lane = laneBetween(s, from, target);
  if (!lane) return 'Those nodes are not connected';
  if (lane.stormRounds > 0) return 'A storm blocks that lane';
  const player = s.players[f];
  if (!canAfford(player.resources, COSTS.attack)) return 'Not enough resources';

  move(player.resources, null, COSTS.attack);
  s.attackedThisTurn = true;
  const support = (side: FactionId) => neighbours(s, target).filter((n) => s.nodes[n].owner === side).length;
  const attackDie = die(rng);
  const defenseDie = die(rng);
  const attackTotal = attackDie + support(f);
  const defenseTotal = defenseDie + support(defender) + (b.building === 'colony' ? 1 : 0);
  const success = attackTotal > defenseTotal;
  if (success) Object.assign(b, { owner: f, building: 'port' });
  s.lastBattle = { attacker: f, defender, from, target, attackDie, defenseDie, attackTotal, defenseTotal, success };
  const verb = success ? 'captures' : 'fails to capture';
  addLog(s, 'battle', f, `${nameOf(f)} ${verb} ${b.name} (${attackTotal} vs ${defenseTotal})`, { nodeId: target });
  return null;
}

/** Offers arrive from the network, so only positive whole numbers of real resources pass. */
function cleanAmounts(input: Partial<Resources>): Partial<Resources> | null {
  const entries = Object.entries(input ?? {});
  const valid = entries.every(([k, v]) => RESOURCE_TYPES.includes(k as ResourceType) && Number.isInteger(v) && v > 0);
  return entries.length > 0 && valid ? Object.fromEntries(entries) : null;
}

function replyToTrade(s: GameState, actor: FactionId, accept: boolean): Result {
  const offer: TradeOffer | null = s.pendingTrade;
  if (!offer) return fail('There is no offer');
  // The sender may also withdraw their own offer.
  if (actor !== offer.to && (accept || actor !== offer.from)) return fail('This offer is not for you');
  if (accept) {
    const from = s.players[offer.from];
    const to = s.players[offer.to];
    if (from.embargoRounds > 0 || to.embargoRounds > 0) return fail('Embargo: no player trades');
    if (!canAfford(from.resources, offer.give) || !canAfford(to.resources, offer.get)) return fail('Not enough resources');
    move(from.resources, to.resources, offer.give);
    move(to.resources, from.resources, offer.get);
    from.tradesCompleted += 1;
    to.tradesCompleted += 1;
    addLog(s, 'trade', actor, `${nameOf(offer.from)} and ${nameOf(offer.to)} make a trade`);
  }
  s.pendingTrade = null;
  return ok(s);
}

function endTurn(s: GameState) {
  s.pendingTrade = null;
  s.routesBuiltThisTurn = 0;
  s.attackedThisTurn = false;
  s.lastRoll = null;
  s.phase = 'roll';
  s.turnIndex = (s.turnIndex + 1) % s.turnOrder.length;
  tickEffects(s);
  if (s.turnIndex !== 0) return;
  if (s.round >= MAX_ROUNDS) {
    // Highest VP, then most resources, then turn order.
    const winner = [...s.turnOrder].sort(
      (a, b) =>
        s.players[b].vp - s.players[a].vp ||
        totalResources(s.players[b].resources) - totalResources(s.players[a].resources),
    )[0];
    endGame(s, winner);
    return;
  }
  s.round += 1;
  if (s.round === TWIST_ROUND) s.awaitingEvent = true;
}

function deliver(s: GameState, f: FactionId): string | null {
  const { order } = s;
  if (!order) return 'No order is open';
  if (!canDeliverTo(s, f, order.destination)) return 'Your routes do not reach that city';
  const player = s.players[f];
  if (!canAfford(player.resources, order.needs)) return 'Not enough resources';
  move(player.resources, null, order.needs);
  player.deliveryVp += order.vp;
  s.order = null;
  const text = `${nameOf(f)} delivers to ${s.nodes[order.destination].name} for ${order.vp} VP`;
  addLog(s, 'delivery', f, text, { nodeId: order.destination });
  return null;
}

export function applyAction(state: GameState, action: Action, actor: FactionId, rng: Rng = Math.random): Result {
  if (state.phase !== 'roll' && state.phase !== 'action') return fail('The game is not running');
  if (state.awaitingEvent) return fail('Waiting for the event');
  const s = structuredClone(state);

  if (action.type === 'TRADE_ACCEPT' || action.type === 'TRADE_DECLINE') {
    return replyToTrade(s, actor, action.type === 'TRADE_ACCEPT');
  }
  if (actor !== currentFaction(s)) return fail('It is not your turn');

  if (action.type === 'ROLL') {
    if (s.phase !== 'roll') return fail('Already rolled');
    const roll: [number, number] = [die(rng), die(rng)];
    const sum = roll[0] + roll[1];
    s.lastRoll = roll;
    s.phase = 'action';
    s.activeEvent = null;
    addLog(s, 'roll', actor, `${nameOf(actor)} rolls ${sum}`);
    if (sum === 7) s.awaitingEvent = true;
    else produce(s, sum);
    return ok(s);
  }
  if (s.phase !== 'action') return fail('Roll the dice first');

  const player = s.players[actor];
  switch (action.type) {
    case 'BUILD_ROUTE': {
      if (!canBuildRoute(s, actor, action.laneId)) return fail('You cannot build a route there');
      const cost = routeCost(s, actor);
      if (!canAfford(player.resources, cost)) return fail('Not enough resources');
      move(player.resources, null, cost);
      const lane = s.lanes[action.laneId];
      lane.owner = actor;
      s.routesBuiltThisTurn += 1;
      const text = `${nameOf(actor)} opens a route: ${s.nodes[lane.from].name} to ${s.nodes[lane.to].name}`;
      addLog(s, 'route', actor, text, { laneId: lane.id });
      break;
    }
    case 'BUILD_PORT': {
      if (!canPlacePort(s, actor, action.nodeId)) return fail('You cannot build a port there');
      if (!canAfford(player.resources, COSTS.port)) return fail('Not enough resources');
      move(player.resources, null, COSTS.port);
      const node = s.nodes[action.nodeId];
      Object.assign(node, { owner: actor, building: 'port' });
      addLog(s, 'port', actor, `${nameOf(actor)} builds a port at ${node.name}`, { nodeId: node.id });
      if (node.isDiscovery && !node.discoveredBy) {
        node.discoveredBy = actor;
        addLog(s, 'discovery', actor, `${nameOf(actor)} discovers ${node.name}`, { nodeId: node.id });
      }
      break;
    }
    case 'UPGRADE': {
      const node = has(s.nodes, action.nodeId) ? s.nodes[action.nodeId] : null;
      if (!node || node.owner !== actor || node.building !== 'port') return fail('Upgrade one of your ports');
      if (!canAfford(player.resources, COSTS.colony)) return fail('Not enough resources');
      move(player.resources, null, COSTS.colony);
      node.building = 'colony';
      addLog(s, 'colony', actor, `${nameOf(actor)} founds a colony at ${node.name}`, { nodeId: node.id });
      break;
    }
    case 'ATTACK': {
      const error = attack(s, actor, action.from, action.target, rng);
      if (error) return fail(error);
      break;
    }
    case 'DELIVER': {
      const error = deliver(s, actor);
      if (error) return fail(error);
      break;
    }
    case 'BANK': {
      const { give, get } = action;
      if (!RESOURCE_TYPES.includes(give) || !RESOURCE_TYPES.includes(get) || give === get) return fail('Choose two different resources');
      if (player.resources[give] < BANK_RATE[actor]) return fail('Not enough resources');
      player.resources[give] -= BANK_RATE[actor];
      player.resources[get] += 1;
      addLog(s, 'bank', actor, `${nameOf(actor)} trades ${give} for ${get} at the bank`);
      break;
    }
    case 'TRADE_OFFER': {
      if (s.pendingTrade) return fail('An offer is already waiting');
      if (action.to === actor || !has(s.players, action.to)) return fail('Choose another player');
      if (player.embargoRounds > 0 || s.players[action.to].embargoRounds > 0) return fail('Embargo: no player trades');
      const give = cleanAmounts(action.give);
      const get = cleanAmounts(action.get);
      if (!give || !get) return fail('Offer and ask for at least one resource');
      if (!canAfford(player.resources, give)) return fail('Not enough resources');
      s.pendingTrade = { from: actor, to: action.to, give, get };
      break;
    }
    case 'END_TURN':
      endTurn(s);
      if (s.winner === null) tickOrder(s, rng);
      return ok(s);
    default:
      return fail('Unknown action');
  }

  updateScores(s);
  if (s.players[actor].vp >= WIN_VP) endGame(s, actor);
  return ok(s);
}

/** For the server when the turn timer runs out: roll and resolve whatever is left, then end the turn. */
export function timeoutTurn(state: GameState, rng: Rng = Math.random): GameState {
  let s = state;
  const step = (result: Result) => {
    if (result.ok) s = result.state;
  };
  const resolveEvent = () => {
    if (s.awaitingEvent) step(applyFallbackCard(s, drawFallbackCard(rng), rng));
  };
  resolveEvent();
  if (s.phase === 'roll') step(applyAction(s, { type: 'ROLL' }, currentFaction(s), rng));
  resolveEvent();
  step(applyAction(s, { type: 'END_TURN' }, currentFaction(s), rng));
  return s;
}
