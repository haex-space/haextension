<template>
  <!-- Small Screen: Drawer -->
  <ShadcnDrawer v-if="isSmallScreen" v-model:open="open" :dismissible="dismissible">
    <!-- Trigger Button -->
    <slot name="trigger" />

    <!-- Drawer Content -->
    <ShadcnDrawerContent
      class="flex flex-col max-h-[85vh]"
      @escape-key-down="keepOpen"
      @pointer-down-outside="keepOpen"
      @focus-outside="keepOpen"
      @interact-outside="keepOpen"
    >
      <ShadcnDrawerHeader v-if="title || description || $slots.header" class="shrink-0">
        <slot name="header">
          <ShadcnDrawerTitle v-if="title">{{ title }}</ShadcnDrawerTitle>
          <ShadcnDrawerDescription v-if="description">
            {{ description }}
          </ShadcnDrawerDescription>
        </slot>
      </ShadcnDrawerHeader>

      <!-- Scrollable Content. `-mt-2 pt-2` leaves room for a floated field label at the top, which
           the scroll box would cut off otherwise. -->
      <div class="flex-1 overflow-y-auto overscroll-contain min-h-0 -mt-2 px-4 pt-2 pb-4">
        <slot name="content" />
      </div>

      <!--
        Footer (optional).
        IMPORTANT: This wrapper provides the top border AND padding for every
        consumer. Footer slot content MUST NOT add its own `border-t` or `p-*`
        — doing so produces a duplicated line / mismatched padding.
      -->
      <ShadcnDrawerFooter v-if="$slots.footer" class="shrink-0 border-t border-border">
        <slot name="footer" />
      </ShadcnDrawerFooter>
    </ShadcnDrawerContent>
  </ShadcnDrawer>

  <!-- Large Screen: Dialog/Modal -->
  <ShadcnDialog v-else v-model:open="open">
    <!-- Trigger Button -->
    <slot name="trigger" />

    <!-- Dialog Content -->
    <ShadcnDialogContent
      :class="['flex flex-col max-h-[85vh]', contentClass]"
      :hide-close="!dismissible"
      :close-label="closeLabel"
      @escape-key-down="keepOpen"
      @pointer-down-outside="keepOpen"
      @focus-outside="keepOpen"
      @interact-outside="keepOpen"
    >
      <ShadcnDialogHeader v-if="title || description || $slots.header" class="shrink-0">
        <slot name="header">
          <ShadcnDialogTitle v-if="title">{{ title }}</ShadcnDialogTitle>
          <ShadcnDialogDescription v-if="description">
            {{ description }}
          </ShadcnDialogDescription>
        </slot>
      </ShadcnDialogHeader>

      <!-- Scrollable Dialog Body. The scroll box cuts off what reaches past it: `-mt-2 pt-2` leaves
           room for a floated field label, the other sides (`-mx-1 px-1 -mb-1 pb-1`) for the focus
           ring of a control at the edge. Each margin takes its padding back, so nothing moves. -->
      <div class="flex-1 overflow-y-auto overscroll-contain min-h-0 -mx-1 -mt-2 -mb-1 px-1 pt-2 pb-1">
        <slot name="content" />
      </div>

      <!--
        Dialog Footer (optional).
        IMPORTANT: This wrapper provides the top border for every consumer.
        Footer slot content MUST NOT add its own `border-t` — doing so
        produces a duplicated line. Horizontal padding comes from
        ShadcnDialogContent's `p-6`. Its `gap-4` separates the body from the
        border, `pt-4` the border from the buttons.
      -->
      <ShadcnDialogFooter v-if="$slots.footer" class="shrink-0 border-t border-border pt-4">
        <slot name="footer" />
      </ShadcnDialogFooter>
    </ShadcnDialogContent>
  </ShadcnDialog>
</template>

<script setup lang="ts">
import type { HTMLAttributes } from "vue"
import { breakpointsTailwind, useBreakpoints } from "@vueuse/core"

const props = withDefaults(
  defineProps<{
    title?: string
    description?: string
    contentClass?: HTMLAttributes["class"]
    /**
     * With `false` only the content's own buttons close it: a click outside, Escape, losing and
     * regaining focus, dragging the drawer down and the close button do nothing. For a question
     * that must be answered, e.g. an agent asking for permission.
     */
    dismissible?: boolean
    /** Name of the dialog's close button for screen readers (the drawer has none). */
    closeLabel?: string
  }>(),
  { dismissible: true },
)

/** Keeps a non-dismissible modal open against everything that would close it from outside. */
function keepOpen(event: Event) {
  if (!props.dismissible) event.preventDefault()
}

const open = defineModel<boolean>("open", { default: false })

// Detect small screen using Tailwind breakpoints
// "smaller('md')" means: xs, sm (below 768px)
const breakpoints = useBreakpoints(breakpointsTailwind)
const isSmallScreen = breakpoints.smaller("md")
</script>
