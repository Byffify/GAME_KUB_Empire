let instance,
  requested = false,
  running = false,
  pointer = 0,
  tilt = 0;
const reduced = matchMedia("(prefers-reduced-motion: reduce)");
window.addEventListener("pointermove", (e) => {
  pointer = e.clientX / innerWidth - 0.5;
  tilt = e.clientY / innerHeight - 0.5;
});
export function animateHarbor() {
  if (reduced.matches || !document.body.classList.contains("home")) return;
  if (!instance) {
    if (!requested) {
      requested = true;
      import("./archipelago")
        .then(({ buildIslands }) => buildIslands({}, true, true))
        .then((m) => {
          instance = m;
          animateHarbor();
        })
        .catch(() => {});
    }
    return;
  }
  const { canvas, step } = instance;
  canvas.className = "sea-scene";
  canvas.setAttribute("aria-hidden", "true");
  if (!canvas.isConnected) document.body.prepend(canvas);
  if (running) return;
  running = true;
  let last = 0;
  function frame(ms) {
    if (!document.body.classList.contains("home") || reduced.matches) {
      canvas.remove();
      running = false;
      return;
    }
    if (ms - last > 40 && !document.hidden) {
      step(ms / 1000, pointer, tilt);
      last = ms;
    }
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
}
reduced.addEventListener("change", animateHarbor);
