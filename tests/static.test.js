import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const html = readFileSync(new URL("../index.html", import.meta.url), "utf8");

test("single HTML document, no duplicate ids, no blocking fake alerts", () => {
  for (const tag of [
    /<!doctype/gi,
    /<html\b/gi,
    /<head\b/gi,
    /<body\b/gi,
    /<\/body>/gi,
    /<\/html>/gi,
  ]) {
    assert.equal([...html.matchAll(tag)].length, 1, String(tag));
  }
  const ids = [...html.matchAll(/\bid="([^"]+)"/g)].map((match) => match[1]);
  assert.equal(new Set(ids).size, ids.length, "duplicate DOM id");
  assert.doesNotMatch(html, /\balert\s*\(/);
});
const file = (name) =>
  readFileSync(new URL("../src/" + name, import.meta.url), "utf8");
test("single module bootstrap replaces inline handlers and runtime CDNs", () => {
  assert.equal(html.match(/<script/g).length, 1);
  assert.match(html, /type="module" src="\/src\/main.ts"/);
  assert.doesNotMatch(html, /onclick|https:\/\//);
});
test("application owns routing and provider subscription without global bridges", () => {
  assert.match(file("store.ts"), /hashchange/);
  assert.match(file("store.ts"), /sim\.subscribe\(save\)/);
  assert.doesNotMatch(file("App.vue"), /window\.ATLAS|onclick=/);
});
test("only the road adapter owns the WebGL lifecycle", () => {
  const renderer = file("3d/engine.js");
  for (const term of [
    "cancelAnimationFrame",
    "visibilitychange",
    "webglcontextlost",
    "dispose",
    "disconnect",
    "requestAnimationFrame",
  ])
    assert.ok(renderer.includes(term), term);
  assert.match(file("Geo.vue"), /import\(['"]\.\/3d\/engine.js['"]\)/);
  assert.match(file("Geo.vue"), /map\.remove\(\)/);
});
test("active shell exposes integrated routes instead of a second legacy workspace", () => {
  const shell = file("App.vue");
  for (const component of ["Orders", "Fleet", "Trips", "Alerts", "Reports"])
    assert.match(shell, new RegExp("<" + component));
  assert.doesNotMatch(shell, /legacy-integration|atlas-legacy-workspace/);
});
test("camera and provider state have one UI owner", () => {
  assert.match(file("Fleet.vue"), /Chase/);
  assert.match(file("store.ts"), /new SimulatedTelemetryProvider\(s\)/);
  assert.doesNotMatch(
    file("3d/engine.js"),
    /setInterval|window\.setCamMode|window\.toggleSimPlay/,
  );
});
