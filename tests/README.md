# V4 dodge tests

These drive the live page in headless Chrome **on the VM** (the Pi cannot run
Chrome). Copy a file over and run it:

```sh
scp LRDL/tests/dodgeproof.js vm:/tmp/
ssh vm 'cd /tmp && node dodgeproof.js'
```

Each prints `PASS`/`FAIL` lines and a final `FAILS n`; exit code is non-zero on
failure.

| file | what it proves |
|---|---|
| `every.js` | at 1024/390, four scroll stops each: every visible **word** and **component** animates to its new place; words cascade line by line; opening the side card reflows all of them; nothing painted sits under the rail (left and right) |
| `reflow.js` | opening the side card splits the page into words and animates every word/component; closing returns them to the same place |
| `dodgetest.js` | side rail: the page is full width, each component in the rail's band dodges aside and gets narrower; nothing sits in the band; the section number, kicker, title and lead are separate targets while the rule stays put; Dodge content off restores full width |
| `dodgeswitch.js` | the real settings switch (`#lrdl-dodge`) turns the dodge off/on (measured on the section number), and reduced motion still lands at the same place |
| `herohug.js` | with a left rail the hero's word-lines it meets share one indent, italics clear the rail, words outside the band stay at x=16; a right rail leaves them alone and the prose floats still wrap |
| `hugtest.js` | text that already clears the rail is untouched; on the right the heading gets a `rail-push` float (68px wide) and its lines wrap; the push clears while the bar is held and returns on drop |
| `closepop.js` | closing a side card lands the content on its rail-dodged position as the card disappears (never full width, ≤1px drift), with the rail right at 68 |
| `pickup.js` | picking the rail up floats it, frees the media bar's safe column at once (88 → 22px), and the arrows stay visible; dropping restores the lane |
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
| `v4test.js` | the library page still has every family, the seven sections (including Live), eight dock links, and the built-in settings switches |

`axetest.js` (VM `/tmp`) runs axe on the three pages in light and dark.
