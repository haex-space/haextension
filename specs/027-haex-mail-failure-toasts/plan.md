# Implementation Plan: haex-mail — failures are shown

**Branch**: `feat/mail-error-toasts` | **Date**: 2026-12-25 | **Spec**: [spec.md](./spec.md)

## Summary

One composable, `useFailureToast`, replaces the console-only handling of failures nobody waits for. It words the failure, names the account and shows a toast unless the same text showed in the last ten minutes. A plugin sends unhandled errors through it.

## Constitution Check

No new dependency, no migration. Tests cover the repeat guard, the composable and the reports of the rules.

## UI Building Blocks

- **Reused as it is**: the toast of the layer (`ShadcnSonnerToaster`), through `vue-sonner` as everywhere in haex-mail.
- **Extended**: none. **New**: none.

## Reuse

- **Reused as it is**: `getErrorMessage` (`apps/haex-mail/app/lib/utils.ts`); `skipped` of `planActions` (`lib/rules.ts`), which nothing read so far.
- **New**: `createRepeatGuard` (`lib/repeatGuard.ts`). Looked at `createAlertOnce`: it is armed again by a success per account and has no time, while a background failure has no success to clear it. `useFailureToast` (`composables/`).
