import * as T from "three";
import { arrangeLabels } from "./hexBoard.js";
export function boardCamera({
  layout,
  world,
  camera,
  renderer,
  scene,
  canvas,
  sizeX = 49,
  sizeZ = 24,
  distance = 80,
  startPitch = 0.86,
}) {
  let yaw = 0,
    pitch = startPitch;
  return {
    orbit(delta, tilt = 0) {
      yaw += delta;
      pitch = T.MathUtils.clamp(pitch + tilt, 0.48, 1.53);
    },
    orient(n) {
      yaw = (n * Math.PI) / 2;
    },
    reset() {
      yaw = innerWidth < 700 ? Math.PI / 2 : 0;
      pitch = startPitch;
    },
    tilt(flat) {
      pitch = flat ? 1.48 : startPitch;
    },
    project(w, h) {
      const cx = Math.cos(yaw),
        sx = Math.sin(yaw),
        sy = Math.sin(pitch);
      const width = sizeX * Math.abs(cx) + sizeZ * Math.abs(sx),
        height = (sizeX * Math.abs(sx) + sizeZ * Math.abs(cx)) * sy + 3.4;
      const span = Math.max(width, h ? (height * w) / h : width);
      camera.left = -span / 2;
      camera.right = span / 2;
      camera.top = (span * h) / w / 2;
      camera.bottom = -camera.top;
      camera.position.set(
        sx * Math.cos(pitch) * distance,
        sy * distance,
        cx * Math.cos(pitch) * distance,
      );
      camera.lookAt(0, 0, 0);
      camera.updateProjectionMatrix();
      camera.updateMatrixWorld();
      const project = (v) => {
        v.project(camera);
        return [(v.x + 1) * 50, (1 - v.y) * 50];
      };
      for (const [id, v] of Object.entries(layout.points))
        this.points[id] = project(world(v, 0.9));
      for (const [id, segments] of Object.entries(layout.paths))
        this.paths[id] = segments.map((seg) =>
          seg
            .filter((_, i) => i % 4 === 0 || i === seg.length - 1)
            .map((pt) =>
              project(world(pt, 0.15))
                .map((n) => n.toFixed(2))
                .join(","),
            )
            .join(" "),
        );
    },
    fit(el, w, h) {
      if (el.dataset.frame === [yaw, pitch, w, h].join()) return;
      el.dataset.frame = [yaw, pitch, w, h].join();
      this.project(w, h);
      const scale = Math.min(1.5, devicePixelRatio, 2096 / w, 1500 / h);
      if (
        canvas.width !== Math.floor(w * scale) ||
        canvas.height !== Math.floor(h * scale)
      )
        renderer.setSize(w * scale, h * scale, false);
      for (const [id, [u, v]] of Object.entries(this.points)) {
        for (const node of el.querySelectorAll(
          '[data-stem="' + id + '"],.port-dot[data-a="city:' + id + '"]',
        )) {
          node.style.left = u + "%";
          node.style.top = v + "%";
        }
      }
      const lines = Object.values(this.paths).flat();
      el.querySelectorAll("polyline").forEach((line, i) =>
        line.setAttribute("points", lines[i]),
      );
      arrangeLabels(el, this.points);
      renderer.render(scene, camera);
    },
  };
}
