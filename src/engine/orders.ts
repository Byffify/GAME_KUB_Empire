// Delivery orders: one is open at a time, and filling it is the main way to score.
import { FACTIONS, FACTION_IDS, RESOURCE_TYPES } from './constants';
import { distance } from './network';
import type { DeliveryOrder, GameState } from './gameTypes';
import { addLog, randInt, type Rng } from './util';

export const ORDER_ROUNDS = 2;
const NEAR_LANES = 2;

const homes = () => FACTION_IDS.map((f) => FACTIONS[f].home);

/** 2 VP within two lanes of the nearest home port, otherwise 3. */
export const orderVp = (s: GameState, destination: string): 2 | 3 =>
  distance(s, homes(), destination) <= NEAR_LANES ? 2 : 3;

/** Announces a new order: a random city (never a home port) asks for goods it does not make itself. */
export function issueOrder(s: GameState, rng: Rng) {
  const cities = Object.values(s.nodes).filter((n) => !homes().includes(n.id));
  const city = cities[randInt(rng, cities.length)];
  const goods = RESOURCE_TYPES.filter((t) => t !== city.resource);
  const [main] = goods.splice(randInt(rng, goods.length), 1);
  const side = goods[randInt(rng, goods.length)];
  const order: DeliveryOrder = {
    destination: city.id,
    needs: { [main]: 2, [side]: 1 },
    vp: orderVp(s, city.id),
    roundsLeft: ORDER_ROUNDS,
  };
  s.order = order;
  s.effectSeats.order = s.turnIndex;
  const wanted = `2 ${main} + 1 ${side}`;
  addLog(s, 'order', null, `${city.name} wants ${wanted} (${order.vp} VP)`, { nodeId: city.id });
}

/** Called once after each turn: an unfilled order runs out, and a missing one is replaced. */
export function tickOrder(s: GameState, rng: Rng) {
  if (s.order && s.effectSeats.order === s.turnIndex) {
    s.order.roundsLeft -= 1;
    if (s.order.roundsLeft === 0) s.order = null;
  }
  if (!s.order) issueOrder(s, rng);
}
