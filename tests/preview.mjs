import { chromium } from "playwright";
import assert from "node:assert/strict";
const origin =
  "https://atlas-project-git-codex-5b9c9b-simatupangkevin9-5900s-projects.vercel.app";
const token = process.env.VERCEL_OIDC_TOKEN;
if (!token) throw Error("Missing Vercel development authentication");
const b = await chromium.launch({
  channel: "msedge",
  args: ["--enable-gpu", "--use-angle=d3d11"],
});
try {
  const p = await b.newPage({ viewport: { width: 1440, height: 900 } });
  const errors = [];
  p.on("pageerror", (e) => errors.push(e.name));
  await p.route(origin + "/**", (r) =>
    r.continue({
      headers: {
        ...r.request().headers(),
        "x-vercel-trusted-oidc-idp-token": token,
      },
    }),
  );
  const response = await p.goto(origin);
  assert.equal(new URL(p.url()).origin, origin);
  assert.equal(response.status(), 200);
  await p.locator(".landing .primary").waitFor();
  await p.waitForTimeout(1800);
  for (const name of ["landing", "overview", "map", "follow", "shipments"]) {
    if (name === "overview") await p.locator(".landing .primary").click();
    if (["map", "shipments"].includes(name))
      await p.locator('aside a[href="#' + name + '"]').click();
    if (name === "follow") {
      await p.getByRole("button", { name: "Ikuti" }).click();
      await p.locator("canvas[data-stats]").waitFor();
    }
    if (["overview", "map"].includes(name))
      await p.locator(".truck").first().waitFor();
    await p.waitForTimeout(1500);
    await p.screenshot({
      path: (process.env.EVIDENCE || "artifacts") + "/preview-" + name + ".jpg",
      quality: 86,
    });
    console.log(name);
  }
  await p.getByRole("button", { name: /Pengiriman baru/ }).click();
  await p.getByRole("button", { name: "Simpan" }).click();
  await p.locator("tbody tr").first().getByRole("checkbox").check();
  await p.getByRole("button", { name: /Tandai siap/ }).click();
  const id = await p
    .locator("tbody tr")
    .first()
    .getByRole("button")
    .innerText();
  await p.reload();
  await p.getByPlaceholder("Cari").fill(id);
  assert.match(await p.locator("tbody").innerText(), /Siap/);
  assert.deepEqual(errors, []);
  console.log("PASS");
} finally {
  await b.close();
}
