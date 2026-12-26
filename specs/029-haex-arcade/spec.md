# Feature Specification: haex-arcade, arcade games from the person's own ROM folder

**Feature Branch**: `docs/029-haex-arcade`

**Created**: 2026-12-26

**Status**: Draft

**Input**: User description: "An extension that plays arcade games from the person's own ROM folder, with a game list, keyboard, gamepad and save states. Arcade only; other consoles may follow later."

## Background

A throwaway trial on 2026-12-26 ran an arcade emulator inside an extension window of haex-vault on Linux, with the 1982 game Gridlee, which its owners allow to be downloaded for non-commercial use. It started in about one second and held 60 frames per second over 15 seconds. Sound was produced, and key presses and a simulated gamepad reached the game. Android, iOS, Windows, macOS, a physical gamepad and demanding games were not tried.

## Clarifications

### Session 2026-12-26

- Q: On which devices does the first version run? → A: Desktop only (Linux, Windows, macOS). Phones may follow as a feature of their own.
- Q: Are saved states and high scores synced between the person's devices? → A: Yes. ROM files stay on the device.
- Q: Who is the extension for? → A: Everyone, free of charge in the marketplace, once the emulator's licence has been checked for that.

## User Scenarios & Testing _(mandatory)_

### User Story 1 - Play a game from the own folder (Priority: P1)

A person has a folder with arcade ROM files. They open the extension, choose the folder once, see their games by name and start one. They play it with the keyboard and hear its sound.

**Why this priority**: This is the feature. Everything else improves on a game that already runs.

**Independent Test**: Put the Gridlee file into an empty folder, choose that folder in a freshly installed extension, start the game, insert a coin, start a round and move the figure using only the keyboard.

**Acceptance Scenarios**:

1. **Given** the extension is opened for the first time, **When** no folder has been chosen, **Then** the start screen explains that the person brings their own ROM files and offers to choose a folder.
2. **Given** a folder with ROM files, **When** the person chooses it, **Then** the list shows each recognised game by its full title and not by its file name.
3. **Given** the list is shown, **When** the person starts a game, **Then** the game runs in the extension window with sound.
4. **Given** a game is running, **When** the person presses the keys for coin, start, directions and buttons, **Then** the game responds, and the keys are shown in the extension before and during the game.
5. **Given** a game is running, **When** the person ends it, **Then** the game and its sound stop and the list appears again.
6. **Given** the folder was chosen earlier on this device, **When** the extension is opened again, **Then** the list appears without choosing the folder again.

---

### User Story 2 - Find a game in a big collection (Priority: P2)

A person whose folder holds hundreds of files finds a game by typing part of its title, and sees the games they played last first.

**Why this priority**: ROM folders are often large. A plain list works for a few games only.

**Independent Test**: Choose a folder with 1,000 files, type three letters of a title, and start the game from the result.

**Acceptance Scenarios**:

1. **Given** a list of games, **When** the person types part of a title, **Then** only matching games remain.
2. **Given** the person has played games before, **When** the list opens, **Then** the most recently played games stand first in a section of their own.
3. **Given** files that the emulator does not know, **When** the list is shown, **Then** they do not appear among the games, and the screen says how many files were left out and lets the person see which.
4. **Given** files were added to or removed from the folder, **When** the person opens the extension again or refreshes the list, **Then** the list matches the folder.

---

### User Story 3 - Play with a gamepad (Priority: P2)

A person connects a gamepad and plays with it, including inserting a coin and starting a round.

**Why this priority**: Arcade games are made for a stick and buttons. The keyboard is enough to play, so this comes after US1.

**Independent Test**: Connect a gamepad, start Gridlee from the list and play a round without touching the keyboard.

**Acceptance Scenarios**:

1. **Given** a gamepad with the standard layout is connected, **When** a game runs, **Then** the direction pad, the left stick, the buttons, coin and start work without any setup.
2. **Given** a game is running, **When** a gamepad is connected or disconnected, **Then** the game goes on, a newly connected gamepad works after its first button press, and no button stays pressed after a disconnect.
3. **Given** two gamepads are connected, **When** a game for two players runs, **Then** each gamepad controls its own player.

---

### User Story 4 - Continue later (Priority: P3)

A person saves the state of a running game, closes the extension and continues at the same point another day.

**Why this priority**: Arcade rounds are short, so a game is worth playing without it.

**Independent Test**: Save a state in the middle of a round, close and reopen the vault, load the state and continue the round.

**Acceptance Scenarios**:

1. **Given** a running game that supports it, **When** the person saves, **Then** the state is stored with its time and a picture of the screen.
2. **Given** a saved state, **When** the person loads it, **Then** the game continues at that point.
3. **Given** a game that does not support saved states, **When** it runs, **Then** saving is not offered and the reason is shown.
4. **Given** a game that keeps high scores itself, **When** it is ended and started again, **Then** the high scores are still there.
5. **Given** a state saved on one device, **When** another synced device has the same game in its folder, **Then** the state can be loaded there.

### Edge Cases

- A game needs a further file (a parent game or a system file) that is not in the folder: it does not start, and the message names the missing file.
- A file belongs to another version of the ROM collection than the emulator expects: the message says that the file does not fit this emulator instead of showing a black screen.
- A file is damaged or is not an archive: it counts as not recognised; the rest of the list is not affected.
- The folder was moved, deleted or is on a drive that is not connected: the extension says so and offers to choose a folder; saved states remain.
- The person withdraws the permission for the folder in haex-vault: the extension explains what is missing and asks again only when the person acts.
- The extension window loses the focus or is hidden: the game and its sound pause, and they continue when the person returns.
- The vault is locked during a game: the game ends; high scores and states saved before the lock remain.
- A saved state was made with another version of the emulator: it is not loaded silently into a broken game; the person is told.
- A key the game uses is also a shortcut of haex-vault: the default keys do not collide with haex-vault's default shortcuts.
- An upright (rotated) game is shown upright with the right proportions.

## Requirements _(mandatory)_

### Functional Requirements

**Games and folder**

- **FR-001**: The extension MUST let the person choose one folder with ROM files and MUST remember it on that device.
- **FR-002**: The extension MUST only read in that folder. It MUST NOT change, move, delete or upload a ROM file.
- **FR-003**: The extension MUST NOT contain, download or link to ROM files, and MUST say on the start screen that the person brings their own.
- **FR-004**: The list MUST show recognised games by title, with year and maker where known, and MUST leave out system files that are not games.
- **FR-005**: The person MUST be able to search the list by title and refresh it.
- **FR-006**: The list MUST show the games played last in a section of their own.
- **FR-007**: The extension MUST be able to start every recognised game whose files are complete, whatever the size of the file.
- **FR-008**: When a game cannot start, the extension MUST say why in the person's language, naming missing files.

**Playing**

- **FR-009**: The extension MUST show picture and play sound of the running game, keep the proportions of the original screen and offer full screen where the device allows it.
- **FR-010**: The person MUST be able to pause, restart and end a game and to change or mute its volume.
- **FR-011**: The keyboard MUST control player one, including coin and start. The extension MUST show the keys.
- **FR-012**: Gamepads with the standard layout MUST work without setup for up to two players.
- **FR-013**: The game MUST pause when its window is hidden or loses the focus.
- **FR-014**: The extension MUST run one game at a time.

**Saving**

- **FR-015**: The person MUST be able to save, load and delete states of a game that supports them, and each state MUST show its time and picture.
- **FR-016**: The extension MUST keep high scores and settings that a game stores itself.
- **FR-017**: Saved states, high scores and play records MUST be synced between the person's devices. ROM files and the chosen folder MUST stay on the device. A synced state whose game is missing on a device MUST be kept and MUST NOT be offered for loading there.

**Scope and licence**

- **FR-018**: The extension MUST work on Linux, Windows and macOS. On a phone it MUST say that it needs a computer.
- **FR-019**: The extension MUST be offered free of charge in the marketplace. It MUST NOT be released before the emulator's licence has been checked for this use and the operator has agreed to the result.
- **FR-020**: The extension MUST show the emulator's name, licence and source, MUST be free of charge, and MUST NOT put the emulator's non-commercial licence on other parts of the repository.
- **FR-021**: All text MUST be available in German and English.

### Key Entities

- **ROM folder**: The folder the person chose on one device.
- **Game**: A title the emulator knows, with year, maker, the files it needs and whether states can be saved.
- **Saved state**: A point in a game, with the game, the time, a picture and the emulator version that made it.
- **High scores**: What a game itself remembers between rounds.
- **Play record**: When a game was last played, for the section of recent games.

## Success Criteria _(mandatory)_

### Measurable Outcomes

- **SC-001**: A person with a ROM folder gets from opening the extension for the first time to a running game in under one minute.
- **SC-002**: Gridlee runs at the speed of the original (at least 59 of 60 frames per second over one minute) on every system the feature supports.
- **SC-003**: A folder with 1,000 files is listed within 5 seconds, and a search shows its result without a noticeable delay (under 200 ms).
- **SC-004**: A game of up to 1 MB runs within 3 seconds of being started.
- **SC-005**: A round can be played from coin to game over with the keyboard only and with a gamepad only.
- **SC-006**: A saved state continues at the same point after the vault was closed and opened, in 10 of 10 attempts.
- **SC-007**: For each prepared faulty file (missing further file, wrong version, damaged archive) the message names the cause.
- **SC-008**: After playing, saving and ending games, every file in the ROM folder is unchanged.

## Assumptions

- The emulator is MAME 2003 Plus, as in the trial. It expects the ROM collection that belongs to it; files of other collections may not work.
- Its licence forbids selling it. Whether it allows the planned distribution is checked before a release; nothing here is legal advice.
- Obtaining ROM files legally is the person's responsibility. Tests use Gridlee, downloaded by the person who runs them; no ROM file is committed to the repository.
- Games with a light gun, steering wheel, trackball or mouse are not a goal; they may start but are not adapted.
- Not part of this feature: phones and touch controls, other consoles, changing the key layout, cheats, netplay, screen filters, box art and downloads of game information.
- Big ROM files need reading in parts, which haex-vault offers but its SDK did not in version 6.6.0. Adding it there is a dependency of FR-007 and a change in another repository.
- The extension follows the structure of haex-doom, which already handles a gamepad, full screen, pausing and packaging a game engine.
