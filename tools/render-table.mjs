import { chromium } from "@playwright/test";
import { createServer } from "vite";
import { writeFile } from "node:fs/promises";
const server = await createServer({
  server: { port: 4514, host: "127.0.0.1", hmr: false, open: false },
});
await server.listen();
const browser = await chromium.launch({ channel: "chrome" });
try {
  const p = await browser.newPage();
  p.on("console", (m) => {
    if (m.type() === "error") console.error(m.text());
  });
  await p.goto(server.resolvedUrls.local[0] + "helm.svg");
  const { images, points, paths } = await p.evaluate(async () => {
    const { paint } = await import("/tools/table-art.js");
    return paint();
  });
  for (const [name, data] of Object.entries(images))
    await writeFile(
      "public/" + name + ".webp",
      Buffer.from(data.split(",")[1], "base64"),
    );
  await writeFile("src/scene/hex.json", JSON.stringify({ points, paths }));
  console.log(Object.keys(images), points, Object.keys(paths).length);
} finally {
  await browser.close();
  await server.close();
}
