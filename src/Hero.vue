<script setup lang="ts">
import { onMounted, onUnmounted, ref, watch } from "vue";
import { s } from "./store";
const host = ref<HTMLElement>();
const reduced = matchMedia("(prefers-reduced-motion: reduce)");
let stop: (() => void) | undefined,
  refresh: (() => void) | undefined,
  serial = 0;
async function configure() {
  const request = ++serial;
  stop?.();
  stop = refresh = undefined;
  if (reduced.matches || !s.motion || !host.value) return;
  // Use the already-visible still until a WebGL scene can take over.
  try {
    const { mount } = await import("./3d/engine.js");
    if (request !== serial || !host.value) return;
    const scene = mount(
      host.value,
      () => ({
        v: s.fleet[0],
        mode: "Follow",
        motion: true,
        quality: Math.min(s.quality, 0.85),
        buildings: true,
      }),
      () => {
        refresh = undefined;
      },
    );
    stop = scene;
    refresh = scene.refresh;
  } catch {
    host.value?.replaceChildren();
  }
}
watch(
  () => s.fleet[0].distance,
  () => refresh?.(),
);
watch(() => s.motion, configure);
onMounted(() => {
  reduced.addEventListener("change", configure);
  configure();
});
onUnmounted(() => {
  serial++;
  reduced.removeEventListener("change", configure);
  stop?.();
});
</script>
<template><div class="yard" ref="host" aria-hidden="true"></div></template>
