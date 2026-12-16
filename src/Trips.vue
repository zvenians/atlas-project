<script setup lang="ts">
import { ref, computed } from "vue";
import { s, t, can, query, scope, locate, sim, fail } from "./store";
import {
  fix,
  routeName,
  own,
  advance,
  deliver,
  time,
  requireThat,
  log,
  tick,
  signatureHash,
  type Trip,
} from "./domain";
import Modal from "./Modal.vue";
const phase = ref(""),
  date = ref(""),
  current = ref<Trip>(),
  pad = ref<HTMLCanvasElement>(),
  recipient = ref(""),
  note = ref(""),
  busy = ref(false),
  ink = ref(0),
  problem = ref(s.outboxError);
const next: Record<string, string> = {
  Pickup: "Loaded",
  Loaded: "Driving",
  Arrived: "Unloaded",
};
function truck(x: Trip) {
  return s.fleet.find((v) => v.id === x.vehicle)!;
}
const list = computed(() =>
  s.trips.filter(
    (x) =>
      (!scope.value || scope.value.ids.includes(x.id)) &&
      (s.role !== "Driver" || own(s, x)) &&
      (!phase.value || phase.value === x.phase) &&
      time(x.created).startsWith(date.value) &&
      [
        x.id,
        x.vehicle,
        ...x.ids,
        truck(x).driver,
        x.routes.map(routeName).join(" · "),
      ]
        .join(" ")
        .toLowerCase()
        .includes(query.value.toLowerCase()),
  ),
);
const pending = computed(() =>
  s.queue.filter((p) => s.trips.some((x) => x.id === p.trip && own(s, x))),
);
function draw(e: PointerEvent) {
  const c = pad.value!,
    ctx = c.getContext("2d")!,
    r = c.getBoundingClientRect(),
    x = ((e.clientX - r.left) * c.width) / r.width,
    y = ((e.clientY - r.top) * c.height) / r.height;
  if (e.type === "pointerdown") {
    c.setPointerCapture(e.pointerId);
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineWidth = 4;
    ctx.lineCap = "round";
  } else if (c.hasPointerCapture(e.pointerId)) {
    ctx.lineTo(x, y);
    ctx.stroke();
    ink.value++;
  }
}
async function submit() {
  if (busy.value) return;
  const c = pad.value!,
    x = current.value!;
  requireThat(
    ink.value > 0 &&
      recipient.value.trim() &&
      c
        .getContext("2d")!
        .getImageData(0, 0, c.width, c.height)
        .data.some((x) => x > 0),
    "e-POD",
  );
  busy.value = true;
  try {
    const signature = c.toDataURL();
    const hash = await signatureHash(signature);
    requireThat(x.phase === "Unloaded" && !!truck(x).signal, "Signal loss");
    deliver(s, {
      stop: x.leg,
      trip: x.id,
      at: s.now,
      recipient: recipient.value,
      note: note.value,
      signature,
      hash,
      ...fix(truck(x)),
    });
    current.value = undefined;
  } finally {
    busy.value = false;
  }
}
function flush() {
  problem.value = s.outboxError = "";
  for (const p of pending.value) {
    try {
      deliver(s, p);
    } catch (e) {
      problem.value = s.outboxError = t("Conflict") + " " + p.trip;
      fail(e);
    }
  }
}
function jump(x: Trip) {
  requireThat(can.value && x.phase === "Driving");
  const before = s.now;
  for (let i = 0; i < 300 && x.phase === "Driving"; i++) tick(s);
  log(s, "Step", x.id, (s.now - before) / 1000 + " s");
  sim.notify();
}
</script>
<template>
  <div class="row filters">
    <input
      v-model="query"
      :placeholder="t('Search')"
      :aria-label="t('Search')"
    /><select aria-label="Status" v-model="phase">
      <option value="">{{ t("Status") }}</option>
      <option
        v-for="a in [
          'Pickup',
          'Loaded',
          'Driving',
          'Arrived',
          'Unloaded',
          'DELIVERED',
          'Cancel',
        ]"
        :value="a"
      >
        {{ t(a) }}
      </option></select
    ><input type="date" v-model="date" :aria-label="t('Date')" />
  </div>
  <div class="row" v-if="can || s.role === 'Driver'">
    <label class="row"
      ><input type="checkbox" v-model="s.offline" />{{
        t("Offline simulation", "Simulasi offline")
      }}</label
    ><button
      :title="
        s.offline
          ? t(
              'Turn off offline simulation to retry',
              'Nonaktifkan simulasi offline untuk mencoba lagi',
            )
          : !pending.length
            ? t('Outbox empty', 'Antrean kosong')
            : undefined
      "
      :disabled="s.offline || !pending.length"
      @click="flush"
    >
      {{ t("Retry") }} · {{ t("Outbox") }} ({{ pending.length }})</button
    >{{ problem }}
  </div>
  <p v-if="!list.length">{{ t("No data") }}</p>
  <section class="panel" v-for="x in list" :key="x.id">
    <div class="row">
      <h2>{{ x.id }}</h2>
      <strong>{{ t(x.phase) }}</strong><span
        >{{ x.vehicle }} · {{ truck(x).driver }}</span
      ><button v-if="s.role !== 'Driver'" @click="locate(truck(x).i)">
        {{ t("Map") }}
      </button>
    </div>
    <p>
      {{ x.leg + 1 }} / {{ x.routes.length }} ·
      {{ x.routes.map(routeName).join(" · ") }} · {{ x.ids.join(" + ") }}
    </p>
    <small v-for="step in x.steps"
      >{{ t(step.phase) }} {{ time(step.at).slice(11) }}　</small
    >
    <div class="row" v-if="own(s, x)">
      <button
        v-if="next[x.phase]"
        :disabled="truck(x).service"
        :title="truck(x).service ? t('Maintenance') : undefined"
        @click="advance(s, x, next[x.phase])"
      >
        {{ t(next[x.phase]) }}
      </button>
      <button
        v-if="can && ['Pickup', 'Loaded'].includes(x.phase)"
        :disabled="truck(x).service"
        :title="truck(x).service ? t('Maintenance') : undefined"
        @click="advance(s, x, 'Cancel')"
      >
        {{ t("Cancel") }}
      </button>
      <button v-if="can && x.phase === 'Driving'" @click="jump(x)">
        {{
          t("Advance simulation up to 5 min", "Majukan simulasi hingga 5 menit")
        }}
      </button>
      <button
        class="primary"
        v-if="x.phase === 'Unloaded' && !pending.some((p) => p.trip === x.id)"
        @click="
          current = x;
          ink = 0;
          recipient = note = '';
        "
      >
        e-POD
      </button>
    </div>
    <details
      v-for="p in [...s.proofs, ...pending].filter((p) => p.trip === x.id)"
    >
      <summary>
        e-POD · {{ p.recipient }} · {{ time(p.at) }} ·
        {{ t(s.proofs.includes(p) ? "DELIVERED" : "Outbox") }}
      </summary>
      <img class="sign" :src="p.signature" alt="e-POD" />
      <p>{{ p.note }} · GPS SIM {{ p.lat }}, {{ p.lng }}</p>
      <code>SHA-256 · {{ p.hash }}</code>
    </details>
  </section>
  <Modal v-if="current" @close="current = undefined"
    ><h2>e-POD · {{ current.id }}</h2>
    <form @submit.prevent="submit">
      <label
        >{{ t("Recipient") }} · Demo<input
          v-model.trim="recipient"
          maxlength="50"
          required /></label
      ><label>{{ t("Note") }}<input v-model="note" maxlength="180" /></label>
      <p>
        {{
          t("Signature · simulated location", "Tanda tangan · lokasi simulasi")
        }}
      </p>
      <canvas
        class="sign"
        ref="pad"
        width="800"
        height="300"
        @pointerdown="draw"
        @pointermove="draw"
      ></canvas>
      <div class="row">
        <button
          type="button"
          @click="
            pad!.getContext('2d')!.clearRect(0, 0, 800, 300);
            ink = 0;
          "
        >
          {{ t("Clear") }}</button><button
          class="primary"
          :title="
            !ink
              ? t('Signature required', 'Tanda tangan wajib diisi')
              : undefined
          "
          :disabled="busy || !ink"
        >
          {{ t("Confirm") }} e-POD
        </button>
      </div>
    </form></Modal
  >
</template>
