<script setup lang="ts">
import { ref, onMounted, onUnmounted } from "vue";
import { t, error } from "./store";
const el = ref<HTMLDialogElement>();
defineEmits(["close"]);
const active = document.activeElement as HTMLElement;
onMounted(() => {
  const dialog = el.value!;
  const title = dialog.querySelector("h2, h3, legend");
  if (title) {
    title.id ||= "dialog-" + crypto.randomUUID();
    dialog.setAttribute("aria-labelledby", title.id);
  } else dialog.setAttribute("aria-label", t("Details"));
  dialog.showModal();
});
onUnmounted(() => {
  error.value = "";
  active?.focus();
});
</script>
<template>
  <dialog ref="el" @cancel.prevent="$emit('close')">
    <button class="close" :aria-label="t('Close')" @click="$emit('close')">
      ×</button
    ><slot />
    <p role="alert" v-if="error">{{ t(error) }}</p>
  </dialog>
</template>
