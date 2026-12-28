# DESIGN.md: how the haextensions of this repository look and behave

**Extends**: [`packages/haex-ui/DESIGN.md`](packages/haex-ui/DESIGN.md)

That document holds the rules for all haextensions. This one records only what this repository adds.

## 1. Character

As in the layer: calm and tool-like, and every extension looks like a part of haex-vault. A game may have a
picture and a palette of its own, in its menus and dialogs too, as an exception in `design-check.config.json`. Without
such an exception its menus, lists and dialogs keep the layer's look.

## 2. Colour and tokens

**Values live in**: `packages/haex-ui/assets/css/theme.css`.

An app has colours of its own only where the layer's tokens cannot serve:

- content: what a game draws, its palette and the surround of its picture, what a person writes or picks, and the
  paper of a document;
- surfaces that cannot read CSS variables, such as a canvas or the theme of an editor or terminal;
- categories the tokens have no room for, such as one colour per sender;
- what is injected into pages that are not ours;
- tests that use such colours.

Each such place is an entry with its reason in `design-check.config.json`.

## 3. Typography

As in the layer.

## 4. Components

**Shared components live in**: `packages/haex-ui/components/`. A component that a second extension needs, or that
fills a gap of the layer (a key hint, a letter pad), is added there and to the layer's document, not to an app.
Components that only one app needs live in that app's `app/components/<app>/`.

## 5. Layouts

As in the layer. A game may fill the whole page while it runs. An app that shows the layer's dialogs or messages over a
running game takes full screen for `document.documentElement`, not for the element of the game, or they are not seen.

## 6. Interaction and feedback

As in the layer. An extension shows its texts in the language of the host, in German and English. A game pauses when
its page is hidden or loses the focus, unless others are playing in it, and goes on by itself only if that was the
reason for the pause.

## 7. Do and don't

As in the layer.

## 8. Exceptions

The list is `design-check.config.json`. It is not repeated here.

## 9. Checks

`pnpm check:design` covers colour literals, colours in brackets, palette classes, the old neutral names and exceptions
without a reason or without effect.
`pnpm --filter @haex-space/ui test` covers the layer's components.
