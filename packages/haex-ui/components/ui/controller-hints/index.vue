<script setup lang="ts">
import { computed, type HTMLAttributes } from "vue"
import { cn } from "@/lib/utils"
import { useInputMode } from "../../../composables/useInputMode"
import { buttonName, connectedPadId } from "../../../lib/controller/names"
import { controllerScheme } from "../../../lib/controller/scheme"
import KeyHint from "../key-hint/index.vue"

/**
 * What the controller's buttons do in a menu, list or dialog, as the person's scheme has them and as the
 * connected controller names them. Shown only while a controller is used.
 */
const props = withDefaults(defineProps<{
  language: string
  /** There is something to go back from. */
  back?: boolean
  /** There is a list to page through. */
  page?: boolean
  class?: HTMLAttributes["class"]
}>(), { back: true })

const TEXTS = {
  de: { pad: "Steuerkreuz", move: "Bewegen", confirm: "Wählen", back: "Zurück", page: "Blättern" },
  en: { pad: "Direction pad", move: "Move", confirm: "Choose", back: "Back", page: "Page" },
}

const { mode } = useInputMode()
const words = computed(() => TEXTS[props.language.startsWith("de") ? "de" : "en"])
const hints = computed(() => {
  const pad = mode.value === "gamepad" ? connectedPadId() : ""
  const { confirm, back, pageUp, pageDown } = controllerScheme.value
  return [
    { symbol: "✚", name: words.value.pad, label: words.value.move },
    { symbol: buttonName(confirm, pad), label: words.value.confirm },
    ...(props.back ? [{ symbol: buttonName(back, pad), label: words.value.back }] : []),
    ...(props.page ? [{ symbol: `${buttonName(pageUp, pad)} ${buttonName(pageDown, pad)}`, label: words.value.page }] : []),
  ]
})
</script>

<template>
  <div v-if="mode === 'gamepad'" data-slot="controller-hints" :class="cn('flex flex-wrap justify-center gap-x-4 gap-y-2', props.class)">
    <KeyHint v-for="hint in hints" :key="hint.label" :symbol="hint.symbol" :name="hint.name" :label="hint.label" />
  </div>
</template>
