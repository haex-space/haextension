<script setup lang="ts">
import { nextTick, ref, useTemplateRef, type HTMLAttributes } from "vue"
import Button from "@/components/shadcn/button/Button.vue"
import { cn } from "@/lib/utils"

/**
 * Letters, digits, space and delete to choose from, for entering a short text without a keyboard. It is
 * operated by mouse, by touch and by arrow keys; an app that reads a gamepad calls `move` for the
 * directions and clicks the focused key.
 */
const model = defineModel<string>({ required: true })
const props = defineProps<{
  spaceLabel: string
  deleteLabel: string
  class?: HTMLAttributes["class"]
}>()

type Direction = "up" | "down" | "left" | "right"

const COLUMNS = 9
const CHARACTERS = [..."ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789"]
/** The space and delete keys in the last row, with the columns they cover. */
const SPACE = { from: 0, to: 6 }
const DELETE = { from: 6, to: 9 }
const ROWS = CHARACTERS.length / COLUMNS + 1

/** The place in the grid, so a way over the wide keys comes back to the same column. */
const at = ref({ row: 0, column: 0 })
const root = useTemplateRef<HTMLElement>("root")

const last = () => at.value.row === ROWS - 1
const current = () => {
  if (!last()) return at.value.row * COLUMNS + at.value.column
  return CHARACTERS.length + (at.value.column < SPACE.to ? 0 : 1)
}

function arrived(index: number) {
  if (index === current()) return
  if (index < CHARACTERS.length) at.value = { row: Math.floor(index / COLUMNS), column: index % COLUMNS }
  else at.value = { row: ROWS - 1, column: index === CHARACTERS.length ? SPACE.from : DELETE.from }
}

function focus() {
  root.value?.querySelectorAll("button")[current()]?.focus()
}

function move(direction: Direction) {
  let { row, column } = at.value
  const step = direction === "up" || direction === "left" ? -1 : 1
  if (direction === "up" || direction === "down") row = (row + step + ROWS) % ROWS
  else if (last()) column = column < SPACE.to ? DELETE.from : SPACE.from
  else column = (column + step + COLUMNS) % COLUMNS
  at.value = { row, column }
  nextTick(focus)
}

const erase = () => (model.value = model.value.slice(0, -1))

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

defineExpose({ move, focus })
</script>

<template>
  <div ref="root" data-slot="letter-pad" role="group" :class="cn('grid grid-cols-9 gap-1', props.class)" @keydown="onKeydown">
    <Button
      v-for="(character, index) in CHARACTERS"
      :key="character"
      type="button"
      variant="secondary"
      class="w-full px-0"
      :tabindex="current() === index ? 0 : -1"
      @focus="arrived(index)"
      @click="model += character"
    >
      {{ character }}
    </Button>
    <Button
      type="button"
      variant="secondary"
      class="col-span-6"
      :tabindex="current() === CHARACTERS.length ? 0 : -1"
      @focus="arrived(CHARACTERS.length)"
      @click="model += ' '"
    >
      {{ props.spaceLabel }}
    </Button>
    <Button
      type="button"
      variant="secondary"
      class="col-span-3"
      :tabindex="current() === CHARACTERS.length + 1 ? 0 : -1"
      @focus="arrived(CHARACTERS.length + 1)"
      @click="erase"
    >
      {{ props.deleteLabel }}
    </Button>
  </div>
</template>
