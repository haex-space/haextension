# Quickstart: checking haex-arcade by hand

Preparation: an empty folder `roms/arcade` with Gridlee in it (free for non-commercial use, downloaded by the person who runs this). `HAEX_ARCADE_GRIDLEE` names the file for the engine test.

```bash
pnpm --filter haex-arcade engine:build
pnpm --filter haex-arcade test
HAEX_ARCADE_GRIDLEE=<path to gridlee.zip> pnpm --filter haex-arcade engine:test
pnpm --filter haex-arcade build:release
```

Then install the bundle in haex-vault.

| # | Step | Expected | Covers |
|---|---|---|---|
| 1 | Open, choose the folder, start Gridlee, 5, 1, wait for the instructions to end (about 16 s), play | Running game with sound in under a minute; no sound before the round starts is normal for Gridlee; the first picture within 3 s of starting the game | US1, SC-001, SC-004 |
| 2 | Details in the pause menu after one minute | at least 59 frames per second | SC-002 |
| 3 | Close and open the extension | The list appears; at most haex-vault asks for the folder once | US1.6 |
| 4 | Folder with 1,000 ZIP files (empty files with names from the table) | Listed within 5 s, search without delay, left-out files are counted | US2, SC-003 |
| 5 | Prepared copies: one ROM missing, one changed, ZIP cut in half; and a ZIP with any small file in it, named after a Neo Geo game (`mslug.zip`), without `neogeo.zip` in the folder | The three messages of research R-7; for the last one `neogeo.zip` is named as missing | SC-008 |
| 6 | Gamepad only: choose, play, open the pause menu, save, load, change a setting, search, end | No keyboard or mouse needed | US3, SC-005 |
| 7 | Pull the gamepad while a direction is held | Game goes on, nothing stays pressed | US3.2 |
| 8 | Save to slot 1, close and unlock the vault, load; ten times | About 8 s of the emulator's notice, then the same point each time | SC-006 |
| 9 | Second device with the same vault and game | State is offered; same slot saved on both: the later one stays | US4.6, FR-021 |
| 10 | Button 1 changed for all games, then for Gridlee only | Gridlee uses its own, a second game the general one | SC-007 |
| 11 | Compare checksums of the ROM folder before and after | Unchanged | SC-009 |
| 12 | Open on a phone | Says that it needs a computer | FR-030 |
| 13 | Full screen, then the pause menu, a dialog and a save message | All are visible | FR-010, FR-014 |
| 14 | Start a game with the gamepad as the first action after opening, then full screen | Sound and full screen, or the request for one key press | FR-014 |
| 15 | Close the tab during a game; then close it anyway and open the game again; with a game that keeps high scores, set one, play on for 20 s without a pause and close anyway | haex-vault asks; the state of the last pause is offered; the high score is still there | FR-020 |

Steps 1, 2, 6, 8, 13 and 14 are repeated on Windows and macOS before a release. A larger game (Neo Geo, above 12 MiB) is needed once for FR-008, the pace and the size of states; the person who runs the test brings it.

## Results

### Linux, 2026-12-28 (T033)

haex-vault debug build, extension loaded as a development extension from the static build, Gridlee, keyboard and mouse.

| # | Result |
|---|---|
| 1 | Passed. Choose folder, start, 5, 1, play. The audio context runs and the app has its own output stream; nobody listened to it |
| 2 | Passed, 60.1 frames per second |
| 3 | Passed. haex-vault asked for the folder once, then the list appeared without a question |
| 5 | Passed. The three messages and the missing `neogeo.zip`, which was named for `mslug.zip` |
| 11 | Passed, checksum unchanged |
| 12 | Not tried on a phone; only the platform check has a unit test |
| 13 | Failed. haex-vault's extension frame refuses full screen (`document.fullscreenEnabled` is false): `allow="fullscreen"` does not apply to a sandboxed frame, `allow="fullscreen *"` does. The full screen button is hidden |

Also checked: the game pauses when the window loses focus and continues when it returns; haex-vault asks before closing during a game.

Not tried: Windows and macOS, a gamepad (including the `window.focus()` probe), a game with a rotated picture.

A haex-vault binary started outside its packaging needs the GStreamer plugins in `GST_PLUGIN_SYSTEM_PATH_1_0`; without them no audio context starts anywhere in the app.

### Linux, 2026-12-29 (T038 and full screen)

Same setup, with a haex-vault that lets the extension frame use full screen.

| # | Result |
|---|---|
| 4 | Passed. 990 games and 10 unknown files: reading the folder again took 41 ms, a search 17 ms, 10 files counted as left out |
| 13 | Passed without the save message (saving is not built yet): full screen and the pause menu are visible |

Also checked: the games played last stand first after opening the extension again; typing in the list searches; the keyboard selection stays in view down to the last of 990 games.

### Linux, 2026-12-31 (T056, in part)

Same setup, Gridlee, keyboard and a simulated gamepad with the standard layout.

| # | Result |
|---|---|
| 6 | Passed for choosing, playing, saving, loading, changing the slot, the pause menu and its page of states; with a simulated gamepad, not a real one |
| 8 | Passed once, not ten times: saved, vault locked during the game and opened again, continued at the same point after the notice |
| 13 | Passed: full screen, the pause menu and the save message are visible |
| 15 | Passed for the question on closing and for the state of the last pause; no game with high scores at hand |

Also checked: overwriting and deleting ask first; a game that is started again right after it ended offers the state of that end.

Not tried: step 9 with a second device, a game with high scores of its own, and the state size of a large game (T055).

### Linux, 2026-12-31 (T061, in part)

Same setup, Gridlee, real key presses and a simulated gamepad with the standard layout.

| # | Result |
|---|---|
| 10 | Passed for one game: a key for all games and another one for Gridlee only; in the paused game the coin was moved from 5 to C, after which C inserted a coin and 5 did not. No second game was at hand to see the general layout act there; the page shows it as unchanged |
| 6 | Passed for the settings part: the page was opened from the pause menu, this game chosen instead of all games, a button assigned and replaced with the gamepad alone |

Also checked: a used key asks before it is replaced; Tab and the left stick are refused; Escape, a gamepad press on the keyboard page and eight seconds without a press end the wait; both layouts are still there after opening the extension again, and both can be reset.
