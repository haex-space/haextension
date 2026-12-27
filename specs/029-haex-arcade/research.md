# Research: haex-arcade

All measurements are from 2026-12-26, on one Linux desktop, with Gridlee as the only game. Windows, macOS, a physical gamepad and demanding games were not measured. Licence statements are a technical reading, not legal advice.

## R-1 Emulator and player

**Decision**: The core is MAME 2003-Plus (`libretro/mame2003-plus-libretro`, commit `1313f4acfbc68fb050362e70f64650467f23dab6`), built by us with Emscripten. In place of RetroArch, a small player of our own (`player.c`, about 100 lines in the trial) implements the libretro interface.

**Rationale**:

- The core's licence (classic MAME, non-commercial) allows free distribution if the source is available. RetroArch is GPLv3 and is linked into the ready-made EmulatorJS file. GPLv3 allows no added restriction such as "non-commercial", so that file is probably not distributable. Without RetroArch the question does not arise.
- The libretro header and the helper files the core needs from `libretro-common` carry a permissive notice (MIT; `md5.c` is public domain or permissive).
- It works. Measured in an extension window of haex-vault with our player: 59.97 frames per second over 15 s of a running round, 99 % of the frame gaps at most 17 ms, 3 ms of work per frame at most, no gap in the sound, 0.24 s from start to the first frame. In Node the core runs Gridlee at about 60 times its real speed.

**Sizes**: `player.wasm` is 23.0 MB, 6.4 MB with gzip. The limits of haex-vault are 25 MiB per file and 64 MiB per bundle, so the file is shipped with gzip and unpacked in the page (0.15 s), as the trial did.

**Alternatives considered**: EmulatorJS as it is (licence, above). FinalBurn Neo (also non-commercial, no gain). Current MAME (GPL-2.0-or-later, but probably far above 64 MiB; not measured).

## R-2 Licence conditions and how they are met

| Condition of the core's licence | How it is met |
|---|---|
| Not sold | Free in the marketplace (FR-031) |
| Source freely available, for a derivative work completely | `haex-space/haextension` is public and holds the player, build script and patches; the about dialog names it and the pinned commit of the core |
| Not called MAME | The name is haex-arcade; the about dialog names the core it derives from and its version (0.78) |
| Not distributed together with illegal ROMs | No ROM is shipped, linked or downloaded (FR-004) |
| Forbidden changes: enabling disabled games, changing the ROM check, removing the start-up information screens | None is made. The core options `skip_disclaimer` and `skip_warnings` stay `disabled`; the extension shows a game as not working where the core says so |

**GPL files inside the core's tree**: `cpu/i86/i86dasm.c` and `cpu/nec/necdasm.c` (disassemblers) name the GPL alone. They are left out of the build, and the link has no missing symbol. `drivers/jrcrypt.c` is not in the makefiles. The other files with a GPL notice (`ccpu`, `upd7810`, `z180`, `i8x41`, `i8085`, `ymf278b`) are also licensed for use in MAME. The build fails if one of the excluded files is compiled again.

**Our own parts**: `packages/haex-ui` and the SDK are ISC, which is compatible. `apps/haex-doom` is GPL-2.0-only, so **no code is copied from it into haex-arcade**. What both need moves into the layer (R-9), which its copyright holder has to agree to. The app itself is MIT; the core's licence lies beside it and covers the built engine only (FR-032).

**Open until the release** (FR-031): the operator's agreement to this reading.

## R-3 One engine instance per game

**Decision**: Each start creates a new instance from a compiled module kept in memory; ending a game drops the instance.

**Rationale**: The core keeps its state in global variables, and a crashed game must not affect the next one. A start costs about 0.2 s.

**Consequence for continuing** (measured 2026-12-27 in Node with Gridlee): a state saved in one instance is taken over exactly by a new one, but the core refuses it before the first frame, and its copyright notice covers the restored game until frame 479. The notice stays (R-2), so continuing takes about 8 s.

## R-4 Picture, sound and pace

**Decision**: The page's `requestAnimationFrame` runs as many frames as the game's own rate requires, draws the last one with `putImageData` on a 2D canvas, and queues the sound as `AudioBufferSourceNode`s. After a gap of more than 250 ms the game does not catch up. CSS scales the canvas to the proportions and rotation the core reports.

**Rationale**: This is what was measured in R-1. It needs neither `SharedArrayBuffer`, which a frame does not have, nor an audio worklet.

**Limit**: Emulation runs on the page's main thread. A game that needs more than a frame's time makes the page slow; the frame counter in the pause menu's details shows it. A worker is the way out if a real game needs it.

## R-5 Input

**Decision**: The page keeps the pressed state per player and hands it to the core before each frame. A press lasts at least one frame, even if key down and key up arrive between two frames.

**Rationale**: The core reads the buttons once per frame. In the trial a quick key press was lost without this rule: the coin did not arrive.

- **Names of a game's controls** (FR-026): the core reports them (`SET_INPUT_DESCRIPTORS`) after the player has set a pad for each port. For Gridlee: coin, start, directions, "Button 1".
- **Default keys**: arrows; buttons 1 to 6 on A, S, D, Q, W, E; coin 5; start 1; Escape opens the pause menu. These letters have the same place on QWERTY and QWERTZ. Keys are stored by position with the letter seen when they were assigned.
- **Collisions with haex-vault**: its default shortcuts all need a modifier (Alt with arrows, Meta with brackets). Ctrl, Alt, Meta, Escape and Tab can therefore not be assigned, and a press together with Ctrl, Alt or Meta is not passed to the game.
- **Select**: it inserts a coin when it is released and no combination was used, so Select with Start does not also insert a coin (FR-015).

## R-6 List of games

**Decision**: The build exports the core's own table of games into a JSON file (`games.json.gz`, about 100 KB): name, title, year, maker, flags, the files of the parent game and system it can need, and disk images. The extension matches the ZIP names in the folder against it and opens no ZIP for the list.

**Rationale**: 6,218 games, no second source that could differ from the core, and fast for 1,000 files. 809 games need a system file such as `neogeo.zip`; these are marked in the table, so they are not shown as games. 226 games are marked as not working.

**Consequence**: A damaged ZIP with a known name appears in the list and fails at the start with a message. The spec's edge case says "counts as not recognised"; finding that out for the list would mean opening every file. The plan follows SC-008 (the message names the cause) and the spec's edge case is adapted.

## R-7 Why a game does not start

Checked with prepared Gridlee files:

| Case | The core says | Shown to the person |
|---|---|---|
| A ROM is missing in the ZIP | `load` fails, `grdgprom.bin NOT FOUND` | The names of the missing files, and the parent or system ZIP if it is not in the folder |
| Another version | It starts, `grdgprom.bin WRONG CHECKSUMS` | The file belongs to another version of the collection; start anyway or go back |
| Damaged ZIP | `load` fails, `zipfile seems to be corrupt` | The file is damaged |
| Unknown name | `load` fails, `Game driver not found` | Does not happen from the list |

## R-8 Reading the ROM files

**Decision**: Files are read with `openStream` of the SDK and `fetch`. The ZIP of the game and those it can need (R-6) go into the engine's in-memory file system; disk images (`<game>/<name>.chd`, 80 games) too.

**Rationale**: `readFile` ends at about 12 MiB, and Neo Geo games are larger. haex-vault has the function since spec 109 (`haex-space/haex-vault@aec7dcb2f8b738ff269ad653cd88e3da73851d29:specs/109-extension-file-streaming/contracts/bridge-methods.md`); the SDK lacks it up to 6.6.1. It is tasks T039 and T040 of that spec, useful to every extension (FR-029), and the first step of this plan.

**Sample files**: about 35 drivers, among them Donkey Kong and Galaga, take some sounds from separate ZIPs. The person puts them into `samples` below the arcade folder. They are optional: without them the game runs and lacks those sounds, and the game's details say so.

**Permission**: Choosing the folder in the dialog allows reading while the frame is open. On the next opening the extension first checks whether it may read, without a question, and otherwise shows a button. After that haex-vault asks the person once for "read" on that folder and can remember the answer. The manifest asks for no file permission in advance.

## R-9 What haex-doom already has

**Decision**: `useFullscreen` and `audioUnlock` move from `apps/haex-doom` into `packages/haex-ui`, and haex-doom uses them from there. `useInputMode` moves as well, without its touch part changing. haex-arcade takes everything else as a pattern only.

**Rationale**: A second user is the moment to share, and R-2 forbids copying. `gamepadMapping.ts` is specific to DOOM's axes and stays.

## R-10 Storage and sync

**Decision**: Synced tables for states, a game's own files and the last time played; one device-local table (`_no_sync`, as in haex-doom) for folder, volume and layouts. Each record is written with a single statement, so a conflict keeps one whole record, the later one (FR-021). See [data-model.md](data-model.md).

**Measured**: a Gridlee state is 235 KB, 27 KB with gzip. States of large games are unknown; the size is measured with the first such game before the saving slice is finished, and a state above 8 MiB compressed is refused with a message rather than synced. The worst case is six such records per game, of which the automatic one is sent again after each pause.

**What a game stores itself**: `nvram/<game>.nv`, `hi/<game>.hi` and `cfg/<game>.cfg` below the save folder. The core writes them when the game is unloaded, so the player unloads at every regular end. Closing the tab drops the frame at once. The option `autosave_hiscore` = `recursively` therefore lets the core write `hi` during the game too; `nvram` and `cfg` are written on unloading only. The page checks `hi` once a second and stores a change, so after an abrupt close at most about 18 seconds of high scores are missing at 60 frames per second.

**Which games support states**: the core reports size 0 only for drivers marked `GAME_DOESNT_SERIALIZE`, and no driver is. Of 758 driver files 248 register state of their own; whether a state works in the others is not known. This is a limit of the core: starting anew stays possible, and nothing deletes a state by itself.

**States of another core version**: the core's commit is stored with each state, and a state of another commit is not loaded (edge case of the spec).

## R-11 Tests without a ROM in the repository

**Decision**: Three levels. Unit tests for the pure parts. An engine test in Node that runs without a ROM (table of games, unknown name, damaged file) in CI. The same test with Gridlee when `HAEX_ARCADE_GRIDLEE` names the file, plus a manual run by the [quickstart](quickstart.md).

**Rationale**: No ROM is committed or downloaded, not even a free one (FR-004, spec assumptions). The report of each pull request says whether the Gridlee part ran.
