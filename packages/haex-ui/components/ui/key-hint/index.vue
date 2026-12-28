<script setup lang="ts">
import type { HTMLAttributes } from "vue"
import { cn } from "@/lib/utils"

/**
 * A key or gamepad control with what it does, for a hint bar or a settings row. It is information, not a
 * control. `name` is what a screen reader says instead of a symbol it would not read as meant.
 */
const props = defineProps<{
  /** What is drawn on the key, such as `A`, `Esc` or an arrow. */
  symbol: string
  /** The spoken name of the control, such as `Enter` for a symbol of it. */
  name?: string
  /** What pressing it does. */
  label: string
  class?: HTMLAttributes["class"]
}>()
</script>

<template>
  <span data-slot="key-hint" :class="cn('inline-flex items-center gap-1.5 text-xs text-muted-foreground', props.class)">
    <kbd class="inline-flex min-w-6 justify-center rounded-md border bg-muted px-1.5 py-0.5 font-sans font-medium text-foreground">
      <template v-if="props.name">
        <span aria-hidden="true">{{ props.symbol }}</span>
        <span class="sr-only">{{ props.name }}</span>
      </template>
      <template v-else>{{ props.symbol }}</template>
    </kbd>
    <span>{{ props.label }}</span>
  </span>
</template>
