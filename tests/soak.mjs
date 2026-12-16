import { chromium } from "playwright";
import { preview } from "vite";
const server = await preview({
  preview: { port: 4188 },
  build: { outDir: process.argv[2] || "dist" },
});
const b = await chromium.launch({ args: ["--enable-unsafe-swiftshader"] });
try {
  const p = await b.newPage({ viewport: { width: 1440, height: 900 } });
  p.on("pageerror", console.error);
  await p.goto(server.resolvedUrls.local[0] + "#map");
  await p.getByRole("button", { name: "Ikuti" }).click();
  await p.waitForSelector("canvas[data-stats]");
  const start = Date.now();
  for (let i = 0; i <= 15; i++) {
    await p.waitForTimeout(Math.max(0, start + 60000 * i - Date.now()));
    console.log(
      JSON.stringify({
        elapsed: Date.now() - start,
        ...(await p.evaluate(() => ({
          heap: performance.memory.usedJSHeapSize,
          canvas: document.querySelectorAll("canvas").length,
          clock: document.querySelector(".clock").innerText,
          stats: document.querySelector("canvas").dataset.stats,
        }))),
      }),
    );
  }
} finally {
  await b.close();
  server.httpServer.close();
}
