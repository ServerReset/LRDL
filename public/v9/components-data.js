/* LRDL v9 — Standard Data Display, Media & Editorial Component Wrappers.
   Thin declarative wrappers delegating swiping, media fallbacks, FLIP motion,
   clipboard, smooth disclosures, and haptics to the backend layers. */

import { esc, has, list, pairs, num, uid, safeHref } from "./helpers.js";
import { DS } from "./runtime.js";

const { define, surfaceAttrs } = DS.component;
const box = (o, def = {}) => `class="lrdl-box${def.cls ? " " + def.cls : ""}" ${surfaceAttrs(o, def)}`;

const demoSvg = (label, a = "var(--rust)", b = "var(--sun)", c = "var(--sky)") =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 640 360" role="img" aria-label="${esc(label)}"><rect width="640" height="360" fill="${a}"/><circle cx="470" cy="112" r="54" fill="${b}" stroke="var(--ink)" stroke-width="4"/><path d="M36 320 C130 140 280 140 360 320 Z" fill="${c}" stroke="var(--ink)" stroke-width="4"/><path d="M250 320 C330 190 500 190 595 320 Z" fill="var(--mint)" stroke="var(--ink)" stroke-width="4"/><text x="30" y="48" fill="var(--white)" font-family="sans-serif" font-weight="800" font-size="24">${esc(label)}</text></svg>`;

/* 1. avatar & avatar-group (variant: circle | rounded | square) */
define("avatar", {
  ownAttrs: ["tone"],
  render: (o) => {
    const v = ["circle", "rounded", "square"].includes(o.variant) ? o.variant : "circle";
    const name = o.name || o.label || "LR";
    const initials = name.split(/\s+/).map((p) => p[0] || "").join("").slice(0, 2).toUpperCase();
    const size = ["xs", "sm", "md", "lg", "xl"].includes(o.size) ? o.size : "md";
    const status = ["online", "away", "busy"].includes(o.status) ? `<i class="av-status is-${o.status}" aria-label="${o.status}"></i>` : "";
    const inner = o.src ? `<img src="${esc(safeHref(o.src))}" alt="${esc(name)}" data-guard-media>` : `<span>${esc(initials)}</span>`;
    return `<span class="lrdl-avatar is-${size}" data-variant="${v}"${o.tone ? ` data-tone="${esc(o.tone)}"` : ""} title="${esc(name)}">${inner}${status}</span>`;
  },
});

define("avatar-group", {
  render: (o) => {
    const names = list(o.items || "Ada Lovelace|Grace Hopper|Alan Turing|Margaret Hamilton|Linus Torvalds");
    const max = num(o.max, 4, 1, 8);
    const tones = ["sun", "mint", "sky", "rust"];
    const shown = names.slice(0, max).map((n, i) => {
      const ini = n.split(/\s+/).map((p) => p[0] || "").join("").slice(0, 2).toUpperCase();
      return `<span class="lrdl-avatar is-md" data-tone="${tones[i % tones.length]}" title="${esc(n)}"><span>${esc(ini)}</span></span>`;
    }).join("");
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
      return `<figure class="um um-cmp" data-um-cmp style="--pos:50%"><div class="um-cmp-before">${demoSvg(a, "var(--plum)", "var(--sun)", "var(--sky)")}</div><div class="um-cmp-after">${demoSvg(b, "var(--rust)", "var(--mint)", "var(--paper)")}</div><div class="um-cmp-line" aria-hidden="true"></div><input class="um-cmp-range" type="range" min="0" max="100" value="50" aria-label="Compare ${esc(a)} and ${esc(b)}"></figure>`;
    }
    const items = o.items
      ? pairs(o.items).map(([label, alt]) => ({ label, alt: alt || label }))
      : [
          { label: "Paper & Ink", alt: "Vector poster using live theme tokens" },
          { label: "Crisp Curves", alt: "Layered hills colored with sun and mint" },
          { label: "Token Reactive", alt: "Switch palettes to recolor live" },
        ];
    const multi = items.length > 1;
    const slides = items.map((it, i) => `<div class="um-slide${i === 0 ? " is-active" : ""}" data-um-slide="${i}">${demoSvg(it.label, i % 3 === 1 ? "var(--sky)" : i % 3 === 2 ? "var(--plum)" : "var(--rust)")}<span class="um-alt">${esc(it.alt)}</span></div>`).join("");
    const arrows = multi ? `<button type="button" class="um-arrow prev" data-um-prev aria-label="Previous slide">‹</button><button type="button" class="um-arrow next" data-um-next aria-label="Next slide">›</button>` : "";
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
        acc.querySelectorAll("details[open]").forEach((other) => { if (other !== det) other.open = false; });
      }, true);
    });
  },
});

/* 4. empty-state (variant: card | dashed | plain) */
define("empty-state", {
  ownAttrs: ["tone"],
  render: (o) => {
    const v = ["card", "dashed", "plain"].includes(o.variant) ? o.variant : "dashed";
    return `<div ${box(o, { box: v === "card" ? "sm" : "flat", cls: "lrdl-empty" })} data-variant="${v}"><span class="empty-ico" aria-hidden="true">${esc(o.icon || "◎")}</span><h3 class="h3">${esc(o.title || "Nothing here yet")}</h3><p>${esc(o.text || "Add your first item to get started.")}</p>${o.action ? `<button type="button" class="btn" data-kind="primary" data-size="sm">${esc(o.action)}</button>` : ""}</div>`;
  },
});

/* 5. pricing (variant: standard | featured | minimal) */
define("pricing", {
  ownAttrs: ["tone", "fill"],
  render: (o) => {
    const feats = list(o.features || "All thin wrappers|Shared backend engine|Dark & 10 palettes|Zero horizontal scroll");
    const popular = has(o, "popular") || o.variant === "featured";
    const v = ["standard", "featured", "minimal"].includes(o.variant) ? o.variant : (popular ? "featured" : "standard");
    return `<div ${box(o, { box: v === "featured" ? "lg" : v === "minimal" ? "flat" : "sm", lift: v !== "minimal", cls: `lrdl-pricing${popular ? " is-popular" : ""}` })} data-variant="${v}">${popular ? `<span class="badge pr-badge" data-version="pill" data-tone="rust" data-fill="solid">Popular</span>` : ""}<span class="stat-l">${esc(o.plan || "Standard")}</span><div class="pr-price"><b>${esc(o.price || "$0")}</b><span>${esc(o.period || "/mo")}</span></div><p class="pr-desc">${esc(o.text || "Everything needed to ship cleanly.")}</p><ul class="pr-list">${feats.map((f) => `<li>${esc(f)}</li>`).join("")}</ul><button type="button" class="btn" data-kind="${popular ? "primary" : "default"}">${esc(o.cta || "Get started")}</button></div>`;
  },
});

/* 6. testimonial (variant: card | quote | compact) */
define("testimonial", {
  ownAttrs: ["tone"],
  render: (o) => {
    const v = ["card", "quote", "compact"].includes(o.variant) ? o.variant : "card";
    const name = o.name || "Maya Chen";
    const ini = name.split(/\s+/).map((p) => p[0] || "").join("").slice(0, 2).toUpperCase();
    const stars = "★".repeat(num(o.stars, 5, 1, 5));
    return `<figure ${box(o, { box: v === "card" ? "sm" : "flat", lift: v === "card", cls: "lrdl-testimonial" })} data-variant="${v}"><span class="tm-stars" aria-label="${num(o.stars, 5, 1, 5)} out of 5 stars">${stars}</span><blockquote>“${esc(o.text || "Moving every edge case into the backend made every new component take five minutes.")}”</blockquote><figcaption><span class="lrdl-avatar is-sm" data-tone="mint"><span>${esc(ini)}</span></span><div><b>${esc(name)}</b><small>${esc(o.role || "Design Engineer")}</small></div></figcaption></figure>`;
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
  render: (o) => `<div ${box(o, { box: "sm", cls: "lrdl-cal" })} data-calendar><div class="cal-head"><button type="button" class="pg-btn" data-cal-prev aria-label="Previous month">‹</button><b data-cal-title>Month</b><button type="button" class="pg-btn" data-cal-next aria-label="Next month">›</button></div><div class="cal-dow" aria-hidden="true"><span>S</span><span>M</span><span>T</span><span>W</span><span>T</span><span>F</span><span>S</span></div><div class="cal-grid" data-cal-grid role="grid"></div></div>`,
  wire: (root) => {
    const MONTHS = ["January","February","March","April","May","June","July","August","September","October","November","December"];
    root.querySelectorAll("[data-calendar]").forEach((host) => {
      if (host.__cal) return; host.__cal = true;
      const now = new Date();
      let y = now.getFullYear(), m = now.getMonth(), selected = now.getDate();
      const title = host.querySelector("[data-cal-title]");
      const grid = host.querySelector("[data-cal-grid]");
      const draw = () => {
        title.textContent = `${MONTHS[m]} ${y}`;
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
      host.addEventListener("click", (e) => {
        if (e.target.closest("[data-cal-prev]")) { m--; if (m < 0) { m = 11; y--; } draw(); DS.haptic?.("tick", host); }
        else if (e.target.closest("[data-cal-next]")) { m++; if (m > 11) { m = 0; y++; } draw(); DS.haptic?.("tick", host); }
        else {
          const day = e.target.closest("[data-cal-day]");
          if (day) { selected = Number(day.dataset.calDay); draw(); DS.haptic?.("select", host); }
        }
      });
      draw();
    });
  },
});

/* 10. kanban (responsive 3-col board, click arrow to advance cards with FLIP) */
define("kanban", {
  render: () => `<div class="lrdl-kanban" data-kanban>
    <div class="lrdl-box kb-col" data-box="flat" data-kb-col="todo"><div class="kb-head"><b>To Do</b><span class="badge" data-kb-count>2</span></div><div class="kb-items"><button type="button" class="lrdl-box kb-card" data-box="xs" data-kb-move>Audit tokens →</button><button type="button" class="lrdl-box kb-card" data-box="xs" data-kb-move>Add unit checks →</button></div></div>
    <div class="lrdl-box kb-col" data-box="flat" data-tone="sun" data-kb-col="doing"><div class="kb-head"><b>Doing</b><span class="badge" data-kb-count>1</span></div><div class="kb-items"><button type="button" class="lrdl-box kb-card" data-box="xs" data-kb-move>Polish sliders →</button></div></div>
    <div class="lrdl-box kb-col" data-box="flat" data-tone="mint" data-kb-col="done"><div class="kb-head"><b>Done</b><span class="badge" data-kb-count>1</span></div><div class="kb-items"><button type="button" class="lrdl-box kb-card" data-box="xs" data-kb-move>Backend engine ✓</button></div></div>
  </div>`,
  wire: (root) => {
    root.querySelectorAll("[data-kanban]").forEach((board) => {
      if (board.__kb) return; board.__kb = true;
      const cols = [...board.querySelectorAll("[data-kb-col]")];
      const syncCounts = () => cols.forEach((c) => { const n = c.querySelectorAll(".kb-card").length; const b = c.querySelector("[data-kb-count]"); if (b) b.textContent = String(n); });
      board.addEventListener("click", (e) => {
        const card = e.target.closest("[data-kb-move]");
        if (!card) return;
        const curCol = card.closest("[data-kb-col]");
        const nextCol = cols[(cols.indexOf(curCol) + 1) % cols.length];
        DS.resize.flipGroup(board, () => {
          nextCol.querySelector(".kb-items").appendChild(card);
          syncCounts();
        }, { selector: ".kb-card", duration: 280 });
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
    return `<div class="lrdl-copyfield" data-variant="${v}"><input class="input" type="text" readonly value="${esc(val)}" aria-label="${esc(o.label || "Copyable value")}"><button type="button" class="btn" data-kind="primary" data-copy-val="${esc(val)}">Copy</button></div>`;
  },
  wire: (root) => {
    root.querySelectorAll("[data-copy-val]").forEach((btn) => {
      if (btn.__cv) return; btn.__cv = true;
      btn.addEventListener("click", () => {
        DS.copy?.(btn.dataset.copyVal || "");
        DS.text.swap(btn, "Copied!", { effect: "fade", resize: false });
        setTimeout(() => DS.text.swap(btn, "Copy", { effect: "fade", resize: false }), 1200);
      });
    });
  },
});

/* 12. links / tags / footer (footer variant: bar | stacked | bleed) */
define("links", {
  render: (o) => `<div class="cluster">${pairs(o.items || "GitHub|https://github.com/ServerReset;Docs|#").map(([t, h]) => `<a class="badge badge-link" data-version="pill" href="${esc(safeHref(h))}">${esc(t)}</a>`).join("")}</div>`,
});

define("tags", {
  render: (o) => `<div class="cluster">${pairs(o.items || "Design|sun;Motion|mint;A11y|sky").map(([t, tone]) => `<span class="badge" data-version="tag" data-tone="${esc(tone || "sun")}">${esc(t)}</span>`).join("")}</div>`,
});

define("footer", {
  render: (o) => {
    const v = has(o, "bleed") ? "bleed" : (["bar", "stacked", "bleed"].includes(o.variant) ? o.variant : "bar");
    return `<footer class="lrdl-footer" data-variant="${v}"><div ${box(o, { box: v === "bleed" ? "flat" : "md", cls: "footer-card" })}><div class="footer-brand"><span class="hero-kicker">${esc(o.brand || "LRDL v9")}</span><p>${esc(o.note || "Zero bloat. Shared backend engines. Thin declarative wrappers.")}</p></div><div class="cluster">${pairs(o.links || "Boxes|#boxes;Forms|#forms;Nav|#nav;Data|#data").map(([t, h]) => `<a class="badge badge-link" data-version="pill" href="${esc(safeHref(h))}">${esc(t)}</a>`).join("")}</div></div></footer>`;
  },
});
