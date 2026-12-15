// What a player can do right now, for highlighting buttons and map targets.
// Every candidate is tried against the real rules, so this cannot disagree with them.
import { RESOURCE_TYPES, FACTION_IDS } from './constants';
import { applyAction } from './gameEngine';
import { neighbours } from './network';
import type { Action, FactionId, GameState, ResourceType } from './gameTypes';
import { currentFaction } from './util';

export interface LegalMoves {
  roll: boolean;
  deliver: boolean;
  endTurn: boolean;
  routes: string[]; // lane ids
  ports: string[]; // node ids
  upgrades: string[]; // node ids
  attacks: { from: string; target: string }[];
  banks: { give: ResourceType; get: ResourceType }[];
  tradeWith: FactionId[];
  accept: boolean;
  decline: boolean;
}

export function legalMoves(game: GameState | null, you: FactionId | null): LegalMoves {
  const allowed = (action: Action) => !!game && !!you && applyAction(game, action, you, () => 0).ok;
  const mine = !!game && currentFaction(game) === you;
  const nodes = mine ? Object.keys(game!.nodes) : [];
  return {
    roll: allowed({ type: 'ROLL' }),
    deliver: allowed({ type: 'DELIVER' }),
    endTurn: allowed({ type: 'END_TURN' }),
    routes: mine ? Object.keys(game!.lanes).filter((laneId) => allowed({ type: 'BUILD_ROUTE', laneId })) : [],
    ports: nodes.filter((nodeId) => allowed({ type: 'BUILD_PORT', nodeId })),
    upgrades: nodes.filter((nodeId) => allowed({ type: 'UPGRADE', nodeId })),
    attacks: nodes
      .filter((from) => game!.nodes[from].owner === you)
      .flatMap((from) => neighbours(game!, from).map((target) => ({ from, target })))
      .filter((pair) => allowed({ type: 'ATTACK', ...pair })),
    banks: mine
      ? RESOURCE_TYPES.flatMap((give) => RESOURCE_TYPES.map((get) => ({ give, get }))).filter((b) => allowed({ type: 'BANK', ...b }))
      : [],
    // An offer needs something to give; whether these two may trade at all does not depend on what.
    tradeWith:
      mine && game!.phase === 'action' && !game!.pendingTrade && game!.players[you!].embargoRounds === 0 && RESOURCE_TYPES.some((t) => game!.players[you!].resources[t] > 0)
        ? FACTION_IDS.filter((f) => f !== you && game!.players[f].embargoRounds === 0)
        : [],
    accept: allowed({ type: 'TRADE_ACCEPT' }),
    decline: allowed({ type: 'TRADE_DECLINE' }),
  };
}
