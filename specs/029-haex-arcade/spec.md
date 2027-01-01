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
- Q: Is the emulator part of haex-vault? → A: No. It runs as an extension that a person installs; haex-vault ships nothing of it.
- Q: How do saved states work? → A: Ending a game saves automatically and the next start offers to continue; in addition each game has five fixed slots. If the same slot was saved on two devices, the newer one stays.
- Q: Can the person change the keys and buttons? → A: Yes, for keyboard and gamepad: one layout for all games, and changes for single games on top of it.
- Q: What is the model for the extension? → A: RetroPie: everything can be done from the sofa with a gamepad, with its familiar button combinations and a folder per system.
- Q: Does that include other consoles in the first version? → A: No. The first version plays arcade games only, but its screens and folders are organised by system, so consoles can be added later.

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

1. **Given** a gamepad with the standard layout is connected, **When** a game runs, **Then** the direction pad, the left stick, the buttons, coin and start work with the default layout.
2. **Given** a game is running, **When** a gamepad is connected or disconnected, **Then** the game goes on, a newly connected gamepad works after its first button press, and no button stays pressed after a disconnect.
3. **Given** two gamepads are connected, **When** a game for two players runs, **Then** each gamepad controls its own player.
4. **Given** only a gamepad, **When** the person opens the extension, picks a game from the list, plays, saves, changes a setting and ends the game, **Then** none of these steps needs a keyboard or mouse.
5. **Given** a game is running, **When** the person holds Select and presses Start, **Then** the game ends and the list appears with that game still selected.
6. **Given** a gamepad the extension does not know, **When** it is used for the first time, **Then** the extension asks for each button in turn, as RetroPie does, and remembers the answers on that device.

---

### User Story 4 - Continue later (Priority: P3)

A person saves the state of a running game, closes the extension and continues at the same point another day.

**Why this priority**: Arcade rounds are short, so a game is worth playing without it.

**Independent Test**: Save a state in the middle of a round, close and reopen the vault, load the state and continue the round.

**Acceptance Scenarios**:

1. **Given** a running game that supports it, **When** the person saves into one of its five slots, **Then** the state is stored with its time and a picture of the screen.
2. **Given** a saved state, **When** the person loads it, **Then** the game continues at that point.
3. **Given** a game for which the emulator says that it has no saved states, **When** it runs, **Then** saving is not offered and the reason is shown.
4. **Given** a game that keeps high scores itself, **When** it is ended and started again, **Then** the high scores are still there.
5. **Given** a game was ended without saving, **When** the person starts it again, **Then** the extension offers to continue where it ended or to start anew.
6. **Given** a state saved on one device, **When** another synced device has the same game in its folder, **Then** the state can be loaded there.

---

### User Story 5 - Own controls, also for a single game (Priority: P3)

A person changes the keys and gamepad buttons to their liking, and sets a different layout for one game whose buttons they want elsewhere.

**Why this priority**: The defaults make every supported game playable. Own controls make it comfortable, above all for games with six buttons.

**Independent Test**: Change the first button for all games, change it again for Gridlee only, and check in Gridlee and in a second game which key acts.

**Acceptance Scenarios**:

1. **Given** the controls page, **When** the person selects an action and presses a key or gamepad button, **Then** that key or button does the action in all games.
2. **Given** a changed general layout, **When** the person changes one action for a single game, **Then** only that game uses the change, and its other actions follow the general layout.
3. **Given** a key that is already in use, **When** the person assigns it again, **Then** the page says which action it had, and the person decides.
4. **Given** a paused game, **When** the person changes a control and continues, **Then** the change works at once.
5. **Given** a layout that no longer works for the person, **When** they reset it, **Then** the defaults are back.

### Edge Cases

- A game needs a further file (a parent game or a system file) that is not in the folder: it does not start, and the message names the missing file.
- A file belongs to another version of the ROM collection than the emulator expects: the message says that the file does not fit this emulator instead of showing a black screen.
- A file is damaged: a file with the name of a known game stays in the list, and starting it says that it is damaged; the rest of the list is not affected.
- The folder was moved, deleted or is on a drive that is not connected: the extension says so and offers to choose a folder; saved states remain.
- The person withdraws the permission for the folder in haex-vault: the extension explains what is missing and asks again only when the person acts. The same holds when the extension is opened and haex-vault would have to ask again.
- The extension window loses the focus or is hidden: the game and its sound pause, and they continue when the person returns.
- The vault is locked during a game: the game ends; high scores and states saved before the lock remain; an automatic state is not promised in this case.
- The person closes the tab during a game instead of ending it: haex-vault asks first. Whoever closes anyway, moves the tab to another window, switches the workspace or updates the extension finds the state of the last pause, and high scores that are at most about 20 seconds old.
- A saved state does not work in a game although the emulator says so: starting anew is always offered, and the state is deleted only by the person. Starting anew replaces the automatic state at the next pause or end; the slots stay.
- The device does not allow sound or full screen without a key press or click: the game still starts, and the extension asks for one key press.
- A saved state was made with another version of the emulator: it is not loaded silently into a broken game; the person is told. An automatic state of this kind is not offered for continuing, and the start says why.
- A key the game uses is also a shortcut of haex-vault: the default keys do not collide with haex-vault's default shortcuts, and the controls page refuses a key that haex-vault keeps for itself.
- An upright (rotated) game is shown upright with the right proportions.

## Requirements _(mandatory)_

### Functional Requirements

**Games and folder**

- **FR-001**: The extension MUST let the person choose one ROM folder and MUST remember it on that device. The folder holds one subfolder per system, as in RetroPie; arcade games lie in `arcade`. A chosen folder without such a subfolder that holds ROM files itself MUST be read as the arcade folder.
- **FR-002**: Screens, saved data and the ROM folder MUST be organised by system. With arcade as the only system, the list of games MUST open directly, without a choice of systems. Subfolders of systems the extension does not support MUST be ignored without an error.
- **FR-003**: The extension MUST only read in that folder. It MUST NOT change, move, delete or upload a ROM file.
- **FR-004**: The extension MUST NOT contain, download or link to ROM files, and MUST say on the start screen that the person brings their own.
- **FR-005**: The list MUST show recognised games by title, with year and maker where known, and MUST leave out system files that are not games.
- **FR-006**: The person MUST be able to search the list by title and refresh it.
- **FR-007**: The list MUST show the games played last in a section of their own.
- **FR-008**: The extension MUST be able to start every recognised game whose files are complete, whatever the size of the file.
- **FR-009**: When a game cannot start, the extension MUST say why in the person's language, naming missing files.

**Playing**

- **FR-010**: The extension MUST show picture and play sound of the running game, including the sounds an older game takes from a separate sample file, if that file lies in the folder `samples` below the arcade folder, keep the proportions of the original screen and offer full screen where the device allows it.
- **FR-011**: The person MUST be able to pause, restart and end a game and to change or mute its volume.
- **FR-012**: The keyboard MUST control player one, including coin and start. The extension MUST show the keys.
- **FR-013**: Gamepads with the standard layout MUST work without setup for up to two players; the person can change their buttons (FR-024).
- **FR-014**: Everything the person does in the extension, choosing the ROM folder in haex-vault's dialog included, MUST be possible with a gamepad alone, and it MUST always be visible what is selected and which button does what. In menus, lists and dialogs the buttons MUST mean what the person set in haex-vault, the same as everywhere else.
- **FR-015**: During a game the combinations of RetroPie MUST work by default: Select with Start ends the game, with the right shoulder button saves the state, with the left shoulder button loads it, with left or right changes the slot, with the button set in haex-vault for the game menu (by default the right face button) opens the pause menu. Pressing Select alone MUST still insert a coin. While a game runs, ending it and its menu MUST also be visible buttons that name their combination, and pressing Start before any coin MUST tell which control inserts one.
- **FR-016**: A gamepad without the standard layout MUST be set up by asking for each button once.
- **FR-017**: The game MUST pause when its window is hidden or loses the focus.
- **FR-018**: The extension MUST run one game at a time.

**Saving**

- **FR-019**: For a game that supports states, the person MUST be able to save, load and delete them in five slots per game, and each state MUST show its time and picture. Saving into a used slot MUST ask first, except with the button combination (FR-015), which overwrites the selected slot and says so.
- **FR-020**: Ending or pausing such a game MUST save an automatic state besides the slots. Before the start-up notice is over nothing is saved, and a failed continue MUST leave the saved state as it was. Starting the game again MUST offer to continue from it or to start anew. Continuing MUST show the emulator's start-up notice first and hand the game over only after it, so nothing happens unseen behind the notice.
- **FR-021**: When the same slot or automatic state was saved on two devices before they synced, the one saved later MUST remain as a whole, never a mix of both.
- **FR-022**: The extension MUST keep high scores and settings that a game stores itself. When two devices stored them before they synced, the ones stored later MUST remain as a whole; high scores of the two are not merged. A loaded state brings back the high scores of its time, as the original does; this is accepted.
- **FR-023**: Saved states, high scores and play records MUST be synced between the person's devices. ROM files and the chosen folder MUST stay on the device. A synced state whose game is missing on a device MUST be kept and MUST NOT be offered for loading there.

**Controls**

- **FR-024**: The person MUST be able to change which gamepad button does what for each player, and which key does what for player one, in a layout that applies to all games.
- **FR-025**: The person MUST be able to change single assignments for one game. That game MUST use them, everything not changed MUST follow the general layout, and other games MUST NOT be affected.
- **FR-026**: The controls page MUST name the game's own controls where the emulator knows them, MUST point out a key or button that is assigned twice, and MUST offer to reset one game and the general layout.
- **FR-027**: The controls page MUST be reachable from the list and from a paused game, and a change MUST work without restarting the game.
- **FR-028**: Layouts MUST be kept on the device and MUST NOT be synced, because keyboards and gamepads differ between devices.

**Scope and licence**

- **FR-029**: The feature MUST be delivered as an extension the person installs and can remove. haex-vault MUST NOT contain the emulator, its game list or any other arcade-specific part. A change this feature needs in haex-vault or its SDK MUST be of use to any extension.
- **FR-030**: The extension MUST work on Linux, Windows and macOS. On a phone it MUST say that it needs a computer.
- **FR-031**: The extension MUST be offered free of charge in the marketplace. It MUST NOT be released before the emulator's licence has been checked for this use and the operator has agreed to the result.
- **FR-032**: The extension MUST show the emulator's name, licence and source, MUST be free of charge, and MUST NOT put the emulator's non-commercial licence on other parts of the repository.
- **FR-033**: All text MUST be available in German and English.

### Key Entities

- **ROM folder**: The folder the person chose on one device.
- **System**: A kind of machine with its own subfolder and emulator. Arcade is the only one in this feature.
- **Game**: A title the emulator knows, with year, maker, the files it needs and whether states can be saved.
- **Saved state**: A point in a game, either automatic or in one of five slots, with the game, the time, a picture and the emulator version that made it.
- **High scores**: What a game itself remembers between rounds.
- **Control layout**: Which key or gamepad button does what, for all games or as changes for one game, on one device.
- **Play record**: When a game was last played, for the section of recent games.

## Success Criteria _(mandatory)_

### Measurable Outcomes

- **SC-001**: A person with a ROM folder gets from opening the extension for the first time to a running game in under one minute.
- **SC-002**: Gridlee runs at the speed of the original (at least 59 of 60 frames per second over one minute) on every system the feature supports.
- **SC-003**: A folder with 1,000 files is listed within 5 seconds, and a search shows its result without a noticeable delay (under 200 ms).
- **SC-004**: A game of up to 1 MB shows its first picture within 3 seconds of being started. The emulator's start-up notice and a game's own instructions come after that and are not counted.
- **SC-005**: A round can be played from coin to game over with the keyboard only and with a gamepad only, for the gamepad including choosing the game and ending it.
- **SC-006**: A saved state continues at the same point after the vault was closed and opened, in 10 of 10 attempts.
- **SC-007**: A control changed for one game acts in that game and leaves a second game unchanged, for keyboard and gamepad.
- **SC-008**: For each prepared faulty file (missing further file, wrong version, damaged archive) the message names the cause.
- **SC-009**: After playing, saving and ending games, every file in the ROM folder is unchanged.

## Assumptions

- The emulator is MAME 2003 Plus, as in the trial. It expects the ROM collection that belongs to it; files of other collections may not work.
- Its licence forbids selling it. Whether it allows the planned distribution is checked before a release; nothing here is legal advice.
- The ready-made package used in the trial joins the emulator with a player program under another licence (GPL), which may not be compatible with the emulator's non-commercial licence. It is not used; the extension has a player part of its own (research R-1).
- Obtaining ROM files legally is the person's responsibility. Tests use Gridlee, downloaded by the person who runs them; no ROM file is committed to the repository.
- Games with a light gun, steering wheel, trackball or mouse are not a goal; they may start but are not adapted.
- RetroPie is the model for how the extension is organised and operated. Its name, logo and artwork are not used, and its settings files are not read.
- Not part of this feature: phones and touch controls, other consoles, cheats, netplay, screen filters, box art and downloads of game information.
- Big ROM files need reading in parts, which haex-vault offers but its SDK did not in version 6.6.0. Adding it there is a dependency of FR-008 and a change in another repository.
- The extension follows the structure of haex-doom, which already handles a gamepad, full screen, pausing and packaging a game engine.
