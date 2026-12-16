import { reactive, ref, toRaw, computed, watch } from "vue";
import { get, update } from "idb-keyval";
import Papa from "papaparse";
import {
  seed,
  SimulatedTelemetryProvider,
  operator,
  requireThat,
  log,
  classes,
  metrics,
  validTime,
  lengths,
  scenarios,
  ROUTES,
  type Store,
} from "./domain";
export const s = reactive(seed());
export const sim = new SimulatedTelemetryProvider(s);
export const vehicle = computed(() => s.fleet[s.selected]);
export const can = computed(() => operator(s));
export const open = computed(() =>
  s.incidents.filter((x) => x.status !== "RESOLVED"),
);
export const warning = ref(""),
  error = ref(""),
  dialog = ref(""),
  query = ref(""),
  page = ref(""),
  mode = ref("2D"),
  tour = ref(-1);
export const roles = [
  "Guest",
  "Tenant Admin",
  "Dispatcher",
  "Driver",
  "Customer",
  "Auditor",
];
export const screens = [
  "Overview",
  "Map",
  "Shipments",
  "Dispatch",
  "Fleet",
  "Trips",
  "Alerts",
  "Rules",
  "Analytics",
  "Replay",
  "Audit",
  "Settings",
];
export const allowed = computed(
  () =>
    (
      ({
        Guest: ["Overview", "Map", "Settings"],
        Driver: ["Trips", "Settings"],
        Customer: ["Shipments", "Settings"],
        Auditor: screens.filter((x) => x !== "Dispatch"),
      }) as Record<string, string[]>
    )[s.role] || screens,
);
export const scope = ref<{ page: string; ids: string[]; label: string }>();
export function drill(p: string, rows: { id: string }[], label: string) {
  go(p);
  scope.value = { page: p, ids: rows.map((x) => x.id), label };
}
export function go(p: string, search = "") {
  scope.value = undefined;
  query.value = search;
  location.hash = p.toLowerCase();
  sync();
}
function sync() {
  const hash = location.hash.slice(1).toLowerCase();
  const target = screens.find((x) => x.toLowerCase() === hash);
  page.value = hash
    ? target && allowed.value.includes(target)
      ? target
      : allowed.value[0]
    : "";
  if (hash && page.value !== target)
    history.replaceState(null, "", "#" + page.value.toLowerCase());
  if (scope.value?.page !== page.value) scope.value = undefined;
  dialog.value = "";
}
export function locate(i: number, view = "2D") {
  s.selected = i;
  mode.value = view;
  go("Map");
}
export function csv(name: string, rows: object[]) {
  download(
    name + ".csv",
    Papa.unparse(rows, { escapeFormulae: /^[\s\u0000-\u001f]*[=+@|\-]/ }),
    "text/csv;charset=utf-8",
  );
}
export function download(
  name: string,
  data: string,
  type = "application/json",
) {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([data], { type }));
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 5000);
}
export function restore(data: Store) {
  const template = seed();
  // Backfill the additional persisted diagnostic on earlier v3 snapshots.
  if (data.version === 3 && data.outboxError === undefined)
    data.outboxError = "";
  requireThat(
    data.version === 3 &&
      roles.includes(data.role) &&
      [1, 2, 4].includes(data.scale) &&
      data.fleet.length === 20 &&
      data.fleet.every(
        (v, i) =>
          v.i === i &&
          v.id === template.fleet[i].id &&
          classes.includes(v.type) &&
          ROUTES[v.route] &&
          Number.isFinite(v.distance),
      ) &&
      data.fleet[data.selected] &&
      Number.isFinite(data.now) &&
      Object.keys(template).every((k) =>
        Array.isArray(template[k as keyof Store])
          ? Array.isArray(data[k as keyof Store])
          : typeof data[k as keyof Store] === typeof template[k as keyof Store],
      ) &&
      data.shipments.every(
        (x) =>
          ROUTES[x.route] &&
          x.weight > 0 &&
          (!x.trip || data.trips.some((t) => t.id === x.trip)),
      ) &&
      data.trips.every(
        (t) =>
          data.fleet.some((v) => v.id === t.vehicle) &&
          t.ids.every((id) => data.shipments.some((a) => a.id === id)),
      ),
    "Invalid backup",
  );
  const ids = new Set(data.shipments.map((a) => a.id));
  requireThat(
    ids.size === data.shipments.length &&
      data.trips.every(
        (x) =>
          x.routes.length &&
          x.routes.every((i) => ROUTES[i]) &&
          Number.isInteger(x.leg) &&
          x.routes[x.leg] !== undefined &&
          Array.isArray(x.steps),
      ) &&
      data.frames.every(
        (f) =>
          f.fleet.length === 20 &&
          f.fleet.every(
            (v, i) =>
              v.i === i && ROUTES[v.route] && Number.isFinite(v.distance),
          ),
      ) &&
      data.layers.every((k) => typeof k === "string") &&
      [0.5, 0.75, 1].includes(data.quality) &&
      data.fleet.every(
        (v) =>
          !v.trip ||
          data.trips.some((x) => x.vehicle === v.id && x.id === v.trip),
      ) &&
      data.shipments.every(
        (x) =>
          typeof x.client === "string" &&
          typeof x.id === "string" &&
          Number.isFinite(x.from) &&
          Number.isFinite(x.until),
      ) &&
      [...data.queue, ...data.proofs].every(
        (p) =>
          p.signature.startsWith("data:image/png;base64,") &&
          data.trips.some((t) => t.id === p.trip),
      ),
    "Invalid backup",
  );
  const unique = (rows: { id: string }[]) =>
    rows.every((x) => typeof x.id === "string" && x.id.trim()) &&
    new Set(rows.map((x) => x.id)).size === rows.length;
  const vehicles = new Set(data.fleet.map((v) => v.id));
  const trips = new Map(data.trips.map((x) => [x.id, x]));
  const phases = [
    "Pickup",
    "Loaded",
    "Driving",
    "Arrived",
    "Unloaded",
    "DELIVERED",
    "Cancel",
  ];
  const validVehicle = (v: Store["fleet"][number], i: number) => {
    const initial = template.fleet[i];
    return (
      v.id === initial.id &&
      v.device === initial.device &&
      v.type === initial.type &&
      v.capacity === initial.capacity &&
      scenarios.includes(v.scenario) &&
      Number.isInteger(v.route) &&
      v.distance >= 0 &&
      v.distance <= lengths[v.route] &&
      [v.speed, v.battery, v.load, v.mileage, v.offset, v.fuel, v.signal].every(
        Number.isFinite,
      ) &&
      v.load >= 0 &&
      v.load <= v.capacity &&
      (v.type === "reefer" ? Number.isFinite(v.temp) : v.temp === null) &&
      validTime(v.last) &&
      v.last <= data.now
    );
  };
  const proofs = [...data.proofs, ...data.queue];
  requireThat(
    validTime(data.now) &&
      ["ID", "EN"].includes(data.lang) &&
      ["Street", "Satellite"].includes(data.base) &&
      [data.trips, data.rules, data.incidents].every(unique) &&
      data.fleet.every(validVehicle) &&
      data.shipments.every(
        (x) =>
          [
            "DRAFT",
            "READY",
            "ASSIGNED",
            "IN_TRANSIT",
            "CANCELLED",
            "DELIVERED",
          ].includes(x.status) &&
          ["Cold", "Liquid", "General"].includes(x.cargo) &&
          Number.isFinite(x.weight) &&
          x.weight <= 24000 &&
          [x.from, x.until, x.created, x.delivered].every(validTime) &&
          x.from < x.until &&
          (!x.trip || trips.get(x.trip)?.ids.includes(x.id)),
      ) &&
      data.trips.every(
        (x) =>
          phases.includes(x.phase) &&
          validTime(x.created) &&
          x.steps.every((y) => validTime(y.at) && phases.includes(y.phase)) &&
          (["Cancel", "DELIVERED"].includes(x.phase) ||
            data.fleet.some(
              (v) => v.trip === x.id && v.route === x.routes[x.leg],
            )),
      ) &&
      data.rules.every(
        (r) =>
          metrics.includes(r.metric) &&
          Number.isFinite(r.limit) &&
          r.limit >= 0,
      ) &&
      data.incidents.every(
        (x) =>
          vehicles.has(x.vehicle) &&
          (!x.trip || trips.has(x.trip)) &&
          validTime(x.at) &&
          validTime(x.last) &&
          ["OPEN", "ACKNOWLEDGED", "RESOLVED"].includes(x.status),
      ) &&
      data.audit.every(
        (x) =>
          validTime(x.at) &&
          [x.actor, x.action, x.entity, x.detail].every(
            (a) => typeof a === "string",
          ),
      ) &&
      data.maintenance.every(
        (x) => vehicles.has(x.id) && validTime(x.at) && validTime(x.end),
      ) &&
      data.fleet.every(
        (v) =>
          v.service === data.maintenance.some((m) => m.id === v.id && !m.end),
      ) &&
      data.summary.every(
        (x) =>
          validTime(x.at) && Number.isFinite(x.km) && Number.isFinite(x.load),
      ) &&
      data.frames.length <= 240 &&
      data.frames.every(
        (x) => validTime(x.at) && x.fleet.every(validVehicle),
      ) &&
      new Set(proofs.map((p) => p.trip + "/" + p.stop)).size ===
        proofs.length &&
      proofs.every(
        (p) =>
          validTime(p.at) &&
          Number.isInteger(p.stop) &&
          trips.get(p.trip)?.routes[p.stop] !== undefined &&
          /^[a-f0-9]{64}$/.test(p.hash),
      ),
    "Invalid backup",
  );
  for (const k of Object.keys(template))
    Reflect.set(s, k, Reflect.get(data, k));
}
const key = "atlas-v3";
const journal = key + "-pending";
let inFlight = 0;
let committed = 0;
// A page can disappear between an action and the completion of its IDB transaction.
// Keep a tab-local recovery copy only when leaving during that interval.
function checkpoint() {
  if (blocked || (!inFlight && !pending)) return;
  try {
    sessionStorage.setItem(
      journal,
      JSON.stringify({ base: committed, latest: revision, data: toRaw(s) }),
    );
  } catch {
    warning.value = "Temporary session";
  }
}
let pending = false,
  blocked = false,
  revision = 0;
export async function save() {
  if (blocked || pending) return;
  pending = true;
  queueMicrotask(async () => {
    pending = false;
    inFlight++;
    let written = 0;
    try {
      await update<Store & { revision?: number }>(key, (previous) => {
        if ((previous?.revision || 0) !== revision) {
          blocked = true;
          warning.value = "Another tab saved changes. Reload.";
          return previous!;
        }
        written = ++revision;
        return { ...toRaw(s), revision: written };
      });
      if (written) committed = written;
    } catch {
      warning.value = "Temporary session";
    } finally {
      inFlight--;
    }
  });
}
export async function boot() {
  try {
    const data = await get<Store & { revision?: number }>(key);
    if (data) {
      committed = revision = data.revision || 0;
      restore(data);
    }
    const interrupted = sessionStorage.getItem(journal);
    if (interrupted) {
      const entry = JSON.parse(interrupted);
      if (revision >= entry.base && revision <= entry.latest) {
        restore(entry.data);
        await update<Store & { revision?: number }>(key, (old) => {
          if ((old?.revision || 0) !== revision) throw Error("Conflict");
          return { ...toRaw(s), revision: ++revision };
        });
        committed = revision;
      }
      sessionStorage.removeItem(journal);
    }
  } catch {
    warning.value = "Temporary session";
    blocked = true;
  }
  sync();
  window.addEventListener("hashchange", () => {
    if (location.hash !== "#" + page.value.toLowerCase()) query.value = "";
    sync();
  });
  watch(
    () => [
      s.role,
      s.lang,
      s.base,
      s.selected,
      s.compact,
      s.quality,
      s.motion,
      s.scale,
      s.offline,
      s.outboxError,
      s.playing,
      ...s.layers,
      s.audit.length,
    ],
    () => {
      if (blocked && s.audit.at(0)?.action === "Reset") {
        blocked = false;
        warning.value = "";
      }
      save();
    },
  );
  sim.subscribe(save);
  let interval = 0;
  function run() {
    clearInterval(interval);
    if (!document.hidden)
      interval = window.setInterval(() => {
        if (!blocked || warning.value === "Temporary session") sim.pulse();
      }, 1000);
  }
  document.addEventListener("visibilitychange", run);
  window.addEventListener("pageshow", run);
  window.addEventListener("pagehide", () => {
    checkpoint();
    clearInterval(interval);
  });
  run();
}
export function action(name: string, id: string, detail = "") {
  requireThat(can.value);
  log(s, name, id, detail);
}
export function fail(e: unknown) {
  error.value = e instanceof Error ? e.message : String(e);
}
const diagnostics: Record<string, string> = {
  CSV: "Invalid CSV format or size",
  "e-POD": "Enter recipient and signature",
};
export function t(en: string, id?: string) {
  return s.lang === "EN"
    ? Object.hasOwn(diagnostics, en)
      ? diagnostics[en]
      : en
    : id || (Object.hasOwn(dict, en) ? dict[en] : en);
}
const dict: Record<string, string> = {
  "Another tab saved changes. Reload.":
    "Tab lain menyimpan perubahan. Muat ulang.",
  Overview: "Ringkasan",
  Map: "Peta",
  Shipments: "Pengiriman",
  Dispatch: "Penugasan",
  Fleet: "Armada",
  Trips: "Perjalanan",
  Alerts: "Insiden",
  Rules: "Aturan",
  Analytics: "Analitik",
  Replay: "Putar ulang",
  Audit: "Audit",
  Settings: "Pengaturan",
  Guest: "Tamu",
  "Tenant Admin": "Admin organisasi",

  CSV: "Format atau ukuran CSV tidak valid",
  "e-POD": "Isi nama penerima dan tanda tangan",
  Dispatcher: "Koordinator",
  Driver: "Pengemudi",
  Customer: "Pelanggan",
  Search: "Cari",
  Status: "Status",
  All: "Semua",
  Save: "Simpan",
  Edit: "Ubah",
  Delete: "Hapus",
  Cancel: "Batalkan",
  Close: "Tutup",
  Next: "Lanjut",
  Back: "Kembali",
  Finish: "Selesai",
  Start: "Mulai",
  Reset: "Atur ulang",
  New: "Baru",
  Export: "Ekspor",
  Import: "Impor",
  Details: "Detail",
  History: "Riwayat",
  Vehicle: "Kendaraan",
  Vehicles: "Kendaraan",
  Routes: "Rute",
  Hubs: "Simpul",
  Buildings: "Bangunan",
  Traffic: "Lalu lintas",
  Geofences: "Batas area",
  Street: "Jalan",
  Satellite: "Satelit",
  Layers: "Lapisan",
  Follow: "Ikuti",
  Chase: "Kejar",
  Front: "Depan",
  Side: "Samping",
  Moving: "Bergerak",
  Stopped: "Berhenti",
  Available: "Tersedia",
  Maintenance: "Perawatan",
  Scenario: "Skenario",
  Congestion: "Macet",
  Stop: "Berhenti",
  "Signal loss": "Sinyal hilang",
  Deviation: "Penyimpangan",
  Temperature: "Suhu",
  Speed: "Kecepatan",
  Dwell: "Waktu diam",
  Delay: "Keterlambatan",
  Warning: "Peringatan",
  Critical: "Kritis",
  Conflict: "Konflik data",
  Capacity: "Kapasitas",
  Origin: "Asal",
  Corridor: "Koridor",
  Window: "Jendela waktu",
  Cargo: "Muatan",
  Assigned: "Ditugaskan",
  Fault: "Gangguan",
  General: "Umum",
  Cold: "Dingin",
  Liquid: "Cair",
  Weight: "Berat",
  Client: "Pelanggan",
  Note: "Catatan",
  Pickup: "Penjemputan",
  Loaded: "Dimuat",
  Driving: "Dalam perjalanan",
  Arrived: "Tiba",
  Unloaded: "Dibongkar",
  DRAFT: "Draf",
  READY: "Siap",
  ASSIGNED: "Ditugaskan",
  IN_TRANSIT: "Dalam perjalanan",
  DELIVERED: "Terkirim",
  CANCELLED: "Dibatalkan",
  OPEN: "Terbuka",
  ACKNOWLEDGED: "Ditangani",
  RESOLVED: "Selesai",
  Hold: "Tahan",
  Release: "Lepas",
  Clear: "Bersihkan",
  Confirm: "Konfirmasi",
  Retry: "Coba lagi",
  Pause: "Jeda",
  Play: "Putar",
  Step: "Langkah",
  "Temporary session": "Sesi sementara · penyimpanan gagal",
  "Invalid backup": "Cadangan tidak valid",
  "Invalid shipment": "Pengiriman tidak valid",
  "No data": "Tidak ada data",
  Recipient: "Penerima",
  Fuel: "Bahan bakar",
  Battery: "Baterai",
  Signal: "Sinyal",
  Telemetry: "Telemetri",
  Date: "Tanggal",
  Severity: "Prioritas",
  Load: "Beban",
  Duration: "Durasi",
  Refresh: "Muat ulang",
  Language: "Bahasa",
  Motion: "Gerak",
  Quality: "Kualitas",
  Compact: "Ringkas",
  Outbox: "Antrean",
  Service: "Servis",
  Selected: "Terpilih",
  Class: "Kelas",
  Distance: "Jarak",
  Time: "Waktu",
  Actions: "Tindakan",
  Actor: "Pelaku",
  Summary: "Ringkasan",
  container: "peti kemas",
  box: "boks",
  reefer: "pendingin",
  tanker: "tangki",
  cargo: "kargo",
};
