# Components

Everything on a page is an LRDL component. Build pages by placing components,
not by writing bespoke markup. `window.DS.UI` is the factory; `window.DS` is the
runtime.

## Primitives

```js
UI.button({ label, act, name, tone, size, type, cls, id })
// tone: ink | ghost | sun | mint | rust | plain | danger
// size: xs | sm | md (default) | lg      (add cls: "wide-btn" for full width)

UI.row({ lead, label, sub, body, trail, icon, act, name, cls, glyph, glyphKey })
// the only stacked line: dropdown options, disclosure heads, rules, player lines,
// log lines, settings actions, room facts. A `row` with `act` is a <button>.

UI.panel({ title, kicker, actions, body, cls, id })
UI.stat({ label, value, id, tone })            // mint | rust | sun | sky
```

## Controls

```js
UI.select({ id, inputId, name, options, value })      // multiple-choice pop-up
UI.slider({ id, inputId, name, min, max, value, label, steps, cls })  // no <input range>
UI.disclosure({ id, title, body, cls, open })         // animated fold, no <details>
UI.segmented({ kind, options, value })                // multiple-choice cards
```

All four are keyboard-operable and ARIA-complete out of the box:

- **select** — `role=listbox`/`option`, `aria-expanded`, closes on pick, outside
  click or **Escape**.
- **slider** — `role=slider` + `aria-valuemin/max/now`, Arrow/Home/End, pointer
  drag, animated fill + bubble + tick labels.
- **disclosure** — `aria-expanded`, height/opacity animation with reduced-motion
  and hidden-tab fallbacks; when open the **whole card turns sun-yellow** (not
  just the header), matching the FAQ fold.
- **segmented** — `role=radiogroup`/`radio` + `aria-checked`.

Runtime helpers: `UI.setSlider(id, v)`, `UI.setSelect(id, v)`,
`UI.toggleDisc(idOrEl, open)`.

```js
UI.checkbox({ id, name, label, hint, checked, cls })   // custom, accessible check
UI.switch({ id, name, label, hint, checked, cls })     // sliding on/off (role=switch)
```

Both use a visually-hidden native input + a styled box/track, so they stay
keyboard- and screen-reader-native while looking like LRDL.

## Atoms

```js
UI.tag(text, cls)       // .tag / .guest / .vote
UI.avatar(name, size)   // deterministic colour from the name
```

## Layout & page sections

```js
UI.section({ kicker, title, note, action, body, cls, id, head })
// renders <section> + .section-head + optional .section-note / action button.

UI.hero({ masthead, title, lede, actions, aside })   // hero block
UI.marquee(words)                                     // the sun marquee
UI.workCard({ num, title, body, links })              // a tilted .sticker card
UI.faqItem({ q, a, open })                            // <details>-free QA fold
UI.callout({ body })                                  // sun callout
```

The CSS classes (`.wrap`, `.section`, `.section-head`, `.auto-grid`, `.stack`,
`.cluster`, `.tags`, …) are documented in `layout.css` and usable in static HTML
so a page stays readable and SEO-friendly without JavaScript.

## The floating bar (dock)

```js
const dock = UI.dock({
  label: "Site",
  settingsTitle: "Settings",
  items: [{ href: "#top", label: "Home", icon: "<path …/>", current: true }, …],
  appSettings: [{ id: "sound", label: "Sound", hint: "…", checked: true, onChange(v) {} }],
  onSettingsChange(key) {},
});
// dock.open(), dock.close(), dock.toggle(), dock.setEdge("bottom"|"top"|"left"|"right")
```

A modular bar that works at every size (text on wide, icons on narrow) and can
sit on **any of the four edges** (bottom by default). Pressing the gear expands
**the bar itself** — the very same element — into the settings card, with a
spring expand and a matching collapse; it is not a separate popover. The
settings hold **every accessibility setting** (theme, reduce motion, high
contrast, invert, haptics) plus **one app-defined slot** (`appSettings`). While
it expands and when it moves edges, the page content shifts around it
(`body.has-dock` padding, transitioned — the "dance"). Fully accessible:
labelled `<nav>`, `aria-expanded`/`aria-controls`, focus trap, Escape, focus
return, reduced-motion. Preferences persist through `DS.prefs`.

- **Scroll-spy:** pass `sections: ["#top", "#about", …]`; the ink highlight
  follows the section in view in real time as you scroll.
- **The highlight** is the main site's ink blob: a pill in text mode, a circle in
  icon mode, with the active item's text/icon in paper — it springs between
  items on scroll and on click.
- **Movable:** drag the collapsed bar anywhere and release — it snaps to the
  nearest edge (top/bottom/left/right). The settings "Bar edge" buttons are the
  keyboard path.
- **Icon circles:** when icon-only (phones, or any left/right edge) each item is
  its own circle.
- **Big on phones:** the expanded card fills most of the screen (`vw − 24`).
- **Side-by-side on desktop:** when expanded at a left/right edge on a wide
  screen the card docks and the page takes a matching gutter, so content sits
  beside it instead of under it.

## Feedback runtime

```js
DS.prefs.get(key); DS.prefs.set(key, value); DS.prefs.all(); DS.prefs.reset()
// theme | motion | contrast | invert | haptics | edge   (stored under "lrdl")
DS.toast(msg, ms)          // visible toast + role=status live region
DS.confetti(count)         // ink-edged confetti (off under reduced motion)
DS.burst(x, y, n, d)       // tap / copy particle burst
DS.haptic(pattern)         // guarded navigator.vibrate
DS.motionOff()             // prefers-reduced-motion or html.no-motion
DS.countUp(el, to, dur)
DS.glow(root)              // cursor spotlight (off under reduced motion)
DS.a11y.announce(msg)      // screen-reader live region
```
