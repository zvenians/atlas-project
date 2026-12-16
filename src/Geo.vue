<script setup lang="ts">
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import { ref, onMounted, onUnmounted, watch, computed } from "vue";
import { fix, HUBS, ROUTES, state, type Vehicle } from "./domain";
import { s, t, vehicle, locate, mode, open } from "./store";
const props = defineProps<{
  fleet: Vehicle[];
  preview?: boolean;
  heat?: Record<string, number>;
  replay?: boolean;
  focusIndex?: number;
}>();
const emit = defineEmits<{ hub: [string]; inspect: [number] }>();
const host = ref<HTMLElement>(),
  failed = ref(false),
  offline = ref(false),
  roadHost = ref<HTMLElement>();
const tracking = computed(
  () => !props.preview && !props.heat && !props.replay && mode.value !== "2D",
);
const selected = computed(() => props.focusIndex ?? s.selected);
const chosen = computed(
  () => props.fleet.find((v) => v.i === selected.value) ?? props.fleet[0],
);
let map: L.Map,
  base: L.TileLayer,
  overlay = L.layerGroup(),
  observer: ResizeObserver,
  timer = 0;
const leaders = L.layerGroup();
const markers = new Map<number, L.Marker>();
const points = (id: number) =>
  ROUTES[id].waypoints.map(([x, y]) => L.latLng(y, x));
function fit(which = "fleet") {
  const v = chosen.value;
  if (which === "locate" && v) {
    const p = fix(v);
    map.setView([p.lat, p.lng], 15);
    return;
  }
  const pts =
    which === "route" && v
      ? points(v.route)
      : props.fleet.map((x) => {
          const p = fix(x);
          return L.latLng(p.lat, p.lng);
        });
  map.fitBounds(
    L.latLngBounds(pts.length ? pts : ROUTES.flatMap((r) => points(r.id))),
    {
      padding: tracking.value ? [15, 15] : [28, 28],
      maxZoom: 15,
      animate: false,
    },
  );
}
defineExpose({ fit });
function tiles() {
  if (base) map.removeLayer(base);
  offline.value = false;
  clearTimeout(timer);
  const sat = s.base === "Satellite";
  base = L.tileLayer(
    sat
      ? "https://services.arcgisonline.com/arcgis/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}"
      : "https://tile.openstreetmap.org/{z}/{x}/{y}.png",
    {
      maxZoom: 18,
      attribution: sat ? "Esri, Maxar, Earthstar Geographics" : "",
      updateWhenIdle: true,
    },
  );
  const layer = base;
  function fallback() {
    if (layer === base) {
      map.removeLayer(layer);
      offline.value = true;
    }
  }
  timer = window.setTimeout(fallback, 6000);
  layer
    .once("tileload", () => clearTimeout(timer))
    .once("tileerror", fallback)
    .addTo(map);
}
function paint() {
  overlay.clearLayers();
  const has = (l: string) => s.layers.includes(l);
  for (const r of ROUTES) {
    const active = r.id === chosen.value?.route,
      traffic = props.fleet.some(
        (x) => x.route === r.id && x.scenario === "Congestion",
      );
    if (has("Routes") || props.heat || props.replay)
      L.polyline(points(r.id), {
        weight: active ? 5 : 3,
        color: active ? "#ffad5c" : "#26aaac",
        opacity: 0.94,
      })
        .bindTooltip(r.name)
        .addTo(overlay);
    if (has("Traffic"))
      L.polyline(points(r.id), {
        weight: 7,
        color: traffic ? "#e04932" : "#299552",
        dashArray: "6 8",
      })
        .bindTooltip(t(traffic ? "Congestion" : "Normal"))
        .addTo(overlay);
  }
  for (const [id, h] of Object.entries(HUBS)) {
    const pos = L.latLng(h.coords[1], h.coords[0]);
    if (has("Geofences"))
      L.circle(pos, { radius: 550, color: "#c99763", weight: 1 }).addTo(
        overlay,
      );
    const n = props.heat?.[id] || 0;
    if (has("Hubs") || props.heat)
      L.circleMarker(pos, {
        radius: props.heat ? 7 + Math.min(20, n * 3) : 5,
        color: "#fff",
        weight: 2,
        fillColor: n ? "#c84a2d" : "#163944",
        fillOpacity: 1,
      })
        .bindTooltip(h.name + (props.heat ? " · " + n : ""), {
          permanent: !!props.heat || map.getZoom() > 13,
        })
        .on("click", () => {
          if (props.heat) emit("hub", id);
          else map.setView(pos, 14);
        })
        .addTo(overlay);
  }
}
function update() {
  leaders.clearLayers();
  const occupied: L.Point[] = [];
  const target = tracking.value ? 28 : 44;
  const rows =
    tracking.value && chosen.value
      ? [chosen.value]
      : props.heat || (!s.layers.includes("Vehicles") && !props.replay)
        ? []
        : props.fleet;
  for (const [i, m] of markers)
    if (!rows.some((x) => x.i === i)) {
      m.remove();
      markers.delete(i);
    }
  for (const v of rows) {
    const p = fix(v),
      actual = L.latLng(p.lat, p.lng);
    const anchor = map.latLngToLayerPoint(actual);
    let point = anchor;
    for (
      let k = 1;
      k < 100 && occupied.some((q) => q.distanceTo(point) < target + 1);
      k++
    ) {
      const radius = (target + 2) * Math.ceil(k / 8);
      point = anchor.add(
        L.point(Math.cos(k * 2.4) * radius, Math.sin(k * 2.4) * radius),
      );
    }
    occupied.push(point);
    const pos = point === anchor ? actual : map.layerPointToLatLng(point);
    if (pos !== actual)
      L.polyline([actual, pos], {
        color: "#193646",
        weight: 2,
        interactive: false,
      }).addTo(leaders);
    let m = markers.get(v.i);
    if (!m) {
      m = L.marker(pos, {
        icon: L.divIcon({
          className: "truck",
          iconSize: [target, target],
          html: "<b>" + String(v.i + 1).padStart(2, "0") + "</b>",
        }),
        title: v.id,
        keyboard: true,
      }).addTo(map);
      m.on("click", () => {
        if (props.preview) locate(v.i);
        else {
          if (!props.replay) s.selected = v.i;
          emit("inspect", v.i);
        }
      });
      markers.set(v.i, m);
    }
    if (
      m.getIcon().options.iconSize?.toString() !== [target, target].toString()
    ) {
      const icon = m.getIcon();
      icon.options.iconSize = [target, target];
      m.setIcon(icon);
    }
    m.setLatLng(pos);
    m.setZIndexOffset(v.i === selected.value ? 900 : 0);
    const el = m.getElement()!;
    el.classList.toggle("chosen", v.i === selected.value);
    el.classList.toggle(
      "fault",
      v.scenario !== "Normal" ||
        v.service ||
        (!props.replay && open.value.some((a) => a.vehicle === v.id)),
    );
    el.setAttribute(
      "aria-label",
      v.id.slice(-2) + " · " + v.id + " " + t(state(v)),
    );
  }
}
onMounted(() => {
  map = L.map(host.value!, {
    zoomControl: !props.preview,
    scrollWheelZoom: !props.preview,
    attributionControl: false,
    zoomAnimation: false,
  });
  L.control
    .attribution({ prefix: false })
    .addAttribution(
      '© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
    )
    .addTo(map);
  L.control.scale({ imperial: false }).addTo(map);
  overlay.addTo(map);
  leaders.addTo(map);
  fit();
  tiles();
  paint();
  update();
  map.on("zoomend", paint);
  map.on("zoomend", update);
  observer = new ResizeObserver(() => {
    map.invalidateSize();
    if (tracking.value) fit("route");
  });
  observer.observe(host.value!);
});
watch(() => s.base, tiles);
watch(
  tracking,
  () => {
    map.invalidateSize();
    update();
    fit(tracking.value ? "route" : "fleet");
  },
  { flush: "post" },
);
watch(
  () => s.selected,
  () => {
    if (tracking.value) fit("route");
  },
);
watch(
  () => [
    selected.value,
    ...s.layers,
    props.heat,
    props.fleet.map((v) => v.route + v.scenario).join(),
  ],
  paint,
);
watch(
  () => [
    props.replay ? null : s.now,
    s.lang,
    selected.value,
    props.fleet,
    ...s.layers,
    open.value.length,
  ],
  update,
  { flush: "post" },
);
watch(
  () => [
    tracking.value,
    s.selected,
    s.quality,
    s.layers.includes("Buildings"),
    s.motion,
  ],
  async (_, __, cleanup) => {
    if (!tracking.value) return;
    let dead = false,
      dispose: ReturnType<typeof import("./3d/engine.js").mount> | undefined;
    const unwatch = watch(
      () => [
        vehicle.value.route,
        vehicle.value.distance,
        mode.value,
        s.playing,
      ],
      () => dispose?.refresh(),
    );
    cleanup(() => {
      dead = true;
      unwatch();
      dispose?.();
    });
    function fallback() {
      if (!dead) {
        failed.value = true;
        mode.value = "2D";
      }
    }
    try {
      const { mount } = await import("./3d/engine.js");
      if (dead) return;
      failed.value = false;
      dispose = mount(
        roadHost.value!,
        () => ({
          v: vehicle.value,
          mode: mode.value,
          motion:
            s.motion && !matchMedia("(prefers-reduced-motion: reduce)").matches,
          quality: s.quality,
          buildings: s.layers.includes("Buildings"),
        }),
        fallback,
      );
    } catch {
      fallback();
    }
  },
  { immediate: true, flush: "post" },
);
onUnmounted(() => {
  clearTimeout(timer);
  observer.disconnect();
  map.remove();
});
</script>
<template>
  <div class="geo">
    <div v-if="tracking" ref="roadHost" class="road"></div>
    <div class="surface" :class="{ mini: tracking }">
      <div ref="host" class="tiles"></div>
    </div>
    <small class="north">↑ N</small
    ><button
      class="retry"
      v-if="failed || (offline && !tracking)"
      @click="failed ? (mode = 'Follow') : tiles()"
    >
      {{ failed ? "WebGL · 2D" : "OSM · " + t("Routes") }} ·
      {{ t("Retry") }}</button
    ><small v-if="tracking" class="sim3"
      >3D · {{ t("Simulated environment", "Lingkungan simulasi") }}</small
    >
  </div>
</template>
