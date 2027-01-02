> **v6 is the current layer.** This file describes the v5-era factory API

> **Deprecated.** Build with v10: see [V10.md](V10.md).
> (`window.DS.UI`). In v6 a page is plain tags - `<lrdl-panel>`, not
> `UI.panel()` - with one import. Read [`V6.md`](V6.md) for the tag set,
> the standard attributes, islands and the page recipe; this file stays as the
> reference for what each component is.

# Components

Everything on a page is an LRDL component. Build pages by placing components,
not by writing bespoke markup. `window.DS.UI` is the factory; `window.DS` is the
runtime.

Colour, spacing, radii, motion and interaction live in
[`tokens.css`](PALETTE.md). A component never names a raw colour — it names a
token, so one palette change re-skins every site and every state.

Demos: [`media/`](media/) has short clips of each interaction.

## Primitives

```js
UI.button({ label, act, name, tone, size, type, cls, id })
// tone: ink | ghost | sun | mint | rust | plain | danger
// size: xs | sm | md (default) | lg      (add cls: "wide-btn" for full width)

UI.field({ id, label, name, type, value, placeholder, hint, required, cls })
// one labelled input; the label wraps it, so a click focuses the field

UI.row({ lead, label, sub, body, trail, icon, act, name, cls, glyph, glyphKey })
// the only stacked line: dropdown options, fold heads, rules, player lines,
// log lines, settings actions, room facts. A `row` with `act` is a <button>.

UI.panel({ title, kicker, actions, body, cls, id })
UI.stat({ label, value, id, tone })            // mint | rust | sun | sky
```

## Controls

```js
UI.select({ id, inputId, name, options, value })      // multiple-choice pop-up
UI.slider({ id, inputId, name, min, max, value, label, steps, cls })  // no <input range>
UI.fold({ id, title, body, cls, open })               // animated disclosure, no <details>
UI.segmented({ kind, options, value })                // multiple-choice cards
```

All four are keyboard-operable and ARIA-complete out of the box:

- **select** — `role=listbox`/`option`, `aria-expanded`, closes on pick, outside
  click or **Escape**.
- **slider** — `role=slider` + `aria-valuemin/max/now`, Arrow/Home/End, pointer
  drag, animated fill + bubble + tick labels.
- **fold** — `aria-expanded`, height/opacity animation with reduced-motion and
  hidden-tab fallbacks. It stays **neutral in every state**: same glass surface
  collapsed, hovered, pressed and open (no yellow fill, no sideways jump — the
  header only gets a 5% ink tint on hover, and the `+` glyph rotates to `×`).
- **segmented** — `role=radiogroup`/`radio` + `aria-checked`, roving tabindex,
  click or Arrow/Home/End to choose, a `segchange` event on the root, and the
  pop animation + haptic on every pick.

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

## Common components

The everyday pieces a site needs, all built on the standard base (so they dodge,
haptic and share the frosted-glass surfaces):

```js
UI.divider({ label, start })
UI.badge({ text, tone: "neutral|ok|warn|bad|info", dot })
UI.alert({ tone: "info|ok|warn|bad", title, body, icon })
UI.progress({ value, max, label })
UI.kbd(text)
UI.avatarGroup(names, max)
UI.tabs({ id, tabs: [{ id, label, body }], active })
UI.table({ head, rows })
UI.empty({ icon, title, body, action })
UI.modal({ id, title, body, actions }); UI.openModal(id); UI.closeModal(id)
UI.bottombar({ id, name, accent, href, actions, label, hidden })   // brand/service bar
UI.showBottombar(on, id)   // optional: show/hide it per screen
```

## Brand / service bar

One floating glass pill that just names the app — the same bar the just1 site
uses. It is entirely optional and deliberately small: a name, an optional
italic accent, and optional actions.

```js
// just the name
UI.bottombar({ name: "Lord Reset" });

// name + accent + actions (any UI.button / link)
UI.bottombar({
  name: "just", accent: "one!",
  actions: UI.button({ label: "rules", size: "sm", tone: "ghost" }),
});

UI.showBottombar(false); // hide it on a screen, true to bring it back
```

It composes with everything else automatically:

- **Above the dock** — it offsets by the dock's bottom clearance and animates
  with it; if the dock is on the top edge the bar simply sits at the bottom.
- **Toasts clear it** — the runtime measures the bar (`--brandbar-h`) and the
  toast stack sits above it, above the dock.
- **Page padding** — `body.has-brandbar` reserves room so the last section is
  never hidden behind it (and it adds to the dock's own bottom padding).
- **Glass + motion + a11y** — frosted glass, spring rise-in, `role=contentinfo`,
  reduced-motion off switch.

## Hero, and the rest of a page

```js
UI.hero({ eyebrow, lines, lead, actions, panel, id, cls })
// lines: [{ text, style: "serif"|"wide"|"mid", em: "word" }]
// eyebrow splits on " / " into a masthead; panel is any markup (metrics fit)

UI.metrics({ items: [{ value, label, note }] })   // big numbers, hairline dividers
UI.quote({ text, cite, role })                    // serif pull quote + rust rule
UI.cta({ title, body, actions })                  // closing band
UI.steps({ items: [{ title, body }] })            // numbered, hairline separators
UI.code({ code, lang, copy })                     // dark block + copy button
UI.skeleton({ media, lines, label })              // loading state
```

Dividers are part of the same family — one component, four looks:

```js
UI.divider({ label, start })            // labelled rule
UI.divider({ label, subtle: true })     // 1px hairline, quieter
UI.divider({ bare: true })              // unlabelled rule
UI.divider({ label, vertical: true })   // separator between columns
```

### Blocks, text and layout modules

Everything is built from small pieces you place yourself:

```js
UI.text({ as, size, text, lines })   // size: display | title | lead | body | meta | eyebrow
UI.block({ title, body, actions, tone })   // the plain surface (tone: "" | flat | tint)
UI.media({ src, alt, ratio, caption })     // framed image, or a patterned placeholder
UI.meta({ items })                          // the small dot-separated line
UI.list({ items, ordered })                 // dots or numbers; items can be {title, body}
UI.icon(path, { size, label })              // one inline svg, currentColor
UI.stack({ items, gap, tight })             // column
UI.cluster({ items, gap })                  // wrapping row
UI.grid({ items, min })                     // auto-fit grid, min column width
UI.spacer({ size })                         // explicit breathing room
```

The page header is those pieces, side by side — no wrapper component needed:

```html
<div class="header">
  <div class="header-copy">
    ${UI.masthead(...)}
    ${UI.text({ as: "h1", size: "display", lines })}
    ${UI.text({ size: "lead", text })}
    ${UI.actions({ items })}
  </div>
  <div class="header-panel">${UI.metrics(...)}</div>
</div>
```

The top header is **four small modules**, not one blob:

```js
UI.masthead({ label: "A / B" })        // or parts: ["A","B"] — the eyebrow line
UI.display({ lines, as, id, cls })     // stacked lines; style serif|wide|mid, em italicises a word
UI.lede({ text, cls })                 // the one lead paragraph
UI.actions({ items, cls })             // the button row (items: markup or array)
UI.sectionHead({ kicker, title, lead, note, action })   // every section's head
```

`UI.hero` is only the layout container around them — every slot takes data or a
prebuilt module, so the same pieces work on their own:

```js
UI.hero({
  eyebrow: UI.masthead({ parts: ["LRDL", "shared component library"] }),
  display: UI.display({ lines: [{ text: "One design language.", em: "language." },
                                { text: "Every page.", style: "wide" }] }),
  lead: UI.lede({ text: "…" }),
  actions: UI.actions({ items: [UI.button({ label: "Browse" })] }),
  panel: UI.metrics({ items: [...] }),
});
```

It reflows to a single column by the container's own width, so a docked side
panel stacks it instead of squeezing it.

## Media

Photos, players and local files, in the same palette and type. Geometry follows
Material 3 expressive — large radii, tonal fills, a soft lift — but every colour
is a token.

```js
UI.photoTile({ src, alt, label, meta, cls })
// 4:3 by default (add cls: "is-wide" for 16:9), gradient caption band

UI.photoCarousel({ id, items, label })
// items: [{ type, src, poster, alt, label, meta, ratio, html }]
// type: image | video | audio (inferred from the file, or an explicit type);
// `html` makes a custom slide. `ratio` (w/h) keeps the layout stable before
// the file loads; images and videos otherwise measure themselves on load.
// video: muted + loop + playsinline, poster, and only the one in view plays
//        (tap the card or its corner button to pause); a ▶ tag marks it.
// audio: a tone sleeve with a big ♪, the title/meta, and a custom transport
//        (play/pause, seek, time) — no native control strip.

UI.mediaPlayer({ title, artist, art, time, total, cls })
// now-playing card; the centre button toggles .is-playing and animates the fill

UI.audioPlayer({ src, title, artist, art, cls })
// art + native <audio controls>; no art gives the note glyph

UI.fileViewer({ src, name, kind, size, note, cls })
// kind: image | audio | text | pdf | other
// image → contained preview (max 340px), audio → native controls,
// text/pdf → inline iframe, other → blank state. Header always carries the
// kind badge, the name, the size and an Open link.
```

A slide can be **anything**: photos (boxed to their own ratio), videos (muted
autoplay while centred, a poster before they load, a pause button), audio (a
small record sleeve with its own transport) or your own HTML. Only the slide at
the safe edge plays; leaving a video or audio slide pauses it, and duplicate
slides in the loop are inert.

The carousel is **adaptive to the photos**: each slide is boxed to its own
ratio at one shared strip height, capped to the safe column so nothing is
cropped and the photo in view never sits behind the bar. The strip itself is
**full-bleed** — it runs to the visible viewport edges and the other photos pass
under a side rail while you pan — but the snap position, the photo in view and
the arrows all sit in the safe column (`max(--bl, --toast-l)`). It is excluded
from the dodge (`[data-bleed]`) and turns the bleed off while a panel is open.

It is **infinite**: one clone set is laid either side and the strip hops by a
set whenever it scrolls past the middle, so the arrows and a swipe keep going in
either direction. The dock announces `lrdl:frame` when the free strip moves, and
the carousel re-aligns the current photo to the new safe edge.

The arrows page **exactly one slide**: they read the slide at the safe edge and
scroll to its neighbour's own snap position, so mixed widths don't make a click
jump. While the bar is in your hand the arrows fade out and stop taking
pointers (the bar can be sitting on them). Snapping is `scroll-snap-stop:
always`, so a fast flick can't skip a slide.

The media cards are **size containers**: their layout follows their own width,
not the window's, so a 331px card inside a 440px window (or beside a side rail)
still stacks correctly. The player stacks under 560px, the audio puts its
transport across the card under 400px, the file viewer hides its size label
under 480px, and carousel slides are 44/58/78/84% of the carousel's own width.
Every card carries `min-width: 0; max-width: 100%` so it can never outgrow its
column and slip under the dock.

Players and carousels are inert markup until `UI.wireMedia()` runs; it delegates
the arrow clicks and play toggles and is idempotent (safe to call again after
injecting more markup). `app.js` calls it once the sections exist.

```js
UI.wireMedia();          // arrows, play/pause, scroll-state
window.dispatchEvent(new Event("lrdl:media"));   // re-wire after new markup
```

Everything is same-origin and local — no uploads, no third-party embeds. The
page supplies files; the components never fetch on their own beyond the lazy
images and the media elements themselves.

## Layout & page sections

A deliberately **small** set — fewer, higher-quality components, not a kitchen
sink:

```js
UI.section({ id, index, kicker, title, lead, note, action, body, cls, head })
// <section> + a chapter-opener .section-head. `index` ("01") is the huge rust
// numeral; `kicker` is the small ruled label above the title; `lead` is the
// sentence under it. The head is framed by two full-width rules.

UI.group({ id, title, lead, meta, body })
// One subheading inside a section: an automatically numbered group head
// (01, 02 … per section) with a rule and an optional count ("3 components"),
// the lead, then the components.

UI.demo({ id, title, body })
// One component under a group: a numbered specimen label (01, 02 … per group)
// with a hairline, then the component itself.

UI.card({ variant, ... })
// One card, three variants:
//   variant:"surface" (default) → the base panel  (kicker, title, actions, body)
//   variant:"work"              → a tilted sticker (num, title, body, links)
//   variant:"sun"               → a sun callout    (body)

UI.marquee(words)   // the scrolling sun band

// The page hierarchy the dock reads: h2 (section) → h3[id] (group) →
// h4[id] (component). Sections are numbered with `index`; groups and demos get
// their numbers from CSS counters, so adding one renumbers the rest.
```

Everything else is the primitives + controls + the dock. The CSS classes
(`.wrap`, `.section`, `.section-head`, `.auto-grid`, `.stack`, `.cluster`,
`.tags`, …) live in `layout.css` and are usable in static HTML.

Sizing is fluid: section rhythm, card padding and the auto-grid (`repeat(auto-fit,
minmax(min(100%,260px),1fr))`) scale with the viewport, so a wide screen fills
with more columns instead of a stranded column.

## The floating bar (dock)

```js
const dock = UI.dock({
  label: "Site",
  settingsTitle: "Settings",
  items: [{ href: "#top", label: "Home", icon: "<path …/>", current: true }, …],
  sections: ["#top", "#about", "#work"],     // scroll-spy
  components: ".masthead, .hero-title, .sticker, .section-head",  // reflow targets
  appSettings: [{ id: "sound", label: "Sound", hint: "…", checked: true, onChange(v) {} }],
  onSettingsChange(key) {},
});
// dock.place("bottom"|"top"|"left"|"right"), dock.open(), dock.close(), dock.toggle()
```

The dock lives in its own module, **`dock.js`** (loaded after `ui.js`), with
**`dock.css`**. It is built as a state machine — one `state` object, one
geometry source (`offsetWidth`, never estimates), one render pass per change —
so a gesture can't leave it half-applied. Every part is configurable:

```js
UI.dock({
  label: "LRDL",
  contentsTitle: "Contents",   // the outline card's title
  labels: "auto",              // auto | always | never
  railWidth: 40,               // vertical rail item size
  gap: 3,
  dodge: true,                 // per-component dodge around the bar/panel
  sheetBelow: 640,             // phones get a scrimmed pop-up card
  cardAbove: 1024,             // enough room for a full-height side panel
  cardSides: { top: "left", bottom: "right", left: "left", right: "right" },
  spy: true,
  defaultEdge: "auto",         // auto = device default
  // the nav reads the page's heading tree: section → group → component
  navSelector: "#app section[id]",
  levels: ["h3", "h4"],
});
```

The tree comes from real headings: each section's `h2` label (or `data-nav`),
its `h3[id]` groups, and the `h4[id]` components inside each group. `UI.group`
and `UI.demo` render that structure:

```js
UI.section({ id: "cards", title: "Cards", body: `
  ${UI.group({ id: "grp-cards-surfaces", title: "Surfaces", body: `
    ${UI.demo({ id: "demo-card", title: "Card", body: UI.card({ ... }) })}
  ` })}
` });
```

The bar is **one row** of section headings; subheadings and sub-subheadings
live in the contents card. A second row would be a reserved band, and a band
belongs only on a vertical rail. When the labels don't fit they condense to
icons (40 → 36 → 34px) before the bar gives up and becomes the labelled
contents button plus the gear.

**There is no scrolling in the bar, and the bar never changes size while you
scroll.** With a horizontal bar the page gets extra space at the top or bottom
(the bar's height + a gap) so the first/last content is never covered; the bar
itself never reserves a lane or a second row. With a vertical rail the page
stays full width and the components that cross it dodge. Measured after every
change:

1. labels don't fit → icons (36 / 34px);
2. icons don't fit → the labelled contents button + gear (the bar is still a
   bar, never a two-circle pill).

The contents button expands the same element into the outline card — a
chronological list of every heading, subheading and sub-subheading. Tapping a
row scrolls there and closes the card; the current item is marked. Settings and
contents share the same expanding element and card geometry. The cards may
scroll vertically when their list is long; only the bar itself never scrolls.

The outline is dressed like a printed table of contents:

- a **sticky header** ("On this page" / Contents) that stays while the list
  scrolls;
- a sun **now sticker** with the current chapter's number, its title and
  `4 / 9`;
- a thin **scroll-progress rule** under it, filled with rust → sun → mint;
- chapters numbered `01`, `02` … in serif with count badges (`8` entries);
- groups numbered `04.01` etc.; components indented with a bullet;
- the current **chapter is an ink sticker**, the current **group a sun one**,
  the current **component mint** — all with hard offset shadows.

See [`media/outline.mp4`](media/outline.mp4) for the interaction.

The returned handle is the live element plus a small API:

```js
const dock = UI.dock({ ... });
dock.place("left");   // move it (same path as a drop)
dock.open();          // settings
dock.openOutline();   // contents
dock.close(); dock.toggle();
dock.refresh();       // re-read the heading tree after a DOM change
dock.state();         // { edge, tier, mode, expanded }
dock.audit();         // { visible, boxes } — components still under the bar
```

`audit()` is the regression check: at every scroll position with the rail or
panel on a side, `visible` must be `0` (the dodge keeps content out of it).

Toasts (`DS.toast`) are a content-area overlay, not a viewport-centred box:
`applyBody` publishes `--toast-l/r/t/b` from the rail/panel width, the bar's
edge and the safe insets, and the host spans exactly that space. Toasts are
content-sized (180–520px, wrapping on a phone), centred in what is left, and
the host slides (0.28s) when the bar or card moves. Each toast grows from zero
height with a spring fade, and dismissing collapses its height so the stack
closes instead of jumping.

Navigation is **tap-only**: tapping a section scrolls to it and updates the
highlight. There is no scrub gesture. Dragging the bar — including from the
active item or the contents/gear buttons — only moves the dock, so a drag
never changes the page position.

A side rail does **not** narrow the page: the content keeps its full width and
the components that cross the rail shift/shrink around it. While the bar is in
your hand the previewed edge drives the same dodge, so nothing expands under it
and snaps back; dropping at a side re-dodges, dropping at the top/bottom
releases it. The phone settings/contents card is a scrimmed pop-up that pops in place.

Safe areas are part of the geometry, not a CSS afterthought: `targetFor`,
`cardTarget`, the dodge pads and the drag clamp all read
`--safe-top/right/bottom/left` (from `env(safe-area-inset-*)`), so a rail or a
card never sits under a notch and the open/close path stays inside the safe
area.

It is a movable floating bar modelled on the front door's dock:

- **Drag to any edge.** Pick it up and release — it snaps to the nearest edge
  (or the throw direction). The settings "Bar edge" buttons are the keyboard path.
- **It reorients.** Top/bottom = a horizontal text bar; left/right = a vertical
  icon rail. The change animates (FLIP), so icons stay put.
- **Only the current item is a circle.** Inactive rail items are bare icons — no
  decorative rings. The single moving highlight (ink circle in icon mode, ink pill
  in text mode) is the "you are here" marker.
- **Auto-nav.** Pass `autoNav: true` (and optionally `navSelector`, default
  `section[id]`) and the bar is generated from the page's sections **in document
  order**, taking each section's `data-nav` / `data-icon` (which `UI.section`
  emits). Move or add a section and the bar follows automatically via a
  `MutationObserver` — no bar config to touch.
- **Phone card = scrimmed pop-up; rail = dodge.** On a phone (≤640px) the
  settings card pops in place over a `--scrim` veil (scale 0.94→1, fade), not
  as a sheet sliding over the page. It never takes the rail's lane: the bar's
  dodge stays underneath, so the content does not shift on open or on collapse.
  The rail still keeps content out of its 54px.
- **Side rail = per-component dodge.** A left/right rail leaves the page full
  width and shifts/shrinks only the components that cross it (54px rail + 24px
  pad + shadow), returning them when they leave the band. There is no permanent
  gutter and no full-width flash when a card closes.
- **Horizontal bars own page space, not a lane.** A top/bottom bar adds its
  height plus a gap to that page edge, so the first/last content is never under
  it. The bar is a single row; mid-page content still scrolls behind it.
- **Measured drop preview, near edges only.** Within 110px of an edge the bar
  shows an empty glass placeholder at that edge (no icons, no bar copy); in the
  middle there is no preview at all. The placeholder is measured by laying the
  bar out for the target edge — orientation, label/icon tier and collapse
  state — so it is the exact footprint of the drop (a vertical rail dragged to
  the top previews the 1189×66 top bar, and vice versa). A side dodge is
  already previewed, so the components don't jump on drop.
- **Pop-ups pop, they don't slide.** Below the panel width the card is an
  overlay with a scrim. It opens in place (scale 0.94→1 + fade, 240ms), closes
  with a 200ms fade-out, and the scrim closes it on tap; Escape and focus
  return are unchanged. The bar's lane/reserve is held throughout.
- **Wide card = a tall side panel.** ≥1024px the settings/contents card is a
  full-height panel docked to the side (420px at 1360, 300px at 900/760). The
  page stays **full width** (`wrap 1313` at 1360, `853` at 900, `713` at 760)
  and each component shifts/shrinks around the panel (the `beside-left` /
  `beside-right` dodge). The **top** edge pulls it to the **left**, the
  **bottom** edge to the **right** (side edges keep their side). Below 1024 it
  is always a centred pop-up over a scrim — never a side-by-side column that
  squeezes the page. Side bars centre the pop-up; top/bottom bars keep a sheet
  at that edge.
- **Default edge by device.** With no saved choice: computers (≥1024px) get
  the **top**, phones (≤640px) the **bottom**, landscape tablets (wide but not
  wide enough) the **side**. Resizing/rotating re-applies the default until you
  drag the bar yourself.
- **The rail is slim** (54px: 40px items + 5px padding).
- **Too many items → collapse, never scroll.** Labels condense to icons
  (40 → 36 → 34px); if those still don't fit, the bar becomes the labelled
  contents button and the gear — still a bar, never a two-circle pill.
- **Tap to navigate.** Tapping a section scrolls to it. The active item is a
  normal tap target — dragging anywhere on the bar only moves the dock.
- **Live drop preview.** While dragging, an empty glass placeholder previews
  the target edge — no icons, no bar copy, only near an edge — at the bar's
  measured size for that edge (not the shape it has in your hand).
- **Tapping a link animates the page** to that section (smooth scroll) and
  updates the highlight.
- **Labels only when they fit.** There are no width breakpoints: the bar
  measures its labelled row against the viewport and drops to icon-only the
  moment it wouldn't fit, then shrinks the icons (40 → 36 → 34px). A vertical
  rail keeps 40px icons and collapses to the contents control if the height
  doesn't fit.
- **Settings dodges the page** on wide screens (≥1024px): the card is a
  full-height side panel, the content keeps its full width and the components
  that cross the panel shift and shrink around it (nothing is permanently
  narrowed). Narrow screens pop it up over a scrim; phones too. A pop-up keeps
  the bar's reserved space, so the page never shifts when it opens or closes.
  The bar and the panel share the same 40%-paper / blur-40 glass; the panel's glass is a
  fixed-size layer clipped by the animating shell, so there is never an
  unglassed frame.
- **One section, no bar.** If auto-nav would only produce a single item the
  dock hides itself and gives the page its space back.
- **Scrolling never moves the bar.** It is anchored to the visible viewport
  (phone URL bar included) and snaps rather than tweening when the viewport
  changes size, so it reads as glued to the edge instead of sliding.
- **The section highlight has hysteresis** (28px deadband): jiggling the scroll
  around a section boundary doesn't flip it back and forth.
- **Small screens:** the icons shrink to 34px before the bar becomes the
  labelled contents button + gear (172px at 390, tested down to 320); the
  contents card carries the full nav.
- Pressing the gear expands **the bar itself** — the same element — into a
  **frosted-glass** settings card (`backdrop-filter: blur(40px) saturate(1.8)`
  on a 40% paper tint); the content fades/scales in *as* the bar grows, and on close it fades
  out before the glass collapses back onto the bar. It holds every accessibility
  setting plus one app slot (`appSettings`).
- **Scroll-spy:** the ink highlight follows the section in view in real time
  (with `autoNav` the spy list is the sections themselves).
- **Big on phones:** the pop-up fills most of the screen over a scrim; the page
  behind stays exactly where it was (bar reserve kept).
- Fully accessible: labelled `<nav>`, `aria-expanded`/`aria-controls`, focus trap,
  Escape, focus return, reduced-motion. Preferences persist through `DS.prefs`.

## Building a component (the standard base)

Every factory emits a root with **`data-lrdl`**. From that one marker, the standard
behaviour follows automatically:

- **Full-width page (soft dodge).** The page is never permanently narrowed.
  A side rail or an open side panel shifts/shrinks only the components that
  cross it (bar/panel width + 24px pad + shadow), and they return to full width
  when they leave the band.
- **Horizontal bars float over the page.** A top/bottom bar is an overlay: the
  page scrolls behind it (no reserved band, no clipping shell), and the page
  gets the bar's height + 22px at that edge. Its items are still read as a
  surface because the bar is glass.
- **Vertical rails dodge, not reserve.** A left/right rail keeps the content
  full width; components that enter its band get `--lane-x`, those that leave
  drop it.
- **Picked up = preview dodge.** The moment a drag starts the bar floats. A
  side rail keeps its settled dodge while you hold it; the previewed edge takes
  over when you move toward another edge. A side preview puts the page at full
  width and eases the dodge in *with* the page column (the `.wrap` width
  animates from 1160→1313 while the margin goes 0→76), so the title stays at
  92–93px instead of popping on drop. On drop the destination dodge is already
  applied and the bar slides/morphs into its spot.
- **The dock is never its own dodge target.** `componentEls` excludes anything
  inside the nav, so the settings card's rows keep their full width when it is
  open beside the page.
- **One shared dodge animation.** `animateDodge()` captures the painted
  geometry, applies the new dodge, and lets the registered `--lane-x` length
  transition for every `lrdl-lane-target` together (0.38s, cubic-bezier). It
  runs on panel open/close, edge changes and the drag preview; scroll updates
  stay instant. Reduced-motion skips it. No component opts in or implements
  its own version.
- **Dodge** — universal and edge-independent: whichever edge the bar is on,
  every `[data-lrdl]` block it actually overlaps moves out of its band by
  exactly the overlap (no fixed 96px cap). Nested components don't compound —
  the outermost one carries the shift. On a left/right rail every in-flow
  component that crosses the band is shifted horizontally (`--lane-x`) while
  the page keeps its full width; on a top/bottom bar the body padding keeps
  flow content clear, so only positioned (sticky/fixed) elements are shifted
  (`--lane-y`). Insets are re-measured each pass with a short cache, so
  scrolling and resizing stay tight.
- **Haptics** — a delegated `click`/`change` handler buzzes interactive
  components; the slider buzzes per step.
- **A11y & motion** — focus rings, forced-colours, reduced-motion and the ARIA on
  the controls are shared CSS/JS.

Two factories deliberately carry no `data-lrdl`: `UI.section` (a full-width page
band must not shift) and `UI.modal` (a fixed dialog must not move). Everything
inside them still dodges normally.

So a new component is just:

```js
UI.component("div", { cls: "panel thing", html: "…" }); // data-lrdl included
// or a factory returning markup that uses the standard classes + data-lrdl
```

## Floating windows (panes, pop-ups, dialogs)

Every floating window — the contents card, the settings card/popover, a modal —
shares three rules:

- **One spring.** Opening and closing animate width, height and travel with the
  bar's own spring (`cubic-bezier(0.34, 1.5, 0.64, 1)` and the overshoot
  `1.56` on travel), and the bar lands with the same `DS.overshoot` bounce it
  uses on an edge change. There is no separate "pop-up" motion language.
- **One history entry.** `DS.overlay.push(id, close)` records a history entry;
  Back closes the newest window instead of leaving the page. Closing by hand
  gives the entry back (`DS.overlay.drop`), so one Back press = one window.
  `DS.overlay.setHash("#id")` lets a chapter click write the hash without
  losing it to the closing entry.
- **One blur ramp.** The edge bands are progressive: a light `blur(2px)` across
  the band, `blur(7px)` through the middle, `blur(16px)` only at the edge —
  each masked with its own gradient — so the fade never ends in a hard line.

```js
Dock settings → **Dodge content** turns the wrap-around shift off (`DS.prefs`
key `dodge`); the bar then floats over the page instead of moving text out of
its way, and `dock.dodge(false)` does the same from code.

DS.overlay.push("panel:1", () => close());   // open
DS.overlay.drop("panel:1");                  // close by hand (gives the entry back)
DS.overlay.open("panel:1");                  // is it open?
```

## Scroll reveal

Call it once after the markup exists. Components enter with a short rise and
leave in the direction they went; both are Web Animations, so a component that
is also a `.lrdl-lane-target` keeps its lane transition.

```js
DS.revealOnScroll();                    // the whole page
DS.revealOnScroll(rootEl, { selector }); // or one container / a custom set
```

- Targets the outermost `[data-lrdl]` plus the structural heads and leads
  (`.section-head`, `.group-head`, `.demo-head`, `.masthead`, `.lede`,
  `.actions`, `.hero-foot`). A button inside a revealed card doesn't animate on
  its own.
- Never touches `.dock`, its panes, modals, toasts or anything fixed/sticky.
- Entries stagger by 40ms (capped at four), exits don't.
- Motion off (`DS.motionOff()` or `prefers-reduced-motion`) skips the whole
  thing, and CSS forces anything marked visible — the page can't be left blank.
- Call it in the same task as the markup injection, so nothing paints visible
  and then disappears.

## Interaction (one language, every control)

| state | what happens |
|---|---|
| hover (fine pointer) | buttons/pills/chips lift `--lift` (−2px), cards/stickers `--lift-card` (−4px); rows shift 3px; surfaces that can't move tint instead |
| press | everything settles to `scale(--press)` (0.97) over `--dur-fast` |
| focus | the same 3px rust ring via `:focus-visible`, everywhere |
| touch | the hover lift is dropped (`@media (hover: none)`), press still fires |
| reduced motion | reveals, marquees, glows, toasts and skeletons stop; nothing jumps |
| expand/collapse | every open (fold, modal, select menu, tab panel) ends with the same 420ms overshoot (`DS.overshoot`) |
| shadow | one hard `6px 6px 0` surface shadow for every card; the shadow's bottom-right extent counts as component footprint |

The values are tokens (`--lift`, `--lift-card`, `--press`, `--dur`, `--dur-slow`,
`--focus-ring`), so retuning the feel is one edit, not 40.

## Feedback runtime

```js
DS.prefs.get(key); DS.prefs.set(key, value); DS.prefs.all(); DS.prefs.reset()
// theme | motion | contrast | invert | haptics | edge   (stored under "lrdl")
DS.toast(msg, ms)          // stacked, animated toast (see below)
DS.toast({ text, tone, icon, ms })   // tone: ok | warn | bad | info
DS.dismissToasts()         // clear the whole stack
DS.confetti(count)         // ink-edged confetti (off under reduced motion)
DS.burst(x, y, n, d)       // tap / copy particle burst
DS.haptic(pattern)         // guarded navigator.vibrate
DS.motionOff()             // prefers-reduced-motion or html.no-motion
DS.countUp(el, to, dur)
DS.glow(root)              // cursor spotlight (off under reduced motion)
DS.a11y.announce(msg)      // screen-reader live region
```

## Toasts

`DS.toast` renders into one shared stack (`#lrdl-toasts`, `aria-live="polite"`),
so messages accumulate instead of overwriting each other.

```js
DS.toast("Saved.");
DS.toast("Saved.", 4000);                                  // lifetime, 0 = sticky
DS.toast({ text: "All green.", tone: "ok" });
DS.toast({ title: "Deleted", text: "The draft is in the bin.", tone: "warn",
           action: { label: "Undo", onClick: () => restore() } });
DS.dismissToasts();
```

Each toast is a **card**, not a pill:

- a tone badge (`ok` mint ✓, `warn` sun !, `bad` rust ×, `info` sky i, or your
  own `icon`), a bold title and a soft line, an optional action pill, a quiet
  close, and a 2px life bar in the tone;
- the surface is the tone at 9% over paper, 2px ink, 22px radius, with a small
  offset shadow in the tone — it reads as a sticker on the page, not a dark
  overlay;
- enter and exit are a **grid-row unfold** plus the inner card's spring, so the
  stack closes the gap instead of jumping; the card keeps its natural height,
  nothing is measured in JS;
- **swipe a card sideways** to throw it away (over 64px), the card follows the
  finger and springs back otherwise;
- hovering or focusing pauses the timer *and* the life bar, so it never
  vanishes mid-read; clicking the action runs it and dismisses the toast;
- up to 4 live; a 5th evicts the oldest. Newest sits nearest the dock.

It stays out of the bar's way on every edge: the dock publishes
`--dock-clear-x` / `--dock-clear-y`, so the stack sits above a bottom bar, below
a top bar, and centred in the space left beside a rail or an open card.

## Haptics

Every interactive component is haptic out of the box: `ui.js` delegates `click`
(buttons, pills, chips, dock links/gear, segmented, select, fold heads,
slider ticks) and `change` (checkbox/switch) to `DS.haptic`; the slider buzzes on
each value change. Guarded by `navigator.vibrate` and the Haptics setting, so it
is a no-op on desktop.
