import { World } from './world/World';
import { ACTIVE_CHAIN } from './game/chains';
import { useGame } from './game/store';
import { setCameraPreset } from './world/worldApi';
import type { CameraPreset } from './game/gameTypes';

const PRESETS: [CameraPreset, string][] = [
  ['map', '3D Map'],
  ['table', 'Table'],
  ['west', 'West'],
  ['east', 'East'],
];

// Placeholder chrome so the 3D world can be checked alone; person 3's HUD replaces it.
export default function App() {
  const camera = useGame((s) => s.camera);
  return (
    <>
      <World />
      <div className="chain-pill">
        {ACTIVE_CHAIN.name} · {ACTIVE_CHAIN.nativeSymbol}
      </div>
      <div className="camera-bar">
        {PRESETS.map(([id, label]) => (
          <button key={id} className={id === camera ? 'on' : ''} onClick={() => setCameraPreset(id)}>
            {label}
          </button>
        ))}
      </div>
    </>
  );
}
