import { chromium, firefox } from "playwright";
import { preview } from "vite";
import assert from "node:assert/strict";
import { mkdirSync, writeFileSync } from "node:fs";
import os from "node:os";
const out = process.env.EVIDENCE || "artifacts/browser";
mkdirSync(out, { recursive: true });
const server = await preview({ preview: { port: 4204 } });
const url = server.resolvedUrls.local[0],
  errors = [],
  metrics = [];
const sizes = [
  [1440, 900],
  [390, 844],
  [360, 800],
  [430, 932],
  [768, 1024],
  [1024, 768],
  [1920, 1080],
];
const shot = async (p, name) =>
  p.screenshot({
    path: out + "/" + name + ".jpg",
    quality: 78,
    animations: "disabled",
  });
try {
  for (const engine of [chromium, firefox]) {
    const b = await engine.launch(
      engine === chromium
        ? { args: ["--disable-webgl"] }
        : { firefoxUserPrefs: { "webgl.disabled": true } },
    );
    try {
      for (const [width, height] of engine === chromium
        ? sizes
        : sizes.slice(0, 2)) {
        const p = await b.newPage({
          viewport: { width, height },
          hasTouch: width < 900,
          reducedMotion: "reduce",
        });
        p.setDefaultTimeout(12000);
        p.on("pageerror", (e) => errors.push(e.message));
        await p.route("https://**", (r) => r.abort());
        await p.goto(url, { waitUntil: "networkidle" });
        const perf = await p.evaluate(() => ({
          load: performance.getEntriesByType("navigation")[0].loadEventEnd,
          js: performance
            .getEntriesByType("resource")
            .filter((r) => r.name.endsWith(".js"))
            .reduce((n, r) => n + r.transferSize, 0),
        }));
        const data = {
          browser: engine.name(),
          version: b.version(),
          width,
          height,
          ...perf,
          views: {},
        };
        metrics.push(data);
        for (const key of [
          "landing",
          "overview",
          "map",
          "shipments",
          "dispatch",
          "fleet",
          "trips",
          "alerts",
          "rules",
          "analytics",
          "replay",
          "audit",
          "settings",
        ]) {
          const start = Date.now();
          if (key === "overview") await p.locator(".landing .primary").click();
          else if (key !== "landing") {
            if (width <= 900)
              await p.getByRole("button", { name: "Menu" }).click();
            await p.locator('aside a[href="#' + key + '"]').click();
          }
          if (key === "map" || key === "overview")
            await p.locator(".truck").first().waitFor();
          await p.waitForTimeout(160);
          data.views[key] = Date.now() - start;
          const overflow = await p.evaluate(
            () => document.documentElement.scrollWidth - innerWidth,
          );
          if (overflow > 1) errors.push([engine.name(), key, width, overflow]);
          if (await p.locator("[role=alert]").count())
            errors.push([
              key,
              width,
              await p.locator("[role=alert]").first().textContent(),
            ]);
          if (
            engine === chromium &&
            (["landing", "overview", "map"].includes(key) ||
              width === 1440 ||
              width === 390)
          )
            await shot(p, "after-" + width + "-" + key);
        }
        await p.goBack();
        await p
          .locator('aside a[href="#audit"][aria-current]')
          .waitFor({ state: "attached" });
        console.log(JSON.stringify(data));
        await p.close();
      }
    } finally {
      await b.close();
    }
  }
} finally {
  server.httpServer.close();
  writeFileSync(
    out + "/responsive.json",
    JSON.stringify({ cpu: os.cpus()[0].model, metrics, errors }, null, 2),
  );
}
assert.deepEqual(errors, []);
