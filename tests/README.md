# V4 dodge tests

These drive the live page in headless Chrome **on the VM** (the Pi cannot run
Chrome). Copy a file over and run it:

```sh
scp LRDL/tests/dodgetest.js vm:/tmp/
ssh vm 'cd /tmp && node dodgetest.js'
```

Each prints `PASS`/`FAIL` lines and a final `FAILS n`; exit code is non-zero on
failure.

| file | what it proves |
|---|---|
| `every.js` | at 1024/390, four scroll stops each: every visible **word** and **component** animates to its new place; words cascade line by line; opening the side card reflows all of them; nothing painted sits under the rail (left and right) |
| `reflow.js` | a wide side card reserves a page lane (no scrim): the wrap narrows, the content reflows beside it, and closing hands the lane back without a full-width flash |
| `release.js` | releasing a rail lane runs a live `--lane-x` transition with the margin/width following it; closing a side card glides the words through in-between places (3 keyframes, slight lift, no overshoot) and starts them 7ms apart on the same line |
| `sheet.js` | both card placements: at 1024 the settings card is a **side column with a page lane and no scrim** (content sits beside it, the sticker keeps its dodge, closing hands the lane back); at 390 it is a bottom sheet with a scrim and the page stays put |
| `dodgetest.js` | side rail: **every component that meets it dodges on its own** (moves aside, shrinks by its overlap, animates); on the wide desktop two-column layout the cards already sit beside the rail, so the test accepts either a dodge or a clear column; nothing sits in the band; Dodge content off returns full width |
| `dodgeswitch.js` | the real settings switch (`#lrdl-dodge`) turns the dodge off/on (measured on the section number), and reduced motion still lands at the same place |
| `hugtest.js` | text that already clears the rail is untouched; on the right the heading gets a `rail-push` float and its lines wrap; the push holds while the bar is in hand at that edge (the target slot is what the page is laid out for) and stays on drop |
| `closepop.js` | closing a side card lands the content on its rail-dodged position as the card disappears (never full width, small drift) |
| `pickup.js` | picking the rail up floats it as glass (in hand), keeps the media safe column exactly where it will be, and the arrows visible; dropping leaves the page untouched |
| `floatbar.js` | the bar drag: it lifts off the page, follows the finger on both axes, and the live bar **resizes** to the nearest edge's real shape; dropping snaps it into that edge's slot and the bar you held is the bar that lands |
| `dragglive.js` | the live drag: the bar floats under the finger, page already at the target edge's wrap/dodge/band; on an edge change the live bar resizes through intermediate widths/heights (no ghost/shell/fade), the measured tier is applied live, and the drop keeps the exact size and tier it had in hand |
| `arrows.js` | the two carousel arrows are ordinary absolutely-positioned components and dodge targets: the one beside the rail moves out by the shared lane while the far one stays put |
| `carousel3.js` | one-item gallery is a plain image; the strip runs behind the rail while the current slide stays clear; the arrows float clear of the rail; scrolling past the end wraps (infinite) |
| `fontportal.js` | the portal's *Atkinson for all text* switch: body is Atkinson by default, the hero is Fraunces, the switch turns hero/mono/body to Atkinson, off restores Fraunces, and the choice persists |
| `toasts.js` | empty toasts are refused, palette tone names map to the real tones, the badge is an icon (no text bullet), title/line/action/life bar render, the action runs, the stack caps at four |
| `haptics.js` | taps tick at 5ms, bounces at 3ms, the Haptics switch silences them, and a fast scroll ticks like a Rolodex |
| `chartscale.js` | live charts redraw at the measured card width (viewBox == body width, 2px non-scaling stroke) at 1440 and 700; bars fill the slot; values stay real |
| `databits.js` | data grid filters/sorts/selects, pager moves, confetti bursts |
| `slideranim.js` | a tap glides the thumb and fill (mid-flight measured), lands exactly; the fixed slider glides to a named stop; a drag switches to exact tracking, fill matches, thumb lifts |
| `slidersync.js` | while dragging, the thumb centre and the fill's edge match every frame (0px), the settle transition is off in hand and back on release |
| `anticipate.js` | no prediction: nothing below the rail is pre-shifted anywhere (49 targets checked) |
| `cardrag.js` | dragging the media strip with the mouse moves it and snaps to the nearest slide; clicks still reach the controls |
| `railoverflow.js` | side rail at 320–1920: no sideways overflow from the lane |
| `heroflex.js` | the opener is four separate carriers (eyebrow/display/lead/actions); the carrier that meets the rail rides the real `--lane-x` transition, the display type never grows when a rail arrives, and a top bar hands every sideways lane back and restores the type size |
| `playful.js` | the counter counts up once on reveal; the equaliser moves and holds under Reduce motion; the heart fills, bursts, ticks the device, adds one, survives a reload and forgets on a second tap |
| `desktop.js` | 1440/1920/1024: the opener is one horizontal band, the section head is a sticky left column beside the demos (stacked at 1024), the display/title sizes stay sane, work is 3×2 (2 at 1024), the parts library is grouped, the stat/metric numbers render at full size, nothing overflows, and the moving rail has **no live backdrop filter** |
| `v4test.js` | the library page still has every family, the nine sections (including Play and Live), the three playful components, 8+ dock links, and the built-in settings switches |
| `wide.js` | 1600/1920/2560/3440/3840: the head/body split, the 4/5/4 column counts, the 6-card shelf at 2560+, the 2200px measure on 4K, no overflow, and the hero split |
| `v5test.js` | the custom-element layer: the one-import page mounts, every family renders, all tags upgrade, tabs switch, the slider drags, no console errors, no sideways scroll 320-1440, and a kitchen-sink fixture of the remaining tags renders clean |

`axetest.js` (VM `/tmp`) runs axe on the three pages in light and dark.
