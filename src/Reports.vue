<script setup lang="ts">
import { defineAsyncComponent, ref, computed, onUnmounted, watch } from "vue";
import {
  t,
  s,
  open,
  page,
  query,
  allowed,
  go,
  can,
  csv,
  locate,
  action,
  drill,
} from "./store";
import { ROUTES, time, state, eta, type Frame } from "./domain";
import Modal from "./Modal.vue";
const Geo = defineAsyncComponent(() => import("./Geo.vue"));
const days = ref(7),
  hub = ref(""),
  actor = ref(""),
  date = ref(""),
  modal = ref(false),
  index = ref(0),
  speed = ref(1),
  playing = ref(false),
  refresh = ref(0);
const day = 86400000;
const orders = computed(() =>
  s.shipments.filter((a) => !hub.value || ROUTES[a.route].from === hub.value),
);
const current = computed(() =>
  orders.value.filter((a) => a.created >= s.now - days.value * day),
);
const delivered = computed(() => current.value.filter((a) => a.delivered));
const active = computed(() =>
  current.value.filter((a) => !["CANCELLED", "DELIVERED"].includes(a.status)),
);
const rate = computed(() =>
  delivered.value.length
    ? Math.round(
        (100 * delivered.value.filter((a) => a.delivered <= a.until).length) /
          delivered.value.length,
      ) + "%"
    : "—",
);
const alerts = computed(() =>
  s.incidents.filter(
    (a) =>
      (!hub.value || a.hub === hub.value) && a.at >= s.now - days.value * day,
  ),
);
const heat = computed(() =>
  Object.fromEntries(
    alerts.value.map((a) => [
      a.hub,
      alerts.value.filter((b) => b.hub === a.hub).length,
    ]),
  ),
);
const service = computed(() =>
  s.maintenance.filter(
    (m) =>
      fleet.value.some((v) => v.id === m.id) &&
      (m.end || s.now) >= s.now - days.value * day,
  ),
);
const downtime = computed(() =>
  service.value.reduce(
    (total, m) =>
      total + (m.end || s.now) - Math.max(m.at, s.now - days.value * day),
    0,
  ),
);
const priority = computed(() =>
  [
    ...s.fleet
      .filter(
        (v) =>
          !v.signal &&
          !open.value.some(
            (a) => a.vehicle === v.id && a.metric === "Signal loss",
          ),
      )
      .map((v) => ({
        id: v.id,
        label: t("Signal loss") + " · " + (s.now - v.last) / 1000 + " s",
        page: "Fleet",
      })),
    ...open.value.map((a) => ({
      id: a.id,
      label: a.vehicle + " · " + t(a.metric),
      page: "Alerts",
    })),
    ...active.value
      .filter(
        (a) =>
          a.status === "IN_TRANSIT" &&
          s.fleet.some(
            (v) =>
              v.trip === a.trip && v.route === a.route && eta(s, v) > a.until,
          ),
      )
      .map((a) => ({
        id: a.id,
        label: t("Delay") + " · ETA",
        page: "Shipments",
      })),
    ...active.value
      .filter((a) => !a.hold && a.status === "READY")
      .map((a) => ({ id: a.id, label: t("READY"), page: "Dispatch" })),
  ].filter((x) => allowed.value.includes(x.page)),
);
function detail(a: (typeof s.audit)[number]) {
  if (["Scenario", "Persona"].includes(a.action))
    return a.detail
      .split(" → ")
      .map((x) => t(x))
      .join(" → ");
  if (a.action === "OPEN" || a.entity.startsWith("R-"))
    return a.detail
      .split(/( · | → | > )/)
      .map((x) => t(x))
      .join("");
  return a.detail;
}
const audit = computed(() =>
  s.audit.filter(
    (a) =>
      (!actor.value || a.actor === actor.value) &&
      time(a.at).startsWith(date.value) &&
      [JSON.stringify(a), t(a.action), t(a.actor), detail(a)]
        .join(" ")
        .toLowerCase()
        .includes(query.value.toLowerCase()),
  ),
);
const chart = computed(() =>
  Array.from({ length: days.value }, (_, i) => {
    const end = s.now - (days.value - 1 - i) * day;
    function count(x: number) {
      return orders.value.filter(
        (a) => a.delivered > x - day && a.delivered <= x,
      ).length;
    }
    return {
      date: time(end).slice(0, 10),
      untilWita: time(end),
      deliveries: count(end),
      previous: count(end - days.value * day),
    };
  }),
);
const max = computed(() =>
  Math.max(1, ...chart.value.flatMap((a) => [a.deliveries, a.previous])),
);
const fleet = computed(() =>
  s.fleet.filter((v) => !hub.value || ROUTES[v.route].from === hub.value),
);
const replayIndex = ref(s.selected);
const frames = ref<Frame[]>(page.value === "Replay" ? s.frames.slice() : []);
const frame = computed(() => frames.value[index.value]);
let timer = 0;
function stop() {
  clearInterval(timer);
  playing.value = false;
}
function play() {
  stop();
  playing.value = true;
  if (index.value === frames.value.length - 1) index.value = 0;
  timer = window.setInterval(() => {
    if (index.value < frames.value.length - 1) index.value++;
    else stop();
  }, 5000 / speed.value);
}
watch(speed, () => {
  if (playing.value) play();
});
onUnmounted(stop);
function compact() {
  const removed = s.frames.splice(0, s.frames.length - 12);
  if (removed.length) {
    const last = removed.at(-1)!;
    s.summary.push({
      at: last.at,
      km: last.fleet.reduce(
        (n, v, i) => n + (v.mileage - removed[0].fleet[i].mileage),
        0,
      ),
      load: last.fleet.reduce((n, v) => n + v.load, 0),
    });
    action("Compact", "SIM", removed.length + " → 1");
  }
  modal.value = false;
}
</script>
<template>
  <template v-if="page === 'Replay'"
    ><div class="row">
      <b>REPLAY</b
      ><button
        @click="
          stop();
          frames = s.frames.slice();
          index = 0;
        "
      >
        {{ t("Refresh") }} · {{ s.frames.length }}
      </button>
    </div>
    <template v-if="frame"
      ><div class="row">
        <label
          >{{ t("Vehicle")
          }}<select v-model="replayIndex">
            <option v-for="v in frame.fleet" :value="v.i">{{ v.id }}</option>
          </select></label
        >
        <select @change="stop" v-model="index" :aria-label="t('Time')">
          <option v-for="(f, i) in frames" :value="i">
            {{ time(f.at) }}
          </option></select
        ><button @click="playing ? stop() : play()">
          {{ t(playing ? "Pause" : "Play") }}</button
        ><button
          :disabled="index === frames.length - 1"
          @click="
            stop();
            index++;
          "
        >
          {{ t("Step") }}</button
        ><select v-model="speed" :aria-label="t('Speed')">
          <option v-for="n in [1, 2, 4]" :value="n">{{ n }}×</option>
        </select>
      </div>
      <input
        type="range"
        min="0"
        :max="frames.length - 1"
        v-model.number="index"
        @input="stop"
        :aria-label="t('Replay')" />
      <p>
        {{ time(frame.at) }} · {{ frame.fleet[replayIndex].id }} ·
        {{ frame.fleet[replayIndex].speed.toFixed(1) }} km/h ·
        {{ t(state(frame.fleet[replayIndex])) }}
      </p>

      <p>
        {{ t("Fuel") }} {{ frame.fleet[replayIndex].fuel.toFixed(2) }}% ·
        {{ t("Load") }} {{ frame.fleet[replayIndex].load }} kg ·
        {{ t("Signal") }} {{ frame.fleet[replayIndex].signal }}/4
      </p>
      <Geo
        replay
        :fleet="frame.fleet"
        :focus-index="replayIndex"
        @inspect="replayIndex = $event"
    /></template>
    <p v-else>
      {{ t("No data") }} ·
      {{
        t(
          "Refresh after 5 simulated seconds",
          "Muat ulang setelah 5 detik simulasi",
        )
      }}
    </p></template
  >
  <template v-else-if="page === 'Audit'"
    ><div class="row filters">
      <input
        v-model="query"
        :placeholder="t('Search')"
        :aria-label="t('Search')"
      /><input type="date" v-model="date" :aria-label="t('Date')" /><select
        v-model="actor"
        :aria-label="t('Actor')"
      >
        <option value="">{{ t("Actor") }}</option>
        <option v-for="x in new Set(s.audit.map((a) => a.actor))" :value="x">
          {{ t(x) }}
        </option></select
      ><button :disabled="!audit.length" @click="csv('audit', audit)">
        {{ t("Export") }}
      </button>
    </div>
    <p v-if="!audit.length">{{ t("No data") }}</p>
    <section class="panel">
      <article v-for="a in audit">
        <small>{{ time(a.at) }} · {{ t(a.actor) }}</small>
        <p>{{ a.entity }} · {{ t(a.action) }} · {{ detail(a) }}</p>
      </article>
    </section></template
  >
  <template v-else>
    <div class="row tools">
      <select v-model="days" :aria-label="t('Duration')">
        <option v-for="d in [1, 7, 14]" :value="d">
          {{ d }} {{ t("days", "hari") }}
        </option></select
      ><button v-if="can" @click="go('Shipments', '+')">
        + {{ t("New shipment", "Pengiriman baru") }}</button
      ><button v-if="hub" @click="hub = ''">{{ hub }} ×</button>
    </div>
    <div class="kpis">
      <div
        v-for="(val, key) in {
          Shipments: active.length,
          Fleet: fleet.filter((v) => v.speed).length + '/' + fleet.length,
          'On time': rate,
          Alerts:
            page === 'Overview'
              ? open.length
              : alerts.filter((a) => a.status !== 'RESOLVED').length,
        }"
      >
        <small>{{
          key === "On time" ? t(key, "Tepat waktu") : t(key)
        }}</small><b>{{ val }}</b
        ><small>{{
          key === "On time"
            ? delivered.length + " " + t("DELIVERED")
            : key === "Fleet"
              ? t("Moving")
              : key === "Shipments"
                ? t("Active", "Aktif")
                : t("Unresolved", "Belum selesai")
        }}</small>
      </div>
    </div>
    <div class="split" v-if="page === 'Overview'">
      <section class="panel">
        <div class="row">
          <h2>Balikpapan</h2>
          <button @click="locate(s.selected)">2D</button
          ><button @click="locate(s.selected, 'Follow')">3D</button
          ><button @click="refresh++">{{ t("Refresh") }}</button>
        </div>
        <Geo :key="refresh" :fleet="s.fleet" preview />
      </section>
      <section class="panel tasks">
        <h2>{{ t("Priority", "Prioritas") }} · {{ priority.length }}</h2>
        <button v-for="p in priority" @click="go(p.page, p.id)">
          {{ p.id }}　{{ p.label }}
        </button>
        <p v-if="!priority.length">{{ t("No data") }}</p>
      </section>
    </div>
    <section v-else class="panel">
      <div class="row">
        <h2>
          {{ t("Incidents by hub", "Insiden per simpul") }} ·
          {{ alerts.length }}
        </h2>
        <button @click="drill('Alerts', alerts, t('Alerts') + ' · ' + days)">
          {{ t("Alerts") }}</button><button
          :disabled="!alerts.length"
          @click="csv('incidents', alerts)"
        >
          {{ t("Export") }}
        </button>
      </div>
      <Geo :heat="heat" :fleet="[]" @hub="hub = $event" />
      <div class="row" v-if="hub">
        <button
          @click="
            drill(
              'Trips',
              s.trips.filter(
                (x) =>
                  x.routes.some((i) => ROUTES[i].from === hub) &&
                  x.created >= s.now - days * day,
              ),
              hub,
            )
          "
        >
          {{ t("Trips") }} · {{ hub }}
        </button>
      </div>
      <div
        class="table"
        role="region"
        tabindex="0"
        :aria-label="t('Telemetry')"
      >
        <table>
          <thead>
            <tr>
              <th
                v-for="a in [
                  'Vehicle',
                  'Distance',
                  'Fuel',
                  'Temperature',
                  'Dwell',
                  'Load',
                ]"
              >
                {{ t(a) }}
              </th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="v in fleet">
              <td>
                <button @click="locate(v.i)">{{ v.id }}</button>
              </td>
              <td>{{ (v.distance / 1000).toFixed(2) }} km</td>
              <td>{{ v.fuel.toFixed(1) }}%</td>
              <td>{{ v.temp === null ? "—" : v.temp.toFixed(1) + " °C" }}</td>
              <td>{{ v.dwell }} s</td>
              <td>{{ v.load }} kg</td>
            </tr>
          </tbody>
        </table>
      </div>
      <h3>{{ t("Maintenance") }} · {{ service.length }}</h3>
      <p>
        {{ t("Completed", "Selesai") }}
        {{ service.filter((m) => m.end).length }} / {{ service.length }} ·
        {{ t("Downtime", "Waktu tidak beroperasi") }}
        {{ Math.round(downtime / 1000) }} s
      </p>
      <button :disabled="!service.length" @click="csv('maintenance', service)">
        {{ t("Export") }} · {{ t("Maintenance") }}
      </button>
      <button :disabled="!fleet.length" @click="csv('fleet', fleet)">
        {{ t("Export") }} · {{ t("Telemetry") }}
      </button>
      <p>
        {{ t("Distance") }} ·
        {{ (fleet.reduce((n, v) => n + v.distance, 0) / 1000).toFixed(2) }}
        km　{{ t("Load") }} ·
        {{
          Math.round(
            (100 * fleet.reduce((n, v) => n + v.load, 0)) /
              (fleet.reduce((n, v) => n + v.capacity, 0) || 1),
          )
        }}%
      </p>
      <div class="row">
        <button
          v-for="x in new Set(current.map((a) => a.status))"
          @click="
            drill(
              'Shipments',
              current.filter((a) => a.status === x),
              t(x) + ' · ' + days,
            )
          "
        >
          {{ t(x) }} · {{ current.filter((a) => a.status === x).length }}
        </button>
      </div>
    </section>
    <div class="split">
      <section class="panel">
        <h2>{{ t("Deliveries per day", "Pengiriman selesai per hari") }}</h2>
        <small
          >{{ t("Last period in grey", "Periode sebelumnya abu-abu") }} ·
          {{ t("24 h ending at", "24 jam hingga") }}
          {{ time(s.now).slice(11) }} WITA</small
        >
        <div class="bars">
          <div
            v-for="x in chart"
            :title="x.date + ' · ' + x.deliveries + ' / ' + x.previous"
          >
            <i :style="{ height: (90 * x.previous) / max + 'px' }"></i
            ><i :style="{ height: (90 * x.deliveries) / max + 'px' }"></i
            ><small>{{ x.date.slice(-2) }}</small>
          </div>
        </div>
        <details>
          <summary>{{ t("Details") }}</summary>
          <p v-for="x in chart">
            <button
              v-if="allowed.includes('Shipments')"
              :disabled="!x.deliveries"
              @click="
                drill(
                  'Shipments',
                  orders.filter(
                    (a) =>
                      time(a.delivered) <= x.untilWita &&
                      time(a.delivered + day) > x.untilWita,
                  ),
                  x.date,
                )
              "
            >
              {{ x.date }} · {{ x.deliveries }} / {{ x.previous }}</button
            ><span v-else
              >{{ x.date }} · {{ x.deliveries }} / {{ x.previous }}</span
            >
          </p>
        </details>
        <button v-if="page === 'Analytics'" @click="csv('deliveries', chart)">
          {{ t("Export") }} CSV
        </button>
      </section>
      <section
        class="panel"
        v-if="page === 'Overview' && allowed.includes('Audit')"
      >
        <h2>{{ t("Audit") }}</h2>
        <button v-for="a in s.audit.slice(0, 4)" @click="go('Audit', a.entity)">
          {{ time(a.at).slice(11) }} · {{ a.entity }} · {{ t(a.action) }}
        </button>
      </section>
      <section v-if="page === 'Analytics'" class="panel">
        <h2>{{ t("Telemetry") }} · {{ s.frames.length }} / 240</h2>
        <button
          v-if="can"
          :disabled="s.frames.length <= 12"
          @click="modal = true"
        >
          {{ t("Compact") }}
        </button>
        <p v-for="x in s.summary">
          {{ time(x.at) }} · {{ x.km.toFixed(1) }} km · {{ x.load }} kg
        </p>
      </section>
    </div>
    <Modal v-if="modal" @close="modal = false"
      ><h2>{{ t("Compact") }} · {{ s.frames.length }} → 12</h2>
      <p>
        {{
          t(
            "Older frames become one distance and load summary.",
            "Sampel lama diganti satu ringkasan jarak dan muatan.",
          )
        }}
      </p>
      <button @click="compact">{{ t("Confirm") }}</button></Modal
    >
  </template>
</template>
