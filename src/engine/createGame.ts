import { FACTIONS, FACTION_IDS, LANE_DEFS, NODE_DEFS, START_RESOURCES } from './constants';
import type { FactionId, GameState, MapNode, Player, SeaLane } from './gameTypes';
import { issueOrder } from './orders';

export interface CreateGameOptions {
  id: string;
  humans?: Partial<Record<FactionId, string>>; // faction -> player name; other seats become bots
  rng?: () => number; // returns [0, 1); injectable for tests
}

export function createGame({ id, humans = {}, rng = Math.random }: CreateGameOptions): GameState {
  const players = Object.fromEntries(
    FACTION_IDS.map((faction): [FactionId, Player] => [
      faction,
      {
        id: faction,
        name: humans[faction] ?? FACTIONS[faction].name,
        isBot: humans[faction] === undefined,
        resources: { ...START_RESOURCES },
        vp: 1,
        deliveryVp: 0,
        embargoRounds: 0,
        tradesCompleted: 0,
      },
    ]),
  ) as Record<FactionId, Player>;

  const nodes: Record<string, MapNode> = Object.fromEntries(
    NODE_DEFS.map((def) => [
      def.id,
      { ...def, discoveredBy: null, owner: null, building: null, plagueRounds: 0, goldRushRounds: 0 },
    ]),
  );
  for (const faction of FACTION_IDS) {
    Object.assign(nodes[FACTIONS[faction].home], { owner: faction, building: 'home' });
  }

  const lanes: Record<string, SeaLane> = Object.fromEntries(
    LANE_DEFS.map((def) => [def.id, { ...def, owner: null, stormRounds: 0 }]),
  );

  // Random seating order, then clockwise.
  const turnOrder = [...FACTION_IDS];
  for (let i = turnOrder.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [turnOrder[i], turnOrder[j]] = [turnOrder[j], turnOrder[i]];
  }

  const state: GameState = {
    id,
    phase: 'roll',
    round: 1,
    turnOrder,
    turnIndex: 0,
    deadline: 0,
    lastRoll: null,
    players,
    nodes,
    lanes,
    ceasefireRounds: 0,
    routesBuiltThisTurn: 0,
    attackedThisTurn: false,
    pendingTrade: null,
    awaitingEvent: false,
    activeEvent: null,
    effectSeats: {},
    lastBattle: null,
    order: null,
    log: [],
    winner: null,
  };
  issueOrder(state, rng);
  return state;
}
