# Contract: the root design check

- File `design-check.config.json` at the repository root:
  `themeFile: "packages/haex-ui/assets/css/theme.css"`, `include: ["apps/**"]`, `migration: true`, `exceptions: [...]`.
- Script `check:design` in the root `package.json`: `node packages/haex-ui/scripts/check-design.js`.
- Exit code 0 with "0 findings" is the pass; a finding names file, line, rule and what to do.
- Transitional exceptions: `apps/<app>/**` for every app not yet migrated, rules `colour-literal`, `palette-class`,
  `old-neutral`, reason "not migrated yet (spec 024)". A pull request that migrates an app deletes its entry in the same
  commit that makes the app pass; the check then runs on the app's files.
- Content exceptions are never whole-app and never silence `old-neutral`.
- Workflow `design-check.yml`: on pull requests and on `main` for `apps/**`, `packages/haex-ui/**`, the config and the
  workflow; steps: checkout, Node 22, `node packages/haex-ui/scripts/check-design.js`. The check uses only Node built-ins,
  so the workflow does not need pnpm setup or dependency installation.
- Seen failing before it is trusted: a planted `bg-accent` and `bg-blue-500` in a migrated app are reported with file and
  line; removed, 0 findings.
