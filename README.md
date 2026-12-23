# LRDL — Lord Reset Design Language

The shared UI component library for every ServerReset / Lord Reset website. You
don't build a page from scratch — you place LRDL components on it. One set of
tokens, one set of components, one accessibility contract, one doc.

Repository: **`github.com/ServerReset/LRDL`** — **public & source-available**:
read it, learn from it, link to it. Only the owner can push. It is **not** open
source and **not licensed for cloning or reuse** — see [`LICENSE`](LICENSE).

## How the sites consume it

The Pi keeps a local checkout at **`/share/projects/LRDL`**. nginx serves it at
**`https://lordreset.duckdns.org/lrdl/*`**. Every site just links it:

```html
<link rel="stylesheet" href="/lrdl/v5/lrdl.css">
<script type="module" src="/lrdl/v5/lrdl.js"></script>
```

### v9 - Paperback (the current clean break)

**v9 is the current layer**: the Bloo paper look, one line per element, and a
horizontal-only floating bar (top or bottom, no side rail). It is a clean
break, not an increment.

```html
<link rel="stylesheet" href="/lrdl/v9/lrdl.css">
<script type="module" src="/lrdl/v9/lrdl.js"></script>
```

Read [`docs/V9.md`](V9.md) for the page language, the ~200-block library, the
bar and the palette. The v5/v6 material below stays as the historical reference.

That is the whole import: `lrdl.css` pulls in the design system (fonts,
tokens, base, layout, components, dock) plus the v5 glue, and `lrdl.js` loads
the runtime (`ui.js`, `reflow.js`, `dock.js`) and the v5 component tags.
[`docs/V5.md`](docs/V5.md) is the page-making guide.

Then compose with the factory (or the CSS classes directly):

```js
const UI = window.DS.UI;
UI.button({ label: "Go", act: "go" });
UI.section({ kicker: "Work", title: "Things that got out." });
UI.workCard({ num: "01", title: "Bloo", body: "…", links: [...] });
UI.select({ … }); UI.slider({ … }); UI.fold({ … }); UI.segmented({ … });
```

## Sync: local ⇄ GitHub

The local checkout is a git clone of `ServerReset/LRDL`. It updates from GitHub
when there are changes, and local changes are pushed back:

```sh
/share/tools/lrdl.sh pull     # fetch+fast-forward when GitHub has newer
/share/tools/lrdl.sh push     # commit any local changes and push
/share/tools/lrdl.sh sync     # pull (rebase) then commit+push local changes
```

`cron` runs `lrdl.sh sync` regularly, so the served copy tracks GitHub in both
directions. The credential helper reads the token from
`/share/tools/secrets/github.token`, so no token is stored in `.git/config`.

## The lab (`/test`)

`https://lordreset.duckdns.org/test/` is the bleeding-edge component lab — every
component, live, composed entirely from `UI.*` calls, with the floating bar and
its settings pop-out. Components land here first, get abused, then ship. It is
expected to be a little broken.

## What is here

```
public/
  tokens.css       colours, type, spacing, radii, borders, shadows, motion
  fonts.css        Fraunces + Roboto Flex, self-hosted (no font CDN)
  fonts/*.woff2    the six variable font files
  base.css         reset, typography, atoms, accessibility, entrance
  layout.css       wrap, section, auto-grid, stack, cluster, section-head
  components.css   button, panel, row, stat, sticker, marquee, pill, chip,
                   tag, avatar, field, select, slider, fold, segmented,
                   checkbox, switch, toast, confetti
  dock.css         the movable dock (movable bar + settings + reflow)
  dock.js          dock module: drag, reorient, reflow, settings, scroll-spy
  ui.js            UI factory + control runtime + feedback/a11y runtime
                   (window.DS = runtime, window.UI = factory)
  template.html    canonical accessible page skeleton
docs/
  COMPONENTS.md    the component API
  ACCESSIBILITY.md the a11y contract
  USING.md         how to compose a lean page
```

## Palettes

Colour is layered: **`--pal-*` (palette) → semantic aliases → derived tokens**
(glass, hairlines, gradients, on-fill text, focus rings) computed with
`color-mix`. A site re-skins itself by setting ten values; the library ships
`blueprint` and `newsprint` as `html[data-palette="…"]` examples.

- Contract + recipes: [`docs/PALETTE.md`](docs/PALETTE.md)
- Demos: [`docs/media/`](docs/media/) — palette, dock, toasts, inputs, fold, hero

## Rules

- No native `<select>`, `<details>`, `<input type=range>`, checkboxes, prompts,
  alerts, confirms or modal popups. The controls above replace them.
- No third-party scripts, fonts or CDNs. Fonts are self-hosted here.
- One spacing scale (`--s1…--s8`), one radius set (`--r1…--r5`, `--pill`),
  one row contract (`--row-*`). No one-off pixel gaps.
- A new list line is a `UI.row`; a new card is a `UI.panel` or `UI.sticker`;
  a new clickable is a `UI.button`; a new page section is `UI.section`.
- Never animate a popover's `opacity` from 0 — visibility/height only, so a
  throttled tab can never leave an open-but-blank panel.

## Serving & caching

Served by the nginx add-on at `/lrdl/*` from `/share/projects/LRDL/public`;
`expires -1` (no-cache) so a `git pull` is live immediately. Bump the `?v=`
stamp only on a site's own CSS/JS, not on LRDL (it revalidates).

## Consumers

- `lordreset` — the front door (`/share/projects/lordreset`)
- `just1` — the word game (`/share/projects/just1`, at `/just1/`)

See [`docs/COMPONENTS.md`](docs/COMPONENTS.md),
[`docs/ACCESSIBILITY.md`](docs/ACCESSIBILITY.md) and
[`docs/USING.md`](docs/USING.md).

## Handoff pages (one-time setup links)

`public/handoff.js` removes the "press refresh" dead end from one-time setup
pages (credential drops, device pairing, OAuth notices). The page exposes a tiny
status endpoint and the helper does the rest:

```js
DS.handoff({ status: "/bambu/status?t=" + TOKEN, done: "/household/", every: 2000 });
```

It reloads when the server's state fingerprint changes, navigates to `done` when
the flow completes, pauses while the tab is hidden, and never reloads while the
person is typing on the same step.

## Toasts

`public/toast.js` puts messages at the bottom of the screen where they belong —
floating over the page instead of shoving the form around:

```js
DS.toast("Saved");                                   // info
DS.toast({ msg: "Wrong code", kind: "bad" });        // rust, 7 s
DS.toast({ msg: "Printer connected", kind: "good" });// mint, 4.5 s
```

Bottom-centre, sticker shadow, slides up, stacks, tap to dismiss, timer pauses
on hover, honours `prefers-reduced-motion`.
