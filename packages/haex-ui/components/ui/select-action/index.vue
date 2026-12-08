<template>
  <div :class="cn('w-full', props.class)" :style="labelStyle">
    <!-- The label centres on the field, so it must not share a box with the error text below -->
    <div class="relative">
      <ShadcnInputGroup
        ref="group"
        :class="[
          'overflow-hidden transition-[color,box-shadow]',
          'has-[[data-slot=input-group-control]:focus]:border-primary has-[[data-slot=input-group-control]:focus]:ring-primary/80 has-[[data-slot=input-group-control]:focus]:ring-[3px]',
          'has-[[data-slot=input-group-control][data-state=open]]:border-primary has-[[data-slot=input-group-control][data-state=open]]:ring-primary/80 has-[[data-slot=input-group-control][data-state=open]]:ring-[3px]',
          error ? 'border-destructive' : '',
        ]"
      >
        <ShadcnInputGroupAddon
          v-if="startIcon"
          align="inline-start"
          class="h-full py-0 pl-0 has-[>button]:ml-0"
        >
          <ShadcnInputGroupButton
            variant="secondary"
            :disabled="startDisabled || disabled"
            :aria-label="startLabel"
            :title="startLabel"
            :class="[
              'h-full rounded-none border-0 border-r border-input shadow-none',
              iconButtonHoverClass(startHover),
            ]"
            data-testid="select-start-action"
            @click="emit('startAction')"
          >
            <component :is="startIcon" />
          </ShadcnInputGroupButton>
        </ShadcnInputGroupAddon>

        <ShadcnSelect
          v-model="model"
          :disabled="disabled"
          @update:open="open = $event"
        >
          <ShadcnSelectTrigger
            :id="fieldId"
            data-slot="input-group-control"
            :class="[
              'h-full min-w-0 flex-1 rounded-none border-0 bg-transparent px-3 shadow-none',
              'focus:border-0 focus:ring-0 data-[state=open]:border-0',
            ]"
            :aria-invalid="error ? 'true' : undefined"
            :aria-describedby="describedBy"
            :aria-label="label ? undefined : ariaLabel"
          >
            <ShadcnSelectValue v-if="chosen">
              <span class="flex min-w-0 items-center gap-2">
                <img
                  v-if="chosen.iconUrl"
                  :src="chosen.iconUrl"
                  alt=""
                  class="h-4 w-auto shrink-0 object-contain"
                  draggable="false"
                />
                <span class="truncate">{{ chosen.label }}</span>
              </span>
            </ShadcnSelectValue>
            <ShadcnSelectValue v-else :placeholder="label ? '' : placeholder" />
          </ShadcnSelectTrigger>
          <ShadcnSelectContent
            class="min-w-(--reka-select-trigger-width)"
            :style="
              groupWidth
                ? { '--reka-select-trigger-width': `${groupWidth}px` }
                : undefined
            "
          >
            <ShadcnSelectItem
              v-for="option in options"
              :key="option.value"
              :value="option.value"
              :disabled="option.disabled"
              :data-value="option.value"
            >
              <span class="flex min-w-0 items-center gap-2">
                <img
                  v-if="option.iconUrl"
                  :src="option.iconUrl"
                  alt=""
                  class="h-4 w-auto shrink-0 object-contain"
                  draggable="false"
                />
                <span class="flex min-w-0 flex-col text-left">
                  <span class="truncate">{{ option.label }}</span>
                  <span
                    v-if="option.description"
                    class="truncate text-xs text-muted-foreground"
                  >
                    {{ option.description }}
                  </span>
                </span>
              </span>
            </ShadcnSelectItem>
          </ShadcnSelectContent>
        </ShadcnSelect>

        <ShadcnInputGroupAddon
          align="inline-end"
          class="h-full py-0 pr-0 has-[>button]:mr-0"
        >
          <ShadcnInputGroupButton
            :variant="actionVariant"
            :disabled="actionDisabled || disabled"
            class="h-full rounded-none border-0 border-l border-input shadow-none"
            data-testid="select-action"
            @click="emit('action')"
          >
            {{ actionLabel }}
          </ShadcnInputGroupButton>
        </ShadcnInputGroupAddon>
      </ShadcnInputGroup>

      <label
        v-if="label"
        :for="fieldId"
        :class="labelClass"
        data-slot="floating-label"
      >
        {{ label }}
      </label>
    </div>

    <p
      v-if="error"
      :id="errorId"
      class="mt-1 px-1 text-xs text-destructive"
      role="alert"
    >
      {{ error }}
    </p>
  </div>
</template>

<script setup lang="ts">
import type { Component, HTMLAttributes } from "vue";
import type { ButtonVariants } from "@/components/shadcn/button";
import { cn } from "@/lib/utils";
import {
  floatingLabelBase,
  floatingLabelRestSingle,
} from "../../../lib/floating-label";
import { iconButtonHoverClass } from "../../../lib/iconButton";
import type { UiIconButtonHover } from "../../../lib/iconButton";
import { useLabelledField } from "../../../lib/useLabelledField";

export type UiSelectActionOption = {
  value: string;
  label: string;
  /** A second, smaller line under the label, shown in the list only. */
  description?: string;
  /** An image shown before the label, in the list and in the closed field. */
  iconUrl?: string;
  disabled?: boolean;
};

const props = withDefaults(
  defineProps<{
    options: UiSelectActionOption[];
    /** Text of the button that sits at the end of the field. */
    actionLabel: string;
    class?: HTMLAttributes["class"];
    /** Floating label on the border of the field; floats once there is a value or the list is open. */
    label?: string;
    /** CSS colour of the surface behind the field; the label uses it to cover the border. */
    labelBg?: string;
    /** Shown when nothing is chosen and there is no label. */
    placeholder?: string;
    /** Accessible name when no label is shown. */
    ariaLabel?: string;
    error?: string;
    disabled?: boolean;
    /** Keeps the button from acting while the choice itself stays usable. */
    actionDisabled?: boolean;
    actionVariant?: ButtonVariants["variant"];
    /** Icon of a second button at the start of the field; without it there is none. */
    startIcon?: Component;
    /** Names the start button, for screen readers and the tooltip. Required with `startIcon`. */
    startLabel?: string;
    /** Keeps the start button from acting while the choice itself stays usable. */
    startDisabled?: boolean;
    /** The hover colour of the start button. */
    startHover?: UiIconButtonHover;
    id?: string;
  }>(),
  { actionVariant: "secondary", startHover: "primary" },
);

const emit = defineEmits<{
  action: [];
  startAction: [];
}>();

const model = defineModel<string | null | undefined>();

const { fieldId, errorId, describedBy, labelStyle } = useLabelledField({
  id: () => props.id,
  error: () => props.error,
  labelBg: () => props.labelBg,
});

const open = ref(false);
const chosen = computed(() =>
  props.options.find((option) => option.value === model.value),
);

/** The list is as wide as the whole field, not only as its select part: Reka sizes it from the
 * trigger, so the group's width is measured and handed to the content. */
const group = ref<{ $el?: HTMLElement } | null>(null);
const groupWidth = ref(0);
let observer: ResizeObserver | null = null;

onMounted(() => {
  const element = group.value?.$el;
  if (!element) return;
  groupWidth.value = element.getBoundingClientRect().width;
  observer = new ResizeObserver(() => {
    groupWidth.value = element.getBoundingClientRect().width;
  });
  observer.observe(element);
});

onBeforeUnmount(() => {
  observer?.disconnect();
  observer = null;
});

const floated = computed(
  () =>
    open.value ||
    (model.value !== undefined && model.value !== null && model.value !== ""),
);
const labelClass = computed(() =>
  cn(
    floatingLabelBase,
    floated.value
      ? [
          "top-0 left-2 -translate-y-1/2 text-xs font-medium",
          open.value ? "text-primary" : "text-foreground",
        ]
      : [floatingLabelRestSingle, "left-2", "text-muted-foreground"],
    props.error && "text-destructive",
  ),
);
</script>
