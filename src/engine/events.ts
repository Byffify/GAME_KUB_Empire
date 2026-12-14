// Applies AI Director events and fallback cards. AI output is untrusted: every target is
// checked and every number is clamped here.
import { FACTIONS, FACTION_IDS, RESOURCE_TYPES } from './constants';
import type { DirectorEvent, FactionId, FallbackCardId, GameState } from './gameTypes';
import { addLog, currentFaction, discardRandom, fail, ok, randInt, totalResources, type Result, type Rng } from './util';

export const FALLBACK_CARDS: Record<FallbackCardId, { title: string; narration: string }> = {
  Storm: { title: 'Storm', narration: 'A great gale sweeps the oceans. Overloaded holds are thrown to the sea.' },
  Pirates: { title: 'Pirates', narration: 'Black sails on the horizon. The richest treasury pays the price.' },
  TradeWinds: { title: 'Trade Winds', narration: 'Fair winds fill every sail, and every harbour receives new cargo.' },
  RoyalCharter: { title: 'Royal Charter', narration: 'The crown grants a charter, with gold and spice to match.' },
  CalmSeas: { title: 'Calm Seas', narration: 'The water lies still. Sailors trade stories under quiet stars.' },
};

const has = (record: object, key: string) => Object.prototype.hasOwnProperty.call(record, key);
const clampAmount = (n: number) => (Number.isFinite(n) ? Math.min(2, Math.max(1, Math.floor(n))) : 1);

function randomResource(s: GameState, faction: FactionId, count: number, rng: Rng) {
  for (let i = 0; i < count; i++) {
    s.players[faction].resources[RESOURCE_TYPES[randInt(rng, RESOURCE_TYPES.length)]] += 1;
  }
}

/** A duration of N lasts N full rounds, counted from the turn it was applied. */
function lasts(s: GameState, key: string) {
  s.effectSeats[key] = s.turnIndex;
}

function finish(s: GameState, event: NonNullable<GameState['activeEvent']>): Result {
  s.activeEvent = event;
  s.awaitingEvent = false;
  addLog(s, 'event', null, `${event.title}: ${event.narration}`);
  return ok(s);
}

export function applyEvent(state: GameState, event: DirectorEvent, rng: Rng = Math.random): Result {
  if (!state.awaitingEvent || state.phase === 'ended') return fail('No event is expected now');
  if (typeof event.title !== 'string' || typeof event.narration !== 'string') return fail('Event needs a title and narration');
  const s = structuredClone(state);

  switch (event.effect) {
    case 'Plague':
    case 'GoldRush': {
      if (!has(s.nodes, event.targetNode) || !s.nodes[event.targetNode].resource) return fail('Unknown or barren node');
      const field = event.effect === 'Plague' ? 'plagueRounds' : 'goldRushRounds';
      s.nodes[event.targetNode][field] = 2;
      lasts(s, `${field}:${event.targetNode}`);
      break;
    }
    case 'Windfall':
    case 'Pirates': {
      if (!FACTION_IDS.includes(event.targetPlayer)) return fail('Unknown player');
      const amount = clampAmount(event.amount);
      if (event.effect === 'Windfall') randomResource(s, event.targetPlayer, amount, rng);
      else discardRandom(s.players[event.targetPlayer].resources, amount, rng);
      break;
    }
    case 'Embargo': {
      if (!FACTION_IDS.includes(event.targetPlayer)) return fail('Unknown player');
      s.players[event.targetPlayer].embargoRounds = 1;
      lasts(s, `embargo:${event.targetPlayer}`);
      const offer = s.pendingTrade;
      if (offer && (offer.from === event.targetPlayer || offer.to === event.targetPlayer)) s.pendingTrade = null;
      break;
    }
    case 'Ceasefire':
      s.ceasefireRounds = 1;
      lasts(s, 'ceasefire');
      break;
    case 'Storm':
      if (!has(s.lanes, event.targetLane)) return fail('Unknown lane');
      s.lanes[event.targetLane].stormRounds = 2;
      lasts(s, `storm:${event.targetLane}`);
      break;
    default:
      return fail('Unknown effect');
  }
  return finish(s, event);
}

export function drawFallbackCard(rng: Rng = Math.random): FallbackCardId {
  const ids = Object.keys(FALLBACK_CARDS) as FallbackCardId[];
  return ids[randInt(rng, ids.length)];
}

export function applyFallbackCard(state: GameState, card: FallbackCardId, rng: Rng = Math.random): Result {
  if (!state.awaitingEvent || state.phase === 'ended') return fail('No event is expected now');
  const s = structuredClone(state);

  switch (card) {
    case 'Storm':
      for (const p of Object.values(s.players)) {
        const total = totalResources(p.resources);
        if (total > 7) discardRandom(p.resources, Math.floor(total / 2), rng);
      }
      break;
    case 'Pirates': {
      // Ties go to whoever is earliest in turn order.
      const richest = s.turnOrder.reduce((a, b) => (s.players[b].resources.Gold > s.players[a].resources.Gold ? b : a));
      const { resources } = s.players[richest];
      if (resources.Gold > 0) {
        resources.Gold -= 1;
        addLog(s, 'event', richest, `${FACTIONS[richest].name} loses 1 Gold to pirates`);
      }
      break;
    }
    case 'TradeWinds':
      for (const faction of s.turnOrder) randomResource(s, faction, 1, rng);
      break;
    case 'RoyalCharter': {
      const { resources } = s.players[currentFaction(s)];
      resources.Gold += 1;
      resources.Spice += 1;
      break;
    }
    case 'CalmSeas':
      break;
  }
  return finish(s, { effect: 'Card', card, ...FALLBACK_CARDS[card] });
}

/** Called once after each turn, with turnIndex already on the next player. */
export function tickEffects(s: GameState) {
  const due = (key: string) => s.effectSeats[key] === s.turnIndex;
  if (s.ceasefireRounds > 0 && due('ceasefire')) s.ceasefireRounds -= 1;
  for (const node of Object.values(s.nodes)) {
    if (node.plagueRounds > 0 && due(`plagueRounds:${node.id}`)) node.plagueRounds -= 1;
    if (node.goldRushRounds > 0 && due(`goldRushRounds:${node.id}`)) node.goldRushRounds -= 1;
  }
  for (const lane of Object.values(s.lanes)) {
    if (lane.stormRounds > 0 && due(`storm:${lane.id}`)) lane.stormRounds -= 1;
  }
  for (const p of Object.values(s.players)) {
    if (p.embargoRounds > 0 && due(`embargo:${p.id}`)) p.embargoRounds -= 1;
  }
}
