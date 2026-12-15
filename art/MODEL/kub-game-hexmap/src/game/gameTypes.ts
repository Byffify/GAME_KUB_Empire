// Shared data contract (PDF section 4). All three teammates import from here.
export type FactionId = 'spain' | 'england' | 'portugal' | 'netherlands';
export type ResourceType = 'Gold' | 'Silver' | 'Spice' | 'Sugar' | 'Timber';
export type BuildingType = 'home' | 'port' | 'colony' | null;

export interface MapNode {
  id: string;
  name: string;
  resource: ResourceType | null;
  diceNumber: number | null; // 4,5,6,8,9,10,11 (no 7)
  isDiscovery: boolean; // Peru, Cape of Good Hope, Spice Islands (+1 VP)
  discoveredBy: FactionId | null;
  owner: FactionId | null;
  building: BuildingType;
  plagueRounds: number;
  goldRushRounds: number;
  pos3D: [number, number]; // [x, z] on the table
}

export interface SeaLane {
  id: string;
  from: string;
  to: string;
  owner: FactionId | null;
  stormRounds: number;
}

export type InteractionMode = 'idle' | 'route' | 'port' | 'colony' | 'attack';

export type CameraPreset = 'map' | 'table' | 'west' | 'east';

export type CutsceneType =
  | 'shipSail'
  | 'discovery'
  | 'storm'
  | 'battle'
  | 'cameraIntro'
  | 'cameraOutro'
  | 'chainTx';

export type CutscenePayload =
  | { type: 'shipSail'; laneId: string; faction: FactionId }
  | { type: 'discovery'; nodeId: string; faction: FactionId }
  | { type: 'storm'; laneId: string }
  | { type: 'battle'; nodeId: string; attacker: FactionId; defender: FactionId }
  | { type: 'cameraIntro' }
  | { type: 'cameraOutro'; winner: FactionId }
  | { type: 'chainTx'; txHash: string };
