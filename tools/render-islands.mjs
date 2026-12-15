import { chromium } from "@playwright/test";
import { createServer } from "vite";
import { writeFile } from "node:fs/promises";
const server = await createServer({
  server: { port: 4508, host: "127.0.0.1", hmr: false, open: false },
});
await server.listen();
const browser = await chromium.launch({ channel: "chrome" });
try {
  const page = await browser.newPage();
  page.on("pageerror", console.error);
  page.on("console", (m) => {
    if (m.type() === "error") console.error(m.text());
  });
  await page.goto(server.resolvedUrls.local[0]);
  for (const key of ["harbor", "islands-board"]) {
    const result = await page.evaluate(async (hero) => {
      const { buildIslands } = await import("/src/scene/archipelago.js");
      const { chart } = await import("/src/scene/view.js");
      const { canvas, scene } = await buildIslands(chart, hero);
      if (!hero) window.boardForExport = scene;
      return canvas.toDataURL("image/webp", 0.94).split(",")[1];
    }, key === "harbor");
    await writeFile("public/" + key + ".webp", Buffer.from(result, "base64"));
    console.log(key, result.length);
  }
  const glb = await page.evaluate(async () => {
    const { exportBoard } = await import("/tools/export-board.js");
    return exportBoard(window.boardForExport);
  });
  await writeFile("art/blender/Archipelago.glb", Buffer.from(glb, "base64"));
} finally {
  await browser.close();
  await server.close();
}
