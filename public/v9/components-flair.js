/* LRDL v9 — Bold Flair, Kinetic Typography & Expressive Layout Components.
   Hyper-colored tilted hero text with layered hard drop shadows, starbursts,
   slanted color tape, colorful bento grids, swatch decks, quote walls,
   stat bursts, interactive sticker packs, feature strips, live countdowns,
   and changelog release cards. Thin wrappers over DS.anim, DS.fx & DS.haptic. */

import { esc, has, list, pairs, num, safeHref } from "./helpers.js";
import { DS } from "./runtime.js";

const { define, surfaceAttrs } = DS.component;
const box = (o, def = {}) => `class="lrdl-box${def.cls ? " " + def.cls : ""}" ${surfaceAttrs(o, def)}`;

const TONES = ["sun", "mint", "sky", "rust", "plum"];

/* ---- 1. kinetic-hero (variant: tilt | stamp | stacked | neon) ---- */
define("kinetic-hero", {
  ownAttrs: ["tone"],
  render: (o) => {
    const v = ["tilt", "stamp", "stacked", "neon"].includes(o.variant) ? o.variant : "tilt";
    const tone = o.tone || "sun";
    const text = o.text || "HYPER BOLD!";
    const sub = o.sub || o.lead || "";
    const kicker = o.kicker ? `<span class="kh-kicker">${esc(o.kicker)}</span>` : "";
    const tilt = o.tilt || (v === "stamp" ? "-4deg" : v === "stacked" ? "-1.5deg" : "-3deg");
    return `<div class="lrdl-kh" data-kh data-variant="${v}" data-tone="${esc(tone)}" style="--kh-tilt:${esc(tilt)}" tabindex="0" role="button" aria-label="${esc(text)} — click to bounce">${kicker}<div class="kh-word" data-kh-word><span>${esc(text)}</span></div>${sub ? `<p class="kh-sub">${esc(sub)}</p>` : ""}</div>`;
  },
  wire: (root) => {
    root.querySelectorAll("[data-kh]").forEach((el) => {
      if (el.__kh) return; el.__kh = true;
      const word = el.querySelector("[data-kh-word]");
      const pop = () => {
        DS.anim?.play(word, "rubber", { duration: 480 });
        DS.fx?.confetti?.(el);
        DS.haptic?.("success", el);
      };
      DS.component?.onVisible?.(el, () => DS.anim?.play(word, "pop", { duration: 440 }), { once: true });
      el.addEventListener("pointerenter", () => DS.anim?.play(word, "wiggle", { duration: 380 }));
      el.addEventListener("click", pop);
      el.addEventListener("keydown", (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); pop(); } });
    });
  },
});

/* ---- 2. starburst (variant: sun | rust | mint | sky) ---- */
define("starburst", {
  ownAttrs: ["tone"],
  render: (o) => {
    const tone = TONES.includes(o.tone) ? o.tone : "rust";
    const label = o.text || "POW!";
    const sub = o.sub || "";
    const pts = [];
    const spikes = 14, rOut = 48, rIn = 35;
    for (let i = 0; i < spikes * 2; i++) {
      const r = i % 2 === 0 ? rOut : rIn;
      const a = (i * Math.PI) / spikes;
      pts.push(`${(50 + r * Math.cos(a)).toFixed(1)},${(50 + r * Math.sin(a)).toFixed(1)}`);
    }
    return `<button type="button" class="lrdl-starburst" data-sb data-tone="${esc(tone)}" aria-label="${esc(label)}"><svg viewBox="0 0 100 100" aria-hidden="true"><polygon points="${pts.join(" ")}" stroke="var(--ink)" stroke-width="3.2" stroke-linejoin="round"/></svg><span class="sb-text"><b>${esc(label)}</b>${sub ? `<small>${esc(sub)}</small>` : ""}</span></button>`;
  },
  wire: (root) => {
    root.querySelectorAll("[data-sb]").forEach((btn) => {
      if (btn.__sb) return; btn.__sb = true;
      btn.addEventListener("click", () => {
        DS.anim?.play(btn, "rubber", { duration: 420 });
        DS.fx?.sparkle?.(btn);
        DS.haptic?.("snap", btn);
      });
    });
  },
});

/* ---- 3. callout-tape (variant: slant | flat | bleed) ---- */
define("callout-tape", {
  ownAttrs: ["tone"],
  render: (o) => {
    const v = ["slant", "flat", "bleed"].includes(o.variant) ? o.variant : "slant";
    const tone = TONES.includes(o.tone) ? o.tone : "sun";
    const items = list(o.items || "BRIGHT PALETTE|TILTED TYPE|BOLD SHADOWS|ZERO CLIP|LIVE SPRINGS");
    const row = items.map((t) => `<span>${esc(t)}</span><i aria-hidden="true">★</i>`).join("");
    return `<div class="lrdl-tape" data-variant="${v}" data-tone="${esc(tone)}" role="region" aria-label="Highlight tape"><div class="tape-track">${row}${row}</div></div>`;
  },
});

/* ---- 4. swatch-deck (variant: cards | pills) ---- */
define("swatch-deck", {
  render: (o) => {
    const v = ["cards", "pills"].includes(o.variant) ? o.variant : "cards";
    const items = pairs(o.items || "Good|var(--good);Warn|var(--warn);Bad|var(--bad);Color 1|var(--c1);Color 2|var(--c2);Color 3|var(--c3);Color 4|var(--c4);Color 5|var(--c5)");
    return `<div class="lrdl-swatches" data-swatches data-variant="${v}" data-choreograph="cascade">${items.map(([name, hex]) => `<button type="button" class="sw-tile" data-sw-hex="${esc(hex)}" style="--sw:${esc(hex)}" aria-label="Copy ${esc(name)} ${esc(hex)}"><span class="sw-chip" aria-hidden="true"></span><span class="sw-meta"><b>${esc(name)}</b><small>${esc(hex)}</small></span></button>`).join("")}</div>`;
  },
  wire: (root) => {
    root.querySelectorAll("[data-swatches]").forEach((deck) => {
      if (deck.__sw) return; deck.__sw = true;
      deck.addEventListener("click", (e) => {
        const tile = e.target.closest("[data-sw-hex]");
        if (!tile) return;
        DS.copy?.(tile.dataset.swHex);
        DS.anim?.play(tile, "bounce", { duration: 380 });
        DS.haptic?.("select", tile);
        DS.toast?.({ text: `Copied ${tile.dataset.swHex}`, tone: "ok", ms: 1400 });
      });
    });
  },
});

/* ---- 5. bento-grid (variant: colorful | mixed) ---- */
define("bento-grid", {
  render: (o) => {
    const v = ["colorful", "mixed"].includes(o.variant) ? o.variant : "colorful";
    const tiles = [
      { cls: "is-wide", tone: "sun", k: "Motion Engine", v: "15+", d: "WAAPI presets & damped springs." },
      { cls: "", tone: "mint", k: "Components", v: "70+", d: "Single-tag flag wrappers." },
      { cls: "", tone: "sky", k: "Contrast", v: "AA+", d: "Verified on every palette." },
      { cls: "is-wide", tone: "rust", k: "Overflow", v: "0px", d: "Clean from 320px to 1440px." },
    ];
    return `<div class="lrdl-bento" data-variant="${v}" data-choreograph="center">${tiles.map((t) => `<div class="lrdl-box bento-tile ${t.cls}" data-box="md" data-lift data-tone="${t.tone}" data-fill="solid" data-anim="pop" data-anim-on="click"><span class="stat-l">${esc(t.k)}</span><b class="bento-num">${esc(t.v)}</b><p>${esc(t.d)}</p></div>`).join("")}</div>`;
  },
});

/* ---- 6. split-cta (variant: rust | sky | mint | plum) ---- */
define("split-cta", {
  ownAttrs: ["tone"],
  render: (o) => {
    const tone = TONES.includes(o.tone) ? o.tone : "plum";
    return `<div class="lrdl-box lrdl-splitcta" data-box="lg" data-tone="${esc(tone)}" data-fill="solid"><div class="sc-left"><span class="sc-kicker">${esc(o.kicker || "DROP-IN FLAIR")}</span><h3 class="sc-title">${esc(o.title || "Color-drenched by default.")}</h3><p>${esc(o.text || "Swap palettes once — every sticker, shadow, badge, and headline transforms together.")}</p></div><div class="sc-right"><a class="btn" data-kind="chunky" data-tone="sun" href="${esc(safeHref(o.href, "#flair"))}">${esc(o.cta || "Jump In →")}</a></div></div>`;
  },
});

/* ---- 7. quote-wall (variant: cards | grid) ---- */
define("quote-wall", {
  render: (o) => {
    const items = String(o.items || "Unmistakably bold.|Design Team|sun|-2deg;Springs feel alive.|Motion Lead|mint|1.8deg;Zero build friction.|Frontend Eng|sky|-1.2deg")
      .split(";").map((s) => s.trim()).filter(Boolean).map((s) => {
        const [text, who, tone, tilt] = s.split("|");
        return { text, who, tone: tone || "sun", tilt: tilt || "0deg" };
      });
    return `<div class="lrdl-quotewall" data-choreograph="cascade">${items.map((q) => `<blockquote class="lrdl-box qw-card" data-box="sm" data-lift data-tone="${esc(q.tone)}" data-fill="solid" style="--qw-tilt:${esc(q.tilt)}" data-anim="wiggle" data-anim-on="click"><p>“${esc(q.text)}”</p><footer>— ${esc(q.who)}</footer></blockquote>`).join("")}</div>`;
  },
});

/* ---- 8. stat-burst (animated spring-count giant tilted metrics) ---- */
define("stat-burst", {
  render: (o) => {
    const items = String(o.items || "100|%|Bold Tokens|sun;0|px|Clipped Edges|mint;60|fps|Spring Motion|sky;38|✓|Bar Checks|rust")
      .split(";").map((s) => s.trim()).filter(Boolean).map((s) => {
        const [val, suf, label, tone] = s.split("|");
        return { val: num(val, 0), suf: suf || "", label, tone: tone || "sun" };
      });
    return `<div class="lrdl-statburst">${items.map((it, i) => `<div class="lrdl-box sb-card" data-box="md" data-lift data-tone="${esc(it.tone)}" data-fill="solid" style="--sb-tilt:${i % 2 === 0 ? "-2deg" : "2deg"}"><b class="sb-num" data-sb-num="${it.val}" data-sb-suf="${esc(it.suf)}">${it.val}${esc(it.suf)}</b><span class="stat-l">${esc(it.label)}</span></div>`).join("")}</div>`;
  },
  wire: (root) => {
    root.querySelectorAll("[data-sb-num]").forEach((el) => {
      if (el.__sbn) return; el.__sbn = true;
      const to = Number(el.dataset.sbNum || 0);
      const suf = el.dataset.sbSuf || "";
      DS.component?.onVisible?.(el, () => DS.anim?.number(el, 0, to, { suffix: suf, stiffness: 150, damping: 22 }), { once: true });
    });
  },
});

/* ---- 9. sticker-pack (clickable tactile rubber-bounce stickers) ---- */
define("sticker-pack", {
  render: (o) => {
    const items = pairs(o.items || "POP!|sun;ZOOM|mint;WOW|sky;BAM!|rust;FRESH|plum;ZING|sun");
    return `<div class="lrdl-stickers" data-stickers>${items.map(([label, tone], i) => `<button type="button" class="st-pill" data-st-btn data-tone="${esc(tone || TONES[i % TONES.length])}" style="--st-tilt:${[-5, 4, -3, 5, -4, 3][i % 6]}deg">${esc(label)}</button>`).join("")}</div>`;
  },
  wire: (root) => {
    root.querySelectorAll("[data-stickers]").forEach((pack) => {
      if (pack.__stp) return; pack.__stp = true;
      pack.addEventListener("click", (e) => {
        const b = e.target.closest("[data-st-btn]");
        if (!b) return;
        DS.anim?.play(b, "rubber", { duration: 460 });
        DS.fx?.confetti?.(b);
        DS.haptic?.("snap", b);
      });
    });
  },
});

/* ---- 10. feature-strip (bright solid-color highlight cards) ---- */
define("feature-strip", {
  render: (o) => {
    const items = String(o.items || "⚡|Instant Load|Single CSS + JS entry.|sun;🎨|Bold Palettes|One token edits all.|mint;🧲|Haptic Feel|Tactile springs on tap.|sky")
      .split(";").map((s) => s.trim()).filter(Boolean).map((s) => {
        const [ico, title, text, tone] = s.split("|");
        return { ico, title, text, tone: tone || "sun" };
      });
    return `<div class="lrdl-fstrip" data-choreograph="cascade">${items.map((f) => `<div class="lrdl-box fs-card" data-box="sm" data-lift data-tone="${esc(f.tone)}" data-fill="solid" data-anim="swing" data-anim-on="hover"><span class="fs-ico" aria-hidden="true">${esc(f.ico)}</span><div><b>${esc(f.title)}</b><small>${esc(f.text)}</small></div></div>`).join("")}</div>`;
  },
});

/* ---- 11. countdown-banner (live ticking D/H/M/S launch tiles) ---- */
define("countdown-banner", {
  render: (o) => {
    const v = has(o, "bleed") || o.variant === "bleed" ? "bleed" : "card";
    const hours = num(o.hours, 48, 1, 720);
    return `<div ${box(o, { box: "md", tone: o.tone || "sky", fill: "solid", cls: "lrdl-cdown" })} data-cdown data-variant="${v}" data-secs="${hours * 3600}"><div class="cd-copy"><span class="stat-l">${esc(o.kicker || "NEXT DROP")}</span><b>${esc(o.title || "LRDL v10 Launch")}</b></div><div class="cd-tiles"><div class="cd-tile"><b data-cd-d>02</b><span>Days</span></div><div class="cd-tile"><b data-cd-h>00</b><span>Hrs</span></div><div class="cd-tile"><b data-cd-m>00</b><span>Min</span></div><div class="cd-tile"><b data-cd-s>00</b><span>Sec</span></div></div></div>`;
  },
  wire: (root) => {
    root.querySelectorAll("[data-cdown]").forEach((host) => {
      if (host.__cd) return; host.__cd = true;
      let secs = Number(host.dataset.secs || 172800);
      const d = host.querySelector("[data-cd-d]");
      const h = host.querySelector("[data-cd-h]");
      const m = host.querySelector("[data-cd-m]");
      const s = host.querySelector("[data-cd-s]");
      const paint = () => {
        const dd = Math.floor(secs / 86400);
        const hh = Math.floor((secs % 86400) / 3600);
        const mm = Math.floor((secs % 3600) / 60);
        const ss = secs % 60;
        if (d) d.textContent = String(dd).padStart(2, "0");
        if (h) h.textContent = String(hh).padStart(2, "0");
        if (m) m.textContent = String(mm).padStart(2, "0");
        if (s) s.textContent = String(ss).padStart(2, "0");
      };
      paint();
      const iv = setInterval(() => { secs = Math.max(0, secs - 1); paint(); }, 1000);
      DS.component.cleanup(host, () => clearInterval(iv));
    });
  },
});

/* ---- 12. changelog-card (variant: card | compact) ---- */
define("changelog-card", {
  render: (o) => {
    const v = ["card", "compact"].includes(o.variant) ? o.variant : "card";
    const items = String(o.items || "NEW|Hyper-colored tilted kinetic-hero & starbursts|mint;NEW|Workflow Kit tables, filters & status pages|sun;PERF|Pooled DS.anim parallax & spring counter|sky;FIX|Edge-to-edge bleed width override|rust")
      .split(";").map((s) => s.trim()).filter(Boolean).map((s) => {
        const [kind, text, tone] = s.split("|");
        return { kind, text, tone: tone || "sun" };
      });
    return `<div ${box(o, { box: "sm", cls: "lrdl-changelog" })} data-variant="${v}"><div class="cl-head"><span class="stat-l">Release ${esc(o.version || "v9.8")}</span><small>${esc(o.date || "Dec 2026")}</small></div><ul class="cl-list">${items.map((it) => `<li><span class="badge" data-version="pill" data-tone="${esc(it.tone)}" data-fill="solid">${esc(it.kind)}</span><span>${esc(it.text)}</span></li>`).join("")}</ul></div>`;
  },
});

/* ---- 13. palette-bar (live 5-palette + dark/light switcher over tokens.css) ---- */
define("palette-bar", {
  render: () => {
    const pals = [
      ["default", "Cream Pop", "var(--c2)"],
      ["arcade", "Arcade", "var(--c1)"],
      ["citrus", "Citrus", "var(--warn)"],
      ["reef", "Reef", "var(--c5)"],
      ["candy", "Candy", "var(--c4)"],
    ];
    return `<div ${box({}, { box: "sm", cls: "lrdl-palbar" })} data-palbar role="group" aria-label="Live palette switcher"><span class="stat-l">Live Palette</span><div class="pb-list">${pals.map(([id, label, sw]) => `<button type="button" class="pb-pill" data-pal-pick="${id}" aria-pressed="${id === "default" ? "true" : "false"}"><i style="background:${sw}" aria-hidden="true"></i><span>${esc(label)}</span></button>`).join("")}</div><button type="button" class="btn pb-theme" data-kind="ghost" data-size="sm" data-pal-theme aria-label="Toggle dark or light mode">Dark / Light</button></div>`;
  },
  wire: (root) => {
    root.querySelectorAll("[data-palbar]").forEach((bar) => {
      if (bar.__pb) return; bar.__pb = true;
      const html = document.documentElement;
      const sync = () => {
        const cur = html.dataset.palette || "default";
        bar.querySelectorAll("[data-pal-pick]").forEach((b) => {
          b.setAttribute("aria-pressed", String(b.dataset.palPick === cur));
        });
      };
      bar.addEventListener("click", (e) => {
        const pick = e.target.closest("[data-pal-pick]");
        if (pick) {
          const p = pick.dataset.palPick;
          html.dataset.palette = p;
          try { localStorage.setItem("v9-palette", p); } catch {}
          sync();
          DS.anim?.play(pick, "rubber", { duration: 400 });
          DS.fx?.sparkle?.(pick);
          DS.haptic?.("select", pick);
          DS.toast?.({ text: `Palette: ${pick.textContent.trim()}`, tone: "ok", ms: 1600, origin: pick });
          return;
        }
        const th = e.target.closest("[data-pal-theme]");
        if (th) {
          const next = html.dataset.theme === "dark" ? "light" : "dark";
          html.dataset.theme = next;
          try { localStorage.setItem("v9-theme", next); } catch {}
          DS.anim?.play(th, "pop", { duration: 280 });
          DS.haptic?.("tap", th);
          DS.toast?.({ text: `Theme: ${next}`, tone: "ok", ms: 1400, origin: th });
        }
      });
      sync();
    });
  },
});

/* ---- 14. pulse-deck (interactive 5-color cards with slot-machine counters & confetti) ---- */
define("pulse-deck", {
  render: (o) => {
    const items = [
      ["SPARK", "c1", 12],
      ["BOOM", "c2", 24],
      ["ZING", "c3", 18],
      ["POP", "c4", 31],
      ["GLOW", "c5", 45],
    ];
    return `<div class="lrdl-pulsedeck" data-pulsedeck data-choreograph="cascade">${items.map(([label, tone, start]) => `<button type="button" class="lrdl-box pd-card" data-pd-card data-tone="${tone}" data-fill="solid" data-pd-val="${start}" aria-label="${label} counter"><span class="pd-label">${label}</span><b class="pd-num" data-reel>${start}</b><small>Tap to roll +1</small></button>`).join("")}</div>`;
  },
  wire: (root) => {
    root.querySelectorAll("[data-pulsedeck]").forEach((deck) => {
      if (deck.__pd) return; deck.__pd = true;
      deck.addEventListener("click", (e) => {
        const card = e.target.closest("[data-pd-card]");
        if (!card) return;
        const next = Number(card.dataset.pdVal || 0) + 1;
        card.dataset.pdVal = String(next);
        const num = card.querySelector(".pd-num");
        if (num) DS.anim?.reel?.(num, String(next));
        DS.anim?.play(card, "rubber", { duration: 420 });
        DS.fx?.confetti?.(card, 14);
        DS.haptic?.("pop", card);
      });
    });
  },
});
