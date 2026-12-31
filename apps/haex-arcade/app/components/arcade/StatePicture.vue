<script setup lang="ts">
import { fitPicture, type Shape } from "~/lib/screen";
import type { SavedState } from "~/lib/states";

/** The picture of a saved state, turned like the game (FR-019). */
const props = defineProps<{ state: SavedState | null; shape: Shape | null; width: number; height: number }>();

const picture = computed(() => (props.shape ? fitPicture(props, props.shape) : null));
</script>

<template>
  <div class="relative shrink-0 overflow-hidden rounded-md bg-muted" :style="{ width: `${width}px`, height: `${height}px` }">
    <img
      v-if="state && picture"
      :src="`data:image/png;base64,${state.picture}`"
      alt=""
      class="absolute top-1/2 left-1/2 max-w-none [image-rendering:pixelated]"
      :style="{ width: `${picture.width}px`, height: `${picture.height}px`, transform: `translate(-50%, -50%) rotate(${picture.turn}deg)` }"
    >
  </div>
</template>
