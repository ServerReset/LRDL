# Deprecated

Everything here still works and is still served, so live pages do not break.
None of it gets fixes or features. Use `public/v10/`.

| What | Where | Move to |
| --- | --- | --- |
| v9 "Paperback" | `public/v9/`, `docs/V9.md` | v10 |
| v6 | `public/v6/`, `docs/V6.md` | v10 |
| v5 and the root layer | `public/*.css`, `public/*.js`, `public/vendor/`, `public/template.html`, `docs/V5.md` | v10 |
| v7 and v8 notes | `docs/V7.md`, `docs/V8*.md`, `docs/DOCK.md`, `docs/COMPONENTS.md`, `docs/PALETTE.md` | `docs/V10.md` |
| Old tests | `tests/*.js` (not `tests/v10/`) | `tests/v10/` |

## Moving a v9 page

1. Replace the stylesheet and module with `<script src="/lrdl/v10/lrdl.js"></script>`.
2. Replace each line of the `text/ldl` block with the matching `<lr-*>` tag.
3. The owner's own pages are already ported: see `public/v10/apps/`.

## Removing it for good

Delete a layer only after no deployed page requests it. Check the Pi's nginx
log for `/lrdl/v9/`, `/lrdl/v6/` and the root files first.
