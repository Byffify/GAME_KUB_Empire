import * as T from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
let renderer,
  selected,
  frameId,
  serial = 0;
const cache = new Map();
export async function portrait(p, action = "Idle") {
  const el = document.querySelector(".self");
  if (
    !el ||
    innerWidth <= 1050 ||
    matchMedia("(prefers-reduced-motion: reduce)").matches
  )
    return;
  const id = ++serial;
  const name = ["Anne", "Henry", "Captain_Barbarossa", "Mako"][p];
  if (!cache.has(p))
    cache.set(
      p,
      new GLTFLoader().loadAsync(
        "/diorama/quaternius/Characters_" + name + ".glb",
      ),
    );
  const { scene: avatar, animations } = await cache.get(p);
  if (id !== serial || !el.isConnected) return;
  renderer ??= new T.WebGLRenderer({ alpha: true, antialias: true });
  const canvas = renderer.domElement;
  renderer.setSize(136, 124, false);
  if (selected?.p !== p) {
    const scene = new T.Scene();
    avatar.traverse((o) => {
      if (o.name.startsWith("Weapon")) o.visible = false;
    });
    const box = new T.Box3().setFromObject(avatar, true),
      height = box.max.y - box.min.y,
      center = box.getCenter(new T.Vector3());
    const d = height * 0.36;
    center.y = box.max.y - d * 0.89;
    const camera = new T.OrthographicCamera(
      -d * 1.1,
      d * 1.1,
      d,
      -d,
      0.001,
      height * 10,
    );
    camera.position
      .copy(center)
      .add(new T.Vector3(0.7, 0.25, 3).multiplyScalar(height));
    camera.lookAt(center);
    const light = new T.DirectionalLight(0xffedcf, 2.1);
    light.position.set(-1, 2, 3);
    scene.add(avatar, light, new T.HemisphereLight(0xffffff, 0xffe6ba, 2.2));
    selected = { p, scene, camera, mixer: new T.AnimationMixer(avatar) };
  }
  const { scene, camera, mixer } = selected;
  const idle = animations.find((a) => a.name === "Idle") || animations[0];
  const clip = animations.find((a) => a.name === action) || idle;
  mixer.stopAllAction();
  if (clip) mixer.clipAction(clip).reset().play();
  let last = 0,
    start = performance.now();
  cancelAnimationFrame(frameId);
  el.querySelector("img")?.replaceWith(canvas);
  function frame(ms) {
    if (!canvas.isConnected) return;
    frameId = requestAnimationFrame(frame);
    if (document.hidden || ms - last < 70) return;
    if (ms - start > 1800 && clip !== idle && start !== Infinity) {
      mixer.stopAllAction();
      mixer.clipAction(idle).play();
      start = Infinity;
    }
    mixer.update(Math.min(0.1, (ms - last) / 1000));
    last = ms;
    renderer.render(scene, camera);
  }
  frameId = requestAnimationFrame(frame);
}
