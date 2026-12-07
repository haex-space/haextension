<script setup lang="ts">
import type { HTMLAttributes } from "vue"
import { Info, TriangleAlert } from "@lucide/vue"
import { cn } from "@/lib/utils"
import { alertVariants } from "."
import type { AlertVariants } from "."

/**
 * A non-modal notice with an icon, an optional title and the default slot as text. It is not dismissible by
 * itself: the owner removes it when the cause is gone. `warning` is for the loss of a connection or of state.
 */
const props = withDefaults(
  defineProps<{
    variant?: NonNullable<AlertVariants["variant"]>
    title?: string
    class?: HTMLAttributes["class"]
  }>(),
  { variant: "default" },
)
</script>

<template>
  <div
    data-slot="alert"
    :role="props.variant === 'warning' ? 'alert' : 'status'"
    :class="cn(alertVariants({ variant: props.variant }), props.class)"
  >
    <TriangleAlert v-if="props.variant === 'warning'" class="mt-0.5 size-4" aria-hidden="true" />
    <Info v-else class="mt-0.5 size-4" aria-hidden="true" />
    <div class="col-start-2 min-w-0">
      <p v-if="props.title" data-slot="alert-title" class="font-medium">{{ props.title }}</p>
      <div data-slot="alert-description" class="text-sm"><slot /></div>
    </div>
  </div>
</template>
