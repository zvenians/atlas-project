import assert from "node:assert/strict";
import { chromium } from "playwright";
import { preview } from "vite";
import fs from "node:fs";
const server = await preview({ preview: { port: 4299 } });
const browser = await chromium.launch({
  channel: "msedge",
  headless: false,
  ignoreDefaultArgs: [
    "--disable-back-forward-cache",
    "--disable-background-timer-throttling",
    "--disable-backgrounding-occluded-windows",
    "--disable-renderer-backgrounding",
  ],
  args: [
    "--window-position=-32000,-32000",
    "--enable-gpu",
    "--use-angle=d3d11",
  ],
});
try {
  const context = await browser.newContext({
    viewport: { width: 1440, height: 900 },
  });
  const p = await context.newPage();
  const events = [],
    errors = [];
  p.on("pageerror", (e) => errors.push(e.message));
  await p.goto(server.resolvedUrls.local[0] + "#map");
  await p.getByRole("button", { name: "Ikuti", exact: true }).click();
  const canvas = p.locator("canvas[data-stats]");
  await canvas.waitFor();
  await p.waitForTimeout(1500);
  await p.screenshot({ path: "docs/v3/regression/inset.jpg", quality: 86 });
  await p.evaluate(() => {
    document.addEventListener("visibilitychange", () => {
      const c = document.querySelector("canvas[data-stats]");
      const saved = JSON.parse(
        sessionStorage.getItem("lifecycle-evidence") || "[]",
      );
      saved.push({
        state: document.visibilityState,
        clock: document.querySelector(".clock small")?.textContent,
        frame: c && JSON.parse(c.dataset.stats).frame,
      });
      sessionStorage.setItem("lifecycle-evidence", JSON.stringify(saved));
    });
  });
  const read = () =>
    p.evaluate(() =>
      JSON.parse(sessionStorage.getItem("lifecycle-evidence") || "[]"),
    );
  // Navigate away and return through browser history. Only a real BFCache
  // restoration can retain the original listener and WebGL frame sequence.
  await p.goto(server.resolvedUrls.local[0] + "yard.jpg");
  await p.waitForTimeout(2700);
  await p.goBack({ waitUntil: "commit" });
  await p.waitForTimeout(800);
  events.push(...(await read()));
  console.log(events);
  assert.equal(events[0]?.state, "hidden");
  assert.equal(events[1]?.state, "visible");
  assert.equal(events[0].clock, events[1].clock);
  assert.equal(events[0].frame, events[1].frame);
  await p.waitForTimeout(1700);
  assert.ok(
    (await canvas.evaluate((c) => JSON.parse(c.dataset.stats).frame)) >
      events[1].frame,
  );
  for (let n = 0; n < 3; n++) {
    await p.locator('aside a[href="#analytics"]').click();
    assert.equal(await p.locator("canvas").count(), 0);
    await p.locator('aside a[href="#map"]').click();
    await canvas.waitFor();
    assert.equal(await p.locator("canvas").count(), 1);
  }
  assert.deepEqual(errors, []);
  fs.writeFileSync(
    "docs/v3/regression/lifecycle.json",
    JSON.stringify({ events, errors }, null, 2),
  );
  console.log("PASS");
} finally {
  await browser.close();
  server.httpServer.close();
}
