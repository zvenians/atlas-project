<script setup lang="ts">
import { ref, computed, defineAsyncComponent, watch, onUnmounted } from "vue";
import { s, t, query, page, mode, vehicle, open } from "./store";
import { classes, state, HUBS, ROUTES, scenarios } from "./domain";
import Inspector from "./Inspector.vue";
const Geo = defineAsyncComponent(() => import("./Geo.vue"));
const geo = ref<{ fit: (which?: string) => void }>(),
  type = ref(""),
  status = ref(""),
  hub = ref(""),
  signal = ref(""),
  minimum = ref<number | string>(""),
  sort = ref("id"),
  layers = ref(false),
  panel = ref(page.value === "Fleet"),
  wide = ref(false);
const mobile = matchMedia("(max-width:680px)");
const filters = ref(page.value === "Fleet" || !mobile.matches),
  expanded = ref(false);
function resizeFilters() {
  filters.value = page.value === "Fleet" || !mobile.matches;
}
mobile.addEventListener("change", resizeFilters);
onUnmounted(() => mobile.removeEventListener("change", resizeFilters));
let y = 0,
  dragged = false;
function startDrag(e: PointerEvent) {
  y = e.clientY;
  dragged = false;
  (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
}
function endDrag(e: PointerEvent) {
  dragged = Math.abs(y - e.clientY) > 15;
  if (dragged) expanded.value = y > e.clientY;
}
function toggleSheet(e: MouseEvent) {
  if (!dragged || e.detail === 0) expanded.value = !expanded.value;
  dragged = false;
}
const rows = computed(() =>
  s.fleet
    .filter(
      (v) =>
        (!signal.value ||
          (signal.value === "offline"
            ? !v.signal
            : signal.value === "weak"
              ? v.signal > 0 && v.signal <= 2
              : v.signal > 2)) &&
        v.capacity >= Number(minimum.value) &&
        (!type.value || v.type === type.value) &&
        (!status.value || status.value === state(v)) &&
        (!hub.value || ROUTES[v.route].from === hub.value) &&
        [v.id, v.driver, v.device, v.type, t(v.type), ROUTES[v.route].name]
          .join(" ")
          .toLowerCase()
          .includes(query.value.toLowerCase()),
    )
    .sort((a, b) => {
      switch (sort.value) {
        case "capacity":
          return b.capacity - a.capacity;
        case "signal":
          return a.signal - b.signal;
        case "class":
          return t(a.type).localeCompare(t(b.type));
        case "hub":
          return ROUTES[a.route].from.localeCompare(ROUTES[b.route].from);
        case "status":
          return t(state(a)).localeCompare(t(state(b)));
        default:
          return a.i - b.i;
      }
    }),
);
watch(rows, (list) => {
  if (list.length && !list.includes(vehicle.value)) s.selected = list[0].i;
});
watch(
  () => s.selected,
  () => (panel.value = true),
);
function select(i: number) {
  s.selected = i;
  panel.value = true;
  geo.value?.fit("locate");
}
</script>
<template>
  <div class="fleet" :class="{ wide }" @keydown.esc="wide = false">
    <button class="mobile" @click="filters = !filters" :aria-expanded="filters">
      {{ t("Filters & layers", "Filter & lapisan") }} · {{ rows.length }}
    </button>
    <div class="row filters" :class="{ fold: !filters }">
      <input
        v-model="query"
        :placeholder="t('Search')"
        :aria-label="t('Search')"
      />
      <select v-model="type" :aria-label="t('Class')">
        <option value="">{{ t("Class") }}</option>
        <option v-for="x in classes" :value="x">{{ t(x) }}</option>
      </select>
      <select v-model="status" aria-label="Status">
        <option value="">{{ t("Status") }}</option>
        <option
          v-for="x in [
            'Available',
            'Moving',
            'Maintenance',
            'Stopped',
            ...scenarios.slice(1),
          ]"
          :value="x"
        >
          {{ t(x) }}
        </option>
      </select>
      <select v-model="hub" :aria-label="t('Origin')">
        <option value="">{{ t("Origin") }}</option>
        <option v-for="(h, k) in HUBS" :value="k">{{ h.name }}</option>
      </select>
      <template v-if="page === 'Fleet'">
        <select v-model="signal" :aria-label="t('Signal')">
          <option value="">{{ t("Signal") }}</option>
          <option value="offline">{{ t("Signal loss") }}</option>
          <option value="weak">{{ t("Weak", "Lemah") }} · 1–2</option>
          <option value="good">{{ t("Good", "Baik") }} · 3–4</option>
        </select>
        <input
          type="number"
          min="0"
          max="24000"
          v-model="minimum"
          :placeholder="t('Min capacity (kg)', 'Kapasitas min (kg)')"
          :aria-label="t('Min capacity (kg)', 'Kapasitas min (kg)')"
        />
        <label
          >{{ t("Sort by", "Urutkan")
          }}<select v-model="sort">
            <option value="id">ID</option>
            <option value="capacity">{{ t("Capacity") }} ↓</option>
            <option value="signal">{{ t("Signal") }} ↑</option>
            <option value="class">{{ t("Class") }}</option>
            <option value="hub">{{ t("Origin") }}</option>
            <option value="status">{{ t("Status") }}</option>
          </select></label
        >
      </template>
      <template v-if="page === 'Map'"
        ><button @click="layers = !layers" :aria-expanded="layers">
          {{ t("Layers") }}</button
        ><button @click="wide = !wide">
          {{ wide ? t("Close") : t("Expand", "Perbesar") }}
        </button></template
      >
    </div>
    <div class="row panel" v-if="layers">
      <select :aria-label="t('Basemap', 'Peta dasar')" v-model="s.base">
        <option v-for="x in ['Street', 'Satellite']" :value="x">
          {{ t(x) }}
        </option></select
      ><label
        class="row"
        v-for="x in [
          'Vehicles',
          'Routes',
          'Hubs',
          'Geofences',
          'Traffic',
          'Buildings',
        ]"
        ><input type="checkbox" v-model="s.layers" :value="x" />{{ t(x) }}
        {{ x === "Buildings" ? "3D" : "" }}</label
      >
    </div>
    <p v-if="!rows.length">{{ t("No data") }}</p>
    <div v-else class="split" :class="{ solo: !panel }">
      <section v-if="page === 'Map'" class="mapbox">
        <div class="row tabs">
          <select
            :value="s.selected"
            @change="select(Number(($event.target as HTMLSelectElement).value))"
            :aria-label="t('Vehicle')"
          >
            <option v-for="v in rows" :value="v.i">
              {{ v.id }} · {{ t(state(v)) }}
            </option></select
          ><button
            v-for="x in [
              '2D',
              'Operator',
              'Overview',
              'Follow',
              'Chase',
              'Front',
              'Side',
            ]"
            :aria-pressed="mode === x"
            @click="mode = x"
          >
            {{ t(x) }}
          </button>
        </div>
        <Geo ref="geo" :fleet="rows" @inspect="panel = true" />
        <div class="row tabs">
          <button @click="panel = !panel">
            {{
              panel ? t("Close") : vehicle.id + " · " + t("Details")
            }}</button><template v-if="mode === '2D'"
            ><button
              v-for="(x, k) in {
                fleet: 'Fleet',
                route: 'Corridor',
                locate: 'Vehicle',
              }"
              @click="geo?.fit(k)"
            >
              ⌖ {{ t(x) }}
            </button></template
          ><small
            >● {{ t("Selected") }}　<span class="alert"
              >● {{ t("Alerts") }}</span
            ></small
          >
        </div>
      </section>
      <section v-else class="panel list">
        <button
          v-for="v in rows"
          :key="v.id"
          :aria-pressed="s.selected === v.i"
          @click="select(v.i)"
        >
          <b>{{ v.id }}</b><span
            >{{ t(v.type) }} · {{ v.capacity }} kg<br /><small
              >{{ t("Signal") }} {{ v.signal }}/4</small
            ></span
          ><span>{{ v.speed.toFixed(0) }} km/h</span
          ><strong>{{ t(state(v)) }}</strong
          ><span v-if="open.some((a) => a.vehicle === v.id)" class="alert"
            >!</span
          >
        </button>
      </section>
      <div v-if="panel" :class="{ sheet: page === 'Map', expanded }">
        <button
          v-if="page === 'Map'"
          class="mobile handle"
          :aria-expanded="expanded"
          @click="toggleSheet"
          @pointerdown="startDrag"
          @pointerup="endDrag"
        >
          {{ vehicle.id }} · {{ t("Details") }} {{ expanded ? "↓" : "↑" }}
        </button>
        <Inspector :map="page === 'Map'" />
      </div>
    </div>
  </div>
</template>
