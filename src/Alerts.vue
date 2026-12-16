<script setup lang="ts">
import { ref, computed } from "vue";
import { s, t, can, page, action, go, query, scope, locate } from "./store";
import {
  metrics,
  units,
  HUBS,
  classes,
  uid,
  time,
  evaluate,
  requireThat,
  type Incident,
} from "./domain";
import Modal from "./Modal.vue";
const status = ref(""),
  severity = ref(""),
  age = ref(0),
  modal = ref(""),
  note = ref(""),
  current = ref<Incident>();
const empty = () => ({
  id: uid("R"),
  metric: "Speed",
  limit: 40,
  type: "",
  hub: "",
  severity: "Warning",
});
const rule = ref(empty());
const list = computed(() =>
  s.incidents.filter(
    (a) =>
      (!scope.value || scope.value.ids.includes(a.id)) &&
      (!status.value || a.status === status.value) &&
      (!severity.value || a.severity === severity.value) &&
      (!age.value || s.now - a.at < age.value * 60000) &&
      [a.id, a.vehicle, a.metric, t(a.metric), a.hub, a.trip, a.note]
        .join(" ")
        .toLowerCase()
        .includes(query.value.toLowerCase()),
  ),
);
function save() {
  const r = rule.value,
    i = s.rules.findIndex((x) => x.id === r.id);
  requireThat(can.value && Number.isFinite(r.limit) && r.limit >= 0);
  const summary = (x: typeof r) =>
    [
      x.metric + " > " + x.limit + units[metrics.indexOf(x.metric)],
      x.type,
      x.hub,
      x.severity,
    ]
      .filter(Boolean)
      .join(" · ");
  action(
    modal.value,
    r.id,
    (i >= 0 && modal.value === "Edit" ? summary(s.rules[i]) + " → " : "") +
      summary(r),
  );
  if (modal.value === "Delete") {
    requireThat(i >= 0);
    s.rules.splice(i, 1);
  } else if (i === -1) s.rules.unshift(r);
  else s.rules[i] = r;
  s.fleet.forEach((v) => evaluate(s, v));
  modal.value = "";
}
function incident(a: Incident) {
  requireThat(can.value && a.status !== "RESOLVED");
  if (a.status === "OPEN") a.status = "ACKNOWLEDGED";
  else {
    requireThat(note.value.trim());
    a.status = "RESOLVED";
    a.note = note.value;
  }
  action(a.status, a.id, a.note);
  modal.value = "";
}
</script>
<template>
  <div class="row tools">
    <button @click="go(page === 'Alerts' ? 'Rules' : 'Alerts')">
      {{ t(page === "Alerts" ? "Rules" : "Alerts") }}</button><button
      class="primary"
      v-if="can && page === 'Rules'"
      @click="
        rule = empty();
        modal = 'New';
      "
    >
      + {{ t("New") }}
    </button>
  </div>
  <template v-if="page === 'Rules'">
    <section v-for="r in s.rules" class="panel row">
      <h3>
        {{ t(r.metric) }} &gt; {{ r.limit }}
        {{ units[metrics.indexOf(r.metric)] }}
      </h3>
      <span
        >{{ t(r.type || "All") }} · {{ r.hub || t("All") }} ·
        {{ t(r.severity) }}</span
      ><template v-if="can"
        ><button
          @click="
            rule = { ...r };
            modal = 'Edit';
          "
        >
          {{ t("Edit") }}</button
        ><button
          @click="
            rule = { ...r };
            modal = 'Delete';
          "
        >
          {{ t("Delete") }}
        </button></template
      >
    </section>
  </template>
  <template v-else>
    <div class="row filters">
      <input
        v-model="query"
        :placeholder="t('Search')"
        :aria-label="t('Search')"
      /><select v-model="status" aria-label="Status">
        <option value="">{{ t("Status") }}</option>
        <option v-for="x in ['OPEN', 'ACKNOWLEDGED', 'RESOLVED']" :value="x">
          {{ t(x) }}
        </option></select
      ><select v-model="severity" :aria-label="t('Severity')">
        <option value="">{{ t("Severity") }}</option>
        <option v-for="x in ['Warning', 'Critical']" :value="x">
          {{ t(x) }}
        </option></select
      ><select v-model="age" :aria-label="t('Time')">
        <option :value="0">{{ t("All") }}</option>
        <option v-for="m in [15, 60, 240]" :value="m">{{ m }} min</option>
      </select>
    </div>
    <p v-if="!list.length">{{ t("No data") }}</p>
    <section v-for="a in list" class="panel">
      <div class="row">
        <h2>{{ t(a.metric) }} · {{ a.vehicle }}</h2>
        <b class="alert">{{ t(a.severity) }}</b>{{ t(a.status) }} · ×{{
          a.count
        }}
      </div>
      <p>{{ a.id }} · {{ time(a.at) }} → {{ time(a.last) }} · {{ a.note }}</p>
      <div class="row">
        <button @click="locate(s.fleet.findIndex((v) => v.id === a.vehicle))">
          {{ t("Map") }}</button><button
          v-if="a.trip"
          @click="go('Trips', a.trip)"
        >
          {{ a.trip }}</button
        ><button
          v-for="id in s.trips.find((trip) => trip.id === a.trip)?.ids"
          @click="go('Shipments', id)"
        >
          {{ id }}</button
        ><button
          class="primary"
          v-if="can && a.status !== 'RESOLVED'"
          @click="
            a.status === 'OPEN'
              ? incident(a)
              : ((current = a), (note = ''), (modal = 'RESOLVED'))
          "
        >
          {{
            t(
              a.status === "OPEN" ? "Acknowledge" : "Resolve",
              a.status === "OPEN" ? "Tangani" : "Selesaikan",
            )
          }}
        </button>
      </div>
      <details>
        <summary>{{ t("History") }}</summary>
        <p v-for="h in s.audit.filter((h) => h.entity === a.id)">
          {{ time(h.at) }} · {{ t(h.actor) }} · {{ t(h.action) }} {{ h.detail }}
        </p>
      </details>
    </section>
  </template>
  <Modal v-if="modal" @close="modal = ''"
    ><h2>{{ t(modal) }}</h2>
    <form v-if="modal === 'RESOLVED'" @submit.prevent="incident(current!)">
      <label
        >{{ t("Note")
        }}<input v-model.trim="note" required maxlength="180" /></label
      ><button>{{ t("Confirm") }}</button>
    </form>
    <form v-else @submit.prevent="save">
      <template v-if="modal !== 'Delete'"
        ><label
          >{{ t("Rules")
          }}<select v-model="rule.metric">
            <option v-for="x in metrics" :value="x">{{ t(x) }}</option>
          </select></label
        ><label
          >&gt; {{ units[metrics.indexOf(rule.metric)]
          }}<input
            v-model.number="rule.limit"
            type="number"
            min="0"
            step=".1"
            required /></label
        ><label
          >{{ t("Severity")
          }}<select v-model="rule.severity">
            <option v-for="x in ['Critical', 'Warning']" :value="x">
              {{ t(x) }}
            </option>
          </select></label
        >
        <label
          >{{ t("Class")
          }}<select v-model="rule.type">
            <option value="">{{ t("All") }}</option>
            <option v-for="x in classes" :value="x">{{ t(x) }}</option>
          </select></label
        ><label
          >{{ t("Origin")
          }}<select v-model="rule.hub">
            <option value="">{{ t("All") }}</option>
            <option v-for="(h, k) in HUBS" :value="k">{{ h.name }}</option>
          </select></label
        ></template
      ><button>{{ t("Confirm") }}</button>
    </form></Modal
  >
</template>
