# Quickstart: migrate one extension and check it

1. In a worktree under `.worktrees/`, branch `design-<app>`.
2. `pnpm install`, then `pnpm check:design`: the app is listed as a transitional exception, so the result is 0 findings;
   to see the app's own findings, delete its exception locally and run again.
3. Work through `contracts/migration-recipe.md`.
4. `pnpm check:design` (0 findings), `pnpm --filter <app> build`, `pnpm --filter <app> run --if-present test`,
   `pnpm --filter <app> exec vue-tsc --noEmit`.
5. Screenshots before and after (from `main` and from the branch), default appearance, light and dark.
6. Live check: load the built app into a vault, set primary, secondary and tertiary and a tint in the appearance settings,
   confirm the app follows within one second and keeps its content colours. Start an older vault (no colours sent) to
   confirm the layer's defaults show.
7. Open the pull request (rebase-merge, no squash); list the checks run and what was not done.
