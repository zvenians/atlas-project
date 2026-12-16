import { chromium } from "playwright";
import { createServer } from "node:http";
import { readFileSync, writeFileSync } from "node:fs";
import { extname, resolve, sep } from "node:path";
const before = resolve(process.argv[2] || "artifacts/base"),
  after = resolve("dist");
const browser = await chromium.launch({ args: ["--disable-webgl"] });
const measurements = [];
const mime = {
  ".js": "text/javascript",
  ".mjs": "text/javascript",
  ".html": "text/html",
  ".css": "text/css",
  ".jpg": "image/jpeg",
  ".woff2": "font/woff2",
};
try {
  for (const [width, height] of [
    [1440, 900],
    [390, 844],
  ]) {
    for (const root of [before, after]) {
      const server = createServer((req, res) => {
        try {
          const file = resolve(
            root,
            "." +
              (req.url === "/"
                ? "/index.html"
                : new URL(req.url, "http://localhost").pathname),
          );
          if (!file.startsWith(root + sep)) throw Error("path");
          const body = readFileSync(file);
          res.writeHead(200, {
            "content-type": mime[extname(file)] || "application/octet-stream",
            "content-length": body.length,
          });
          res.end(body);
        } catch {
          res.writeHead(404);
          res.end();
        }
      });
      await new Promise((ok) => server.listen(0, "127.0.0.1", ok));
      try {
        for (let i = 0; i < 3; i++) {
          const p = await browser.newPage({
            viewport: { width, height },
            reducedMotion: "reduce",
          });
          const errors = [];
          p.on("pageerror", (e) => errors.push(e.message.slice(0, 150)));
          await p.route(/^https:/, (r) => r.abort());
          await p.goto("http://127.0.0.1:" + server.address().port, {
            waitUntil: "networkidle",
          });
          measurements.push({
            width,
            height,
            source: root === before ? "fd0c58b" : "841edd3",
            errors,
            ...(await p.evaluate(() => ({
              load: performance.getEntriesByType("navigation")[0].loadEventEnd,
              jsBytes: performance
                .getEntriesByType("resource")
                .filter((r) => /\.m?js$/.test(r.name))
                .reduce((n, r) => n + r.transferSize, 0),
              fcp: performance.getEntriesByName("first-contentful-paint")[0]
                ?.startTime,
            }))),
          });
          await p.close();
        }
      } finally {
        server.close();
      }
    }
  }
} finally {
  await browser.close();
  writeFileSync(
    (process.env.EVIDENCE || "artifacts") + "/cold.json",
    JSON.stringify(measurements, null, 2),
  );
}
