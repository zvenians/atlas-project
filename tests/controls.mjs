import { chromium } from "playwright";
import { preview } from "vite";
import assert from "node:assert/strict";
import { mkdirSync, writeFileSync } from "node:fs";
const server = await preview({ preview: { port: 4209 } });
const out = process.env.EVIDENCE || "artifacts/browser";
mkdirSync(out, { recursive: true });
const browser = await chromium.launch({ args: ["--disable-webgl"] });
const p = await browser.newPage({
  viewport: { width: 1440, height: 900 },
  reducedMotion: "reduce",
});
p.setDefaultTimeout(9500);
const errors = [],
  events = [];
p.on("pageerror", (e) => errors.push(e.message));
await p.route(/^https:/, (r) => r.abort());
const d = p.locator("dialog");
async function click(name, root = p) {
  console.log(name);
  await root
    .getByRole("button", { name, exact: typeof name === "string" })
    .first()
    .click();
  events.push(String(name));
}
const nav = async (x) => {
  await p.locator('aside a[href="#' + x + '"]').click();
  await p.locator('aside a[aria-current][href="#' + x + '"]').waitFor();
};
async function download(name) {
  const waiting = p.waitForEvent("download");
  await click(name);
  const file = await waiting;
  const path = out + "/" + file.suggestedFilename();
  await file.saveAs(path);
  return path;
}
const choose = async (name, value) =>
  p.locator("main").getByLabel(name).first().selectOption(value);
try {
  await p.goto(server.resolvedUrls.local[0]);
  await click("EN");
  await click(/Motion/);
  await click("Guided tour");
  for (let i = 0; i < 5; i++) await click("Next", p.locator(".tour"));
  await click("Finish", p.locator(".tour"));
  await nav("overview");
  await click("Refresh");
  await click("3D");
  await click(/WebGL/);
  await nav("overview");
  await click("2D");
  await click("Expand");
  await click("Close");
  await click("Layers");
  await choose("Basemap", "Satellite");
  await click(/OSM/);
  await choose("Basemap", "Street");
  await p.getByRole("checkbox", { name: /Buildings/ }).click();
  await click("Layers");
  await p.locator(".leaflet-control-zoom-in").click();
  await p.locator(".leaflet-control-zoom-out").click();
  await choose("Class", "reefer");
  await choose("Origin", "somber");
  await choose("Status", "Moving");
  await p.getByPlaceholder("Search").fill("TRK-003");
  assert.equal(await p.locator(".truck").count(), 1);
  await click("Search");
  await d.locator("input").fill("S-1019");
  await click("S-1019", d);
  for (const x of ["Hold", "Release", "Cancel"]) {
    await click("S-1019");
    await click(x, d);
  }
  await click("Confirm", d);
  assert.match(await p.locator("tbody").innerText(), /CANCELLED/);
  await p.getByPlaceholder("Search").fill("");
  await click("Next");
  await click("Back");
  for (const x of await p.locator("th button").all()) await x.click();
  await choose("Status", "IN_TRANSIT");
  await choose("Hub", "kariangau");
  await choose("Vehicle", "TRK-001");
  await p.locator("[type=date]").fill("2026-12-16");
  await click("S-1001");
  await click("Trips", d);
  await choose("Status", "Driving");
  await p.locator("[type=date]").fill("2026-12-16");
  await click(/Advance simulation/);
  await click("Map", p.locator("main"));
  await nav("shipments");
  await click("Import CSV");
  await download("Template");
  await p.keyboard.press("Escape");
  await click("Dispatch");
  await p.getByRole("checkbox", { name: "S-1011" }).check();
  await click(/Rank vehicles/);
  await d.getByRole("radio", { name: /TRK-016/ }).check();
  await click(/Approve TRK-016/);
  await click("Cancel");
  await nav("fleet");
  await click("IoT");
  await p
    .locator(".inspector select")
    .first()
    .selectOption({ label: "Queclink" });
  await p.locator(".inspector select").last().selectOption("Deviation");
  await p.locator(".clock select").selectOption({ label: "4×" });
  await p.locator(".inspector button").filter({ hasText: "Alerts" }).waitFor();
  await p.locator(".inspector select").last().selectOption("Normal");
  await click(/^Alerts [1-9]\d*$/, p.locator("header"));
  await click(/Deviation/, d);
  await choose("Severity", "Warning");
  await choose("Status", "OPEN");
  await choose("Time", "15");
  await p.locator("summary").first().click();
  await click("Map", p.locator("main"));
  await nav("analytics");
  await download("Export CSV");
  await download("Export · Telemetry");
  await download("Export");
  await p
    .locator(".leaflet-interactive")
    .filter({ hasNotText: "x" })
    .last()
    .waitFor();
  await p.locator('.geo path[fill-opacity="1"]').first().click();
  await click(/kariangau ×/);
  await click("Compact");
  await click("Confirm", d);
  await click(/DELIVERED ·/);
  await nav("replay");
  await click(/Refresh/);
  await p.locator("main select").last().selectOption({ label: "2×" });
  await p.locator("input[type=range]").press("ArrowRight");
  await choose("Time", "0");
  await click("Play", p.locator("main>.row").last());
  await click("Pause", p.locator("main>.row").last());
  await nav("audit");
  await choose("Actor", "Tenant Admin");
  await p.locator("[type=date]").fill("2026-12-16");
  await download("Export");
  await click("Tenant Admin");
  await choose("Quality 3D", "0.75");
  await p.getByLabel("Compact").check();
  await p.getByLabel("Motion").check();
  const backup = await download("Export JSON");
  assert.ok(backup.endsWith("/atlas.json"));
  await click("Reset");
  await click("Confirm", d);
  await nav("settings");
  await p.locator("input[type=file]").setInputFiles(backup);
  await click("Konfirmasi", d);
  await p.waitForURL("**/#overview");
  await nav("settings");
  assert.equal(await p.getByLabel("Compact").isChecked(), true);
  assert.equal(await p.getByLabel("Quality 3D").inputValue(), "0.75");
  await choose("Persona", "Guest");
  assert.equal(await p.locator("aside nav a").count(), 3);
  await nav("settings");
  await choose("Persona", "Dispatcher");
  await nav("overview");
  await p.locator(".tasks button").first().click();
  assert.deepEqual(errors, []);
  writeFileSync(
    out + "/controls.json",
    JSON.stringify({ events, errors }, null, 2),
  );
  console.log("PASS");
} catch (e) {
  console.error((await p.locator("body").innerText()).slice(-500), errors);
  throw e;
} finally {
  await browser.close();
  server.httpServer.close();
}
