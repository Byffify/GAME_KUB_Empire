// Questions about who can get where on the map.
import { FACTIONS } from './constants';
import type { FactionId, GameState } from './gameTypes';

/** Another player's port or colony: you can arrive there but not pass through. Home ports never block. */
export function isBlocked(s: GameState, f: FactionId, nodeId: string): boolean {
  const { owner, building } = s.nodes[nodeId];
  return owner !== null && owner !== f && building !== 'home';
}

/** Lanes to cross, ignoring ownership, from the closest of the starting nodes. */
export function distance(s: GameState, from: string[], to: string): number {
  const seen = new Set(from);
  let edge = from;
  for (let steps = 0; edge.length > 0; steps++) {
    if (edge.includes(to)) return steps;
    edge = edge.flatMap((node) => neighbours(s, node)).filter((n) => !seen.has(n));
    edge = [...new Set(edge)];
    edge.forEach((n) => seen.add(n));
  }
  return Infinity;
}

export function neighbours(s: GameState, nodeId: string): string[] {
  return Object.values(s.lanes).flatMap((l) => (l.from === nodeId ? [l.to] : l.to === nodeId ? [l.from] : []));
}

/** Can goods travel from the home port to this node along the faction's own calm routes? */
export function canDeliverTo(s: GameState, f: FactionId, destination: string): boolean {
  const lanes = Object.values(s.lanes).filter((l) => l.owner === f && l.stormRounds === 0);
  const home = Object.values(s.nodes).find(n => n.owner === f && n.building === 'home');
  const queue = [home?.id ?? FACTIONS[f].home];
  const seen = new Set(queue);
  for (let i = 0; i < queue.length; i++) {
    const node = queue[i];
    if (node === destination) return true;
    if (isBlocked(s, f, node)) continue;
    for (const { from, to } of lanes) {
      const next = from === node ? to : to === node ? from : null;
      if (next && !seen.has(next)) {
        seen.add(next);
        queue.push(next);
      }
    }
  }
  return false;
}
