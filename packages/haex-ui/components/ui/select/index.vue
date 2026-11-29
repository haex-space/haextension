<template>
  <div :class="cn('w-full', props.class)" :style="labelStyle">
    <!-- The label centres on the trigger, so it must not share a box with the error text below -->
    <div class="relative">
      <ShadcnSelect
        v-model="model"
        :disabled="disabled"
        @update:open="open = $event"
      >
        <ShadcnSelectTrigger
          :id="fieldId"
          :class="[
            'transition-[color,box-shadow] focus:border-primary focus:ring-primary/80 focus:ring-[3px] data-[state=open]:border-primary',
            error ? 'border-destructive' : '',
          ]"
          :aria-invalid="error ? 'true' : undefined"
          :aria-describedby="describedBy"
          :aria-label="label ? undefined : ariaLabel"
        >
          <ShadcnSelectValue :placeholder="label ? '' : placeholder" />
        </ShadcnSelectTrigger>
        <ShadcnSelectContent>
          <ShadcnSelectItem
            v-for="option in options"
            :key="option.value"
            :value="option.value"
            :disabled="option.disabled"
          >
            {{ option.label }}
          </ShadcnSelectItem>
        </ShadcnSelectContent>
      </ShadcnSelect>

      <label
        v-if="label"
        :for="fieldId"
        :class="labelClass"
        data-slot="floating-label"
      >
        {{ label }}
      </label>
    </div>

    <p v-if="error" :id="errorId" class="mt-1 px-1 text-xs text-destructive" role="alert">
      {{ error }}
    </p>
  </div>
</template>

<script setup lang="ts">
import type { HTMLAttributes } from "vue";
import { cn } from "@/lib/utils";
import { floatingLabelBase, floatingLabelRestSingle } from "../../../lib/floating-label";
import { useLabelledField } from "../../../lib/useLabelledField";

export type UiSelectOption = {
  value: string;
  label: string;
  disabled?: boolean;
};

const props = defineProps<{
  options: UiSelectOption[];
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
  id?: string;
}>();

const model = defineModel<string | null | undefined>();

const { fieldId, errorId, describedBy, labelStyle } = useLabelledField({
  id: () => props.id,
  error: () => props.error,
  labelBg: () => props.labelBg,
});

const open = ref(false);
const floated = computed(
  () => open.value || (model.value !== undefined && model.value !== null && model.value !== ""),
);
const labelClass = computed(() =>
  cn(
    floatingLabelBase,
    floated.value
      ? ["top-0 left-2 -translate-y-1/2 text-xs font-medium", open.value ? "text-primary" : "text-foreground"]
      : [floatingLabelRestSingle, "left-2", "text-muted-foreground"],
    props.error && "text-destructive",
  ),
);
</script>
