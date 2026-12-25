# Implementation Plan: haex-mail — preview of what a rule matches

**Branch**: `feat/mail-rule-preview` | **Date**: 2026-12-25 | **Spec**: [spec.md](./spec.md)

## Summary

The rule dialog reads the 50 newest cached INBOX messages of the covered accounts once per account choice and counts the matches with `matchesRule` in a computed value. The sideways overflow is fixed where it starts: the root of `UiInput` may shrink in a flex row.

## Technical Context

**Language/Version**: TypeScript (strict), Vue 3, Nuxt

**Primary Dependencies**: those of haex-mail; none added

**Storage**: existing `messages` table, read only; no migration

**Testing**: vitest (haex-mail), node test runner and vitest (haex-ui), a browser check of the layout

**Constraints**: no request to the mail server; hand-written files stay under 500 lines

## Constitution Check

- Worktree, topic branch, pull request: met.
- No new dependency, no speculative abstraction: met.
- Behaviour change comes with a test: counting is a pure function in `lib/rules.ts`.
- `DESIGN.md`: the layer's document (`packages/haex-ui/DESIGN.md`) applies; there is none at the repository root.

## Decisions

- **Cached messages, not a fetch**: immediate and free of side effects. A fetch per account would delay the dialog for a hint.
- **50 messages over all covered accounts**: matches what one normal refresh looks at. For "all accounts" they are the 50 newest overall.
- **Fix in `UiInput`, not in the dialog**: the default minimum width of a flex item keeps the field at its native width, for every caller that puts it in a row.

## UI Building Blocks

- **Reused as it is**: `UiDrawerModal`, `UiButton`, `ShadcnSelect`; quiet text (`text-xs text-muted-foreground`) as for the other hints of the dialog.
- **Extended**: `UiInput` (`packages/haex-ui/components/ui/input/index.vue`): its root may shrink below the native width of the field.
- **New**: none.

## Reuse

- **Reused as it is**: `formatAddressList` (`apps/haex-mail/app/lib/address.ts`), through `matchesRule`.
- **Extended**: `matchesRule` (`apps/haex-mail/app/lib/rules.ts`): takes only the fields it reads, so an unsaved rule fits; callers do not change. `useMailRules` (`apps/haex-mail/app/stores/mail/rules.ts`): also reads the newest cached INBOX messages, next to its `INBOX` constant.
- **New**: `countMatches` in `apps/haex-mail/app/lib/rules.ts`. Looked at `planActions` (needs targets and actions) and `matchesLocally` in `lib/messageQuery.ts` (the search of the agent tools, other semantics).

## Project Structure

```text
apps/haex-mail/app/
├── lib/rules.ts, rules.test.ts
├── stores/mail.ts, stores/mail/rules.ts
└── components/RuleDialog.vue
packages/haex-ui/components/ui/input/index.vue
```
