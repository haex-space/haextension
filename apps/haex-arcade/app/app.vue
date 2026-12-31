<script setup lang="ts">
useHostLocale();

// For the ring of the focus, which the stylesheet draws while a gamepad is used.
const { mode } = useInputMode();
useHead({ htmlAttrs: { "data-input-mode": mode } });
</script>

<template>
  <NuxtLayout>
    <NuxtPage />
  </NuxtLayout>
</template>
