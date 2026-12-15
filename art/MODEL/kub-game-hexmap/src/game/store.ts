import { create } from 'zustand';
import { INITIAL_LANES, INITIAL_NODES } from './constants';
import type { CameraPreset, CutscenePayload, FactionId, InteractionMode, MapNode, SeaLane } from './gameTypes';

// Person 1's rules engine owns these fields; the 3D world only reads them.
export interface GameState {
  nodes: MapNode[];
  lanes: SeaLane[];
  currentPlayer: FactionId;
  mode: InteractionMode;
  selectedNodeId: string | null;
  cutscenes: (CutscenePayload & { id: number })[];
  camera: CameraPreset;
}

export const useGame = create<GameState>(() => ({
  nodes: INITIAL_NODES,
  lanes: INITIAL_LANES,
  currentPlayer: 'spain',
  mode: 'idle',
  selectedNodeId: null,
  cutscenes: [],
  camera: 'map',
}));
