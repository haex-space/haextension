<script setup lang="ts">
import type { HTMLAttributes } from "vue"
import { useVModel } from "@vueuse/core"
import { computed, vModelText } from "vue"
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

// Vue applies the modifiers only where a component hands them on. This is Vue's own `v-model` of a text field, given
// the caller's modifiers: it keeps what is being typed ("1.0", "-0", a trailing space) while the field has focus.
function forward(hook: "created" | "mounted" | "beforeUpdate") {
  return (el: any, binding: any, vnode: any, previous: any) =>
    (vModelText as any)[hook]?.(el, { ...binding, modifiers: props.modelModifiers }, vnode, previous)
}
const vModified = { created: forward("created"), mounted: forward("mounted"), beforeUpdate: forward("beforeUpdate") }

function assign(value: string | number) {
  modelValue.value = props.modelModifiers?.number && value === "" ? null : value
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
    v-modified="modelValue"
    v-bind="{ 'onUpdate:modelValue': assign }"
    data-slot="input"
    :class="classes"
  >
  <input v-else v-model="modelValue" data-slot="input" :class="classes">
</template>
