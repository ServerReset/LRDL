/* LRDL v9 — Standard Navigation, Overlay & Feedback Component Wrappers.
   Thin declarative wrappers delegating behavior, focus, Escape stack,
   outside-click, resizing, and haptics to engine.js, backend.js, and scaffold.js. */

import { esc, has, list, pairs, num, uid, safeHref } from "./helpers.js";
import { DS } from "./runtime.js";

const { define } = DS.component;
const { box, btn, badge, closeBtn, arrowBtn, breadcrumb, steps, bindSteps, skeleton, spinner, bindDismiss, bindSurface, bindModal } = DS.ui;

/* 1. breadcrumb (sep: slash | chevron | dot) */
define("breadcrumb", {
  render: (o) => breadcrumb(pairs(o.items || "Home|#;Docs|#;Components|#"), o),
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
    return `<nav class="lrdl-pagination" data-pagination data-variant="${v}" data-total="${total}" data-current="${cur}" aria-label="${esc(o.label || "Pagination")}"${o.tone ? ` data-tone="${esc(o.tone)}"` : ""}>${arrowBtn("prev", { extra: "data-pg-prev", aria: "Previous page", disabled: cur <= 1 })}${mid}${arrowBtn("next", { extra: "data-pg-next", aria: "Next page", disabled: cur >= total })}</nav>`;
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
        if (active) DS.anim?.trackIndicator?.(ind, active, { instant });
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
  render: (o) => steps(list(o.items || "Draft|Review|Polish|Ship"), o.current, o),
  wire: (root) => {
    root.querySelectorAll("[data-steps]").forEach((ol) => bindSteps(ol));
  },
});

/* 4. menu / dropdown */
define("menu", {
  ownAttrs: ["tone"],
  render: (o) => {
    const id = uid("menu");
    const items = pairs(o.items || "Duplicate|copy;Rename|edit;Archive|archive;Delete|danger");
    const listHtml = items.map(([label, kind]) => `<button type="button" role="menuitem" class="menu-item${kind === "danger" ? " is-danger" : ""}" data-menu-val="${esc(label)}">${esc(label)}</button>`).join("");
    const trigger = btn(`${esc(o.label || "Actions")} <span aria-hidden="true">▾</span>`, {
      kind: o.kind || "default",
      tone: o.tone,
      raw: true,
      extra: `data-menu-btn aria-haspopup="menu" aria-expanded="false" aria-controls="${id}"`,
    });
    return `<div class="lrdl-menu" data-menu>${trigger}<div id="${id}" ${box({}, { box: "md", cls: "menu-pop" })} role="menu" hidden>${listHtml}</div></div>`;
  },
  wire: (root) => {
    root.querySelectorAll("[data-menu]").forEach((host) => {
      if (host.__mn) return; host.__mn = true;
      const trigger = host.querySelector("[data-menu-btn]");
      const pop = host.querySelector(".menu-pop");
      if (!trigger || !pop) return;
      DS.interact.roving(pop, "[role=menuitem]", { orientation: "vertical" });
      const surf = bindSurface(trigger, pop, {
        host,
        onOpen: () => pop.querySelector("[role=menuitem]")?.focus(),
      });
      pop.addEventListener("click", (e) => {
        const item = e.target.closest("[role=menuitem]");
        if (!item) return;
        DS.haptic?.("select", item);
        DS.toast?.({ text: `Selected: ${item.dataset.menuVal}`, tone: "ok", ms: 1600 });
        DS.component.dispatch(host, "select", { value: item.dataset.menuVal });
        surf?.close(true);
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
    const trigger = btn(triggerLabel, { kind: o.kind || "primary", tone: o.tone, extra: `data-modal-open="${id}"` });
    return `<div class="lrdl-modal-wrap" data-modal-wrap>${trigger}<div id="${id}" class="lrdl-modal-backdrop" role="dialog" aria-modal="true" aria-labelledby="${id}-title" hidden><div ${box(o, { box: "lg", cls: "lrdl-modal-card" })}><div class="modal-head"><h3 class="h3" id="${id}-title">${esc(title)}</h3>${closeBtn("Close dialog", { cls: "modal-x", extra: "data-modal-close" })}</div><div class="modal-body">${content}</div><div class="modal-foot">${btn("Cancel", { kind: "ghost", extra: `data-modal-close` })}${btn("Confirm", { kind: "primary", extra: `data-modal-close` })}</div></div></div></div>`;
  },
  wire: (root) => {
    root.querySelectorAll("[data-modal-open]").forEach((btn) => {
      const target = document.getElementById(btn.dataset.modalOpen);
      if (target) bindModal(btn, target, { panelSel: ".lrdl-modal-card", closeSel: "[data-modal-close]" });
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
    const trigger = btn(o.trigger || o.label || "Open Drawer", { kind: o.kind || "default", tone: o.tone, extra: `data-drawer-open="${id}"` });
    return `<div class="lrdl-drawer-wrap">${trigger}<div id="${id}" class="lrdl-drawer-backdrop" data-side="${esc(side)}" role="dialog" aria-modal="true" aria-labelledby="${id}-title" hidden><aside ${box(o, { box: "xl", cls: "lrdl-drawer-panel" })}><div class="modal-head"><h3 class="h3" id="${id}-title">${esc(o.title || "Details")}</h3>${closeBtn("Close drawer", { cls: "modal-x", extra: "data-drawer-close" })}</div><div class="modal-body">${content}</div></aside></div></div>`;
  },
  wire: (root) => {
    root.querySelectorAll("[data-drawer-open]").forEach((btn) => {
      const target = document.getElementById(btn.dataset.drawerOpen);
      if (target) bindModal(btn, target, { panelSel: ".lrdl-drawer-panel", closeSel: "[data-drawer-close]", hasActions: false });
    });
  },
});

/* 7. popover */
define("popover", {
  ownAttrs: ["tone"],
  render: (o, body) => {
    const id = uid("pop");
    const trigger = btn(o.label || "Info", { size: "sm", kind: o.kind || "ghost", extra: `data-pop-btn aria-expanded="false" aria-controls="${id}"` });
    return `<span class="lrdl-popover" data-popover>${trigger}<div id="${id}" ${box(o, { box: "md", cls: "pop-card" })} role="dialog" hidden>${o.title ? `<b>${esc(o.title)}</b>` : ""}<p>${body || esc(o.text || "Lightweight contextual card.")}</p></div></span>`;
  },
  wire: (root) => {
    root.querySelectorAll("[data-popover]").forEach((host) => {
      if (host.__pv) return; host.__pv = true;
      const btn = host.querySelector("[data-pop-btn]");
      const card = host.querySelector(".pop-card");
      DS.ui.bindSurface(btn, card, { host, scale: 0.94 });
    });
  },
});

/* 8. tooltip */
define("tooltip", {
  render: (o) => {
    const id = DS.a11y.id("tip");
    const trigger = badge(o.label || "Hover me", { tag: "button", cls: "badge-link", extra: `data-version="chip" aria-describedby="${id}"` });
    return `<span class="lrdl-tooltip">${trigger}<span id="${id}" class="tip-bubble" role="tooltip">${esc(o.text || "Helpful hint")}</span></span>`;
  },
});

/* 9. alert / banner (variant: card | bleed | inline; dismissible with smooth DS.resize.expand collapse) */
define("alert", {
  ownAttrs: ["tone"],
  render: (o) => {
    const v = has(o, "bleed") ? "bleed" : (["card", "bleed", "inline"].includes(o.variant) ? o.variant : "card");
    const dismissible = has(o, "dismissible") || has(o, "closable");
    const ico = DS.res.toneGlyph(o.tone);
    return `<div ${box(o, { box: v === "inline" ? "flat" : "sm", cls: "lrdl-alert" })} data-variant="${v}" role="${o.tone === "rust" ? "alert" : "status"}" data-alert><span class="box-ico" aria-hidden="true">${ico}</span><div class="alert-copy">${o.title ? `<b>${esc(o.title)}</b>` : ""}<p>${esc(o.text || "Heads up — important update.")}</p></div>${dismissible ? closeBtn("Dismiss alert", { cls: "alert-x", extra: "data-alert-x" }) : ""}</div>`;
  },
  wire: (root) => {
    root.querySelectorAll("[data-alert-x]").forEach((b) => {
      bindDismiss(b, (el) => el.closest("[data-alert]"));
    });
  },
  aliases: { banner: { variant: "bleed" } },
});

/* 10. toast-trigger */
define("toast-btn", {
  ownAttrs: ["tone", "size"],
  render: (o) =>
    btn(o.label || "Show Toast", {
      kind: o.kind || "default",
      tone: o.tone,
      size: o.size,
      extra: `data-toast-msg="${esc(o.text || "Saved changes!")}" data-toast-tone="${esc(o.toastTone || o.tone || "ok")}"`,
    }),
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
  render: (o) => skeleton(o),
});

/* 12. spinner (variant: ring | dots | bars; size: sm | md | lg) */
define("spinner", {
  ownAttrs: ["tone"],
  render: (o) => spinner(o),
});
