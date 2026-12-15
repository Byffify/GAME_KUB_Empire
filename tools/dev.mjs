import { spawn } from "node:child_process";
import { readFile, readdir } from "node:fs/promises";
import { resolve } from "node:path";

// Reuse only this project's live local Vite instance. Vite handles stale locks itself.
async function runningGame() {
  const dir = "node_modules/.vite/lock";
  const files = await readdir(dir).catch(() => []);
  for (const file of files) {
    if (!file.endsWith(".json")) continue;
    try {
      const lock = JSON.parse(await readFile(resolve(dir, file), "utf8"));
      if (lock.command !== "dev" || resolve(lock.root) !== process.cwd()) continue;
      process.kill(lock.pid, 0);
      for (const url of lock.urls.local) {
        if (!/^http:\/\/(127\.0\.0\.1|localhost):\d+\/$/.test(url)) continue;
        const response = await fetch(url, {
          signal: AbortSignal.timeout(2000),
          redirect: "error",
        });
        const html = await response.text();
        if (response.ok && html.includes("<title>Empires of the New World</title>") &&
            html.includes("/@vite/client")) return url;
      }
    } catch {
      // Dead process, unavailable server or a lock being updated.
    }
  }
}

const url = await runningGame();
if (url) {
  console.log("Game already running at " + url);
  if (process.argv.includes("--open")) {
    const opener = process.platform === "win32" ? "explorer.exe" :
      process.platform === "darwin" ? "open" : "xdg-open";
    spawn(opener, [url], { stdio: "ignore", detached: true })
      .on("error", () => console.log("Open " + url + " in your browser."))
      .unref();
  }
} else {
  if (!process.argv.some(arg => arg === "--host" || arg.startsWith("--host="))) {
    process.argv.push("--host", "127.0.0.1");
  }
  await import("../node_modules/vite/bin/vite.js");
}
