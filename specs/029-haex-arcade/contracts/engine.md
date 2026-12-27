# Contract: player ↔ page

`engine/player.c` is the only connection between the core and the app. The build produces `player.mjs` (ES module), `player.wasm.gz` and `games.json.gz` in `public/engine/`.

## Module

`createPlayer({ instantiateWasm, print, printErr })`. The page unpacks and compiles the file once and passes the compiled module to each instance through `instantiateWasm`; the generated loader finds no file by itself. The page creates `/roms`, `/save` and `/system` in the in-memory file system, writes the ROM files to `/roms`, sample files to `/system/mame2003-plus/samples` and the game's own files to `/save/mame2003-plus/{nvram,hi,cfg}`.

## Functions

| Function | Meaning |
|---|---|
| `player_load(path) → int` | Loads a game and sets a pad for each port. 0: failed, see `player_message`. |
| `player_message() → char *` | Warnings and errors of the core since the start; interpreted in one place (`lib/engine/messages.ts`). |
| `player_fps()`, `player_rate()`, `player_aspect()`, `player_rotation()` | Frame rate, sample rate, proportions, quarter turns counter-clockwise |
| `player_press(port, id, down)` | Button by libretro number, held until released |
| `player_frame()` | Runs one frame |
| `player_pixels()`, `player_width()`, `player_height()` | Last picture, RGBA |
| `player_audio()`, `player_audio_frames()` | Sound of the last frame, 16-bit stereo |
| `player_controls() → char *` | One line per control the game has: port, number, name |
| `player_state_size()`, `player_save(to, size)`, `player_restore(from, size)` | Saved states. Size 0 means not supported; the core says so for almost no game (research R-10). `player_restore` returns 0 on failure and always fails before the first `player_frame`. |
| `player_reset()` | Restarts the game |
| `player_unload()` | Ends the game; the core writes its own files now |

The player returns the core's own default for each core option. It sets one: `mame2003-plus_autosave_hiscore` to `recursively`, so `hi` is written about every 1,000 frames and not only on unloading. It never sets the ones that skip the start-up screens (research R-2). The core keeps `hi` open and buffered, and after its first write the file is empty. `player_frame` therefore ends with `fflush(NULL)`, so the page reads what the core last wrote.

## Start-up notice

After each start the core lays its copyright notice over the picture for 8 seconds of the game's own time (8 × `player_fps()` frames, `usrintrf.c`), while the game runs beneath. To continue from a state the page runs these frames visibly, passes no input to the game, and restores the state after them. Until then nothing is saved, so the automatic state is not overwritten by the start.

## Building

`engine/build.sh` follows haex-doom: pinned container image, pinned commit, a stamp over everything that goes in, output not committed. It fails if an excluded GPL file is among the compiled ones, if `player.wasm` is above 25 MiB unpacked or if the table has fewer than 6,000 games.
