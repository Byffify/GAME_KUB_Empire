import { makeBoard } from "./hexBoard.js";
export const chart = {
  newfoundland: [22, 22],
  virginia: [14, 42],
  london: [38, 22],
  amsterdam: [55, 22],
  lisbon: [45, 41],
  seville: [30, 40],
  mexico: [7, 65],
  caribbean: [22, 60],
  brazil: [36, 67],
  peru: [14, 89],
  potosi: [28, 90],
  gold_coast: [53, 60],
  cape: [47, 89],
  malabar: [67, 63],
  ceylon: [69, 88],
  java: [84, 89],
  spice_islands: [92, 58],
  canton: [79, 42],
};
export async function terrain() {
  const { enabled } = await fetch("/scene.json").then((r) => r.json());
  if (!enabled) {
    try {
      return await (await import("./diorama.js")).diorama();
    } catch (err) {
      console.warn("WebGL unavailable", err);
      return makeBoard();
    }
  }
  const { loadWorld } = await import("./map/loadWorld.mjs");
  const T = await import("three");
  const { root, positions, routes } = await loadWorld();
  const scene = new T.Scene(),
    renderer = new T.WebGLRenderer({ antialias: true });
  renderer.setSize(1920, 1200, false);
  scene.background = new T.Color(0x118f9e);
  const sun = new T.DirectionalLight(0xfff2d5, 2);
  sun.position.set(-2, 6, 2);
  scene.add(root, sun, new T.HemisphereLight(0xffffff, 0xacc6da, 2));
  const box = new T.Box3().setFromObject(root);
  for (const point of Object.values(positions))
    box.expandByPoint(new T.Vector3(...point));
  const center = box.getCenter(new T.Vector3()),
    size = box.getSize(new T.Vector3());
  const h = Math.max(size.x / 1.6, size.z, size.y) * 0.58;
  const camera = new T.OrthographicCamera(
    -h * 1.6,
    h * 1.6,
    h,
    -h,
    0.001,
    h * 12,
  );
  camera.position.copy(center).add(new T.Vector3(0, 5 * h, h));
  camera.lookAt(center);
  renderer.render(scene, camera);
  const project = (point) => {
    const { x, y } = new T.Vector3(...point).project(camera);
    return [50 + 50 * x, 50 - 50 * y];
  };
  return {
    canvas: renderer.domElement,
    points: Object.fromEntries(
      Object.entries(positions).map(([k, v]) => [k, project(v)]),
    ),
    wrap: routes
      .find((l) => l.id === "mexico--canton")
      .segments.map((seg) => seg.map(project)),
  };
}
