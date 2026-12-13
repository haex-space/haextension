# Feature Specification: Extensions adopt the design system

**Feature Branch**: `024-design-system-extensions`

**Created**: 2026-12-10

**Status**: Draft

**Input**: Design system step 4 (haextension): the extensions take over the colours the vault sends, drop their fixed
`--primary` overrides, move to the layer's neutral names and pass the layer's design check. Source:
`docs/plans/2026-12-03-design-system-design.md` (section "Rollout", step 4, and "Open points") and the specs 107 (layer),
108 (token map to extensions), 115 (neutral rename) and 116 (brand controls) in haex-space/haex-vault, pinned at commits
`d9c1420733e47e7ce250185508a377fcd841b03f` (design doc) and `6fc5ca20f7cb401250a1a99fac00c45f53174fd4` (specs).

## Background

The vault now lets the user choose three brand colours (primary, secondary, tertiary) and four tints, and sends the
resulting colours to every open extension in its context (27 tokens). The shared layer `packages/haex-ui` applies them to
the extension's page. Nothing of this reaches the user in the extensions yet, because the apps still carry their own
fixed `--primary` and their own neutral class names. Measured on 2026-12-10 with the layer's check in migration mode over
`apps/**`: 859 findings (521 colour literals, 275 old neutral names, 63 palette classes). Ten apps set a fixed
`--primary` in their own stylesheet; eleven of twelve apps extend the layer (`haex-pass-browser` does not). Update
2026-12-13: `haex-files` is not migrated but removed from the repository (it is integrated into the vault, the pilot #219
had merged first); eleven apps remain; the ten fixed `--primary` overrides are all still there (haex-files had none).

## Clarifications

### Session 2026-12-10

- Q: Is the SDK bump part of this migration? → A: Yes, per extension in its own migration pull request.
- Q: One specification with several pull requests, or several specifications? → A: One pull request per extension, one
  specification.
- Q: What happens to `haex-pass-browser`, which does not use the layer? → A: It adopts `packages/haex-ui`: it loads the
  layer's theme, loses its fixed `--primary` and passes the check; its colours stay static (the layer's defaults),
  because the vault's context does not reach a browser extension.
- Q: Do the games keep their own brand colour? → A: Yes. haex-doom, haex-tetris, haex-puzzle and haex-game-unicorn keep
  their palette as a documented exception (their colours are the app's content); every other app, including haex-draw
  and haex-image, follows the user's primary colour, and colours that are content there (drawing palette, image
  tools) stay as literals with an exception.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - An extension wears the user's colours (Priority: P1)

A person changes the primary colour in the vault's appearance settings. Every open extension changes its primary colour
at once, in the light and in the dark scheme, and keeps it after a restart.

**Why this priority**: it is the point of the design system; everything else only keeps it from breaking.

**Independent Test**: open one migrated app (for example haex-notes), change primary, secondary and tertiary in the
vault, and read the app's buttons, links, focus rings and brand accents: they carry the new colours within a second.

**Acceptance Scenarios**:

1. **Given** an app that took part in the migration, **When** the user picks another primary colour, **Then** the app's
   primary-coloured parts show it without a reload, in both schemes.
2. **Given** an app opened by a vault that does not send colours (an older vault), **When** it opens, **Then** it looks as
   the layer's defaults, not broken.
3. **Given** an app with a deliberate identity colour (a game, a drawing palette), **When** the user changes the brand
   colours, **Then** the identity colours stay and the surrounding interface follows.

---

### User Story 2 - Surfaces and states look as before (Priority: P1)

After the rename of the neutral names, hover and selected states, muted surfaces and sidebars look the same as they did
before the migration; only colours the user chooses change.

**Why this priority**: a rename that changes how an app looks is a regression for every user who never touches the
settings.

**Independent Test**: for each migrated app compare its screens in the default appearance before and after (light and
dark): neutral surfaces and states are unchanged.

**Acceptance Scenarios**:

1. **Given** an app with `bg-accent`, `text-accent-foreground` or neutral `-secondary` classes, **When** it is migrated,
   **Then** each use has the layer's new name with the same neutral look in the default appearance.
2. **Given** a use of the old `accent` that meant a brand colour, **When** it is migrated, **Then** it uses
   `primary`/`secondary`/`tertiary` as the design says and follows the user's choice.

---

### User Story 3 - The repository keeps it that way (Priority: P2)

A contributor who adds a colour literal, a palette class or an old neutral name gets a failing check that names the file
and line; deliberate exceptions are listed with a reason.

**Why this priority**: without the check the 859 findings come back.

**Independent Test**: add `bg-blue-500` and `bg-accent` to a migrated app and run the check: both are reported; remove
them: zero findings.

**Acceptance Scenarios**:

1. **Given** the migrated apps, **When** `pnpm check:design` runs at the repository root, **Then** it reports zero findings
   and lists the exceptions it used.
2. **Given** an app whose colours are its content (games, drawing, image editing), **When** the check runs, **Then** its
   literals are covered by an exception with a reason, not by switching the check off.

---

### Edge Cases

- The vault sends colours but the app is built against an older SDK that does not expose them: the app keeps the layer's
  defaults and keeps working.
- An app uses the colour of a token in a canvas or an image (not a class): it reads the variable at draw time or keeps an
  excepted literal with a reason.
- A colour in a third-party widget or a downloaded stylesheet the app does not own: out of the check's reach, noted as an
  exception.
- `haex-pass-browser` is a browser extension built with Vite, not a Nuxt app: the layer's Nuxt plugin does not apply to it
  as it is; how it gets the theme (and whether it can follow the vault's colours at all) is decided in planning.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: Each migrated app, except the four games (FR-011), MUST remove its own fixed `--primary` (and the other
  brand variables it overrides) so the layer's theme and the vault's colours decide.
- **FR-002**: Each migrated Nuxt app MUST receive the vault's colours through the layer's plugin, which needs an SDK release
  that exposes the context tokens (vault-sdk 6.2.0 or later; the workspace pins 5.4.2 for nine apps today). `haex-pass-browser`
  is the exception (FR-008).
- **FR-003**: Every old neutral class or variable (`accent`, `accent-foreground`, `sidebar-accent`, neutral `secondary`)
  MUST be replaced by the layer's name with the same look in the default appearance, or by a brand role where the old
  name meant a brand colour.
- **FR-004**: Palette classes and colour literals outside the layer MUST be replaced by tokens, except where the colour is
  the app's content; those are listed in the exception list with a reason each.
- **FR-005**: The repository MUST have `pnpm check:design` at its root, running the layer's check over `apps/**`, with the
  exception list in one config file; the check MUST report zero findings on the migrated apps.
- **FR-006**: Per migrated app, the default appearance (light and dark) MUST look unchanged except where an old brand
  colour of the app is replaced on purpose; those places are named in the pull request.
- **FR-007**: Each app MUST keep working, and release, on its own: the migration is delivered per app or per small group
  of apps, not as one change to all eleven.
- **FR-008**: `haex-pass-browser` MUST adopt the theme of `packages/haex-ui` (today it keeps its own stylesheet), lose its
  fixed `--primary` and pass the check; it uses the layer's default colours and does not follow the vault's colours.
- **FR-009**: The migration MUST be delivered as one pull request per extension, all under this one specification.
- **FR-010**: An extension whose SDK is below 6.2.0 MUST be raised to `^6.4.0` in its own migration pull request (haex-mail
  resolves to 6.3.0 already; haex-pass-browser resolves to 6.0.0 but follows no live colours, so it needs no bump).
- **FR-011**: haex-doom, haex-tetris, haex-puzzle and haex-game-unicorn MAY keep their own palette (including a fixed
  `--primary`) as a documented exception with a reason; the neutral rename and the SDK bump still apply to them.

### Key Entities

- **Brand role**: primary, secondary, tertiary with their foregrounds; set by the user in the vault.
- **Neutral role**: background, card, muted, hover, border and the like; follow the user's tints.
- **Exception**: a path, the rules it silences and a reason, listed in the check's config.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: After a change of the primary colour in the vault, 100% of the migrated Nuxt apps show it in their
  primary-coloured parts within 1 second, in both schemes; the four games keep their own primary (FR-011) and
  `haex-pass-browser` keeps the layer's defaults (FR-008).
- **SC-002**: The layer's check in migration mode reports 0 findings over `apps/**`; the exceptions are listed, each with
  a reason, and no exception covers a whole app without one.
- **SC-003**: In the default appearance, a before/after comparison of each migrated app's main screens shows no change in
  neutral surfaces and states (light and dark), except the named places.
- **SC-004**: None of the fixed `--primary` overrides remains in a migrated non-game app's stylesheet (6 of the 10 today:
  haex-notes, haex-image, haex-mail, haex-code, haex-draw, haex-pass-browser); the 4 game overrides are listed exceptions.
- **SC-005**: Every migrated app builds and its existing tests pass after the change.

## Assumptions

- The layer `packages/haex-ui` is the single source of the theme; changes to the layer itself are out of scope unless a
  missing role or rule blocks an app (then a separate change to the layer).
- The vault side (specs 107, 108, 115, 116) is done and released; the vault is not changed.
- Content colours (game palettes, drawing palette, image tools) are literals with an exception; which literals in
  haex-draw and haex-image are content is decided per app in planning.
- Visual comparison is done by eye with screenshots in the pull request; no automated visual regression is added.
- Release of each app follows the repository's existing release scripts.

## Out of Scope

- Changes to the vault, the SDK or the layer's theme values.
- New appearance settings or new colour roles.
- Redesign of any screen beyond what the rename needs.
