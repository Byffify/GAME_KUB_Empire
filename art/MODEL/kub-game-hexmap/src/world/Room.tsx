import { useFrame } from '@react-three/fiber';
import { useMemo, useRef } from 'react';
import { CanvasTexture, RepeatWrapping, SRGBColorSpace, type Group, type PointLight } from 'three';
import { FACTION_COLORS } from '../game/constants';
import type { FactionId } from '../game/gameTypes';
import { Model, type ModelKey } from './assets';
import { SHOW } from './flags';

export const TABLE_RADIUS = 12.6;
// Sea is 16.6 × 9.6 (terrain.ts); the rest is the parchment margin.
export const BOARD_W = 18.8;
export const BOARD_H = 11.6;

function plankTexture(base: string, dark: string, planks: number) {
  const ctx = document.createElement('canvas').getContext('2d')!;
  ctx.canvas.width = 1024;
  ctx.canvas.height = 1024;
  const h = 1024 / planks;
  for (let i = 0; i < planks; i++) {
    ctx.fillStyle = i % 2 ? base : dark;
    ctx.fillRect(0, i * h, 1024, h);
    // grain
    for (let g = 0; g < 40; g++) {
      ctx.strokeStyle = `rgba(30,15,5,${0.05 + Math.random() * 0.08})`;
      ctx.lineWidth = 1 + Math.random() * 2;
      const y = i * h + Math.random() * h;
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.bezierCurveTo(300, y + 6, 700, y - 6, 1024, y + Math.random() * 4);
      ctx.stroke();
    }
    ctx.fillStyle = 'rgba(0,0,0,0.55)';
    ctx.fillRect(0, i * h, 1024, 3);
  }
  const t = new CanvasTexture(ctx.canvas);
  t.colorSpace = SRGBColorSpace;
  t.wrapS = t.wrapT = RepeatWrapping;
  t.anisotropy = 8;
  return t;
}

function Lantern() {
  const light = useRef<PointLight>(null);
  const group = useRef<Group>(null);
  useFrame(({ clock }) => {
    const t = clock.elapsedTime;
    if (group.current) group.current.rotation.z = Math.sin(t * 0.8) * 0.06;
    if (light.current) light.current.intensity = 60 + Math.sin(t * 7) * 3 + Math.sin(t * 13) * 2;
  });
  return (
    <group ref={group} position={[0, 15, 0]}>
      <mesh position={[0, -2.5, 0]}>
        <cylinderGeometry args={[0.02, 0.02, 5]} />
        <meshStandardMaterial color="#222" />
      </mesh>
      <mesh position={[0, -5.2, 0]}>
        <cylinderGeometry args={[0.35, 0.45, 0.7, 8]} />
        <meshStandardMaterial color="#ffcf7a" emissive="#ffb347" emissiveIntensity={2} />
      </mesh>
      <pointLight ref={light} position={[0, -5.8, 0]} color="#ffc979" intensity={60} distance={30} decay={1.6} />
    </group>
  );
}

const SEATS: { faction: FactionId; angle: number; model: ModelKey }[] = [
  { faction: 'england', angle: Math.PI, model: 'captainHenry' },
  { faction: 'netherlands', angle: Math.PI / 2, model: 'captainMako' },
  { faction: 'portugal', angle: -Math.PI / 2, model: 'captainAnne' },
  { faction: 'spain', angle: 0, model: 'captainBarbarossa' },
];

/** A pirate captain in a chair at one side of the table, idling. */
function Commander({ faction, angle, model }: (typeof SEATS)[number]) {
  const r = TABLE_RADIUS + 1.5;
  const x = Math.sin(angle) * r;
  const z = Math.cos(angle) * r;
  return (
    <group position={[x, 0, z]} rotation={[0, angle, 0]}>
      {/* chair */}
      <mesh position={[0, -1.4, 0.6]}>
        <boxGeometry args={[2.2, 0.3, 1.8]} />
        <meshStandardMaterial color="#3b2616" />
      </mesh>
      <mesh position={[0, 0.6, 1.5]}>
        <boxGeometry args={[2.2, 4.4, 0.25]} />
        <meshStandardMaterial color="#3b2616" />
      </mesh>
      {/* faction banner on the chair back */}
      <mesh position={[0, 1.6, 1.36]}>
        <planeGeometry args={[1.4, 1.8]} />
        <meshStandardMaterial color={FACTION_COLORS[faction]} side={2} />
      </mesh>
      <group position={[0, -1.25, 0.5]} rotation={[0, Math.PI, 0]}>
        <Model name={model} size={4.6} animate="idle" />
      </group>
    </group>
  );
}

// Props scattered around the board, on the table top.
const PROPS: { model: ModelKey; size: number; at: [number, number]; rot: number }[] = [
  { model: 'chest', size: 1.1, at: [-9.2, 3.2], rot: 0.6 },
  { model: 'barrel', size: 0.9, at: [9.4, 3.0], rot: 0 },
  { model: 'barrel', size: 0.8, at: [9.9, 1.9], rot: 1 },
  { model: 'anchor', size: 1.2, at: [-9.6, -3.4], rot: -0.4 },
  { model: 'cannon', size: 1.2, at: [9.3, -3.6], rot: 2.4 },
  { model: 'bottle', size: 0.6, at: [-3.5, 6.2], rot: 0 },
  { model: 'coins', size: 0.7, at: [3.4, 6.1], rot: 0.3 },
];

function TableProps() {
  return (
    <group>
      {PROPS.map((p, i) => (
        <group key={i} position={[p.at[0], 0, p.at[1]]} rotation={[0, p.rot, 0]}>
          <Model name={p.model} size={p.size} />
        </group>
      ))}
    </group>
  );
}

/** Long-grain wood for the frame, running along u. */
function grainTexture() {
  const ctx = document.createElement('canvas').getContext('2d')!;
  ctx.canvas.width = 1024;
  ctx.canvas.height = 128;
  ctx.fillStyle = '#5a3519';
  ctx.fillRect(0, 0, 1024, 128);
  let seed = 9;
  const rand = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  for (let g = 0; g < 90; g++) {
    const y = rand() * 128;
    ctx.strokeStyle = rand() < 0.5 ? `rgba(25,12,4,${0.15 + rand() * 0.25})` : `rgba(150,95,50,${0.08 + rand() * 0.15})`;
    ctx.lineWidth = 0.6 + rand() * 2.2;
    ctx.beginPath();
    ctx.moveTo(0, y);
    for (let x = 0; x <= 1024; x += 64) ctx.lineTo(x, y + Math.sin(x * 0.006 + g) * 3 + (rand() - 0.5) * 1.5);
    ctx.stroke();
  }
  // A few knots.
  for (let i = 0; i < 4; i++) {
    const x = rand() * 1024;
    const y = 20 + rand() * 88;
    for (let r = 12; r > 1; r -= 3) {
      ctx.strokeStyle = 'rgba(30,14,5,0.35)';
      ctx.beginPath();
      ctx.ellipse(x, y, r * 2.2, r * 0.7, 0, 0, Math.PI * 2);
      ctx.stroke();
    }
  }
  const t = new CanvasTexture(ctx.canvas);
  t.colorSpace = SRGBColorSpace;
  t.wrapS = t.wrapT = RepeatWrapping;
  t.anisotropy = 8;
  return t;
}

/** Thick carved wood frame: outer rail, raised moulding, inner lip, carved corner blocks. */
function MapFrame() {
  const t = 0.8; // rail width
  const h = 0.5; // rail height above the table
  const grain = useMemo(() => {
    const along = grainTexture();
    along.repeat.set(4, 1);
    const across = along.clone();
    across.rotation = Math.PI / 2;
    across.center.set(0.5, 0.5);
    across.repeat.set(3, 1);
    return { along, across };
  }, []);
  const W = BOARD_W + t;
  const H = BOARD_H + t;
  const rails: { x: number; z: number; len: number; alongX: boolean }[] = [
    { x: 0, z: -H / 2, len: BOARD_W, alongX: true },
    { x: 0, z: H / 2, len: BOARD_W, alongX: true },
    { x: -W / 2, z: 0, len: BOARD_H, alongX: false },
    { x: W / 2, z: 0, len: BOARD_H, alongX: false },
  ];
  return (
    <group>
      {rails.map((r, i) => {
        const map = r.alongX ? grain.along : grain.across;
        const sx = r.alongX ? r.len : t;
        const sz = r.alongX ? t : r.len;
        // Inner side of this rail points toward the board centre.
        const inward = r.alongX ? [0, -Math.sign(r.z)] : [-Math.sign(r.x), 0];
        return (
          <group key={i} position={[r.x, 0, r.z]}>
            <mesh position={[0, h / 2 - 0.05, 0]} castShadow receiveShadow>
              <boxGeometry args={[sx, h, sz]} />
              <meshStandardMaterial map={map} color="#a07050" roughness={0.6} />
            </mesh>
            {/* raised moulding along the middle */}
            <mesh position={[0, h - 0.02, 0]} castShadow>
              <boxGeometry args={[r.alongX ? sx : t * 0.45, 0.1, r.alongX ? t * 0.45 : sz]} />
              <meshStandardMaterial map={map} color="#b88660" roughness={0.5} />
            </mesh>
            {/* gilt bead on the moulding */}
            <mesh position={[0, h + 0.035, 0]}>
              <boxGeometry args={[r.alongX ? sx : 0.05, 0.02, r.alongX ? 0.05 : sz]} />
              <meshStandardMaterial color="#c79a4a" metalness={0.7} roughness={0.35} />
            </mesh>
            {/* stepped inner lip down to the parchment */}
            <mesh position={[(inward[0] * t) / 2.6, h * 0.42, (inward[1] * t) / 2.6]} castShadow>
              <boxGeometry args={[r.alongX ? sx : 0.12, h * 0.5, r.alongX ? 0.12 : sz]} />
              <meshStandardMaterial map={map} color="#7a5236" roughness={0.6} />
            </mesh>
          </group>
        );
      })}
      {[[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([sx, sz], i) => (
        <group key={i} position={[(sx * W) / 2, 0, (sz * H) / 2]}>
          <mesh position={[0, h / 2, 0]} castShadow receiveShadow>
            <boxGeometry args={[t * 1.15, h + 0.12, t * 1.15]} />
            <meshStandardMaterial map={grain.along} color="#8a5c3c" roughness={0.6} />
          </mesh>
          <mesh position={[0, h + 0.08, 0]} castShadow>
            <cylinderGeometry args={[t * 0.36, t * 0.42, 0.08, 16]} />
            <meshStandardMaterial color="#c79a4a" metalness={0.75} roughness={0.35} />
          </mesh>
          <mesh position={[0, h + 0.15, 0]} castShadow>
            <sphereGeometry args={[t * 0.16, 16, 10]} />
            <meshStandardMaterial color="#d8ac58" metalness={0.8} roughness={0.3} />
          </mesh>
        </group>
      ))}
      <mesh position={[0, 0.02, 0]} receiveShadow>
        <boxGeometry args={[BOARD_W, 0.08, BOARD_H]} />
        <meshStandardMaterial color="#3a2414" />
      </mesh>
    </group>
  );
}

export function Room() {
  const floorTex = useMemo(() => {
    const t = plankTexture('#3a2617', '#2f1e12', 8);
    t.repeat.set(6, 6);
    return t;
  }, []);
  const tableTex = useMemo(() => {
    const t = plankTexture('#8a5a30', '#7a4e28', 10);
    t.repeat.set(1.5, 1.5);
    return t;
  }, []);
  return (
    <group>
      {/* floor and walls */}
      <mesh position={[0, -4, 0]} rotation-x={-Math.PI / 2} receiveShadow>
        <planeGeometry args={[80, 80]} />
        <meshStandardMaterial map={floorTex} roughness={0.9} />
      </mesh>
      {[0, 1, 2, 3].map((i) => (
        <mesh key={i} position={[Math.sin((i * Math.PI) / 2) * 30, 6, Math.cos((i * Math.PI) / 2) * 30]} rotation-y={(i * Math.PI) / 2 + Math.PI}>
          <planeGeometry args={[60, 20]} />
          <meshStandardMaterial color="#1a120c" />
        </mesh>
      ))}

      {/* octagonal table */}
      <mesh position={[0, -0.3, 0]} rotation-y={Math.PI / 8} receiveShadow castShadow>
        <cylinderGeometry args={[TABLE_RADIUS, TABLE_RADIUS, 0.6, 8]} />
        <meshStandardMaterial map={tableTex} roughness={0.75} />
      </mesh>
      <mesh position={[0, -0.02, 0]} rotation-y={Math.PI / 8}>
        <cylinderGeometry args={[TABLE_RADIUS + 0.15, TABLE_RADIUS + 0.15, 0.1, 8, 1, true]} />
        <meshStandardMaterial color="#8c6a2e" metalness={0.8} roughness={0.35} side={2} />
      </mesh>
      <mesh position={[0, -2.2, 0]}>
        <cylinderGeometry args={[1.4, 2.4, 3.6, 8]} />
        <meshStandardMaterial color="#2a1a0e" />
      </mesh>

      <MapFrame />
      {SHOW.roomDecor && <TableProps />}

      {SHOW.roomDecor && <Lantern />}
      <ambientLight intensity={0.25} color="#b9a48a" />
      <hemisphereLight args={['#ffe6c4', '#3a2616', 0.7]} />
      {/* Warm low sun from the right: long soft shadows off the mountains and frame. */}
      <directionalLight
        position={[14, 10, 3]}
        color="#ffd29a"
        intensity={3.2}
        castShadow
        shadow-mapSize={[4096, 4096]}
        shadow-bias={-0.0004}
        shadow-normalBias={0.02}
        shadow-camera-left={-12}
        shadow-camera-right={12}
        shadow-camera-top={8}
        shadow-camera-bottom={-8}
        shadow-camera-near={1}
        shadow-camera-far={40}
      />
      {/* Cool fill from the opposite side so the shadow side stays readable. */}
      <directionalLight position={[-10, 6, -4]} color="#9fb8d8" intensity={0.5} />

      {SHOW.roomDecor && SEATS.map((s) => <Commander key={s.faction} {...s} />)}
    </group>
  );
}
