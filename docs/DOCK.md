# Dock — the requirements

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
8. Settings is the same element expanding into a card, not a separate popover.
9. On wide screens (≥860px) the settings/contents card keeps a lane beside the
   content, the page reflows around it, and the card stays a floating pop-up.
10. Card placement on large screens: top edge → left, bottom edge → right,
    left/right edges keep their side. Never a centred pop-up.
11. On a phone the settings card is a sheet/pop-up.
12. Expanding/collapsing uses the universal overshoot (bounce) on its
    position; the content never reflows while the shell moves, and the card
    keeps its glass for the whole transition.
13. Dodging is standard on every component — built into the component base.
14. With the bar on the side, a lane is reserved for it at every width,
    phones included, and the content sits beside it.
15. With the bar on the top or bottom, content flows behind it — it is an
    overlay, not a reserved band.
16. A side lane stays reserved while the bar is in your hand, so the content
    never expands under the floating bar and then snaps back.
17. Dropping at a side keeps the lane; dropping at the top/bottom releases it.
18. There is no hover-only reservation: the lane is simply always there on a
    side.
19. On a phone the settings/contents card is a sheet, never a lane; the rail's
    lane stays reserved underneath it.
20. Fixed/sticky elements dodge a horizontal bar.
21. The drop shadow counts as part of the component's footprint when dodging.
22. The nav is built from the page's heading hierarchy in document order — a
    heading per section, its subheadings, and its sub-subheadings — and updates
    automatically when the page changes.
23. Labels show only when they fit, icons only when they don't — all measured
    dynamically, with no screen-size-specific coding.
24. Only the current section gets the circle/pill; no decorative rings.
25. The vertical rail is slim.
26. Scroll-spy has hysteresis so the highlight doesn't flip back and forth near
    a section boundary.
27. **The bar never scrolls and never changes size while scrolling.** When
    space runs out the subheadings collapse into the contents card first, then
    the headings do too, leaving only the contents button and the gear.
28. Tapping a link animates the page between sections.
29. Navigation is tap-only: tapping a section goes to it. Dragging the bar —
    including by its active item — only moves the bar; it never scrubs or
    slides the page.
30. While dragging, a live drop preview appears — a generic placeholder, shown
    only near an edge, never in the middle.
31. On a page with only one section, the bar is hidden.
32. Toasts live in the content area and are offset by it: beside a side lane
    or an open card, above a bottom bar, below a top bar, clear of the safe
    areas. They size to their message (wrapping on a phone) instead of using a
    fixed width, and they animate in and collapse out with the stack.
33. It works down to 320px.
34. The bar and its card use frosted glass, and the card keeps that glass
    through its open and close transition.
35. Dock interactions have haptics.
36. There is one shared drop-shadow language across the bar and components.
37. Safe areas are respected on every edge — notch, rounded corners and home
    indicator — for the bar, the cards and their open/close paths.
38. The contents button expands the same element into a chronological outline
    of every heading, subheading and sub-subheading; tapping a row navigates
    and closes it, and the current item is marked.
