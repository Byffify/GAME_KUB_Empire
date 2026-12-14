// Shared data contract between the rules engine, the 3D board and the HUD.
// Tell the team before changing anything here.

export type FactionId = 'spain' | 'england' | 'portugal' | 'netherlands';
export type ResourceType = 'Gold' | 'Silver' | 'Spice' | 'Sugar' | 'Timber';
export type BuildingType = 'home' | 'port' | 'colony' | null;
export type Resources = Record<ResourceType, number>;

export interface MapNode {
  id: string;
  name: string;
  lore: string;
  resource: ResourceType | null;
  diceNumber: number | null; // never 7
  isDiscovery: boolean;
  discoveredBy: FactionId | null; // permanent, survives capture
  owner: FactionId | null;
  building: BuildingType;
  plagueRounds: number; // > 0: produces nothing
  goldRushRounds: number; // > 0: produces x2
  pos3D: [number, number]; // [x, z] on the table
}

export interface SeaLane {
  id: string; // 'from-to'
  from: string;
  to: string;
  owner: FactionId | null;
  stormRounds: number; // > 0: no attacks through this lane
}

export interface Player {
  id: FactionId;
  name: string;
  isBot: boolean;
  wallet?: string;
  resources: Resources;
  vp: number;
  deliveryVp: number; // VP earned from delivery orders
  embargoRounds: number; // > 0: no player trades
  tradesCompleted: number;
}

// 'roll': waiting for the current player to roll. 'action': build, trade, attack.
export type Phase = 'lobby' | 'roll' | 'action' | 'ended';

export interface TradeOffer {
  from: FactionId;
  to: FactionId;
  give: Partial<Resources>;
  get: Partial<Resources>;
}

export type EffectId =
  | 'Plague'
  | 'GoldRush'
  | 'Windfall'
  | 'Pirates'
  | 'Embargo'
  | 'Ceasefire'
  | 'Storm';

// What the AI Director (or a fallback card) returns. The engine clamps amounts to 1-2.
export type DirectorEvent = { title: string; narration: string } & (
  | { effect: 'Plague' | 'GoldRush'; targetNode: string }
  | { effect: 'Windfall' | 'Pirates'; targetPlayer: FactionId; amount: number }
  | { effect: 'Embargo'; targetPlayer: FactionId }
  | { effect: 'Ceasefire' }
  | { effect: 'Storm'; targetLane: string }
);

export type FallbackCardId = 'Storm' | 'Pirates' | 'TradeWinds' | 'RoyalCharter' | 'CalmSeas';

export interface FallbackEvent {
  effect: 'Card';
  card: FallbackCardId;
  title: string;
  narration: string;
}

export interface BattleResult {
  attacker: FactionId;
  defender: FactionId;
  from: string;
  target: string;
  attackDie: number;
  defenseDie: number;
  attackTotal: number;
  defenseTotal: number;
  success: boolean;
}

/** A city asking for goods. The first faction to ship them there takes the VP. */
export interface DeliveryOrder {
  destination: string;
  needs: Partial<Resources>;
  vp: 2 | 3;
  roundsLeft: number;
}

export type LogType =
  | 'roll'
  | 'route'
  | 'port'
  | 'colony'
  | 'discovery'
  | 'battle'
  | 'trade'
  | 'bank'
  | 'order'
  | 'delivery'
  | 'event'
  | 'win';

// The UI picks sounds and cutscenes from new entries; the Chronicle is written from them.
export interface LogEntry {
  type: LogType;
  round: number;
  actor: FactionId | null;
  text: string; // English, ready to display
  nodeId?: string;
  laneId?: string;
}

export interface GameState {
  id: string;
  phase: Phase;
  round: number; // 1-10
  turnOrder: FactionId[];
  turnIndex: number; // turnOrder[turnIndex] is the current player
  deadline: number; // epoch ms, 0 = no timer
  lastRoll: [number, number] | null;
  players: Record<FactionId, Player>;
  nodes: Record<string, MapNode>;
  lanes: Record<string, SeaLane>;
  ceasefireRounds: number;
  routesBuiltThisTurn: number; // Portugal's first route each turn is free
  attackedThisTurn: boolean;
  pendingTrade: TradeOffer | null;
  awaitingEvent: boolean; // true after a 7 (or the round 5 twist) until an event is applied
  activeEvent: DirectorEvent | FallbackEvent | null;
  effectSeats: Record<string, number>; // engine bookkeeping for when durations run out
  lastBattle: BattleResult | null;
  order: DeliveryOrder | null; // null after a delivery, until the turn ends
  log: LogEntry[];
  winner: FactionId | null;
}

// The server knows who sent the action; the engine rejects it if it is not their turn
// (trade replies come from the player the offer was sent to).
export type Action =
  | { type: 'ROLL' }
  | { type: 'BUILD_ROUTE'; laneId: string }
  | { type: 'BUILD_PORT'; nodeId: string }
  | { type: 'UPGRADE'; nodeId: string }
  | { type: 'ATTACK'; from: string; target: string }
  | { type: 'DELIVER' }
  | { type: 'BANK'; give: ResourceType; get: ResourceType }
  | { type: 'TRADE_OFFER'; to: FactionId; give: Partial<Resources>; get: Partial<Resources> }
  | { type: 'TRADE_ACCEPT' }
  | { type: 'TRADE_DECLINE' }
  | { type: 'END_TURN' };
