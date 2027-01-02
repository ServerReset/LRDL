/* LRDL v9 — Interactive Hero Mechanics Kit
   6 signature fun heroes with real physics & interactive mechanics:
   hero-magnet, hero-slot, hero-split-reveal, hero-deck, hero-bento, hero-ticker-wall. */

import { esc, list } from "./helpers.js";
import { DS } from "./runtime.js";

const { define } = DS.component;
const { btn, badge, setLabel } = DS.ui;

/* 1. hero-magnet */
define("hero-magnet", {
  render: (o) => {
    const chips = list(o.chips || "60FPS GPU|Zero Build|Auto Contrast|1,000+ Blocks");
    return `<section class="lrdl-hero-x lrdl-hero-magnet" data-hero-magnet>
      <span class="hx-kicker">${esc(o.kicker || "Interactive Magnet Hero")}</span>
      <h2 class="hx-title">${esc(o.title || "Move your pointer. Watch it pull.")}</h2>
      <p class="hx-lead">${esc(o.lead || "Every badge and action chip subtly pulls toward your cursor with spring return — pure GPU translate3d.")}</p>
      <div class="hm-row">${chips.map((c) => `<span class="hm-chip" data-hm-el>${esc(c)}</span>`).join("")}</div>
      <div class="hm-row">${btn(o.cta || "Launch now →", { kind: "primary", size: "lg", extra: "data-hm-el data-hm-go" })}</div>
    </section>`;
  },
  wire: (root) => {
    root.querySelectorAll("[data-hero-magnet]").forEach((host) => {
      if (host.__hm) return; host.__hm = true;
      const els = [...host.querySelectorAll("[data-hm-el]")];
      host.addEventListener("pointermove", (e) => {
        if (DS.reduced()) return;
        for (const el of els) {
          const r = el.getBoundingClientRect();
          const dx = Math.max(-10, Math.min(10, (e.clientX - (r.left + r.width / 2)) * 0.08));
          const dy = Math.max(-8, Math.min(8, (e.clientY - (r.top + r.height / 2)) * 0.08));
          el.style.transform = `translate3d(${dx.toFixed(1)}px, ${dy.toFixed(1)}px, 0)`;
        }
      });
      host.addEventListener("pointerleave", () => {
        els.forEach((el) => { el.style.transform = ""; });
      });
      host.querySelector("[data-hm-go]")?.addEventListener("click", (e) => {
        DS.fx?.confetti?.(e.currentTarget, { count: 18 });
        DS.haptic?.("success", host);
      });
    });
  },
});

/* 2. hero-slot (slot-machine headline generator) */
define("hero-slot", {
  render: (o) => `<section class="lrdl-hero-x lrdl-hero-slot" data-hero-slot>
    <span class="hx-kicker">${esc(o.kicker || "Slot Machine Hero")}</span>
    <div class="hs-reels">
      <span class="hs-drum" data-hs-reel="0">BOLD</span>
      <span class="hs-drum" data-tone="mint" data-hs-reel="1">FAST</span>
      <span class="hs-drum" data-tone="sky" data-hs-reel="2">PAPER</span>
    </div>
    <span class="hs-status" data-hs-status>Pull the lever to remix the headline</span>
    <div class="cluster">${btn("Spin Headline", { kind: "primary", size: "lg", extra: "data-hs-spin" })}</div>
  </section>`,
  wire: (root) => {
    const pools = [
      ["BOLD", "WILD", "CRISP", "TINY", "PURE", "LIVE"],
      ["FAST", "PLAYFUL", "LIQUID", "SMART", "CLEAN", "BRIGHT"],
      ["PAPER", "GLASS", "CRAFT", "UI KIT", "SYSTEM", "WEB"],
    ];
    root.querySelectorAll("[data-hero-slot]").forEach((host) => {
      if (host.__hs) return; host.__hs = true;
      const drums = [...host.querySelectorAll("[data-hs-reel]")];
      const status = host.querySelector("[data-hs-status]");
      const spin = () => {
        const picked = [];
        drums.forEach((d, i) => {
          const p = pools[i];
          const w = p[Math.floor(Math.random() * p.length)];
          picked.push(w);
          setLabel(d, w, { duration: 240 + i * 70 });
        });
        setLabel(status, `Rolled: ${picked.join(" · ")}`, { duration: 200 });
        DS.fx?.confetti?.(host.querySelector("[data-hs-spin]"), { count: 16 });
        DS.haptic?.("success", host);
      };
      host.querySelector("[data-hs-spin]")?.addEventListener("click", spin);
      drums.forEach((d) => d.addEventListener("click", spin));
    });
  },
});

/* 3. hero-split-reveal (draggable before/after curtain hero) */
define("hero-split-reveal", {
  render: (o) => `<section class="lrdl-hero-x lrdl-hero-split" data-hero-split>
    <div class="hsr-stage">
      <div class="hsr-layer hsr-before">
        <span class="hx-kicker">${esc(o.beforeTag || "Paper Minimal")}</span>
        <h2 class="hx-title">${esc(o.beforeTitle || "Calm, crisp, readable.")}</h2>
        <p class="hx-lead">${esc(o.beforeLead || "Drag the curtain left or right to compare clean paper mode against full color pop.")}</p>
      </div>
      <div class="hsr-layer hsr-after">
        <span class="hx-kicker">${esc(o.afterTag || "Full Color Pop")}</span>
        <h2 class="hx-title">${esc(o.afterTitle || "Loud, playful, alive.")}</h2>
        <p class="hx-lead">${esc(o.afterLead || "One design language covers calm docs, bold marketing pages, and expressive games.")}</p>
      </div>
      <div class="hsr-line" aria-hidden="true"></div>
      <input class="hsr-range" type="range" min="8" max="92" value="52" aria-label="Slide to compare hero styles" data-hsr-in>
    </div>
  </section>`,
  wire: (root) => {
    root.querySelectorAll("[data-hero-split]").forEach((host) => {
      if (host.__hsr) return; host.__hsr = true;
      const inp = host.querySelector("[data-hsr-in]");
      inp?.addEventListener("input", () => {
        host.style.setProperty("--pos", `${inp.value}%`);
      });
    });
  },
});

/* 4. hero-deck (clickable stacked-card hero) */
define("hero-deck", {
  render: (o) => {
    const cards = [
      ["1,080+ Ready Blocks", "Commerce, rideshare, healthcare, dev tools, education, travel, fitness & more — registered and ready."],
      ["Single-Line Import", "Drop lrdl.css + lrdl.js onto any page. Get auto-contrast, base haptics, and the floating glass bar."],
      ["Zero Build Tooling", "Pure ES modules and CSS custom properties. Edit, save, refresh — ships straight to static hosting."],
    ];
    return `<section class="lrdl-hero-x lrdl-hero-deck" data-hero-deck>
      <div class="hd-grid">
        <div>
          <span class="hx-kicker">${esc(o.kicker || "Card Stack Hero")}</span>
          <h2 class="hx-title">${esc(o.title || "Tap to deal the next idea.")}</h2>
          <p class="hx-lead">${esc(o.lead || "Interactive deck of headline cards with spring depth and reel counter.")}</p>
          <div class="hd-foot" style="margin-top:14px">
            ${btn("Next card →", { kind: "primary", size: "sm", extra: "data-hd-next" })}
            <span class="dt-count" data-hd-count style="color:var(--on-bright)">1 / ${cards.length}</span>
          </div>
        </div>
        <div class="hd-stack" data-hd-stack>
          ${cards.map(([t, p], i) => `<div class="hd-card" data-hd-card="${i}" data-depth="${i}"><b>${esc(t)}</b><p>${esc(p)}</p></div>`).join("")}
        </div>
      </div>
    </section>`;
  },
  wire: (root) => {
    root.querySelectorAll("[data-hero-deck]").forEach((host) => {
      if (host.__hd) return; host.__hd = true;
      const cards = [...host.querySelectorAll("[data-hd-card]")];
      const countEl = host.querySelector("[data-hd-count]");
      let top = 0;
      const deal = () => {
        top = (top + 1) % cards.length;
        cards.forEach((c, i) => {
          const depth = (i - top + cards.length) % cards.length;
          c.dataset.depth = String(depth);
        });
        setLabel(countEl, `${top + 1} / ${cards.length}`, { duration: 180 });
        DS.haptic?.("tick", host);
      };
      host.querySelector("[data-hd-next]")?.addEventListener("click", deal);
      cards.forEach((c) => c.addEventListener("click", deal));
    });
  },
});

/* 5. hero-bento (asymmetric live bento-grid hero) */
define("hero-bento", {
  render: (o) => `<section class="lrdl-hero-x lrdl-hero-bento" data-hero-bento>
    <div class="hb-tile is-wide">
      <span class="hx-kicker" style="color:var(--on-bright)">${esc(o.kicker || "Bento Grid Hero")}</span>
      <h2 class="hx-title" style="color:var(--on-bright)">${esc(o.title || "Every workflow. One system.")}</h2>
      <p class="hx-lead" style="color:var(--on-bright)">Drop a single tag to ship full interactive flows with consistent tokens, haptics, and contrast.</p>
    </div>
    <div class="hb-tile is-mint"><small>COMPONENTS</small><b class="hb-num" data-hb-c>1,080+</b><span>Registered blocks</span></div>
    <div class="hb-tile is-sky"><small>THEMES</small><b class="hb-num">10</b><span>Light × dark palettes</span></div>
    <div class="hb-tile"><small>BUILD STEP</small><b class="hb-num">0</b><span>Pure ES modules</span></div>
  </section>`,
});

/* 6. hero-ticker-wall (bold poster hero framed by kinetic ribbons) */
define("hero-ticker-wall", {
  render: (o) => {
    const ribbon = (txt) => Array.from({ length: 8 }, () => `<span>${esc(txt)}</span><span aria-hidden="true">✦</span>`).join("");
    return `<section class="lrdl-hero-x lrdl-hero-wall" data-hero-wall>
      <div class="hw-ribbon" aria-hidden="true"><div class="hw-track">${ribbon("LRDL V9 PAPERBACK · 1,080+ BLOCKS · ZERO BUILD")}</div></div>
      <div class="hw-body">
        ${badge("NEW RELEASE", { version: "pill", tone: "sun", fill: "solid" })}
        <h2 class="hx-title">${esc(o.title || "Build wildly. Ship cleanly.")}</h2>
        <p class="hx-lead">${esc(o.lead || "Poster-scale energy wrapped around accessible, tested, single-import web components.")}</p>
        <div class="cluster">${btn("Explore Catalog", { kind: "chunky", tone: "sun", size: "lg", href: "#catalog" })}</div>
      </div>
      <div class="hw-ribbon is-bot" aria-hidden="true"><div class="hw-track">${ribbon("WCAG AA · AUTO CONTRAST · 60FPS · ONE IMPORT")}</div></div>
    </section>`;
  },
});
