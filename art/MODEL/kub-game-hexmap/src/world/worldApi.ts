// What the 3D world exports to the rules engine (person 1) and the HUD (person 3).
import { create } from 'zustand';
import { useGame } from '../game/store';
import type { CameraPreset, CutscenePayload } from '../game/gameTypes';

export interface WorldHandlers {
  onNodeClick: (nodeId: string) => void;
  onLaneClick: (laneId: string) => void;
}

let handlers: WorldHandlers = {
  onNodeClick: (id) => console.info('[world] node', id),
  onLaneClick: (id) => console.info('[world] lane', id),
};

/** Person 1 calls this once to receive clicks from the map. */
export function setWorldHandlers(next: Partial<WorldHandlers>) {
  handlers = { ...handlers, ...next };
}

export const onNodeClick = (id: string) => handlers.onNodeClick(id);
export const onLaneClick = (id: string) => handlers.onLaneClick(id);

let nextId = 1;
/** Queue a cutscene; the 3D layer plays it and removes it when done. */
export function playCutscene(payload: CutscenePayload) {
  useGame.setState((s) => ({ cutscenes: [...s.cutscenes, { ...payload, id: nextId++ }] }));
}

/** HUD camera buttons call this: 'map' | 'table' | 'west' | 'east'. */
export function setCameraPreset(camera: CameraPreset) {
  useGame.setState({ camera });
}

/** Which tile the pirate ship is blockading (it produces nothing). World-side until the rules own it. */
export const usePirate = create<{ tileId: string | null }>(() => ({ tileId: 'cape' }));
export function movePirate(tileId: string | null) {
  usePirate.setState({ tileId });
}
