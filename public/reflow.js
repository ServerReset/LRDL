/* Reflow — when the page narrows or widens (a side card opens, the dock moves to
   another edge, the window resizes) the text and the components glide to their
   new places instead of jumping: every word and every component is flipped from
   where it was to where it is, on the shared bounce. */
(function () {
  const DS = window.DS || (window.DS = {});
  const WORDS = ".display, .h2, .h3, .lede, .section-lead, .section-note, .quote p, .panel p, .sticker p, .chat-msg, .callout p, .empty-state p";
  const ITEMS = ".panel, .sticker, .stat, .metrics, .callout, .cta, .carousel, .media-player, .file-viewer, .empty-state, .seg, .slider-field, .rating, .rating button, .swatches, .swatch, .chat, .timeline, .steps, .code, .table-wrap, .photo-tile, .datagrid, .counter, .eq, .like, .spark, .bars, .donut-wrap, .pager, .crumbs, .skel, .activity, .btn, .tag, .badge, .pill, .kicker, .masthead, .chip, .avatar, .metric, .field, .switch, .seg-btn, .tab, .pager button, .crumbs a, .activity li, .dg-row";
  let cache = new Map();
  let lastPlay = 0;
  let lastW = 0;

  function motion() {
    if (DS.motionOff && DS.motionOff()) return null;
    return DS.motion || { soft: "cubic-bezier(0.26,1.08,0.38,1)", dodge: 300 };
  }

  const SKIP = ".dock, .modal, .toast, .select-menu, .brandbar, pre, code, kbd, samp, textarea, input, select, svg, script, style, .rfw, .sr-only, a, .crumbs, .marquee, .chart-value, .int-value, .counter-num, .like-count";
  // small type still takes part when it carries the page's structure: the line
  // numbers, headers and subheaders each react as their own words
  const SMALL = ".eyebrow, .section-no, .num, .field-label, .table th, .dg th, .mp-kicker, .sheet-kicker, .activity time";
  const sizeOf = new Map();
  const dispOf = new Map();
  function splitWords() {
    const root = document.getElementById("app") || document.body;
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, {
      acceptNode(node) {
        const p = node.parentElement;
        if (!p || !node.nodeValue || !/\S/.test(node.nodeValue)) return NodeFilter.FILTER_REJECT;
        if (p.closest(SKIP)) return NodeFilter.FILTER_REJECT;
        const cs = getComputedStyle(p);
        // text that sits directly in a flex/grid box is laid out as items:
        // splitting it would space the words apart, so the box itself is the
        // unit instead (a kicker, a masthead, a badge, a button label)
        if (/(flex|grid)/.test(cs.display)) return NodeFilter.FILTER_REJECT;
        let fs = sizeOf.get(p);
        if (fs === undefined) { fs = parseFloat(cs.fontSize) || 16; sizeOf.set(p, fs); }
        if (fs >= 11 || p.closest(SMALL)) return NodeFilter.FILTER_ACCEPT;
        return NodeFilter.FILTER_REJECT;
      },
    });
    const nodes = [];
    while (walker.nextNode()) nodes.push(walker.currentNode);
    if (!nodes.length) return;   // the page has not mounted yet (or all split)
    nodes.forEach((node) => {
        const parts = node.nodeValue.split(/(\s+)/);
        if (!parts.some((p) => p.trim())) return;
        const frag = document.createDocumentFragment();
        parts.forEach((p) => {
          if (!p) return;
          if (!p.trim()) { frag.appendChild(document.createTextNode(p)); return; }
          // a custom inline element, not a <span>: component rules such as
          // `.stat span` / `.metric span` style the real label, and a span
          // word wrapper would inherit that 9px label type and hide the
          // number it was wrapping
          const s = document.createElement("lrdl-w");
          s.className = "rfw";
          s.textContent = p;
          frag.appendChild(s);
        });
        node.parentNode.replaceChild(frag, node);
    });
  }

  const box = (el) => {
    const r = el.getBoundingClientRect();
    if (!r.width || !r.height) return null;
    // a band wide enough that anything the reflow can carry into view is
    // already remembered (a narrow column can push a caption down a screen)
    if (r.bottom < -1200 || r.top > innerHeight + 1400) return null;
    return { x: r.left + scrollX, y: r.top + scrollY, w: r.width, h: r.height };
  };

  function measure() {
    const map = new Map();
    document.querySelectorAll(".rfw").forEach((el) => {
      // the hero is an ordinary dodge target now: its words take part in the
      // same FLIP as every other line when the block narrows
      const b = box(el);
      if (b) map.set(el, b);
    });
    document.querySelectorAll(ITEMS).forEach((el) => {
      if (el.closest(".dock")) return;
      const b = box(el);
      if (b) map.set(el, b);
    });
    return map;
  }

  function capture() {
    splitWords();
    cache = measure();
    lastW = document.documentElement.clientWidth;
    observeRoots();
  }

  // one animation at a time per element: the old one is cancelled when a new
  // reflow starts, and cleaned up when it finishes so nothing piles up
  function run(el, frames, opts) {
    el.getAnimations().forEach((a) => { if (a.__reflow) a.cancel(); });
    const a = el.animate(frames, opts);
    a.__reflow = true;
    // a stamp, not a live animation: by the time a test looks, the first
    // lines' animations may already have been cleaned up
    el.__reflowAt = performance.now();
    el.__reflowDelay = (opts && opts.delay) || 0;
    a.finished.then(() => { if (a.__reflow) a.cancel(); }).catch(() => {});
  }

  const SETTLE_WORD = 3.2;    // px a word dips when it has nowhere to travel
  const SETTLE_ITEM = 1.5;

  // anything visible that the capture did not see (a rebuilt carousel slide, a
  // panel that filled in) still takes part: it settles in with its line
  function settleFresh(seen, m) {
    const baseY = scrollY;
    const lineDelay = (y) => Math.min(190, Math.max(0, Math.round((y - baseY) / 22) * 9));
    const itemDelay = (y) => Math.min(140, Math.max(0, Math.round((y - baseY) / 90) * 12));
    const add = (sel, frames, dur, delay) => {
      document.querySelectorAll(sel).forEach((el) => {
        if (seen.has(el) || !el.isConnected) return;
        if (el.closest(".dock, .modal, .toast")) return;
        const b = box(el);
        if (!b) return;
        run(el, frames, { duration: dur, easing: m.soft, fill: "both", delay: delay(b.y) });
      });
    };
    add(".rfw", [
      { transform: `translateY(${SETTLE_WORD}px)` },
      { transform: `translateY(${(-SETTLE_WORD * 0.6).toFixed(2)}px)`, offset: 0.5 },
      { transform: "translateY(0px)" },
    ], m.dodge || 300, lineDelay);
    add(ITEMS, [{ transform: `translateY(${SETTLE_ITEM}px)` }, { transform: "none" }],
      (m.dodge || 300) + 20, itemDelay);
  }

  // A carrier's lane may still be easing when the reflow measures the new
  // layout: the painted box is part-way, while the component is heading for
  // its final lane. FLIP to the *final* box, or the arc would land undodged
  // and then be pushed back by the lane (the old "flies to full width" flash).
  function laneShift(el) {
    const host = el.closest && el.closest(".lrdl-lane-target");
    if (!host) return { x: 0, w: 0 };
    const target = host.__insetX || 0;
    if (!target) return { x: 0, w: 0 };
    const cur = parseFloat(getComputedStyle(host).getPropertyValue("--lane-x")) || 0;
    const d = target - cur;
    if (!d) return { x: 0, w: 0 };
    return host.classList.contains("beside-left") ? { x: d, w: 0 } : { x: 0, w: -d };
  }

  function play(immediate) {
    if (!cache.size) { capture(); return; }
    const m = motion();
    if (!m) return;             // reduced motion: land instantly, no animation
    lastPlay = performance.now();
    const map = cache;
    const body = () => {
      // the dock applies its final lanes here, after the column has snapped,
      // so the word targets include the dodge and its line wrap
      if (DS.reflowBefore) { try { DS.reflowBefore(); } catch (_) {} }
      const baseY = scrollY;
      // a reflow is a single gesture, not a long wave: every visible word
      // starts inside the first 90ms, then the words on a line ripple
      const ease = "cubic-bezier(0.22, 1, 0.36, 1)";   // ease-out, no overshoot
      const lineDelay = (y) => Math.min(90, Math.max(0, Math.round((y - baseY) / 30) * 7));
      const itemDelay = (y) => Math.min(80, Math.max(0, Math.round((y - baseY) / 90) * 9));
      const seen = new Set();
      // Words on the same line leave left to right, one after another: rank
      // them by x so the stagger is per word, not per line.
      const ranks = new Map();
      const byLine = new Map();
      map.forEach((old, el) => {
        if (!el.classList.contains("rfw")) return;
        const key = Math.round(old.y);
        let list = byLine.get(key);
        if (!list) { list = []; byLine.set(key, list); }
        list.push({ el, x: old.x });
      });
      byLine.forEach((list) => {
        list.sort((a, b) => a.x - b.x);
        list.forEach((w, i) => ranks.set(w.el, Math.min(8, i)));
      });
      // components cascade left to right down the page too: a row of cards
      // no longer crosses the grid all at once
      const itemRanks = new Map();
      const itemGroups = new Map();
      map.forEach((old, el) => {
        if (el.classList.contains("rfw")) return;
        // a grid is the natural group: its cards deal out in reading order,
        // even when the grid is one column and every card shares an x
        const host = (el.closest && el.closest(".auto-grid, .hero-foot, .metrics, .stack")) || el.parentElement;
        let list = itemGroups.get(host);
        if (!list) { list = []; itemGroups.set(host, list); }
        list.push({ el, x: old.x, y: old.y });
      });
      itemGroups.forEach((list) => {
        list.sort((a, b) => (Math.abs(a.y - b.y) > 6 ? a.y - b.y : a.x - b.x));
        list.forEach((w, i) => itemRanks.set(w.el, Math.min(8, i)));
      });
      map.forEach((old, el) => {
        if (!el.isConnected) return;
        const now = box(el);
        if (!now) return;
        const shift = laneShift(el);
        const targetW = now.w + shift.w;
        const dx = old.x - now.x;
        const dy = old.y - now.y;
        const dw = old.w - targetW;
        const dh = old.h - now.h;
        if (el.classList.contains("rfw")) {
          const rank = ranks.get(el) || 0;
          const moved = Math.abs(dx) >= 0.5 || Math.abs(dy) >= 0.5;
          const dist = Math.hypot(dx, dy);
          // every word picks itself up off the page: a small scale, a lift
          // above the line and a whisper of tilt at the top of the arc, then
          // it lands exactly on its new baseline
          // One smooth glide with a whisper of lift — no pop, no tilt, no
          // second bounce. At 45% it is a few px above the straight line; the
          // rest is a direct landing on the baseline.
          const lift = Math.min(5, 1.5 + dist * 0.015);
          const frames = moved
            ? [
                { transform: `translate(${dx}px, ${dy}px)` },
                { transform: `translate(${(dx * 0.55).toFixed(2)}px, ${(dy * 0.55 - lift).toFixed(2)}px)`, offset: 0.45 },
                { transform: "translate(0px, 0px)" },
              ]
            : [
                { transform: `translate(0px, ${SETTLE_WORD}px)` },
                { transform: `translate(0px, ${(-SETTLE_WORD * 0.6).toFixed(2)}px)`, offset: 0.5 },
                { transform: "translate(0px, 0px)" },
              ];
          run(el, frames, {
            duration: m.dodge || 300,
            easing: ease,
            fill: "both",
            delay: lineDelay(old.y) + rank * 7,
          });
          seen.add(el);
          return;
        }
        const moved = Math.abs(dx) >= 0.5 || Math.abs(dy) >= 0.5 || Math.abs(dw) >= 1 || Math.abs(dh) >= 1;
        run(
          el,
          moved
            ? [
                { transform: `translate(${dx}px, ${dy}px)`, width: old.w + "px", height: old.h + "px" },
                { transform: "none", width: targetW + "px", height: now.h + "px" },
              ]
            : [{ transform: `translateY(${SETTLE_ITEM}px)` }, { transform: "none" }],
          {
            duration: (m.dodge || 300) + 20,
            easing: ease,
            fill: "both",
            delay: itemDelay(old.y) + (itemRanks.get(el) || 0) * 18,
          }
        );
        seen.add(el);
      });
      // the page may rebuild a part after the capture (the carousel clones its
      // slides, a panel fills in): new words and components still join the
      // reflow, settling in on their line/step instead of being left out
      splitWords();
      // Only the parts the capture did not see settle in; passing an empty
      // seen set here cancelled every FLIP that was just started (the word
      // landed on a 2px dip instead of travelling to its new place).
      settleFresh(seen, m);
      setTimeout(() => { cache = measure(); }, 560);
    };
    // a lane hand-back can call this with the new layout already flushed:
    // run it in the same frame so the first painted frame is the old position
    if (immediate) body();
    else requestAnimationFrame(() => requestAnimationFrame(body));
  }

  // keep the remembered positions near the reader, so a window resize (which
  // the observer below cannot capture in advance) reflows from where things are
  let scT = 0, lastScrollMeasure = 0;
  function onScroll() {
    clearTimeout(scT);
    scT = setTimeout(() => {
      if (performance.now() - lastPlay < 700) return;
      // the words do not move while you scroll (they rewrap only when the
      // column changes), so re-measuring 2000 of them every 170ms while the
      // reader flicks through the page was pure jank
      if (performance.now() - lastScrollMeasure < 450) return;
      lastScrollMeasure = performance.now();
      splitWords();
      cache = measure();
    }, 450);
  }

  // a width change nobody captured (a window resize) still reflows gracefully
  let ro = null, roT = 0, rzT = 0;
  const watched = new Set();
  function observeRoots() {
    if (!ro) return;
    const els = [document.getElementById("app"), ...document.querySelectorAll("#app .wrap")];
    els.forEach((el) => {
      if (!el || watched.has(el)) return;
      ro.observe(el);
      watched.add(el);
    });
  }
  function watch() {
    if (!("ResizeObserver" in window)) return;
    if (!ro) {
      ro = new ResizeObserver(() => {
        const w = document.documentElement.clientWidth;
        if (Math.abs(w - lastW) < 2) return;
        lastW = w;
        clearTimeout(roT);
        roT = setTimeout(() => {
          if (performance.now() - lastPlay < 800) return;
          play();
        }, 20);
      });
      // a belt-and-braces path for a resize the observer cannot see
      window.addEventListener("resize", () => {
        clearTimeout(rzT);
        rzT = setTimeout(() => {
          if (performance.now() - lastPlay < 800) return;
          play();
        }, 90);
      });
      window.addEventListener("scroll", onScroll, { passive: true });
    }
    observeRoots();
  }

  let moT = 0;
  function followDom() {
    const root = document.getElementById("app");
    if (!root || !("MutationObserver" in window)) return;
    new MutationObserver(() => {
      clearTimeout(moT);
      moT = setTimeout(() => {
        if (performance.now() - lastPlay < 600) return;
        splitWords();
        cache = measure();
        observeRoots();
      }, 300);
    }).observe(root, { childList: true, subtree: true });
  }

  function boot() {
    splitWords();
    capture();
    watch();
    followDom();
    // the carousel and the media views rebuild their slides when the free strip
    // moves; pick up whatever they create on the next frame
    window.addEventListener("lrdl:frame", () => {
      requestAnimationFrame(() => {
        const m = motion();
        if (!m) return;
        // while a side card owns the lane the column is snapping, not sliding:
        // re-settling every word on each frame (hundreds of WAAPI animations)
        // was the stutter the card open/close was reported for
        if (document.querySelector(".dock.is-expanded, .dock.is-closing")) return;
        splitWords();
        settleFresh(new Set(cache.keys()), m);
      });
    });
  }

  // stop every reflow animation without scheduling a new one: the dodge reads
  // painted boxes, and a word in mid-arc must not be mistaken for a component
  // that has already moved
  function cancel() {
    document.getAnimations().forEach((a) => { if (a.__reflow) { try { a.cancel(); } catch (_) {} } });
  }

  DS.reflow = { split: splitWords, capture, play, cancel, watch, _words: () => document.querySelectorAll(".rfw").length, _cache: () => cache };
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot);
  else setTimeout(boot, 0);
})();
