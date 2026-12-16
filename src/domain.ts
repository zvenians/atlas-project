import { ROUTES, HUBS, getRouteSample } from "./3d/routes.js";
export { ROUTES, HUBS };
export const classes = ["container", "box", "reefer", "tanker", "cargo"];
export const scenarios = [
  "Normal",
  "Congestion",
  "Stop",
  "Signal loss",
  "Deviation",
  "Temperature",
];
export const metrics = [
  "Temperature",
  "Speed",
  "Dwell",
  "Delay",
  "Signal loss",
  "Deviation",
];
export const units = ["°C", "km/h", "s", "min", "s", "m"];
export const start = Date.UTC(2026, 11, 16);
export const time = (t: number) =>
  new Date(t + 28800000).toISOString().slice(0, 19).replace("T", " ");
export const routeName = (i: number) => ROUTES[i].from + " → " + ROUTES[i].to;
export const lengths = ROUTES.map(
  (r) => getRouteSample(r.waypoints, 0).totalDistanceMeters,
);
export const uid = (prefix: string) =>
  prefix + "-" + crypto.randomUUID().slice(0, 8).toUpperCase();
export const canonical = (id: string) =>
  id.replace(/^(V-|BPN-TRK-)(\d+)$/, (_, p, n) => "TRK-" + n.padStart(3, "0"));
export function vehicle(i: number) {
  const route = i % 10,
    active = i < 10,
    distance = active ? lengths[route] * (i === 8 ? 0.99 : 0.12 + i * 0.07) : 0;
  return {
    id: "TRK-" + String(i + 1).padStart(3, "0"),
    driver: "DRV-" + (101 + i),
    device: "SIM-" + (101 + i),
    i,
    route,
    distance,
    type: classes[i % 5],
    capacity: [24000, 8000, 12000, 18000, 6000][i % 5],
    speed: active ? 36 : 0,
    fuel: 88 - i * 2,
    battery: 99 - i,
    signal: 4,
    temp: i % 5 === 2 ? 3 : (null as number | null),
    load: active ? 2200 + 100 * i : 0,
    trip: active ? "T-" + (101 + i) : "",
    service: false,
    scenario: "Normal",
    last: start,
    dwell: 0,
    mileage: 12500 + i * 311,
    offset: 0,
  };
}
export type Vehicle = ReturnType<typeof vehicle>;
export function fix(v: Vehicle) {
  const p = getRouteSample(ROUTES[v.route].waypoints, v.distance, {
    isDistance: true,
  });
  return {
    lng: p.lng + (p.normal[0] * v.offset) / 111300,
    lat: p.lat + (p.normal[1] * v.offset) / 111300,
    bearing: p.headingDegrees,
  };
}
export const state = (v: Vehicle) =>
  v.service
    ? "Maintenance"
    : v.scenario !== "Normal"
      ? v.scenario
      : v.speed
        ? "Moving"
        : v.trip
          ? "Stopped"
          : "Available";
export function shipment(now: number, route = 0, id = uid("S")) {
  return {
    id,
    route,
    client: "Demo A",
    weight: 1500,
    cargo: "General",
    note: "",
    from: now,
    until: now + 7200000,
    status: "DRAFT",
    trip: "",
    created: now,
    delivered: 0,
    hold: false,
  };
}
export type Shipment = ReturnType<typeof shipment>;
export async function signatureHash(signature: string) {
  requireThat(
    signature.startsWith("data:image/png;base64,iVBORw0KGgo"),
    "Invalid backup",
  );
  const bytes = Uint8Array.from(
    atob(signature.slice(signature.indexOf(",") + 1)),
    (c) => c.charCodeAt(0),
  );
  const digest = await crypto.subtle.digest("SHA-256", bytes);
  return Array.from(new Uint8Array(digest), (x) =>
    x.toString(16).padStart(2, "0"),
  ).join("");
}
export type Proof = {
  stop: number;
  trip: string;
  recipient: string;
  note: string;
  signature: string;
  hash: string;
  at: number;
  lng: number;
  lat: number;
  bearing: number;
};
export type Trip = {
  leg: number;
  routes: number[];
  id: string;
  vehicle: string;
  ids: string[];
  phase: string;
  steps: { at: number; phase: string }[];
  created: number;
};
export type Incident = {
  id: string;
  rule: string;
  metric: string;
  vehicle: string;
  severity: string;
  at: number;
  last: number;
  count: number;
  status: string;
  note: string;
  trip: string;
  hub: string;
};
export type Frame = { at: number; fleet: Vehicle[] };
export function seed() {
  const fleet = Array.from({ length: 20 }, (_, i) => vehicle(i));
  const shipments = Array.from({ length: 30 }, (_, i) => {
    const s = shipment(start, i % 10, "S-" + (1001 + i));
    if (i < 10)
      Object.assign(s, {
        trip: fleet[i].trip,
        status: "IN_TRANSIT",
        weight: fleet[i].load,
        cargo:
          fleet[i].type === "tanker"
            ? "Liquid"
            : fleet[i].type === "reefer"
              ? "Cold"
              : "General",
        created: start - 1200000,
        from: start - 1200000,
      });
    else if (i < 20) {
      s.status = i < 18 ? "READY" : "DRAFT";
      if (i % 5 === 3) s.cargo = "Liquid";
    } else {
      s.created = s.from = start - (i - 19) * 86400000;
      s.until = s.created + 3600000;
      s.delivered = s.until + (i % 4 ? -300000 : 600000);
      s.status = "DELIVERED";
    }
    return s;
  });
  const trips: Trip[] = fleet.slice(0, 10).map((v, i) => ({
    leg: 0,
    routes: [v.route],
    id: v.trip,
    vehicle: v.id,
    ids: [shipments[i].id],
    phase: "Driving",
    steps: [{ phase: "Driving", at: start - 1200000 }],
    created: start - 1200000,
  }));
  return {
    version: 3,
    now: start,
    playing: true,
    scale: 1,
    fleet,
    shipments,
    trips,
    incidents: [] as Incident[],
    rules: metrics.map((metric, i) => ({
      id: "R-" + i,
      metric,
      limit: [8, 65, 90, 5, 2, 10][i],
      severity: i ? "Warning" : "Critical",
      type: "",
      hub: "",
    })),
    audit: [
      {
        at: start,
        actor: "Simulator",
        action: "Start",
        entity: "ATLAS",
        detail: "20",
      },
    ],
    maintenance: [] as { id: string; at: number; end: number; note: string }[],
    proofs: [] as Proof[],
    queue: [] as Proof[],
    frames: [] as Frame[],
    summary: [] as { at: number; km: number; load: number }[],
    role: "Tenant Admin",
    lang: "ID",
    offline: false,
    outboxError: "",
    compact: false,
    motion: true,
    quality: 1,
    base: "Street",
    layers: ["Vehicles", "Routes", "Hubs", "Buildings"],
    selected: 0,
  };
}
export type Store = ReturnType<typeof seed>;
export function log(
  s: Store,
  action: string,
  entity: string,
  detail = "",
  actor = s.role,
) {
  s.audit.unshift({ at: s.now, actor, action, entity, detail });
}
export const operator = (s: Store) =>
  ["Dispatcher", "Tenant Admin"].includes(s.role);
export const own = (s: Store, t: Trip) =>
  operator(s) || (s.role === "Driver" && t.vehicle === "TRK-001");
export function requireThat(ok: unknown, msg = "Conflict") {
  if (!ok) throw Error(msg);
}
export const validTime = (n: number) =>
  Number.isSafeInteger(n) && n >= 0 && n < 253402214400000;
export function validate(s: Store, a: Shipment) {
  requireThat(
    a.client.trim() &&
      Number.isFinite(a.weight) &&
      a.weight > 0 &&
      a.weight <= 24000 &&
      ROUTES[a.route] &&
      Number.isInteger(a.route) &&
      validTime(a.from) &&
      validTime(a.until) &&
      a.from < a.until &&
      a.until > s.now,
    "Invalid shipment",
  );
}
export function itinerary(items: Shipment[]) {
  const remaining = new Set(items.map((a) => a.route));
  const ordered: number[] = [];
  while (remaining.size) {
    const last = ordered.at(-1);
    const r = Array.from(remaining).find((i) =>
      last === undefined
        ? !Array.from(remaining).some((j) => ROUTES[j].to === ROUTES[i].from)
        : ROUTES[last].to === ROUTES[i].from,
    );
    if (r === undefined) return [];
    ordered.push(r);
    remaining.delete(r);
  }
  return ordered;
}
export const hubOf = (v: Vehicle) =>
  v.distance >= lengths[v.route] ? ROUTES[v.route].to : ROUTES[v.route].from;
export function rank(s: Store, items: Shipment[]) {
  if (!items.length) return [];
  const routes = itinerary(items),
    r = routes[0] ?? items[0].route;
  const total = Math.max(
    ...routes.map((i) =>
      items.filter((a) => a.route === i).reduce((sum, a) => sum + a.weight, 0),
    ),
    0,
  );
  const meters = routes.reduce((sum, i) => sum + lengths[i], 0);
  let eta = s.now,
    late = false;
  for (const i of routes) {
    const batch = items.filter((a) => a.route === i);
    eta =
      Math.max(eta, ...batch.map((a) => a.from)) +
      Math.ceil(lengths[i] / 600 + batch.length * 3) * 60000;
    if (batch.some((a) => eta > a.until)) late = true;
  }
  return s.fleet
    .map((v) => {
      const reason = !routes.length
        ? "Corridor"
        : v.service
          ? "Maintenance"
          : v.trip
            ? "Assigned"
            : v.scenario !== "Normal"
              ? "Fault"
              : hubOf(v) !== ROUTES[r].from
                ? "Origin"
                : items.some((a) => a.status !== "READY" || a.hold)
                  ? "Status"
                  : total > v.capacity
                    ? "Capacity"
                    : items.some(
                          (a) =>
                            (a.cargo === "Cold" && v.type !== "reefer") ||
                            (a.cargo === "Liquid" && v.type !== "tanker") ||
                            (a.cargo !== "Liquid" && v.type === "tanker"),
                        )
                      ? "Cargo"
                      : late
                        ? "Window"
                        : "";
      const score = Math.round(
        (50 * total) / v.capacity +
          25 / (1 + meters / 10000) +
          25 / (1 + (eta - s.now) / 3600000),
      );
      return { v, reason, score, eta, total, routes, meters };
    })
    .sort(
      (a, b) => Number(!!a.reason) - Number(!!b.reason) || b.score - a.score,
    );
}
export function commit(s: Store, ids: string[], id: string) {
  const items = s.shipments.filter((x) => ids.includes(x.id)),
    candidate = rank(s, items).find((x) => x.v.id === id);
  requireThat(
    operator(s) &&
      items.length === ids.length &&
      candidate &&
      !candidate.reason,
  );
  const v = candidate!.v,
    t: Trip = {
      leg: 0,
      routes: candidate!.routes,
      id: uid("T"),
      ids: [...ids],
      vehicle: id,
      created: s.now,
      phase: "Pickup",
      steps: [{ at: s.now, phase: "Pickup" }],
    };
  s.trips.unshift(t);
  v.trip = t.id;
  v.route = t.routes[0];
  v.distance = 0;
  for (const a of items) {
    a.status = "ASSIGNED";
    a.trip = t.id;
  }
  log(s, "Dispatch", t.id, id + " · " + ids.join(", "));
}
export function advance(s: Store, t: Trip, phase: string) {
  const v = s.fleet.find((v) => v.id === t.vehicle)!;
  const items = s.shipments.filter(
    (a) => a.trip === t.id && a.route === v.route,
  );
  requireThat(own(s, t) && v.trip === t.id && !v.service);
  if (phase === "Cancel") {
    requireThat(operator(s) && ["Pickup", "Loaded"].includes(t.phase));
    for (const a of s.shipments.filter(
      (a) => a.trip === t.id && !a.delivered,
    )) {
      a.status = "READY";
      a.trip = "";
    }
    v.trip = "";
    v.load = 0;
  } else if (phase === "Loaded") {
    requireThat(
      t.phase === "Pickup" &&
        items.every((a) => a.from <= s.now && a.until > s.now),
      "Window",
    );
    v.load = items.reduce((a, b) => a + b.weight, 0);
  } else if (phase === "Driving") {
    requireThat(t.phase === "Loaded");
    items.forEach((a) => (a.status = "IN_TRANSIT"));
  } else if (phase === "Unloaded") {
    requireThat(t.phase === "Arrived");
    v.load = 0;
  } else throw Error("Conflict");
  t.phase = phase;
  t.steps.push({ phase, at: s.now });
  log(s, phase, t.id, v.id);
}
export function deliver(s: Store, p: Proof) {
  const t = s.trips.find((t) => t.id === p.trip)!;
  requireThat(
    t && own(s, t) && p.recipient.trim() && p.signature && p.hash.length === 64,
  );
  if (s.proofs.some((x) => x.trip === p.trip && x.stop === p.stop)) return;
  requireThat(t.phase === "Unloaded" && p.stop === t.leg);
  if (s.offline) {
    if (!s.queue.some((x) => x.trip === p.trip)) {
      s.queue.push(p);
      log(s, "Outbox", p.trip);
    }
    return;
  }
  s.queue = s.queue.filter((x) => x.trip !== p.trip);
  s.proofs.push(p);
  t.phase = "DELIVERED";
  t.steps.push({ phase: t.phase, at: p.at });
  const v = s.fleet.find((v) => v.id === t.vehicle)!;
  s.shipments
    .filter((x) => x.trip === t.id && x.route === v.route)
    .forEach((a) => {
      a.status = t.phase;
      a.delivered = p.at;
    });
  log(s, t.phase, t.id, ROUTES[v.route].to + " · " + p.hash);
  if (t.leg + 1 < t.routes.length) {
    t.leg++;
    v.route = t.routes[t.leg];
    v.distance = 0;
    t.phase = "Pickup";
    t.steps.push({ phase: t.phase, at: s.now });
  } else v.trip = "";
}
export const eta = (s: Store, v: Vehicle) =>
  s.now + (Math.max(0, lengths[v.route] - v.distance) * 3600) / (v.speed || 36);
export function evaluate(s: Store, v: Vehicle) {
  const hub = hubOf(v);
  for (const r of s.rules) {
    if ((r.type && v.type !== r.type) || (r.hub && r.hub !== hub)) continue;
    const n = metrics.indexOf(r.metric);
    const value = [
      v.temp,
      v.speed,
      v.dwell,
      0,
      (s.now - v.last) / 1000,
      v.offset,
    ][n];
    const actual =
      n === 3
        ? Math.max(
            0,
            ...s.shipments
              .filter(
                (a) =>
                  a.trip &&
                  !a.delivered &&
                  a.trip === v.trip &&
                  a.route === v.route,
              )
              .map((a) => (eta(s, v) - a.until) / 60000),
          )
        : value;
    if (actual == null || actual <= r.limit) continue;
    const prev = s.incidents.find((a) => a.vehicle === v.id && a.rule === r.id);
    if (prev && (prev.status !== "RESOLVED" || s.now - prev.last < 60000)) {
      if (prev.last < s.now && prev.status !== "RESOLVED") {
        prev.last = s.now;
        prev.count++;
      }
      continue;
    }
    const id = "A-" + String(s.incidents.length + 1).padStart(5, "0");
    s.incidents.unshift({
      id,
      rule: r.id,
      vehicle: v.id,
      metric: r.metric,
      severity: r.severity,
      at: s.now,
      last: s.now,
      count: 1,
      status: "OPEN",
      note: "",
      trip: v.trip,
      hub,
    });
    log(s, "OPEN", id, v.id + " · " + r.metric, "Simulator");
  }
}
export function tick(s: Store) {
  s.now += 1000;
  for (const v of s.fleet) {
    const t = v.trip ? s.trips.find((x) => x.id === v.trip) : undefined;
    const lost = v.scenario === "Signal loss",
      driving = t?.phase === "Driving";
    const target =
      !driving || v.service || v.scenario === "Stop" || lost
        ? 0
        : v.scenario === "Congestion"
          ? 9
          : 39 + 6 * Math.sin(s.now / 23000 + v.i);
    v.speed = Math.max(
      0,
      v.speed + Math.max(-7, Math.min(4, target - v.speed)),
    );
    if (lost) v.speed = 0;
    v.signal = lost ? 0 : 3 + Math.round(Math.sin(s.now / 20000 + v.i));
    if (!lost) {
      v.last = s.now;
      const d = Math.min(lengths[v.route] - v.distance, v.speed / 3.6);
      v.distance += d;
      v.mileage += d / 1000;
      v.fuel = Math.max(0, v.fuel - d * 0.0001);
      v.offset = Math.max(
        0,
        Math.min(20, v.offset + (v.scenario === "Deviation" ? 2 : -2)),
      );
      if (driving && v.distance >= lengths[v.route]) {
        v.speed = 0;
        t.phase = "Arrived";
        t.steps.push({ at: s.now, phase: t.phase });
        log(s, "Arrived", t.id, v.id, "Simulator");
      }
    }
    v.dwell = driving && !v.speed ? v.dwell + 1 : 0;
    v.battery = Math.min(
      100,
      Math.max(0, v.battery + (v.speed ? 0.002 : -0.0005)),
    );
    if (v.temp !== null)
      v.temp =
        v.scenario === "Temperature"
          ? Math.min(16, v.temp + 0.8)
          : Math.max(3 + Math.sin(s.now / 30000) * 0.4, v.temp - 0.5);
    evaluate(s, v);
  }
  if (s.now % 5000 === 0) {
    s.frames.push({ at: s.now, fleet: s.fleet.map((v) => ({ ...v })) });
    if (s.frames.length > 240) s.frames.shift();
  }
}
export class SimulatedTelemetryProvider {
  listeners = new Set<() => void>();
  s: Store;
  constructor(s: Store) {
    this.s = s;
  }
  subscribe(fn: () => void) {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  }
  notify() {
    this.listeners.forEach((fn) => fn());
  }
  getSnapshot() {
    return {
      at: this.s.now,
      fleet: this.s.fleet.map((v) => ({
        ...v,
        ...fix(v),
        source: "SIM",
        ignition: !!v.speed,
        sensor: state(v),
        estimatedVolumeM3: v.load / (v.type === "tanker" ? 870 : 350),
      })),
    };
  }
  connectMock(v: Vehicle) {
    this.setScenario(v, "Normal");
  }
  disconnectMock(v: Vehicle) {
    this.setScenario(v, "Signal loss");
  }
  setScenario(v: Vehicle, name: string) {
    requireThat(
      operator(this.s) &&
        scenarios.includes(name) &&
        (name !== "Temperature" || v.temp !== null),
    );
    log(this.s, "Scenario", v.id, v.scenario + " → " + name);
    v.scenario = name;
    v.signal = name === "Signal loss" ? 0 : 4;
    this.notify();
  }
  pause() {
    this.s.playing = false;
    this.notify();
  }
  resume() {
    this.s.playing = true;
    this.notify();
  }
  nextTick() {
    tick(this.s);
    this.notify();
  }
  pulse() {
    if (this.s.playing) {
      for (let i = 0; i < this.s.scale; i++) tick(this.s);
      this.notify();
    }
  }
  replay(i: number) {
    return this.s.frames[i];
  }
  reset() {
    requireThat(this.s.role === "Tenant Admin");
    Object.assign(this.s, seed());
    this.notify();
  }
}
