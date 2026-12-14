/* LRDL v7 - the glass dock.
   <lrdl-dock brand="LRDL"> is one element in three states: a pill, a card,
   and the morph between them. The index is built from the page's sections. */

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
        <div class="dock-card" data-card>
          <section class="dock-page" data-page="index">
            <header class="dock-page-head">
              <div><p class="dock-eyebrow">The page</p><h2 class="dock-title">Index</h2></div>
              <button class="dock-close" type="button" data-close aria-label="Close the index">&times;</button>
            </header>
            <nav class="dock-index" aria-label="Page index"></nav>
          </section>
          <section class="dock-page" data-page="settings">
            <header class="dock-page-head">
              <div><p class="dock-eyebrow">The dock</p><h2 class="dock-title">Settings</h2></div>
              <button class="dock-close" type="button" data-close aria-label="Close the settings">&times;</button>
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
          </section>
        </div>
        <div class="dock-pill">
          <button class="dock-grip" type="button" data-grip aria-label="Move the dock. Arrow keys move it, Home puts it back.">⠿</button>
          <a class="dock-brand" href="#top" aria-label="${dEsc(brand)} home"><span class="dock-ico" aria-hidden="true">◆</span><span class="dock-label">${dEsc(brand)}</span></a>
          <button class="dock-btn" type="button" data-open="index" aria-expanded="false" aria-label="Index"><span class="dock-ico" aria-hidden="true">☰</span><span class="dock-label">Index</span></button>
          <button class="dock-btn" type="button" data-open="settings" aria-expanded="false" aria-label="Settings"><span class="dock-ico" aria-hidden="true">⚙</span><span class="dock-label">Settings</span></button>
        </div>
      </nav>`;
  }

  fillIndex() {
    const nav = this.querySelector(".dock-index");
    if (!nav) return;
    const rows = [];
    const seen = new Set();
    document.querySelectorAll("main section[id], main article[id]").forEach((sec) => {
      if (sec.closest("lrdl-dock") || seen.has(sec.id)) return;
      seen.add(sec.id);
      const h = sec.querySelector("h1, h2, h3");
      rows.push({ id: sec.id, label: sec.getAttribute("data-title") || (h ? h.textContent.trim() : sec.id) });
    });
    const top = document.getElementById("top");
    nav.innerHTML = (top ? `<a href="#top" data-n="0">Top</a>` : "")
      + rows.map((r, i) => `<a href="#${dEsc(r.id)}" data-n="${i + 1}" data-for="${dEsc(r.id)}">${dEsc(r.label)}</a>`).join("");
    if ("IntersectionObserver" in window) {
      const links = new Map();
      nav.querySelectorAll("a[data-for]").forEach((l) => links.set(l.getAttribute("data-for"), l));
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
    const card = this.querySelector("[data-card]");
    const buttons = [...this.querySelectorAll("[data-open]")];
    const calm = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
    const buzz = (ms) => { try { if (navigator.vibrate) navigator.vibrate(ms); } catch (_) {} };
    let gen = 0;

    // ── the edge ────────────────────────────────────────────────────────
    const setEdge = (edge, save = true) => {
      const before = dock.getBoundingClientRect();
      dock.dataset.edge = edge;
      this.querySelectorAll("[data-edge-choice]").forEach((b) => b.setAttribute("aria-pressed", String(b.getAttribute("data-edge-choice") === edge)));
      if (!calm()) {
        const after = dock.getBoundingClientRect();
        const dx = before.left - after.left, dy = before.top - after.top;
        const sx = before.width / Math.max(1, after.width), sy = before.height / Math.max(1, after.height);
        if (Math.abs(dx) > 1 || Math.abs(dy) > 1 || Math.abs(sx - 1) > 0.01 || Math.abs(sy - 1) > 0.01) {
          dock.animate([
            { transform: `translate(${dx}px, ${dy}px) scale(${sx}, ${sy})`, transformOrigin: "top left" },
            { transform: "none", transformOrigin: "top left" },
          ], { duration: 300, easing: "cubic-bezier(.2,.9,.25,1)" });
        }
      }
      if (save) dStore("v7-edge", edge);
    };
    setEdge(dStore("v7-edge") || "bottom", false);

    // ── the pill <-> card morph, on the one element ─────────────────────
    const stepContent = (which, dir) => {
      if (calm()) return Promise.resolve();
      const page = this.querySelector(`[data-page="${which}"]`);
      if (!page) return Promise.resolve();
      const kids = [...page.querySelectorAll(".dock-page-head, .dock-index a, .dock-page-body section")].filter((k) => k.getClientRects().length);
      return Promise.all(kids.map((k, i) => k.animate(
        dir === "in"
          ? [{ opacity: 0, transform: "translateY(8px)" }, { opacity: 1, transform: "none" }]
          : [{ opacity: 1 }, { opacity: 0 }],
        {
          duration: dir === "in" ? 260 : 130,
          delay: dir === "in" ? i * 24 : i * 8,
          easing: "ease",
          fill: dir === "in" ? "backwards" : "forwards",
        }
      ).finished.catch(() => {})));
    };

    const close = (immediate = false) => {
      if (!dock.dataset.view) return;
      const before = dock.getBoundingClientRect();
      const mine = ++gen;
      buttons.forEach((b) => b.setAttribute("aria-expanded", "false"));
      const finish = () => {
        if (mine !== gen) return;
        dock.removeAttribute("data-view");
        if (!immediate && !calm()) {
          const after = dock.getBoundingClientRect();
          dock.animate([
            { width: before.width + "px", height: before.height + "px" },
            { width: after.width + "px", height: after.height + "px" },
          ], { duration: 260, easing: "cubic-bezier(.35,.75,.25,1)" });
        }
        buzz(4);
      };
      if (immediate || calm()) { finish(); return; }
      const which = dock.dataset.view;
      stepContent(which, "out").then(finish);
    };

    const open = (which) => {
      const btn = buttons.find((b) => b.getAttribute("data-open") === which);
      if (!btn) return;
      if (dock.dataset.view === which) { close(); return; }
      if (dock.dataset.view) {
        // another page of the same card: swap, no size change
        dock.dataset.view = which;
        buttons.forEach((b) => b.setAttribute("aria-expanded", String(b.getAttribute("data-open") === which)));
        stepContent(which, "in");
        const c2 = this.querySelector(`[data-page="${which}"] [data-close]`);
        if (c2) c2.focus({ preventScroll: true });
        return;
      }
      const before = dock.getBoundingClientRect();
      const mine = ++gen;
      dock.dataset.view = which;
      btn.setAttribute("aria-expanded", "true");
      buzz(5);
      const closer = this.querySelector(`[data-page="${which}"] [data-close]`);
      if (closer) closer.focus({ preventScroll: true });
      if (calm()) return;
      const after = dock.getBoundingClientRect();
      dock.setAttribute("data-morphing", "");
      const anim = dock.animate([
        { width: before.width + "px", height: before.height + "px", borderRadius: "22px" },
        { width: after.width + "px", height: after.height + "px", borderRadius: "26px" },
      ], { duration: 380, easing: "cubic-bezier(.2,.9,.25,1)" });
      anim.finished.then(() => {
        if (mine !== gen || dock.dataset.view !== which) return;
        dock.removeAttribute("data-morphing");
        stepContent(which, "in");
      }).catch(() => { dock.removeAttribute("data-morphing"); });
    };

    dock.addEventListener("click", (e) => {
      const b = e.target.closest("[data-open]");
      if (b) { open(b.getAttribute("data-open")); return; }
      if (e.target.closest("[data-close]")) close();
    });
    document.addEventListener("click", (e) => { if (!this.contains(e.target)) close(); });
    document.addEventListener("keydown", (e) => {
      if (e.key !== "Escape" || !dock.dataset.view) return;
      const which = dock.dataset.view;
      close();
      const b = buttons.find((x) => x.getAttribute("data-open") === which);
      if (b) b.focus();
    });
    addEventListener("resize", () => {
      const fit = () => {
        dock.removeAttribute("data-compact");
        if (dock.scrollWidth > innerWidth - 20) dock.setAttribute("data-compact", "");
      };
      fit();
    }, { passive: true });
    (() => {
      dock.removeAttribute("data-compact");
      if (dock.scrollWidth > innerWidth - 20) dock.setAttribute("data-compact", "");
    })();

    // ── theme and palette ──────────────────────────────────────────────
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
    this.querySelectorAll("[data-edge-choice]").forEach((b) => b.addEventListener("click", () => setEdge(b.getAttribute("data-edge-choice"))));

    // ── the carry ──────────────────────────────────────────────────────
    const grip = dock.querySelector("[data-grip]");
    if (!grip) return;
    let drag = null, lastEdge = dock.dataset.edge;
    const nearest = (r) => {
      const cx = r.left + r.width / 2, cy = r.top + r.height / 2;
      const d = { left: cx, right: innerWidth - cx, top: cy, bottom: innerHeight - cy };
      return Object.keys(d).sort((x, y) => d[x] - d[y])[0];
    };
    const clearPos = () => { dock.style.left = dock.style.top = dock.style.right = dock.style.bottom = dock.style.translate = ""; };
    grip.addEventListener("pointerdown", (e) => {
      if (e.button !== undefined && e.button !== 0) return;
      e.preventDefault();
      close(true);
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
      const near = nearest({ left, top, width: w, height: h });
      const now = dock.dataset.edge;
      const c = { left: left + w / 2, right: innerWidth - (left + w / 2), top: top + h / 2, bottom: innerHeight - (top + h / 2) };
      if (near !== now && c[near] + 28 < c[now]) {
        const before = dock.getBoundingClientRect();
        dock.dataset.edge = near;
        this.querySelectorAll("[data-edge-choice]").forEach((b) => b.setAttribute("aria-pressed", String(b.getAttribute("data-edge-choice") === near)));
        buzz(6);
        if (!calm()) {
          const after = dock.getBoundingClientRect();
          dock.animate([
            { scale: String(before.width / Math.max(1, after.width)), transformOrigin: "top left" },
            { scale: "1", transformOrigin: "top left" },
          ], { duration: 200, easing: "ease-out" });
        }
      }
    });
    const drop = () => {
      if (!drag) return;
      drag = null;
      const from = dock.getBoundingClientRect();
      dock.classList.remove("is-dragging");
      clearPos();
      buzz(10);
      setEdge(nearest(from));
    };
    grip.addEventListener("pointerup", drop);
    grip.addEventListener("pointercancel", () => {
      if (!drag) return;
      drag = null;
      dock.classList.remove("is-dragging");
      clearPos();
      setEdge(lastEdge);
    });
    grip.addEventListener("keydown", (e) => {
      const map = { ArrowUp: "top", ArrowDown: "bottom", ArrowLeft: "left", ArrowRight: "right" };
      if (map[e.key]) { e.preventDefault(); setEdge(map[e.key]); }
      else if (e.key === "Home") { e.preventDefault(); setEdge("bottom"); }
    });
  }
}

customElements.define("lrdl-dock", LrdlDock);
