# haex-arcade

Plays arcade games from your own ROM files in haex-vault. The emulator is MAME 2003-Plus, compiled to WebAssembly.
It runs on a computer, with keyboard or gamepad, not on a phone.

## ROM files

The extension contains no ROM files and downloads none. You bring your own:

- Files belong to the MAME 2003-Plus collection (based on MAME 0.78). ZIP files of another collection are often
  refused, and the extension then says that the file does not fit.
- Choose a folder. The games lie in its subfolder `arcade` or directly in it, one ZIP file per game under the name
  MAME uses, such as `gridlee.zip`. This is the folder layout of RetroPie.
- Some games also need the ZIP of a parent game or of a system (`neogeo.zip`). If it is missing, the extension names it.
- Sample files, which some old games use for sounds, go into `samples` inside the folder of the games.

The folder is only read. Nothing is written to it.

## What it saves

Saved states (five slots and an automatic one per game), high scores and the games played last are stored in the vault
and synced. The folder, the volume and the controls stay on the device.

## Controls

| Action | Keyboard | Gamepad |
|---|---|---|
| Move | arrow keys | direction pad, left stick |
| Buttons 1 to 6 | A, S, D, Q, W, E | lower, right, left and upper face button, shoulder buttons |
| Coin, start | 5, 1 | Select, Start |
| Pause menu | Escape | Select + right face button |
| End the game | in the pause menu | Select + Start |
| Save, load | in the pause menu | Select + right or left shoulder button |
| Change the slot | | Select + left or right |

Keys and buttons can be changed under "Controls", for all games or for a single one. The combinations with Select and
Escape are fixed, except the button of the pause menu. That one, and what the buttons do in menus and lists, is set in
haex-vault ("General", "Controller") for all extensions at once.

## Building

Docker is needed for the engine; the first build downloads the compiler image and the source of the emulator.

```bash
pnpm install
pnpm --filter haex-arcade engine:build   # the engine, into public/engine/
pnpm --filter haex-arcade build          # engine if needed, then the static page
pnpm --filter haex-arcade test
pnpm --filter haex-arcade engine:test    # HAEX_ARCADE_GRIDLEE=/path/to/gridlee.zip also runs a game
```

The design is in [`specs/029-haex-arcade`](../../specs/029-haex-arcade/spec.md).

## Licences

The code of this app is under the MIT licence, see [LICENSE](LICENSE). The emulator is not: MAME 2003-Plus has its own
licence, which forbids commercial use. Its texts are in [`public/licenses`](public/licenses) and in the app under
"About this extension".
