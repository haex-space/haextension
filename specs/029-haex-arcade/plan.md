# Implementation Plan: haex-arcade

**Branch**: `docs/029-haex-arcade` | **Date**: 2026-12-26 | **Spec**: [spec.md](spec.md)

## Summary

A new extension `apps/haex-arcade` plays arcade games from a folder of the person. The emulator is MAME 2003-Plus, built by us and joined with a small player of our own instead of RetroArch, whose licence probably does not fit the core's. This combination was built and measured in haex-vault on Linux: 60 frames per second, sound without gaps, start in a quarter of a second ([research.md](research.md) R-1). haex-vault itself is not changed; the SDK gets the reading of large files that haex-vault already offers.

## Technical Context

**Language/Version**: TypeScript, Vue 3 / Nuxt 4 as in the other extensions; C for the player

**Primary Dependencies**: `packages/haex-ui`, `@haex-space/vault-sdk` (first version with `openStream`), Drizzle for the schema; MAME 2003-Plus at a pinned commit; Emscripten 6.0.12 in the pinned container of haex-doom. No new npm package.

**Storage**: extension tables, synced and device-local ([data-model.md](data-model.md))

**Testing**: Vitest; an engine test in Node; by hand with [quickstart.md](quickstart.md)

**Target Platform**: haex-vault on Linux, Windows, macOS; on phones only a notice

**Project Type**: haex-vault extension

**Performance Goals**: SC-001 to SC-004

**Constraints**: 25 MiB per file and 64 MiB per bundle; no `SharedArrayBuffer`; 16 open streams

**Scale/Scope**: 6,218 known games, folders with 1,000 files, three views (list, game, controls)

## Constitution Check

The Spec Kit constitution of this repository is an unfilled template; the binding rules are the spaex constitution.

| Rule | Status |
|---|---|
| Repository-local worktree, topic branch, pull request for `main`, no squash | yes, one per slice |
| Tests that can fail, in files of their own | yes; the engine test runs in CI without a ROM |
| Files up to about 500 lines, one reason to change | yes, see the structure below |
| Extend before building anew; graphify consulted | yes, see Reuse |
| No secrets, no local absolute paths, references to other repositories pinned | yes; the core and the haex-vault contract are pinned to full commits |
| `DESIGN.md` | There is none at the repository root, but the rule asks for one before UI work. T068 adds a short one that extends `packages/haex-ui/DESIGN.md`. Changes to both in slices B and C are reviewed and merged by a person |
| No agent self-reference | yes |

No violations. **Re-check after the design**: unchanged.

## Reuse

- **Reused as it is**: `bindHostTokens` and the token plugin of `packages/haex-ui`; the SDK's `selectFolder`, `readDir`, `database`; the release script (`scripts/release.js`) and `extension-build.yml`.
- **Extended**: `useFullscreen`, `useInputMode` (`apps/haex-doom/app/composables/`) and `unlockAudio` (`apps/haex-doom/app/lib/audioUnlock.ts`) move to `packages/haex-ui`, and haex-doom uses them from there. haex-doom is GPL-2.0 and the layer ISC, so the copyright holder has to agree to the move. The SDK's filesystem API gains the stream functions.
- **New**:
  - `apps/haex-arcade/engine/`: player, export of the game table, build script. Pattern: `apps/haex-doom/engine/build.sh`.
  - `apps/haex-arcade/app/lib/`: library, layout, input, messages. Looked at `gamepadMapping.ts` (tied to DOOM's axes) and `saveStore.ts` (tied to DOOM's save files).
  - `packages/haex-ui/composables/useController.ts`: menus and dialogs by gamepad, the same in haex-vault and every extension; `apps/haex-arcade/app/composables/useMenus.ts` only says what is open.

No source text is copied from haex-doom (research R-2).

## UI Building Blocks

- **Reused as it is**: `UiButton`, `UiInput`, `UiProgress`, `ShadcnDialog`, `ShadcnAlertDialog`, `ShadcnAlert`, `ShadcnBadge`, `ShadcnScrollArea`, `ShadcnSlider`, `ShadcnTabs`, `ShadcnSkeleton`, `ShadcnSonnerToaster`.
- **Extended**: none.
- **New**, in `packages/haex-ui` and its `DESIGN.md` before the app uses them: `UiKeyHint` (symbol of a key or gamepad button with its meaning; nothing in the layer shows keys) and `UiScreenKeyboard` (choosing letters without a keyboard; `ShadcnCommand` and `UiInput` need one).

The app uses the layer's look, not a palette of its own. Black around the game picture is the only colour of its own and becomes an exception with a reason in `design-check.config.json`.

## Project Structure

```text
apps/haex-arcade/
├── LICENSE                       # MIT, own code; names the engine's licence
├── haextension/manifest.json     # no file permission in advance
├── engine/
│   ├── build.sh, player.c, games.c
│   └── test/engine.test.mjs
├── public/engine/                # built, not committed
├── public/licenses/              # core licence and notices
└── app/
    ├── pages/index.vue
    ├── components/arcade/        # GameList, GameView, PauseMenu, StartProblem, LeftOutFiles, HintBar,
    │                             # StateSlots, ContinueDialog, ControlsPage, PadSetup, AboutDialog
    ├── composables/              # useEngine, useGamepads, useMenus, useHostLocale
    ├── stores/                   # haexvault, library, plays, states, gameData, settings
    ├── lib/engine/               # loading, loop, sound, messages
    ├── lib/                      # library, layout, input, combinations, pad, navigation, search, states, settings (each with its test)
    └── database/
packages/haex-ui/
├── composables/                  # useFullscreen, useInputMode (moved)
├── lib/audioUnlock.ts            # moved
└── components/ui/                # key-hint, screen-keyboard (new)
```

## Delivery

Each slice is a pull request of its own and leaves `main` working. Nothing is released before the last step.

| Slice | Content | Done when |
|---|---|---|
| SDK | `openStream` and the other stream functions (haex-vault spec 109, T039 and T040), in `haex-space/vault-sdk`, then its release | an extension reads a file above 16 MiB |
| A | Engine: build script, player, game table, engine test | the engine test passes in CI, and with Gridlee on a desktop |
| B | US1: folder, list, playing with the keyboard, sound, full screen, pausing, messages for faulty files, about dialog, notice on phones. Includes the move into the layer and `UiKeyHint` | quickstart 1, 2, 3, 5, 11, 12, and 13 without the save message |
| C | US2 and US3: search, recent games, left-out files; gamepads, combinations, menus by gamepad, set-up of unknown gamepads. Includes `UiScreenKeyboard` | quickstart 4, 7, 14, and 6 without saving and settings |
| D | US4: slots, automatic state, high scores, sync | quickstart 8, 9, 13, 15, and saving in 6 |
| E | US5: controls page, for all games and for one | quickstart 10, and 6 complete |
| Release | Windows and macOS by hand, a large game, the operator's agreement to the licence reading | quickstart complete, FR-031 |

A and the SDK slice do not depend on each other. C needs B; D and E need C.

## Risks

- **Speed of demanding games** is unknown; only Gridlee was measured, which needs about a sixtieth of one processor core's time. If a game is too slow, the emulation moves to a worker (R-4).
- **Windows and macOS** use other web engines than Linux. The trial has not run there. Slice B is therefore tried on both before C starts, if the devices are at hand.
- **Sound and full screen by gamepad alone**: browsers allow both only after an action of the person, and whether a gamepad press counts was not tried. Slice B tries it on each system at hand; the fallback is one key press.
- **Build time**: the core took 170 s with three processes. haex-doom's build already runs the same way in CI; if it exceeds ten minutes there, the engine is cached by its stamp.
- **Licence**: the reading in R-2 is technical. If the operator does not agree, the extension stays unreleased and can only be used privately.

## Complexity Tracking

None.
