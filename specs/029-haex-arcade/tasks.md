---

description: "Task list for haex-arcade"
---

# Tasks: haex-arcade

**Input**: Design documents from `specs/029-haex-arcade/`

**Prerequisites**: [plan.md](plan.md), [spec.md](spec.md), [research.md](research.md), [data-model.md](data-model.md), [contracts/engine.md](contracts/engine.md), [contracts/controls.md](contracts/controls.md), [quickstart.md](quickstart.md)

**Tests**: The plan asks for tests that can fail, in files of their own. Each pure module gets its test file in the same task; the engine has a test in Node.

**Organization**: By user story, in the order of the plan's slices. Each slice is one pull request.

## Format: `[ID] [P?] [Story] Description`

- **[P]**: can run in parallel (different files, no dependency on an unfinished task)
- **[Story]**: user story of the spec (US1 to US5)
- Paths are relative to this repository. `app/`, `engine/` and `haextension/` stand for those folders in `apps/haex-arcade/`. `vault-sdk:` marks a path in `haex-space/vault-sdk`.

## Rules for every task

- A repository-local worktree and a topic branch per slice; Conventional Commits without agent attribution; merge without squash.
- Before a new named function, component, store or module: `graphify query "<intent>" --budget 1200`; the pull request names the candidates considered.
- No source text is copied from `apps/haex-doom` (research R-2). It may be read as a pattern.
- No ROM file in the repository, in CI or in an artifact.
- Text in German and English in the component's `<i18n lang="yaml">` block (FR-033). Files up to about 500 lines.
- Before a slice is handed over: `pnpm --filter haex-arcade test`, `pnpm --filter haex-arcade exec vue-tsc --noEmit`, lint, `pnpm check:design`; with a layer change also `pnpm --filter @haex-space/ui test` and the tests of haex-doom. The pull request says what ran, on which system, and whether the Gridlee part ran.

---

## Phase 1: Setup

**Purpose**: The app exists, builds an empty page and is part of CI.

- [x] T001 Create `apps/haex-arcade/` after the structure of `apps/haex-tetris/`: `package.json` (name `haex-arcade`, version `0.1.0`, `private`, `"license": "MIT"`, scripts `dev`, `preview`, `postinstall`, `ext:dev`, `package`, `test`, `db:generate`, `engine:build` = `bash engine/build.sh`, `engine:test` = `node --test engine/test/engine.test.mjs`, `build` = `pnpm engine:build && nuxt build --preset static`, `build:release` = `pnpm build && pnpm package`), `nuxt.config.ts`, `haextension.config.json` (port 4013, the next free one), `tsconfig.json`, `eslint.config.mjs`, `vitest.config.ts`, `drizzle.config.ts`, `app/app.vue`, `app/assets/css/tailwind.css`, `app/pages/index.vue` (empty page)
- [x] T002 Create `haextension/manifest.json` and `haextension/public.key` with the public key the other extensions share, empty `permissions` lists (no file permission in advance, research R-8), `migrationsDir`, `singleInstance: true`, `displayMode: "auto"`, names and descriptions in German and English without "MAME" and "RetroPie"; add an icon of our own `haextension/haex-arcade-logo.png` (512×512)
- [x] T003 [P] Add `apps/haex-arcade/LICENSE`: MIT for the app's own code, and a sentence that the built engine is under the licence in `public/licenses/`
- [x] T004 [P] Add `apps/haex-arcade/public/engine/` and `apps/haex-arcade/engine/.build/` to `.gitignore`; `public/licenses/` is committed, not ignored
- [x] T005 Run `pnpm install`, commit `pnpm-lock.yaml`, and check that `node scripts/extensions.js` lists `haex-arcade`. Do not add `release:haex-arcade` to the root `package.json` before T066

---

## Phase 2: Foundational

**Purpose**: Large files can be read, and the engine is built and tested. Blocks every story.

### SDK (`haex-space/vault-sdk`, a pull request and release of its own)

- [ ] T006 [P] Do T039 of haex-vault's spec 109 in `vault-sdk:`: `openStream`, `closeStream`, `openWrite`, `writeChunk`, `finishWrite`, `abortWrite` next to the existing filesystem functions, with types and tests, following `haex-space/haex-vault@aec7dcb2f8b738ff269ad653cd88e3da73851d29:specs/109-extension-file-streaming/contracts/bridge-methods.md`
- [x] T007 Do T040 of the same spec: document the functions in `vault-sdk:README.md`, then release the SDK by its own release process (a person merges the release pull request). Check with a small extension in haex-vault that a file above 16 MiB is read completely (compare checksums)

### Engine (slice A)

- [x] T008 Write `engine/player.c` with all functions of [contracts/engine.md](contracts/engine.md): the libretro callbacks, RGBA conversion for the core's pixel formats, the sound of one frame, warnings and errors collected for `player_message`, a pad set for each port after loading, `SET_INPUT_DESCRIPTORS` kept for `player_controls`. Return the core's own default for each core option except `autosave_hiscore`, and flush open files after each frame (`fflush(NULL)`), as in the contract
- [x] T009 [P] Write `engine/games.c`: prints the core's table as JSON with the fields of "Game" in [data-model.md](data-model.md) (name, title, year, maker, working, needs with `system`, disks, samples), escaped correctly for every title
- [x] T010 Write `engine/build.sh`: container image `emscripten/emsdk:6.0.12` and core commit pinned as in research R-1, stamp over everything that goes in, `i86dasm.c` and `necdasm.c` left out, link flags for a module with `instantiateWasm`, `FS` and memory growth. Output to `public/engine/`: `player.mjs`, `player.wasm.gz`, `games.json.gz`; fail if an excluded file was compiled, `player.wasm` exceeds 25 MiB or the table has fewer than 6,000 games. The core's licence text is committed in `apps/haex-arcade/public/licenses/`; on every run, also with a matching stamp, the script fails if it is missing, and a build fails if it differs from the pinned source
- [x] T011 Write `engine/test/engine.test.mjs`. Without a ROM: the table has more than 6,000 games, contains `gridlee` and marks `neogeo` as a system file; an unknown name and a damaged file fail with their messages (research R-7). With `HAEX_ARCADE_GRIDLEE`: 600 frames with picture and sound, controls named, save, go on, restore and compare the state; restore the state in a **new** instance: refused before the first frame, and after the notice the pictures equal those of the first instance; with a `hiscore.dat` of the test's own that names Gridlee, `hi` is not empty and holds the current values after 1,100 frames without unloading; unload. Skipped parts are reported as skipped
- [x] T012 Add a step "Run engine test" (`run --if-present engine:test`) after "Build extension" in `.github/workflows/extension-build.yml`. Note the build time in the pull request; above ten minutes, cache `apps/haex-arcade/public/engine/` by the stamp's inputs

**Checkpoint**: Slice A is done when the engine test passes in CI and, with Gridlee, on a desktop. The SDK part is done when T007 is released.

---

## Phase 3: User Story 1 - Play a game from the own folder (P1) 🎯 MVP

**Goal**: Choose the folder once, see the games by title, play with the keyboard and sound.

**Independent Test**: quickstart steps 1, 2, 3, 5, 11, 12.

### Layer

- [ ] T068 [US1] Before any other UI work: create `DESIGN.md` at the repository root with `/speckit-design-init`, short, extending `packages/haex-ui/DESIGN.md`; reviewed and merged by a person
- [x] T013 [US1] Move `useFullscreen.ts` and `useInputMode.ts` from `apps/haex-doom/app/composables/` to `packages/haex-ui/composables/`, and `audioUnlock.ts` from `apps/haex-doom/app/lib/` to `packages/haex-ui/lib/`, without a change in behaviour except one: a refused full-screen request must not hide the button for the rest of the session; add `composables` to `files` in `packages/haex-ui/package.json`; adapt the imports in haex-doom (`GameView.vue`, `TouchOverlay.vue`, `useGamepad.ts`, `lib/netAudio.ts`, `pages/index.vue`). The pull request states that the three files change from GPL-2.0-only to ISC and is merged by the copyright holder
- [x] T014 [US1] Add `UiKeyHint` in `packages/haex-ui/components/ui/key-hint/index.vue` (symbol of a key or gamepad control, with its meaning; readable by a screen reader), its entry in `packages/haex-ui/DESIGN.md` and `packages/haex-ui/tests/components/key-hint.spec.ts`. The change to `DESIGN.md` is reviewed and merged by a person

### Logic, each with its test file beside it

- [x] T015 [P] [US1] `app/lib/library.ts`: find the arcade folder (`arcade` below the chosen folder, otherwise the folder itself if it holds ZIP files, FR-001), match ZIP names against the table without regard to case, return games sorted by title and the files left out with their reason; ignore other systems' folders; list the files a game needs, including disk images, and the sample ZIPs it can use from `samples` below the arcade folder, which are optional
- [x] T016 [P] [US1] `app/lib/layout.ts`: actions, default keys and default gamepad controls of [contracts/controls.md](contracts/controls.md), and the layout in effect from defaults, general and per-game changes
- [x] T017 [P] [US1] `app/lib/input.ts`: pressed state per player and action; a press lasts at least one frame; several sources of one action (direction pad and stick) do not release each other; presses with Ctrl, Alt or Meta are ignored; `releaseAll`
- [x] T018 [P] [US1] `app/lib/engine/messages.ts`: turns `player_message` into the cases of research R-7 (missing files by name, another version, damaged) and an "unknown" case that shows the core's text
- [x] T019 [P] [US1] `app/lib/engine/pace.ts`: how many frames are due at a given time for a frame rate; no catching up after a gap above 250 ms (research R-4)

### Storage and engine

- [x] T020 [US1] `app/database/schemas/index.ts` with `local_settings_no_sync`, its migration, and `app/stores/haexvault.ts` (registers the migrations, reports when ready)
- [x] T021 [US1] `app/stores/settings.ts`: reads and writes the keys of the data model tolerantly (an invalid field falls back to its default); in this story `folder` and `sound`. Parsing in `app/lib/settings.ts` with its test
- [x] T022 [US1] `app/lib/engine/load.ts`: unpack and compile the module once, create one instance per game, make `/roms`, `/save`, `/system`, read the ROM and sample files with `openStream` and `fetch` and always close the stream (FR-003: nothing is written to the folder)
- [x] T023 [US1] `app/lib/engine/sound.ts`: queue the frames' sound as buffers on the unlocked `AudioContext`, with volume and mute, and silence on pause
- [x] T024 [US1] `app/composables/useEngine.ts`: the states `loading`, `running`, `paused`, `ended`, `failed` of the data model; frame loop with `requestAnimationFrame`, drawing, input before each frame, measured frame rate, pause, restart, end with `player_unload`; one game at a time (FR-018); counts the frames of the start-up notice ([contracts/engine.md](contracts/engine.md)); registers a `beforeunload` guard while a game runs; an engine crash ends in `failed` with a message, and the list still works
- [x] T025 [US1] `app/stores/library.ts`: choose the folder with `selectFolder`, read it with `readDir`, refresh; check the permission without a question first (`checkFilesystemAsync`) and show a button if haex-vault would ask; separate states for no folder, folder not found and permission refused; after a refusal ask again only when the person acts

### Screens

- [x] T026 [P] [US1] `app/composables/useHostLocale.ts` for the language of the host (pattern: `apps/haex-tetris`, not haex-doom)
- [x] T027 [US1] `app/components/arcade/GameList.vue`: start screen without a folder (own ROM files, FR-004), games with title, year and maker, a mark on games the core calls not working, empty and error states with the way out; only as many rows in the page as needed for 1,000 games
- [x] T028 [US1] `app/components/arcade/GameView.vue`: canvas scaled to the proportions and rotation of the game, full screen of the whole page (`document.documentElement`), because the layer's dialogs and messages lie outside the game's element; if sound or full screen is refused, a request for one key press; keys shown before the start and in a bar during the game (FR-012), pause on hidden window or lost focus and continuing only if that was the cause (FR-017); black around the picture as an exception with a reason in `design-check.config.json`
- [x] T029 [US1] `app/components/arcade/PauseMenu.vue`: continue, restart, end, volume and mute, full screen, keys, details with the frame rate and, if the game can use sample files that are not in `samples`, their names
- [x] T030 [US1] Start failures in `app/components/arcade/StartProblem.vue`: the cases of T018 in the person's language, the missing parent or system file by name (taken from the table of games); for another version "start anyway" or back
- [x] T031 [P] [US1] `app/components/arcade/AboutDialog.vue`: name, version, pinned commit, licence and source of the core, the link to this repository, the licence texts of `public/licenses/` (FR-032, research R-2)
- [x] T032 [US1] `app/pages/index.vue`: list, game and dialogs together; ending returns to the list with the game still selected; on a phone only the notice that a computer is needed, without loading the engine (FR-030)
- [ ] T033 [US1] Run quickstart 1, 2, 3, 5, 11, 12 and 13 (without the save message) on Linux, and 1, 2 and 13 (without the save message) on Windows and macOS if the devices are at hand (plan, Risks). On each system also try with a small test page in the extension whether `window.focus()` gives the frame the focus after opening, and whether gamepad presses then arrive and allow sound and full screen; record results and what was not tried in `specs/029-haex-arcade/quickstart.md`

**Checkpoint**: Slice B. A game can be played from the own folder.

---

## Phase 4: User Story 2 - Find a game in a big collection (P2)

**Goal**: Search, recent games, files left out, an up-to-date list.

**Independent Test**: quickstart step 4.

- [x] T034 [P] [US2] `app/lib/search.ts` with its test: matches parts of a title without regard to case and accents; 1,000 games in far less than 200 ms
- [x] T035 [US2] Table `plays` in `app/database/schemas/index.ts` with its migration, and `app/stores/plays.ts`: one upsert when a game starts; a failed write is reported and does not keep the list from opening
- [x] T036 [US2] Extend `app/components/arcade/GameList.vue`: search field, section of the games played last (only those in the folder), refresh; keep the selection after a refresh
- [x] T037 [P] [US2] `app/components/arcade/LeftOutFiles.vue`: number of files left out, and on request which and why (`unknown`, `system file`)
- [x] T038 [US2] Reread the folder when the extension opens, if that needs no question (T025), in `app/stores/library.ts`; run quickstart 4 and record the times for SC-003 in `specs/029-haex-arcade/quickstart.md`

**Checkpoint**: US2 works with keyboard and mouse, without US3.

---

## Phase 5: User Story 3 - Play with a gamepad (P2)

**Goal**: From opening the extension to ending the game without a keyboard.

**Independent Test**: quickstart steps 6 and 7. Its saving part follows with US4, its control changes with US5.

- [x] T039 [US3] Add `UiScreenKeyboard` (first as `UiLetterPad`) in `packages/haex-ui/components/ui/screen-keyboard/index.vue` (letters, digits, space, delete; by arrow keys, gamepad and mouse), its entry in `packages/haex-ui/DESIGN.md` and `packages/haex-ui/tests/components/letter-pad.spec.ts`. The change to `DESIGN.md` is reviewed and merged by a person
- [x] T040 [P] [US3] `app/lib/combinations.ts` with its test: the table of [contracts/controls.md](contracts/controls.md); Select alone performs the action assigned to it on release; the combinations stay with the physical controls when the layout is changed; while Select is held, the game does not see the other half; events for end, pause menu, save, load, previous and next slot
- [x] T041 [P] [US3] `app/lib/pad.ts` with its test: reads a gamepad with the standard layout, or by the answers of the set-up, into controls; dead zone and direction of the stick
- [x] T042 [US3] `app/composables/useGamepads.ts`: polls connected gamepads, assigns them to players 1 and 2 in the order of their first press, releases everything on a disconnect; the page takes the focus when it opens (`window.focus()`), because haex-vault does not give it to the frame, and if it still has none the list says that one click into the window is needed; reads nothing while the page is hidden or has no focus, and afterwards counts a button only once it was released, also after choosing a game; reports use to `useInputMode`
- [x] T043 [US3] Connect gamepads and combinations in `app/composables/useEngine.ts`: ending and the pause menu work now; save, load and slot events are passed on and stay without effect until T053, and no hint shows them before
- [x] T044 [US3] `app/composables/useGamepadNavigation.ts` with a test of the choice of the next element in `app/lib/navigation.ts`: moves the focus, chooses, goes back, searches and pages as in the contract; in the list it works on the index and scrolls the row into view, because not every row is in the page; with repeat while held, inside an open dialog only; the same for arrow keys, Enter, Escape, Page Up and Page Down; typing a letter or digit in the list starts the search (replaced in 2027-01 by `useController` of `packages/haex-ui`, used through `app/composables/useMenus.ts`: one scheme for haex-vault and all extensions)
- [x] T045 [US3] Use the navigation in `GameList.vue`, `PauseMenu.vue`, `StartProblem.vue`, `LeftOutFiles.vue` and `AboutDialog.vue` (`app/components/arcade/`); the search opens the letter pad with a gamepad; the bar `app/components/arcade/HintBar.vue` shows what applies, with the symbols of the device used last, and only what works at that moment; the selection is always visible (FR-014)
- [x] T046 [US3] `app/components/arcade/PadSetup.vue`: asks a gamepad without the standard layout for each control in turn, lets a missing one be skipped by holding any button, and stores the answers as `pad:<gamepad id>` in `app/stores/settings.ts` (FR-016)
- [ ] T047 [US3] Run quickstart 6 (choose, play, search, end), 7, 13 (without the save message) and 14 with a real gamepad, and two players if two gamepads are at hand; record the results in `specs/029-haex-arcade/quickstart.md`

**Checkpoint**: Slice C (US2 and US3).

---

## Phase 6: User Story 4 - Continue later (P3)

**Goal**: Five slots, an automatic state, high scores that stay, all synced.

**Independent Test**: quickstart steps 8 and 9.

- [X] T048 [US4] Tables `states` and `game_data` in `app/database/schemas/index.ts` with their migration; ids as in the data model, so the same slot of two devices is one row
- [X] T049 [P] [US4] `app/lib/states.ts` with its test: id, pack and unpack with gzip, the limit of 8 MiB compressed, whether a state may be loaded (`core_version`), which states are offered
- [X] T050 [US4] `app/stores/states.ts`: list without `data`, read `data` for one id, save, delete; each save is one `INSERT … ON CONFLICT DO UPDATE` that names every column (FR-021); show states that arrive by sync; leave states of missing games untouched (FR-023)
- [X] T051 [US4] `app/stores/gameData.ts` and its place in `app/composables/useEngine.ts`: put `nvram`, `hi` and `cfg` back before a start, store them after unloading, and `hi` also on a pause and, in a running game, checked once a second, if their content changed; never store an empty `hi`; each with one upsert as in T050, so the later write stays as a whole (FR-022)
- [X] T052 [US4] `app/components/arcade/StateSlots.vue` in the pause menu: five slots with picture and time, save, load, delete, a question before overwriting; for a game without states the reason; for a state of another emulator version a message instead of loading; loading waits for the end of the start-up notice; operable by gamepad with its hints in `HintBar.vue`
- [X] T053 [US4] Combinations from T043 in `app/components/arcade/GameView.vue`: save to the selected slot without asking, load, change the slot, each with a short message (FR-015, FR-019)
- [X] T054 [US4] Ending in the order of the data model in `app/composables/useEngine.ts` (automatic state, unload, `game_data`, drop the instance), and the automatic state on a pause, both only after the start-up notice; a failed write is reported and the list still opens. When a game is started, `app/components/arcade/ContinueDialog.vue` offers to continue or to start anew (FR-020), operable by gamepad with its hints in `HintBar.vue`; continuing shows the start-up notice without passing input and restores after it; if that fails, the instance is dropped without saving, the person is told, and the dialog offers again to continue or to start anew; an automatic state of another emulator version is not offered, and the dialog says why
- [ ] T055 [US4] Measure the state size of a large game before the slice is finished (research R-10) and correct the limit if needed in `app/lib/states.ts` and `specs/029-haex-arcade/research.md`. Without such a game at hand, say so in the pull request
- [ ] T056 [US4] Run quickstart 8, 9, 13 and 15, the saving part of 6, a game with high scores of its own (US4.4; Gridlee may not write a `hi` file), and locking the vault during a game; record the results in `specs/029-haex-arcade/quickstart.md`
- [ ] T069 [US4] Keep what a game writes to its disk image (FR-022): the core puts it into `/save/mame2003-plus/diff/<disk>.dif`, which is dropped with the instance, so the 80 games with a disk lose their own scores and settings. Needs such a game: measure the size of the file, then store it like the other kinds in `app/lib/engine/gameData.ts`, or put the limit before the operator

**Checkpoint**: Slice D.

---

## Phase 7: User Story 5 - Own controls, also for a single game (P3)

**Goal**: Change keys and buttons for all games or for one.

**Independent Test**: quickstart step 10.

- [X] T057 [US5] Extend `app/lib/layout.ts` and its test: change, replace and reset an assignment on both levels, find what a key or button is used for, refuse the keys of [contracts/controls.md](contracts/controls.md), and keep only what differs
- [X] T058 [US5] Store `layout` and `layout:<system>:<game>` in `app/stores/settings.ts`, on the device only (FR-028); a change reaches a paused game in `app/composables/useEngine.ts` with its next frame (FR-027)
- [X] T059 [US5] `app/components/arcade/ControlsPage.vue`: keys and gamepad controls for player 1, gamepad controls for player 2, "all games" or "this game", names of the game's own controls while it is loaded, what differs from the general layout, waiting for a press, the question on a used key, reset of one game and of the general layout (FR-024 to FR-026)
- [X] T060 [US5] Open it from `GameList.vue` and `PauseMenu.vue` in `app/components/arcade/`, operable by gamepad alone; the hints in `HintBar.vue` and `GameView.vue` show the layout in effect
- [ ] T061 [US5] Run quickstart 10 for keyboard and gamepad, and the settings part of 6; record the results in `specs/029-haex-arcade/quickstart.md`

**Checkpoint**: Slice E. All stories work.

---

## Phase 8: Release

**Purpose**: What FR-031 requires before anyone else can install it.

- [X] T062 [P] Write `apps/haex-arcade/README.md`: what it does, own ROM files, the collection that fits, building, licences
- [ ] T063 Run quickstart 1, 2, 6, 8, 13 and 14 on Windows and macOS, and step 12 on a phone; record the results in `specs/029-haex-arcade/quickstart.md`
- [ ] T064 Play a game above 12 MiB (FR-008) and a demanding one; record pace and size of states. If a game is too slow, decide with the operator whether the emulation moves to a worker (research R-4) before the release
- [ ] T065 Put the reading of research R-2 and the contents of the finished bundle (no ROM, licence texts, about dialog) before the operator, and record their decision in `specs/029-haex-arcade/research.md`. **Without agreement the list ends here**
- [ ] T066 Add `"release:haex-arcade": "node scripts/release.js haex-arcade"` to the root `package.json`, and release by the repository's process, free of charge, when the operator asks for it
- [ ] T067 Set the status in `specs/029-haex-arcade/spec.md` and tick the tasks here

---

## Dependencies

- Setup (T001 to T005) before the engine part. The SDK part (T006, T007) needs neither and can start at once.
- T008 and T009 before T010, then T011, then T012.
- US1 needs slice A and the released SDK. T068 comes first in it. US2 needs US1.
- US3 needs US1; its search by letter pad (T045) needs US2.
- US4 needs US1 and US3 (combinations, T053); `plays` is US2's and written at the start of a game.
- US5 needs US1 and US3. US4 and US5 both change `useEngine.ts` and `PauseMenu.vue`, so they are done one after the other.
- Release after all stories.

## Parallel work

- At the start: SDK (T006) beside setup; T003 and T004 together; T009 beside T008.
- US1: T015 to T019 are five independent modules; T026 and T031 at any time after T001.
- US2: T034 and T037 beside T035.
- US3: T040 and T041 beside T039.
- US4: T049 beside T048.

## Strategy

MVP is US1 (slice B): a game from the own folder, with keyboard and sound. Before US2 begins, that slice is tried on Windows and macOS if possible, because the largest unknown lies there. Each later slice leaves `main` working and can be the last one for a while.
