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
          const s = document.createElement("span");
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
    a.finished.then(() => { if (a.__reflow) a.cancel(); }).catch(() => {});
  }

  const SETTLE_WORD = 2.5;    // px a word dips when it has nowhere to travel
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
    add(".rfw", [{ transform: `translateY(${SETTLE_WORD}px)` }, { transform: "none" }],
      m.dodge || 300, lineDelay);
    add(ITEMS, [{ transform: `translateY(${SETTLE_ITEM}px)` }, { transform: "none" }],
      (m.dodge || 300) + 40, itemDelay);
  }

  function play() {
    if (!cache.size) { capture(); return; }
    const m = motion();
    if (!m) return;             // reduced motion: land instantly, no animation
    lastPlay = performance.now();
    const map = cache;
    requestAnimationFrame(() => {
      const baseY = scrollY;
      // line by line: a word starts with its line, so the text ripples down
      const lineDelay = (y) => Math.min(190, Math.max(0, Math.round((y - baseY) / 22) * 9));
      // component by component: a small cascade down the page
      const itemDelay = (y) => Math.min(140, Math.max(0, Math.round((y - baseY) / 90) * 12));
      const seen = new Set(map.keys());
      map.forEach((old, el) => {
        if (!el.isConnected) return;
        const now = box(el);
        if (!now) return;
        const dx = old.x - now.x;
        const dy = old.y - now.y;
        const dw = old.w - now.w;
        const dh = old.h - now.h;
        if (el.classList.contains("rfw")) {
          const moved = Math.abs(dx) >= 0.5 || Math.abs(dy) >= 0.5;
          run(
            el,
            moved
              ? [{ transform: `translate(${dx}px, ${dy}px)` }, { transform: "none" }]
              : [{ transform: `translateY(${SETTLE_WORD}px)` }, { transform: "none" }],
            { duration: m.dodge || 300, easing: m.soft, fill: "both", delay: lineDelay(old.y) }
          );
          return;
        }
        const moved = Math.abs(dx) >= 0.5 || Math.abs(dy) >= 0.5 || Math.abs(dw) >= 1 || Math.abs(dh) >= 1;
        run(
          el,
          moved
            ? [
                { transform: `translate(${dx}px, ${dy}px)`, width: old.w + "px", height: old.h + "px" },
                { transform: "none", width: now.w + "px", height: now.h + "px" },
              ]
            : [{ transform: `translateY(${SETTLE_ITEM}px)` }, { transform: "none" }],
          { duration: (m.dodge || 300) + 40, easing: m.soft, fill: "both", delay: itemDelay(old.y) }
        );
      });
      // the page may rebuild a part after the capture (the carousel clones its
      // slides, a panel fills in): new words and components still join the
      // reflow, settling in on their line/step instead of being left out
      splitWords();
      settleFresh(new Set(), m);
      setTimeout(() => { cache = measure(); }, 560);
    });
  }

  // keep the remembered positions near the reader, so a window resize (which
  // the observer below cannot capture in advance) reflows from where things are
  let scT = 0;
  function onScroll() {
    clearTimeout(scT);
    scT = setTimeout(() => {
      if (performance.now() - lastPlay < 700) return;
      splitWords();
      cache = measure();
    }, 170);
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
        splitWords();
        settleFresh(new Set(cache.keys()), m);
      });
    });
  }

  DS.reflow = { split: splitWords, capture, play, watch, _words: () => document.querySelectorAll(".rfw").length, _cache: () => cache };
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot);
  else setTimeout(boot, 0);
})();
