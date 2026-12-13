# Tasks: Extensions adopt the design system

**Input**: Design documents from `specs/024-design-system-extensions/`
**Prerequisites**: plan.md, spec.md, research.md, contracts/

Tests: the root check is the test of the rename (US3); per app the existing tests, the build and `vue-tsc` stay green. No new visual-regression tooling (spec assumption). One pull request per extension (FR-009), each in its own worktree under `.worktrees/`; the foundation and the cleanup are pull requests of their own. Every `<app>` pull request follows `contracts/migration-recipe.md`.

## Phase 1: Foundation (pull request 0, blocks all app pull requests)

- [x] T001 [US3] Add the root `design-check.config.json` (`themeFile: packages/haex-ui/assets/css/theme.css`, `include: ["apps/**"]`, `migration: true`) with one transitional exception `apps/<app>/**` per app (12 entries, all rules, reason "not migrated yet (spec 024)") as in `contracts/root-check.md`.
- [x] T002 [US3] Add the root script `check:design` (`node packages/haex-ui/scripts/check-design.js`) to the root `package.json`; run it: 0 findings, 12 exceptions used.
- [x] T003 [US3] Seen failing: delete one transitional entry locally and confirm the app's findings are reported with file and line (for example 8 literals and 1 old name for haex-files); restore the entry. Record both outputs for the pull request.
- [x] T004 [US3] Add `.github/workflows/design-check.yml` (paths `apps/**`, `packages/haex-ui/**`, the config, the workflow; checkout, Node 22, `node packages/haex-ui/scripts/check-design.js`; no dependency install is needed).
- [x] T005 [US3] Open pull request 0 (`ci(design): add the repository-wide design check`); wait for CI; rebase-merge.

## Phase 2: One pull request per extension (US1, US2, US3)

Each app pull request starts after pull request 0 is merged and may run in parallel with the others, except that the root `package.json` (`pnpm.overrides`) and `design-check.config.json` are touched by all: rebase on `main` before opening. Order of merging (small first, so the recipe is proven): research.md R9.

### haex-files (done in #219, then removed from the repository in #222; no further work)

- [x] T006 [US2] [haex-files] Migrate by `contracts/migration-recipe.md` (steps 1 to 5): SDK `^6.4.0` with its own override key; local colour variable overrides (brand and neutral); 1 old neutral name(s); 8 literal(s) and 0 palette class(es) (counts of 2026-12-10); delete its transitional exception. Note: no fixed `--primary`; pilot of the recipe; no unit tests (build and `vue-tsc` are its gate). Files: `apps/haex-files/package.json`, `apps/haex-files/**`, root `package.json`, `design-check.config.json`.
- [x] T007 [US1] [haex-files] Verify: `pnpm check:design` 0 findings; `pnpm --filter haex-files build`, `run --if-present test`, `exec vue-tsc --noEmit` (for pass-browser: `build`, `lint`, `typecheck`, `test`); before/after screenshots of the main screens, default appearance, light and dark; live check in a vault (primary, secondary, tertiary, a tint follow within 1 s; an older vault shows the layer's defaults); open the pull request `refactor(haex-files): adopt the design system` with the checks, the named visual differences and what was not done; rebase-merge.

### haex-calendar

- [ ] T008 [US2] [haex-calendar] Migrate by `contracts/migration-recipe.md` (steps 1 to 5): SDK `^6.4.0` with its own override key; local colour variable overrides (brand and neutral); 1 old neutral name(s); 22 literal(s) and 0 palette class(es) (counts of 2026-12-10); delete its transitional exception. Note: no fixed `--primary`; the 22 literals are probably event colours (content) or UI colours: decide per file. Files: `apps/haex-calendar/package.json`, `apps/haex-calendar/**`, root `package.json`, `design-check.config.json`.
- [ ] T009 [US1] [haex-calendar] Verify: `pnpm check:design` 0 findings; `pnpm --filter haex-calendar build`, `run --if-present test`, `exec vue-tsc --noEmit` (for pass-browser: `build`, `lint`, `typecheck`, `test`); before/after screenshots of the main screens, default appearance, light and dark; live check in a vault (primary, secondary, tertiary, a tint follow within 1 s; an older vault shows the layer's defaults); open the pull request `refactor(haex-calendar): adopt the design system` with the checks, the named visual differences and what was not done; rebase-merge.

### haex-image

- [ ] T010 [US2] [haex-image] Migrate by `contracts/migration-recipe.md` (steps 1 to 5): SDK `^6.4.0` with its own override key; local colour variable overrides (brand and neutral); 23 old neutral name(s); 13 literal(s) and 1 palette class(es) (counts of 2026-12-10); delete its transitional exception. Note: fixed `--primary` and any other local token override go; image-tool colours that are content get an exception. Files: `apps/haex-image/package.json`, `apps/haex-image/**`, root `package.json`, `design-check.config.json`.
- [ ] T011 [US1] [haex-image] Verify: `pnpm check:design` 0 findings; `pnpm --filter haex-image build`, `run --if-present test`, `exec vue-tsc --noEmit` (for pass-browser: `build`, `lint`, `typecheck`, `test`); before/after screenshots of the main screens, default appearance, light and dark; live check in a vault (primary, secondary, tertiary, a tint follow within 1 s; an older vault shows the layer's defaults); open the pull request `refactor(haex-image): adopt the design system` with the checks, the named visual differences and what was not done; rebase-merge.

### haex-mail

- [ ] T012 [US2] [haex-mail] Migrate by `contracts/migration-recipe.md` (steps 1 to 5): SDK `^6.4.0` with its own override key; local colour variable overrides (brand and neutral); 9 old neutral name(s); 26 literal(s) and 19 palette class(es) (counts of 2026-12-10); delete its transitional exception. Note: fixed `--primary` and any other local token override go; SDK already `^6.3.0` (no bump, skip recipe step 1); the 19 palette classes are status colours: use the layer's status tokens. Files: `apps/haex-mail/package.json`, `apps/haex-mail/**`, root `package.json`, `design-check.config.json`.
- [ ] T013 [US1] [haex-mail] Verify: `pnpm check:design` 0 findings; `pnpm --filter haex-mail build`, `run --if-present test`, `exec vue-tsc --noEmit` (for pass-browser: `build`, `lint`, `typecheck`, `test`); before/after screenshots of the main screens, default appearance, light and dark; live check in a vault (primary, secondary, tertiary, a tint follow within 1 s; an older vault shows the layer's defaults); open the pull request `refactor(haex-mail): adopt the design system` with the checks, the named visual differences and what was not done; rebase-merge.

### haex-code

- [ ] T014 [US2] [haex-code] Migrate by `contracts/migration-recipe.md` (steps 1 to 5): SDK `^6.4.0` with its own override key; local colour variable overrides (brand and neutral); 52 old neutral name(s); 69 literal(s) and 9 palette class(es) (counts of 2026-12-10); delete its transitional exception. Note: fixed `--primary` and any other local token override go; editor theme colours that are content get an exception. Files: `apps/haex-code/package.json`, `apps/haex-code/**`, root `package.json`, `design-check.config.json`.
- [ ] T015 [US1] [haex-code] Verify: `pnpm check:design` 0 findings; `pnpm --filter haex-code build`, `run --if-present test`, `exec vue-tsc --noEmit` (for pass-browser: `build`, `lint`, `typecheck`, `test`); before/after screenshots of the main screens, default appearance, light and dark; live check in a vault (primary, secondary, tertiary, a tint follow within 1 s; an older vault shows the layer's defaults); open the pull request `refactor(haex-code): adopt the design system` with the checks, the named visual differences and what was not done; rebase-merge.

### haex-draw

- [ ] T016 [US2] [haex-draw] Migrate by `contracts/migration-recipe.md` (steps 1 to 5): SDK `^6.4.0` with its own override key; local colour variable overrides (brand and neutral); 89 old neutral name(s); 59 literal(s) and 0 palette class(es) (counts of 2026-12-10); delete its transitional exception. Note: fixed `--primary` and any other local token override go; the drawing palette is content (exception), the interface follows the user. Files: `apps/haex-draw/package.json`, `apps/haex-draw/**`, root `package.json`, `design-check.config.json`.
- [ ] T017 [US1] [haex-draw] Verify: `pnpm check:design` 0 findings; `pnpm --filter haex-draw build`, `run --if-present test`, `exec vue-tsc --noEmit` (for pass-browser: `build`, `lint`, `typecheck`, `test`); before/after screenshots of the main screens, default appearance, light and dark; live check in a vault (primary, secondary, tertiary, a tint follow within 1 s; an older vault shows the layer's defaults); open the pull request `refactor(haex-draw): adopt the design system` with the checks, the named visual differences and what was not done; rebase-merge.

### haex-notes

- [ ] T018 [US2] [haex-notes] Migrate by `contracts/migration-recipe.md` (steps 1 to 5): SDK `^6.4.0` with its own override key; local colour variable overrides (brand and neutral); 57 old neutral name(s); 119 literal(s) and 5 palette class(es) (counts of 2026-12-10); delete its transitional exception. Note: fixed `--primary` and any other local token override go; largest non-game app: split the pull request by commits per area if it grows past review size. Files: `apps/haex-notes/package.json`, `apps/haex-notes/**`, root `package.json`, `design-check.config.json`.
- [ ] T019 [US1] [haex-notes] Verify: `pnpm check:design` 0 findings; `pnpm --filter haex-notes build`, `run --if-present test`, `exec vue-tsc --noEmit` (for pass-browser: `build`, `lint`, `typecheck`, `test`); before/after screenshots of the main screens, default appearance, light and dark; live check in a vault (primary, secondary, tertiary, a tint follow within 1 s; an older vault shows the layer's defaults); open the pull request `refactor(haex-notes): adopt the design system` with the checks, the named visual differences and what was not done; rebase-merge.

### haex-game-unicorn

- [ ] T020 [US2] [haex-game-unicorn] Migrate by `contracts/migration-recipe.md` (steps 1 to 5): SDK `^6.4.0` with its own override key; local colour variable overrides (brand and neutral); 0 old neutral name(s); 3 literal(s) and 0 palette class(es) (counts of 2026-12-10); delete its transitional exception. Note: game: keeps its fixed `--primary` as a listed exception; no unit tests. Files: `apps/haex-game-unicorn/package.json`, `apps/haex-game-unicorn/**`, root `package.json`, `design-check.config.json`.
- [ ] T021 [US1] [haex-game-unicorn] Verify: `pnpm check:design` 0 findings; `pnpm --filter haex-game-unicorn build`, `run --if-present test`, `exec vue-tsc --noEmit` (for pass-browser: `build`, `lint`, `typecheck`, `test`); before/after screenshots of the main screens, default appearance, light and dark; live check in a vault (primary, secondary, tertiary, a tint follow within 1 s; an older vault shows the layer's defaults); open the pull request `refactor(haex-game-unicorn): adopt the design system` with the checks, the named visual differences and what was not done; rebase-merge.

### haex-puzzle

- [ ] T022 [US2] [haex-puzzle] Migrate by `contracts/migration-recipe.md` (steps 1 to 5): SDK `^6.4.0` with its own override key; local colour variable overrides (brand and neutral); 0 old neutral name(s); 9 literal(s) and 0 palette class(es) (counts of 2026-12-10); delete its transitional exception. Note: game: keeps its fixed `--primary` as a listed exception. Files: `apps/haex-puzzle/package.json`, `apps/haex-puzzle/**`, root `package.json`, `design-check.config.json`.
- [ ] T023 [US1] [haex-puzzle] Verify: `pnpm check:design` 0 findings; `pnpm --filter haex-puzzle build`, `run --if-present test`, `exec vue-tsc --noEmit` (for pass-browser: `build`, `lint`, `typecheck`, `test`); before/after screenshots of the main screens, default appearance, light and dark; live check in a vault (primary, secondary, tertiary, a tint follow within 1 s; an older vault shows the layer's defaults); open the pull request `refactor(haex-puzzle): adopt the design system` with the checks, the named visual differences and what was not done; rebase-merge.

### haex-tetris

- [ ] T024 [US2] [haex-tetris] Migrate by `contracts/migration-recipe.md` (steps 1 to 5): SDK `^6.4.0` with its own override key; local colour variable overrides (brand and neutral); 0 old neutral name(s); 23 literal(s) and 0 palette class(es) (counts of 2026-12-10); delete its transitional exception. Note: game: keeps its fixed `--primary` and the piece colours as listed exceptions. Files: `apps/haex-tetris/package.json`, `apps/haex-tetris/**`, root `package.json`, `design-check.config.json`.
- [ ] T025 [US1] [haex-tetris] Verify: `pnpm check:design` 0 findings; `pnpm --filter haex-tetris build`, `run --if-present test`, `exec vue-tsc --noEmit` (for pass-browser: `build`, `lint`, `typecheck`, `test`); before/after screenshots of the main screens, default appearance, light and dark; live check in a vault (primary, secondary, tertiary, a tint follow within 1 s; an older vault shows the layer's defaults); open the pull request `refactor(haex-tetris): adopt the design system` with the checks, the named visual differences and what was not done; rebase-merge.

### haex-doom

- [ ] T026 [US2] [haex-doom] Migrate by `contracts/migration-recipe.md` (steps 1 to 5): SDK `^6.4.0` with its own override key; local colour variable overrides (brand and neutral); 8 old neutral name(s); 104 literal(s) and 0 palette class(es) (counts of 2026-12-10); delete its transitional exception. Note: game: keeps `doom-theme.css` (`--primary: var(--doom-blood)`) as a listed exception; engine colours are content. Files: `apps/haex-doom/package.json`, `apps/haex-doom/**`, root `package.json`, `design-check.config.json`.
- [ ] T027 [US1] [haex-doom] Verify: `pnpm check:design` 0 findings; `pnpm --filter haex-doom build`, `run --if-present test`, `exec vue-tsc --noEmit` (for pass-browser: `build`, `lint`, `typecheck`, `test`); before/after screenshots of the main screens, default appearance, light and dark; live check in a vault (primary, secondary, tertiary, a tint follow within 1 s; an older vault shows the layer's defaults); open the pull request `refactor(haex-doom): adopt the design system` with the checks, the named visual differences and what was not done; rebase-merge.

### haex-pass-browser

- [ ] T028 [US2] [haex-pass-browser] Migrate by `contracts/migration-recipe.md` (steps 1 to 5): SDK `^6.4.0` with its own override key; local colour variable overrides (brand and neutral); 35 old neutral name(s); 66 literal(s) and 29 palette class(es) (counts of 2026-12-10); delete its transitional exception. Note: browser extension (Vite, no Nuxt; SDK already `^6.0.0`, no bump, skip recipe step 1): import the layer's `theme.css` in `src/styles/main.css`, drop its own variable blocks, static colours; check the popup, options, onboarding and content-script UI in Chromium and Firefox. Files: `apps/haex-pass-browser/package.json`, `apps/haex-pass-browser/**`, root `package.json`, `design-check.config.json`.
- [ ] T029 [US1] [haex-pass-browser] Verify: `pnpm check:design` 0 findings; `pnpm --filter haex-pass-browser build`, `run --if-present test`, `exec vue-tsc --noEmit` (for pass-browser: `build`, `lint`, `typecheck`, `test`); before/after screenshots of the main screens, default appearance, light and dark; live check in a vault (primary, secondary, tertiary, a tint follow within 1 s; an older vault shows the layer's defaults); open the pull request `refactor(haex-pass-browser): adopt the design system` with the checks, the named visual differences and what was not done; rebase-merge.

## Phase 3: Cleanup

- [ ] T030 [US3] Remove the global `"@haex-space/vault-sdk": "5.4.2"` entry from the root `pnpm.overrides` once every app has its own key; update the lockfile; confirm all apps build.
- [ ] T031 [US3] Confirm `design-check.config.json` holds no transitional entry and every remaining exception has a reason and a path narrower than a whole app (a game's fixed `--primary` file is allowed); `pnpm check:design`: 0 findings.
- [ ] T032 [US3] Pull request `chore(design): remove the global SDK override and finish spec 024`; rebase-merge.

## Phase 4: Polish

- [ ] T033 Tick `Rollout` step 4 as done in the vault's design document (a pull request in haex-space/haex-vault) and note the result (findings 859 to 0, exceptions listed).
- [ ] T034 Add a short "Design check" note to the root `README.md`: what `pnpm check:design` does, how to add a content exception with its reason.

## Dependencies

- Phase 1 blocks Phase 2. Within Phase 2 the apps are independent (parallel); merge in the order of research.md R9.
- Phase 3 starts when all eleven remaining app pull requests are merged. Phase 4 after Phase 3.
- Within an app: migrate before verify.

## Implementation Strategy

Pilot: haex-mail (haex-files was the first pilot and is removed instead), to prove the live check and the screenshots; fix the recipe if it needs it before the big apps. Then the other business apps, the games, pass-browser. Stop and report after the pilot.
