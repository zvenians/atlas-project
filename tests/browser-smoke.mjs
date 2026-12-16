import assert from "node:assert/strict";
import { chromium } from "playwright";
import { preview } from "vite";
import { mkdirSync, writeFileSync } from "node:fs";
import { createHash } from "node:crypto";
const server = await preview({ preview: { port: 4201 } }),
  url = server.resolvedUrls.local[0];
const browser = await chromium.launch({ args: ["--disable-webgl"] });
const out = process.env.EVIDENCE || "artifacts/browser";
mkdirSync(out, { recursive: true });
const errors = [],
  events = [];
const p = await browser.newPage({ viewport: { width: 1440, height: 900 } });
p.setDefaultTimeout(11000);
p.on("pageerror", (e) => errors.push(e.message));
await p.route("https://**", (r) => r.abort());
const shot = async (name) => {
  await p.screenshot({
    path: out + "/" + name + ".jpg",
    quality: 82,
    animations: "disabled",
  });
};
const button = (name, root = p) =>
  root.getByRole("button", { name, exact: typeof name === "string" }).first();
const click = async (name, root) => {
  console.log("click", name);
  await button(name, root).click();
  events.push(String(name));
};
const nav = async (name) => {
  console.log("nav", name);
  await p.locator("aside").getByRole("link", { name, exact: true }).click();
  await p.getByRole("heading", { name, exact: true, level: 1 }).waitFor();
  events.push(name);
};
const modal = p.locator("dialog");
const field = (name) => modal.getByLabel(name, { exact: true });
try {
  await p.goto(url);
  await click("EN");
  for (const x of ["Product", "Case study", "About"]) {
    await click(x);
    await click("Close", modal);
  }
  await click("Guided tour");
  await click("Next");
  await click("Back");
  await click("Close", p.locator(".tour"));
  await click("Pause");
  const clock = () => p.locator(".clock small").innerText();
  const before = await clock();
  await p.waitForTimeout(1100);
  assert.equal(await clock(), before);
  await click("Step");
  assert.notEqual(await clock(), before);
  for (const x of [2, 4, 1])
    await p.locator(".clock select").selectOption({ label: x + "×" });
  await click(/New shipment/);
  await field("Client").fill("Demo E2E");
  await click("Save", modal);
  const row = p.locator("tr").filter({ hasText: "Demo E2E" }).first();
  const id = await row.locator("button").innerText();
  await row.locator("button").click();
  await click("Edit", modal);
  await field("Special handling").fill("Keep dry");
  await click("Save", modal);
  await row.getByRole("checkbox").check();
  await click(/Mark ready/);
  assert.match(await row.innerText(), /READY/);
  await p.reload();
  await p.getByPlaceholder("Search").fill(id);
  assert.match(await row.innerText(), /READY/);
  const download = p.waitForEvent("download");
  await click(/Export/);
  assert.match((await download).suggestedFilename(), /csv/);
  await click("Import CSV");
  await modal
    .locator("[type=file]")
    .setInputFiles({
      name: "demo.csv",
      mimeType: "text/csv",
      buffer: Buffer.from(
        'id,destination,origin,weightKg,client\nABC,km13,kariangau,300,"One, two"\nABC,km13,kariangau,400,X\nBAD,km13,kariangau,-1,Y',
      ),
    });
  await modal.getByText(/BAD.*Weight/).waitFor();
  await shot("csv");
  await click("Merge valid rows", modal);
  await p.getByPlaceholder("Search").fill("ABC");
  await p.getByText("One, two").waitFor();
  await nav("Dispatch");
  await p.getByPlaceholder("Search").fill(id);
  await p.getByRole("checkbox", { name: id }).check();
  await click(/Rank vehicles/);
  await shot("proposal");
  await click(/Approve TRK-011/);
  await click("Loaded");
  await click("Driving");
  const trip = await p.locator("section.panel h2").first().innerText();
  await shot("committed");
  await nav("Fleet");
  await click(/TRK-011/);
  for (const x of ["IoT", "Cargo", "Trips", "Telemetry"])
    await click(x, p.locator(".inspector"));
  const scenario = p.locator(".inspector select").last();
  await scenario.selectOption("Signal loss");
  for (let i = 0; i < 4; i++) await click("Step");
  await shot("signal");
  await scenario.selectOption("Normal");
  await nav("Alerts");
  await click("Acknowledge");
  await click("Resolve");
  await field("Note").fill("Mock device restored");
  await click("Confirm", modal);
  await p
    .getByText(/Mock device restored/)
    .first()
    .waitFor();
  await shot("resolved");
  await nav("Rules");
  await click(/New/);
  await click("Confirm", modal);
  await click("Edit");
  await modal.locator("input").fill("38");
  await click("Confirm", modal);
  await click("Delete");
  await click("Confirm", modal);
  await nav("Trips");
  await p.getByPlaceholder("Search").fill(trip);
  for (let i = 0; i < 8 && (await button(/Advance simulation/).count()); i++)
    await click(/Advance simulation/);
  await click("Unloaded");
  await p.getByRole("checkbox").check();
  await click("e-POD");
  await field("Recipient · Demo").fill("Recipient demo");
  assert.equal(await button("Confirm e-POD").isDisabled(), true);
  const rect = await modal.locator("canvas").boundingBox();
  const sign = async () => {
    await p.mouse.move(rect.x + 20, rect.y + 35);
    await p.mouse.down();
    for (let i = 0; i < 6; i++)
      await p.mouse.move(rect.x + 30 + i * 25, rect.y + 40 + (i % 2) * 45, {
        steps: 3,
      });
    await p.mouse.up();
  };
  await sign();
  await click("Clear");
  await sign();
  await shot("signature");
  await click("Confirm e-POD");
  await modal.waitFor({ state: "hidden" });
  await p.getByText(/Recipient demo/).waitFor();
  await p.reload();
  await p.getByRole("checkbox").uncheck();
  await click(/Retry.*1/);
  await p.getByPlaceholder("Search").fill(trip);
  await p.locator("summary").click();
  const png = await p.locator("img.sign").getAttribute("src");
  const digest = createHash("sha256")
    .update(Buffer.from(png.split(",")[1], "base64"))
    .digest("hex");
  assert.ok((await p.locator("code").innerText()).includes(digest));
  await shot("delivered");
  await nav("Shipments");
  await p.getByPlaceholder("Search").fill(id);
  assert.match(await row.innerText(), /DELIVERED/);
  await nav("Analytics");
  await p.locator(".tools select").selectOption({ label: "14 days" });
  await nav("Replay");
  await click("Step", p.locator("main > .row:not(.heading)").last());
  await click("Play", p.locator("main > .row:not(.heading)").last());
  await nav("Audit");
  await p.getByPlaceholder("Search").fill(trip);
  assert.match(await p.locator("main").innerText(), /DELIVERED/);
  await nav("Map");
  await p.locator(".truck").first().waitFor();
  await click("Follow");
  await button(/WebGL/).waitFor();
  assert.equal(await p.locator(".truck").count(), 20);
  await shot("fallback");
  await click("Layers");
  for (const label of ["Vehicles", "Routes", "Traffic", "Hubs", "Geofences"]) {
    let box = p.getByRole("checkbox", { name: label });
    await box.click();
    if (label === "Vehicles")
      assert.equal(await p.locator(".truck").count(), 0);
    await box.click();
  }
  await click("Layers");
  await p.locator(".truck").nth(2).click();
  await p.locator(".inspector").waitFor();
  await click("Close", p.locator(".mapbox"));
  await click(/⌖ Fleet/);
  await click(/⌖ Corridor/);
  await click(/⌖ Vehicle/);
  await nav("Settings");
  await p.getByLabel("Persona").selectOption("Customer");
  assert.equal(await button(/New shipment/).count(), 0);
  await p.reload();
  await p.getByRole("heading", { name: "Shipments" }).waitFor();
  await nav("Settings");
  await p.getByLabel("Persona").selectOption("Tenant Admin");
  await p.goto(url + "#legacy");
  await p.getByRole("heading", { name: "Overview" }).waitFor();
  assert.deepEqual(errors, []);
  writeFileSync(
    out + "/workflow.json",
    JSON.stringify({ id, trip, digest, events, errors }, null, 2),
  );
  console.log("PASS", events.length);
} catch (e) {
  console.log(
    await p
      .locator("body")
      .innerText()
      .then((t) => t.slice(-800)),
    errors,
  );
  await shot("failure");
  throw e;
} finally {
  await browser.close();
  server.httpServer.close();
}
