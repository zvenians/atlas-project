import assert from "node:assert/strict";
import { chromium } from "playwright";
import { preview } from "vite";
import { mkdirSync, writeFileSync } from "node:fs";
const out = process.env.EVIDENCE || "artifacts/browser";
mkdirSync(out, { recursive: true });
const server = await preview({ preview: { port: 4216 } });
const b = await chromium.launch({ args: ["--enable-unsafe-swiftshader"] });
const p = await b.newPage({
  viewport: { width: 1440, height: 900 },
  reducedMotion: "reduce",
});
const errors = [],
  events = [];
p.on("pageerror", (e) => errors.push(e.message));
p.setDefaultTimeout(8500);
const main = p.locator("main");
const nav = async (name) => p.locator('aside a[href="#' + name + '"]').click();
const click = async (name, root = main) => {
  console.log(name);
  await root
    .getByRole("button", { name, exact: typeof name === "string" })
    .first()
    .click();
  events.push(String(name));
};
const drag = async (el, x, y) => {
  await el.scrollIntoViewIfNeeded();
  const r = await el.boundingBox();
  const start = [r.x + r.width * 0.46, r.y + r.height * 0.47];
  await p.mouse.move(...start);
  await p.mouse.down();
  await p.mouse.move(start[0] + x, start[1] + y, { steps: 10 });
  await p.mouse.up();
};
try {
  await p.route(/^https:/, (r) => r.abort());
  await p.goto(server.resolvedUrls.local[0] + "#overview");
  await click("EN", p);
  await click("Menu", p);
  assert.equal(await p.locator(".collapsed").count(), 1);
  await click("Menu", p);
  await click("Pause");
  await click(/ATLAS/);
  assert.equal(await main.locator("article").count(), 1);
  await nav("overview");
  await main.locator("summary").click();
  await main.locator(".tools select").selectOption("1");
  await p.locator('.truck[title="TRK-002"]').click();
  await p.locator(".mapbox .tiles").waitFor();
  const transform = () => p.locator(".leaflet-map-pane").getAttribute("style");
  const original = await transform();
  await drag(p.locator(".tiles"), 95, 50);
  assert.notEqual(await transform(), original);
  await click("Operator");
  const canvas = main.locator("canvas[data-stats]");
  await canvas.waitFor();
  await p.waitForTimeout(450);
  const a = await canvas.screenshot();
  await drag(canvas, 130, 10);
  const after = await canvas.screenshot();
  assert.ok(!a.equals(after));
  await click("2D");
  await click(/TRK-002 · Details/);
  await click("Trips", p.locator(".inspector"));
  await click("T-102");
  await p.getByPlaceholder("Search").waitFor();
  assert.equal(await main.locator(".panel").count(), 1);
  await nav("rules");
  await click(/New/);
  const d = p.locator("dialog");
  await d.getByLabel("Rules").selectOption("Speed");
  await d.getByLabel("Severity").selectOption("Critical");
  await d.getByLabel("Class").selectOption("box");
  await d.getByLabel("Origin").selectOption("km13");
  await d.getByRole("spinbutton").fill("1");
  await click("Confirm", d);
  await click("Alerts");
  await click("T-102");
  await nav("fleet");
  await click(/TRK-002/, p.locator(".list"));
  await click(/Alerts/, p.locator(".inspector"));
  assert.match(await main.innerText(), /Critical/);
  await click("S-1002");
  await p.waitForURL("**/#shipments");
  assert.equal(await main.locator("tbody tr").count(), 1);
  assert.match(await main.locator("tbody").innerText(), /S-1002/);
  await nav("analytics");
  await click("Alerts");
  await nav("analytics");
  await p.locator('.geo path[fill-opacity="1"]').first().click();
  await click(/Trips · kariangau/);
  assert.equal(await main.locator(".panel").count(), 2);
  await click(/kariangau · 2 ×/);
  assert.equal(await main.locator(".panel").count(), 10);
  await nav("analytics");
  await click("TRK-001");
  await nav("shipments");
  await p.getByPlaceholder("Search").fill("S-1001");
  await click("S-1001");
  await click("Map", d);
  await nav("settings");
  await click("Guided tour");
  await click("Close", p.locator(".tour"));
  await p.locator("aside .logo").click();
  await p.locator(".landing .primary").click();
  await nav("map");
  await p.setViewportSize({ width: 390, height: 844 });
  await click(/Filters & layers/);
  await p.getByPlaceholder("Search").fill("TRK-003");
  await click(/Filters & layers/);
  const handle = p.locator(".handle");
  await handle.focus();
  await p.keyboard.press("Enter");
  assert.equal(await handle.getAttribute("aria-expanded"), "true");
  await handle.click();
  await drag(handle, 0, -65);
  assert.equal(await handle.getAttribute("aria-expanded"), "true");
  await p.screenshot({ path: out + "/mobile-inspector.jpg" });
  assert.deepEqual(errors, []);
  writeFileSync(
    out + "/interactions.json",
    JSON.stringify({ events, errors }, null, 2),
  );
  console.log("PASS");
} finally {
  await b.close();
  server.httpServer.close();
}
