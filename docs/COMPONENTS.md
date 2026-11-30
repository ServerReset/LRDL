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
  and hidden-tab fallbacks.
- **segmented** — `role=radiogroup`/`radio` + `aria-checked`.

Runtime helpers: `UI.setSlider(id, v)`, `UI.setSelect(id, v)`,
`UI.toggleDisc(idOrEl, open)`.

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

The movable glass dock (drag, fling, edge-snap, morph into a settings card, the
active blob, lane inset) is the reference floating bar. Its look comes from the
shared tokens (`30% paper + blur(22px) saturate(1.7)`, `--spring`) and its
accessibility is shared (`DS.a11y.focusTrap`, labelled `<nav>`, forced-colours,
reduced-motion). The physics currently live in the front door
(`lordreset/public/assets/js/site.js`); packaging them as a `UI.dock(config)`
factory in LRDL is the next extraction.

## Feedback runtime

```js
DS.toast(msg, ms)          // visible toast + role=status live region
DS.confetti(count)         // ink-edged confetti (off under reduced motion)
DS.burst(x, y, n, d)       // tap / copy particle burst
DS.haptic(pattern)         // guarded navigator.vibrate
DS.motionOff()             // prefers-reduced-motion or html.no-motion
DS.countUp(el, to, dur)
DS.glow(root)              // cursor spotlight (off under reduced motion)
```
