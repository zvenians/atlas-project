import { chromium } from "playwright";
import assert from "node:assert/strict";
import fs from "node:fs";
import { preview } from "vite";
fs.mkdirSync("artifacts/browser", { recursive: true });
const server = await preview({ preview: { port: 4235 } });
const b = await chromium.launch({ args: ["--disable-webgl"] });
const results = [];
try {
  for (const width of [1440, 360]) {
    const p = await b.newPage({
      viewport: { width, height: width === 360 ? 800 : 900 },
      reducedMotion: "reduce",
    });
    await p.route(/^https:/, (r) => r.abort());
    await p.goto(server.resolvedUrls.local[0]);
    await p.locator(".landing .primary").waitFor();
    if (width === 360)
      await p.getByRole("button", { name: "EN", exact: true }).click();
    await p.addScriptTag({ path: "node_modules/axe-core/axe.min.js" });
    for (const screen of [
      "landing",
      "overview",
      "map",
      "fleet",
      "shipments",
      "dispatch",
      "trips",
      "rules",
      "alerts",
      "analytics",
      "replay",
      "audit",
      "settings",
    ]) {
      if (screen === "overview") await p.locator(".landing .primary").click();
      else if (screen !== "landing") {
        if (width === 360) await p.locator("button[aria-label=Menu]").click();
        await p.locator('aside a[href="#' + screen + '"]').click();
      }
      await p.waitForTimeout(250);

      const violations = await p.evaluate(async () =>
        (
          await window.axe.run({
            runOnly: {
              type: "tag",
              values: ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"],
            },
          })
        ).violations.map((v) => [
          v.id,
          v.nodes.map((n) => [n.target, n.failureSummary]),
        ]),
      );
      results.push({ width, screen, violations });
      console.log(
        width,
        screen,
        violations.map((v) => v[0]),
      );
      fs.writeFileSync(
        "artifacts/browser/access.json",
        JSON.stringify(results, null, 2),
      );
    }
    await p.close();
  }
  assert.equal(results.filter((r) => r.violations.length).length, 0);
} finally {
  await b.close();
  await server.close();
}
