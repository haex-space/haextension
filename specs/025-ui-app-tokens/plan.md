# Implementation Plan: Apps may have their own colours

## Summary

Documentation plus two small component changes. Overriding tokens already works: the check takes `themeFile`, and
`bindHostTokens` only sets the tokens a host sends. No change to either.

## Reuse

- **Reused as it is**: `check-design.js`, `bindHostTokens`, `theme.css`.
- **Extended**: dialog `Content`/`ScrollContent` and `SheetContent` by `closeLabel`; `DESIGN.md`, `README.md`.
- **New**: `components/shadcn/accordion/` (no existing component opens one of several sections; `collapsible` holds one region).

## UI Building Blocks

- **Extended**: dialog and sheet content.
- **New**: accordion, listed in `DESIGN.md` section 4.

## Constitution Check

Worktree and PR; `DESIGN.md` change needs a human; release tag only with approval. No violations.
