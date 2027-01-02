/* The harsh gate. node tests/v10/audit.js [family …] [--quick]
   Every demo × widths × themes × torture text × RTL. Fails on: console errors,
   sideways page scroll, content spilling out of its box, clipped text, text on
   text, tiny type, tiny touch targets, missing names, AA contrast (axe). */
const { serve, families, axePath, chromium } = require("./lib");
const fs = require("fs");
const args = process.argv.slice(2); const quick = args.includes("--quick"); const want = args.filter((a) => !a.startsWith("--"));
const RUNS = quick ? [{ w: 390 }, { w: 1280, theme: "dark", axe: 1 }] : [
  { w: 200, h: 200 }, { w: 280 }, { w: 320, torture: 1 }, { w: 390, axe: 1, touch: 1 }, { w: 768 }, { w: 1280, axe: 1 }, { w: 1280, theme: "dark", axe: 1 }, { w: 1920, h: 1080 }, { w: 3840, h: 2160 }, { w: 5120, h: 1440 }, { w: 1920, h: 1080, distance: "far" },
  { w: 390, dir: "rtl" }, { w: 1280, torture: 1 }, { w: 390, text: "xl", density: "compact" }, { w: 1280, palette: "reef", axe: 1 }, { w: 1280, palette: "arcade", theme: "dark", axe: 1 }, { w: 1280, palette: "candy", axe: 1 }, { w: 1280, palette: "mono", axe: 1 },
];
const inspect = ({ touch, torture }) => {
  const out = []; const say = (el, msg) => { const d = el.closest(".demo"); const host = el.closest("*[data-ready]"); out.push(`#${d ? d.dataset.i : "?"} <${host ? host.localName : ""}> ${el.localName}.${String(el.className.baseVal ?? el.className).split(" ").slice(0, 2).join(".")}: ${msg}`); };
  const vw = document.documentElement.clientWidth;
  if (document.documentElement.scrollWidth > vw + 1) out.push(`PAGE scrolls sideways: ${document.documentElement.scrollWidth} > ${vw}`);
  const shown = (el) => el.checkVisibility?.({ opacityProperty: true, visibilityProperty: true }) ?? true;
  const scroller = (el) => { for (let p = el.parentElement; p && !p.matches(".demo"); p = p.parentElement) { const s = getComputedStyle(p); if (/auto|scroll/.test(s.overflowX + s.overflowY)) return true; } return false; };
  const clippedAway = (el) => { for (let p = el.parentElement; p && !p.matches(".demo"); p = p.parentElement) if (/hidden|clip/.test(getComputedStyle(p).overflowX)) return true; return false; };
  for (const el of document.querySelectorAll(".demo *")) {
    if (el.closest("svg") && el.localName !== "svg" || el.closest("[data-decor],[aria-hidden=true],.lr-sr") || !shown(el)) continue;
    const cs = getComputedStyle(el); const r = el.getBoundingClientRect(); if (!r.width || !r.height || cs.position === "fixed") continue;
    if ((r.right > vw + 1 || r.left < -1) && !scroller(el) && !clippedAway(el)) say(el, `outside the viewport (${Math.round(r.left)}..${Math.round(r.right)} of ${vw})`);
    const own = [...el.childNodes].some((n) => n.nodeType === 3 && n.nodeValue.trim());
    if (own) {
      const fs = parseFloat(cs.fontSize); if (fs < 11.5) say(el, `type too small: ${fs}px "${el.textContent.trim().slice(0, 24)}"`);
      const ell = cs.textOverflow === "ellipsis" || cs.webkitLineClamp !== "none";
      if (el.scrollWidth > el.clientWidth + 2 && cs.overflowX !== "visible" && !ell && !/auto|scroll/.test(cs.overflowX) && cs.display !== "inline") say(el, `text clipped sideways "${el.textContent.trim().slice(0, 30)}"`);
      if (el.scrollHeight > el.clientHeight + 4 && /hidden|clip/.test(cs.overflowY) && !ell && cs.display !== "inline") say(el, `text clipped vertically "${el.textContent.trim().slice(0, 30)}"`);
      const range = document.createRange(); range.selectNodeContents(el); const t = range.getBoundingClientRect(); const box = el.closest(".lr-surface,.lr-btn,.lr-chip,.lr-control,.lr-tile,.lr-av,.lr-option"); if (box && box !== el || box) { const b = box.getBoundingClientRect(); if (!ell && !scroller(el) && (t.right > b.right + 2 || t.left < b.left - 2) && !clippedAway(el)) say(el, `text leaves its box by ${Math.round(Math.max(t.right - b.right, b.left - t.left))}px "${el.textContent.trim().slice(0, 30)}"`); }
    }
    if (touch && el.matches("button,a[href],[role=button],[role=slider],[role=tab],[role=switch],summary") && !el.closest("p,li.inline,lr-text") && !el.matches(".lr-card-link")) { const a = getComputedStyle(el, "::after"); let h = r.height; let w = r.width; if (a.content !== "none" && a.position === "absolute") { h = Math.max(h, parseFloat(a.height) || 0); w = Math.max(w, parseFloat(a.width) || 0); } if (h < 23.5 || w < 23.5) say(el, `touch target ${Math.round(w)}x${Math.round(h)}`); }
  }
  for (const g of document.querySelectorAll(".demo .lr-glyph")) if (/^[a-z][a-z0-9-]{2,}$/.test(g.textContent)) say(g, `missing icon "${g.textContent}"`);
  /* text drawn over other text */
  const leaves = [...document.querySelectorAll(".demo *")].filter((el) => shown(el) && !el.closest("svg,[data-decor],.lr-sr,[aria-hidden=true]") && getComputedStyle(el).position !== "fixed" && [...el.childNodes].some((n) => n.nodeType === 3 && n.nodeValue.trim())).map((el) => { const g = document.createRange(); g.selectNodeContents(el); return { el, rs: [...g.getClientRects()].filter((r) => r.width > 3 && r.height > 3).slice(0, 12), demo: el.closest(".demo") }; });
  for (let i = 0; i < leaves.length; i++) for (let j = i + 1; j < leaves.length && leaves[j].demo === leaves[i].demo; j++) { const a = leaves[i]; const b = leaves[j]; if (a.el.contains(b.el) || b.el.contains(a.el)) continue; if (scroller(a.el) !== scroller(b.el) || clippedAway(a.el) || clippedAway(b.el)) continue; const hit = a.rs.some((p) => b.rs.some((q) => Math.min(p.right, q.right) - Math.max(p.left, q.left) > 3 && Math.min(p.bottom, q.bottom) - Math.max(p.top, q.top) > Math.min(p.height, q.height) * .45)); if (hit) say(a.el, `text overlaps "${b.el.textContent.trim().slice(0, 20)}" ("${a.el.textContent.trim().slice(0, 20)}")`); }
  document.querySelectorAll(".lr-fail").forEach((el) => say(el, "component threw"));
  document.querySelectorAll(".demo *").forEach((el) => { if (el.localName.startsWith("lr-") && !el.hasAttribute("data-ready")) say(el, "tag never upgraded"); });
  return [...new Set(out)];
};
(async () => {
  const s = await serve(); const b = await chromium.launch(); let bad = 0; const axe = axePath() && fs.readFileSync(axePath(), "utf8"); if (!axe) console.log("axe-core missing: npm i --no-save axe-core");
  for (const f of want.length ? want : families()) {
    let n = 0;
    const todo = [...RUNS]; const pool = (fn) => Promise.all([1, 2, 3, 4].map(async () => { while (todo.length) await fn(todo.shift()); }));
    await pool(async (run) => {
      const ctx = await b.newContext({ viewport: { width: run.w, height: run.h || 900 }, reducedMotion: "reduce", hasTouch: Boolean(run.touch), isMobile: Boolean(run.touch) }); const p = await ctx.newPage(); const errs = [];
      p.on("pageerror", (e) => errs.push(`JS ${e.message.split("\n")[0]}`)); p.on("console", (m) => { if (["error", "warning"].includes(m.type()) && !/Permissions|GL Driver|preload/.test(m.text())) errs.push(`console ${m.text().slice(0, 200)}`); });
      const { w, axe: ax, touch, h: _h, ...qs } = run; await p.goto(`${s.url}/v10/demo/stage.html?${new URLSearchParams({ f, ...qs })}`); await p.waitForSelector("html[data-staged]", { timeout: 20000 }).catch(() => errs.push("stage never finished")); await p.waitForTimeout(500);
      errs.push(...await p.evaluate(inspect, run));
      if (ax && axe) { await p.evaluate(axe); const r = await p.evaluate(() => axe.run(".stage", { runOnly: ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"], resultTypes: ["violations"] })); for (const v of r.violations) for (const x of v.nodes.slice(0, 6)) errs.push(`axe ${v.id}: ${x.target.join(" ").slice(0, 110)} ${x.any[0]?.message?.slice(0, 130) || x.none?.[0]?.message || ""}`); }
      if (errs.length) { n += errs.length; console.log(`\n✗ ${f} ${JSON.stringify(run)}`); [...new Set(errs)].slice(0, 25).forEach((e) => console.log(`   ${e}`)); } await ctx.close();
    });
    bad += n; console.log(`${n ? "✗" : "✓"} ${f}: ${n} problems`);
  }
  await b.close(); s.close(); console.log(`FAILS ${bad}`); process.exit(bad ? 1 : 0);
})();
