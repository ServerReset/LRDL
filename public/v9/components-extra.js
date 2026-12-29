/* LRDL v9 — Diverse App & Website Component Wrappers (single-component + flags).
   Consolidates similar UI patterns behind clean variant flags:
   chart (bar|line|area|donut), media-player (audio|video), timer (countdown|stopwatch),
   compare-plans (monthly|yearly toggle), hero (split|center|bold), nav-bar (classic|center|minimal),
   cookie-card (bar|card|minimal), shortcuts (inline|card|list), map-card (card|compact),
   upload-queue (card|compact), and qr-card (card|mini). */

import { esc, has, list, pairs, num, uid, safeHref } from "./helpers.js";
import { DS } from "./runtime.js";

const { define, surfaceAttrs } = DS.component;
const box = (o, def = {}) => `class="lrdl-box${def.cls ? " " + def.cls : ""}" ${surfaceAttrs(o, def)}`;

const TONES = ["sun", "mint", "sky", "rust", "plum"];
const TONE_VAR = { sun: "var(--sun)", mint: "var(--mint)", sky: "var(--sky)", rust: "var(--rust)", plum: "var(--plum)" };

/* ---- 1. chart (variant: bar | line | area | donut) ---- */
define("chart", {
  ownAttrs: ["tone"],
  render: (o) => {
    const v = ["bar", "line", "area", "donut"].includes(o.variant) ? o.variant : "bar";
    const items = String(o.items || "Mon:42;Tue:68;Wed:54;Thu:86;Fri:74;Sat:92")
      .split(";").map((s) => s.trim()).filter(Boolean).map((s, i) => {
        const [label, val] = s.split(":");
        return { label: (label || `#${i + 1}`).trim(), val: num(val, 0, 0), color: TONE_VAR[TONES[i % TONES.length]] };
      });
    const max = Math.max(1, ...items.map((d) => d.val));
    const total = Math.max(1, items.reduce((a, b) => a + b.val, 0));
    let svg = "";
    if (v === "bar") {
      const bw = 280 / items.length;
      const bars = items.map((d, i) => {
        const h = (d.val / max) * 112;
        const x = 20 + i * bw + bw * 0.16;
        const w = bw * 0.68;
        return `<rect class="ch-bar" x="${x.toFixed(1)}" y="${(132 - h).toFixed(1)}" width="${w.toFixed(1)}" height="${h.toFixed(1)}" rx="6" fill="${d.color}" stroke="var(--ink)" stroke-width="2.2"><title>${esc(d.label)}: ${d.val}</title></rect><text x="${(x + w / 2).toFixed(1)}" y="150" text-anchor="middle" font-size="11" font-weight="700" fill="currentColor">${esc(d.label)}</text>`;
      }).join("");
      svg = `<svg viewBox="0 0 320 160" class="lrdl-chart-svg" role="img" aria-label="${esc(o.title || "Bar chart")}">${bars}</svg>`;
    } else if (v === "line" || v === "area") {
      const pts = items.map((d, i) => {
        const x = 20 + (i / Math.max(1, items.length - 1)) * 280;
        const y = 128 - (d.val / max) * 104;
        return [x, y, d];
      });
      const poly = pts.map(([x, y]) => `${x.toFixed(1)},${y.toFixed(1)}`).join(" ");
      const fillPath = v === "area"
        ? `<polygon points="20,132 ${poly} 300,132" fill="${TONE_VAR[o.tone || "sky"]}" opacity="0.45"/>`
        : "";
      const dots = pts.map(([x, y, d]) => `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="5" fill="${TONE_VAR[o.tone || "sun"]}" stroke="var(--ink)" stroke-width="2"><title>${esc(d.label)}: ${d.val}</title></circle><text x="${x.toFixed(1)}" y="150" text-anchor="middle" font-size="11" font-weight="700" fill="currentColor">${esc(d.label)}</text>`).join("");
      svg = `<svg viewBox="0 0 320 160" class="lrdl-chart-svg" role="img" aria-label="${esc(o.title || "Line chart")}">${fillPath}<polyline points="${poly}" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>${dots}</svg>`;
    } else {
      let acc = 0;
      const r = 50, circ = 2 * Math.PI * r;
      const segs = items.map((d) => {
        const len = (d.val / total) * circ;
        const dash = `<circle cx="80" cy="80" r="${r}" fill="none" stroke="${d.color}" stroke-width="24" stroke-dasharray="${len.toFixed(2)} ${circ.toFixed(2)}" stroke-dashoffset="${(-acc).toFixed(2)}"><title>${esc(d.label)}: ${d.val}</title></circle>`;
        acc += len;
        return dash;
      }).join("");
      svg = `<div class="ch-donut-wrap"><svg viewBox="0 0 160 160" class="lrdl-chart-donut" role="img" aria-label="${esc(o.title || "Donut chart")}">${segs}<circle cx="80" cy="80" r="38" fill="var(--white)" stroke="var(--ink)" stroke-width="2"/><text x="80" y="85" text-anchor="middle" font-size="16" font-weight="900" fill="currentColor">${total}</text></svg><div class="ch-legend">${items.map((d) => `<span><i style="background:${d.color}"></i>${esc(d.label)} <b>${Math.round((d.val / total) * 100)}%</b></span>`).join("")}</div></div>`;
    }
    return `<figure ${box(o, { box: "sm", cls: "lrdl-chart" })} data-variant="${v}" data-anim="slide-up" data-anim-on="view">${o.title ? `<figcaption class="stat-l">${esc(o.title)}</figcaption>` : ""}${svg}</figure>`;
  },
});

/* ---- 2. media-player (variant: audio | video) ---- */
define("media-player", {
  ownAttrs: ["tone"],
  render: (o) => {
    const v = ["audio", "video"].includes(o.variant) ? o.variant : "audio";
    const title = o.title || (v === "video" ? "Motion System Reel" : "Paperback Radio — Ep. 09");
    const sub = o.sub || (v === "video" ? "02:14 · 60fps" : "LRDL Sound Lab");
    const screen = v === "video"
      ? `<div class="mp-screen"><div class="mp-art"><span class="mp-big-play" aria-hidden="true">▶</span></div></div>`
      : "";
    return `<div ${box(o, { box: "sm", cls: "lrdl-player" })} data-player data-variant="${v}" data-playing="false">${screen}<div class="mp-meta"><div><b>${esc(title)}</b><small>${esc(sub)}</small></div><button type="button" class="btn" data-kind="ghost" data-size="sm" data-mp-speed>1×</button></div><div class="mp-ctrl"><button type="button" class="mp-play" data-mp-play aria-label="Play">▶</button><input type="range" class="mp-scrub" min="0" max="100" value="28" aria-label="Seek"><span class="mp-time" data-mp-time>0:38</span></div></div>`;
  },
  wire: (root) => {
    root.querySelectorAll("[data-player]").forEach((host) => {
      if (host.__mp) return; host.__mp = true;
      const playBtn = host.querySelector("[data-mp-play]");
      const spdBtn = host.querySelector("[data-mp-speed]");
      const scrub = host.querySelector(".mp-scrub");
      const timeEl = host.querySelector("[data-mp-time]");
      const speeds = ["1×", "1.5×", "2×"];
      let si = 0, playing = false, iv = null;
      const fmt = (p) => { const s = Math.round((p / 100) * 134); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`; };
      const stop = () => { playing = false; host.dataset.playing = "false"; playBtn.textContent = "▶"; playBtn.setAttribute("aria-label", "Play"); clearInterval(iv); iv = null; };
      playBtn.addEventListener("click", () => {
        if (playing) { stop(); DS.haptic?.("tap", playBtn); return; }
        playing = true; host.dataset.playing = "true"; playBtn.textContent = "❚❚"; playBtn.setAttribute("aria-label", "Pause");
        DS.anim?.play(playBtn, "pop");
        DS.haptic?.("select", playBtn);
        iv = setInterval(() => {
          const next = (Number(scrub.value) + 1) % 101;
          scrub.value = String(next);
          if (timeEl) timeEl.textContent = fmt(next);
        }, 600);
      });
      scrub.addEventListener("input", () => { if (timeEl) timeEl.textContent = fmt(Number(scrub.value)); });
      spdBtn.addEventListener("click", () => { si = (si + 1) % speeds.length; spdBtn.textContent = speeds[si]; DS.anim?.play(spdBtn, "pulse"); });
      DS.component.cleanup(host, stop);
    });
  },
});

/* ---- 3. timer (variant: countdown | stopwatch) ---- */
define("timer", {
  ownAttrs: ["tone"],
  render: (o) => {
    const v = ["countdown", "stopwatch"].includes(o.variant) ? o.variant : "countdown";
    const startSec = v === "countdown" ? num(o.seconds, 25, 1, 3600) : 0;
    const fmt = `${String(Math.floor(startSec / 60)).padStart(2, "0")}:${String(startSec % 60).padStart(2, "0")}`;
    return `<div ${box(o, { box: "sm", cls: "lrdl-timer" })} data-timer data-variant="${v}" data-start="${startSec}"><span class="stat-l">${esc(o.label || (v === "countdown" ? "Focus Timer" : "Stopwatch"))}</span><b class="tm-readout" data-tm-out>${fmt}</b><div class="cluster"><button type="button" class="btn" data-kind="primary" data-size="sm" data-tm-go>Start</button><button type="button" class="btn" data-kind="ghost" data-size="sm" data-tm-rst>Reset</button></div></div>`;
  },
  wire: (root) => {
    root.querySelectorAll("[data-timer]").forEach((host) => {
      if (host.__tm) return; host.__tm = true;
      const mode = host.dataset.variant;
      const startVal = Number(host.dataset.start || 0);
      const out = host.querySelector("[data-tm-out]");
      const goBtn = host.querySelector("[data-tm-go]");
      const rstBtn = host.querySelector("[data-tm-rst]");
      let sec = startVal, iv = null;
      const paint = () => { out.textContent = `${String(Math.floor(sec / 60)).padStart(2, "0")}:${String(sec % 60).padStart(2, "0")}`; };
      const stop = () => { clearInterval(iv); iv = null; goBtn.textContent = "Start"; };
      goBtn.addEventListener("click", () => {
        if (iv) { stop(); DS.haptic?.("tap", goBtn); return; }
        goBtn.textContent = "Pause";
        DS.anim?.play(out, "pulse");
        iv = setInterval(() => {
          sec = mode === "countdown" ? Math.max(0, sec - 1) : sec + 1;
          paint();
          if (mode === "countdown" && sec === 0) { stop(); DS.haptic?.("success", host); DS.anim?.play(host, "bounce"); DS.fx?.confetti?.(host); }
        }, 1000);
      });
      rstBtn.addEventListener("click", () => { stop(); sec = startVal; paint(); DS.anim?.play(out, "pop"); });
      DS.component.cleanup(host, stop);
    });
  },
});

/* ---- 4. compare-plans (billing toggle monthly | yearly) ---- */
define("compare-plans", {
  render: () => {
    return `<div class="lrdl-cmp-plans" data-cmp-plans><div class="cp-toggle-row"><span class="stat-l">Billing</span><div class="lrdl-rg" data-variant="segmented"><div class="rg-items"><label class="lrdl-radio"><input type="radio" name="bill-mode" value="mo" checked><span>Monthly</span></label><label class="lrdl-radio"><input type="radio" name="bill-mode" value="yr"><span>Yearly (-20%)</span></label></div></div></div><div class="grid-3"><div class="lrdl-box lrdl-pricing" data-box="sm" data-lift><span class="stat-l">Starter</span><div class="pr-price"><b data-mo="$12" data-yr="$9">$12</b><span>/mo</span></div><p class="pr-desc">Core tokens & thin wrappers.</p></div><div class="lrdl-box lrdl-pricing is-popular" data-box="lg" data-lift data-variant="featured"><span class="badge pr-badge" data-version="pill" data-tone="rust" data-fill="solid">Best Value</span><span class="stat-l">Pro</span><div class="pr-price"><b data-mo="$29" data-yr="$23">$29</b><span>/mo</span></div><p class="pr-desc">Full engine, anim & app kit.</p></div><div class="lrdl-box lrdl-pricing" data-box="sm" data-lift><span class="stat-l">Team</span><div class="pr-price"><b data-mo="$79" data-yr="$63">$79</b><span>/mo</span></div><p class="pr-desc">Multi-brand palettes & priority.</p></div></div></div>`;
  },
  wire: (root) => {
    root.querySelectorAll("[data-cmp-plans]").forEach((host) => {
      if (host.__cpw) return; host.__cpw = true;
      host.addEventListener("change", (e) => {
        if (e.target.name !== "bill-mode") return;
        const yr = e.target.value === "yr";
        host.querySelectorAll("[data-mo]").forEach((el) => {
          DS.text?.swap?.(el, yr ? el.dataset.yr : el.dataset.mo, { effect: "slide", resize: false });
        });
        DS.haptic?.("select", host);
      });
    });
  },
});

/* ---- 5. spotlight (editorial hero card; variant: split | center | bold) ---- */
define("spotlight", {
  ownAttrs: ["tone"],
  render: (o) => {
    const v = ["split", "center", "bold"].includes(o.variant) ? o.variant : "split";
    const kicker = o.kicker ? `<span class="badge" data-version="pill" data-tone="${esc(o.tone || "sun")}" data-fill="solid">${esc(o.kicker)}</span>` : "";
    const actions = `<div class="cluster"><a class="btn" data-kind="primary" href="${esc(safeHref(o.href, "#app"))}">${esc(o.cta || "Explore Kit")}</a>${o.secondary ? `<a class="btn" data-kind="ghost" href="${esc(safeHref(o.href2, "#"))}">${esc(o.secondary)}</a>` : ""}</div>`;
    const art = v === "split" ? `<div class="hr-art" aria-hidden="true" data-parallax="-18"><div class="hr-orb is-a"></div><div class="hr-orb is-b"></div><div class="hr-orb is-c"></div></div>` : "";
    return `<header ${box(o, { box: "lg", cls: "lrdl-hero" })} data-variant="${v}"><div class="hr-copy">${kicker}<h2 class="hr-title">${esc(o.title || "Build faster with bold defaults.")}</h2><p class="hr-lead">${esc(o.text || "Shared animation engine, token-driven surfaces, and single-component flags.")}</p>${actions}</div>${art}</header>`;
  },
});

/* ---- 6. nav-bar (variant: classic | center | minimal) ---- */
define("nav-bar", {
  render: (o) => {
    const v = ["classic", "center", "minimal"].includes(o.variant) ? o.variant : "classic";
    const links = pairs(o.links || "Home|#;Features|#app;Pricing|#data;Docs|#arch").map(([t, h]) => `<a href="${esc(safeHref(h))}">${esc(t)}</a>`).join("");
    return `<nav ${box(o, { box: v === "minimal" ? "flat" : "sm", cls: "lrdl-navbar" })} data-variant="${v}" aria-label="${esc(o.brand || "Site navigation")}"><a class="nb-brand" href="#top">${esc(o.brand || "Paperback")}</a><div class="nb-links">${links}</div><button type="button" class="btn" data-kind="primary" data-size="sm">${esc(o.cta || "Get Started")}</button></nav>`;
  },
});

/* ---- 7. cookie-card (variant: bar | card | minimal) ---- */
define("cookie-card", {
  render: (o) => {
    const v = ["bar", "card", "minimal"].includes(o.variant) ? o.variant : "card";
    return `<div ${box(o, { box: v === "minimal" ? "flat" : "sm", cls: "lrdl-cookie" })} data-variant="${v}" data-cookie-card><div class="ck-copy"><b>${esc(o.title || "Privacy preferences")}</b><p>${esc(o.text || "Only essential local storage is used to save your theme and motion preferences.")}</p></div><div class="cluster"><button type="button" class="btn" data-kind="ghost" data-size="sm" data-ck-act>Decline</button><button type="button" class="btn" data-kind="primary" data-size="sm" data-ck-act>Accept</button></div></div>`;
  },
  wire: (root) => {
    root.querySelectorAll("[data-cookie-card]").forEach((card) => {
      if (card.__ckc) return; card.__ckc = true;
      card.querySelectorAll("[data-ck-act]").forEach((btn) => {
        btn.addEventListener("click", async () => {
          DS.haptic?.("close", btn);
          await DS.resize.expand(card, false, { duration: 220 });
        });
      });
    });
  },
});

/* ---- 8. shortcuts (variant: inline | card | list) ---- */
define("shortcuts", {
  render: (o) => {
    const v = ["inline", "card", "list"].includes(o.variant) ? o.variant : "list";
    const items = pairs(o.items || "Command palette|⌘K;Toggle theme|⇧T;Focus search|/;Close overlay|Esc");
    return `<div ${box(o, { box: v === "inline" ? "flat" : "sm", cls: "lrdl-shortcuts" })} data-variant="${v}">${items.map(([label, keys]) => `<div class="sc-row"><span>${esc(label)}</span><kbd class="kbd">${esc(keys)}</kbd></div>`).join("")}</div>`;
  },
});

/* ---- 9. map-card (variant: card | compact) ---- */
define("map-card", {
  render: (o) => {
    const v = ["card", "compact"].includes(o.variant) ? o.variant : "card";
    const addr = o.address || "742 Evergreen Terrace, San Francisco, CA";
    const mapSvg = `<svg viewBox="0 0 320 140" class="mc-svg" role="img" aria-label="Map preview"><rect width="320" height="140" fill="var(--tint-mint)"/><path d="M0 40 L320 55 M0 95 L320 82 M85 0 L72 140 M180 0 L195 140 M260 0 L250 140" stroke="var(--white)" stroke-width="10"/><path d="M0 40 L320 55 M0 95 L320 82 M85 0 L72 140 M180 0 L195 140 M260 0 L250 140" stroke="var(--ink)" stroke-width="1" opacity="0.2"/><circle cx="160" cy="70" r="20" fill="var(--rust)" opacity="0.28" class="mc-pulse"/><circle cx="160" cy="70" r="9" fill="var(--rust)" stroke="var(--ink)" stroke-width="2.5"/></svg>`;
    return `<div ${box(o, { box: "sm", cls: "lrdl-map" })} data-variant="${v}">${mapSvg}<div class="mc-foot"><div><b>${esc(o.title || "Studio HQ")}</b><small>${esc(addr)}</small></div><button type="button" class="btn" data-kind="ghost" data-size="sm" data-copy-addr="${esc(addr)}">Copy</button></div></div>`;
  },
  wire: (root) => {
    root.querySelectorAll("[data-copy-addr]").forEach((btn) => {
      if (btn.__ma) return; btn.__ma = true;
      btn.addEventListener("click", () => { DS.copy?.(btn.dataset.copyAddr); DS.anim?.play(btn, "pop"); });
    });
  },
});

/* ---- 10. upload-queue (variant: card | compact) ---- */
define("upload-queue", {
  render: (o) => {
    const v = ["card", "compact"].includes(o.variant) ? o.variant : "card";
    const files = pairs(o.items || "design-tokens.json|100;hero-banner.svg|68;motion-spec.pdf|24");
    return `<div ${box(o, { box: "sm", cls: "lrdl-uploads" })} data-variant="${v}" data-choreograph="cascade">${files.map(([name, pct]) => `<div class="uq-row"><div class="uq-head"><b>${esc(name)}</b><small>${esc(pct)}%</small></div><div class="rs-track"><i style="width:${num(pct, 0, 0, 100)}%;background:${num(pct, 0) >= 100 ? "var(--mint)" : "var(--sky)"}"></i></div></div>`).join("")}</div>`;
  },
});

/* ---- 11. qr-card (variant: card | mini) ---- */
define("qr-card", {
  render: (o) => {
    const v = ["card", "mini"].includes(o.variant) ? o.variant : "card";
    const url = o.url || "https://serverreset.github.io/LRDL/v9/";
    const cells = [];
    for (let y = 0; y < 9; y++) {
      for (let x = 0; x < 9; x++) {
        const corner = (x < 3 && y < 3) || (x > 5 && y < 3) || (x < 3 && y > 5);
        const bit = corner || ((x * 7 + y * 13 + x * y) % 3 === 0);
        if (bit) cells.push(`<rect x="${x * 10 + 5}" y="${y * 10 + 5}" width="8" height="8" rx="1.5" fill="var(--ink)"/>`);
      }
    }
    return `<div ${box(o, { box: "sm", cls: "lrdl-qr" })} data-variant="${v}"><svg viewBox="0 0 100 100" class="qr-svg" role="img" aria-label="QR code">${cells.join("")}</svg><div class="qr-meta"><b>${esc(o.title || "Share LRDL v9")}</b><small>${esc(url)}</small></div></div>`;
  },
});
