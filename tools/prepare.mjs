import { existsSync, writeFileSync } from "node:fs";
import { mapUrl } from "../src/scene/map/anchors.mjs";
const enabled = existsSync("public" + mapUrl);
if (enabled) await import("./check-map.mjs");
writeFileSync("public/scene.json", JSON.stringify({ enabled }));
