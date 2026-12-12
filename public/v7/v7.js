/* LRDL v7 - the glass dock.
   <lrdl-dock brand="LRDL"> renders the bar, an index built from the page's
   own sections, and settings; the grip carries it to any edge. */

const dEsc = (v) => String(v ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const dAttr = (el, n, f = "") => (el.getAttribute(n) ?? f);
const dStore = (k, v) => {
  try {
    if (v === undefined) return localStorage.getItem(k);
    localStorage.setItem(k, v);
  } catch (_) {}
  return null;
};

class LrdlDock extends HTMLElement {
  connectedCallback() {
    if (this.__built) return;
    this.__built = true;
    this.build();
    this.fillIndex();
    this.wire();
  }

  build() {
    const brand = dAttr(this, "brand", "LRDL");
    this.innerHTML = `
      <nav class="dock" data-dock data-edge="bottom" aria-label="${dEsc(dAttr(this, "label", "Dock"))}">
        <button class="dock-grip" type="button" data-grip aria-label="Move the dock. Arrow keys move it, Home puts it back.">⠿</button>
        <a class="dock-brand" href="#top" aria-label="${dEsc(brand)} home"><span class="dock-ico" aria-hidden="true">◆</span><span class="dock-label">${dEsc(brand)}</span></a>
        <button class="dock-btn" type="button" data-open="index" aria-haspopup="true" aria-expanded="false" aria-label="Index"><span class="dock-ico" aria-hidden="true">☰</span><span class="dock-label">Index</span></button>
        <button class="dock-btn" type="button" data-open="settings" aria-haspopup="true" aria-expanded="false" aria-label="Settings"><span class="dock-ico" aria-hidden="true">⚙</span><span class="dock-label">Settings</span></button>
      </nav>
      <div class="dock-panel" data-panel="index" role="dialog" aria-modal="true" aria-labelledby="v7-index-title" hidden>
        <header class="dock-page-head">
          <div><p class="dock-eyebrow">The page</p><h2 class="dock-title" id="v7-index-title">Index</h2></div>
          <button class="dock-close" type="button" data-close-page aria-label="Close the index">&times;</button>
        </header>
        <nav class="dock-index" aria-label="Page index"></nav>
      </div>
      <div class="dock-panel" data-panel="settings" role="dialog" aria-modal="true" aria-labelledby="v7-settings-title" hidden>
        <header class="dock-page-head">
          <div><p class="dock-eyebrow">The dock</p><h2 class="dock-title" id="v7-settings-title">Settings</h2></div>
          <button class="dock-close" type="button" data-close-page aria-label="Close the settings">&times;</button>
        </header>
        <div class="dock-page-body">
          <section><h3>Theme</h3>
            <div class="dock-chips" role="group" aria-label="Theme">
              ${["auto", "light", "dark"].map((n) => `<button class="dock-chip" type="button" data-theme-choice="${n}" aria-pressed="false">${n[0].toUpperCase() + n.slice(1)}</button>`).join("")}
            </div></section>
          <section><h3>Dock edge</h3>
            <div class="dock-chips" role="group" aria-label="Dock edge">
              ${["bottom", "top", "left", "right"].map((n) => `<button class="dock-chip" type="button" data-edge-choice="${n}" aria-pressed="false">${n[0].toUpperCase() + n.slice(1)}</button>`).join("")}
            </div></section>
          <section><h3>Palette</h3>
            <div class="dock-chips" role="group" aria-label="Palette">
              ${["default", "blueprint", "newsprint", "forest"].map((n) => `<button class="dock-chip" type="button" data-palette-choice="${n}" aria-pressed="false">${n}</button>`).join("")}
            </div></section>
        </div>
      </div>`;
  }

  fillIndex() {
    const panel = this.querySelector('[data-panel="index"]');
    if (!panel) return;
    const rows = [];
    const seen = new Set();
    document.querySelectorAll("main section[id], main article[id]").forEach((sec) => {
      if (sec.closest("lrdl-dock") || seen.has(sec.id)) return;
      seen.add(sec.id);
      const h = sec.querySelector("h1, h2, h3");
      const label = sec.getAttribute("data-title") || (h ? h.textContent.trim() : sec.id);
      rows.push({ id: sec.id, label });
    });
    const top = document.getElementById("top");
    const nav = panel.querySelector(".dock-index");
    if (!nav) return;
    nav.innerHTML = (top ? `<a href="#top" data-n="0">Top</a>` : "")
      + rows.map((r, i) => `<a href="#${dEsc(r.id)}" data-n="${i + 1}" data-for="${dEsc(r.id)}">${dEsc(r.label)}</a>`).join("");
    if ("IntersectionObserver" in window) {
      const links = new Map();
      panel.querySelectorAll("a[data-for]").forEach((l) => links.set(l.getAttribute("data-for"), l));
      const io = new IntersectionObserver((es) => es.forEach((e) => {
        const l = links.get(e.target.id);
        if (!l) return;
        if (e.isIntersecting) l.setAttribute("aria-current", "page");
        else l.removeAttribute("aria-current");
      }), { rootMargin: "-25% 0px -65% 0px" });
      [...seen].forEach((id) => { const el = document.getElementById(id); if (el) io.observe(el); });
    }
  }

  wire() {
    const dock = this.querySelector("[data-dock]");
    if (!dock) return;
    const panelEl = (k) => this.querySelector(`[data-panel="${k}"]`);
    const btnEl = (k) => this.querySelector(`[data-open="${k}"]`);
    const calm = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
    // a mild tap where the device has one
    const buzz = (ms) => { try { if (navigator.vibrate) navigator.vibrate(ms); } catch (_) {} };
    // the shape change animates from where it was
    const stopFlips = () => dock.getAnimations().forEach((a) => { try { a.cancel(); } catch (_) {} });
    const flip = (before) => {
      if (calm()) return;
      stopFlips();
      const after = dock.getBoundingClientRect();
      if (!after.width || !after.height) return;
      const dx = before.left - after.left, dy = before.top - after.top;
      const sx = before.width / after.width, sy = before.height / after.height;
      if (Math.abs(dx) < 1 && Math.abs(dy) < 1 && Math.abs(sx - 1) < 0.01 && Math.abs(sy - 1) < 0.01) return;
      dock.animate([
        { transform: `translate(${dx}px, ${dy}px) scale(${sx}, ${sy})`, transformOrigin: "top left" },
        { transform: "none", transformOrigin: "top left" },
      ], { duration: 300, easing: "cubic-bezier(.2,.9,.25,1)" });
    };
    // does the bar fit its labels at this width?
    const fit = () => {
      dock.removeAttribute("data-compact");
      if (dock.scrollWidth > innerWidth - 20) dock.setAttribute("data-compact", "");
    };
    addEventListener("resize", fit, { passive: true });
    fit();

    const place = (which) => {
      const p = panelEl(which);
      if (!p || p.hidden) return;
      // the card floats above the dock, on whichever edge it is
      const d = dock.getBoundingClientRect();
      const w = p.offsetWidth, h = p.offsetHeight;
      const gap = 12, pad = 14;
      const edge = dock.dataset.edge;
      let left, top;
      if (edge === "bottom") { left = (innerWidth - w) / 2; top = d.top - h - gap; }
      else if (edge === "top") { left = (innerWidth - w) / 2; top = d.bottom + gap; }
      else if (edge === "left") { left = d.right + gap; top = (innerHeight - h) / 2; }
      else { left = d.left - w - gap; top = (innerHeight - h) / 2; }
      left = Math.max(pad, Math.min(innerWidth - w - pad, left));
      top = Math.max(pad, Math.min(innerHeight - h - pad, top));
      p.style.left = left + "px";
      p.style.top = top + "px";
    };

    // the pill's rectangle, as clip insets inside the card: the morph is the
    // card being revealed from the dock, so the text never squashes
    const band = (p) => {
      const from = dock.getBoundingClientRect();
      const t2 = p.getBoundingClientRect();
      let l = Math.max(0, from.left - t2.left), r = Math.max(0, t2.right - from.right);
      let t = Math.max(0, from.top - t2.top), b = Math.max(0, t2.bottom - from.bottom);
      const overlapX = Math.min(from.right, t2.right) - Math.max(from.left, t2.left);
      const overlapY = Math.min(from.bottom, t2.bottom) - Math.max(from.top, t2.top);
      if (overlapX <= 0) {
        const w = Math.min(t2.width, 64);
        if (from.left > t2.right) { l = t2.width - w; r = 0; } else { l = 0; r = t2.width - w; }
      }
      if (overlapY <= 0) {
        const h = Math.min(t2.height, 64);
        if (from.top > t2.bottom) { t = t2.height - h; b = 0; } else { t = 0; b = t2.height - h; }
      }
      return `inset(${t.toFixed(1)}px ${r.toFixed(1)}px ${b.toFixed(1)}px ${l.toFixed(1)}px round 999px)`;
    };
    const tap = (out) => {
      if (calm() || !dock.animate) return;
      dock.animate(out
        ? [{ scale: 1 }, { scale: 0.94 }, { scale: 1 }]
        : [{ scale: 1 }, { scale: 1.05 }, { scale: 1 }], { duration: 240, easing: "ease-out" });
    };
    // the content steps: in after the box has filled, out before it collapses
    const stopContent = (p) => (p.__kids || []).forEach((a) => { try { a.cancel(); } catch (_) {} p.__kids = []; });
    const contentAnims = (p, dir) => {
      if (calm() || !p.animate) return Promise.resolve();
      const kids = [...p.querySelectorAll(".dock-page-head, .dock-index a, .dock-page-body section")];
      if (!kids.length) return Promise.resolve();
      p.__kids = kids.map((k, i) => k.animate(
        dir === "in"
          ? [{ opacity: 0, transform: "translateY(10px)" }, { opacity: 1, transform: "none" }]
          : [{ opacity: 1, transform: "none" }, { opacity: 0, transform: "translateY(6px)" }],
        {
          duration: dir === "in" ? 280 : 150,
          delay: dir === "in" ? 40 + i * 26 : i * 10,
          easing: dir === "in" ? "cubic-bezier(.2,.8,.2,1)" : "cubic-bezier(.4,0,.6,1)",
          fill: dir === "in" ? "backwards" : "forwards",
        }
      ));
      return Promise.all(p.__kids.map((a) => a.finished.catch(() => {})));
    };
    const close = () => {
      ["index", "settings"].forEach((k) => {
        const p = panelEl(k), b = btnEl(k);
        if (b) b.setAttribute("aria-expanded", "false");
        if (!p || p.hidden) return;
        p.__gen = (p.__gen || 0) + 1;
        const gen = p.__gen;
        if (p.__morph) { try { p.__morph.cancel(); } catch (_) {} p.__morph = null; }
        const wasFilling = p.hasAttribute("data-filling");
        p.removeAttribute("data-filling");
        if (calm() || !p.animate) { p.hidden = true; return; }
        // step out first (nothing to step out if the box never finished filling)...
        (wasFilling ? Promise.resolve() : contentAnims(p, "out")).then(() => {
          if (p.__gen !== gen || p.hidden) return;
          // ...then the box closes
          const anim = p.animate([
            { clipPath: "inset(0px 0px 0px 0px round 26px)" },
            { clipPath: band(p) },
          ], { duration: 280, easing: "cubic-bezier(.35,.75,.25,1)" });
          anim.onfinish = () => { p.hidden = true; tap(false); };
          anim.oncancel = () => { p.hidden = true; };
        });
      });
    };
    const open = (which) => {
      const p = panelEl(which), b = btnEl(which);
      if (!p || !b) return;
      const was = !p.hidden;
      close();
      if (was) return;
      stopContent(p);
      p.__gen = (p.__gen || 0) + 1;
      const gen = p.__gen;
      p.hidden = false;
      p.style.visibility = "hidden";
      place(which);
      p.style.visibility = "";
      b.setAttribute("aria-expanded", "true");
      buzz(5);
      const closer = p.querySelector("[data-close-page]") || p.querySelector("a, button");
      if (closer) closer.focus({ preventScroll: true });
      if (calm() || !p.animate) return;
      tap(true);
      // the box fills blank first...
      p.setAttribute("data-filling", "");
      p.__morph = p.animate([
        { clipPath: band(p) },
        { clipPath: "inset(0px 0px 0px 0px round 26px)" },
      ], { duration: 420, easing: "cubic-bezier(.18,.85,.22,1)" });
      // ...then the content pops in
      p.__morph.finished.then(() => {
        if (p.__gen !== gen || p.hidden) return;
        p.removeAttribute("data-filling");
        contentAnims(p, "in");
      }).catch(() => {});
    };

    dock.addEventListener("click", (e) => {
      const b = e.target.closest("[data-open]");
      if (b) open(b.getAttribute("data-open"));
    });
    this.addEventListener("click", (e) => {
      const c = e.target.closest("[data-close-page]");
      if (!c) return;
      const panel = c.closest(".dock-panel");
      const back = panel && btnEl(panel.getAttribute("data-panel"));
      close();
      if (back) setTimeout(() => back.focus({ preventScroll: true }), 260);
    });
    document.addEventListener("click", (e) => { if (!this.contains(e.target)) close(); });
    document.addEventListener("keydown", (e) => {
      if (e.key !== "Escape") return;
      const openBtn = ["index", "settings"].map(btnEl).find((b) => b && b.getAttribute("aria-expanded") === "true");
      if (openBtn) { close(); openBtn.focus(); }
    });
    addEventListener("resize", () => { place("index"); place("settings"); }, { passive: true });

    // the edge: set it, remember it, and keep the chips honest
    const setEdge = (edge, save = true) => {
      const before = dock.getBoundingClientRect();
      dock.dataset.edge = edge;
      this.querySelectorAll("[data-edge-choice]").forEach((b) => b.setAttribute("aria-pressed", String(b.getAttribute("data-edge-choice") === edge)));
      flip(before);
      if (save) dStore("v7-edge", edge);
      place("index");
      place("settings");
    };
    setEdge(dStore("v7-edge") || "bottom", false);
    this.querySelectorAll("[data-edge-choice]").forEach((b) => b.addEventListener("click", () => setEdge(b.getAttribute("data-edge-choice"))));

    // the theme
    const savedTheme = dStore("v7-theme") || "auto";
    if (savedTheme === "light" || savedTheme === "dark") document.documentElement.dataset.theme = savedTheme;
    const syncTheme = () => this.querySelectorAll("[data-theme-choice]").forEach((b) => b.setAttribute("aria-pressed", String(b.getAttribute("data-theme-choice") === (dStore("v7-theme") || "auto"))));
    syncTheme();
    this.querySelectorAll("[data-theme-choice]").forEach((b) => b.addEventListener("click", () => {
      const name = b.getAttribute("data-theme-choice");
      if (name === "auto") delete document.documentElement.dataset.theme;
      else document.documentElement.dataset.theme = name;
      dStore("v7-theme", name);
      syncTheme();
    }));

    // the palette
    const savedPal = dStore("v7-palette") || "default";
    if (savedPal !== "default") document.documentElement.dataset.palette = savedPal;
    const syncPal = () => this.querySelectorAll("[data-palette-choice]").forEach((b) => b.setAttribute("aria-pressed", String(b.getAttribute("data-palette-choice") === (dStore("v7-palette") || "default"))));
    syncPal();
    this.querySelectorAll("[data-palette-choice]").forEach((b) => b.addEventListener("click", () => {
      const name = b.getAttribute("data-palette-choice");
      if (name === "default") delete document.documentElement.dataset.palette;
      else document.documentElement.dataset.palette = name;
      dStore("v7-palette", name);
      syncPal();
    }));

    // the carry: pick it up anywhere on the grip, drop it on the nearest edge
    const grip = dock.querySelector("[data-grip]");
    let drag = null, lastEdge = dock.dataset.edge;
    const nearest = (r) => {
      const cx = r.left + r.width / 2, cy = r.top + r.height / 2;
      const d = { left: cx, right: innerWidth - cx, top: cy, bottom: innerHeight - cy };
      return Object.keys(d).sort((x, y) => d[x] - d[y])[0];
    };
    const clearPos = () => {
      dock.style.left = dock.style.top = dock.style.right = dock.style.bottom = dock.style.translate = "";
    };
    grip.addEventListener("pointerdown", (e) => {
      if (e.button !== undefined && e.button !== 0) return;
      e.preventDefault();
      close();
      stopFlips();
      const r = dock.getBoundingClientRect();
      lastEdge = dock.dataset.edge;
      drag = { dx: e.clientX - r.left, dy: e.clientY - r.top };
      try { grip.setPointerCapture(e.pointerId); } catch (_) {}
      dock.classList.add("is-dragging");
      dock.style.left = r.left + "px";
      dock.style.top = r.top + "px";
      dock.style.right = "auto";
      dock.style.bottom = "auto";
      dock.style.translate = "none";
    });
    grip.addEventListener("pointermove", (e) => {
      if (!drag) return;
      const w = dock.offsetWidth, h = dock.offsetHeight;
      const left = Math.max(4, Math.min(innerWidth - w - 4, e.clientX - drag.dx));
      const top = Math.max(4, Math.min(innerHeight - h - 4, e.clientY - drag.dy));
      dock.style.left = left + "px";
      dock.style.top = top + "px";
      // pre-morph: it takes the shape of the edge it would settle on.
      // Measure the layout box - a running FLIP must never feed the choice,
      // or the animation retriggers itself on every move.
      const pre = { left, top, width: w, height: h };
      const near = nearest(pre);
      // hysteresis: a boundary must be crossed by a margin, never flapped on
      const now = dock.dataset.edge;
      const c = { left: left + w / 2, right: innerWidth - (left + w / 2), top: top + h / 2, bottom: innerHeight - (top + h / 2) };
      const pick = near !== now && c[near] + 28 < c[now] ? near : now;
      if (pick !== now) {
        dock.dataset.edge = pick;
        this.querySelectorAll("[data-edge-choice]").forEach((b) => b.setAttribute("aria-pressed", String(b.getAttribute("data-edge-choice") === pick)));
        buzz(6);
        flip(pre);
      }
    });
    const drop = () => {
      if (!drag) return;
      drag = null;
      stopFlips();
      const from = dock.getBoundingClientRect();
      dock.classList.remove("is-dragging");
      clearPos();
      buzz(10);
      setEdge(nearest(from));
      if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
      const to = dock.getBoundingClientRect();
      const dx = from.left - to.left, dy = from.top - to.top;
      const sx = from.width / Math.max(1, to.width), sy = from.height / Math.max(1, to.height);
      if (Math.abs(dx) < 2 && Math.abs(dy) < 2 && Math.abs(sx - 1) < 0.02 && Math.abs(sy - 1) < 0.02) return;
      dock.animate([
        { transform: `translate(${dx}px, ${dy}px) scale(${sx}, ${sy})`, transformOrigin: "top left" },
        { transform: "none", transformOrigin: "top left" },
      ], { duration: 320, easing: "cubic-bezier(.2,.9,.25,1)" });
    };
    grip.addEventListener("pointerup", drop);
    grip.addEventListener("pointercancel", () => {
      if (!drag) return;
      drag = null;
      dock.classList.remove("is-dragging");
      clearPos();
      setEdge(lastEdge);
    });
    grip.addEventListener("pointerup", () => { if (dock.dataset.edge) dStore("v7-edge", dock.dataset.edge); });
    grip.addEventListener("keydown", (e) => {
      const map = { ArrowUp: "top", ArrowDown: "bottom", ArrowLeft: "left", ArrowRight: "right" };
      if (map[e.key]) { e.preventDefault(); setEdge(map[e.key]); }
      else if (e.key === "Home") { e.preventDefault(); setEdge("bottom"); }
    });
  }
}

customElements.define("lrdl-dock", LrdlDock);
