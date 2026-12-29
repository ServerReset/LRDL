/* LRDL v9 — Standard Data Display, Media & Editorial Component Wrappers.
   Thin declarative wrappers delegating swiping, media fallbacks, FLIP motion,
   clipboard, smooth disclosures, and haptics to the backend layers. */

import { esc, has, list, pairs, num, uid, safeHref } from "./helpers.js";
import { DS } from "./runtime.js";

const { define } = DS.component;
const { box, arrowBtn, stars } = DS.ui;

/* 1. avatar & avatar-group (variant: circle | rounded | square) */
define("avatar", {
  ownAttrs: ["tone"],
  render: (o) => DS.ui.avatar(o.name || o.label, o),
});

define("avatar-group", {
  render: (o) => {
    const names = list(o.items || "Ada Lovelace|Grace Hopper|Alan Turing|Margaret Hamilton|Linus Torvalds");
    const max = num(o.max, 4, 1, 8);
    const tones = ["sun", "mint", "sky", "rust"];
    const shown = names.slice(0, max).map((n, i) => DS.ui.avatar(n, { size: "md", tone: tones[i % tones.length] })).join("");
    const extra = names.length > max ? `<span class="lrdl-avatar is-md is-more">+${names.length - max}</span>` : "";
    return `<div class="lrdl-avatar-group" role="group" aria-label="${esc(o.label || "Team members")}">${shown}${extra}</div>`;
  },
});

/* 2. media (carousel + compare slider) */
define("media", {
  render: (o) => {
    const ver = String(o.version || o.type || "").toLowerCase();
    if (ver === "compare") {
      const a = o.before || "Before";
      const b = o.after || "After";
      return `<figure class="um um-cmp" data-um-cmp style="--pos:50%"><div class="um-cmp-before">${DS.res.artWide(a, "var(--plum)", "var(--sun)", "var(--sky)")}</div><div class="um-cmp-after">${DS.res.artWide(b, "var(--rust)", "var(--mint)", "var(--paper)")}</div><div class="um-cmp-line" aria-hidden="true"></div><input class="um-cmp-range" type="range" min="0" max="100" value="50" aria-label="Compare ${esc(a)} and ${esc(b)}"></figure>`;
    }
    const items = o.items
      ? pairs(o.items).map(([label, alt]) => ({ label, alt: alt || label }))
      : [
          { label: "Paper & Ink", alt: "Vector poster using live theme tokens" },
          { label: "Crisp Curves", alt: "Layered hills colored with sun and mint" },
          { label: "Token Reactive", alt: "Switch palettes to recolor live" },
        ];
    const multi = items.length > 1;
    const slides = items.map((it, i) => `<div class="um-slide${i === 0 ? " is-active" : ""}" data-um-slide="${i}">${DS.res.artWide(it.label, i % 3 === 1 ? "var(--sky)" : i % 3 === 2 ? "var(--plum)" : "var(--rust)")}<span class="um-alt">${esc(it.alt)}</span></div>`).join("");
    const arrows = multi ? `${arrowBtn("prev", { cls: "um-arrow prev", extra: "data-um-prev", aria: "Previous slide" })}${arrowBtn("next", { cls: "um-arrow next", extra: "data-um-next", aria: "Next slide" })}` : "";
    const dots = multi ? `<div class="um-dots" role="tablist" aria-label="Slides">${items.map((_, i) => `<button type="button" class="um-dot${i === 0 ? " is-active" : ""}" data-um-dot="${i}" role="tab" aria-selected="${i === 0}" aria-label="Slide ${i + 1}"></button>`).join("")}<span class="um-count" data-um-count aria-live="polite">1 / ${items.length}</span></div>` : "";
    return `<figure class="um" data-um tabindex="0"${multi ? ' role="region" aria-roledescription="carousel" aria-label="Media gallery"' : ""}><div class="um-stage" data-um-stage>${slides}${arrows}</div>${dots}</figure>`;
  },
  wire: (root) => {
    root.querySelectorAll("[data-um]").forEach((host) => {
      if (host.__um) return; host.__um = true;
      const stage = host.querySelector("[data-um-stage]");
      const slides = [...host.querySelectorAll("[data-um-slide]")];
      const dots = [...host.querySelectorAll("[data-um-dot]")];
      const count = host.querySelector("[data-um-count]");
      let idx = 0;
      const go = (next, dir = 1) => {
        if (slides.length < 2) return;
        const target = (next + slides.length) % slides.length;
        if (target === idx) return;
        idx = target;
        stage.style.setProperty("--um-dx", `${dir > 0 ? 20 : -20}px`);
        slides.forEach((s, i) => s.classList.toggle("is-active", i === idx));
        dots.forEach((d, i) => { d.classList.toggle("is-active", i === idx); d.setAttribute("aria-selected", String(i === idx)); });
        if (count) count.textContent = `${idx + 1} / ${slides.length}`;
        DS.haptic?.("select", stage);
      };
      host.addEventListener("click", (e) => {
        if (e.target.closest("[data-um-prev]")) return go(idx - 1, -1);
        if (e.target.closest("[data-um-next]")) return go(idx + 1, 1);
        const dot = e.target.closest("[data-um-dot]");
        if (dot) { const i = Number(dot.dataset.umDot); go(i, i > idx ? 1 : -1); }
      });
      host.addEventListener("keydown", (e) => {
        if (e.key === "ArrowLeft") { e.preventDefault(); go(idx - 1, -1); }
        else if (e.key === "ArrowRight") { e.preventDefault(); go(idx + 1, 1); }
        else if (e.key === "Home") { e.preventDefault(); go(0, -1); }
        else if (e.key === "End") { e.preventDefault(); go(slides.length - 1, 1); }
      });
      DS.interact.swipe(stage, { onSwipe: (dir) => { if (dir === "left") go(idx + 1, 1); else if (dir === "right") go(idx - 1, -1); } });
    });
    root.querySelectorAll("[data-um-cmp]").forEach((cmp) => {
      if (cmp.__cmp) return; cmp.__cmp = true;
      const range = cmp.querySelector(".um-cmp-range");
      if (!range) return;
      let lastDetent = 50;
      range.addEventListener("input", () => {
        const v = Number(range.value);
        cmp.style.setProperty("--pos", `${v}%`);
        const d = v === 0 || v === 50 || v === 100 ? v : -1;
        if (d !== -1 && d !== lastDetent) { lastDetent = d; DS.haptic?.("tick", range); }
        else if (d === -1) lastDetent = -1;
      });
    });
  },
});

/* 3. accordion (smooth multi-disclosure with optional exclusive mode) */
define("accordion", {
  ownAttrs: ["tone"],
  render: (o) => {
    const items = pairs(o.items || "How does it stay fast?|All resize/scroll work uses pooled observers and rAF batching.;Does it adapt to dark mode?|Every component pulls solely from tokens.css.;What about accessibility?|ARIA, keyboard navigation, RTL, and reduced motion are handled in the backend.");
    const ex = has(o, "exclusive") ? " data-exclusive" : "";
    const rows = items.map(([q, a], i) => `<details ${box(o, { box: "sm", cls: "fold" })} data-smooth-details${i === 0 ? " open" : ""}><summary><span>${esc(q)}</span><span class="fold-plus" aria-hidden="true">+</span></summary><div class="fold-body">${esc(a)}</div></details>`).join("");
    return `<div class="stack stack-tight" data-accordion${ex}>${rows}</div>`;
  },
  wire: (root) => {
    root.querySelectorAll("[data-accordion][data-exclusive]").forEach((acc) => {
      if (acc.__ex) return; acc.__ex = true;
      acc.addEventListener("toggle", (e) => {
        const det = e.target;
        if (det.tagName !== "DETAILS" || !det.open) return;
        acc.querySelectorAll("details[open]").forEach((other) => {
          if (other === det || other.classList.contains("is-closing")) return;
          if (DS.resize?.setDetailsOpen) DS.resize.setDetailsOpen(other, false);
          else other.open = false;
        });
      }, true);
    });
  },
});

/* 4. empty-state (variant: card | dashed | plain) */
define("empty-state", {
  ownAttrs: ["tone"],
  render: (o) => {
    const v = ["card", "dashed", "plain"].includes(o.variant) ? o.variant : "dashed";
    return `<div ${box(o, { box: v === "card" ? "sm" : "flat", cls: "lrdl-empty" })} data-variant="${v}"><span class="empty-ico" aria-hidden="true">${esc(o.icon || "◎")}</span><h3 class="h3">${esc(o.title || "Nothing here yet")}</h3><p>${esc(o.text || "Add your first item to get started.")}</p>${o.action ? DS.ui.btn(o.action, { kind: "primary", size: "sm" }) : ""}</div>`;
  },
});

/* 5. pricing (variant: standard | featured | minimal) */
define("pricing", {
  ownAttrs: ["tone", "fill"],
  render: (o) => {
    const feats = list(o.features || "All thin wrappers|Shared backend engine|Dark & 10 palettes|Zero horizontal scroll");
    const popular = has(o, "popular") || o.variant === "featured";
    const v = ["standard", "featured", "minimal"].includes(o.variant) ? o.variant : (popular ? "featured" : "standard");
    return `<div ${box(o, { box: v === "featured" ? "lg" : v === "minimal" ? "flat" : "sm", lift: v !== "minimal", cls: `lrdl-pricing${popular ? " is-popular" : ""}` })} data-variant="${v}">${popular ? DS.ui.badge("Popular", { version: "pill", tone: "rust", fill: "solid", cls: "pr-badge" }) : ""}<span class="stat-l">${esc(o.plan || "Standard")}</span><div class="pr-price"><b>${esc(o.price || "$0")}</b><span>${esc(o.period || "/mo")}</span></div><p class="pr-desc">${esc(o.text || "Everything needed to ship cleanly.")}</p><ul class="pr-list">${feats.map((f) => `<li>${esc(f)}</li>`).join("")}</ul>${DS.ui.btn(o.cta || "Get started", { kind: popular ? "primary" : "default" })}</div>`;
  },
});

/* 6. testimonial (variant: card | quote | compact) */
define("testimonial", {
  ownAttrs: ["tone"],
  render: (o) => {
    const v = ["card", "quote", "compact"].includes(o.variant) ? o.variant : "card";
    const name = o.name || "Maya Chen";
    return `<figure ${box(o, { box: v === "card" ? "sm" : "flat", lift: v === "card", cls: "lrdl-testimonial" })} data-variant="${v}">${stars(num(o.stars, 5, 1, 5))}<blockquote>“${esc(o.text || "Moving every edge case into the backend made every new component take five minutes.")}”</blockquote><figcaption>${DS.ui.avatar(name, { size: "sm", tone: "mint" })}<div><b>${esc(name)}</b><small>${esc(o.role || "Design Engineer")}</small></div></figcaption></figure>`;
  },
});

/* 7. feature (variant: card | horizontal | minimal) */
define("feature", {
  ownAttrs: ["tone"],
  render: (o) => {
    const v = ["card", "horizontal", "minimal"].includes(o.variant) ? o.variant : "card";
    return `<div ${box(o, { box: v === "minimal" ? "flat" : "sm", lift: v !== "minimal", cls: "lrdl-feature" })} data-variant="${v}"><span class="feat-ico" aria-hidden="true">${esc(o.icon || "✦")}</span><div class="feat-copy"><h3 class="h3">${esc(o.title || "Feature")}</h3><p>${esc(o.text || "Reusable token-driven capability.")}</p></div></div>`;
  },
});

/* 8. progress-group (stacked bar chart + legend) */
define("progress-group", {
  render: (o) => {
    const items = pairs(o.items || "Design:42|sun;Motion:26|mint;A11y:20|sky;Tests:12|rust").map(([left, tone]) => {
      const [label, valRaw] = left.split(":");
      return { label: label.trim(), val: num(valRaw, 25, 0), tone: (tone || "sun").trim() };
    });
    const total = Math.max(1, items.reduce((a, b) => a + b.val, 0));
    const segs = items.map((it) => `<i class="pg-seg" data-tone="${esc(it.tone)}" style="flex:${it.val}" title="${esc(it.label)}: ${Math.round((it.val / total) * 100)}%"></i>`).join("");
    const legend = items.map((it) => `<span><i class="pg-dot" data-tone="${esc(it.tone)}"></i>${esc(it.label)} <b>${Math.round((it.val / total) * 100)}%</b></span>`).join("");
    return `<div ${box(o, { box: "sm", cls: "lrdl-pgroup" })}>${o.title ? `<h3 class="h3">${esc(o.title)}</h3>` : ""}<div class="pg-bar" role="img" aria-label="${esc(o.title || "Breakdown chart")}">${segs}</div><div class="pg-legend">${legend}</div></div>`;
  },
});

/* 9. calendar (interactive month grid) */
define("calendar", {
  render: (o) => `<div ${box(o, { box: "sm", cls: "lrdl-cal" })} data-calendar><div class="cal-head">${arrowBtn("prev", { extra: "data-cal-prev", aria: "Previous month" })}<b data-cal-title>Month</b>${arrowBtn("next", { extra: "data-cal-next", aria: "Next month" })}</div><div class="cal-dow" aria-hidden="true"><span>S</span><span>M</span><span>T</span><span>W</span><span>T</span><span>F</span><span>S</span></div><div class="cal-grid" data-cal-grid role="grid"></div></div>`,
  wire: (root) => {
    const MONTHS = ["January","February","March","April","May","June","July","August","September","October","November","December"];
    root.querySelectorAll("[data-calendar]").forEach((host) => {
      if (host.__cal) return; host.__cal = true;
      const now = new Date();
      let y = now.getFullYear(), m = now.getMonth(), selected = now.getDate();
      const title = host.querySelector("[data-cal-title]");
      const grid = host.querySelector("[data-cal-grid]");
      const draw = (dir = 0) => {
        const update = () => {
          const nextTitle = `${MONTHS[m]} ${y}`;
          if (dir && DS.anim?.reel) DS.anim.reel(title, nextTitle, { dir: dir > 0 ? 1 : -1, duration: 240 });
          else title.textContent = nextTitle;
          const first = new Date(y, m, 1).getDay();
          const days = new Date(y, m + 1, 0).getDate();
          let html = Array.from({ length: first }, () => `<span class="cal-pad"></span>`).join("");
          for (let d = 1; d <= days; d++) {
            const isToday = y === now.getFullYear() && m === now.getMonth() && d === now.getDate();
            const isSel = d === selected;
            html += `<button type="button" class="cal-day${isToday ? " is-today" : ""}${isSel ? " is-sel" : ""}" data-cal-day="${d}" aria-pressed="${isSel}">${d}</button>`;
          }
          grid.innerHTML = html;
        };
        if (dir && DS.anim?.morphHeight) DS.anim.morphHeight(host, update, { duration: 260 });
        else update();
        if (dir && !document.documentElement.matches("[data-motion='off']")) {
          grid.classList.remove("cal-turn-next", "cal-turn-prev");
          void grid.offsetWidth;
          grid.classList.add(dir > 0 ? "cal-turn-next" : "cal-turn-prev");
        }
      };
      host.addEventListener("click", (e) => {
        if (e.target.closest("[data-cal-prev]")) { m--; if (m < 0) { m = 11; y--; } draw(-1); DS.haptic?.("tick", host); }
        else if (e.target.closest("[data-cal-next]")) { m++; if (m > 11) { m = 0; y++; } draw(1); DS.haptic?.("tick", host); }
        else {
          const day = e.target.closest("[data-cal-day]");
          if (day) {
            selected = Number(day.dataset.calDay);
            draw(0);
            const active = grid.querySelector(`[data-cal-day="${selected}"]`);
            active?.animate?.([{ transform: "scale(0.86)" }, { transform: "scale(1.06)" }, { transform: "scale(1)" }], { duration: 220, easing: "cubic-bezier(0.34, 1.56, 0.64, 1)" });
            DS.haptic?.("select", host);
          }
        }
      });
      draw(0);
    });
  },
});

/* 10. kanban (responsive 3-col board, click arrow to advance cards with FLIP) */
define("kanban", {
  render: () => `<div class="lrdl-kanban" data-kanban>
    <div ${box({}, { box: "flat", cls: "kb-col" })} data-kb-col="todo"><div class="kb-head"><b>To Do</b>${DS.ui.badge(2, { extra: "data-kb-count" })}</div><div class="kb-items"><button type="button" ${box({}, { box: "xs", cls: "kb-card" })} data-kb-move>Audit tokens →</button><button type="button" ${box({}, { box: "xs", cls: "kb-card" })} data-kb-move>Add unit checks →</button></div></div>
    <div ${box({}, { box: "flat", tone: "sun", cls: "kb-col" })} data-kb-col="doing"><div class="kb-head"><b>Doing</b>${DS.ui.badge(1, { extra: "data-kb-count" })}</div><div class="kb-items"><button type="button" ${box({}, { box: "xs", cls: "kb-card" })} data-kb-move>Polish sliders →</button></div></div>
    <div ${box({}, { box: "flat", tone: "mint", cls: "kb-col" })} data-kb-col="done"><div class="kb-head"><b>Done</b>${DS.ui.badge(1, { extra: "data-kb-count" })}</div><div class="kb-items"><button type="button" ${box({}, { box: "xs", cls: "kb-card" })} data-kb-move>Backend engine ✓</button></div></div>
  </div>`,
  wire: (root) => {
    root.querySelectorAll("[data-kanban]").forEach((board) => {
      if (board.__kb) return; board.__kb = true;
      const cols = [...board.querySelectorAll("[data-kb-col]")];
      const syncCounts = () => cols.forEach((c) => {
        const n = String(c.querySelectorAll(".kb-card").length);
        const b = c.querySelector("[data-kb-count]");
        if (!b || b.textContent === n) return;
        if (DS.anim?.reel) DS.anim.reel(b, n, { duration: 220 });
        else b.textContent = n;
      });
      board.addEventListener("click", (e) => {
        const card = e.target.closest("[data-kb-move]");
        if (!card) return;
        const curCol = card.closest("[data-kb-col]");
        const nextCol = cols[(cols.indexOf(curCol) + 1) % cols.length];
        const colHeights = cols.map((c) => c.getBoundingClientRect().height);
        DS.resize.flipGroup(board, () => {
          nextCol.querySelector(".kb-items").appendChild(card);
          syncCounts();
        }, { selector: ".kb-card", duration: 280 });
        if (!DS.reduced?.() && !DS.anim?.isReduced?.()) {
          cols.forEach((c, i) => {
            const h0 = colHeights[i];
            const h1 = c.getBoundingClientRect().height;
            if (Math.abs(h1 - h0) < 1 || typeof c.animate !== "function") return;
            try { c.__kbHAnim?.cancel(); } catch {}
            const prevOv = c.style.overflow;
            c.style.overflow = "hidden";
            const anim = c.animate(
              [{ height: `${h0.toFixed(1)}px` }, { height: `${h1.toFixed(1)}px` }],
              { duration: 280, easing: "cubic-bezier(0.22, 1, 0.36, 1)" }
            );
            c.__kbHAnim = anim;
            const done = () => { if (c.__kbHAnim === anim) { c.__kbHAnim = null; c.style.overflow = prevOv; } };
            anim.onfinish = done;
            anim.oncancel = done;
          });
        }
        DS.haptic?.("snap", card);
      });
    });
  },
});

/* 11. copy-field (variant: box | pill | inline) */
define("copy-field", {
  render: (o) => {
    const v = ["box", "pill", "inline"].includes(o.variant) ? o.variant : "box";
    const val = o.value || "https://serverreset.github.io/LRDL/v9/";
    return `<div class="lrdl-copyfield" data-variant="${v}"><input class="input" type="text" readonly value="${esc(val)}" aria-label="${esc(o.label || "Copyable value")}">${DS.ui.btn("Copy", { kind: "primary", extra: `data-copy-val="${esc(val)}"` })}</div>`;
  },
  wire: (root) => {
    root.querySelectorAll("[data-copy-val]").forEach((btn) => {
      DS.ui.bindCopy(btn, () => btn.dataset.copyVal);
    });
  },
});

/* 12. links / tags / footer (footer variant: bar | stacked | bleed) */
define("links", {
  render: (o) => `<div class="cluster">${pairs(o.items || "GitHub|https://github.com/ServerReset;Docs|#").map(([t, h]) => DS.ui.badge(t, { version: "pill", href: h })).join("")}</div>`,
});

define("tags", {
  render: (o) => `<div class="cluster">${pairs(o.items || "Design|sun;Motion|mint;A11y|sky").map(([t, tone]) => DS.ui.badge(t, { version: "tag", tone: tone || "sun" })).join("")}</div>`,
});

define("footer", {
  render: (o) => {
    const v = has(o, "bleed") ? "bleed" : (["bar", "stacked", "bleed"].includes(o.variant) ? o.variant : "bar");
    return `<footer class="lrdl-footer" data-variant="${v}"><div ${box(o, { box: v === "bleed" ? "flat" : "md", cls: "footer-card" })}><div class="footer-brand"><span class="hero-kicker">${esc(o.brand || "LRDL v9")}</span><p>${esc(o.note || "Zero bloat. Shared backend engines. Thin declarative wrappers.")}</p></div><div class="cluster">${pairs(o.links || "Boxes|#boxes;Forms|#forms;Nav|#nav;Data|#data").map(([t, h]) => DS.ui.badge(t, { version: "pill", href: h })).join("")}</div></div></footer>`;
  },
});
