<script setup lang="ts">
import type { HTMLAttributes } from "vue"
import { ChevronDown } from "@lucide/vue"
import { Card } from "@/components/shadcn/card"
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/shadcn/collapsible"
import { cn } from "@/lib/utils"

/**
 * A group of tiles under a title, with the number of tiles in the header. The header is the control that
 * collapses it; `v-model:open` says whether it is expanded, which it is by default.
 */
const props = defineProps<{
  title: string
  count: number
  class?: HTMLAttributes["class"]
}>()

const open = defineModel<boolean>("open", { default: true })
</script>

<template>
  <Card data-slot="room-card" :class="cn('gap-0 py-0', props.class)">
    <Collapsible v-model:open="open">
      <CollapsibleTrigger
        class="flex w-full items-center justify-between gap-3 rounded-xl px-4 py-3 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
      >
        <span class="min-w-0 truncate font-semibold">{{ props.title }}</span>
        <span class="flex shrink-0 items-center gap-2 text-sm text-muted-foreground">
          <span data-slot="room-card-count">{{ props.count }}</span>
          <ChevronDown class="size-4 transition-transform" :class="open ? 'rotate-180' : ''" aria-hidden="true" />
        </span>
      </CollapsibleTrigger>
      <CollapsibleContent>
        <div class="flex flex-col gap-2 px-4 pb-4"><slot /></div>
      </CollapsibleContent>
    </Collapsible>
  </Card>
</template>
