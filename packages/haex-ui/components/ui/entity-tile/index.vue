<script setup lang="ts">
import type { HTMLAttributes } from "vue"
import { Badge } from "@/components/shadcn/badge"
import Switch from "@/components/shadcn/switch/index.vue"
import { cn } from "@/lib/utils"

/**
 * One thing with a state: its name, and a switch when it can be operated (`operable`), otherwise its state in a
 * badge. The tile knows nothing about where the thing comes from. It never changes what it shows by itself: the
 * owner passes the confirmed state back through `on` and `state`.
 */
const props = defineProps<{
  name: string
  /** The state text to show. */
  state: string
  /** `unavailable` and `unknown` are muted. */
  status: "available" | "unavailable" | "unknown"
  /** Whether a control is offered. Without it no `toggle` is ever emitted. */
  operable: boolean
  /** Whether the thing is on; shown with `primary`. */
  on: boolean
  /** Dims the tile: what it shows may be out of date. */
  stale?: boolean
  class?: HTMLAttributes["class"]
}>()

const emit = defineEmits<{ toggle: [] }>()

function onTileClick() {
  if (props.operable) emit("toggle")
}
</script>

<template>
  <div
    data-slot="entity-tile"
    :data-status="props.status"
    :data-on="props.on ? 'true' : 'false'"
    :data-stale="props.stale ? 'true' : 'false'"
    :class="
      cn(
        'flex items-center justify-between gap-3 rounded-lg border p-3 transition-colors',
        props.operable && 'cursor-pointer hover:bg-hover',
        props.operable && props.on && 'border-primary bg-primary/10',
        props.status !== 'available' && 'text-muted-foreground',
        props.stale && 'opacity-50',
        props.class,
      )
    "
    @click="onTileClick"
  >
    <div class="min-w-0">
      <p class="truncate text-sm font-medium">{{ props.name }}</p>
      <p v-if="props.operable" class="truncate text-xs text-muted-foreground">{{ props.state }}</p>
    </div>
    <Switch
      v-if="props.operable"
      :model-value="props.on"
      :aria-label="props.name"
      @click.stop
      @update:model-value="emit('toggle')"
    />
    <Badge v-else variant="secondary">{{ props.state }}</Badge>
  </div>
</template>
