# Research: Extensions adopt the design system (spec 024)

Measured on 2026-12-10 in this worktree (`main` at `e66b7e8`): the layer's check in migration mode over `apps/**`
with an empty exception list: 745 files, 859 findings (521 `colour-literal`, 275 `old-neutral`, 63 `palette-class`).

## R1. The check at the repository root, green at every step

**Decision**: A root `design-check.config.json` (`themeFile: packages/haex-ui/assets/css/theme.css`,
`include: ["apps/**"]`, `migration: true`) and a root script `check:design` that runs
`node packages/haex-ui/scripts/check-design.js`. It starts with one transitional exception per app that is not yet
migrated (`apps/<name>/**`, all four rules, reason "not migrated yet, spec 024"); each app's pull request deletes its own
entry, so the check is green after every merge and the last pull request leaves no transitional entry.
**Rationale**: one pull request per extension (FR-009) needs a gate that does not turn red for the apps still waiting.
The layer's check already supports path exceptions with a mandatory reason and reports exceptions that match no file, so
a stale entry cannot stay after its app is migrated and its files are gone.
**Alternatives**: run the check per app with its own config (eleven configs to keep in step; rejected); keep the check
red until the end (blocks CI; rejected); `migration: false` at the root (would not find the old neutral names, the
largest part of the work; rejected).

## R2. Where the check runs in CI

**Decision**: a new small workflow `design-check.yml` (paths `apps/**`, `packages/haex-ui/**`, the config and the
workflow itself; Node 22 runs the check directly, without installing dependencies), next to `ui-ci.yml`. **Rationale**: `ui-ci.yml` only triggers on the
layer's paths, and `extension-build.yml` builds per extension from a changed-path matrix; the check spans all apps and is
fast (about 1 s). **Alternative**: a step in `extension-build.yml`'s matrix (runs the whole check once per extension).

## R3. SDK versions

**Finding**: the apps declare `@haex-space/vault-sdk` `^4.x` but the root `pnpm.overrides` forces `5.4.2` for every app
except haex-mail (`^6.3.0`) and haex-pass-browser (`^6.0.0`), which have their own override keys. The colours reach an app
only from vault-sdk 6.2.0 (`ApplicationContext.tokens`, vault-sdk v6.2.0). The only breaking change between 5.x and 6.x is
the contacts type rename (`ContactHolzi*` to `ContactHaexVault*`, v6.0.0); no file under `apps/` or `packages/` uses the
old names.
**Correction (pilot haex-files, #219, merged 2026-12-13; the app is removed afterwards, #222)**: the bump is not free of breaking changes. SDK 6 lists WebDAV and SFTP storages
(`StorageBackendInfo = S3BackendInfo | FolderBackendInfo`, vault-sdk #67, a minor release), so code that reads `bucket`
without checking `type` no longer type-checks; haex-files had three such places. The check is `vue-tsc --noEmit` right after
the bump.
**Decision**: each migration pull request of an app below 6.2.0 sets its dependency to `^6.4.0` and adds its own override key
(`<app>>@haex-space/vault-sdk`) as haex-mail and haex-pass-browser already do; the last pull request removes the global
`5.4.2` override. **Rationale**: a global bump would change all eleven apps in one pull request (FR-009, FR-010).

## R4. The rename by meaning

The layer's own message and `DESIGN.md` give the rule: a neutral surface becomes `muted` or `hover` (`sidebar-hover` in a
sidebar); a brand use keeps `secondary`. Spec 115 in the vault applied it to the host: `bg-accent` was a hover or selected
state in every place, so `bg-accent` becomes `bg-hover`, `hover:bg-accent` becomes `hover:bg-hover`,
`text-accent-foreground` becomes `text-hover-foreground`. Old neutral `bg-secondary` (a chip, a code background) becomes
`bg-muted`. See `contracts/migration-recipe.md` for the table; a use that meant a brand colour is decided per place.

## R5. Fixed `--primary` overrides and other local token overrides

Besides `--primary`, apps override neutrals of the layer in their own stylesheet (haex-files: `--background`, `--sidebar`,
`--foreground`, `--card`, `--popover`, pure neutrals against the layer's cool-tinted ones). They are colour-literal findings
and hide the layer's defaults; they are removed with the `--primary` block, and the pull request names the change of the
default look.

Ten stylesheets set `--primary`: pass-browser, notes, image, mail, tetris, code, game-unicorn, puzzle, draw, doom. They
sit in the app's own `tailwind.css` (the layer's `theme.css` is imported there already, so the layer's values are present).
**Decision**: the six non-game apps (notes, image, mail, code, draw, pass-browser) delete the `:root`/`.dark` block; the
four games keep theirs, with an exception entry and a reason (FR-011). **Note**: the visible effect for a non-game app is
that its default primary changes from its own hue to the layer's Sky; that is the intent of the design (FR-006 names the
places).

## R6. `haex-pass-browser`

A Vite and Vue browser extension (popup, options, onboarding, content scripts), not a Nuxt app, outside the vault's
window, so the layer's Nuxt plugin and the vault's context do not apply. **Decision**: it imports the layer's `theme.css`
in `src/styles/main.css` in place of its own variable blocks, uses the layer's default colours, passes the check, and
follows no live colours (answered in the clarification of 2026-12-10). The static theme still has to work in the content
scripts' injected UI if any; checked per surface in its pull request.

## R7. Content colours

Game palettes, the drawing palette and image tools are content. **Decision**: a literal that is content stays and gets an
exception entry on the narrowest path that covers it (a file or a folder, rules `colour-literal` only unless another rule
is needed) with a one-line reason. A colour that is a UI colour (a button, a border, a selected state) becomes a token even
in these apps. The split per file is made in each app's pull request and reviewed there.

## R8. Verification of "unchanged" and "follows the user"

No automated visual regression exists in this repository and none is added (spec assumption). Per app: screenshots of the
main screens before and after, default appearance, light and dark, attached to the pull request; and a live check in the
vault: load the built app, change primary, secondary, tertiary and a tint in the vault's appearance settings and read the
app's parts. The way to load a built extension into a development vault is [to be confirmed in the first app's pull
request and written into `quickstart.md`].

## R9. Order of the pull requests

Foundation (#218) and the pilot haex-files (#219) are merged; haex-files is removed (#222), so eleven apps remain. The
new pilot is **haex-mail** (54 findings: 26 literals, 9 old neutral names, 19 palette classes; a fixed `--primary`; SDK
already 6.3.0, no bump). It is the app the owner uses and can load in a vault, so the live check and the before/after
screenshots can be done there. Caution: four worktrees of haex-mail are open (`022-b-drafts`, `022-haex-mail-drafts`,
`haex-mail-context-rule`, `haex-mail-openers`); the migration touches many of its files, so the pull request is rebased on
`main` right before it is opened and the open branches are told. Then haex-calendar (22, 1), haex-image (37), haex-code
(130), haex-draw (148), haex-notes (181; one worktree `haex-notes-nth-root` open); the games haex-game-unicorn (3),
haex-puzzle (9), haex-tetris (23), haex-doom (112); haex-pass-browser (130, new theme adoption) last; cleanup (global
override, no transitional entry left).
