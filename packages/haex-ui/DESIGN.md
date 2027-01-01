# DESIGN.md: how haex-vault and its extensions look

This is the one description of the look of haex-vault and of every haextension of ours. The values live in
`assets/css/theme.css`; this document names tokens and rules and repeats no value, so it cannot drift from the CSS. An
app that extends this layer and declares no colour, spacing or radius of its own already looks right. An app may have a
look of its own by giving tokens other values (section 2); components and rules stay the same.

## 1. Atmosphere

Calm and tool-like: a quiet, slightly cool grey page, white cards on it, thin borders, round corners, generous
spacing. Colour is rare and means something: it marks the main action, the selection and the focus. The look is the
same in the light and the dark scheme; only the values differ.

## 2. Colour roles

Colours are only ever used through tokens (`bg-primary`, `text-muted-foreground`, `var(--border)`), never as a literal,
never as a palette class (`bg-blue-500`). The user can change the colours at runtime, so a fixed colour would miss the
change.

**Brand roles** (the user chooses them; each has a `-foreground` for the content on it):

| Token       | Use                                                                      |
| ----------- | ------------------------------------------------------------------------ |
| `primary`   | The main action, the active selection, the focus ring (`ring`), links.   |
| `secondary` | The second emphasis: a second action, a badge, the end of a gradient.    |
| `tertiary`  | The third emphasis: a hint, a chart series, a rare accent.               |

**Neutral surfaces and text** (the user may tint them; they stay neutral whatever the brand roles are):

| Token                           | Use                                                                      |
| ------------------------------- | ------------------------------------------------------------------------ |
| `background`, `foreground`      | The page and its text.                                                   |
| `card`, `popover` (+ foreground) | Cards; menus and popovers.                                              |
| `muted`, `muted-foreground`     | Quiet backgrounds (chips, the secondary button, code) and quiet text.    |
| `hover`, `hover-foreground`     | A hovered or selected row.                                               |
| `border`, `input`               | Lines and field borders.                                                 |
| `sidebar*`                      | The sidebar; `sidebar-hover` for its hovered or active entry.            |

`secondary` and `accent` used to be neutral surfaces. The neutral meaning is now `muted` and `hover`; `bg-secondary` is
a **brand** colour. Using it for a chip is the mistake the check's migration mode looks for.

**Fixed colours** (never sent by a host, never changed by the user): `destructive`, `error`, `success`, `warning` and
`chart-1` to `chart-5`.

Status and brand are kept apart. A status colour is never a brand accent and a brand role is never a status. This
matters most for `tertiary` and `warning`, which are both warm: the defaults are chosen to stay distinguishable (a
test measures it), and a hint is not a warning. If a message needs the person's attention it is `warning`; if it only
points at something it is `tertiary` or `muted-foreground`.

**An app's own values.** An app may give any token another value and may add tokens of its own, in one theme file of
its own that it imports after the layer's and names as `themeFile` in its design check. It sets every changed token for
the light and for the dark scheme: a value set only for the light scheme also wins in the dark one. Outside that file
the rule above holds. Colours a host sends still win for the tokens it sends; all others stay the app's.

## 3. Typography

The font is the platform's own sans-serif; the layer sets no web font. Sizes are the Tailwind steps (`text-xs` to
`text-lg` for the interface, larger only for a page title); weights are normal, `font-medium` for labels and
`font-semibold` for headings. Quiet text is `text-muted-foreground`. Below the `md` breakpoint the steps are one larger
(the compact mode, section 8), so a size is never set in pixels or rem by hand.

## 4. Components

Use the layer's components before drawing your own: the `Shadcn*` primitives, and the `Ui*` ones for what recurs
(inputs with a floating label, `UiSelectAction`, the named icon buttons, `UiProgress`).

- Buttons: `default` for the one main action of a view, the `secondary` variant (neutral, `muted`) for the others,
  `outline` and `ghost` for quiet ones, `destructive` for removal. One main action per view. `plain`
  with size `none` is a button without a look, for a row, a sort header or a tile that draws itself.
- Fields take their focus ring from `primary`; an error is `destructive`.
- A hover or selected row is `hover`; a chip or a quiet badge is `muted`.
- Icons come from the layer's icon set at the size the component gives them.
- `ShadcnAccordion`: sections under headers, of which one or several are open; each header is a native button.
- Dialog and sheet name their close button in English; an app with other languages passes `close-label`.
- `ShadcnCollapsible`: a collapsible region; its trigger is a native button, so Enter and Space operate it.
- `ShadcnAlert`: a non-modal notice, not dismissible by itself; the `warning` variant only for the loss of a connection
  or of state, never for a hint (section 2).
- `UiEntityTile`: a tile for a single thing with an optional switch. The switch is offered only when the thing can be
  operated; otherwise its state is a badge. `primary` marks what is on, `muted` what is unavailable, and a dimmed tile
  may be out of date. It never changes its own state: the owner passes the confirmed state back.
- `UiKeyHint`: a key or gamepad control with what it does, as one item of a hint bar or a settings row. The control is
  drawn as a key; a symbol a screen reader would not say as meant (an arrow, a face button) gets its spoken name. It is
  information, not a control, and shows only what works at that moment.
- `UiScreenKeyboard`: the keyboard for whoever holds only a gamepad. The layer mounts it by itself and opens it for
  every text field a gamepad chooses, the `Ui*` and `Shadcn*` ones and a plain `input` alike. An app does not build it
  in and does not draw its own. Only its Done key keeps the text; Back takes it back.
- `useController` and `UiControllerHints`: a page or dialog operated by game controller, and the bar that says what the
  buttons do. The buttons mean the same everywhere, as the person set them in haex-vault; an app gives no button a
  meaning of its own in a menu, a list or a dialog, and reads the controller itself only for a running game. Back never
  accepts anything. What is focused always shows, and everything is reached by the directions.
- `UiRoomCard`: a collapsible group of tiles under a title with their number; the header is the control, and it is
  expanded by default.
- **A missing building block is added to the layer first and then used everywhere**, not rebuilt locally in an app.

## 5. Layout

Spacing is one unit (`--spacing`); use the utility steps (`p-3`, `gap-2`), never a fixed length. Corners use the
radius steps (`rounded-md`, `rounded-lg`), all derived from one `--radius`. A view is a column of cards or a list;
content has a maximum width and does not stretch across a wide window.

## 6. Depth

Depth is mostly a thin `border` and a surface (`card` above `background`), not shadows. A popover or menu sits on
`popover` with a border and at most a small shadow. Do not stack more than two levels of surface.

## 7. Do and don't

- Do: use tokens, the layer's components and the spacing and radius steps.
- Do: let `primary` mean the main action and the selection, and nothing decorative.
- Don't: write a colour literal, a palette class or a colour in brackets (an arbitrary value such as `bg-[...]` holding a colour) in an app.
- Don't: give a haextension a colour of its own for its identity. The look is the same across haex-vault; an extension
  is recognised by its content. An app outside haex-vault may have its own (section 2).
- Don't: use `bg-secondary` or `bg-accent` for a neutral surface.
- **Exception:** a place that must hold its own colours (a game with its own palette, a drawing tool, user pictures) is
  declared in the repository's `design-check.config.json` with the path, the rules it silences and a reason. An
  exception without a reason, or that silences nothing, is itself a finding of `pnpm check:design`.

## 8. Responsive behaviour

Below the `md` breakpoint the layer enlarges everything in one place (the compact mode): the type steps, the height of
buttons and fields, and the entries of menus and lists, so a finger hits them. A component needs no `max-md:` class of
its own for that. A deliberately small control opts out with the class `haex-dense`. Test a view in a narrow window as
well as a wide one.

## 9. Guide for an agent

Before a UI change:

1. Read this document and `assets/css/theme.css` (the token names are the contract in `lib/tokens.ts`).
2. Reach for a layer component; if none fits, add one to the layer.
3. Colour only through tokens. Choose the role by its use (section 2), not by how a colour looks.
4. Run `pnpm check:design` in the repository and `pnpm test` in the layer; fix findings instead of adding an
   exception. An exception needs a reason a reviewer would accept.

Colours reach an extension from the host: the host sends the token names and their current values next to the colour
scheme and the language, and an app that extends this layer applies them to its own page through the layer's plugin.
An extension that does not extend the layer may ignore them; one of ours does not.
