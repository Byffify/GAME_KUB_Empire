import layout from "./hex.json" with { type: "json" };
import { lanes } from "../game/map/board.mjs";
let image;
export const hexPoints = layout.points;
const turn = ([x, y], angle) => {
  for (let i = 0; i < angle; i++) [x, y] = [100 - y, x];
  return [x, y];
};
export function makeBoard() {
  if (!image) {
    image = new Image();
    image.src = "/hexboard.webp";
  }
  const canvas = document.createElement("canvas"),
    ctx = canvas.getContext("2d");
  let angle = -1;
  const board = {
    canvas,
    points: {},
    paths: {},
    hex: true,
    orient(next) {
      if (next === angle) return;
      angle = next;
      const odd = angle % 2;
      canvas.width = odd ? 1230 : 2460;
      canvas.height = odd ? 2460 : 1230;
      ctx.save();
      ctx.translate(canvas.width / 2, canvas.height / 2);
      ctx.rotate((angle * Math.PI) / 2);
      ctx.drawImage(image, -1230, -615, 2460, 1230);
      ctx.restore();
      board.points = Object.fromEntries(
        Object.entries(layout.points).map(([id, point]) => [
          id,
          turn(point, angle),
        ]),
      );
      for (const { id } of lanes)
        board.paths[id] = layout.paths[id].map((points) =>
          points.map((pt) => turn(pt, angle).join(",")).join(" "),
        );
    },
  };
  return image.decode().then(() => {
    board.orient(0);
    return board;
  });
}
// Keep the names horizontal and near their actual port even in portrait orientation.
export function arrangeLabels(world, points, player) {
  const w = world.offsetWidth,
    h = world.offsetHeight,
    occupied = [];
  const labels = [...world.querySelectorAll(".pin:not([hidden])")];
  const boxes = labels.map((el) => {
    const id = el.dataset.a.split(":")[1],
      [u, v] = points[id];
    return {
      el,
      id,
      x: (w * u) / 100,
      y: (h * v) / 100,
      width: el.offsetWidth,
      height: el.offsetHeight,
    };
  });
  for (const { el, id, x, y, width, height } of boxes) {
    const candidates = [];
    for (let r = 0; r <= 9; r++)
      for (const [dx, dy] of [
        [0, 1],
        [0, -1],
        [1, 0],
        [-1, 0],
        [-1, 1],
        [1, 1],
        [-1, -1],
        [1, -1],
      ]) {
        const cx = Math.max(
          width / 2 + 5,
          Math.min(w - width / 2 - 5, x + dx * (r * 12 + width / 2 + 9)),
        );
        const cy = Math.max(
          height / 2 + 5,
          Math.min(h - height / 2 - 5, y + dy * (r * 10 + height / 2 + 11)),
        );
        let score = Math.hypot(cx - x, cy - y) + (dy < 0 ? 4 : 0);
        for (const b of occupied)
          if (
            Math.abs(b.cx - cx) < (width + b.width) / 2 + 4 &&
            Math.abs(b.cy - cy) < (height + b.height) / 2 + 4
          )
            score += 5000;
        for (const b of boxes)
          if (
            Math.abs(b.x - cx) < width / 2 + 8 &&
            Math.abs(b.y - cy) < height / 2 + 8
          )
            score += 250;
        candidates.push({ cx, cy, score });
      }
    const { cx, cy } = candidates.sort((a, b) => a.score - b.score)[0];
    occupied.push({ cx, cy, width, height });
    el.style.left = cx + "px";
    el.style.top = cy + "px";
    const stem = world.querySelector('[data-stem="' + id + '"]');
    if (stem) {
      stem.style.width = Math.hypot(cx - x, cy - y) + "px";
      stem.style.transform = "rotate(" + Math.atan2(cy - y, cx - x) + "rad)";
    }
  }
}
