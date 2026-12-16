import test from "node:test";
import assert from "node:assert/strict";
import {
  seed,
  fix,
  start,
  time,
  rank,
  commit,
  advance,
  deliver,
  SimulatedTelemetryProvider,
  canonical,
  shipment,
  tick,
  scenarios,
  classes,
  lengths,
  ROUTES,
} from "../src/domain.ts";
import { preview } from "../src/import.ts";

test("20 canonical vehicles, devices, route samples, fixed-step time and pause", () => {
  const s = seed(),
    sim = new SimulatedTelemetryProvider(s);
  assert.equal(canonical("V-1"), "TRK-001");
  assert.equal(canonical("BPN-TRK-01"), "TRK-001");
  const fleet = sim.getSnapshot().fleet;
  assert.equal(new Set(fleet.map((v) => v.device)).size, 20);
  assert.equal(new Set(fleet.map((v) => v.type)).size, classes.length);
  sim.pause();
  sim.pulse();
  assert.equal(s.now, start);
  sim.nextTick();
  assert.equal(s.now, start + 1000);
  sim.resume();
  for (const multiplier of [1, 2, 4]) {
    const before = sim.getSnapshot();
    s.scale = multiplier;
    sim.pulse();
    assert.equal(s.now, before.at + 1000 * multiplier);
    for (const v of s.fleet) {
      assert.ok(
        v.distance >= before.fleet[v.i].distance &&
          v.distance - before.fleet[v.i].distance <= 13 * multiplier,
      );
      assert.ok(Number.isFinite(fix(v).lat));
      assert.ok(v.load <= v.capacity);
    }
  }
  const second = seed();
  for (let i = 0; i < 8; i++) tick(second);
  assert.deepEqual(second.fleet, s.fleet);
  s.now = start + 16 * 3600000 - 1000;
  sim.nextTick();
  assert.match(time(s.now), /17 00:00:00/);
});
test("all scenarios act prospectively on the selected entity and deduplicate", () => {
  const s = seed(),
    sim = new SimulatedTelemetryProvider(s),
    v = s.fleet[2];
  for (const scenario of scenarios) {
    const before = v.distance;
    sim.setScenario(v, scenario);
    assert.equal(v.distance, before);
    for (let i = 0; i < 12; i++) tick(s);
    if (scenario === "Signal loss") {
      assert.equal(v.distance, before);
      assert.equal(s.now - v.last, 12000);
    }
    if (scenario === "Deviation") assert.equal(v.offset, 20);
    if (scenario === "Stop") assert.equal(v.speed, 0);
    if (scenario === "Temperature") {
      assert.ok(v.temp > 8);
      assert.ok(s.incidents.find((a) => a.metric === "Temperature").count > 1);
    }
    if (scenario === "Congestion") assert.equal(v.speed, 9);
    assert.equal(s.fleet[1].scenario, "Normal");
  }
  assert.equal(s.incidents.filter((a) => a.metric === "Temperature").length, 1);
  sim.connectMock(v);
  for (let i = 0; i < 40; i++) tick(s);
  assert.ok(v.temp < 5);
  assert.equal(v.offset, 0);
  assert.equal(v.last, s.now);
  assert.throws(() => sim.setScenario(s.fleet[0], "Temperature"));
});
test("dispatch rejects maintenance, capacity, window, class, duplicate and local permission violations without partial writes", () => {
  const s = seed(),
    a = s.shipments[10],
    v = s.fleet[10];
  function reject(reason) {
    const original = structuredClone(s);
    assert.equal(rank(s, [a]).find((c) => c.v === v).reason, reason);
    assert.throws(() => commit(s, [a.id], v.id));
    assert.deepEqual(s, original);
  }
  v.service = true;
  reject("Maintenance");
  v.service = false;
  a.weight = 24001;
  reject("Capacity");
  a.weight = 300;
  a.until = s.now + 50;
  reject("Window");
  a.until = s.now + 7200000;
  a.cargo = "Cold";
  reject("Cargo");
  a.cargo = "General";
  s.role = "Auditor";
  assert.throws(() => commit(s, [a.id], v.id));
  s.role = "Dispatcher";
  commit(s, [a.id], v.id);
  reject("Assigned");
  advance(s, s.trips[0], "Cancel");
  assert.equal(a.status, "READY");
  assert.equal(v.trip, "");
});
test("connected stops maintain geographic continuity and require independent proof, queued delivery is idempotent", () => {
  const s = seed(),
    [a, b] = s.shipments.slice(10, 12),
    v = s.fleet[10];
  commit(s, [b.id, a.id], v.id);
  const t = s.trips[0];
  assert.deepEqual(t.routes, [0, 1]);
  for (const item of [a, b]) {
    advance(s, t, "Loaded");
    advance(s, t, "Driving");
    while (t.phase === "Driving") tick(s);
    assert.equal(v.distance, lengths[v.route]);
    const dest = fix(v);
    advance(s, t, "Unloaded");
    const p = {
      trip: t.id,
      stop: t.leg,
      at: s.now,
      recipient: "Demo",
      signature: "data:image/png;base64,AA==",
      hash: "b".repeat(64),
      ...dest,
    };
    s.offline = true;
    deliver(s, p);
    deliver(s, p);
    assert.equal(s.queue.length, 1);
    assert.equal(item.status, "IN_TRANSIT");
    s.offline = false;
    deliver(s, p);
    deliver(s, p);
    assert.equal(item.status, "DELIVERED");
    assert.equal(s.queue.length, 0);
    assert.ok(Math.abs(fix(v).lng - dest.lng) < 0.00001);
  }
  assert.equal(s.proofs.length, 2);
  assert.equal(v.trip, "");
  assert.equal(s.frames.length, 240);
});
test("LTL combined load and non-contiguous routes", () => {
  const s = seed(),
    a = s.shipments[10],
    b = { ...shipment(s.now), weight: 23000, status: "READY" };
  assert.equal(rank(s, [a, b]).find((c) => c.v.i === 10).reason, "Capacity");
  b.route = 7;
  assert.ok(rank(s, [a, b]).every((c) => c.reason === "Corridor"));
});
test("CSV handles BOM, reordered columns, multiline, duplicate IDs and invalid routes", () => {
  const s = seed(),
    text =
      '\ufeffdestination,id,origin,weightKg,client\r\nkm13,α,kariangau,200,"Demo,\nA"\r\nkm13,α,kariangau,45,B\r\nkm13,S-1001,kariangau,4,C\r\nxx,foo,kariangau,7,X';
  const rows = preview(s, text);
  assert.deepEqual(
    rows.map((x) => x.reason),
    ["", "ID", "ID", "Corridor"],
  );
  assert.equal(rows[0].a.client, "Demo,\nA");
  assert.throws(() => preview(s, ""));
  assert.throws(() => preview(s, "a".repeat(262145)));
  assert.equal(s.shipments.length, 30);
});
test("replay snapshots stay fixed and never seek the live clock", () => {
  const s = seed(),
    sim = new SimulatedTelemetryProvider(s);
  for (let i = 0; i < 5; i++) tick(s);
  const first = structuredClone(sim.replay(0));
  for (let i = 0; i < 20; i++) tick(s);
  assert.deepEqual(sim.replay(0), first);
  assert.equal(s.now, start + 25000);
  for (const v of first.fleet) assert.ok(ROUTES[v.route]);
});
