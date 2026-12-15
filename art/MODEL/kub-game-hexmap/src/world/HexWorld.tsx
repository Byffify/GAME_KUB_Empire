// The hex-tile board: tiles from public/models/hex/hex_tiles.glb (built in Blender), placed by
// hexMap.ts, on a sunset sea. Switched on by HEX_BOARD in flags.ts; the classic map is untouched.
import { CameraControls, Environment, Sky, useGLTF } from '@react-three/drei';
import { useFrame, useLoader } from '@react-three/fiber';
import { useEffect, useLayoutEffect, useMemo, useRef } from 'react';
import {
  BufferGeometry,
  CanvasTexture,
  Color,
  FrontSide,
  ImageLoader,
  Matrix4,
  MeshStandardMaterial,
  Object3D,
  Quaternion,
  SRGBColorSpace,
  Vector3,
  type InstancedMesh,
  type Material,
  type Mesh,
} from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { axialToWorld, BOARD_CENTRE, BOARD_SCALE, CITIES, HEX_MAP, hexCityPoint, type CityId, type HexTile } from './hexMap';

const GLB = '/models/hex/hex_tiles.glb';

const WATER_Y = 0.14; // board metres; tile bases (0–0.30) stand in the water
const WAVE_AMP = 0.05; // board metres
const PLATE_Y = WATER_Y + WAVE_AMP + 0.01;
const PLATE_OPACITY = 0.3;
const PLATE_MARGIN = 1.5; // hex radius of each country's flag plate (tiles are 1.0)
const TOKEN_TOP = 0.462;
const SUN = new Vector3(-60, 7, -90);

const tileWorld = (t: Pick<HexTile, 'q' | 'r'>) => axialToWorld(t.q, t.r);


const hash = (q: number, r: number) => (((q * 73856093) ^ (r * 19349663)) >>> 0);

type Piece = { geometry: BufferGeometry; material: Material };

/** Every mesh under `root`, baked into root space and merged into one geometry per material. */
function bake(root: Object3D): Piece[] {
  root.updateWorldMatrix(true, true);
  const inv = root.matrixWorld.clone().invert();
  const byMat = new Map<Material, BufferGeometry[]>();
  root.traverse((o) => {
    const m = o as Mesh;
    if (!m.isMesh) return;
    const g = new BufferGeometry();
    // Linked duplicates share buffers in the glb: copy before baking each placement in.
    for (const a of ['position', 'normal', 'uv']) g.setAttribute(a, m.geometry.getAttribute(a).clone());
    g.setIndex(m.geometry.getIndex()!.clone());
    g.applyMatrix4(new Matrix4().multiplyMatrices(inv, m.matrixWorld));
    const mat = m.material as Material;
    byMat.set(mat, [...(byMat.get(mat) ?? []), g]);
  });
  return [...byMat].map(([material, gs]) => ({ geometry: mergeGeometries(gs)!, material }));
}

function Instances({ pieces, matrices, pale }: { pieces: Piece[]; matrices: Matrix4[]; pale?: boolean }) {
  if (!matrices.length) return null;
  return (
    <>
      {pieces.map((p, i) => (
        <PieceInstances key={i} piece={p} matrices={matrices} pale={pale} />
      ))}
    </>
  );
}

const paleCache = new Map<Material, Material>();
/** Neutral land: the same material lifted a little toward white. */
function paleOf(m: Material) {
  let p = paleCache.get(m);
  if (!p) {
    const c = (m as MeshStandardMaterial).clone();
    c.emissive = new Color('#fff1dc');
    c.emissiveIntensity = 0.08;
    paleCache.set(m, (p = c));
  }
  return p;
}

function PieceInstances({ piece, matrices, pale }: { piece: Piece; matrices: Matrix4[]; pale?: boolean }) {
  const ref = useRef<InstancedMesh>(null);
  useLayoutEffect(() => {
    const im = ref.current!;
    matrices.forEach((m, i) => im.setMatrixAt(i, m));
    im.instanceMatrix.needsUpdate = true;
    im.computeBoundingSphere();
  }, [matrices]);
  return (
    <instancedMesh
      ref={ref}
      args={[piece.geometry, pale ? paleOf(piece.material) : piece.material, matrices.length]}
      castShadow
      receiveShadow
    />
  );
}

const at = (x: number, y: number, z: number, rotY = 0, s = 1) =>
  new Matrix4().compose(new Vector3(x, y, z), new Quaternion().setFromAxisAngle(new Vector3(0, 1, 0), rotY), new Vector3(s, s, s));

function useBoard() {
  const { nodes } = useGLTF(GLB);
  return useMemo(() => {
    const pieces = (name: string) => {
      const o = nodes[name];
      if (!o) throw new Error(`hex_tiles.glb has no node '${name}'`);
      return bake(o);
    };
    for (const n of Object.values(nodes)) {
      const m = n as Mesh;
      if (m.isMesh) (m.material as Material).side = FrontSide;
    }

    // Tiles: one instanced set per variant, split into city land and paler neutral land.
    const variants = new Map<string, { city: Matrix4[]; neutral: Matrix4[] }>();
    const all: Matrix4[] = [];
    for (const t of HEX_MAP) {
      const [x, z] = tileWorld(t);
      const h = hash(t.q, t.r);
      const key = `hex_${t.terrain}_${h % 2 ? 'b' : 'a'}`;
      const v = variants.get(key) ?? { city: [], neutral: [] };
      (t.cityId ? v.city : v.neutral).push(at(x, 0, z, ((h >> 3) % 6) * (Math.PI / 3)));
      variants.set(key, v);
      all.push(at(x, 0, z));
    }

    // One post per land corner (each corner is shared by up to three tiles).
    const corners = new Map<string, Matrix4>();
    for (const t of HEX_MAP) {
      const [x, z] = tileWorld(t);
      for (let k = 0; k < 6; k++) {
        const a = ((90 + 60 * k) * Math.PI) / 180;
        const cx = x + Math.cos(a);
        const cz = z - Math.sin(a);
        corners.set(`${Math.round(cx * 100)},${Math.round(cz * 100)}`, at(cx, 0, cz));
      }
    }

    const pads: Matrix4[] = [];
    const tokens: { x: number; z: number; y: number; dice: number | null; star: boolean }[] = [];
    for (const t of HEX_MAP) {
      const [x, z] = tileWorld(t);
      if (t.isCitySpot) pads.push(at(x, 0, z));
      if (t.hasToken) {
        // Ceylon has one dense tile and its marker stands on the pad: its token floats on the water
        // just south of the island instead.
        const shared = t.isCitySpot;
        tokens.push({ x, z: shared ? z + 1.32 : z, y: shared ? WATER_Y - 0.37 : 0, dice: CITIES[t.cityId!].dice, star: t.discovery });
      }
    }
    const stars = tokens.filter((t) => t.star).map((t) => (t.dice === null ? at(t.x, t.y, t.z) : at(t.x, t.y + 0.011, t.z - 0.17, 0, 0.75)));

    return {
      variants: [...variants].map(([key, v]) => ({ key, pieces: pieces(key), ...v })),
      base: { pieces: pieces('hex_base'), matrices: all },
      rim: { pieces: pieces('hex_rim'), matrices: all },
      posts: { pieces: pieces('hex_rim_post'), matrices: [...corners.values()] },
      pads: { pieces: pieces('city_pad'), matrices: pads },
      token: { pieces: pieces('token_number'), matrices: tokens.map((t) => at(t.x, t.y, t.z)) },
      star: { pieces: pieces('marker_discovery'), matrices: stars },
      tokens,
    };
  }, [nodes]);
}

const numberTextures = new Map<number, CanvasTexture>();
/** Dice number with probability pips, red for the likeliest rolls (6 and 8). */
function numberTexture(n: number) {
  let t = numberTextures.get(n);
  if (t) return t;
  const ctx = document.createElement('canvas').getContext('2d')!;
  ctx.canvas.width = ctx.canvas.height = 256;
  const ink = n === 6 || n === 8 ? '#a8231b' : '#3a2718';
  ctx.fillStyle = ink;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = 'bold 132px Georgia, "Times New Roman", serif';
  ctx.fillText(String(n), 128, 116);
  const pips = 6 - Math.abs(7 - n);
  for (let i = 0; i < pips; i++) {
    ctx.beginPath();
    ctx.arc(128 + (i - (pips - 1) / 2) * 24, 206, 8.5, 0, Math.PI * 2);
    ctx.fill();
  }
  t = new CanvasTexture(ctx.canvas);
  t.colorSpace = SRGBColorSpace;
  t.anisotropy = 8;
  numberTextures.set(n, t);
  return t;
}

function NumberDecal({ x, y, z, dice, star }: { x: number; y: number; z: number; dice: number; star: boolean }) {
  const map = numberTexture(dice);
  const s = star ? 0.3 : 0.36;
  return (
    <mesh position={[x, y + TOKEN_TOP + 0.002, z + (star ? 0.04 : 0)]} rotation-x={-Math.PI / 2}>
      <planeGeometry args={[s, s]} />
      <meshStandardMaterial map={map} transparent alphaTest={0.3} depthWrite={false} polygonOffset polygonOffsetFactor={-2} />
    </mesh>
  );
}

const FLAGS = [...new Set(Object.values(CITIES).map((c) => c.flag))];

/** Each country's flag, faint, on the water around its land. */
function FlagPlates() {
  const images = useLoader(ImageLoader, FLAGS.map((f) => `/flags/${f}.png`));
  const plate = useMemo(() => {
    const PX = 24; // canvas pixels per board metre
    const xs = HEX_MAP.map((t) => tileWorld(t)[0]);
    const zs = HEX_MAP.map((t) => tileWorld(t)[1]);
    const pad = 2;
    const x0 = Math.min(...xs) - pad;
    const z0 = Math.min(...zs) - pad;
    const w = Math.max(...xs) + pad - x0;
    const h = Math.max(...zs) + pad - z0;
    const ctx = document.createElement('canvas').getContext('2d')!;
    ctx.canvas.width = Math.ceil(w * PX);
    ctx.canvas.height = Math.ceil(h * PX);
    const imgOf = new Map(FLAGS.map((f, i) => [f, images[i]]));
    for (const c of Object.values(CITIES)) {
      const own = HEX_MAP.filter((t) => t.cityId === c.id).map(tileWorld);
      ctx.save();
      ctx.beginPath();
      for (const [x, z] of own) {
        for (let k = 0; k < 6; k++) {
          const a = ((90 + 60 * k) * Math.PI) / 180;
          const px = (x + PLATE_MARGIN * Math.cos(a) - x0) * PX;
          const pz = (z - PLATE_MARGIN * Math.sin(a) - z0) * PX;
          if (k) ctx.lineTo(px, pz);
          else ctx.moveTo(px, pz);
        }
        ctx.closePath();
      }
      ctx.clip('nonzero');
      // Cover the country's box with the flag, keeping its proportions.
      const bx0 = (Math.min(...own.map((p) => p[0])) - PLATE_MARGIN - x0) * PX;
      const bx1 = (Math.max(...own.map((p) => p[0])) + PLATE_MARGIN - x0) * PX;
      const bz0 = (Math.min(...own.map((p) => p[1])) - PLATE_MARGIN - z0) * PX;
      const bz1 = (Math.max(...own.map((p) => p[1])) + PLATE_MARGIN - z0) * PX;
      const img = imgOf.get(c.flag)!;
      // Kenney flags sit centred in a square canvas at 3:2 or so; crop to the visible band.
      const sw = img.width;
      const sh = img.height * (2 / 3);
      const sy = (img.height - sh) / 2;
      const scale = Math.max((bx1 - bx0) / sw, (bz1 - bz0) / sh);
      const dw = sw * scale;
      const dh = sh * scale;
      ctx.drawImage(img, 0, sy, sw, sh, (bx0 + bx1 - dw) / 2, (bz0 + bz1 - dh) / 2, dw, dh);
      ctx.restore();
    }
    const tex = new CanvasTexture(ctx.canvas);
    tex.colorSpace = SRGBColorSpace;
    tex.anisotropy = 8;
    return { tex, cx: x0 + w / 2, cz: z0 + h / 2, w, h };
  }, [images]);
  return (
    <mesh position={[plate.cx, PLATE_Y, plate.cz]} rotation-x={-Math.PI / 2} renderOrder={1}>
      <planeGeometry args={[plate.w, plate.h]} />
      <meshBasicMaterial map={plate.tex} transparent opacity={PLATE_OPACITY} depthWrite={false} toneMapped={false} />
    </mesh>
  );
}

function Board() {
  const b = useBoard();
  return (
    <group position={[-BOARD_CENTRE[0] * BOARD_SCALE, 0, -BOARD_CENTRE[1] * BOARD_SCALE]} scale={BOARD_SCALE}>
      {b.variants.map((v) => (
        <group key={v.key}>
          <Instances pieces={v.pieces} matrices={v.city} />
          <Instances pieces={v.pieces} matrices={v.neutral} pale />
        </group>
      ))}
      <Instances {...b.base} />
      <Instances {...b.rim} />
      <Instances {...b.posts} />
      <Instances {...b.pads} />
      <Instances {...b.token} />
      <Instances {...b.star} />
      {b.tokens.map((t, i) => (t.dice === null ? null : <NumberDecal key={i} x={t.x} y={t.y} z={t.z} dice={t.dice} star={t.star} />))}
      <FlagPlates />
    </group>
  );
}

/** Sea to the horizon: a waving sheet near the board, a flat one beyond it that fades into fog. */
function Sea() {
  const mat = useMemo(() => {
    const m = new MeshStandardMaterial({ color: '#1d6f8c', roughness: 0.22, metalness: 0.1 });
    const uniforms = { uTime: { value: 0 }, uAmp: { value: WAVE_AMP * BOARD_SCALE } };
    m.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, uniforms);
      s.vertexShader = s.vertexShader
        .replace(
          '#include <common>',
          `#include <common>
          uniform float uTime; uniform float uAmp;
          vec3 wave(vec2 p) {
            float a = p.x * 2.4 + uTime * 1.1, b = p.y * 3.1 - uTime * 0.8, c = (p.x + p.y) * 5.3 + uTime * 1.7;
            float h = 0.5 * sin(a) + 0.35 * sin(b) + 0.15 * sin(c);
            float dx = 0.5 * 2.4 * cos(a) + 0.15 * 5.3 * cos(c);
            float dy = 0.35 * 3.1 * cos(b) + 0.15 * 5.3 * cos(c);
            return vec3(h, dx, dy);
          }`,
        )
        .replace('#include <beginnormal_vertex>', 'vec3 W = wave(position.xy); vec3 objectNormal = normalize(vec3(-uAmp * W.y, -uAmp * W.z, 1.0));')
        .replace('#include <begin_vertex>', 'vec3 transformed = position; transformed.z += uAmp * W.x;');
    };
    return { m, uniforms };
  }, []);
  useFrame((_, dt) => {
    mat.uniforms.uTime.value += dt;
  });
  const y = WATER_Y * BOARD_SCALE;
  return (
    <group>
      <mesh rotation-x={-Math.PI / 2} position-y={y} material={mat.m} receiveShadow>
        <planeGeometry args={[60, 40, 360, 240]} />
      </mesh>
      <mesh rotation-x={-Math.PI / 2} position-y={y - 0.02}>
        <ringGeometry args={[18, 1500, 64, 1]} />
        <meshStandardMaterial color="#1d6f8c" roughness={0.22} metalness={0.1} />
      </mesh>
    </group>
  );
}

function SunsetSky() {
  const sky = <Sky distance={4000} sunPosition={SUN.toArray()} turbidity={7} rayleigh={2.6} mieCoefficient={0.006} mieDirectionalG={0.86} />;
  return (
    <>
      {sky}
      <Environment resolution={256} frames={1}>
        {sky}
      </Environment>
      <fog attach="fog" args={['#e2a37f', 30, 140]} />
      <hemisphereLight args={['#ffd9b8', '#1f3d57', 0.75]} />
      <directionalLight
        position={SUN.clone().normalize().multiplyScalar(30).toArray()}
        color="#ffc08a"
        intensity={2.4}
        castShadow
        shadow-mapSize={[2048, 2048]}
        shadow-camera-left={-11}
        shadow-camera-right={11}
        shadow-camera-top={9}
        shadow-camera-bottom={-9}
        shadow-camera-far={80}
        shadow-bias={-0.0004}
        shadow-normalBias={0.02}
      />
    </>
  );
}

/** Oblique view that eases in from far out when the board appears. */
function HexCamera() {
  const ref = useRef<CameraControls>(null);
  useEffect(() => {
    const c = ref.current!;
    c.setLookAt(0, 24, 30, 0, 0, 0.6, false);
    const id = setTimeout(() => c.setLookAt(0, 4.8, 12.6, 0, 0, -2.2, true), 150);
    if (import.meta.env.DEV) {
      const w = window as unknown as Record<string, unknown>;
      w.__camera = c;
      // Dev check: table [x, z] of every city pad, for top-down verification.
      w.__hexCities = Object.fromEntries((Object.keys(CITIES) as CityId[]).map((id) => [id, hexCityPoint(id)]));
    }
    return () => clearTimeout(id);
  }, []);
  return <CameraControls ref={ref} minDistance={2.5} maxDistance={40} maxPolarAngle={Math.PI / 2.25} smoothTime={0.9} />;
}

export function HexWorld() {
  return (
    <>
      <SunsetSky />
      <Sea />
      <Board />
      <HexCamera />
    </>
  );
}

useGLTF.preload(GLB);
