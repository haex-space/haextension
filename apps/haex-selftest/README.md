# haex-selftest

The extension HaexVault's device self-test calls for the checks that need a real extension frame
(HaexVault spec 111, `contracts/test-extension.md`). HaexVault builds its signed bundle into the app and offers to
install it on the developer page. It is not released to the marketplace.

Only the maintainers hold its private key, so nobody else can make a bundle that passes for this extension. Other
developers write their own test extension with their own key.

| File                       | Role                                                                    |
| -------------------------- | ----------------------------------------------------------------------- |
| `haextension/manifest.json` | The manifest: the tool `selftest_run`, the block `selftest.suites`     |
| `db/0000_init.sql`         | Creates the table of results `selftest_results_no_sync` in its prefix   |
| `src/suite.js`             | The suites and their checks, free of the frame                          |
| `src/main.js`              | Registers the tool with `sdk.tools` and writes each result to the table |

## Test

```sh
pnpm --filter selftest test
```

## Release into HaexVault

With the private key in `haextension/private.key` (never committed):

```sh
pnpm --filter selftest build:release
```

Copy `apps/haex-selftest/selftest-<version>.xt` to `src-tauri/src/selftest/bundle/selftest.xt` in haex-vault and open a
pull request there. HaexVault's tests check the signature and what the manifest declares.
