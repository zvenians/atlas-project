import { chromium } from "playwright";
import { preview } from "vite";
import { writeFileSync, mkdirSync } from "node:fs";
import assert from "node:assert/strict";
import os from "node:os";
const server = await preview({ preview: { port: 4230 } });
const out = process.env.EVIDENCE || "artifacts/browser";
mkdirSync(out, { recursive: true });
const runs = [];
try {
  for (const channel of ["chromium", "msedge", "chrome"]) {
    let browser;
    try {
      browser = await chromium.launch({
        channel,
        args: [
          "--enable-gpu",
          "--use-angle=d3d11",
          "--disable-software-rasterizer",
          "--enable-precise-memory-info",
        ],
      });
      const p = await browser.newPage({
        viewport: { width: 1440, height: 900 },
      });
      p.setDefaultTimeout(15000);
      const errors = [];
      p.on("pageerror", (e) => errors.push(e.message));
      const record = {
        channel,
        browser: browser.version(),
        cpu: os.cpus()[0].model,
        platform: os.platform(),
        errors,
      };
      runs.push(record);
      await p.goto(server.resolvedUrls.local[0]);
      record.gpu = await p.evaluate(() => {
        const gl = document.createElement("canvas").getContext("webgl2");
        return gl?.getParameter(
          gl.getExtension("WEBGL_debug_renderer_info").UNMASKED_RENDERER_WEBGL,
        );
      });
      console.log(channel, record.gpu);
      if (
        !record.gpu ||
        /software|swiftshader|llvmpipe|Microsoft Basic/i.test(record.gpu)
      )
        continue;
      const shot = async (name) => {
        await p.waitForTimeout(1000);
        await p.screenshot({
          path: out + "/gpu-" + name + ".jpg",
          quality: 90,
        });
      };
      await p.locator(".yard canvas").waitFor();
      await shot("landing");
      await p.locator(".landing .primary").click();
      await p.locator(".truck").first().waitFor();
      await shot("overview");
      await p.locator('aside a[href="#map"]').click();
      await p.locator(".truck").first().waitFor();
      await shot("map");
      const start = Date.now();
      await p.getByRole("button", { name: "Ikuti" }).click();
      const canvas = p.locator("canvas[data-stats]");
      await canvas.waitFor();
      record.initMs = Date.now() - start;
      record.gpu = await canvas.evaluate((c) => {
        const gl = c.getContext("webgl2");
        return gl.getParameter(
          gl.getExtension("WEBGL_debug_renderer_info").UNMASKED_RENDERER_WEBGL,
        );
      });
      record.samples = [];
      for (const i of [0, 1, 2, 3, 4]) {
        await p.locator(".tabs select").first().selectOption({ index: i });
        for (const name of ["Ikuti", "Kejar"]) {
          await p.getByRole("button", { name, exact: true }).click();
          await canvas.waitFor();
          await shot(i + "-" + name);
          const sample = await canvas.evaluate(async (c) => {
            const start = performance.now(),
              times = [],
              first = JSON.parse(c.dataset.stats);
            let last = start;
            while (performance.now() - start < 3000) {
              await new Promise(requestAnimationFrame);
              const now = performance.now();
              times.push(now - last);
              last = now;
            }
            const stats = JSON.parse(c.dataset.stats);
            return {
              ms: last - start,
              frames: stats.frame - first.frame,
              rafP95: times.sort((a, b) => a - b)[
                Math.floor(0.95 * times.length)
              ],
              heap: performance.memory.usedJSHeapSize,
              stats,
            };
          });
          record.samples.push({ i, name, ...sample });
          console.log(i, name, sample.frames);
        }
      }
      await p.locator('aside a[href="#audit"]').click();
      record.remaining = await p.locator("canvas").count();
      assert.equal(record.remaining, 0);
      assert.deepEqual(errors, []);
      break;
    } catch (e) {
      console.error(e.message);
    } finally {
      await browser?.close();
    }
  }
} finally {
  writeFileSync(out + "/hardware.json", JSON.stringify(runs, null, 2));
  server.httpServer.close();
}
