import { networkInterfaces } from "node:os";
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { extname, resolve, sep } from "node:path";
import { service } from "./rooms.js";
import { existsSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname } from "node:path";
const root = resolve(dirname(fileURLToPath(import.meta.url)), "../dist"),
  api = service();
const types = {
  ".js": "text/javascript",
  ".html": "text/html",
  ".css": "text/css",
  ".json": "application/json",
  ".png": "image/png",
  ".webp": "image/webp",
  ".svg": "image/svg+xml",
  ".woff2": "font/woff2",
  ".woff": "font/woff",
  ".glb": "model/gltf-binary",
  ".mp3": "audio/mpeg",
};
if (!existsSync(resolve(root, "index.html")))
  throw Error("Missing client build. Run npm run build before npm start.");
export const server = createServer((req, res) => {
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader("Referrer-Policy", "no-referrer");
  res.setHeader(
    "Permissions-Policy",
    "camera=(), geolocation=(), microphone=(self)",
  );
  res.setHeader(
    "Content-Security-Policy",
    "default-src 'self'; base-uri 'none'; frame-ancestors 'none'; object-src 'none'; img-src 'self' blob: data:; media-src 'self' blob:; style-src 'self' 'unsafe-inline'; connect-src 'self' blob: data:; worker-src 'self' blob:",
  );
  if (req.url === "/healthz") {
    res.setHeader("Content-Type", "application/json");
    res.end('{"status":"ok"}');
    return;
  }
  return api(req, res, async () => {
    try {
      const path = new URL(req.url, "http://localhost").pathname;
      const file = resolve(root, "." + (path === "/" ? "/index.html" : path));
      if (!file.startsWith(root + sep) || !["HEAD", "GET"].includes(req.method))
        throw Error();
      const bytes = await readFile(file);
      res.setHeader(
        "Cache-Control",
        path.startsWith("/assets/")
          ? "public, max-age=31536000, immutable"
          : "no-cache",
      );
      res.setHeader("Content-Length", bytes.length);
      res.setHeader(
        "Content-Type",
        types[extname(file)] || "application/octet-stream",
      );
      res.end(req.method === "HEAD" ? undefined : bytes);
    } catch {
      res.writeHead(404);
      res.end("Not found");
    }
  });
});
server.requestTimeout = 15000;
server.headersTimeout = 10000;
server.listen(
  Number(process.env.PORT || 3000),
  process.env.HOST || "0.0.0.0",
  () => {
    const { address, port } = server.address();
    console.log("Game server at http://127.0.0.1:" + port);
    if (address === "0.0.0.0")
      for (const net of Object.values(networkInterfaces()).flat()) {
        if (net.family === "IPv4" && !net.internal)
          console.log("LAN: http://" + net.address + ":" + port);
      }
  },
);
