# Implementation Plan: Extensions adopt the design system

**Branch**: `024-design-system-extensions` | **Date**: 2026-12-10 | **Spec**: [spec.md](spec.md)

**Input**: Feature specification from `specs/024-design-system-extensions/spec.md`

## Summary

Twelve extensions take over the vault's colours and the layer's names. A foundation pull request adds the repository-wide
`check:design` with one transitional exception per app; then one pull request per extension raises its SDK to 6.4, removes
its fixed `--primary` (not the four games), renames the old neutral classes by meaning, replaces colour literals and
palette classes by tokens or listed content exceptions, and deletes its transitional entry. A last pull request removes the
global SDK override. No change to the vault, the SDK or the layer's theme values.

## Technical Context

**Language/Version**: TypeScript, Vue 3, Nuxt (static preset) per app; Vite and Vue for haex-pass-browser; Node 22

**Primary Dependencies**: `packages/haex-ui` (layer, 0.4.0, extended by 11 apps), `@haex-space/vault-sdk` 6.4.0, Tailwind 4

**Storage**: N/A

**Testing**: per app `vitest run` where the app has it (haex-game-unicorn has none: `nuxt build` and
`vue-tsc --noEmit` from `extension-build.yml` are their gate), the layer's check at the root, screenshots by eye

**Target Platform**: the vault's extension webview (desktop, Android); haex-pass-browser in Chromium and Firefox

**Project Type**: pnpm monorepo of apps (`apps/*`) and one shared layer (`packages/haex-ui`)

**Performance Goals**: colours of a running app change within 1 s of the vault's change (SC-001; the layer's plugin does it)

**Constraints**: one pull request per extension; each app releases on its own; no squash merge; no change outside `apps/`,
the root config and one workflow except the layer if a rule blocks (spec assumption)

**Scale/Scope**: 11 apps (haex-files removed), 710 files scanned, 850 findings today (R-baseline in research.md)

## Constitution Check

The Spec Kit constitution of this repository is an unfilled template; the binding rules are the spaex constitution.

| Rule | Status |
|---|---|
| Changes only in a repository-local worktree on a topic branch | yes: `.worktrees/024-design-system-extensions`; each app pull request gets its own worktree |
| Behaviour changes come with tests that can fail | yes: the root check is the test of the rename (seen failing on a planted `bg-accent`, then passing); per-app unit tests stay green |
| Conventional Commits; no squash merge; pull request for `main` | yes |
| No agent self-reference in commits and artifacts | yes |
| No local absolute paths; cross-repo references pinned to a full commit | yes: the vault's design doc and specs are cited with the commit ids in the spec |
| Keep a change self-contained and reviewable | yes: one app per pull request; the foundation and the cleanup are their own |
| Report what was run and what was skipped | each pull request body lists the checks, the screenshots and what was not done |

No violations. **Post-design re-check**: unchanged.

## Project Structure

### Documentation (this feature)

```text
specs/024-design-system-extensions/
├── plan.md
├── research.md
├── data-model.md
├── quickstart.md
├── contracts/
│   ├── root-check.md
│   └── migration-recipe.md
└── tasks.md            (by /speckit-tasks)
```

### Source Code (repository root)

```text
design-check.config.json           (new: include apps/**, migration true, transitional exceptions)
package.json                        (root: script check:design; the global SDK override removed in the last pull request)
.github/workflows/design-check.yml  (new)
apps/<app>/
├── package.json                    (SDK ^6.4.0 and the app's own override key)
├── app/assets/css/tailwind.css     (fixed --primary block removed, except games)
└── app/**, src/**                  (renamed classes, tokens in place of literals)
apps/haex-pass-browser/src/styles/main.css   (imports the layer's theme.css)
```

**Structure Decision**: no new packages; the layer stays as it is.

## Reuse

| Need | Existing building block | Decision |
|---|---|---|
| Finding colour literals, palette classes and old names | the layer's `scripts/check-design.js` and its config format | reuse; only a root config and a root script are added |
| Applying the vault's colours in an app | the layer's `plugins/apply-host-tokens.client.ts`, active through `extends` | reuse; apps need the SDK that carries the tokens |
| The neutral and brand tokens | `packages/haex-ui/assets/css/theme.css` (already imported by every Nuxt app) | reuse; nothing is copied |
| Exception handling with reasons | the layer's check (`exceptions` with `reason`, unused ones are reported) | reuse |
| Per-package SDK override | the pattern of haex-mail and haex-pass-browser in root `pnpm.overrides` | reuse |

New code is limited to the config, one script entry and one workflow; the rest is edits to existing app files.

## UI Building Blocks

No new components. Existing building blocks stay: the layer's `Ui*` and `Shadcn*` components and its tokens (`primary`,
`secondary`, `tertiary`, `muted`, `hover`, `sidebar-hover`, the foregrounds). Where an app has its own control that used an
old neutral name, it keeps the control and gets the layer's token name. A part that had a literal colour as UI colour
becomes the nearest token by meaning (`DESIGN.md`: roles, status colours kept apart from brand); a part whose colour is the
app's content keeps the literal under an exception.

## Complexity Tracking

None.
