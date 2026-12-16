<script setup lang="ts">
import { computed, ref, watch, watchEffect, nextTick } from "vue";
import {
  LayoutDashboard,
  MapPinned,
  Package,
  Route,
  Truck,
  ClipboardList,
  Bell,
  SlidersHorizontal,
  ChartColumn,
  History,
  ScrollText,
  Settings,
  Menu,
  Play,
  Pause,
  StepForward,
  Search,
} from "lucide-vue-next";
import {
  s,
  t,
  page,
  go,
  can,
  query,
  scope,
  roles,
  screens,
  allowed,
  dialog,
  warning,
  error,
  tour,
  sim,
  open,
  download,
  restore,
  locate,
  save,
} from "./store";
import { time, log, requireThat, signatureHash, type Store } from "./domain";
import Orders from "./Orders.vue";
import Fleet from "./Fleet.vue";
import Reports from "./Reports.vue";
import Trips from "./Trips.vue";
import Alerts from "./Alerts.vue";
import Modal from "./Modal.vue";
import Hero from "./Hero.vue";
// Transient summaries follow recorded operator actions only. Background ticks and
// automatic alerts must not obscure map controls or flood assistive technology.
const notices = ref<{ action: string; entity: string }[]>([]);
let dismiss = 0;
watch(
  () => s.audit[0],
  (event) => {
    if (
      !event ||
      event.actor === "Simulator" ||
      ["Pause", "Play", "Step", "Scenario", "Persona", "Reset"].includes(
        event.action,
      )
    )
      return;
    notices.value = [
      ...notices.value.slice(-1),
      { action: event.action, entity: event.entity },
    ];
    window.clearTimeout(dismiss);
    dismiss = window.setTimeout(() => {
      notices.value = [];
    }, 2400);
  },
);
const icons = [
  LayoutDashboard,
  MapPinned,
  Package,
  Route,
  Truck,
  ClipboardList,
  Bell,
  SlidersHorizontal,
  ChartColumn,
  History,
  ScrollText,
  Settings,
];
const menu = ref(false),
  search = ref(""),
  backup = ref(""),
  small = ref(matchMedia("(max-width:900px)").matches);
const about = computed(() => ({
  Product: t(
    "Track 20 simulated trucks on ten Balikpapan corridors. Plan loads, monitor incidents and collect delivery signatures.",
    "Pantau 20 truk simulasi pada sepuluh koridor Balikpapan. Atur muatan, tangani insiden, dan kumpulkan tanda tangan penerima.",
  ),
  "Case study": t(
    "Try a cold chain incident. Select TRK-003 in Fleet, set Temperature and watch the alert as the reefer passes 8 °C. Restore Normal and record the response in Alerts.",
    "Coba gangguan rantai dingin. Pilih TRK-003 di Armada, atur skenario Suhu dan lihat insiden saat suhu melewati 8 °C. Kembalikan ke Normal lalu catat tindakan di Insiden.",
  ),
  About: t(
    "ATLAS 3.0.0 by ksyncode. Data and personas are simulated in this browser. Roads follow OpenStreetMap. The 3D environment is procedural.",
    "ATLAS 3.0.0 oleh ksyncode. Data dan peran disimulasikan di peramban ini. Jalan mengikuti OpenStreetMap. Lingkungan 3D dibuat secara prosedural.",
  ),
}));
const title = (x: string) =>
  t(
    x,
    (
      {
        Product: "Produk",
        "Case study": "Studi kasus",
        About: "Tentang",
      } as Record<string, string>
    )[x],
  );
const matches = computed(() =>
  [
    ...s.fleet.map((v) => ({ id: v.id, p: "Map", i: v.i })),
    ...s.shipments
      .filter((a) => s.role !== "Customer" || a.client === "Demo A")
      .map((a) => ({ id: a.id, p: "Shipments", i: 0 })),
    ...s.trips
      .filter((x) => s.role !== "Driver" || x.vehicle === "TRK-001")
      .map((x) => ({ id: x.id, p: "Trips", i: 0 })),
  ]
    .filter(
      (x) =>
        allowed.value.includes(x.p) &&
        x.id.toLowerCase().includes(search.value.toLowerCase()),
    )
    .slice(0, 15),
);
watchEffect(() => {
  document.documentElement.lang = s.lang.toLowerCase();
  document.title =
    (page.value ? t(page.value) + " · " : "") + "ATLAS | ksyncode";
});
watch(page, () => {
  menu.value = false;
  error.value = "";
  window.scrollTo(0, 0);
});
function persona(role: string) {
  log(s, "Persona", role, s.role + " → " + role);
  s.role = role;
  tour.value = -1;
  go(allowed.value[0]);
}
function toggle() {
  s.playing ? sim.pause() : sim.resume();
  log(s, s.playing ? "Play" : "Pause", "SIM");
}
function toggleMenu() {
  small.value = matchMedia("(max-width:900px)").matches;
  menu.value = !menu.value;
}
function language() {
  s.lang = s.lang === "ID" ? "EN" : "ID";
}
const steps = computed(() =>
  [
    [
      "Overview",
      t(
        "Review active orders and pending work.",
        "Periksa pengiriman aktif dan pekerjaan tertunda.",
      ),
    ],
    [
      "Shipments",
      t(
        "Create a draft, select it and mark it ready.",
        "Buat draf, pilih, lalu tandai siap.",
      ),
    ],
    [
      "Dispatch",
      t(
        "Select ready orders and rank eligible trucks.",
        "Pilih kiriman siap dan urutkan truk yang sesuai.",
      ),
    ],
    [
      "Map",
      t(
        "Select a truck and choose Follow for a road view.",
        "Pilih truk dan gunakan Ikuti untuk melihat jalan.",
      ),
    ],
    [
      "Trips",
      t(
        "Complete unloading to sign a proof of delivery.",
        "Selesaikan bongkar muatan untuk menandatangani bukti pengiriman.",
      ),
    ],
    [
      "Settings",
      t("Try another local persona here.", "Coba peran lokal lainnya di sini."),
    ],
  ].filter((x) => allowed.value.includes(x[0])),
);
async function guide(i: number) {
  document.querySelector(".highlight")?.classList.remove("highlight");
  if (i < 0 || i >= steps.value.length) {
    tour.value = -1;
    return;
  }
  tour.value = i;
  go(steps.value[i][0]);
  await nextTick();
  document
    .querySelector(
      "main .primary,main .tabs,main .filters,main label,main .kpis",
    )
    ?.classList.add("highlight");
}
async function upload(e: Event) {
  const f = (e.target as HTMLInputElement).files?.[0];
  if (!f) return;
  requireThat(f.size < 16000000, "16 MB");
  (e.target as HTMLInputElement).value = "";
  requireThat(/\.json$/i.test(f.name), "Invalid backup");
  const text = await f.text();
  try {
    const data: Store = JSON.parse(text);
    for (const proof of [...data.queue, ...data.proofs])
      requireThat((await signatureHash(proof.signature)) === proof.hash);
  } catch {
    throw Error("Invalid backup");
  }
  backup.value = text;
  dialog.value = "Import";
}
function reset() {
  requireThat(s.role === "Tenant Admin");
  if (dialog.value === "Import") {
    try {
      restore(JSON.parse(backup.value));
    } catch {
      throw Error("Invalid backup");
    }
    log(s, "Import", "ATLAS");
  } else {
    sim.reset();
    log(s, "Reset", "ATLAS");
  }
  save();
  go(allowed.value[0]);
}
</script>
<template>
  <div :class="{ compact: s.compact, still: !s.motion }">
    <div class="notices" role="status" aria-live="polite" aria-atomic="true">
      <span v-for="item in notices"
        >{{ item.entity }} · {{ t(item.action) }}</span
      >
    </div>
    <p v-if="warning" role="alert">{{ t(warning) }}</p>
    <div v-if="!page" class="landing">
      <img
        src="/yard.jpg"
        alt=""
        width="1600"
        height="960"
        fetchpriority="high"
      /><Hero />
      <header class="row">
        <b class="logo">ATLAS</b>
        <nav class="row">
          <button v-for="(_, x) in about" @click="dialog = x">
            {{ title(x) }}
          </button>
        </nav>
        <button @click="language">{{ s.lang === "ID" ? "EN" : "ID" }}</button>
      </header>
      <main>
        <small>KSYNCODE　 /　 BALIKPAPAN</small>
        <h1>
          {{ t("Fleet operations", "Operasi armada") }}<br /><em>{{
            t("in motion.", "dalam gerak.")
          }}</em>
        </h1>
        <p>
          {{
            t(
              "Plan dispatches, track vehicles and confirm deliveries across Balikpapan.",
              "Atur penugasan, pantau kendaraan, dan konfirmasi pengiriman di Balikpapan.",
            )
          }}
        </p>
        <div class="row">
          <button class="primary" @click="go(allowed[0])">
            {{ t("Launch demo", "Buka demo") }}　→</button
          ><button @click="guide(0)">
            {{ t("Guided tour", "Tur panduan") }}
          </button>
        </div>
      </main>
      <footer class="row">
        <small>ATLAS 3.0.0　 /　 {{ t("3D simulation", "Simulasi 3D") }}</small
        ><button @click="s.motion = !s.motion">
          {{ t("Motion") }} · {{ s.motion ? "ON" : "OFF" }}
        </button>
      </footer>
    </div>
    <div
      v-else
      class="shell"
      :class="{ collapsed: menu && !small, show: menu && small }"
    >
      <aside>
        <a href="#" class="logo" @click="tour = -1">ATLAS</a>
        <nav>
          <a
            v-for="p in allowed"
            :href="'#' + p.toLowerCase()"
            :aria-current="page === p ? 'page' : undefined"
            :title="t(p)"
            @click.prevent="
              tour = -1;
              menu = false;
              go(p);
            "
            ><component :is="icons[screens.indexOf(p)]" :size="18" /><span>{{
              t(p)
            }}</span></a
          >
        </nav>
        <small>ksyncode　3.0.0</small>
      </aside>
      <button
        v-if="menu && small"
        class="backdrop"
        :aria-label="t('Close')"
        @click="menu = false"
      ></button>
      <div class="work">
        <header class="row">
          <button aria-label="Menu" @click="toggleMenu()"><Menu /></button
          ><small>ATLAS / {{ t(page) }}</small
          ><span class="spacer"></span>
          <button
            :aria-label="t('Search')"
            @click="
              search = '';
              dialog = 'Search';
            "
          >
            <Search />
          </button>
          <button
            v-if="allowed.includes('Alerts')"
            :aria-label="t('Alerts') + ' ' + open.length"
            @click="dialog = 'Alerts'"
          >
            <Bell /><span aria-hidden="true">{{ open.length }}</span>
          </button>
          <button @click="language">
            {{ s.lang === "ID" ? "EN" : "ID" }}</button><button
            @click="go('Settings')"
          >
            {{ t(s.role) }}
          </button>
        </header>
        <main>
          <div class="row heading">
            <h1>{{ t(page) }}</h1>
            <div class="row clock">
              <small
                >{{ t("Simulated data", "Data simulasi") }} ·
                {{ time(s.now).slice(11) }} WITA</small
              ><template v-if="can"
                ><button
                  :aria-label="t(s.playing ? 'Pause' : 'Play')"
                  @click="toggle"
                >
                  <Pause v-if="s.playing" /><Play v-else /></button
                ><button
                  :aria-label="t('Step')"
                  :disabled="s.playing"
                  @click="
                    sim.nextTick();
                    log(s, 'Step', 'SIM');
                  "
                >
                  <StepForward /></button
                ><select v-model="s.scale" :aria-label="t('Speed')">
                  <option v-for="n in [1, 2, 4]" :value="n">{{ n }}×</option>
                </select></template
              >
            </div>
          </div>
          <button v-if="scope" @click="scope = undefined">
            {{ scope.label }} · {{ scope.ids.length }} ×
          </button>
          <Orders v-if="['Shipments', 'Dispatch'].includes(page)" :key="page" />
          <Fleet v-else-if="['Fleet', 'Map'].includes(page)" :key="page" />
          <Trips v-else-if="page === 'Trips'" />
          <Alerts v-else-if="['Alerts', 'Rules'].includes(page)" :key="page" />
          <section v-else-if="page === 'Settings'" class="panel settings">
            <h2>{{ t("Local demo", "Demo lokal") }}</h2>
            <p>{{ about.About }}</p>
            <label
              >Persona<select
                :value="s.role"
                @change="persona(($event.target as HTMLSelectElement).value)"
              >
                <option v-for="x in roles" :value="x">{{ t(x) }}</option>
              </select></label
            ><label
              >{{ t("Language")
              }}<select v-model="s.lang">
                <option>ID</option>
                <option>EN</option>
              </select></label
            ><label
              >{{ t("Quality") }} 3D<select v-model="s.quality">
                <option v-for="x in [0.5, 0.75, 1]" :value="x">
                  {{ x * 100 }}%
                </option>
              </select></label
            ><label class="row"
              ><input type="checkbox" v-model="s.compact" />{{
                t("Compact")
              }}</label
            ><label class="row"
              ><input type="checkbox" v-model="s.motion" />{{
                t("Motion")
              }}</label
            >
            <button @click="guide(0)">
              {{ t("Guided tour", "Tur panduan") }}
            </button>
            <template v-if="s.role === 'Tenant Admin'"
              ><div class="row">
                <button @click="download('atlas.json', JSON.stringify(s))">
                  {{ t("Export") }} JSON</button
                ><button @click="dialog = 'Reset'">{{ t("Reset") }}</button>
              </div>
              <label
                >{{ t("Import") }} JSON<input
                  type="file"
                  accept=".json"
                  @change="upload" /></label
            ></template>
            <p>
              <a href="https://www.openstreetmap.org/copyright"
                >© OpenStreetMap · ODbL</a
              >
              ·
              <a
                href="https://github.com/KhronosGroup/glTF-Sample-Assets/tree/main/Models/CesiumMilkTruck"
                >Cesium Milk Truck · CC BY 4.0</a
              >
            </p>
          </section>
          <Reports v-else :key="page" />
        </main>
      </div>
    </div>
    <section v-if="tour >= 0" class="tour panel">
      <small>{{ tour + 1 }} / {{ steps.length }}</small>
      <h2>{{ t(steps[tour][0]) }}</h2>
      <p>{{ steps[tour][1] }}</p>
      <div class="row">
        <button v-if="tour" @click="guide(tour - 1)">
          {{ t("Back") }}</button><button
          class="primary"
          @click="guide(tour + 1)"
        >
          {{ t(tour === steps.length - 1 ? "Finish" : "Next") }}</button
        ><button @click="guide(-1)">{{ t("Close") }}</button>
      </div>
    </section>
    <Modal v-if="dialog" @close="dialog = ''"
      ><h2>{{ title(dialog) }}</h2>
      <template v-if="dialog === 'Search'"
        ><input v-model="search" autofocus :aria-label="t('Search')" />
        <p v-if="!matches.length">{{ t("No data") }}</p>
        <button
          v-for="x in matches"
          @click="x.p === 'Map' ? locate(x.i) : go(x.p, x.id)"
        >
          {{ x.id }}
        </button></template
      >
      <template v-else-if="dialog === 'Alerts'"
        ><p v-if="!open.length">{{ t("No data") }}</p>
        <button v-for="a in open" @click="go('Alerts', a.id)">
          {{ a.vehicle }} · {{ t(a.metric) }}
        </button></template
      >
      <template v-else-if="['Reset', 'Import'].includes(dialog)"
        ><p>{{ t("Replace all local data?", "Ganti semua data lokal?") }}</p>
        <button @click="reset">{{ t("Confirm") }}</button></template
      >
      <p v-else>{{ about[dialog as keyof typeof about] }}</p></Modal
    >
    <button v-if="error" role="alert" @click="error = ''">
      {{ t(error) }} ×
    </button>
  </div>
</template>
