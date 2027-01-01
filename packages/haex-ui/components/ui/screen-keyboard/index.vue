<script setup lang="ts">
import { ArrowBigUp, Check, Delete, Space } from "@lucide/vue"
import { computed, nextTick, ref, useTemplateRef, watch, type Component } from "vue"
import Button from "@/components/shadcn/button/Button.vue"
import DialogContent from "@/components/shadcn/dialog/Content.vue"
import DialogDescription from "@/components/shadcn/dialog/Description.vue"
import DialogHeader from "@/components/shadcn/dialog/Header.vue"
import Dialog from "@/components/shadcn/dialog/index.vue"
import DialogTitle from "@/components/shadcn/dialog/Title.vue"
import { characterRows, fieldName, fillField, keyboardField, type KeyboardLanguage } from "../../../lib/screenKeyboard"

/**
 * The keyboard for whoever holds only a gamepad. The layer's plugin mounts it once per page, and
 * `useController` opens it for every text field a gamepad chooses, so no app builds it in. It writes
 * into the field with each key. Only its Done key keeps the text: Back, as everywhere, takes back.
 */
const props = defineProps<{ language: KeyboardLanguage }>()

type Direction = "up" | "down" | "left" | "right"
interface Key {
  id: string
  /** Columns it covers. */
  span: number
  text?: string
  icon?: Component
  /** The spoken name where the key shows none. */
  name?: string
  pressed?: boolean
  press: () => void
}

/** As much as fits in one line of the narrowest dialog; what is typed is at the end. */
const SHOWN = 28
const TEXTS = {
  de: { title: "Text eingeben", capitals: "Großbuchstaben", symbols: "Sonderzeichen", space: "Leerzeichen", erase: "Löschen", done: "Fertig", empty: "Noch leer" },
  en: { title: "Enter text", capitals: "Capitals", symbols: "Symbols", space: "Space", erase: "Delete", done: "Done", empty: "Still empty" },
}

const words = computed(() => TEXTS[props.language])
const text = ref("")
const layer = ref<"letters" | "capitals" | "symbols">("letters")
/** The place in the grid, so a way over the wide keys comes back to the same column. */
const at = ref({ row: 0, column: 0 })
const root = useTemplateRef<HTMLElement>("root")

const title = computed(() => (keyboardField.value && fieldName(keyboardField.value)) || words.value.title)
const shown = computed(() => {
  const characters = [...text.value]
  const visible = keyboardField.value?.type === "password" ? characters.map(() => "•") : characters
  return (visible.length > SHOWN ? "…" : "") + visible.slice(-SHOWN).join("")
})

function write(next: string) {
  const field = keyboardField.value
  if (!field) return
  fillField(field, next)
  // The field or its owner may have refused or changed it. A number field says nothing about one
  // that is not complete yet, such as "1.".
  text.value = field.type === "number" ? next : field.value
}

function type(character: string) {
  write(text.value + character)
  if (layer.value === "capitals") layer.value = "letters"
}

const erase = () => write([...text.value].slice(0, -1).join(""))

/** What the field held before. */
let before = ""

function finish() {
  keyboardField.value?.dispatchEvent(new Event("change", { bubbles: true }))
  keyboardField.value = null
}

function cancel() {
  const field = keyboardField.value
  if (field && field.value !== before) fillField(field, before)
  keyboardField.value = null
}

const toggle = (to: "capitals" | "symbols") => (layer.value = layer.value === to ? "letters" : to)

const rows = computed<Key[][]>(() => [
  ...characterRows(props.language, layer.value).map((row, index) =>
    row.map((character, column) => ({ id: `${index}-${column}`, span: 1, text: character, press: () => type(character) })),
  ),
  [
    { id: "capitals", span: 1, icon: ArrowBigUp, name: words.value.capitals, pressed: layer.value === "capitals", press: () => toggle("capitals") },
    { id: "symbols", span: 1, text: "#+", name: words.value.symbols, pressed: layer.value === "symbols", press: () => toggle("symbols") },
    { id: "hyphen", span: 1, text: "-", press: () => type("-") },
    { id: "space", span: 3, icon: Space, name: words.value.space, press: () => type(" ") },
    { id: "dot", span: 1, text: ".", press: () => type(".") },
    { id: "erase", span: 1, icon: Delete, name: words.value.erase, press: erase },
    { id: "done", span: 2, icon: Check, name: words.value.done, press: finish },
  ],
])

/** Where the keys of a row begin. */
const starts = (row: Key[]) => row.map((_, index) => row.slice(0, index).reduce((sum, key) => sum + key.span, 0))

function keyAt({ row, column }: { row: number; column: number }) {
  const keys = rows.value[row]!
  return starts(keys).findLastIndex((start) => start <= column)
}

function arrived(row: number, index: number) {
  if (at.value.row === row && keyAt(at.value) === index) return
  at.value = { row, column: starts(rows.value[row]!)[index]! }
}

function move(direction: Direction) {
  let { row, column } = at.value
  const step = direction === "up" || direction === "left" ? -1 : 1
  if (direction === "up" || direction === "down") row = (row + step + rows.value.length) % rows.value.length
  else {
    const keys = rows.value[row]!
    column = starts(keys)[(keyAt(at.value) + step + keys.length) % keys.length]!
  }
  at.value = { row, column }
  nextTick(focus)
}

const focus = () => root.value?.querySelector<HTMLElement>('button[tabindex="0"]')?.focus()

const ARROWS: Record<string, Direction> = { ArrowUp: "up", ArrowDown: "down", ArrowLeft: "left", ArrowRight: "right" }

function onKeydown(event: KeyboardEvent) {
  // Shortcuts belong to the browser and the host.
  if (event.ctrlKey || event.altKey || event.metaKey) return
  const direction = ARROWS[event.key]
  if (direction) move(direction)
  else if (event.key === "Backspace") erase()
  else return
  event.preventDefault()
}

/** `useController` goes by distance, but offers each move to such an element first. */
function onControllerMove(event: Event) {
  const direction = (event as CustomEvent<string>).detail
  if (!["up", "down", "left", "right"].includes(direction)) return
  event.preventDefault()
  move(direction as Direction)
}

watch(
  keyboardField,
  (field) => {
    if (!field) return
    text.value = before = field.value
    layer.value = "letters"
    // The first letter, below the digits.
    at.value = { row: 1, column: 0 }
  },
  { immediate: true },
)
</script>

<template>
  <Dialog :open="keyboardField !== null" @update:open="(open: boolean) => open || cancel()">
    <DialogContent hide-close class="gap-3 p-4" @open-auto-focus="(event: Event) => (event.preventDefault(), focus())">
      <DialogHeader>
        <DialogTitle class="truncate leading-normal">{{ title }}</DialogTitle>
        <DialogDescription class="min-h-7 whitespace-pre text-lg font-medium text-foreground" aria-live="polite">
          <template v-if="shown">{{ shown }}</template>
          <span v-else class="font-normal text-muted-foreground">{{ words.empty }}</span>
        </DialogDescription>
      </DialogHeader>
      <div ref="root" data-slot="screen-keyboard" role="group" class="grid grid-cols-10 gap-1" data-controller-virtual @controller-move="onControllerMove" @keydown="onKeydown">
        <template v-for="(row, rowIndex) in rows" :key="rowIndex">
          <Button
            v-for="(key, index) in row"
            :key="key.id"
            type="button"
            :variant="key.pressed || key.id === 'done' ? 'default' : 'secondary'"
            class="w-full px-0 focus:ring-[3px] focus:ring-ring"
            :style="{ gridColumn: `span ${key.span}` }"
            :aria-label="key.name"
            :aria-pressed="key.pressed"
            :tabindex="at.row === rowIndex && keyAt(at) === index ? 0 : -1"
            :data-controller-initial="at.row === rowIndex && keyAt(at) === index ? '' : undefined"
            @focus="arrived(rowIndex, index)"
            @click="key.press"
          >
            <component :is="key.icon" v-if="key.icon" aria-hidden="true" />
            <template v-else>{{ key.text }}</template>
          </Button>
        </template>
      </div>
    </DialogContent>
  </Dialog>
</template>
