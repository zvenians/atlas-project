<script setup lang="ts">
import { computed, ref, watch } from "vue";
import {
  s,
  go,
  can,
  t,
  action,
  page,
  query,
  scope,
  csv,
  locate,
} from "./store";
import {
  ROUTES,
  HUBS,
  time,
  shipment,
  validate,
  validTime,
  requireThat,
  commit,
  rank,
  eta,
  type Shipment,
} from "./domain";
import { format, preview } from "./import";
import Modal from "./Modal.vue";
const dispatch = computed(() => page.value === "Dispatch");
const statuses = [
  "DRAFT",
  "READY",
  "ASSIGNED",
  "IN_TRANSIT",
  "DELIVERED",
  "CANCELLED",
];
const status = ref(statuses.includes(query.value) ? query.value : ""),
  hub = ref(""),
  date = ref(""),
  fleet = ref(""),
  sort = ref("created"),
  reverse = ref(true),
  n = ref(0);
if (status.value) query.value = "";
const ids = ref<string[]>([]),
  modal = ref(""),
  draft = ref(shipment(s.now)),
  chosen = ref(""),
  rows = ref<ReturnType<typeof preview>>([]);
const picked = computed(() =>
  s.shipments.filter((a) => ids.value.includes(a.id)),
);
const candidates = computed(() => rank(s, picked.value));
const filtered = computed(() =>
  s.shipments
    .filter(
      (a) =>
        (!scope.value || scope.value.ids.includes(a.id)) &&
        (s.role !== "Customer" || a.client === "Demo A") &&
        (!dispatch.value || (a.status === "READY" && !a.hold)) &&
        (!status.value || a.status === status.value) &&
        (!hub.value || ROUTES[a.route].from === hub.value) &&
        (!date.value || time(a.created).startsWith(date.value)) &&
        (!fleet.value || truck(a)?.id === fleet.value) &&
        [a.id, a.client, route(a), a.trip]
          .join(" ")
          .toLowerCase()
          .includes(query.value.toLowerCase()),
    )
    .sort(
      (a, b) =>
        (reverse.value ? -1 : 1) *
        String(a[sort.value as keyof Shipment]).localeCompare(
          String(b[sort.value as keyof Shipment]),
          "en",
          { numeric: true },
        ),
    ),
);
watch(filtered, () => (n.value = 0));
function route(a: Shipment) {
  return ROUTES[a.route].from + " → " + ROUTES[a.route].to;
}
function truck(a: Shipment) {
  return s.fleet.find(
    (v) => v.id === s.trips.find((x) => x.id === a.trip)?.vehicle,
  );
}
const assigned = computed(() => truck(draft.value));
function edit(a?: Shipment) {
  draft.value = a ? { ...a } : shipment(s.now);
  modal.value = a ? "Edit" : "New";
}
function save() {
  const a = draft.value;
  validate(s, a);
  const old = s.shipments.find((x) => x.id === a.id);
  requireThat(
    can.value &&
      (modal.value === "New"
        ? !old
        : old && ["DRAFT", "READY"].includes(old.status)),
  );
  const summary = (x: Shipment) =>
    [
      route(x),
      x.client,
      x.cargo,
      x.weight + " kg",
      time(x.from),
      time(x.until),
      x.note,
    ].join(" · ");
  action(modal.value, a.id, (old ? summary(old) + " → " : "") + summary(a));
  if (old) Object.assign(old, a);
  else s.shipments.unshift(a);
  modal.value = "";
  scope.value = undefined;
  query.value = status.value = date.value = fleet.value = hub.value = "";
  n.value = 0;
}
function change(key: string) {
  const items =
    key === "READY"
      ? picked.value
      : s.shipments.filter((x) => x.id === draft.value.id);
  requireThat(
    can.value &&
      items.length &&
      items.every((a) => ["DRAFT", "READY"].includes(a.status)),
  );
  for (const a of items) {
    if (key === "READY") {
      requireThat(!a.hold && a.status === "DRAFT");
      validate(s, a);
    }
  }
  for (const a of items) {
    if (["Hold", "Release"].includes(key)) a.hold = !a.hold;
    else a.status = key;
    action(key, a.id);
  }
  ids.value = [];
  modal.value = "";
}
async function load(e: Event) {
  rows.value = [];
  const f = (e.target as HTMLInputElement).files?.[0];
  if (!f) return;
  requireThat(f.size <= 262144 && /\.csv$/i.test(f.name), "CSV ≤ 256 KB");
  (e.target as HTMLInputElement).value = "";
  rows.value = preview(s, await f.text());
}
function merge() {
  const list = rows.value.filter((x) => !x.reason).map((x) => x.a);
  requireThat(
    can.value &&
      list.length &&
      list.every((a) => !s.shipments.some((x) => x.id === a.id)),
  );
  list.forEach((a) => validate(s, a));
  s.shipments.unshift(...list);
  action("Import", "CSV", list.map((x) => x.id).join(", "));
  modal.value = "";
  rows.value = [];
  scope.value = undefined;
  query.value = status.value = hub.value = date.value = fleet.value = "";
}
function stamp(e: Event) {
  return Date.parse((e.target as HTMLInputElement).value + "+08:00");
}
if (query.value === "+" && can.value) {
  query.value = "";
  edit();
}
</script>
<template>
  <div class="row tools">
    <template v-if="can && !dispatch"
      ><button class="primary" @click="edit()">
        + {{ t("New shipment", "Pengiriman baru") }}</button
      ><button
        @click="
          rows = [];
          modal = 'Import';
        "
      >
        {{ t("Import") }} CSV</button
      ><button
        :disabled="
          !picked.length || picked.some((a) => a.status !== 'DRAFT' || a.hold)
        "
        :title="
          !picked.length
            ? t('Select a draft first', 'Pilih draf terlebih dahulu')
            : undefined
        "
        @click="change('READY')"
      >
        {{ t("Mark ready", "Tandai siap") }} ({{ ids.length }})
      </button></template
    >
    <button
      :disabled="!filtered.length"
      @click="csv('atlas', filtered.map(format))"
    >
      {{ t("Export") }} · {{ filtered.length }}</button
    ><button v-if="can && !dispatch" @click="go('Dispatch')">
      {{ t("Dispatch") }}
    </button>
  </div>
  <div class="row filters">
    <input
      v-model="query"
      :placeholder="t('Search')"
      :aria-label="t('Search')"
    /><select v-if="!dispatch" v-model="status" aria-label="Status">
      <option value="">{{ t("Status") }}</option>
      <option v-for="x in statuses" :value="x">{{ t(x) }}</option></select
    ><select v-model="hub" aria-label="Hub">
      <option value="">{{ t("Origin") }}</option>
      <option v-for="(h, k) in HUBS" :value="k">{{ h.name }}</option></select
    ><select v-if="!dispatch" v-model="fleet" :aria-label="t('Vehicle')">
      <option value="">{{ t("Vehicle") }}</option>
      <option v-for="v in s.fleet">{{ v.id }}</option></select
    ><input type="date" v-model="date" :aria-label="t('Date')" />
  </div>
  <div class="table" role="region" tabindex="0" :aria-label="t(page)">
    <table>
      <thead>
        <tr>
          <th v-if="can">{{ t("Selected") }}</th>
          <th
            v-for="(label, key) in {
              id: 'ID',
              client: 'Client',
              route: 'Corridor',
              weight: 'Weight',
              until: 'Window',
              status: 'Status',
            }"
          >
            <button
              @click="
                reverse = sort === key ? !reverse : false;
                sort = key;
              "
            >
              {{ t(label) }} {{ sort === key ? (reverse ? "↓" : "↑") : "↕" }}
            </button>
          </th>
        </tr>
      </thead>
      <tbody>
        <tr v-for="a in filtered.slice(n, n + 8)" :key="a.id">
          <td v-if="can">
            <input
              type="checkbox"
              v-model="ids"
              :value="a.id"
              :aria-label="a.id"
              :disabled="!dispatch && (a.status !== 'DRAFT' || a.hold)"
            />
          </td>
          <td>
            <button
              @click="
                draft = { ...a };
                modal = 'Details';
              "
            >
              {{ a.id }}
            </button>
          </td>
          <td>{{ a.client }}</td>
          <td>{{ route(a) }}</td>
          <td>{{ a.weight }} kg</td>
          <td>{{ time(a.until).slice(5, 16) }}</td>
          <td>
            <strong>{{ t(a.status) }}</strong> {{ a.hold ? t("Hold") : "" }}
          </td>
        </tr>
      </tbody>
    </table>
  </div>
  <p v-if="!filtered.length">{{ t("No data") }}</p>
  <div class="row">
    <button v-if="n" @click="n -= 8">{{ t("Back") }}</button><button
      v-if="n + 8 < filtered.length"
      @click="n += 8"
    >
      {{ t("Next") }}
    </button>
  </div>
  <section v-if="dispatch" class="panel">
    <h2>{{ t("Local proposal", "Usulan lokal") }} · LTL</h2>
    <p>
      {{
        t(
          "Select ready orders on the same or connected corridors. Score by payload fit (50%), distance (25%) and time to delivery (25%).",
          "Pilih kiriman siap pada koridor yang sama atau tersambung. Skor berdasarkan kapasitas terpakai (50%), jarak (25%) dan waktu sampai (25%).",
        )
      }}
    </p>
    <button
      class="primary"
      :disabled="!ids.length"
      :title="
        !ids.length
          ? t(
              'Select ready shipments first',
              'Pilih kiriman siap terlebih dahulu',
            )
          : undefined
      "
      @click="
        chosen = candidates.find((c) => !c.reason)?.v.id || '';
        modal = 'Dispatch';
      "
    >
      {{ t("Rank vehicles", "Urutkan kendaraan") }} · {{ ids.length }}
    </button>
  </section>
  <Modal v-if="modal" @close="modal = ''"
    ><h2>
      {{ t(modal) }} ·
      {{ modal === "Import" ? "CSV" : modal === "Dispatch" ? "LTL" : draft.id }}
    </h2>
    <form v-if="['New', 'Edit'].includes(modal)" @submit.prevent="save">
      <label
        >{{ t("Client")
        }}<input v-model.trim="draft.client" required maxlength="64"
      /></label>
      <label
        >{{ t("Corridor")
        }}<select v-model="draft.route">
          <option v-for="r in ROUTES" :value="r.id">
            {{ r.from }} → {{ r.to }}
          </option>
        </select></label
      >
      <div class="row">
        <label
          >{{ t("Cargo")
          }}<select v-model="draft.cargo">
            <option v-for="x in ['General', 'Cold', 'Liquid']" :value="x">
              {{ t(x) }}
            </option>
          </select></label
        ><label
          >{{ t("Weight") }} · kg<input
            v-model.number="draft.weight"
            type="number"
            min="0.01"
            max="24000"
            step=".01"
            required
        /></label>
      </div>
      <label v-for="key in ['from', 'until'] as const"
        >{{ t("Window") }} ·
        {{ key === "from" ? t("Start") : t("Finish") }} WITA<input
          type="datetime-local"
          step="1"
          :value="
            validTime(draft[key]) ? time(draft[key]).replace(' ', 'T') : ''
          "
          @change="draft[key] = stamp($event)"
          required
      /></label>
      <label
        >{{ t("Special handling", "Penanganan khusus")
        }}<input v-model="draft.note" maxlength="200" /></label
      ><button class="primary">{{ t("Save") }}</button>
    </form>
    <template v-if="modal === 'Details'"
      ><p>
        {{ draft.client }} · {{ t(draft.status) }} · {{ t(draft.cargo) }} ·
        {{ draft.weight }} kg
      </p>
      <p>{{ route(draft) }} · {{ draft.note }}</p>
      <p>{{ time(draft.from) }} → {{ time(draft.until) }}</p>
      <div class="row" v-if="can && ['DRAFT', 'READY'].includes(draft.status)">
        <button @click="edit(draft)">{{ t("Edit") }}</button><button
          @click="change(draft.hold ? 'Release' : 'Hold')"
        >
          {{ t(draft.hold ? "Release" : "Hold") }}</button
        ><button @click="modal = 'Cancel'">{{ t("Cancel") }}</button>
      </div>
      <template v-if="assigned"
        ><p>
          {{ draft.trip }} · {{ assigned.id }} ·
          {{
            draft.delivered
              ? time(draft.delivered)
              : assigned.signal && assigned.route === draft.route
                ? "ETA " + time(eta(s, assigned))
                : "ETA —"
          }}
        </p>
        <button v-if="s.role !== 'Customer'" @click="go('Trips', draft.trip)">
          {{ t("Trips") }}</button><button
          v-if="s.role !== 'Customer'"
          @click="locate(assigned.i)"
        >
          {{ t("Map") }}
        </button></template
      >
      <code>{{
        s.proofs.find(
          (x) =>
            x.trip === draft.trip &&
            s.trips.find((y) => y.id === x.trip)?.routes[x.stop] ===
              draft.route,
        )?.hash
      }}</code>
      <p
        v-for="a in s.audit.filter(
          (a) =>
            a.entity === draft.id ||
            a.entity === draft.trip ||
            a.detail.includes(draft.id),
        )"
      >
        {{ time(a.at) }} · {{ t(a.action) }}
      </p></template
    >
    <button v-if="modal === 'Cancel'" @click="change('CANCELLED')">
      {{ t("Confirm") }}
    </button>
    <template v-if="modal === 'Import'"
      ><button @click="csv('template', [format(shipment(s.now))])">
        {{ t("Template", "Templat") }}
      </button>
      <p>CSV · DRAFT · ≤ 256 KB · ≤ 1,000</p>
      <input aria-label="CSV" type="file" accept=".csv" @change="load" />
      <p v-for="x in rows">
        {{ x.line }} · {{ x.a.id }} ·
        {{
          x.reason === "ID"
            ? t("Invalid or duplicate ID", "ID tidak valid atau duplikat")
            : t(x.reason || "DRAFT")
        }}
      </p>
      <button
        :title="
          t('Select a CSV with valid rows', 'Pilih CSV dengan baris valid')
        "
        :disabled="!rows.some((x) => !x.reason)"
        @click="merge"
      >
        {{ t("Merge valid rows", "Gabungkan baris valid") }}
      </button></template
    >
    <template v-if="modal === 'Dispatch'"
      ><p>{{ ids.join(" + ") }} · {{ candidates[0].total }} kg</p>
      <p>
        {{
          candidates[0].routes
            .map((i) => ROUTES[i].from + " → " + ROUTES[i].to)
            .join(" · ")
        }}
        · {{ (candidates[0].meters / 1000).toFixed(1) }} km
      </p>
      <button
        class="primary"
        :disabled="
          !chosen || !!candidates.find((c) => c.v.id === chosen)?.reason
        "
        @click="
          commit(s, ids, chosen);
          modal = '';
          go('Trips', s.trips[0].id);
        "
      >
        {{ t("Approve", "Setujui") }} {{ chosen }}</button
      ><label v-for="c in candidates" class="row"
        ><input
          type="radio"
          name="candidate"
          v-model="chosen"
          :value="c.v.id"
          :disabled="!!c.reason"
        />{{ c.v.id }} · {{ t(c.v.type) }} · {{ c.v.capacity }} kg ·
        {{
          c.reason
            ? t(c.reason)
            : c.score + "/100 · ETA " + time(c.eta).slice(11)
        }}</label
      ></template
    >
  </Modal>
</template>
