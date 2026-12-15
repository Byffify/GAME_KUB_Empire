// Bundle only the shared rules and the pure record encoder, never the relayer or PartyKit.
import { build } from "vite";
import { readFile, writeFile } from "node:fs/promises";
const file = "src/game/backend.generated.mjs";
const result = await build({
  configFile: false,
  publicDir: false,
  logLevel: "error",
  build: {
    lib: {
      entry: "tools/backend-entry.ts",
      formats: ["es"],
      fileName: "rules",
    },
    write: false,
    minify: false,
    target: "es2022",
  },
});
const chunks = [result]
  .flat()
  .flatMap((r) => r.output)
  .filter((x) => x.type === "chunk");
if (chunks.length !== 1 || chunks[0].imports.length)
  throw Error("Expected standalone backend module");
const code =
  "// Generated from src/engine and src/chain by npm run backend:sync. Do not edit.\n" +
  chunks[0].code;
if ((await readFile(file, "utf8").catch(() => null)) !== code)
  await writeFile(file, code);
console.log("Backend rules synced");
