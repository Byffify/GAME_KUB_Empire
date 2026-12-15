import { useGLTF } from '@react-three/drei';
import { useLayoutEffect, useMemo, useRef } from 'react';
import { Box3, Euler, InstancedMesh, Matrix4, Quaternion, Vector3, type Mesh, type Object3D } from 'three';
import type { NatureItem, NatureKind } from './terrain';

const BASE = '/models/nature/';
// Model file and height on the map (table units). Small so coastlines stay readable.
const KINDS: Record<NatureKind, { file: string; size: number }> = {
  pine: { file: 'tree_pineRoundA.glb', size: 0.15 },
  broadleaf: { file: 'tree_default.glb', size: 0.13 },
  oak: { file: 'tree_oak.glb', size: 0.13 },
  palm: { file: 'tree_palm.glb', size: 0.13 },
  palmTall: { file: 'tree_palmTall.glb', size: 0.16 },
  cactus: { file: 'cactus_tall.glb', size: 0.09 },
  bush: { file: 'plant_bush.glb', size: 0.06 },
  rock: { file: 'rock_largeA.glb', size: 0.07 },
  rockTall: { file: 'rock_tallA.glb', size: 0.08 },
};

export interface Placed { x: number; z: number; rot: number; scale: number }

/** A model drawn many times: one InstancedMesh per sub-mesh, fitted to `size`. */
export function InstancedModel({ url, size, items, groundAt }: { url: string; size: number; items: Placed[]; groundAt: (x: number, z: number) => number }) {
  const { scene } = useGLTF(url);
  const parts = useMemo(() => {
    scene.updateMatrixWorld(true);
    const box = new Box3().setFromObject(scene);
    const dim = box.getSize(new Vector3());
    const fit = size / Math.max(dim.x, dim.y, dim.z, 1e-6);
    // Model-local transform: fit to size and stand on its base.
    const local = new Matrix4().makeScale(fit, fit, fit).multiply(new Matrix4().makeTranslation(0, -box.min.y, 0));
    const meshes: Mesh[] = [];
    scene.traverse((o: Object3D) => (o as Mesh).isMesh && meshes.push(o as Mesh));
    return meshes.map((m) => ({ mesh: m, base: local.clone().multiply(m.matrixWorld) }));
  }, [scene, size]);

  return (
    <>
      {parts.map((p, i) => (
        <Instances key={i} part={p} items={items} groundAt={groundAt} />
      ))}
    </>
  );
}

function Instances({ part, items, groundAt }: { part: { mesh: Mesh; base: Matrix4 }; items: Placed[]; groundAt: (x: number, z: number) => number }) {
  const ref = useRef<InstancedMesh>(null);
  useLayoutEffect(() => {
    const im = ref.current!;
    const m = new Matrix4();
    const q = new Quaternion();
    items.forEach((it, i) => {
      q.setFromEuler(new Euler(0, it.rot, 0));
      m.compose(new Vector3(it.x, groundAt(it.x, it.z) - 0.005, it.z), q, new Vector3(it.scale, it.scale, it.scale));
      im.setMatrixAt(i, m.multiply(part.base));
    });
    im.instanceMatrix.needsUpdate = true;
    im.computeBoundingSphere();
  }, [items, part, groundAt]);
  return (
    <instancedMesh
      ref={ref}
      key={items.length}
      args={[part.mesh.geometry, part.mesh.material, items.length]}
      castShadow
      receiveShadow
      raycast={() => null}
    />
  );
}

export function Nature({ items, groundAt }: { items: NatureItem[]; groundAt: (x: number, z: number) => number }) {
  const byKind = useMemo(() => {
    const map = new Map<NatureKind, NatureItem[]>();
    items.forEach((it) => map.set(it.kind, [...(map.get(it.kind) ?? []), it]));
    return [...map];
  }, [items]);
  return (
    <group>
      {byKind.map(([kind, list]) => (
        <InstancedModel key={kind} url={BASE + KINDS[kind].file} size={KINDS[kind].size} items={list} groundAt={groundAt} />
      ))}
    </group>
  );
}
