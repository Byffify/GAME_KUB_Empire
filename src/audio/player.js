const voices = import.meta.glob("./voices/*.mp3", {
  eager: true,
  query: "?url",
  import: "default",
});
const sounds = import.meta.glob("./sfx/*.mp3", {
  eager: true,
  query: "?url",
  import: "default",
});
const beds = import.meta.glob("./ambient/*.mp3", {
  eager: true,
  query: "?url",
  import: "default",
});
let ctx,
  current,
  bed,
  zone,
  previous = 0;
const live = new Set();
export function fx(id, volume = 0.48) {
  const url = sounds["./sfx/" + id + ".mp3"];
  if (muted || !url || live.size > 8) return false;
  const audio = new Audio(url);
  live.add(audio);
  audio.volume = volume;
  audio.onended = audio.onerror = () => live.delete(audio);
  audio.play().catch(() => live.delete(audio));
  return true;
}
export function ambient(id) {
  if (zone === id && bed && !bed.paused) return;
  bed?.pause();
  zone = id;
  const url = beds["./ambient/" + id + ".mp3"];
  bed = null;
  if (muted || !url) return;
  bed = new Audio(url);
  bed.loop = true;
  bed.volume = 0.13;
  bed.play().catch(() => {});
}
export function speak(id) {
  const url = voices["./voices/" + id + ".mp3"];
  if (muted || !url) return false;
  current?.pause();
  current = new Audio(url);
  current.volume = document.querySelector(".talking") ? 0.26 : 0.78;
  current.play().catch(() => {});
  return true;
}
export const captainVoice = (p, key) =>
  speak(["portugal", "england", "spain", "netherlands"][p] + "-" + key);
document.addEventListener("pointerover", (e) => {
  if (
    e.pointerType === "mouse" &&
    e.target.closest("button") &&
    Date.now() - previous > 140
  ) {
    fx("ui-hover", 0.12);
    previous = Date.now();
  }
});
document.addEventListener(
  "click",
  (e) => {
    if (e.target.closest("button")) fx("ui-click", 0.18);
    if (zone && (!bed || bed.paused)) ambient(zone);
  },
  { capture: true },
);
export let muted = localStorage.sound === "off";
export function toggle() {
  muted = !muted;
  localStorage.sound = muted ? "off" : "on";
  if (muted) {
    current?.pause();
    bed?.pause();
    for (const v of live) v.pause();
    live.clear();
    ctx?.suspend();
  } else play("test");
}
export function play(event) {
  if (muted || !window.AudioContext) return;
  ctx ??= new AudioContext();
  ctx.resume();
  const sound = {
    roll: "dice-roll",
    route: "ship",
    step: "bridge",
    colony: "build",
    port: "build",
    deliver: "coin",
    accept: "trade",
    buy: "card-draw",
    craft: "treasure",
    spell: "card-use",
    win: "victory",
    lose: "defeat",
  }[event];
  if (event === "roll") setTimeout(() => fx("dice-stop"), 720);
  const hasVoice = speak(event);
  if ((sound && fx(sound)) || hasVoice) return;
  const notes = {
    roll: [240, 310, 220, 480],
    route: [392, 523],
    port: [330, 494, 659],
    deliver: [523, 659, 784],
    win: [523, 659, 784, 1046],
    end: [330, 262],
    test: [392, 523],
  };
  (notes[event] ?? [380]).forEach((n, i) => {
    const osc = ctx.createOscillator(),
      gain = ctx.createGain(),
      t = ctx.currentTime + i * 0.085;
    osc.type = "triangle";
    osc.frequency.value = n;
    gain.gain.setValueAtTime(0.11, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.19);
    osc.connect(gain).connect(ctx.destination);
    osc.start(t);
    osc.stop(t + 0.2);
  });
}
