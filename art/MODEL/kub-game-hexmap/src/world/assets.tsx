import { Component, Suspense, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { useAnimations, useGLTF } from '@react-three/drei';
import { Box3, Group, Vector3 } from 'three';
import { clone as skeletonClone } from 'three/examples/jsm/utils/SkeletonUtils.js';
import type { BuildingType, ResourceType } from '../game/gameTypes';

// Every model the world uses. Packs live in their own folder because Kenney packs
// all name their texture Textures/colormap.png.
const Q = '/models/quaternius';
export const MODELS = {
  home: '/models/castle/tower-square.glb',
  colony: `${Q}/Environment_House1.glb`,
  colonyB: `${Q}/Environment_House2.glb`,
  port: `${Q}/Environment_Dock.glb`,
  shipLarge: `${Q}/Ship_Large.glb`,
  shipSmall: `${Q}/Ship_Small.glb`,
  palm: `${Q}/Environment_PalmTree_1.glb`,
  palmB: `${Q}/Environment_PalmTree_2.glb`,
  rock: `${Q}/Environment_Rock_1.glb`,
  coins: `${Q}/Prop_Coins.glb`,
  sack: `${Q}/Prop_GoldBag.glb`,
  wheat: `${Q}/UI_Wheat.glb`,
  wood: `${Q}/UI_Wood.glb`,
  ore: `${Q}/UI_Rocks.glb`,
  chest: `${Q}/Prop_Chest_Gold.glb`,
  barrel: `${Q}/Prop_Barrel.glb`,
  anchor: `${Q}/Prop_Anchor.glb`,
  cannon: `${Q}/Prop_Cannon.glb`,
  bottle: `${Q}/Prop_Bottle_1.glb`,
  // Pirate Kit
  fence: '/models/pirate/structure-fence.glb',
  flagPost: '/models/pirate/flag-high.glb',
  pirateChest: '/models/pirate/chest.glb',
  crate: '/models/pirate/crate.glb',
  watchtower: '/models/pirate/tower-watch.glb',
  dock: '/models/pirate/structure-platform-dock-small.glb',
  pirateShip: '/models/pirate/ship-pirate-large.glb',
  // Poly Pizza (see public/models/props/CREDITS.txt)
  treasure: '/models/props/treasure-trunk.glb',
  dice: '/models/props/dice-set.glb',
  // Food Kit: each place's signature goods
  cheese: '/models/food/cheese.glb',
  wine: '/models/food/wine-red.glb',
  orange: '/models/food/orange.glb',
  tea: '/models/food/cup-tea.glb',
  fish: '/models/food/fish.glb',
  corn: '/models/food/corn.glb',
  banana: '/models/food/banana.glb',
  pineapple: '/models/food/pineapple.glb',
  coconut: '/models/food/coconut.glb',
  mortar: '/models/food/mortar-pestle.glb',
  pepperMill: '/models/food/pepper-mill.glb',
  spiceBag: '/models/food/bag.glb',
  grapes: '/models/food/grapes.glb',
  captainBarbarossa: `${Q}/Characters_Captain_Barbarossa.glb`,
  captainHenry: `${Q}/Characters_Henry.glb`,
  captainAnne: `${Q}/Characters_Anne.glb`,
  captainMako: `${Q}/Characters_Mako.glb`,
} as const;
export type ModelKey = keyof typeof MODELS;

export const BUILDING_MODELS: Record<Exclude<BuildingType, null>, { model: ModelKey; size: number }> = {
  home: { model: 'home', size: 0.75 },
  port: { model: 'port', size: 0.6 },
  colony: { model: 'colony', size: 0.5 },
};

export const RESOURCE_MODELS: Record<ResourceType, ModelKey> = {
  Gold: 'treasure',
  Silver: 'pirateChest',
  Spice: 'spiceBag',
  Sugar: 'pineapple',
  Timber: 'wood',
};

class Fallback extends Component<{ fallback: ReactNode; children: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  render() {
    return this.state.failed ? this.props.fallback : this.props.children;
  }
}

// Vite answers a missing file with index.html, so check before handing the URL to a loader.
const exists = new Map<string, Promise<boolean>>();
function checkAsset(url: string) {
  if (!exists.has(url)) {
    exists.set(
      url,
      fetch(url, { method: 'HEAD' })
        .then((r) => r.ok && !(r.headers.get('content-type') ?? '').includes('text/html'))
        .catch(() => false),
    );
  }
  return exists.get(url)!;
}

/** Renders `children` (which load `url`) only if the file exists; `fallback` otherwise. */
export function WithAsset({ url, fallback, children }: { url: string; fallback: ReactNode; children: ReactNode }) {
  const [ok, setOk] = useState(false);
  useEffect(() => {
    let live = true;
    checkAsset(url).then((v) => live && setOk(v));
    return () => {
      live = false;
    };
  }, [url]);
  if (!ok) return <>{fallback}</>;
  return (
    <Fallback fallback={fallback}>
      <Suspense fallback={fallback}>{children}</Suspense>
    </Fallback>
  );
}

function fit(object: Group, size: number) {
  const box = new Box3().setFromObject(object);
  const dim = box.getSize(new Vector3());
  const k = size / Math.max(dim.x, dim.y, dim.z);
  const centre = box.getCenter(new Vector3());
  return { scale: k, offset: [-centre.x * k, -box.min.y * k, -centre.z * k] as [number, number, number] };
}

function FittedModel({ url, size, animate }: { url: string; size: number; animate?: string }) {
  const { scene, animations } = useGLTF(url);
  const { clone, scale, offset } = useMemo(() => {
    const c = skeletonClone(scene) as Group;
    c.traverse((o) => {
      o.castShadow = true;
      // Decorative only: node discs and lane strips take the clicks.
      o.raycast = () => {};
    });
    return { clone: c, ...fit(c, size) };
  }, [scene, size]);
  const root = useRef<Group>(null);
  const { actions, names } = useAnimations(animations, root);
  useEffect(() => {
    if (!animate) return;
    const name = names.find((n) => n.toLowerCase().includes(animate)) ?? names[0];
    actions[name]?.reset().fadeIn(0.3).play();
  }, [actions, names, animate]);
  return (
    <group position={offset}>
      <group ref={root} scale={scale}>
        <primitive object={clone} />
      </group>
    </group>
  );
}

/**
 * A model from MODELS, scaled so its largest side is `size`, centred on x/z and
 * standing on y=0. `animate` plays the first clip whose name contains it.
 */
export function Model({ name, size, fallback = null, animate }: { name: ModelKey; size: number; fallback?: ReactNode; animate?: string }) {
  const url = MODELS[name];
  return (
    <WithAsset url={url} fallback={fallback}>
      <FittedModel url={url} size={size} animate={animate} />
    </WithAsset>
  );
}
