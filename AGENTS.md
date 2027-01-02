# LRDL Agent Guidelines

## v10 is current

Build in `public/v10/`. v9 and older are deprecated (see `DEPRECATED.md`):
touch them only for a fix someone asked for.

Before pushing v10 changes:

- `node tests/v10/lint.js`
- `node tests/v10/audit.js <family> --quick` for each family touched (full run, without `--quick`, before a release)
- `node tests/v10/<family>.test.js`
- `node tests/v10/leak.js` (no family stylesheet may restyle another)
- `node tests/v10/apps.test.js` if a page in `public/v10/apps/` is affected
- Core or kit changes: run all of the above for every family.

The rules for writing a component are in `docs/V10.md`.

## v9 only: Version Bumping (`BAR_VERSION`)

Whenever you commit changes under `public/v9/`, **automatically bump `BAR_VERSION`** in `public/v9/bar.js` (also exposed as `window.LRDL_VERSION`) in the same commit:

- **Patch** (`x.y.Z`): bugfixes, refactors, CSS/a11y polish, performance tweaks.
- **Minor** (`x.Y.0`): new features, component flags/variants, or new components.
- **Major** (`X.0.0`): breaking API/markup changes.

Skip bumping only if:
- The commit only touches docs, tests, or repo metadata outside `public/v9/`.
- `BAR_VERSION` was already bumped for the current change set.

## v9 only: Verification Before Pushing

- Run `node --check` on every modified JS file under `public/v9/`.
- Run `node tests/v9bar.js` solo and confirm **38/38 pass (`FAILS 0`)**.
