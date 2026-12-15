// Audio checks: every sound the code asks for exists (or is a known gap),
// every file is a real MP3, and lengths match docs/ELEVENLABS-PRODUCTION.th.md.
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

const root = path.resolve(import.meta.dirname, "..");
const dirs = { voices: "src/audio/voices", sfx: "src/audio/sfx", ambient: "src/audio/ambient" };

// Gaps we know about. The test fails if one of these appears (remove it here)
// or if any other sound the code requests is missing.
const KNOWN_MISSING = new Set([
  "sfx/build", "sfx/dice-stop", "sfx/ui-hover", "sfx/ui-open", "sfx/ui-close",
  "ambient/harbor", "ambient/forest", "ambient/wind", "ambient/village",
]);

const BR1 = [0, 32, 40, 48, 56, 64, 80, 96, 112, 128, 160, 192, 224, 256, 320];
const BR2 = [0, 8, 16, 24, 32, 40, 48, 56, 64, 80, 96, 112, 128, 144, 160];
const SR = { 3: [44100, 48000, 32000], 2: [22050, 24000, 16000], 0: [11025, 12000, 8000] };

// Walks every frame of an MP3 and returns { seconds, frames }.
function inspectMp3(buf) {
  let i = 0;
  if (buf.toString("latin1", 0, 3) === "ID3") {
    i = 10 + ((buf[6] & 127) << 21 | (buf[7] & 127) << 14 | (buf[8] & 127) << 7 | (buf[9] & 127));
  }
  let seconds = 0, frames = 0;
  while (i + 4 <= buf.length) {
    if (buf[i] !== 0xff || (buf[i + 1] & 0xe0) !== 0xe0) { i++; continue; }
    const ver = (buf[i + 1] >> 3) & 3, layer = (buf[i + 1] >> 1) & 3;
    const bri = buf[i + 2] >> 4, sri = (buf[i + 2] >> 2) & 3, pad = (buf[i + 2] >> 1) & 1;
    if (ver === 1 || layer !== 1 || bri === 0 || bri === 15 || sri === 3) { i++; continue; }
    const rate = SR[ver][sri];
    const kbps = (ver === 3 ? BR1 : BR2)[bri];
    const samples = ver === 3 ? 1152 : 576;
    const size = Math.floor((samples / 8) * kbps * 1000 / rate) + pad;
    seconds += samples / rate; frames++; i += size;
  }
  return { seconds, frames };
}

const files = {};
for (const [kind, dir] of Object.entries(dirs)) {
  for (const f of fs.readdirSync(path.join(root, dir))) {
    if (f.endsWith(".mp3")) files[`${kind}/${f.slice(0, -4)}`] = path.join(root, dir, f);
  }
}

// ids the code can request
function requested() {
  const out = new Map();
  const walk = (d) => {
    for (const e of fs.readdirSync(d, { withFileTypes: true })) {
      const p = path.join(d, e.name);
      if (e.isDirectory()) { if (e.name !== "audio") walk(p); }
      else if (/\.(js|ts|tsx|jsx)$/.test(e.name)) {
        const src = fs.readFileSync(p, "utf8");
        for (const m of src.matchAll(/\b(fx|speak|ambient)\(\s*"([\w-]+)"/g)) {
          const kind = { fx: "sfx", speak: "voices", ambient: "ambient" }[m[1]];
          out.set(`${kind}/${m[2]}`, path.relative(root, p));
        }
      }
    }
  };
  walk(path.join(root, "src"));
  return out;
}

test("every sound the code requests exists or is a known gap", () => {
  const missing = [...requested()].filter(([id]) => !files[id] && !KNOWN_MISSING.has(id));
  assert.deepEqual(missing, [], "requested but missing: " + missing.map(([id, f]) => `${id} (${f})`).join(", "));
});

test("known gaps are still gaps (remove them from the list once added)", () => {
  const filled = [...KNOWN_MISSING].filter((id) => files[id]);
  assert.deepEqual(filled, []);
});

test("all 39 voice lines are present", () => {
  assert.equal(Object.keys(files).filter((k) => k.startsWith("voices/")).length, 39);
});

test("every file is a valid, non-empty MP3", () => {
  for (const [id, file] of Object.entries(files)) {
    const { seconds, frames } = inspectMp3(fs.readFileSync(file));
    assert.ok(frames > 3 && seconds > 0.05, `${id} is not a valid MP3 (${frames} frames)`);
    assert.ok(fs.statSync(file).size < 700_000, `${id} is larger than 700 KB`);
  }
});

test("lengths match the production guide", () => {
  const guide = fs.readFileSync(path.join(root, "docs/ELEVENLABS-PRODUCTION.th.md"), "utf8");
  const targets = new Map();
  for (const m of guide.matchAll(/### (\d+) · `([\w-]+)\.mp3`(.*?)(?=\n### |$)/gs)) {
    if (+m[1] < 40) continue;
    const t = m[3].match(/\*\*เวลาเป้าหมาย\*\* ([\d.]+)/);
    if (t) targets.set(m[2], +t[1]);
  }
  assert.ok(targets.size >= 24, "guide targets not parsed");
  const bad = [];
  for (const [id, file] of Object.entries(files)) {
    const name = id.split("/")[1];
    if (!id.startsWith("sfx/") && !id.startsWith("ambient/")) continue;
    if (!targets.has(name)) continue;
    const { seconds } = inspectMp3(fs.readFileSync(file));
    const target = targets.get(name);
    const max = id === "sfx/victory" ? 16 : id === "sfx/defeat" ? 11 : id.startsWith("ambient/") ? target * 1.15 : Math.max(target * 1.35, target + 0.15);
    if (seconds > max) bad.push(`${id}: ${seconds.toFixed(2)}s > ${max.toFixed(2)}s (target ${target}s)`);
  }
  assert.deepEqual(bad, []);
});

test("looping ambient beds are at least 15 seconds", () => {
  for (const [id, file] of Object.entries(files)) {
    if (id.startsWith("ambient/")) assert.ok(inspectMp3(fs.readFileSync(file)).seconds >= 15, id);
  }
});

// Sounds that play() in src/audio/player.js picks by event name, so the
// literal scan above cannot see them.
test("sounds used by game events are present", () => {
  const need = ["dice-roll", "ship", "bridge", "coin", "trade", "card-draw", "card-use",
    "treasure", "victory", "defeat", "storm", "discovery", "notification", "resource", "ui-click"];
  assert.deepEqual(need.filter((n) => !files["sfx/" + n]), []);
  assert.ok(files["ambient/ocean"]);
});

test("winner's fanfare plays once and is a long cue (full original take)", () => {
  const main = fs.readFileSync(path.join(root, "src/main.js"), "utf8");
  assert.doesNotMatch(main, /loopFx|stopLoop/);
  const { seconds } = inspectMp3(fs.readFileSync(files["sfx/victory"]));
  assert.ok(seconds >= 10 && seconds <= 16, `victory is ${seconds.toFixed(1)}s`);
});
