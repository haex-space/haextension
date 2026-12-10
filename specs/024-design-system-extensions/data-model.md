# Data Model: Extensions adopt the design system

No stored data changes. The entities of the work:

- **Transitional exception**: `{ path: "apps/<app>/**", reason: "not migrated yet (spec 024)" }` in the root
  `design-check.config.json`; one per unmigrated app; removed by that app's pull request. At the end none exists.
- **Content exception**: `{ path, rules: ["colour-literal"], reason }`; stays. Examples: a game's palette file, the drawing
  palette. Narrowest path that covers the content, one line of reason.
- **Migrated app**: an app with SDK `^6.4.0` and its own override key, no fixed `--primary` (not games), no old neutral
  name, no un-excepted literal or palette class, no transitional exception.
- **Game exception**: the fixed `--primary` block of a game's stylesheet, listed with a reason (the palette is the app's
  content).
