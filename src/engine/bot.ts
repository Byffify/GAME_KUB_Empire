// Rule-based bot: deliver, then port, then a route (to the order or a free node), then colony, then bank.
// Bots never attack and never trade with players.
import { BANK_RATE, COSTS, FACTIONS, RESOURCE_TYPES } from './constants';
import { canAfford, canPlacePort, routeCost } from './gameEngine';
import type { Action, FactionId, GameState, MapNode } from './gameTypes';
import { canDeliverTo, isBlocked } from './network';
import { currentFaction } from './util';

export interface BotMove {
  actor: FactionId;
  action: Action;
}

/** Discovery nodes first, then the numbers that roll most often. */
const worth = (n: MapNode) => (n.isDiscovery ? 10 : 0) + (n.diceNumber ? 6 - Math.abs(7 - n.diceNumber) : 0);

/** First unbuilt lane on the shortest way from `start` to a node that is a goal, or null. */
function nextRoute(s: GameState, f: FactionId, start: string[], isGoal: (node: MapNode) => boolean): string | null {
  const lanes = Object.values(s.lanes).filter((l) => l.owner === null || l.owner === f);
  const seen = new Set(start);
  const queue: { node: string; first: string | null }[] = start.map((node) => ({ node, first: null }));
  for (let i = 0; i < queue.length; i++) {
    const { node, first } = queue[i];
    if (isBlocked(s, f, node)) continue;
    for (const lane of lanes) {
      const next = lane.from === node ? lane.to : lane.to === node ? lane.from : null;
      if (!next || seen.has(next)) continue;
      seen.add(next);
      const step = first ?? (lane.owner ? null : lane.id);
      if (step && isGoal(s.nodes[next])) return step;
      queue.push({ node: next, first: step });
    }
  }
  return null;
}

/** Every node the faction can build on from. */
const network = (s: GameState, f: FactionId) =>
  Object.values(s.nodes)
    .filter((n) => n.owner === f || Object.values(s.lanes).some((l) => l.owner === f && (l.from === n.id || l.to === n.id)))
    .map((n) => n.id);

/** The next move for the current bot (or its answer to an offer). Events are resolved by the caller. */
export function botMove(s: GameState): BotMove {
  const offer = s.pendingTrade;
  if (offer && s.players[offer.to].isBot) return { actor: offer.to, action: { type: 'TRADE_DECLINE' } };

  const actor = currentFaction(s);
  const move = (action: Action): BotMove => ({ actor, action });
  if (s.phase === 'roll') return move({ type: 'ROLL' });

  const { resources } = s.players[actor];
  const { order } = s;
  const connected = order !== null && canDeliverTo(s, actor, order.destination);
  if (connected && canAfford(resources, order.needs)) return move({ type: 'DELIVER' });

  const ports = Object.values(s.nodes)
    .filter((n) => canPlacePort(s, actor, n.id))
    .sort((a, b) => worth(b) - worth(a));
  if (ports.length > 0 && canAfford(resources, COSTS.port)) return move({ type: 'BUILD_PORT', nodeId: ports[0].id });

  if (canAfford(resources, routeCost(s, actor))) {
    // Two producing cities first; after that, head for the city that is asking for goods.
    const settled = Object.values(s.nodes).filter((n) => n.owner === actor && n.building !== 'home').length >= 2;
    let laneId: string | null = null;
    if (order && settled) laneId = nextRoute(s, actor, [FACTIONS[actor].home], (n) => n.id === order.destination);
    // With a free node already in reach, save up for the port instead of building more routes.
    if (!laneId && ports.length === 0) laneId = nextRoute(s, actor, network(s, actor), (n) => !n.owner);
    if (laneId) return move({ type: 'BUILD_ROUTE', laneId });
  }

  const colony = Object.values(s.nodes).find((n) => n.owner === actor && n.building === 'port');
  if (colony && canAfford(resources, COSTS.colony)) return move({ type: 'UPGRADE', nodeId: colony.id });

  if (order && connected) {
    const missing = RESOURCE_TYPES.find((t) => resources[t] < (order.needs[t] ?? 0));
    const spare = RESOURCE_TYPES.find((t) => resources[t] - (order.needs[t] ?? 0) >= BANK_RATE[actor]);
    if (missing && spare) return move({ type: 'BANK', give: spare, get: missing });
  }

  const surplus = RESOURCE_TYPES.find((t) => resources[t] > 5 && resources[t] >= BANK_RATE[actor]);
  if (surplus) {
    const lowest = RESOURCE_TYPES.filter((t) => t !== surplus).sort((a, b) => resources[a] - resources[b])[0];
    return move({ type: 'BANK', give: surplus, get: lowest });
  }

  return move({ type: 'END_TURN' });
}
