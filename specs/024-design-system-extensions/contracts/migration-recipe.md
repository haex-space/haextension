# Contract: the migration of one extension (one pull request)

Order of the commits inside the pull request:

1. `build(<app>)` (only for an app below 6.2.0; haex-mail resolves to 6.3.0 and haex-pass-browser follows no live colours, so both skip it): `@haex-space/vault-sdk` to `^6.4.0` in the app's `package.json`; add `"<app>>@haex-space/vault-sdk":
   "^6.4.0"` to the root `pnpm.overrides`; update the lockfile; the app builds and its tests pass.
2. `refactor(<app>)`: the fixed brand variables go: delete the `:root` and `.dark` `--primary` block of the app's
   stylesheet (not for games, which list it as an exception). The layer's `theme.css` import stays.
3. `refactor(<app>)`: old neutral names by meaning:

   | Old | New |
   |---|---|
   | `bg-accent`, `hover:bg-accent`, `data-[state=...]:bg-accent` (hover or selected row/tile) | `bg-hover`, `hover:bg-hover` |
   | `text-accent-foreground` | `text-hover-foreground` |
   | `bg-sidebar-accent`, `text-sidebar-accent-foreground` | `bg-sidebar-hover`, `text-sidebar-hover-foreground` |
   | `bg-secondary`, `text-secondary-foreground` as a neutral surface (chip, code background) | `bg-muted`, `text-muted-foreground` |
   | `secondary` that meant a brand colour (second action, gradient end) | stays `secondary` |
   | `var(--accent)`, `var(--secondary)` in CSS | the matching token by the same rule |

4. `refactor(<app>)`: colour literals and palette classes: a UI colour becomes the token by meaning (`primary`, `muted`,
   `border`, `destructive`, status colours as the layer names them); content colours stay and get a content exception in
   the root config (narrowest path, one-line reason).
5. `chore(<app>)`: delete the app's transitional exception from `design-check.config.json`; `pnpm check:design` reports 0
   findings.

Before the pull request is opened: `pnpm check:design`; the app's `build`, `vitest run` where present and
`vue-tsc --noEmit`; screenshots of the main screens before and after (default appearance, light and dark); the live check
in the vault (change primary, secondary, tertiary and a tint; the app follows within 1 s). The body lists what was run, the
named visual differences (an app's old brand hue replaced by the layer's primary) and what was not done.
