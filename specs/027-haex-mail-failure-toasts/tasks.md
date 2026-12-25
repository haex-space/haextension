# Tasks: haex-mail — failures are shown

**Input**: [spec.md](./spec.md), [plan.md](./plan.md). Paths are below apps/haex-mail/app.

## Phase 1: Foundation

- [x] T001 `createRepeatGuard` with tests in lib/repeatGuard.ts
- [x] T002 `useFailureToast` with tests in composables/useFailureToast.ts, texts in locales/de.json and locales/en.json

## Phase 2: User Story 1 (P1)

- [x] T003 [US1] Report failed runs and missing targets in stores/mail/rules.ts, with tests
- [x] T004 [US1] Show the reason of a move that is tried again in stores/mail/outbox.ts

## Phase 3: User Story 2 (P2)

- [x] T005 [US2] Report failures in stores/mail (sync, watch, mailboxes, message), stores/accounts.ts, composables/useMessageAttachments.ts, components/RuleDialog.vue and plugins/openers.client.ts
- [x] T006 [US2] Report unhandled errors in plugins/unexpected-errors.client.ts

## Phase 4: Checks

- [x] T007 Tests, type check, lint, design check and build
