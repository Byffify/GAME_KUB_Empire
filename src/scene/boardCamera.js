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
    project(w, h, view = {}) {
      const cx = Math.cos(yaw),
        sx = Math.sin(yaw),
        sy = Math.sin(pitch);
      const width = sizeX * Math.abs(cx) + sizeZ * Math.abs(sx),
        height = (sizeX * Math.abs(sx) + sizeZ * Math.abs(cx)) * sy + 3.4;
      const span = Math.max(width, h ? (height * w) / h : width);
      const zoom = view.zoom ?? 1;
      const pixel = span / w / zoom;
      camera.position.set(
        sx * Math.cos(pitch) * distance,
        sy * distance,
        cx * Math.cos(pitch) * distance,
      );
      camera.lookAt(0, 0, 0);
      camera.updateMatrixWorld();
      let x = view.x ?? 0,
        y = view.y ?? 0;
      if (layout.points[view.site]) {
        const target = world(layout.points[view.site], 0.9).applyMatrix4(
          camera.matrixWorldInverse,
        );
        x = -target.x / pixel;
        y = target.y / pixel;
      }
      const halfWidth = (pixel * w) / 2,
        halfHeight = (pixel * h) / 2;
      camera.left = -halfWidth - x * pixel;
      camera.right = halfWidth - x * pixel;
      camera.top = halfHeight + y * pixel;
      camera.bottom = -halfHeight + y * pixel;
      camera.updateProjectionMatrix();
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
      return { x, y };
    },
    fit(el, w, h, view) {
      const frame = [
        yaw,
        pitch,
        w,
        h,
        view?.zoom,
        view?.x,
        view?.y,
        view?.site,
      ].join();
      if (el.dataset.frame === frame) return;
      el.dataset.frame = frame;
      const offset = this.project(w, h, view);
      const scale = Math.min(2, devicePixelRatio, 2560 / w, 1920 / h);
      if (
        canvas.width !== Math.floor(w * scale) ||
        canvas.height !== Math.floor(h * scale)
      )
        renderer.setSize(w * scale, h * scale, false);
      for (const [id, [u, v]] of Object.entries(this.points)) {
        const visible = !view || (u >= 1 && u <= 99 && v >= 1 && v <= 99);
        for (const node of el.querySelectorAll(
          '[data-stem="' + id + '"],[data-a="city:' + id + '"]',
        )) {
          node.hidden = !visible;
          node.style.left = u + "%";
          node.style.top = v + "%";
        }
      }
      const lines = Object.values(this.paths).flat();
      el.querySelectorAll("polyline").forEach((line, i) =>
        line.setAttribute("points", lines[i]),
      );
      arrangeLabels(el, this.points);
      scene.traverse((node) => {
        if (node.userData.boardNumber) node.rotation.z = yaw;
      });
      renderer.render(scene, camera);
      return offset;
    },
  };
}
