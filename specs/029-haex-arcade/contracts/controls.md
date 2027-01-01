# Contract: controls

## Defaults, player 1 on the keyboard

| Action | Key |
|---|---|
| Directions | arrow keys |
| Buttons 1, 2, 3 | A, S, D |
| Buttons 4, 5, 6 | Q, W, E |
| Coin / start | 5 / 1 |
| Pause menu | Escape (fixed); with a gamepad see the combinations |

## Defaults, gamepad with the standard layout (players 1 and 2)

| Action | Control |
|---|---|
| Directions | direction pad and left stick |
| Buttons 1 to 6 | lower, right, left, upper face button, left and right shoulder |
| Coin / start | Select / Start |

## Combinations during a game (fixed, any connected gamepad)

| Combination | Effect |
|---|---|
| Select + Start | end the game (automatic state, back to the list, game still selected) |
| Select + right shoulder | save to the selected slot, with a short message |
| Select + left shoulder | load the selected slot |
| Select + left / right | previous / next slot, with a short message |
| Select + the button set for the game menu in haex-vault (by default the right face button) | open the pause menu |
| Select alone | the action assigned to Select (by default coin), on release |

While Select is held, the game does not see the other half of a combination. The combinations always mean these physical controls, whatever the person has assigned to them in the game.

## In menus and lists

The buttons mean what they mean everywhere in haex-vault: the person's controller scheme there (haex-vault spec 131) applies, and `useController` of `@haex-space/ui` carries it out. The extension has no button of its own in menus. The defaults:

| Gamepad | Keyboard | Effect |
|---|---|---|
| direction pad, left stick | arrow keys | move the selection |
| lower face button | Enter | choose; on a text field open the on-screen keyboard |
| right face button | Escape | back; never accepts anything |
| shoulder buttons | Page Up / Page Down | page |
| | typing a letter or digit | search in the list |

The search field and the button "Controls" are reached by the directions, as every other control.

The bar at the lower edge always shows what applies, with the symbols of the device used last (FR-014). It shows only what works at that moment.

## Assigning

An action on Select lasts one short press, because Select acts on release; the controls page says so.

Player 1 has keys and gamepad controls, player 2 gamepad controls only.

- Not assignable: Ctrl, Alt, Meta, Tab, Escape, Caps Lock (macOS reports no release), the left stick (it always moves), and any press together with Ctrl, Alt or Meta.
- A key or button already in use: the page names the action it had and asks. "Replace" takes it from the old action.
- A change applies from the next frame.
