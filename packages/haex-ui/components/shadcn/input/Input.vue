<script setup lang="ts">
import type { HTMLAttributes } from "vue"
import { useVModel } from "@vueuse/core"
import { computed } from "vue"
import { cn } from "@/lib/utils"

const props = defineProps<{
  defaultValue?: string | number
  modelValue?: string | number | null
  /** Set by `v-model.lazy`, `.number` and `.trim` on this component. */
  modelModifiers?: { lazy?: boolean, number?: boolean, trim?: boolean }
  class?: HTMLAttributes["class"]
}>()

const emits = defineEmits<{
  // `any`: with `.number` an emptied field gives `null`, and a narrower type would break `v-model` on a string.
  (e: "update:modelValue", payload: any): void
}>()

const modelValue = useVModel(props, "modelValue", emits, {
  passive: true,
  defaultValue: props.defaultValue,
})

// Vue applies the modifiers only where a component reads them itself; without them the plain `v-model` below stays.
function commit(event: Event, onChange: boolean) {
  if (!!props.modelModifiers?.lazy !== onChange) return
  let value: string | number | null = (event.target as HTMLInputElement).value
  if (props.modelModifiers?.trim) value = value.trim()
  if (props.modelModifiers?.number) {
    const number = Number(value)
    value = value === "" ? null : Number.isNaN(number) ? value : number
  }
  modelValue.value = value
}

const classes = computed(() => cn(
  'file:text-foreground placeholder:text-muted-foreground selection:bg-primary selection:text-primary-foreground dark:bg-input/30 border-input h-9 w-full min-w-0 rounded-md border bg-transparent px-3 py-1 text-base shadow-xs transition-[color,box-shadow] outline-none file:inline-flex file:h-7 file:border-0 file:bg-transparent file:text-sm file:font-medium disabled:pointer-events-none disabled:cursor-not-allowed disabled:opacity-50 md:text-sm',
  'focus-visible:border-primary focus-visible:ring-primary/80 focus-visible:ring-[3px]',
  'aria-invalid:ring-destructive/20 dark:aria-invalid:ring-destructive/40 aria-invalid:border-destructive',
  props.class,
))
</script>

<template>
  <input
    v-if="modelModifiers"
    :value="modelValue"
    data-slot="input"
    :class="classes"
    @input="commit($event, false)"
    @change="commit($event, true)"
  >
  <input v-else v-model="modelValue" data-slot="input" :class="classes">
</template>
