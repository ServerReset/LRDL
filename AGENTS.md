# LRDL Agent Guidelines

## Automatic Version Bumping (`BAR_VERSION`)

Whenever you commit changes under `public/v9/`, **automatically bump `BAR_VERSION`** in `public/v9/bar.js` (also exposed as `window.LRDL_VERSION`) in the same commit:

- **Patch** (`x.y.Z`): bugfixes, refactors, CSS/a11y polish, performance tweaks.
- **Minor** (`x.Y.0`): new features, component flags/variants, or new components.
- **Major** (`X.0.0`): breaking API/markup changes.

Skip bumping only if:
- The commit only touches docs, tests, or repo metadata outside `public/v9/`.
- `BAR_VERSION` was already bumped for the current change set.

## Verification Before Pushing

- Run `node --check` on every modified JS file under `public/v9/`.
- Run `node tests/v9bar.js` solo and confirm **38/38 pass (`FAILS 0`)**.
