import { chromium } from "playwright";
import { preview } from "vite";
import { mkdirSync, writeFileSync } from "node:fs";
import assert from "node:assert/strict";
const out = process.env.EVIDENCE || "artifacts/browser";
mkdirSync(out, { recursive: true });
const server = await preview({ preview: { port: 4206 } });
const browser = await chromium.launch({
  args: ["--enable-unsafe-swiftshader"],
});
const errors = [],
  stats = [];
try {
  const p = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  p.setDefaultTimeout(18000);
  const btn = (name) => p.getByRole("button", { name, exact: true }).first();
  p.on("pageerror", (e) => errors.push(e.message));
  await p.goto(server.resolvedUrls.local[0]);
  await p.locator(".yard canvas[data-stats]").waitFor();
  await p.screenshot({ path: out + "/landing-webgl.jpg", quality: 86 });
  await p.locator("footer button").click();
  assert.equal(await p.locator("canvas").count(), 0);
  await p.locator("footer button").click();
  await p.locator(".yard canvas").waitFor();
  await p.locator(".landing .primary").click();
  await p.locator('aside a[href="#map"]').click();
  assert.equal(await p.locator(".yard").count(), 0);
  const shot = async (name) => {
    await p.waitForTimeout(700);
    await p.screenshot({ path: out + "/" + name + ".jpg", quality: 83 });
  };
  await p.locator(".truck").first().waitFor();
  await btn("EN").click();
  await btn("⌖ Fleet").click();
  await shot("fit");
  const start = Date.now();
  await btn("Follow").click();
  const canvas = p.locator("canvas[data-stats]");
  await canvas.waitFor();
  stats.push({
    init: Date.now() - start,
    gpu: await canvas.evaluate((el) => {
      const gl = el.getContext("webgl2");
      return gl.getParameter(
        gl.getExtension("WEBGL_debug_renderer_info").UNMASKED_RENDERER_WEBGL,
      );
    }),
  });
  for (const i of [0, 1, 2, 3, 4]) {
    if (i) await p.locator(".tabs select").first().selectOption({ index: i });
    for (const mode of i
      ? ["Follow", "Chase"]
      : ["Follow", "Chase", "Operator", "Overview", "Front", "Side"]) {
      await btn(mode).click();
      await canvas.waitFor();
      assert.equal(await canvas.count(), 1);
      await shot("road-" + i + "-" + mode);
      const info = await canvas.evaluate((el) => JSON.parse(el.dataset.stats));
      assert.ok(info.triangles > 100);
      stats.push({ i, mode, ...info });
    }
    console.log(i, stats.at(-1));
  }
  const sample = await canvas.evaluate(async (c) => {
    const frames = [],
      end = performance.now() + 3000;
    let last = performance.now(),
      base = JSON.parse(c.dataset.stats).frame;
    while (performance.now() < end) {
      await new Promise(requestAnimationFrame);
      frames.push(performance.now() - last);
      last = performance.now();
    }
    return {
      draws: JSON.parse(c.dataset.stats).frame - base,
      mean: frames.reduce((a, b) => a + b) / frames.length,
      p95: frames.sort((a, b) => a - b)[Math.floor(0.95 * frames.length)],
    };
  });
  stats.push(sample);
  await p.setViewportSize({ width: 390, height: 844 });
  await p.locator(".geo").scrollIntoViewIfNeeded();
  await shot("road-mobile");
  await p.emulateMedia({ reducedMotion: "reduce" });
  await canvas.evaluate((c) =>
    c.getContext("webgl2").getExtension("WEBGL_lose_context").loseContext(),
  );
  await p.getByText(/WebGL/).waitFor();
  assert.equal(await canvas.count(), 0);
  await p.getByText(/WebGL/).click();
  await canvas.waitFor();
  await btn("Menu").click();
  await p.locator('aside a[href="#shipments"]').click();
  assert.equal(await p.locator("canvas").count(), 0);
  await p.route("**/*.glb", (r) => r.fulfill({ body: "broken" }));
  await p.reload();
  await btn("Menu").click();
  await p.locator('aside a[href="#map"]').click();
  await p.locator(".tabs select").first().selectOption({ index: 3 });
  await btn("Follow").click();
  await canvas.waitFor();
  await shot("glb-fallback");
  assert.deepEqual(errors, []);
  console.log("PASS");
} finally {
  writeFileSync(out + "/road.json", JSON.stringify({ stats, errors }, null, 2));
  await browser.close();
  server.httpServer.close();
}
