# One palette, every site

> **Deprecated.** Build with v10: see [V10.md](V10.md).

LRDL keeps colour in three layers. A site only ever edits **layer 1**.

```
1. PALETTE    --pal-*   raw brand values          ← the only thing you set
2. SEMANTIC   --paper, --ink, --rust, --sun …     ← aliases, never hand-set
3. DERIVED    --on-*, --hairline, --glass,        ← computed with color-mix,
              --sun-1, --shadow-*, --focus-ring      they follow the palette
```

Because layer 3 is computed, changing one palette value re-skins the whole
system — glass, hairlines, gradients, text on fills, focus rings, shadows — in
both light and dark themes.

## The palette

The core is ten hues; the rest are the few values that cannot be derived.

| token | what it is |
|---|---|
| `--pal-paper` | page background |
| `--pal-paper-raised` | card/input surface over paper |
| `--pal-ink` | text + borders |
| `--pal-ink-soft` | secondary text |
| `--pal-accent` | the one accent (buttons, links, rules) |
| `--pal-accent-deep` | accent for small text on paper |
| `--pal-sun` | attention / highlight |
| `--pal-sky` | info |
| `--pal-mint` | success |
| `--pal-plum` | deep neutral (avatars, code) |
| `--pal-code` / `--pal-code-ink` | terminal and code surfaces |
| `--pal-on-bright` | text on sun/mint/sky (usually near-black) |
| `--pal-on-accent` | text on the accent fill |
| `--pal-tint-base` + `--tint-mint/-sun/-sky/-rust` | the soft toned surfaces |

Every other colour - hairlines, glass, gradients, shadows, focus rings, the
dock, the code block, the stickers - is computed from these with `color-mix`,
so it follows the palette automatically.

## Re-skin one site

In that site's stylesheet, after the LRDL imports:

```css
:root {
  --pal-paper: #eef4fb;
  --pal-paper-raised: #ffffff;
  --pal-ink: #0d2137;
  --pal-ink-soft: #33506d;
  --pal-accent: #1f6feb;
  --pal-accent-deep: #144fae;
  --pal-sun: #ffd05a;
  --pal-sky: #8fd0ff;
  --pal-mint: #9be6c4;
  --pal-plum: #1b2a4a;
}
```

Nothing else. Two sites can share the components and look completely different.

## Ship a palette with the library

Add a block to `tokens.css` and switch it with one attribute:

```css
[data-palette="blueprint"] { --pal-paper: …; --pal-ink: …; /* … */ }
```

```html
<html data-palette="blueprint">
```

`blueprint`, `newsprint`, `sunset`, `forest` and `candy` ship as examples. The
attribute works on any element, so a `<section data-palette="sunset">` re-skins
just that part of the page (the v5 page shows five of them side by side).

In v5, `<lrdl-palette-switch>` is a one-line switcher for the page palette
(it writes `data-palette` on `<html>` and remembers the choice), and
`<lrdl-palette name="sunset">` scopes a palette to its children.

The shared dock exposes the same switch in **Settings → Palette** (Default /
Blueprint / Newsprint), persisted in `DS.prefs` (`palette`) and re-applied on
every load — so a site can be tried in another look without touching its code.

## Dark mode

Dark mode is just another palette. `html[data-theme="dark"]` (and the
`prefers-color-scheme` fallback) remap the eight values that need to invert:

```css
html[data-theme="dark"] {
  --pal-paper: #14110d; --pal-paper-raised: #1d1913;
  --pal-ink: #fbf6ec;   --pal-ink-soft: #d8d0bf;
  --pal-accent-deep: #ff9a78; --pal-plum: #2a1638;
  color-scheme: dark;
}
```

High-contrast and `prefers-contrast: more` do the same, so every derived token
stays in sync.

## Rules for components

Never write a raw colour in a component. Use:

- **surfaces** — `var(--paper)`, `var(--white)`, `var(--glass)`, `var(--glass-strong)`
- **text** — `var(--ink)`, `var(--ink-soft)`, `var(--muted)`
- **on a fill** — `var(--on-bright)` (sun/mint/sky), `var(--on-accent)` (accent), `var(--on-ink)` (ink)
- **lines** — `var(--hairline)`, `var(--hairline-soft)`, `var(--hairline-strong)`
- **tints** — `var(--tint)`, `var(--tint-strong)`
- **tonal ramps** — `var(--sun-1…)`, `var(--accent-1…)`, `var(--mint-1…)`, `var(--sky-1…)`
- **depth** — `var(--shadow-s)`, `var(--shadow)`, `var(--shadow-l)`, `var(--drop-1…)`
- **interaction** — `var(--lift)`, `var(--lift-card)`, `var(--press)`, `var(--focus-ring)`

Those tokens are the contract: they are the only way a component may name a
colour, a lift or a press. That is what makes a per-site palette switch safe.

## Videos

| clip | shows |
|---|---|
| [`media/palette.mp4`](media/palette.mp4) | one attribute switching the whole system |
| [`media/modal.mp4`](media/modal.mp4) | dialog open (spring + scrim), focus trap, Escape |
| [`media/settings.mp4`](media/settings.mp4) | settings card, palette + edge switch, toast clears the card |
| [`media/dodge.mp4`](media/dodge.mp4) | the same page dodging a bar on all four edges |
| [`media/dock.mp4`](media/dock.mp4) | drag, reorient, docked settings |
| [`media/toasts.mp4`](media/toasts.mp4) | stacking toasts, tones, dismissal |
| [`media/inputs.mp4`](media/inputs.mp4) | select, slider, segmented, check, switch |
| [`media/fold.mp4`](media/fold.mp4) | neutral folds open/close |
| [`media/hero.mp4`](media/hero.mp4) | hero + reveal-on-scroll |
