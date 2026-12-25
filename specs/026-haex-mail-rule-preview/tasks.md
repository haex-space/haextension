# Tasks: haex-mail — preview of what a rule matches

**Input**: [spec.md](./spec.md), [plan.md](./plan.md)

## Phase 1: User Story 1 - See whether a rule matches anything (P1)

**Independent Test**: the number in the dialog follows the conditions and the account.

- [x] T001 [US1] Tests for `countMatches` in apps/haex-mail/app/lib/rules.test.ts: all conditions, account, empty text, no messages
- [x] T002 [US1] Narrow the parameter of `matchesRule` and add `countMatches` in apps/haex-mail/app/lib/rules.ts
- [x] T003 [US1] Read the newest cached INBOX messages in apps/haex-mail/app/stores/mail/rules.ts and expose it in apps/haex-mail/app/stores/mail.ts
- [x] T004 [US1] Show the number below the conditions in apps/haex-mail/app/components/RuleDialog.vue (German and English)

## Phase 2: User Story 2 - A dialog that fits (P2)

**Independent Test**: no horizontal scrollbar at 360 px and 1280 px.

- [x] T005 [P] [US2] Let the root of `UiInput` shrink in packages/haex-ui/components/ui/input/index.vue
- [x] T008 [US2] Give the condition text its own line on a phone in apps/haex-mail/app/components/RuleDialog.vue, and let the intended dialog width take effect in RulesSection.vue and MessageList.vue

## Phase 3: Checks

- [x] T006 Run the tests of haex-mail and haex-ui, the type check and `pnpm check:design`
- [x] T007 Open the dialog in a browser at both widths: number, account change, no sideways overflow

## Dependencies

T001 → T002 → T003 → T004. T005 and T008 are independent. T006 and T007 come last.
