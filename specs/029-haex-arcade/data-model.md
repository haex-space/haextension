# Data model: haex-arcade

`system` is `arcade` everywhere for now (FR-002). `game` is the core's short name, for example `gridlee`.

## Synced tables

### `states` (FR-019 to FR-021)

| Column | Type | Meaning |
|---|---|---|
| `id` | text, primary key | `<system>:<game>:<slot>`, so the same slot of two devices is one row |
| `system`, `game` | text | |
| `slot` | integer | 0 is the automatic state, 1 to 5 the fixed slots |
| `data` | blob | the state, gzip |
| `picture` | blob | PNG in the game's own resolution |
| `core_version` | text | commit of the core that made it |
| `saved_at` | text | ISO time |

Rules: written with one upsert statement. Loaded only if `core_version` matches; an automatic state of another version is not offered, and the start says why. Shown for a game that is in the folder; a row whose game is missing stays untouched (FR-023). Saving is offered only if the core reports a state size above 0. The list reads every column but `data`, and `data` for one id at a time: an answer of the host holds at most 16 MiB, with blobs counted as base64. The upsert names every column (`INSERT … ON CONFLICT DO UPDATE`), because the sync compares columns and only this keeps the later record whole.

### `game_data` (FR-022)

| Column | Type | Meaning |
|---|---|---|
| `id` | text, primary key | `<system>:<game>:<kind>` |
| `system`, `game` | text | |
| `kind` | text | `nvram`, `hi` or `cfg` |
| `data` | blob | the file as the core wrote it |
| `saved_at` | text | ISO time |

Rules: put back before a start; written after unloading, and `hi` also on a pause and, while the game runs, whenever the content changed, checked once a second (the core writes it every 1,000 frames, so what is stored is at most about 18 seconds old at 60 frames per second), with the same kind of upsert. An empty `hi` file is never stored. If two devices wrote the same row before they synced, the later one stays as a whole (FR-022).

### `plays` (FR-007)

| Column | Type | Meaning |
|---|---|---|
| `id` | text, primary key | `<system>:<game>` |
| `system`, `game` | text | |
| `last_played_at` | text | ISO time |

## Device-local table

### `local_settings_no_sync` (FR-001, FR-028)

| Column | Type | Meaning |
|---|---|---|
| `key` | text, primary key | see below |
| `value` | text | JSON, read tolerantly: an invalid field falls back to its default |

| Key | Value |
|---|---|
| `folder` | path of the ROM folder |
| `sound` | `{ volume: 0..1, muted: boolean }` |
| `layout` | general layout, only what differs from the defaults |
| `layout:<system>:<game>` | changes for one game |
| `pad:<gamepad id>` | answers of the set-up for a gamepad without the standard layout: control to button or axis |

## In memory

- **Game** (from `games.json.gz`): `name`, `title`, `year`, `maker`, `working`, `needs` (ZIPs of parent and system, each with `system: true` for a system file), `disks`, `samples` (names of the sample ZIPs it can use: its own and a shared one).
- **Library**: the games found, and the files left out with the reason `unknown` or `system file`.
- **Action**: `up`, `down`, `left`, `right`, `button1` to `button6`, `coin`, `start`, per player 1 and 2.
- **Layout**: action to a key (`{ code, label }`, player 1 only) and action to a gamepad control. The layout in effect is defaults, then `layout`, then `layout:<system>:<game>`; each level replaces single actions.

## States of a running game

`loading` → `running` ⇄ `paused` → `ended`, and `loading` → `failed` with one of the reasons in research R-7. The game pauses when the window is hidden or loses the focus (FR-017); it continues by itself only if it was that which paused it.

Start: `plays`, then the instance. A pause saves the automatic state and `hi`, if the start-up notice is over and the game has run since the last time.

Ending: automatic state (if supported and the start-up notice is over) → unload → `game_data` → drop the instance. A frame that is closed or moved gets no time to do this; what the last pause saved remains, and a close guard (`beforeunload`) makes haex-vault ask while a game runs. If one of the writes fails, the person is told and the list still opens.
