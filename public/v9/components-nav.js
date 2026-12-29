/* LRDL v9 — Standard Navigation, Overlay & Feedback Component Wrappers.
   Thin declarative wrappers delegating behavior, focus, Escape stack,
   outside-click, resizing, and haptics to engine.js, backend.js, and scaffold.js. */

import { esc, has, list, pairs, num, uid, safeHref } from "./helpers.js";
import { DS } from "./runtime.js";

const { define } = DS.component;
const { box } = DS.ui;

/* 1. breadcrumb (sep: slash | chevron | dot) */
define("breadcrumb", {
  render: (o) => {
    const sep = ["slash", "chevron", "dot"].includes(o.sep) ? o.sep : "slash";
    const items = pairs(o.items || "Home|#;Docs|#;Components|#");
    const last = items.length - 1;
    const html = items.map(([label, href], i) => {
      if (i === last) return `<li><span aria-current="page">${esc(label)}</span></li>`;
      return `<li><a href="${esc(safeHref(href))}">${esc(label)}</a></li>`;
    }).join("");
    return `<nav class="lrdl-bc" data-sep="${sep}" aria-label="${esc(o.label || "Breadcrumb")}"><ol>${html}</ol></nav>`;
  },
});

/* 2. pagination (variant: boxed | pills | compact) */
define("pagination", {
  ownAttrs: ["tone"],
  render: (o) => {
    const v = ["boxed", "pills", "compact"].includes(o.variant) ? o.variant : "boxed";
    const total = num(o.total, 5, 1, 50);
    const cur = num(o.current, 1, 1, total);
    const pages = Array.from({ length: total }, (_, i) => {
      const n = i + 1;
      return `<button type="button" class="pg-btn" data-pg="${n}" aria-current="${n === cur ? "page" : "false"}" aria-label="Page ${n}">${n}</button>`;
    }).join("");
    const mid = v === "compact"
      ? `<span class="pg-compact" data-pg-compact aria-live="polite">${cur} / ${total}</span>`
      : `<div class="pg-pages" data-pg-pages><i class="pg-ind" data-pg-ind aria-hidden="true"></i>${pages}</div>`;
    return `<nav class="lrdl-pagination" data-pagination data-variant="${v}" data-total="${total}" data-current="${cur}" aria-label="${esc(o.label || "Pagination")}"${o.tone ? ` data-tone="${esc(o.tone)}"` : ""}><button type="button" class="pg-btn" data-pg-prev aria-label="Previous page"${cur <= 1 ? " disabled" : ""}>‹</button>${mid}<button type="button" class="pg-btn" data-pg-next aria-label="Next page"${cur >= total ? " disabled" : ""}>›</button></nav>`;
  },
  wire: (root) => {
    root.querySelectorAll("[data-pagination]").forEach((nav) => {
      if (nav.__pg) return; nav.__pg = true;
      const total = Number(nav.dataset.total || 1);
      const prev = nav.querySelector("[data-pg-prev]");
      const next = nav.querySelector("[data-pg-next]");
      const compact = nav.querySelector("[data-pg-compact]");
      const ind = nav.querySelector("[data-pg-ind]");
      const pagesWrap = nav.querySelector("[data-pg-pages]");
      const btns = [...nav.querySelectorAll("[data-pg]")];
      const placeInd = (instant = false) => {
        if (!ind || !pagesWrap) return;
        const active = btns.find((b) => b.getAttribute("aria-current") === "page");
        if (!active) return;
        if (instant) ind.style.transition = "none";
        ind.style.width = `${active.offsetWidth}px`;
        ind.style.height = `${active.offsetHeight}px`;
        ind.style.transform = `translate3d(${active.offsetLeft}px, ${active.offsetTop}px, 0)`;
        if (instant) { void ind.offsetWidth; ind.style.transition = ""; }
      };
      const setPage = (p) => {
        const cur = DS.control.quantize(p, { min: 1, max: total, step: 1 });
        nav.dataset.current = String(cur);
        if (compact) {
          DS.text?.swap?.(compact, `${cur} / ${total}`, { effect: "slide", resize: false });
        }
        btns.forEach((b) => {
          const on = Number(b.dataset.pg) === cur;
          b.setAttribute("aria-current", on ? "page" : "false");
          if (on) DS.anim?.play(b, "pop", { duration: 220 });
        });
        placeInd(false);
        if (prev) prev.disabled = cur <= 1;
        if (next) next.disabled = cur >= total;
        DS.haptic?.("select", nav);
        DS.bus?.emit("pagination:change", { page: cur, total, el: nav });
        DS.component.dispatch(nav, "page", { page: cur, total });
      };
      requestAnimationFrame(() => placeInd(true));
      nav.addEventListener("click", (e) => {
        const b = e.target.closest("[data-pg]");
        if (b) { setPage(Number(b.dataset.pg)); return; }
        if (e.target.closest("[data-pg-prev]")) setPage(Number(nav.dataset.current) - 1);
        else if (e.target.closest("[data-pg-next]")) setPage(Number(nav.dataset.current) + 1);
      });
    });
  },
});

/* 3. steps (workflow progress stepper; variant: line | pills | minimal) */
define("steps", {
  ownAttrs: ["tone"],
  render: (o) => {
    const v = ["line", "pills", "minimal"].includes(o.variant) ? o.variant : "line";
    const items = list(o.items || "Draft|Review|Polish|Ship");
    const cur = num(o.current, 2, 1, items.length);
    const interactive = has(o, "interactive");
    const lis = items.map((label, i) => {
      const n = i + 1;
      const state = n < cur ? "done" : n === cur ? "active" : "pending";
      const content = `<span class="step-dot" aria-hidden="true">${state === "done" ? "✓" : n}</span><span class="step-label">${esc(label)}</span>`;
      return `<li class="step-item is-${state}" data-step-i="${n}">${interactive ? `<button type="button" class="step-btn" data-step-go="${n}" aria-current="${state === "active" ? "step" : "false"}">${content}</button>` : content}</li>`;
    }).join("");
    return `<ol class="lrdl-steps${has(o, "vertical") ? " is-vertical" : ""}" data-steps data-variant="${v}" data-current="${cur}" aria-label="${esc(o.label || "Progress steps")}"${o.tone ? ` data-tone="${esc(o.tone)}"` : ""}>${lis}</ol>`;
  },
  wire: (root) => {
    root.querySelectorAll("[data-steps]").forEach((ol) => {
      if (ol.__st) return; ol.__st = true;
      ol.addEventListener("click", (e) => {
        const btn = e.target.closest("[data-step-go]");
        if (!btn) return;
        const cur = Number(btn.dataset.stepGo);
        ol.dataset.current = String(cur);
        ol.querySelectorAll(".step-item").forEach((li) => {
          const n = Number(li.dataset.stepI);
          const state = n < cur ? "done" : n === cur ? "active" : "pending";
          li.className = `step-item is-${state}`;
          const dot = li.querySelector(".step-dot");
          if (dot) dot.textContent = state === "done" ? "✓" : String(n);
          const b = li.querySelector(".step-btn");
          if (b) b.setAttribute("aria-current", state === "active" ? "step" : "false");
        });
        DS.haptic?.("select", btn);
        DS.bus?.emit("steps:change", { step: cur, el: ol });
      });
    });
  },
});

/* 4. menu / dropdown */
define("menu", {
  ownAttrs: ["tone"],
  render: (o) => {
    const id = uid("menu");
    const items = pairs(o.items || "Duplicate|copy;Rename|edit;Archive|archive;Delete|danger");
    const listHtml = items.map(([label, kind]) => `<button type="button" role="menuitem" class="menu-item${kind === "danger" ? " is-danger" : ""}" data-menu-val="${esc(label)}">${esc(label)}</button>`).join("");
    return `<div class="lrdl-menu" data-menu><button type="button" class="btn" data-kind="${esc(o.kind || "default")}"${o.tone ? ` data-tone="${esc(o.tone)}"` : ""} data-menu-btn aria-haspopup="menu" aria-expanded="false" aria-controls="${id}">${esc(o.label || "Actions")} <span aria-hidden="true">▾</span></button><div id="${id}" class="lrdl-box menu-pop" data-box="md" role="menu" hidden>${listHtml}</div></div>`;
  },
  wire: (root) => {
    root.querySelectorAll("[data-menu]").forEach((host) => {
      if (host.__mn) return; host.__mn = true;
      const btn = host.querySelector("[data-menu-btn]");
      const pop = host.querySelector(".menu-pop");
      if (!btn || !pop) return;
      let offEsc = null, offOut = null;
      const close = (restore = false) => {
        if (pop.hidden) return;
        pop.hidden = true;
        btn.setAttribute("aria-expanded", "false");
        offEsc?.(); offEsc = null;
        offOut?.(); offOut = null;
        if (restore) btn.focus();
      };
      const open = () => {
        pop.hidden = false;
        btn.setAttribute("aria-expanded", "true");
        DS.motion?.pop?.(pop);
        DS.haptic?.("open", btn);
        offEsc = DS.guard.escape(() => { close(true); return true; });
        offOut = DS.guard.outsideClick(pop, () => close(false), { ignore: btn });
        pop.querySelector("[role=menuitem]")?.focus();
      };
      DS.interact.roving(pop, "[role=menuitem]", { orientation: "vertical" });
      btn.addEventListener("click", () => (pop.hidden ? open() : close(false)));
      pop.addEventListener("click", (e) => {
        const item = e.target.closest("[role=menuitem]");
        if (!item) return;
        DS.haptic?.("select", item);
        DS.toast?.({ text: `Selected: ${item.dataset.menuVal}`, tone: "ok", ms: 1600 });
        DS.component.dispatch(host, "select", { value: item.dataset.menuVal });
        close(true);
      });
    });
  },
  aliases: { dropdown: {} },
});

/* 5. modal / dialog */
define("modal", {
  ownAttrs: ["tone"],
  render: (o, body) => {
    const id = uid("modal");
    const triggerLabel = o.trigger || o.label || "Open Modal";
    const title = o.title || "Dialog Title";
    const content = body || `<p>${esc(o.text || "This accessible modal uses DS.guard.escape, DS.guard.focusRestore, and DS.trapFocus.")}</p>`;
    return `<div class="lrdl-modal-wrap" data-modal-wrap><button type="button" class="btn" data-kind="${esc(o.kind || "primary")}"${o.tone ? ` data-tone="${esc(o.tone)}"` : ""} data-modal-open="${id}">${esc(triggerLabel)}</button><div id="${id}" class="lrdl-modal-backdrop" role="dialog" aria-modal="true" aria-labelledby="${id}-title" hidden><div ${box(o, { box: "lg", cls: "lrdl-modal-card" })}><div class="modal-head"><h3 class="h3" id="${id}-title">${esc(title)}</h3><button type="button" class="modal-x" data-modal-close aria-label="Close dialog">×</button></div><div class="modal-body">${content}</div><div class="modal-foot"><button type="button" class="btn" data-kind="ghost" data-modal-close>Cancel</button><button type="button" class="btn" data-kind="primary" data-modal-close>Confirm</button></div></div></div></div>`;
  },
  wire: (root) => {
    root.querySelectorAll("[data-modal-open]").forEach((btn) => {
      if (btn.__md) return; btn.__md = true;
      const target = document.getElementById(btn.dataset.modalOpen);
      if (!target) return;
      const card = target.querySelector(".lrdl-modal-card");
      const titleEl = target.querySelector(".h3");
      const bodyEl = target.querySelector(".modal-body");
      let offEsc = null, restore = null, releaseTrap = null;
      const closeStandalone = () => {
        if (target.hidden) return;
        target.hidden = true;
        offEsc?.(); offEsc = null;
        releaseTrap?.(); releaseTrap = null;
        restore?.(); restore = null;
        DS.haptic?.("close", btn);
      };
      const open = () => {
        const bar = document.querySelector("lrdl-bar");
        if (bar && typeof bar.openCustomPanel === "function") {
          const clone = bodyEl ? bodyEl.cloneNode(true) : document.createElement("div");
          const acts = document.createElement("div");
          acts.className = "modal-foot";
          const cancel = document.createElement("button");
          cancel.type = "button"; cancel.className = "btn"; cancel.dataset.kind = "ghost"; cancel.textContent = "Cancel";
          const ok = document.createElement("button");
          ok.type = "button"; ok.className = "btn"; ok.dataset.kind = "primary"; ok.textContent = "Confirm";
          cancel.addEventListener("click", () => bar.close());
          ok.addEventListener("click", () => { bar.close(); DS.toast?.({ text: "Confirmed", tone: "ok", ms: 1600, origin: ok }); });
          acts.append(cancel, ok);
          bar.openCustomPanel({
            id: target.id,
            title: titleEl ? titleEl.textContent : "Dialog",
            content: clone,
            actions: acts,
            opener: btn,
          });
          return;
        }
        restore = DS.guard.focusRestore(btn);
        target.hidden = false;
        DS.motion?.pop?.(card);
        DS.haptic?.("open", card);
        releaseTrap = DS.trapFocus?.(card);
        offEsc = DS.guard.escape(() => { closeStandalone(); return true; });
        target.querySelector("[data-modal-close]")?.focus();
      };
      btn.addEventListener("click", open);
      target.addEventListener("click", (e) => {
        if (e.target === target || e.target.closest("[data-modal-close]")) closeStandalone();
      });
    });
  },
  aliases: { dialog: {} },
});

/* 6. drawer (slide-over sheet: right | left | bottom) */
define("drawer", {
  ownAttrs: ["tone"],
  render: (o, body) => {
    const id = uid("drawer");
    const side = ["left", "right", "bottom"].includes(o.side) ? o.side : "right";
    const content = body || `<p>${esc(o.text || "Slide-over sheet with Escape close and focus restoration.")}</p>`;
    return `<div class="lrdl-drawer-wrap"><button type="button" class="btn" data-kind="${esc(o.kind || "default")}"${o.tone ? ` data-tone="${esc(o.tone)}"` : ""} data-drawer-open="${id}">${esc(o.trigger || o.label || "Open Drawer")}</button><div id="${id}" class="lrdl-drawer-backdrop" data-side="${esc(side)}" role="dialog" aria-modal="true" aria-labelledby="${id}-title" hidden><aside ${box(o, { box: "xl", cls: "lrdl-drawer-panel" })}><div class="modal-head"><h3 class="h3" id="${id}-title">${esc(o.title || "Details")}</h3><button type="button" class="modal-x" data-drawer-close aria-label="Close drawer">×</button></div><div class="modal-body">${content}</div></aside></div></div>`;
  },
  wire: (root) => {
    root.querySelectorAll("[data-drawer-open]").forEach((btn) => {
      if (btn.__dr) return; btn.__dr = true;
      const target = document.getElementById(btn.dataset.drawerOpen);
      if (!target) return;
      const panel = target.querySelector(".lrdl-drawer-panel");
      const titleEl = target.querySelector(".h3");
      const bodyEl = target.querySelector(".modal-body");
      let offEsc = null, restore = null, releaseTrap = null;
      const closeStandalone = () => {
        if (target.hidden) return;
        target.hidden = true;
        offEsc?.(); offEsc = null;
        releaseTrap?.(); releaseTrap = null;
        restore?.(); restore = null;
        DS.haptic?.("close", btn);
      };
      const open = () => {
        const bar = document.querySelector("lrdl-bar");
        if (bar && typeof bar.openCustomPanel === "function") {
          const clone = bodyEl ? bodyEl.cloneNode(true) : document.createElement("div");
          bar.openCustomPanel({
            id: target.id,
            title: titleEl ? titleEl.textContent : "Details",
            content: clone,
            opener: btn,
          });
          return;
        }
        restore = DS.guard.focusRestore(btn);
        target.hidden = false;
        DS.haptic?.("open", panel);
        releaseTrap = DS.trapFocus?.(panel);
        offEsc = DS.guard.escape(() => { closeStandalone(); return true; });
        target.querySelector("[data-drawer-close]")?.focus();
      };
      btn.addEventListener("click", open);
      target.addEventListener("click", (e) => {
        if (e.target === target || e.target.closest("[data-drawer-close]")) closeStandalone();
      });
    });
  },
});

/* 7. popover */
define("popover", {
  ownAttrs: ["tone"],
  render: (o, body) => {
    const id = uid("pop");
    return `<span class="lrdl-popover" data-popover><button type="button" class="btn" data-size="sm" data-kind="${esc(o.kind || "ghost")}" data-pop-btn aria-expanded="false" aria-controls="${id}">${esc(o.label || "Info")}</button><div id="${id}" ${box(o, { box: "md", cls: "pop-card" })} role="dialog" hidden>${o.title ? `<b>${esc(o.title)}</b>` : ""}<p>${body || esc(o.text || "Lightweight contextual card.")}</p></div></span>`;
  },
  wire: (root) => {
    root.querySelectorAll("[data-popover]").forEach((host) => {
      if (host.__pv) return; host.__pv = true;
      const btn = host.querySelector("[data-pop-btn]");
      const card = host.querySelector(".pop-card");
      let offEsc = null, offOut = null, closing = false;
      const close = (ret = false) => {
        if (card.hidden || closing) return;
        btn.setAttribute("aria-expanded", "false");
        offEsc?.(); offEsc = null; offOut?.(); offOut = null;
        const done = () => { card.hidden = true; closing = false; if (ret) btn.focus(); };
        if (typeof card.animate === "function" && !DS.anim?.reduced?.()) {
          closing = true;
          const a = card.animate(
            [{ opacity: 1, transform: "translateY(0) scale(1)" }, { opacity: 0, transform: "translateY(-6px) scale(.96)" }],
            { duration: 140, easing: "cubic-bezier(.4,0,1,1)" }
          );
          a.onfinish = done; a.oncancel = done;
        } else done();
      };
      btn.addEventListener("click", () => {
        if (!card.hidden && !closing) { close(false); return; }
        closing = false;
        card.hidden = false;
        btn.setAttribute("aria-expanded", "true");
        if (typeof card.animate === "function" && !DS.anim?.reduced?.()) {
          card.animate(
            [{ opacity: 0, transform: "translateY(-8px) scale(.94)" }, { opacity: 1, transform: "translateY(0) scale(1)" }],
            { duration: 240, easing: "cubic-bezier(.22,1.28,.36,1)" }
          );
        } else DS.motion?.pop?.(card);
        DS.haptic?.("open", btn);
        offEsc = DS.guard.escape(() => { close(true); return true; });
        offOut = DS.guard.outsideClick(card, () => close(false), { ignore: btn });
      });
    });
  },
});

/* 8. tooltip */
define("tooltip", {
  render: (o) => {
    const id = DS.a11y.id("tip");
    return `<span class="lrdl-tooltip"><button type="button" class="badge badge-link" data-version="chip" aria-describedby="${id}">${esc(o.label || "Hover me")}</button><span id="${id}" class="tip-bubble" role="tooltip">${esc(o.text || "Helpful hint")}</span></span>`;
  },
});

/* 9. alert / banner (variant: card | bleed | inline; dismissible with smooth DS.resize.expand collapse) */
define("alert", {
  ownAttrs: ["tone"],
  render: (o) => {
    const v = has(o, "bleed") ? "bleed" : (["card", "bleed", "inline"].includes(o.variant) ? o.variant : "card");
    const dismissible = has(o, "dismissible") || has(o, "closable");
    const ico = o.tone === "rust" ? "!" : o.tone === "mint" ? "✓" : o.tone === "sun" ? "★" : "i";
    return `<div ${box(o, { box: v === "inline" ? "flat" : "sm", cls: "lrdl-alert" })} data-variant="${v}" role="${o.tone === "rust" ? "alert" : "status"}" data-alert><span class="box-ico" aria-hidden="true">${ico}</span><div class="alert-copy">${o.title ? `<b>${esc(o.title)}</b>` : ""}<p>${esc(o.text || "Heads up — important update.")}</p></div>${dismissible ? `<button type="button" class="alert-x" data-alert-x aria-label="Dismiss alert">×</button>` : ""}</div>`;
  },
  wire: (root) => {
    root.querySelectorAll("[data-alert-x]").forEach((btn) => {
      if (btn.__lrdlAx) return; btn.__lrdlAx = true;
      btn.addEventListener("click", async () => {
        const host = btn.closest("[data-alert]");
        if (!host) return;
        DS.haptic?.("close", btn);
        await DS.resize.expand(host, false, { duration: 220 });
      });
    });
  },
  aliases: { banner: { variant: "bleed" } },
});

/* 10. toast-trigger */
define("toast-btn", {
  ownAttrs: ["tone", "size"],
  render: (o) => `<button type="button" class="btn" data-kind="${esc(o.kind || "default")}"${o.tone ? ` data-tone="${esc(o.tone)}"` : ""}${o.size ? ` data-size="${esc(o.size)}"` : ""} data-toast-msg="${esc(o.text || "Saved changes!")}" data-toast-tone="${esc(o.toastTone || o.tone || "ok")}">${esc(o.label || "Show Toast")}</button>`,
  wire: (root) => {
    root.querySelectorAll("[data-toast-msg]").forEach((btn) => {
      if (btn.__tb) return; btn.__tb = true;
      btn.addEventListener("click", () => {
        DS.haptic?.("tap", btn);
        DS.toast?.({ text: btn.dataset.toastMsg, tone: btn.dataset.toastTone || "ok", ms: 2000, origin: btn });
      });
    });
  },
});

/* 11. skeleton (kind: card | text | avatar; variant: shimmer | pulse | static) */
define("skeleton", {
  render: (o) => {
    const kind = String(o.kind || "card").toLowerCase();
    const v = ["shimmer", "pulse", "static"].includes(o.variant) ? o.variant : "shimmer";
    if (kind === "text") return `<div class="lrdl-skel-group" data-variant="${v}" aria-busy="true" aria-label="Loading"><span class="lrdl-skel is-line"></span><span class="lrdl-skel is-line is-short"></span><span class="lrdl-skel is-line is-med"></span></div>`;
    if (kind === "avatar") return `<div class="lrdl-skel-row" data-variant="${v}" aria-busy="true" aria-label="Loading"><span class="lrdl-skel is-circle"></span><div class="lrdl-skel-group"><span class="lrdl-skel is-line is-med"></span><span class="lrdl-skel is-line is-short"></span></div></div>`;
    return `<div ${box(o, { box: "sm", cls: "lrdl-skel-card" })} data-variant="${v}" aria-busy="true" aria-label="Loading"><span class="lrdl-skel is-block"></span><span class="lrdl-skel is-line is-med"></span><span class="lrdl-skel is-line is-short"></span></div>`;
  },
});

/* 12. spinner (variant: ring | dots | bars; size: sm | md | lg) */
define("spinner", {
  ownAttrs: ["tone"],
  render: (o) => {
    const v = ["ring", "dots", "bars"].includes(o.variant) ? o.variant : "ring";
    const size = ["sm", "md", "lg"].includes(o.size) ? o.size : "md";
    const glyph = v === "dots"
      ? `<span class="lrdl-spin-dots" data-size="${size}"${o.tone ? ` data-tone="${esc(o.tone)}"` : ""} aria-hidden="true"><i></i><i></i><i></i></span>`
      : v === "bars"
        ? `<span class="lrdl-spin-bars" data-size="${size}"${o.tone ? ` data-tone="${esc(o.tone)}"` : ""} aria-hidden="true"><i></i><i></i><i></i><i></i></span>`
        : `<span class="lrdl-spinner" data-size="${size}"${o.tone ? ` data-tone="${esc(o.tone)}"` : ""} aria-hidden="true"></span>`;
    return `<span class="lrdl-spinner-wrap" role="status" aria-live="polite">${glyph}${o.label ? `<span>${esc(o.label)}</span>` : `<span class="sr-only">Loading…</span>`}</span>`;
  },
});
