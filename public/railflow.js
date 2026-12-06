/* Rail flow — the sidebar pushes text lines aside, live.
   Instead of anticipating the bar and moving whole blocks, each text block
   gets a floating spacer at the exact band the rail covers: the browser wraps
   its lines around that shape, so the page hugs the rail and the rail pushes
   the words out of its way. Recomputed on every scroll frame (no prediction),
   and the words FLIP to their new lines while the bar is being moved. */
(function () {
  const DS = window.DS || (window.DS = {});
  const GAP = 16;            // air between the rail and the text
  const MIN_ROOM = 120;      // never squeeze a block below this
  const SEL = [
    ".section-head .h2", ".section-head .section-lead", ".section-head .section-note",
    ".stack > p", ".stack > .lede", ".quote p", ".empty-state p",
    ".file-viewer .fv-note", ".chat-msg", ".activity li > span",
  ].join(",");
  let raf = 0;
  let lastBand = "";
  let scrollingUntil = 0;

  function band() {
    const n = document.querySelector(".dock");
    if (!n) return null;
    if (n.classList.contains("is-floating")) return null;
    if (document.body.dataset.lrdlLane) return null;   // an open card narrows the column
    const edge = n.dataset.edge;
    if (edge !== "left" && edge !== "right") return null;
    const r = n.getBoundingClientRect();
    return { edge, left: r.left, right: r.right, top: r.top, bottom: r.bottom };
  }

  function clear(el) {
    const f = el.__railF;
    if (!f) return;
    el.__railF = null;
    el.classList.remove("rail-hug");
    el.style.removeProperty("--rail-h");
    // let the spacer shrink so the lines close the gap instead of snapping
    f.style.width = "0px";
    f.style.height = "0px";
    clearTimeout(f.__kill);
    f.__kill = setTimeout(() => f.remove(), 320);
  }

  // The hero is a set of display lines; a line the rail meets slides over as a
  // whole (all of its words by the same amount), so the words never overlap and
  // the hugged edge stays straight. A right rail only meets the empty right
  // half of the line boxes, so only a left rail cuts in.
  function hugLines(b) {
    if (b && b.edge !== "left") b = null;
    // measure every word at its untransformed place (we own the X transform)
    const items = [];
    document.querySelectorAll(".hero-title .rfw").forEach((span) => {
      if (!span.offsetParent) return;
      const cur = parseFloat(span.dataset.hug || "0") || 0;
      const r = span.getBoundingClientRect();
      items.push({ span, left: r.left - cur, right: r.right - cur, top: r.top, bottom: r.bottom, h: r.height });
    });
    // cluster into visual lines: words whose boxes overlap vertically
    const rows = [];
    items.sort((a, z) => a.top - z.top).forEach((it) => {
      const row = rows.find((r) => Math.min(r.bottom, it.bottom) - Math.max(r.top, it.top) > Math.min(r.h, it.h) * 0.5);
      if (row) {
        row.items.push(it);
        row.top = Math.min(row.top, it.top);
        row.bottom = Math.max(row.bottom, it.bottom);
        row.h = Math.max(row.h, it.h);
      } else rows.push({ top: it.top, bottom: it.bottom, h: it.h, items: [it] });
    });
    rows.forEach((row) => {
      let shift = 0;
      let rowRight = 0;
      row.items.forEach((it) => {
        rowRight = Math.max(rowRight, it.right);
        if (!b) return;
        if (it.bottom <= b.top + 2 || it.top >= b.bottom - 2) return;
        const over = getComputedStyle(it.span).fontStyle === "italic" ? 36 : 12;
        const intr = b.right + GAP - it.left + over;
        if (intr > 1) shift = Math.max(shift, Math.min(intr, 180));
      });
      // never push the line off the screen: a narrow phone has no room to hug
      shift = Math.min(shift, Math.max(0, innerWidth - rowRight - 12));
      row.items.forEach((it) => {
        if (shift > 0) {
          it.span.dataset.hug = String(shift);
          it.span.style.transform = `translateX(${shift}px)`;
        } else {
          it.span.dataset.hug = "0";
          it.span.style.removeProperty("transform");
        }
      });
    });
  }

  function apply(animate) {
    raf = 0;
    const b = band();
    hugLines(b);
    const blocks = document.querySelectorAll(SEL);
    let changed = false;
    blocks.forEach((el) => {
      if (el.closest(".dock, .modal, .is-bleed, .panel, .sticker, .callout, .cta, .metrics, .stat")) { clear(el); return; }
      if (!b) { clear(el); return; }
      if (!el.getClientRects().length) { clear(el); return; }
      const r = el.getBoundingClientRect();
      if (r.bottom < 0 || r.top > innerHeight) { clear(el); return; }
      const top = Math.max(r.top, b.top);
      const bottom = Math.min(r.bottom, b.bottom);
      if (bottom - top <= 2) { clear(el); return; }
      const room = r.width - MIN_ROOM;
      if (room <= 24) { clear(el); return; }
      const intr = b.edge === "left" ? b.right + GAP - r.left : r.right - (b.left - GAP);
      if (intr <= 2) { clear(el); return; }
      const w = Math.max(0, Math.min(intr, room));
      const off = Math.max(0, Math.round(top - r.top));
      const h = Math.max(0, Math.min(Math.round(bottom - top), Math.round(r.height - off)));
      if (w < 4 || h < 4) { clear(el); return; }
      let f = el.__railF;
      if (!f) {
        f = document.createElement("span");
        f.className = "rail-push";
        f.setAttribute("aria-hidden", "true");
        f.style.width = "0px";
        f.style.height = "0px";
        el.insertBefore(f, el.firstChild);
        el.__railF = f;
        el.classList.add("rail-hug");
        clearTimeout(f.__kill);
        // grow it on the next frame, so the lines are pushed in, not popped
        requestAnimationFrame(() => {
          if (el.__railF !== f) return;
          f.style.width = (f.__v ? f.__v.w : 0) + "px";
          f.style.height = (f.__v ? f.__v.h : 0) + "px";
        });
      }
      const side = b.edge === "left" ? "left" : "right";
      if (f.__v && Math.abs(f.__v.w - w) < 1 && Math.abs(f.__v.off - off) < 1 &&
          Math.abs(f.__v.h - h) < 1 && f.__v.side === side && f.__v.edge === b.edge) return;
      f.__v = { w, off, h, side, edge: b.edge };
      f.style.cssText = `float:${side};width:${w}px;height:${h}px;` +
        `margin-top:${off}px;margin-${side === "left" ? "right" : "left"}:${GAP}px;` +
        `shape-outside:inset(0 round 14px);`;
      el.style.setProperty("--rail-h", h + "px");
      changed = true;
    });
    if (changed && animate && DS.reflow) {
      if (performance.now() > scrollingUntil) DS.reflow.play();
    }
  }

  function schedule() {
    if (!raf) raf = requestAnimationFrame(() => apply(false));
  }

  window.addEventListener("scroll", () => {
    scrollingUntil = performance.now() + 120;
    schedule();
  }, { passive: true });

  window.addEventListener("resize", schedule, { passive: true });

  window.addEventListener("lrdl:frame", () => {
    const b = band();
    const key = b ? [b.edge, Math.round(b.left), Math.round(b.right), Math.round(b.top), Math.round(b.bottom)].join(":") : "";
    const moved = key !== lastBand;
    lastBand = key;
    if (moved && DS.reflow) DS.reflow.capture();
    apply(moved && !b ? false : moved);
    // layout/fonts can settle a beat after the bar lands
    setTimeout(schedule, 320);
    setTimeout(schedule, 900);
  });

  DS.railflow = { apply: () => apply(false), band };
  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", () => schedule());
  } else {
    schedule();
  }
  // fonts and the first layout can land after the rail: re-run, or an early
  // shift would stick
  setTimeout(schedule, 250);
  setTimeout(schedule, 900);
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(schedule);
})();
