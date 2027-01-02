/* Across-the-room mode: arrow keys (a remote's D-pad) move focus to the nearest
   thing in that direction whenever the focused component did not want the key. */
import { feel } from "./feel.js";
import { still } from "./motion.js";
const DIR = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };
const SEL = 'a[href],button:not(:disabled),input:not(:disabled,[type=hidden]),textarea,[tabindex="0"],summary';
document.addEventListener("keydown", (e) => {
  const d = DIR[e.key];
  if (!d || e.defaultPrevented || e.ctrlKey || e.metaKey || e.altKey || document.documentElement.dataset.distance !== "far") return;
  const from = document.activeElement; if (from?.matches("textarea,input:not([type=checkbox],[type=radio],[type=button])") && d[0]) return;
  const scope = document.querySelector("dialog[open]") || [...document.querySelectorAll("[popover]:popover-open:not(.lr-toasts)")].at(-1) || document;
  const a = from && from !== document.body ? from.getBoundingClientRect() : { left: 0, right: 0, top: -1, bottom: -1, width: 0, height: 0 };
  let best = null; let cost = Infinity;
  for (const el of scope.querySelectorAll(SEL)) {
    if (el === from || el.tabIndex < 0 || !el.checkVisibility()) continue;
    const b = el.getBoundingClientRect(); const dx = b.left + b.width / 2 - a.left - a.width / 2; const dy = b.top + b.height / 2 - a.top - a.height / 2;
    const ahead = dx * d[0] + dy * d[1]; if (ahead < 8) continue;
    /* overlap on the cross axis is free; drifting sideways is expensive */
    const side = d[0] ? Math.max(0, b.top - a.bottom, a.top - b.bottom) : Math.max(0, b.left - a.right, a.left - b.right);
    const c = ahead + side * 4; if (c < cost) { cost = c; best = el; }
  }
  if (best) { e.preventDefault(); best.focus({ preventScroll: true }); best.scrollIntoView({ block: "center", behavior: still() ? "auto" : "smooth" }); feel("tick"); }
});
