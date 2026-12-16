import { chromium } from "playwright";
import { preview } from "vite";
import assert from "node:assert/strict";
import { mkdirSync } from "node:fs";
const out = process.env.EVIDENCE || "artifacts/browser";
mkdirSync(out, { recursive: true });
const server = await preview({ preview: { port: 4210 } });
const b = await chromium.launch();
try {
  const p = await b.newPage({
    viewport: { width: 390, height: 844 },
    isMobile: true,
    hasTouch: true,
  });
  p.setDefaultTimeout(11000);
  const errors = [];
  p.on("pageerror", (e) => errors.push(e.message));
  const tap = (name) =>
    p.getByRole("button", { name, exact: true }).first().tap();
  await p.goto(server.resolvedUrls.local[0] + "#trips");
  await tap("EN");
  await p.getByPlaceholder("Search").fill("T-109");
  await tap("Unloaded");
  await tap("e-POD");
  await p.getByLabel("Recipient · Demo").fill("Touch demo");
  const pad = await p.locator("canvas.sign").boundingBox();
  const client = await p.context().newCDPSession(p);
  async function touch(type, x, y) {
    await client.send("Input.dispatchTouchEvent", {
      type,
      touchPoints: type === "touchEnd" ? [] : [{ x: pad.x + x, y: pad.y + y }],
    });
  }
  await touch("touchStart", 30, 20);
  for (let x = 32; x < 220; x += 6)
    await touch("touchMove", x, 50 + 24 * Math.sin(x / 16));
  await touch("touchEnd");
  await p.screenshot({ path: out + "/touch.jpg" });
  await p.waitForTimeout(450);
  await tap("Confirm e-POD");
  await p.locator("summary").waitFor();
  await p.reload();
  await p.getByText(/Touch demo/).waitFor();
  await tap("Menu");
  await p.locator('aside a[href="#fleet"]').tap();
  await p.getByPlaceholder("Search").fill("TRK-013");
  await p.locator(".list button").tap();
  await tap("Service");
  await p.getByLabel("Note").fill("Thermal check");
  await tap("Maintenance");
  await p.reload();
  await tap("Service");
  await tap("Finish");
  await p.locator(".inspector select").selectOption("Temperature");
  await p.locator(".clock select").selectOption({ label: "4×" });
  await p
    .locator(".inspector button")
    .filter({ hasText: "Alerts" })
    .first()
    .waitFor();
  await p.locator(".inspector select").selectOption("Normal");
  await tap("Menu");
  await p.locator('aside a[href="#settings"]').tap();
  await p.getByLabel("Persona").selectOption("Driver");
  assert.equal(await p.locator("section.panel h2").count(), 1);
  await tap("Menu");
  await p.locator('aside a[href="#settings"]').tap();
  await p.getByLabel("Persona").selectOption("Auditor");
  await tap("Menu");
  await p.locator('aside a[href="#shipments"]').tap();
  assert.equal(await p.getByText(/New shipment/).count(), 0);
  assert.deepEqual(errors, []);
  console.log(
    "PASS touch signature, persisted proof, service, reefer, driver and auditor",
  );
} finally {
  await b.close();
  server.httpServer.close();
}
