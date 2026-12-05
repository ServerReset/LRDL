/* Reflow — when the page narrows or widens (a side card opens, the dock moves to
   another edge, the window resizes) the text and the components glide to their
   new places instead of jumping: every word and every component is flipped from
   where it was to where it is, on the shared bounce. */
(function () {
  const DS = window.DS || (window.DS = {});
  const WORDS = ".display, .h2, .h3, .lede, .section-lead, .section-note, .quote p, .panel p, .sticker p, .chat-msg, .callout p, .empty-state p";
  const ITEMS = ".panel, .sticker, .stat, .metrics, .callout, .cta, .carousel, .carousel-nav, .media-player, .file-viewer, .empty-state, .seg, .slider-field, .rating, .rating button, .swatches, .swatch, .chat, .timeline, .steps, .code, .table-wrap, .photo-tile, .datagrid, .spark, .bars, .donut-wrap, .pager, .crumbs, .skel, .activity, .btn, .tag, .pill, .chip, .avatar, .metric, .field, .switch, .seg-btn, .tab, .pager button, .crumbs a, .activity li, .dg-row";
  let splitDone = false;
  let cache = new Map();
  let lastPlay = 0;
  let lastW = 0;

  function motion() {
    if (DS.motionOff && DS.motionOff()) return null;
    return DS.motion || { soft: "cubic-bezier(0.26,1.08,0.38,1)", dodge: 300 };
  }

  const SKIP = ".dock, .modal, .toast, .select-menu, .brandbar, pre, code, kbd, samp, textarea, input, select, svg, script, style, .rfw, .sr-only, a, .crumbs";
  const sizeOf = new Map();
  function splitWords() {
    if (splitDone) return;
    const root = document.getElementById("app") || document.body;
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, {
      acceptNode(node) {
        const p = node.parentElement;
        if (!p || !node.nodeValue || !/\S/.test(node.nodeValue)) return NodeFilter.FILTER_REJECT;
        if (p.closest(SKIP)) return NodeFilter.FILTER_REJECT;
        let fs = sizeOf.get(p);
        if (fs === undefined) { fs = parseFloat(getComputedStyle(p).fontSize) || 16; sizeOf.set(p, fs); }
        return fs < 11 ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT;
      },
    });
    const nodes = [];
    while (walker.nextNode()) nodes.push(walker.currentNode);
    if (!nodes.length) return;   // the page has not mounted yet
    splitDone = true;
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
    if (r.bottom < -200 || r.top > innerHeight + 1200) return null;
    return { x: r.left + scrollX, y: r.top + scrollY, w: r.width, h: r.height };
  };

  function measure() {
    const map = new Map();
    document.querySelectorAll(".rfw").forEach((el) => {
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
  }

  function play() {
    if (!cache.size) { capture(); return; }
    const m = motion();
    lastPlay = performance.now();
    const map = cache;
    let minY = Infinity;
    map.forEach((old) => { if (old.y < minY) minY = old.y; });
    requestAnimationFrame(() => {
      let idx = 0;
      map.forEach((old, el) => {
        if (!el.isConnected) return;
        const now = box(el);
        if (!now) return;
        const dx = old.x - now.x;
        const dy = old.y - now.y;
        const dw = old.w - now.w;
        const dh = old.h - now.h;
        if (el.classList.contains("rfw")) {
          if (Math.abs(dx) < 0.5 && Math.abs(dy) < 0.5) return;
          // line by line: a word starts with its line, so the text ripples down
          const line = Math.min(240, Math.max(0, Math.round((old.y - minY) / 18) * 7));
          el.animate(
            [{ transform: `translate(${dx}px, ${dy}px)` }, { transform: "none" }],
            { duration: m.dodge || 300, easing: m.soft, fill: "both", delay: line }
          );
          return;
        }
        if (Math.abs(dx) < 0.5 && Math.abs(dy) < 0.5 && Math.abs(dw) < 1 && Math.abs(dh) < 1) return;
        // component by component: a small cascade down the page
        const step = Math.min(90, (idx++) * 4);
        el.animate(
          [
            { transform: `translate(${dx}px, ${dy}px)`, width: old.w + "px", height: old.h + "px" },
            { transform: "none", width: now.w + "px", height: now.h + "px" },
          ],
          { duration: (m.dodge || 300) + 40, easing: m.soft, fill: "both", delay: step }
        );
      });
      setTimeout(() => { cache = measure(); }, 520);
    });
  }

  // a width change nobody captured (a window resize) still reflows gracefully
  let roT = 0;
  function watch() {
    if (!("ResizeObserver" in window)) return;
    const ro = new ResizeObserver(() => {
      const w = document.documentElement.clientWidth;
      if (Math.abs(w - lastW) < 2) return;
      lastW = w;
      clearTimeout(roT);
      roT = setTimeout(() => {
        if (performance.now() - lastPlay < 800) return;
        play();
      }, 20);
    });
    document.querySelectorAll("#app .wrap").forEach((el) => ro.observe(el));
  }

  function boot() {
    splitWords();
    capture();
    watch();
  }

  DS.reflow = { split: splitWords, capture, play, watch, _words: () => document.querySelectorAll(".rfw").length };
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot);
  else setTimeout(boot, 0);
})();
