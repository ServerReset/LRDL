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
9. On large screens the settings card sits beside the content and the page
   reflows around it.
10. Card placement on large screens: top edge → left, bottom edge → right,
    left/right edges keep their side. Never a centred pop-up.
11. On a phone the settings card is a sheet/pop-up.
12. Expanding/collapsing uses the universal overshoot (bounce) on its
    position; the content never reflows while the shell moves.
13. Dodging is standard on every component — built into the component base.
14. With the bar on the side, content wraps around it and the components it
    crosses change width to fit around it — at every width, phones included.
15. With the bar on the top or bottom, content flows behind it — it is an
    overlay, not a reserved band.
16. The space is released the instant the bar is picked up.
17. The space is reserved on drop, before the bar lands.
18. Hovering a side drop zone clears the space for it immediately.
19. On a phone the settings/contents card is a pop-up (a sheet), never a
    reserved lane; a side rail still wraps the content around itself.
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
29. The highlight can be picked up and dragged along the dock — the page scrubs
    live and releasing settles on that section.
30. While dragging, a live drop preview appears — a generic placeholder, shown
    only near an edge, never in the middle.
31. On a page with only one section, the bar is hidden.
32. Toasts sit clear of the bar on every edge.
33. It works down to 320px.
34. The bar and its card use frosted glass.
35. Dock interactions have haptics.
36. There is one shared drop-shadow language across the bar and components.
37. Safe areas are respected on every edge — notch, rounded corners and home
    indicator — for the bar, the cards and their open/close paths.
38. The contents button expands the same element into a chronological outline
    of every heading, subheading and sub-subheading; tapping a row navigates
    and closes it, and the current item is marked.
