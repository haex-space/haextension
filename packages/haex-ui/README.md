# @haex-space/ui

Nuxt layer: shadcn-vue (reka-ui) components registered globally as `Shadcn*`,
a few composed components as `Ui*`, and the haex theme tokens (oklch CSS
variables, light + `.dark`).

## Use

```bash
pnpm add @haex-space/ui reka-ui @lucide/vue vue-sonner vaul-vue embla-carousel-vue \
  class-variance-authority clsx tailwind-merge @internationalized/date @vueuse/core \
  tailwindcss @tailwindcss/vite tw-animate-css
```

```ts
// nuxt.config.ts
import tailwindcss from '@tailwindcss/vite'
export default defineNuxtConfig({
  extends: ['@haex-space/ui'],
  build: { transpile: ['reka-ui'] },
  css: ['~/assets/css/main.css'],
  vite: { plugins: [tailwindcss()] },
})
```

```css
/* assets/css/main.css */
@import "tailwindcss";
@import "tw-animate-css";
@import "@haex-space/ui/assets/css/theme.css";
@source "../../../node_modules/@haex-space/ui/components";
@custom-variant dark (&:is(.dark *));

@layer base {
  * { @apply border-border outline-ring/50; }
  body { @apply bg-background text-foreground; }
}
```

The layer's defaults are the haex look. A haextension keeps them; an app outside haex-vault may have its own, see
below and [DESIGN.md](./DESIGN.md).

`useFullscreen`, `useInputMode` and the `Ui*` and `Shadcn*` components are auto-imported. Other modules of the
layer are imported through `#haex-ui`, such as `#haex-ui/lib/audioUnlock`.

The `@source` line is required: Tailwind v4 does not scan `node_modules` on
its own. Adjust the relative path to where your CSS file lives.

Dark mode is opt-in: add the `dark` class to `<html>` (for example via
`@nuxtjs/color-mode` with `classSuffix: ''`).

**An app's own colours.** Put them in one theme file of your own, import it after `theme.css` and name it as
`themeFile` in `design-check.config.json`. Set each changed token in both blocks, or the light value also wins in the
dark scheme:

```css
:root { --primary: oklch(0.5 0.2 30); --brand-map: oklch(0.7 0.1 80); }
.dark { --primary: oklch(0.7 0.2 30); --brand-map: oklch(0.6 0.1 80); }
@theme inline { --color-brand-map: var(--brand-map); }
```

## Colours: roles, surfaces, host and check

Three **brand roles** (`primary`, `secondary`, `tertiary`, each with a `-foreground`) and neutral **surfaces**
(`muted`, `hover`, `sidebar-hover`, `border`, ...). Use them as utilities (`bg-primary`, `bg-muted`) or variables
(`var(--primary)`); never a colour literal or a palette class. The roles and when to use which are in
[DESIGN.md](./DESIGN.md). The tokens a host may change are listed in `lib/tokens.ts` (`HOST_TOKEN_NAMES`).

`secondary` and `accent` used to be neutral surfaces: neutral now means `muted` and `hover`, and `bg-secondary` is a
brand colour. There is no alias for the old names.

**Colours from the host.** An app that extends the layer applies `context.tokens` of the host (the SDK's
`$haexVault.state`) to its own `<html>` through `plugins/apply-host-tokens.client.ts`, so the user's choice of colours
reaches the extension. Without the SDK, or with a host that sends none, the defaults stay.

**Check.** `pnpm check:design` finds colour literals, palette classes, arbitrary colour values and, in migration mode,
the old neutral names. It reads `design-check.config.json` (paths relative to that file); exceptions need a reason:

```json
{
  "themeFile": "packages/haex-ui/assets/css/theme.css",
  "migration": false,
  "exceptions": [{ "path": "apps/haex-tetris/**", "reason": "A game with its own palette." }]
}
```

Another repository installs the layer as a dev dependency pinned to a commit and runs the script from there:

```bash
pnpm add -D "github:haex-space/haextension#<full-commit-sha>&path:/packages/haex-ui"
node node_modules/@haex-space/ui/scripts/check-design.js
```

## Inputs with a floating label

`UiInput`, `UiInputPassword`, `UiTextarea` and `UiSelect` take a `label`. At rest it lies inside the
field like a placeholder; with focus or a value it moves onto the border (pure CSS: the field is a
`peer`, `placeholder=" "` tells empty from filled). The label covers the border with the colour of the
surface behind the field, which defaults to `--background`; set `label-bg` (any CSS colour, for
example `var(--muted)`) where the field sits on another surface.

```vue
<UiInput v-model="name" label="Name" label-bg="var(--muted)" :error="nameError" clearable />
<UiInputPassword v-model="secret" label="Passwort" copyable :labels="{ show, hide, copy, copied }" />
<UiTextarea v-model="note" label="Notiz" />
<UiSelect v-model="algorithm" label="Algorithmus" :options="[{ value: 'SHA1', label: 'SHA-1' }]" />
```

`UiSelect` is as wide as its container by default; a width class (`class="w-60"`) replaces that.

A real `placeholder` is shown only while the field has focus. `error` marks the field invalid and shows
the text under it. The focus ring of every field is `--primary`, so an app that lets its users change
`--primary` at runtime changes the rings and the labels with it. Texts of the buttons (`labels`) are
passed in by the app; the defaults are German.

## A select with its action in the same field

`UiSelectAction` is one field that carries a button at its end: choosing and acting on the choice
belong together, so the two share one border, one focus ring and one height. The button sits flush
against the field's edge, divided by a line, and the whole group takes the `--primary` ring while the
list is open or the field has focus.

```vue
<UiSelectAction
  v-model="vault"
  :options="vaults"
  action-label="Öffnen"
  label="Tresor"
  @action="open(vault)"
/>
```

An option may carry a `description` (a second, smaller line, shown in the list only) and an `iconUrl`
(an image before the label, shown in the list and in the closed field). `action-variant` picks the
button's look (default `secondary`), `action-disabled` keeps the button from acting while the choice
stays usable.

A second button can sit at the start of the field, for an action on the choice that is not its main one
(deleting it, say): pass `start-icon` and `start-label` and listen to `@start-action`. It looks like
the end button, with the icon button's hover colour (`start-hover`, default `primary`);
`start-disabled` keeps it from acting.

```vue
<UiSelectAction
  v-model="vault"
  :options="vaults"
  action-label="Öffnen"
  :start-icon="Trash2"
  start-label="Löschen"
  start-hover="destructive"
  @action="open(vault)"
  @start-action="askDelete"
/>
```

## Copy and delete buttons

`UiButtonCopy` and `UiButtonDelete` are the one look of "copy this" and "delete this" as icon buttons.
Both have the plain colour of the other icon buttons; the copy icon turns into a green check for a moment once the copy happened (so
no toast is needed), and the bin turns red on hover and keyboard focus.

```vue
<UiButtonCopy :value="npub" :labels="{ copy: 'Kopieren', copied: 'Kopiert!' }" @error="onCopyFailed" />
<!-- The caller copies itself (through the host, say); the button only shows the check -->
<UiButtonCopy external :labels="labels" @copy="copyThroughHost" />
<UiButtonDelete label="Eintrag entfernen" :loading="busy" @click="remove" />
```

`size="icon-sm"` makes the copy button smaller. `UiButtonDelete` takes `placeholder` to keep its place
invisible and out of reach, so rows with and without a delete button line up. The texts are passed in
by the app; the defaults are German.

### Named icon buttons

The recurring icon-only actions have a component each, so they look the same everywhere:
`UiButtonClose`, `UiButtonBack`, `UiButtonEdit`, `UiButtonAdd`, `UiButtonOpenExternal`,
`UiButtonMenu` (the trigger of a menu), `UiButtonInfo`, `UiButtonRefresh`, `UiButtonDownload`, `UiButtonReveal` (the eye of a masked value), `UiButtonMoveUp`,
`UiButtonMoveDown`, `UiButtonSave` and `UiButtonLink`.
All take a required `label` (screen readers and tooltip), `size` (`icon`, `icon-sm`, `icon-lg`),
`variant` (default `ghost`), `loading`, `disabled` and `icon-class`; `class`, `data-testid` and
`@click` pass through. They take the primary colour on hover and keyboard focus; `hover` sets another
(`primary`, `destructive`, `success`, `warning` or `none` for the plain ghost hover). `UiButtonDelete`
is `destructive` by default, `UiButtonCopy` and `UiButtonDownload` take `hover` too. An action without a component of its own uses `UiButtonIcon` with an `icon`.

```vue
<UiButtonBack label="Zurück" @click="router.back()" />
<UiButtonClose label="Schließen" size="icon-sm" @click="emit('close')" />
```

## Radio groups

`ShadcnRadioGroup` holds the choices; arrow keys move between them. `ShadcnRadioGroupItem` is the
round radio button, `UiRadioGroupTile` an item without a look of its own for swatches, icons or
segments (style the checked one with `data-[state=checked]:`). A second click on the checked item
does not clear the group; to allow that, handle the cancelable `select` event: `preventDefault()` it
for the checked item and clear the value yourself.

```vue
<ShadcnRadioGroup v-model="mode">
  <label class="flex items-center gap-2"><ShadcnRadioGroupItem value="auto" /> Auto</label>
  <label class="flex items-center gap-2"><ShadcnRadioGroupItem value="manual" /> Manuell</label>
</ShadcnRadioGroup>

<ShadcnRadioGroup v-model="color" class="flex gap-2">
  <UiRadioGroupTile v-for="c in colors" :key="c" :value="c" :aria-label="c"
    class="size-7 rounded-full border-2 border-transparent data-[state=checked]:border-foreground"
    :style="{ backgroundColor: c }" />
</ShadcnRadioGroup>
```

## Progress

`UiProgress` takes the percent as `value` (0–100) or `null` while the total is unknown; the bar then
shows a third and pulses unless the user prefers reduced motion. `variant="backdrop"` fills a list
row from the left behind its content instead of drawing a track of its own: give the row
`relative overflow-hidden` and its content
`relative z-10`. `label` is the name screen readers read; without it they read the percent or, for
an unknown total, the German fallback name "Fortschritt". Pass a localized, descriptive `label`
for unknown totals when the app uses another language or when the progress task needs context.

```vue
<UiProgress :value="percent" label="Modell wird heruntergeladen" />

<li class="relative overflow-hidden">
  <UiProgress :value="percent" variant="backdrop" />
  <span class="relative z-10">{{ name }}</span>
</li>
```

## Compatibility

This layer currently supports Nuxt 4.2.2 and newer (`nuxt ^4.2.2`). Nuxt 3.21
layer consumption is not currently supported: `nuxi build` fails while
processing the layer's globally registered components with
`No fs option provided to compileScript in non-Node environment`.

## Release

Bump `version` in `packages/haex-ui/package.json`, merge, then push a tag
`ui-v<version>`. `.github/workflows/ui-release.yml` publishes to npm.

**First release only:** npm requires a package to already exist before
Trusted Publishing can be configured for it, so the very first `ui-v*` tag
must publish using the `NPM_TOKEN` repo secret (a classic granular token
with publish rights on `@haex-space`).

**After the first release:** configure npm Trusted Publishing so future
releases need no token at all — on the package's Settings page on npmjs.com,
add a Trusted Publisher: provider GitHub Actions, organization/user
`haex-space`, repository `haextension`, workflow filename `ui-release.yml`
(just the filename, not the path). The workflow already requests
`id-token: write`; npm's CLI (and pnpm ≥ 10, which this repo pins) detects
the OIDC token automatically and prefers it over `NODE_AUTH_TOKEN`. The
`NPM_TOKEN` secret can then be removed.
