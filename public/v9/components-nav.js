/* LRDL v9 — Standard Navigation, Overlay & Feedback Component Wrappers.
   Thin declarative wrappers delegating behavior, focus, Escape stack,
   outside-click, resizing, and haptics to engine.js, backend.js, and scaffold.js. */

import { esc, has, list, pairs, num, uid, safeHref } from "./helpers.js";
import { DS } from "./runtime.js";

const { define, surfaceAttrs } = DS.component;
const box = (o, def = {}) => `class="lrdl-box${def.cls ? " " + def.cls : ""}" ${surfaceAttrs(o, def)}`;

/* 1. breadcrumb */
define("breadcrumb", {
  render: (o) => {
    const items = pairs(o.items || "Home|#;Docs|#;Components|#");
    const last = items.length - 1;
    const html = items.map(([label, href], i) => {
      if (i === last) return `<li><span aria-current="page">${esc(label)}</span></li>`;
      return `<li><a href="${esc(safeHref(href))}">${esc(label)}</a></li>`;
    }).join("");
    return `<nav class="lrdl-bc" aria-label="${esc(o.label || "Breadcrumb")}"><ol>${html}</ol></nav>`;
  },
});

/* 2. pagination */
define("pagination", {
  ownAttrs: ["tone"],
  render: (o) => {
    const total = num(o.total, 5, 1, 50);
    const cur = num(o.current, 1, 1, total);
    const pages = Array.from({ length: total }, (_, i) => {
      const n = i + 1;
      return `<button type="button" class="pg-btn" data-pg="${n}" aria-current="${n === cur ? "page" : "false"}" aria-label="Page ${n}">${n}</button>`;
    }).join("");
    return `<nav class="lrdl-pagination" data-pagination data-total="${total}" data-current="${cur}" aria-label="${esc(o.label || "Pagination")}"${o.tone ? ` data-tone="${esc(o.tone)}"` : ""}><button type="button" class="pg-btn" data-pg-prev aria-label="Previous page"${cur <= 1 ? " disabled" : ""}>‹</button><div class="pg-pages">${pages}</div><button type="button" class="pg-btn" data-pg-next aria-label="Next page"${cur >= total ? " disabled" : ""}>›</button></nav>`;
  },
  wire: (root) => {
    root.querySelectorAll("[data-pagination]").forEach((nav) => {
      if (nav.__pg) return; nav.__pg = true;
      const total = Number(nav.dataset.total || 1);
      const prev = nav.querySelector("[data-pg-prev]");
      const next = nav.querySelector("[data-pg-next]");
      const btns = [...nav.querySelectorAll("[data-pg]")];
      const setPage = (p) => {
        const cur = DS.control.quantize(p, { min: 1, max: total, step: 1 });
        nav.dataset.current = String(cur);
        btns.forEach((b) => {
          const on = Number(b.dataset.pg) === cur;
          b.setAttribute("aria-current", on ? "page" : "false");
        });
        if (prev) prev.disabled = cur <= 1;
        if (next) next.disabled = cur >= total;
        DS.haptic?.("select", nav);
        DS.bus?.emit("pagination:change", { page: cur, total, el: nav });
        DS.component.dispatch(nav, "page", { page: cur, total });
      };
      nav.addEventListener("click", (e) => {
        const b = e.target.closest("[data-pg]");
        if (b) { setPage(Number(b.dataset.pg)); return; }
        if (e.target.closest("[data-pg-prev]")) setPage(Number(nav.dataset.current) - 1);
        else if (e.target.closest("[data-pg-next]")) setPage(Number(nav.dataset.current) + 1);
      });
    });
  },
});

/* 3. steps (workflow progress stepper) */
define("steps", {
  ownAttrs: ["tone"],
  render: (o) => {
    const items = list(o.items || "Draft|Review|Polish|Ship");
    const cur = num(o.current, 2, 1, items.length);
    const interactive = has(o, "interactive");
    const lis = items.map((label, i) => {
      const n = i + 1;
      const state = n < cur ? "done" : n === cur ? "active" : "pending";
      const content = `<span class="step-dot" aria-hidden="true">${state === "done" ? "✓" : n}</span><span class="step-label">${esc(label)}</span>`;
      return `<li class="step-item is-${state}" data-step-i="${n}">${interactive ? `<button type="button" class="step-btn" data-step-go="${n}" aria-current="${state === "active" ? "step" : "false"}">${content}</button>` : content}</li>`;
    }).join("");
    return `<ol class="lrdl-steps${has(o, "vertical") ? " is-vertical" : ""}" data-steps data-current="${cur}" aria-label="${esc(o.label || "Progress steps")}"${o.tone ? ` data-tone="${esc(o.tone)}"` : ""}>${lis}</ol>`;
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
      let offEsc = null, restore = null, releaseTrap = null;
      const close = () => {
        if (target.hidden) return;
        target.hidden = true;
        offEsc?.(); offEsc = null;
        releaseTrap?.(); releaseTrap = null;
        restore?.(); restore = null;
        DS.haptic?.("close", btn);
      };
      const open = () => {
        restore = DS.guard.focusRestore(btn);
        target.hidden = false;
        DS.motion?.pop?.(card);
        DS.haptic?.("open", card);
        releaseTrap = DS.trapFocus?.(card);
        offEsc = DS.guard.escape(() => { close(); return true; });
        target.querySelector("[data-modal-close]")?.focus();
      };
      btn.addEventListener("click", open);
      target.addEventListener("click", (e) => {
        if (e.target === target || e.target.closest("[data-modal-close]")) close();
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
      let offEsc = null, restore = null, releaseTrap = null;
      const close = () => {
        if (target.hidden) return;
        target.hidden = true;
        offEsc?.(); offEsc = null;
        releaseTrap?.(); releaseTrap = null;
        restore?.(); restore = null;
        DS.haptic?.("close", btn);
      };
      const open = () => {
        restore = DS.guard.focusRestore(btn);
        target.hidden = false;
        DS.haptic?.("open", panel);
        releaseTrap = DS.trapFocus?.(panel);
        offEsc = DS.guard.escape(() => { close(); return true; });
        target.querySelector("[data-drawer-close]")?.focus();
      };
      btn.addEventListener("click", open);
      target.addEventListener("click", (e) => {
        if (e.target === target || e.target.closest("[data-drawer-close]")) close();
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
      let offEsc = null, offOut = null;
      const close = (ret = false) => {
        if (card.hidden) return;
        card.hidden = true;
        btn.setAttribute("aria-expanded", "false");
        offEsc?.(); offEsc = null; offOut?.(); offOut = null;
        if (ret) btn.focus();
      };
      btn.addEventListener("click", () => {
        if (!card.hidden) { close(false); return; }
        card.hidden = false;
        btn.setAttribute("aria-expanded", "true");
        DS.motion?.pop?.(card);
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

/* 9. alert / banner (dismissible with smooth DS.resize.expand collapse) */
define("alert", {
  ownAttrs: ["tone"],
  render: (o) => {
    const dismissible = has(o, "dismissible") || has(o, "closable");
    const ico = o.tone === "rust" ? "!" : o.tone === "mint" ? "✓" : o.tone === "sun" ? "★" : "i";
    return `<div ${box(o, { box: "sm", cls: "lrdl-alert" })} role="${o.tone === "rust" ? "alert" : "status"}" data-alert><span class="box-ico" aria-hidden="true">${ico}</span><div class="alert-copy">${o.title ? `<b>${esc(o.title)}</b>` : ""}<p>${esc(o.text || "Heads up — important update.")}</p></div>${dismissible ? `<button type="button" class="alert-x" data-alert-x aria-label="Dismiss alert">×</button>` : ""}</div>`;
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
  aliases: { banner: {} },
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
        DS.toast?.({ text: btn.dataset.toastMsg, tone: btn.dataset.toastTone || "ok", ms: 2000 });
      });
    });
  },
});

/* 11. skeleton */
define("skeleton", {
  render: (o) => {
    const kind = String(o.kind || "card").toLowerCase();
    if (kind === "text") return `<div class="lrdl-skel-group" aria-busy="true" aria-label="Loading"><span class="lrdl-skel is-line"></span><span class="lrdl-skel is-line is-short"></span><span class="lrdl-skel is-line is-med"></span></div>`;
    if (kind === "avatar") return `<div class="lrdl-skel-row" aria-busy="true" aria-label="Loading"><span class="lrdl-skel is-circle"></span><div class="lrdl-skel-group"><span class="lrdl-skel is-line is-med"></span><span class="lrdl-skel is-line is-short"></span></div></div>`;
    return `<div ${box(o, { box: "sm", cls: "lrdl-skel-card" })} aria-busy="true" aria-label="Loading"><span class="lrdl-skel is-block"></span><span class="lrdl-skel is-line is-med"></span><span class="lrdl-skel is-line is-short"></span></div>`;
  },
});

/* 12. spinner */
define("spinner", {
  ownAttrs: ["tone"],
  render: (o) => `<span class="lrdl-spinner-wrap" role="status" aria-live="polite"><span class="lrdl-spinner"${o.tone ? ` data-tone="${esc(o.tone)}"` : ""} aria-hidden="true"></span>${o.label ? `<span>${esc(o.label)}</span>` : `<span class="sr-only">Loading…</span>`}</span>`,
});
