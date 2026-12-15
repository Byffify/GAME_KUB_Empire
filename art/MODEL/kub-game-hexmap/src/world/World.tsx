import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { CameraControls, Line } from '@react-three/drei';
import { Suspense, useEffect, useMemo, useRef, useState } from 'react';
import { CanvasTexture, CatmullRomCurve3, DoubleSide, SRGBColorSpace, Vector3, type Mesh } from 'three';
import { Label } from './Label';
import { useGame } from '../game/store';
import { FACTION_COLORS, FACTION_TAG } from '../game/constants';
import type { CameraPreset, FactionId, MapNode, SeaLane } from '../game/gameTypes';
import { onLaneClick, onNodeClick } from './worldApi';
import { BUILDING_MODELS, Model } from './assets';
import { Room } from './Room';
import { HEX_BOARD, SHOW } from './flags';
import { HexWorld } from './HexWorld';
import { PAD_TOP } from './hexMap';
import { HEX_LANE_Y, hexBoardLanes, hexLaneRoutes, hexWrapSigns } from './hexLanes';
import { LABEL_NUDGE, posOf } from './places';
import { isSea, seaRoutes } from './seaRoute';

/** Markers are shrunk so neighbouring cities on the real map don't overlap. */
const NODE_SCALE = 0.62;
/** On the hex board the marker fits inside its city_pad. */
const HEX_NODE_SCALE = 0.42;
import { Board, DiscoveryRing, groundY, LAND_Y, Landmark } from './Continents';
import { Territory } from './Territory';

const LANE_Y = LAND_Y + 0.02;
const LANE_HIT_WIDTH = 0.25;
const ROUTE_GOLD = '#f3c74f';

// [camera position, look-at target]
const CAMERA_PRESETS: Record<CameraPreset, [number, number, number, number, number, number]> = {
  map: [-0.5, 12.6, 12.4, 0, 0, 0.35],
  table: [0, 13.5, 19.5, 0, 0, -2],
  west: [-4.5, 7, 5.5, -4.8, 0, -1],
  east: [4.2, 7, 5.5, 3.6, 0, -1],
};

function setCursor(pointer: boolean) {
  document.body.style.cursor = pointer ? 'pointer' : '';
}

/**
 * Sea routes bow outward like the dotted voyages on the reference maps. Each bows to
 * whichever side keeps its middle further from other places, so no city sits on a route.
 */
let routeCache: Map<string, [number, number][]> | null = null;
/**
 * Every lane as a real voyage: around continents, not across them. Lanes that share a
 * corridor are nudged apart so each stays readable and clickable on its own.
 */
function laneRoutes(nodes: MapNode[], lanes: SeaLane[]) {
  if (HEX_BOARD) return hexLaneRoutes();
  if (routeCache) return routeCache;
  const byId = new Map(nodes.map((n) => [n.id, n]));
  const routes = new Map<string, [number, number][]>();
  const known = lanes.filter((l) => byId.has(l.from) && byId.has(l.to));
  const paths = seaRoutes(known.map((l) => [posOf(byId.get(l.from)!), posOf(byId.get(l.to)!)]));
  known.forEach((l, i) => routes.set(l.id, paths[i].map(([x, z]) => [x, z] as [number, number])));
  const GAP = 0.22;
  const all = [...routes.entries()];
  for (let iter = 0; iter < 6; iter++) {
    for (const [id, pts] of all) {
      for (let i = 2; i < pts.length - 2; i++) {
        let px = 0;
        let pz = 0;
        for (const [other, ops] of all) {
          if (other === id) continue;
          for (const q of ops) {
            const dx = pts[i][0] - q[0];
            const dz = pts[i][1] - q[1];
            const d = Math.hypot(dx, dz);
            if (d < GAP && d > 1e-4) {
              px += (dx / d) * (GAP - d) * 0.5;
              pz += (dz / d) * (GAP - d) * 0.5;
            } else if (d <= 1e-4) {
              // Exactly shared: split by id order.
              px += id < other ? 0.03 : -0.03;
            }
          }
        }
        const next: [number, number] = [pts[i][0] + px, pts[i][1] + pz];
        if (isSea(next) || !isSea(pts[i])) pts[i] = next;
      }
      // Keep the line smooth after nudging.
      for (let i = 1; i < pts.length - 1; i++) {
        pts[i] = [(pts[i - 1][0] + pts[i][0] * 2 + pts[i + 1][0]) / 4, (pts[i - 1][1] + pts[i][1] * 2 + pts[i + 1][1]) / 4];
      }
    }
  }
  return (routeCache = routes);
}

function laneCurve(lane: SeaLane, nodes: MapNode[], lanes: SeaLane[], routeId = lane.id): [number, number, number][] {
  // Over land legs (inland places) the route rides just above the tiles and hills.
  return (laneRoutes(nodes, lanes).get(routeId) ?? []).map(([x, z]) => [x, HEX_BOARD ? HEX_LANE_Y : Math.max(LANE_Y, groundY(x, z) + 0.035), z]);
}

/** The point of a lane least crowded by other lanes and places: where a click is unambiguous. */
function laneClickPoint(lane: SeaLane, nodes: MapNode[], lanes: SeaLane[]) {
  const pts = laneCurve(lane, nodes, lanes);
  // A short overland link has one sensible spot: its middle.
  if (pts.length < 10) {
    const [a, b] = [pts[(pts.length >> 1) - 1], pts[pts.length >> 1]];
    return [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2] as [number, number, number];
  }
  const others = [...laneRoutes(nodes, lanes).entries()].filter(([id]) => id !== lane.id).flatMap(([, p]) => p);
  const places = nodes.map(posOf);
  let best = pts[pts.length >> 1];
  let bestScore = -Infinity;
  for (let i = Math.floor(pts.length * 0.2); i < pts.length * 0.8; i++) {
    const [x, , z] = pts[i];
    const dLane = Math.min(...others.map(([ox, oz]) => Math.hypot(x - ox, z - oz)));
    const dNode = Math.min(...places.map(([ox, oz]) => Math.hypot(x - ox, z - oz)));
    const score = Math.min(dLane, dNode * 0.7);
    if (score > bestScore) {
      bestScore = score;
      best = pts[i];
    }
  }
  return best;
}

const bannerCache = new Map<string, CanvasTexture>();
/** Faction banner cloth: the faction's historical flag, with a drawn colour+tag stand-in until it loads. */
function bannerTexture(faction: FactionId) {
  let t = bannerCache.get(faction);
  if (t) return t;
  const ctx = document.createElement('canvas').getContext('2d')!;
  ctx.canvas.width = 256;
  ctx.canvas.height = 160;
  ctx.fillStyle = FACTION_COLORS[faction];
  ctx.fillRect(0, 0, 256, 160);
  ctx.fillStyle = 'rgba(255,248,230,0.85)';
  ctx.fillRect(0, 66, 256, 28);
  ctx.fillRect(84, 0, 28, 160);
  ctx.strokeStyle = 'rgba(30,20,10,0.6)';
  ctx.lineWidth = 10;
  ctx.strokeRect(5, 5, 246, 150);
  ctx.fillStyle = '#1e140a';
  ctx.font = '900 56px "Segoe UI", system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(FACTION_TAG[faction], 190, 42);
  t = new CanvasTexture(ctx.canvas);
  t.colorSpace = SRGBColorSpace;
  bannerCache.set(faction, t);
  // Real period flag (public/flags, public domain) replaces the drawn stand-in once loaded.
  const tex = t;
  const img = new Image();
  img.onload = () => {
    ctx.drawImage(img, 0, 0, 256, 160);
    ctx.strokeStyle = 'rgba(30,20,10,0.55)';
    ctx.lineWidth = 6;
    ctx.strokeRect(3, 3, 250, 154);
    tex.needsUpdate = true;
  };
  img.src = `${import.meta.env.BASE_URL}flags/${faction}.svg`;
  return t;
}

/** A banner planted in the ground for the owner; a plain Pirate Kit post when unclaimed. */
function Flag({ owner }: { owner: FactionId | null }) {
  const cloth = useRef<Mesh>(null);
  const seed = useMemo(() => Math.random() * 10, []);
  useFrame(({ clock }) => {
    if (cloth.current) cloth.current.rotation.y = Math.sin(clock.elapsedTime * 2.2 + seed) * 0.22;
  });
  if (!owner) {
    return (
      <group position={[0.2, 0, -0.25]}>
        <Model name="flagPost" size={0.9} />
      </group>
    );
  }
  return (
    <group position={[0.2, 0, -0.25]}>
      {/* stone cairn the pole is planted in */}
      <mesh position={[0, 0.05, 0]} castShadow raycast={() => null}>
        <cylinderGeometry args={[0.07, 0.11, 0.1, 7]} />
        <meshStandardMaterial color="#8d8172" roughness={1} flatShading />
      </mesh>
      <mesh position={[0, 0.75, 0]} castShadow raycast={() => null}>
        <cylinderGeometry args={[0.018, 0.024, 1.5, 6]} />
        <meshStandardMaterial color="#4a3423" />
      </mesh>
      <mesh position={[0, 1.52, 0]} raycast={() => null}>
        <sphereGeometry args={[0.04, 10, 8]} />
        <meshStandardMaterial color="#d9ad55" metalness={0.8} roughness={0.3} />
      </mesh>
      <mesh ref={cloth} position={[0.27, 1.27, 0]} castShadow raycast={() => null}>
        <planeGeometry args={[0.52, 0.33, 6, 1]} />
        <meshStandardMaterial map={bannerTexture(owner)} side={DoubleSide} roughness={0.9} />
      </mesh>
    </group>
  );
}

function Building({ node }: { node: MapNode }) {
  if (!node.building) return null;
  const { model, size } = BUILDING_MODELS[node.building];
  return <Model name={model} size={size} />;
}

function NodeMarker({ node }: { node: MapNode }) {
  const [hover, setHover] = useState(false);
  const [x, z] = posOf(node);
  const color = node.owner ? FACTION_COLORS[node.owner] : '#efe3c2';
  return (
    <group position={[x, HEX_BOARD ? PAD_TOP : groundY(x, z), z]} scale={HEX_BOARD ? HEX_NODE_SCALE : NODE_SCALE}>
      <group
        onClick={(e) => {
          e.stopPropagation();
          onNodeClick(node.id);
        }}
        onPointerOver={(e) => {
          e.stopPropagation();
          setHover(true);
          setCursor(true);
        }}
        onPointerOut={() => {
          setHover(false);
          setCursor(false);
        }}
      >
        <mesh castShadow position={[0, 0.03, 0]}>
          <cylinderGeometry args={[0.26, 0.29, 0.06, 20]} />
          <meshStandardMaterial color={color} emissive={hover ? '#ffcc55' : '#000'} emissiveIntensity={0.7} />
        </mesh>
      </group>
      {SHOW.buildings && (
        <group position={[0, 0.06, 0]}>
          <Building node={node} />
        </group>
      )}
      {SHOW.goods && <Landmark node={node} />}
      {SHOW.flags && <Flag owner={node.owner} />}
      {node.isDiscovery && <DiscoveryRing />}
      {SHOW.labels && (
        <Label
          node={node}
          position={HEX_BOARD ? [0, 1.9, 0] : [0.12 + (LABEL_NUDGE[node.id]?.[0] ?? 0), 0.62, -0.12 + (LABEL_NUDGE[node.id]?.[1] ?? 0)]}
        />
      )}
    </group>
  );
}

/** Chevrons along a route, pointing from its first place to its second. */
function LaneArrows({ points, color }: { points: [number, number, number][]; color: string }) {
  const arrows = useMemo(() => {
    const out: { pos: [number, number, number]; rot: number }[] = [];
    for (const t of [0.3, 0.5, 0.7]) {
      const i = Math.min(points.length - 2, Math.max(1, Math.round(t * (points.length - 1))));
      const [ax, ay, az] = points[i - 1];
      const [bx, , bz] = points[i + 1];
      out.push({ pos: [points[i][0], Math.max(ay, points[i][1]) + 0.03, points[i][2]], rot: Math.atan2(bx - ax, bz - az) });
    }
    return out;
  }, [points]);
  return (
    <>
      {arrows.map((a, i) => (
        <group key={i} position={a.pos} rotation-y={a.rot}>
          <mesh rotation-x={Math.PI / 2} raycast={() => null}>
            <coneGeometry args={[0.075, 0.16, 3]} />
            <meshStandardMaterial color={color} emissive={color} emissiveIntensity={0.25} roughness={0.5} />
          </mesh>
        </group>
      ))}
    </>
  );
}

function LaneLine({
  lane,
  nodes,
  lanes,
  routeId = lane.id,
  playable = true,
}: {
  lane: SeaLane;
  nodes: MapNode[];
  lanes: SeaLane[];
  /** Which route to draw (a wrapping lane on the hex board has two). */
  routeId?: string;
  /** false: drawn only; the game's rules don't have this lane yet, so it takes no clicks. */
  playable?: boolean;
}) {
  const [hover, setHover] = useState(false);
  const points = useMemo(() => laneCurve(lane, nodes, lanes, routeId), [lane, nodes, lanes, routeId]);
  // Hit strips stay clear of city discs: wide berth for other cities, less for this lane's own ends.
  const places = useMemo(() => {
    const ends = nodes.filter((n) => n.id === lane.from || n.id === lane.to).map(posOf);
    // A very short lane would lose every strip to its ends' berth; shrink the berth to fit.
    const span = ends.length === 2 ? Math.hypot(ends[0][0] - ends[1][0], ends[0][1] - ends[1][1]) : 1;
    const own = Math.min(0.2, span * 0.3);
    return nodes.map((n) => ({ at: posOf(n), r: n.id === lane.from || n.id === lane.to ? own : 0.28 }));
  }, [nodes, lane.from, lane.to]);
  // Hit strips along the curve, skipping the ends so node discs keep their clicks.
  const strips = useMemo(() => {
    const out: { pos: [number, number, number]; angle: number; len: number }[] = [];
    if (!playable) return out;
    // Short lanes sit a touch higher so they win the click where they share a harbour
    // with a long voyage.
    const lift = 0.04 / Math.max(1, points.length / 8);
    for (let i = 1; i < points.length - 2; i += 1) {
      const a = points[i];
      const b = points[i + 1];
      // Keep hit strips off every city disc, not just this lane's ends.
      const mx = (a[0] + b[0]) / 2;
      const mz = (a[2] + b[2]) / 2;
      if (places.some(({ at: [px, pz], r }) => Math.hypot(mx - px, mz - pz) < r)) continue;
      out.push({
        pos: [(a[0] + b[0]) / 2, Math.max(a[1], b[1]) + 0.01 + lift, (a[2] + b[2]) / 2],
        angle: -Math.atan2(b[2] - a[2], b[0] - a[0]),
        len: Math.hypot(b[0] - a[0], b[2] - a[2]) + 0.02,
      });
    }
    return out;
  }, [points, places, playable]);
  const handlers = {
    onClick: (e: { stopPropagation: () => void }) => {
      e.stopPropagation();
      onLaneClick(lane.id);
    },
    onPointerOver: (e: { stopPropagation: () => void }) => {
      e.stopPropagation();
      setHover(true);
      setCursor(true);
    },
    onPointerOut: () => {
      setHover(false);
      setCursor(false);
    },
  };
  return (
    <group>
      {lane.owner ? (
        // Claimed route: a solid bar in the owner's colour on a dark keel.
        <>
          <mesh raycast={() => null} castShadow>
            <tubeGeometry args={[new CatmullRomCurve3(points.map((p) => new Vector3(p[0], p[1] + 0.02, p[2]))), 48, 0.055, 6, false]} />
            <meshStandardMaterial color="#2a1a0e" roughness={0.8} />
          </mesh>
          <mesh raycast={() => null}>
            <tubeGeometry args={[new CatmullRomCurve3(points.map((p) => new Vector3(p[0], p[1] + 0.045, p[2]))), 48, 0.045, 6, false]} />
            <meshStandardMaterial color={FACTION_COLORS[lane.owner]} emissive={hover ? '#ffcc55' : '#000'} emissiveIntensity={0.4} roughness={0.5} />
          </mesh>
        </>
      ) : (
<>
          {/* dark under-stroke so the gold reads on any sea or land colour */}
          <Line points={points} color="#2a1a0e" lineWidth={hover ? 8 : 6.5} transparent opacity={0.55} raycast={() => null} />
          <Line
            points={points}
            color={hover ? '#fff1b8' : ROUTE_GOLD}
            lineWidth={hover ? 5.5 : 4.2}
            dashed
            dashSize={0.16}
            gapSize={0.1}
            raycast={() => null}
          />
        </>
      )}
      <LaneArrows points={points} color={lane.owner ? FACTION_COLORS[lane.owner] : ROUTE_GOLD} />
      {strips.map((s, i) => (
        <mesh key={i} position={s.pos} rotation={[0, s.angle, 0]} {...handlers}>
          <boxGeometry args={[s.len, 0.02, LANE_HIT_WIDTH]} />
          <meshBasicMaterial transparent opacity={0} depthWrite={false} />
        </mesh>
      ))}
    </group>
  );
}

const signCache = new Map<string, { map: CanvasTexture; aspect: number }>();
/** A sign at the end of a lane that runs off the board: "← Canton" means it carries on to Canton. */
function EdgeSign({ at: [x, z], text }: { at: [number, number]; text: string }) {
  let sign = signCache.get(text);
  if (!sign) {
    const ctx = document.createElement('canvas').getContext('2d')!;
    ctx.font = '700 44px "Segoe UI", system-ui, sans-serif';
    const w = Math.ceil(ctx.measureText(text).width) + 48;
    ctx.canvas.width = w;
    ctx.canvas.height = 72;
    ctx.fillStyle = 'rgba(30,20,10,0.82)';
    ctx.beginPath();
    ctx.roundRect(2, 2, w - 4, 68, 34);
    ctx.fill();
    ctx.strokeStyle = ROUTE_GOLD;
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.fillStyle = '#fff1d0';
    ctx.font = '700 44px "Segoe UI", system-ui, sans-serif';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, 24, 38);
    const map = new CanvasTexture(ctx.canvas);
    map.colorSpace = SRGBColorSpace;
    sign = { map, aspect: w / 72 };
    signCache.set(text, sign);
  }
  const h = 0.22;
  return (
    <sprite position={[x, HEX_LANE_Y + 0.16, z]} scale={[h * sign.aspect, h, 1]}>
      <spriteMaterial map={sign.map} transparent depthWrite={false} />
    </sprite>
  );
}

function MapContents() {
  const nodes = useGame((s) => s.nodes);
  const lanes = useGame((s) => s.lanes);
  const byId = useMemo(() => new Map(nodes.map((n) => [n.id, n])), [nodes]);
  return (
    <group>
      {SHOW.territory && !HEX_BOARD && <Territory />}
      {SHOW.lanes && HEX_BOARD &&
        hexBoardLanes(lanes).flatMap(({ lane, playable, parts }) =>
          parts.map((part) => <LaneLine key={part} lane={lane} nodes={nodes} lanes={lanes} routeId={part} playable={playable} />),
        )}
      {SHOW.lanes && HEX_BOARD && hexWrapSigns().map((s) => <EdgeSign key={s.text} {...s} />)}
      {SHOW.lanes && !HEX_BOARD && lanes.map((lane) => {
        return byId.has(lane.from) && byId.has(lane.to) ? <LaneLine key={lane.id} lane={lane} nodes={nodes} lanes={lanes} /> : null;
      })}
      {SHOW.nodes && nodes.map((n) => <NodeMarker key={n.id} node={n} />)}
    </group>
  );
}

function CameraRig() {
  const ref = useRef<CameraControls>(null);
  const preset = useGame((s) => s.camera);
  const first = useRef(true);
  useEffect(() => {
    ref.current?.setLookAt(...CAMERA_PRESETS[preset], !first.current);
    first.current = false;
  }, [preset]);
  useEffect(() => {
    if (import.meta.env.DEV) (window as unknown as Record<string, unknown>).__camera = ref.current;
  });
  return <CameraControls ref={ref} minDistance={4} maxDistance={26} maxPolarAngle={Math.PI / 2.4} smoothTime={0.6} />;
}

/** Dev only: window.__worldProbe() returns screen coords of every node and lane midpoint. */
function DevProbe() {
  const { camera, size } = useThree();
  useEffect(() => {
    if (!import.meta.env.DEV) return;
    const toScreen = ([x, y, z]: [number, number, number]) => {
      const v = new Vector3(x, y, z).project(camera);
      return [Math.round(((v.x + 1) / 2) * size.width), Math.round(((1 - v.y) / 2) * size.height)];
    };
    const w = window as unknown as Record<string, unknown>;
    w.__game = useGame;
    w.__worldProbe = () => {
      const { nodes, lanes } = useGame.getState();
      return {
        nodes: nodes.map((n) => ({ id: n.id, at: toScreen([posOf(n)[0], groundY(...posOf(n)) + 0.06 * NODE_SCALE, posOf(n)[1]]) })),
        lanes: lanes.map((l) => {
          return { id: l.id, at: toScreen(laneClickPoint(l, nodes, lanes)) };
        }),
      };
    };
  }, [camera, size]);
  return null;
}

export function World() {
  if (HEX_BOARD)
    return (
      <Canvas shadows camera={{ position: [0, 24, 30], fov: 42, far: 5000 }}>
        <Suspense fallback={null}>
          <HexWorld />
          <MapContents />
        </Suspense>
      </Canvas>
    );
  return (
    <Canvas shadows camera={{ position: [-0.5, 12.6, 12.4], fov: 45 }}>
      <color attach="background" args={['#0c0907']} />
      <fog attach="fog" args={['#0c0907', 38, 70]} />
      <Room />
      <Board />
      <MapContents />
      <CameraRig />
      <DevProbe />
    </Canvas>
  );
}
