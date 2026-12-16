<script setup lang="ts">
import { computed, ref } from "vue";
import {
  s,
  vehicle as v,
  t,
  can,
  sim,
  go,
  locate,
  action,
  open,
  allowed,
} from "./store";
import { state, fix, time, routeName, lengths, eta, scenarios } from "./domain";
defineProps<{ map?: boolean }>();
const tab = ref("Telemetry"),
  protocol = ref("Teltonika"),
  note = ref("");
const packet = computed(() => sim.getSnapshot().fleet[s.selected]);
const trip = computed(() => s.trips.find((t) => t.id === v.value.trip));
const history = computed(() =>
  s.maintenance.filter((m) => m.id === v.value.id),
);
function service() {
  if (!can.value || (!note.value.trim() && !v.value.service)) return;
  if (!v.value.service)
    s.maintenance.unshift({
      id: v.value.id,
      note: note.value,
      at: s.now,
      end: 0,
    });
  else history.value[0].end = s.now;
  v.value.service = !v.value.service;
  action("Service", v.value.id, v.value.service ? note.value : "✓");
  note.value = "";
}
</script>
<template>
  <section class="panel inspector">
    <div class="row">
      <h2>{{ v.id }}</h2>
      <strong>{{ t(state(v)) }}</strong><button
        v-if="!map"
        @click="locate(v.i)"
      >
        {{ t("Map") }}
      </button>
    </div>
    <p>{{ t(v.type) }} · {{ v.driver }} · {{ v.device }}</p>
    <p>{{ routeName(v.route) }}</p>
    <progress :value="v.distance" :max="lengths[v.route]" /><small
      >{{ (v.distance / 1000).toFixed(2) }} /
      {{ (lengths[v.route] / 1000).toFixed(2) }} km · ETA
      {{ v.trip && v.signal ? time(eta(s, v)).slice(11) : "—" }}</small
    >
    <p v-if="trip">
      {{ t("Duration") }} · {{ Math.floor((s.now - trip.created) / 60000) }} min
      · {{ t(trip.phase) }}<br />{{ t("Left lane", "Lajur kiri") }} ·
      {{ v.offset }} m {{ t("Deviation") }}
    </p>
    <div class="row tabs">
      <button
        v-for="a in ['Telemetry', 'Cargo', 'Trips', 'IoT', 'Service']"
        :aria-pressed="tab === a"
        @click="tab = a"
      >
        {{ t(a) }}
      </button>
    </div>
    <template v-if="tab === 'Telemetry'"
      ><div class="metrics">
        <div
          v-for="(val, key) in {
            Speed: v.speed.toFixed(1) + ' km/h',
            Fuel: v.fuel.toFixed(2) + '%',
            Battery: v.battery.toFixed(1) + '%',
            Signal: v.signal + '/4',
            Load: v.load + ' kg',
            Temperature: v.temp == null ? '—' : v.temp.toFixed(1) + ' °C',
          }"
        >
          <small>{{ t(key) }}</small>{{ val }}
        </div>
      </div>
      <p>
        {{ t("Mileage", "Odometer") }} · {{ v.mileage.toFixed(2) }} km<br />{{
          t("Ignition", "Kontak")
        }}
        · {{ packet.ignition ? t("On", "Aktif") : t("Off", "Mati") }}
      </p>
      <p>
        GPS · {{ time(v.last).slice(11) }} ·
        {{ (s.now - v.last) / 1000 }} s<br />{{ fix(v).lat.toFixed(5) }},
        {{ fix(v).lng.toFixed(5) }} · {{ fix(v).bearing }}°
      </p>
      <small v-if="s.frames.length > 1"
        >{{ t("Speed") }} · km/h ·
        {{ Math.min(60, s.frames.length) * 5 }} s</small
      >
      <svg v-if="s.frames.length > 1" viewBox="0 0 240 42" aria-label="km/h">
        <polyline
          fill="none"
          stroke="#40bfa9"
          stroke-width="2"
          :points="
            s.frames
              .slice(-60)
              .map((f, i) => [i * 4, 40 - f.fleet[v.i].speed * 0.8].join(','))
              .join(' ')
          "
        />
      </svg>
      <template v-if="v.temp !== null && s.frames.length > 1">
        <small>{{ t("Temperature") }} · °C</small>
        <svg viewBox="0 0 240 42" aria-label="°C">
          <polyline
            fill="none"
            stroke="#efb17c"
            stroke-width="2"
            :points="
              s.frames
                .slice(-60)
                .map((f, i) =>
                  [i * 4, 40 - (f.fleet[v.i].temp || 0) * 2].join(','),
                )
                .join(' ')
            "
          /></svg
      ></template>
    </template>
    <template v-if="tab === 'Cargo'"
      ><h3>{{ v.load }} / {{ v.capacity }} kg</h3>
      <div class="pallet">
        <i
          v-for="i in 24"
          :class="{ full: i <= Math.ceil((v.load / v.capacity) * 24) }"
        ></i>
      </div>
      <p>
        {{ t("Estimated occupancy", "Estimasi keterisian") }} ·
        {{ packet.estimatedVolumeM3.toFixed(1) }} m³ ·
        {{ v.temp === null ? t(v.type) : v.temp.toFixed(1) + " °C" }}
      </p></template
    >
    <template v-if="tab === 'Trips'"
      ><button
        v-if="v.trip && allowed.includes('Trips')"
        @click="go('Trips', v.trip)"
      >
        {{ v.trip }}
      </button>
      <p v-else>{{ v.trip || t("No data") }}</p>
      <p
        v-for="a in s.shipments.filter(
          (x) =>
            x.trip && x.trip === v.trip && !x.delivered && x.route === v.route,
        )"
      >
        {{ a.id }} · {{ a.weight }} kg
      </p></template
    >
    <template v-if="tab === 'IoT'"
      ><select :aria-label="t('Protocol', 'Protokol')" v-model="protocol">
        <option v-for="a in ['Teltonika', 'Meitrack', 'Queclink']">
          {{ a }}
        </option>
      </select>
      <p>{{ t("Illustrative packet", "Contoh paket") }} · SIM</p>
      <code
        >{{ protocol }}|{{ v.device }}|{{ v.last }}|{{ packet.lat }},{{
          packet.lng
        }}|{{ v.speed }}</code
      >
      <pre>{{ packet }}</pre>
    </template>
    <template v-if="tab === 'Service'"
      ><form v-if="can" @submit.prevent="service">
        <label v-if="!v.service"
          >{{ t("Note") }}<input required v-model="note" /></label
        ><button>{{ t(v.service ? "Finish" : "Maintenance") }}</button>
      </form>
      <p v-for="h in history">
        {{ h.note }} · {{ time(h.at) }} → {{ h.end ? time(h.end) : "—" }}
      </p></template
    >
    <label v-if="can"
      >{{ t("Scenario")
      }}<select
        :value="v.scenario"
        @change="sim.setScenario(v, ($event.target as HTMLSelectElement).value)"
      >
        <option
          v-for="a in scenarios.filter(
            (x) => x !== 'Temperature' || v.temp !== null,
          )"
          :value="a"
        >
          {{ t(a) }}
        </option>
      </select></label
    >
    <button
      v-if="open.some((a) => a.vehicle === v.id) && s.role !== 'Guest'"
      @click="go('Alerts', v.id)"
    >
      {{ t("Alerts") }} · {{ open.filter((a) => a.vehicle === v.id).length }}
    </button>
  </section>
</template>
