import { chromium } from "playwright";
import { preview } from "vite";
import assert from "node:assert/strict";
import fs from "node:fs";
const server = await preview({ preview: { port: 4227 } });
const b = await chromium.launch({ args: ["--disable-webgl"] });
const p = await b.newPage({
  reducedMotion: "reduce",
  viewport: { width: 1440, height: 900 },
});
const errors = [],
  out = "artifacts/browser";
fs.mkdirSync(out, { recursive: true });
p.setDefaultTimeout(6500);
p.on("pageerror", (e) => errors.push(e.message));
const nav = (name) => p.locator('aside a[href="#' + name + '"]').click();
const main = p.locator("main"),
  list = main.locator(".list button");
const btn = (name, root = p) => root.getByRole("button", { name, exact: true });
const snap = async (name) => {
  await p.screenshot({ path: out + "/" + name + ".jpg", quality: 85 });
  console.log(name);
};
try {
  await p.route(/^https:/, (r) => r.abort());
  await p.goto(server.resolvedUrls.local[0] + "#fleet");
  await btn("EN").click();
  await main.getByLabel("Min capacity (kg)").fill("20000");
  assert.equal(await list.count(), 4);
  await main.getByLabel("Min capacity (kg)").clear();
  for (const order of ["class", "status", "hub", "signal", "capacity", "id"]) {
    await main.getByLabel("Sort by").selectOption(order);
    assert.equal(await list.count(), 20);
    if (order === "capacity")
      assert.match(await list.first().innerText(), /24000 kg/);
  }
  await main.getByLabel("Scenario").selectOption("Signal loss");
  await main.getByLabel("Signal", { exact: true }).selectOption("offline");
  assert.equal(await list.count(), 1);
  await snap("offline-fleet");
  await main.getByLabel("Scenario").selectOption("Normal");
  await main.getByText("No data", { exact: true }).waitFor();
  await main.getByLabel("Signal", { exact: true }).selectOption("good");
  assert.ok((await list.count()) > 0);
  await main.getByLabel("Signal", { exact: true }).selectOption("");
  await list.first().click();
  await btn("Service", main).click();
  await main.getByLabel("Note").fill("Demo maintenance");
  await btn("Maintenance", main).click();
  await nav("analytics");
  const dl = p.waitForEvent("download");
  await btn("Export · Maintenance", main).click();
  assert.match(
    fs.readFileSync(await (await dl).path(), "utf8"),
    /Demo maintenance/,
  );
  await main.locator("details summary").first().click();
  const point = main.locator("details button:enabled").first();
  const count = Number((await point.innerText()).split("·")[1].split("/")[0]);
  await point.click();
  await p.waitForURL("**/#shipments");
  assert.equal(await main.locator("tbody tr").count(), count);
  await snap("daily-deliveries");
  await nav("replay");
  if (!(await main.locator("input[type=range]").count())) {
    await p.waitForTimeout(5200);
    await main.getByRole("button", { name: /Refresh/ }).click();
  }
  await main
    .getByRole("combobox", { name: "Vehicle", exact: true })
    .selectOption({ label: "TRK-017" });
  await main.locator("p").filter({ hasText: "TRK-017" }).waitFor();
  await snap("replay-isolated");
  await nav("fleet");
  assert.match(await main.locator(".inspector h2").innerText(), /TRK-001/);
  await nav("settings");
  const download = p.waitForEvent("download");
  await btn("Export JSON").click();
  const data = JSON.parse(
    fs.readFileSync(await (await download).path(), "utf8"),
  );
  data.fleet[0].capacity = -5;
  await p.locator("input[type=file]").setInputFiles({
    name: "broken.json",
    mimeType: "application/json",
    buffer: Buffer.from(JSON.stringify(data)),
  });
  await btn("Confirm").click();
  await p
    .locator("dialog [role=alert]")
    .filter({ hasText: "Invalid backup" })
    .waitFor();
  await snap("backup-rejected");
  await p.keyboard.press("Escape");
  await p.reload();
  await nav("fleet");
  assert.match(await list.first().innerText(), /24000 kg/);
  assert.match(await list.first().innerText(), /Maintenance/);
  await nav("shipments");
  const create = main.getByRole("button", { name: /New shipment/ });
  await create.click();
  const modal = p.getByRole("dialog");
  const date = modal.locator("input[type=datetime-local]").first();
  await date.clear();
  await date.press("Tab");
  await btn("Save", modal).click();
  assert.ok(await modal.isVisible());
  await p.keyboard.press("Escape");
  assert.equal(
    await create.evaluate((el) => el === document.activeElement),
    true,
  );
  await p.goBack();
  await p.waitForURL("**/#fleet");
  await p.goForward();
  await p.waitForURL("**/#shipments");
  await nav("dispatch");
  assert.equal(
    await main.getByRole("button", { name: /Rank vehicles/ }).isDisabled(),
    true,
  );
  assert.match(
    await main
      .getByRole("button", { name: /Rank vehicles/ })
      .getAttribute("title"),
    /ready shipments/,
  );
  await nav("settings");
  const file = p.locator("input[type=file]");
  await file.setInputFiles({
    name: "bad-hash.json",
    mimeType: "application/json",
    buffer: Buffer.from(
      JSON.stringify({
        ...data,
        proofs: [
          {
            signature: "data:image/png;base64,iVBORw0KGgo=",
            hash: "f".repeat(64),
          },
        ],
      }),
    ),
  });
  await p.getByRole("alert").filter({ hasText: "Invalid backup" }).waitFor();
  assert.equal(await modal.count(), 0);
  assert.deepEqual(errors, []);
  console.log("PASS");
} finally {
  await b.close();
  server.httpServer.close();
}
