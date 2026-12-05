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
| `lanegrid.js` | docking a side rail moves the whole column at **every** width (1920/1440/1366/1280/1024/900: +35 to +73px) and the Dodge switch turns that lane off and on |
| `shellproof.js` | with the bar at the top/bottom the page scrolls in a frame whose edge is the bar's band (nothing can be behind it), the nav spy and hash links follow the frame, the Dodge switch turns the frame off and back on at the same reading position, a side rail has no frame, and the phone's end is reachable above the bar |
| `shellsync.js` | the bar's settings card and the page's Dodge switch are the same pref: either one turns the frame off/on and the other follows |
| `pageswitch.js` | the page's switch really drives the dock (head 92 → 20 → 92) and is truthful after a reload |
| `rail2.js` | at 1440/1280/1100/900 × rail left/right, sampled every 300px of scroll: nothing painted under the rail and every section head and stack at the same left edge |

`v4test.js`, `v4dock.js`, `v4page.js`, `vi2.js`, `do2.js` and `axetest.js` are
the broader suites kept in `/tmp` on the VM.
