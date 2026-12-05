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
| `dodgeproof.js` | at 1024 the row **moves** when the rail is placed left (every part by the same lane, right edge fixed), returns when dodge is turned off, returns again when on, keeps the lane while scrolling through later sections, mirrors it on the right (left edge fixed), does **not** move at 1440 where the rail already clears the column, and the phone's last card clears the bottom bar |
| `dodgelock.js` | the shift animates in lockstep (no part lags), settles exactly at the rail, survives resizing 1024↔1440 without a stale margin, and the contents card takes its own lane then gives it back |
| `dodgeswitch.js` | the real settings switch (`#lrdl-dodge`) turns the dodge off/on, and reduced motion still lands at the same place |
| `dodgetest.js` | side rail: the page is full width, each component in the rail's band dodges aside and gets narrower (900–1440, both sides), nothing sits in the band, Dodge content off restores full width, and the section rule is full-viewport |
| `arrowprev.js` | with a left rail the carousel's prev arrow sits at 96…140, clear of the rail at 14…68 |
| `arrowreflow.js` | the carousel arrow is animated by the page reflow (no private transition) |
| `reflow.js` | opening the side card splits the page into words and animates every word/component to its new place; closing returns them |
| `databits.js` | data grid filters/sorts/selects, pager moves, confetti bursts |
| `slidersync.js` | while dragging, the thumb centre and the fill's edge match every frame (0px), the settle transition is off in hand and back on release |
| `anticipate.js` | the lane starts before the component reaches the bar (a card 30px below the bar already dodges) |
| `cardrag.js` | dragging the media strip with the mouse moves it and snaps to the nearest slide; snap is restored and clicks still reach the controls |
| `carousel3.js` | one-item gallery is a plain image; the strip runs behind the rail while the current slide stays clear; arrows dodge the rail; scrolling past the end wraps (infinite) |
| `railoverflow.js` | side rail at 320–1920: no sideways overflow from the lane |
| `lanegrid.js` | docking a side rail moves the whole column at **every** width (1920/1440/1366/1280/1024/900: +35 to +73px) and the Dodge switch turns that lane off and on |
| `pageswitch.js` | the page's switch really drives the dock (head 92 → 20 → 92) and is truthful after a reload |
| `rail2.js` | at 1440/1280/1100/900 × rail left/right, sampled every 300px of scroll: nothing painted under the rail and every section head and stack at the same left edge |

`v4test.js`, `v4dock.js`, `v4page.js`, `vi2.js`, `do2.js` and `axetest.js` are
the broader suites kept in `/tmp` on the VM.
