# Dock — the requirements

> **Deprecated.** Build with v10: see [V10.md](V10.md).

The single, current list of what the dock must do. Superseded ideas are not
included; where a requirement replaced an earlier one, only the replacement is
listed.

1. Movable to all four edges by dragging; snaps to the nearest edge or the
   throw direction.
2. Reorients per edge: top/bottom is a horizontal labelled bar, left/right is a
   vertical icon rail.
3. The vertical ↔ horizontal change is quick, seamless, bouncy and fluid.
4. It animates directly to the final state — never animates to an intermediate
   state and then snaps.
5. Dropping it in the middle never animates it into a circle.
6. Default edge by device: phone → bottom, computer → top, wider-than-tall
   (tablet) → side. A dragged edge is remembered.
7. It is never jumpy on scroll — it doesn't hide, slide, drift or change size;
   it stays anchored to the visible viewport. The subheading row keeps its
   height even for a section without subheadings, so the bar's end caps never
   change shape.
8. Settings is the same element expanding into a card — a docked side panel on
   wide screens, a scrimmed pop-up on phones — not a separate dialog tree.
9. On wide screens (≥1024px, where the page keeps a comfortable column) the
   settings/contents card becomes a tall, docked
   side panel — full height, on the side — while the page stays full width and
   its components dodge around the panel.
10. Card placement on large screens: top edge → left, bottom edge → right,
    left/right edges keep their side. Never a centred pop-up.
11. On a phone or small tablet (below the panel width) the settings card is a
    pop-up: it appears in place over a scrim (scale/fade), not as a sheet
    sliding over the page and never as a side-by-side column that squeezes the
    content. The page keeps the bar's reserved space underneath, so
    opening/closing never shifts content. Side bars centre it; top/bottom keep
    a sheet at that edge.
12. Expanding/collapsing uses the universal overshoot (bounce) on its
    position; the content never reflows while the shell moves, and the card
    keeps its glass for the whole transition.
13. Dodging is standard on every component — built into the component base.
14. The page is always full width. With the bar on a side, the components that
    cross the rail shift and shrink around it (the dodge), instead of the whole
    page being permanently narrowed.
15. With the bar on the top or bottom, the page adds the bar's height plus a
    gap at that page edge (top or bottom, whichever the bar is on), so the
    first/last content is never covered. There is no lane or second row in the
    bar, and the first section loses its own opener so the reserve stays small.
15b. **The dodge can be turned off.** Settings → Content → *Dodge content*
    (`DS.prefs` key `dodge`, `"0"` = off) clears every shift immediately and
    keeps the page full width; the bar then floats over the content. The choice
    is remembered per browser and is also exposed as `dock.dodge(on)`. With it
    off, `html.no-dodge` is set.
16. The dodge is live: components in the rail's band shift, components leaving
    the band return to full width, at every scroll position. The band test is
    **hysteretic** (24px to enter, 32px to leave) so a corner hovering on the
    boundary cannot flicker on/off, and it runs on the cheap rect before any
    computed style is read — an element nowhere near the rail costs one
    `getBoundingClientRect`, not a style recalc. The dock's own
    card content is never dodged against itself. Shifts and width changes use
    one shared eased animation (0.38s) whenever the rail/panel/edge changes,
    via the registered `--lane-x` length.
17. While the bar is in your hand it is **centred on the pointer and floats
    with it on both axes**; it leaves the dock and grows a little over a deeper
    cast shadow. The dodge, the hug and the reserved top/bottom band are
    already the final ones for the edge it would drop on: a side target hugs
    the *slot*, not the floating box, so the text is already wrapped where the
    bar will land and does not re-wrap on release.
17b. **The bar shows the real target edge.** The nearest edge is the target; a
    side target is the rail, a top/bottom target is the real bar, measured
    against the viewport (condensed or bare if it has to be). When the target
    changes, the **live bar itself resizes** to that edge (340 ms width/height,
    content reflowing, labels collapsing by width). No clone, no ghost, no
    opacity crossfade, no second preview layer: the shape you hold is the shape
    that docks. The moving bar uses a translucent fill **without a live
    backdrop filter** — a moving blur over an animated page repaints the whole
    document every frame (60fps → 20fps measured); the static cards keep real
    glass.
17a. A pop-up never takes over the bar's lane: the bar's page space (side lane
    or top/bottom reserve) stays exactly as it was while the pop-up is open, so
    content does not shift on open or collapse back on close.
18. Dropping **snaps** the live bar into the target edge's slot (one 380 ms
    motion); the page is already laid out for that edge. Nothing resizes,
    restyles or changes content on release — only the position settles.
19. On a phone the settings/contents card is a sheet; the rail's dodge still
    applies to the components under it.
20. Fixed/sticky elements dodge a horizontal bar.
21. The drop shadow counts as part of the component's footprint when dodging.
22. The nav is built from the page's heading hierarchy in document order — a
    heading per section on the bar, its subheadings and sub-subheadings in the
    contents card — and updates automatically when the page changes.
23. Labels show only when they fit, icons only when they don't — all measured
    dynamically, with no screen-size-specific coding.
24. Only the current section gets the circle/pill; no decorative rings.
25. The vertical rail is slim.
26. Scroll-spy has hysteresis so the highlight doesn't flip back and forth near
    a section boundary.
27. **The bar never scrolls, never changes size and is always one row.**
    Subheadings live in the contents card. When the labels don't fit they
    condense to icons (40 → 36 → 34px); if even those don't fit, the bar becomes
    a labelled contents button and the gear (never a two-circle pill).
28. Tapping a link animates the page between sections.
29. Navigation is tap-only: tapping a section goes to it. Dragging the bar —
    including by its active item — only moves the bar; it never scrubs or
    slides the page.
30. While dragging there is always a target edge (the nearest, with a little
    hysteresis at the midline). The bar floats under the pointer and shows that
    edge's real shape and content — orientation, label/icon tier and collapse
    state included — and the page is already laid out for it. No dashed ghost
    and no preview layer: the floating bar is the only bar.
31. On a page with only one section, the bar is hidden.
32. Toasts live in the content area and are offset by it: beside a side rail
    or an open card, above a bottom bar, below a top bar, clear of the safe
    areas. They size to their message (wrapping on a phone) instead of using a
    fixed width, and they animate in and collapse out with the stack.
33. It works down to 320px.
34. The bar and its card use the same frosted glass (40% paper, blur 40) and
    keep it through every motion: drag, edge morph, open and close.
35. Dock interactions have haptics.
36. There is one shared drop-shadow language across the bar and components.
37. Safe areas are respected on every edge — notch, rounded corners and home
    indicator — for the bar, the cards and their open/close paths.
38. The contents button expands the same element into a chronological outline
    of every heading, subheading and sub-subheading; tapping a row navigates
    and closes it, and the current item is marked.
