# Feature Specification: `v-model` modifiers on the layer's input

**Feature Branch**: `028-ui-input-modifiers` · **Created**: 2026-12-25

`v-model.lazy`, `.number` and `.trim` on `ShadcnInput` are silently ignored. zvg-immo's search filters use `.lazy.number`.

## Requirements

- **FR-001**: The input MUST apply the three modifiers; with `.number` an emptied field is `null`.
- **FR-002**: Without a modifier nothing may change.

- **FR-003**: Button MUST offer `plain` without colours and size `none` without height or padding, for zvg-immo's rows, sort headers and tiles.

## Plan

Also add the variant and size to `button/index.ts`, with a line in `DESIGN.md`. Extend `components/shadcn/input/Input.vue`; a component test covers each modifier. No new building block. Release 0.5.1 after merge, with approval.
