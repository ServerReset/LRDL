/* LRDL v9 — Rebuilt Derivative Component Library.
   Every component derives from orthogonal primitives (section, layout, text,
   box, btn, badge, meter, field, list, code, table, tabs, bar) with bold
   palette-token color fills, multiple visual versions, smooth animations,
   unified DS.motion / DS.haptic feedback, and zero horizontal scrolling. */

import { esc, has, list, pairs, num, uid, safeHref } from "./helpers.js";
import { DS } from "./runtime.js";
import { wireTabs } from "./kit.js";

const BOX_MODES = new Set(["none", "flat", "xs", "sm", "md", "lg", "xl", "soft", "glass"]);
const boxMode = (o, fb = "md") => {
  if (has(o, "flat")) return "flat";
  if (has(o, "glass")) return "glass";
  const raw = String(o.box || o.shadow || o.variant || fb).toLowerCase();
  return BOX_MODES.has(raw) ? raw : fb;
};

const toneAndFill = (o) => {
  const tone = o.tone ? ` data-tone="${esc(o.tone)}"` : "";
  const fill = o.fill ? ` data-fill="${esc(o.fill)}"` : "";
  const ver = o.version ? ` data-version="${esc(o.version)}"` : "";
  return `${tone}${fill}${ver}`;
};

const burstParticles = (originEl, mode = "confetti") => {
  if (!originEl || DS.reduced()) return;
  const r = originEl.getBoundingClientRect();
  const cx = r.left + r.width / 2;
  const cy = r.top + r.height / 2;
  const colors = ["var(--rust)", "var(--sun)", "var(--sky)", "var(--mint)", "var(--ink)"];
  const count = mode === "sparkle" ? 12 : 24;
  for (let i = 0; i < count; i++) {
    const p = document.createElement("span");
    const ang = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.45;
    const dist = (mode === "sparkle" ? 36 : 56) + Math.random() * (mode === "sparkle" ? 44 : 88);
    p.style.left = `${cx}px`;
    p.style.top = `${cy}px`;
    p.style.setProperty("--dx", `${(Math.cos(ang) * dist).toFixed(1)}px`);
    p.style.setProperty("--dy", `${(Math.sin(ang) * dist - (mode === "sparkle" ? 10 : 38)).toFixed(1)}px`);
    p.style.setProperty("--rot", `${(Math.random() * 640 - 320).toFixed(0)}deg`);
    if (mode === "sparkle") {
      p.className = "v9-sparkle";
      p.textContent = i % 2 === 0 ? "✦" : "★";
      p.style.color = colors[i % colors.length];
    } else {
      const shape = i % 3 === 0 ? " is-round" : i % 3 === 1 ? " is-strip" : "";
      p.className = `v9-confetti${shape}`;
      p.style.background = colors[i % colors.length];
    }
    document.body.appendChild(p);
    setTimeout(() => p.remove(), 820);
  }
};

export const corePack = {
  /* 1. section — page landmarks & theme scopes (kind=section|hero|palette) */
  section: (o, body) => {
    const kind = String(o.kind || o.version || "section").toLowerCase();
    if (kind === "hero") {
      const titleHtml = o.em
        ? esc(o.title || "").replace(esc(o.em), `<em>${esc(o.em)}</em>`)
        : esc(o.title || "");
      return `<header class="hero"${o.id ? ` id="${esc(o.id)}"` : ""}>${o.kicker ? `<span class="hero-kicker">${esc(o.kicker)}</span>` : ""}<h1 class="hero-title">${titleHtml}</h1>${o.lead ? `<p class="hero-lead">${esc(o.lead)}</p>` : ""}${body || ""}</header>`;
    }
    if (kind === "palette") {
      return `<div data-palette="${esc(o.name || "default")}">${body || ""}</div>`;
    }
    return `<section class="section"${o.id ? ` id="${esc(o.id)}"` : ""}${o.nav ? ` data-nav="${esc(o.nav)}"` : ""}>${o.kicker ? `<span class="hero-kicker">${esc(o.kicker)}</span>` : ""}${o.title ? `<h2 class="h2">${esc(o.title)}</h2>` : ""}${o.lead ? `<p class="lead">${esc(o.lead)}</p>` : ""}${body || ""}</section>`;
  },

  /* 2. layout — flow, grids & separators (kind=stack|cluster|split|grid|sidebar|center|bento|divider|sep) */
  layout: (o, body) => {
    const kind = String(o.kind || o.version || "stack").toLowerCase();
    if (kind === "divider") return `<hr class="divider">`;
    if (kind === "sep") return `<span class="sep" aria-hidden="true"></span>`;
    if (kind === "grid") {
      const cols = o.cols === "2" ? " grid-2" : o.cols === "3" ? " grid-3" : o.cols === "4" ? " grid-4" : "";
      return `<div class="grid${cols}">${body || ""}</div>`;
    }
    if (kind === "bento") return `<div class="bento">${body || ""}</div>`;
    if (kind === "split") return `<div class="split">${body || ""}</div>`;
    if (kind === "sidebar") return `<div class="sidebar-lay">${body || ""}</div>`;
    if (kind === "center") return `<div class="center">${body || ""}</div>`;
    if (kind === "cluster") return `<div class="cluster">${body || ""}</div>`;
    return `<div class="stack">${body || ""}</div>`;
  },

  /* 3. text — typography & expressive display derivatives
        (type=p|h2|h3|h4|prose|span|kbd|inline|raw|poster|display|gradient|highlight|wobbly|marquee|typewriter) */
  text: (o, body) => {
    const t = String(o.type || o.version || "p").toLowerCase();
    const idAttr = o.id ? ` id="${esc(o.id)}"` : "";
    const content = body || esc(o.text || "");
    if (t === "raw") return body || o.html || "";
    if (t === "inline") return content;
    if (t === "span") return `<span${o.cls ? ` class="${esc(o.cls)}"` : ""}${idAttr}>${content}</span>`;
    if (t === "kbd") return `<kbd class="kbd">${content}</kbd>`;
    if (t === "h2" || t === "h3" || t === "h4") return `<${t} class="${t}"${idAttr}>${content}</${t}>`;
    if (t === "prose") return `<div class="prose"${idAttr}>${content}</div>`;
    if (t === "poster" || t === "display") {
      const rawText = String(o.text || body || "BOLD & ALIVE!");
      const style = String(o.style || o.version || "stack").toLowerCase();
      const tone = o.tone ? ` data-tone="${esc(o.tone)}"` : "";
      return `<div class="poster-text"${idAttr}${tone} data-poster="${esc(style)}" data-poster-pop tabindex="0" role="button" aria-label="${esc(rawText)}"><span>${esc(rawText)}</span></div>`;
    }
    if (t === "gradient") {
      return `<p class="grad-text"${idAttr}>${content}</p>`;
    }
    if (t === "highlight") {
      const tone = o.tone ? ` data-tone="${esc(o.tone)}"` : "";
      return `<mark class="hl-text"${idAttr}${tone}>${content}</mark>`;
    }
    if (t === "wobbly") {
      const raw = String(o.text || body || "Boing!");
      let ci = 0;
      const letters = raw
        .split(" ")
        .map((w) => `<span class="wobble-word">${[...w].map((ch) => `<span style="--i:${ci++}">${esc(ch)}</span>`).join("")}</span>`)
        .join(" ");
      return `<p class="wobbly-text"${idAttr} data-wobbly tabindex="0" aria-label="${esc(raw)}">${letters}</p>`;
    }
    if (t === "marquee") {
      const items = list(o.items || o.text || "Paper|Ink|Springs|Haptics|Tokens|Color|Confetti|Zero Scroll");
      const row = items.map((it) => `<span>${esc(it)}</span><i aria-hidden="true">✦</i>`).join("");
      const tone = o.tone ? ` data-tone="${esc(o.tone)}"` : "";
      return `<div class="marquee"${idAttr}${tone} role="region" aria-label="Ticker"><div class="marquee-track">${row}${row}</div></div>`;
    }
    if (t === "typewriter") {
      const phrases = list(o.items || o.text || "Built on one box engine.|Animated with GPU springs.|Zero horizontal scroll.|100% live palette tokens.");
      const tone = o.tone ? ` data-tone="${esc(o.tone)}"` : "";
      return `<button type="button" class="lrdl-box typewriter-pill" data-box="sm" data-box-lift${idAttr}${tone} data-typewriter data-phrases="${esc(JSON.stringify(phrases))}" aria-label="Cycle tagline"><span class="tw-prefix" aria-hidden="true">▸</span><span class="tw-out">${esc(phrases[0] || "")}</span><span class="tw-caret" aria-hidden="true"></span></button>`;
    }
    return `<p${idAttr}>${content}</p>`;
  },

  /* 4. box — all .lrdl-box surfaces & derivatives
        (kind=box|panel|card|notice|callout|quote|stat|fold|sticker|ticket|ribbon|polaroid|stamp|flip-card|checklist|reactions|timeline) */
  box: (o, body) => {
    const kind = String(o.kind || "box").toLowerCase();
    const tf = toneAndFill(o);

    if (kind === "sticker") {
      const tilt = esc(o.tilt || "-2deg");
      return `<div class="lrdl-box box-sticker" data-box="${boxMode(o, "lg")}" data-box-lift${tf} data-haptic="tap" style="--tilt:${tilt}">${o.badge ? `<span class="sticker-kicker">${esc(o.badge)}</span>` : ""}${o.title ? `<h3 class="h3">${esc(o.title)}</h3>` : ""}${o.text ? `<p>${esc(o.text)}</p>` : ""}${body || ""}</div>`;
    }
    if (kind === "ticket") {
      return `<div class="lrdl-box box-ticket" data-box="${boxMode(o, "md")}" data-box-lift${tf} data-haptic="tap"><div class="ticket-main">${o.kicker ? `<span class="hero-kicker">${esc(o.kicker)}</span>` : ""}${o.title ? `<h3 class="h3">${esc(o.title)}</h3>` : ""}${o.text ? `<p>${esc(o.text)}</p>` : ""}${body || ""}</div><div class="ticket-stub"><b>${esc(o.stub || o.code || "NO.09")}</b><small>${esc(o.sub || "PASS")}</small></div></div>`;
    }
    if (kind === "callout") {
      const icon = o.icon || (o.tone === "rust" ? "!" : o.tone === "mint" ? "✓" : o.tone === "sun" ? "★" : "i");
      return `<div class="lrdl-box box-callout" data-box="${boxMode(o, "sm")}"${tf}><span class="callout-ico" aria-hidden="true">${esc(icon)}</span><div class="callout-body">${o.title ? `<b>${esc(o.title)}</b>` : ""}${o.text ? `<p>${esc(o.text)}</p>` : ""}${body || ""}</div></div>`;
    }
    if (kind === "ribbon") {
      return `<div class="lrdl-box box-ribbon" data-box="${boxMode(o, "md")}" data-box-lift${tf}>${o.label ? `<span class="ribbon-tag">${esc(o.label)}</span>` : ""}${o.title ? `<h3 class="h3">${esc(o.title)}</h3>` : ""}${o.text ? `<p>${esc(o.text)}</p>` : ""}${body || ""}</div>`;
    }
    if (kind === "polaroid") {
      return `<figure class="lrdl-box box-polaroid" data-box="${boxMode(o, "md")}" data-box-lift${tf} data-haptic="tap"><div class="polaroid-art">${body || `<span>${esc(o.art || "✦")}</span>`}</div><figcaption>${esc(o.title || o.text || "Snapshot")}</figcaption></figure>`;
    }
    if (kind === "stamp") {
      return `<button type="button" class="lrdl-box box-stamp" data-box="flat"${tf} data-stamp-pop><span>${esc(o.text || o.title || "APPROVED")}</span></button>`;
    }
    if (kind === "flip-card") {
      const frontTitle = o.title || "Tap to flip";
      const frontText = o.front || o.text || "Front face — click or press Enter to reveal the back.";
      const backTitle = o.backTitle || o["back-title"] || "Revealed!";
      const backText = o.back || "Smooth 3D CSS flip with spring bounce and tactile haptic feedback.";
      return `<button type="button" class="flip-card" data-flip-card aria-pressed="false"${tf}><span class="flip-inner"><span class="lrdl-box flip-face flip-front" data-box="${boxMode(o, "md")}"${tf}><span class="flip-hint">FLIP ↻</span><h3 class="h3">${esc(frontTitle)}</h3><p>${esc(frontText)}</p></span><span class="lrdl-box flip-face flip-back" data-box="${boxMode(o, "md")}" data-tone="${esc(o.backTone || o.tone || "ink")}" data-fill="solid"><span class="flip-hint">BACK ↺</span><h3 class="h3">${esc(backTitle)}</h3><p>${esc(backText)}</p></span></span></button>`;
    }
    if (kind === "checklist") {
      const items = pairs(o.items || "Bold palette fills|done;Animated sliders|done;Confetti on 100%;Zero horizontal scroll");
      const rows = items.map(([label, state], idx) => {
        const done = String(state || "").toLowerCase() === "done";
        const cid = uid("chk");
        return `<label class="chk-row${done ? " is-done" : ""}" for="${cid}"><input id="${cid}" type="checkbox"${done ? " checked" : ""} data-chk-item="${idx}"><span class="chk-box-mark" aria-hidden="true">✓</span><span class="chk-txt">${esc(label)}</span></label>`;
      }).join("");
      const doneN = items.filter(([, st]) => String(st || "").toLowerCase() === "done").length;
      return `<div class="lrdl-box v9-checklist" data-box="${boxMode(o, "md")}"${tf} data-checklist><div class="chk-head"><h3 class="h3">${esc(o.title || "Checklist")}</h3><span class="badge" data-version="pill" data-tone="mint" data-chk-count>${doneN}/${items.length}</span></div><div class="chk-rows">${rows}</div></div>`;
    }
    if (kind === "reactions") {
      const items = pairs(o.items || "🔥|12;🎉|9;💖|7;⚡|5;🚀|4");
      const btns = items.map(([emoji, count]) => `<button type="button" class="react-btn" data-react-btn aria-pressed="false"><span class="react-ico">${esc(emoji)}</span><span class="react-n" data-react-n>${num(count, 1, 0)}</span></button>`).join("");
      return `<div class="lrdl-box v9-reactions" data-box="${boxMode(o, "sm")}"${tf} data-reactions>${o.title || o.label ? `<span class="react-label">${esc(o.title || o.label)}</span>` : ""}<div class="cluster">${btns}</div></div>`;
    }
    if (kind === "timeline") {
      const items = pairs(o.items || "v1|Started with paper and ink;v5|Added adaptive dark palettes;v9|Unified one box, motion & haptic engine;v10|Bold color fills, animated sliders & playful derivatives");
      const rows = items.map(([tag, desc], i) => `<li class="tl-item" style="--ti:${i}"><span class="tl-dot" aria-hidden="true"></span><div class="tl-body"><b>${esc(tag)}</b><p>${esc(desc)}</p></div></li>`).join("");
      return `<div class="lrdl-box v9-timeline" data-box="${boxMode(o, "md")}"${tf}>${o.title ? `<h3 class="h3">${esc(o.title)}</h3>` : ""}<ol class="tl-list">${rows}</ol></div>`;
    }
    if (kind === "notice") {
      const icon = o.tone === "rust" ? "!" : o.tone === "mint" ? "✓" : o.tone === "sun" ? "★" : "i";
      return `<div class="lrdl-box notice" data-box="${boxMode(o, "sm")}"${tf} role="${o.tone === "rust" ? "alert" : "note"}"><span class="notice-ico" aria-hidden="true">${icon}</span><div class="notice-body">${o.title ? `<b>${esc(o.title)}</b>` : ""}<p>${body || esc(o.text || "")}</p></div></div>`;
    }
    if (kind === "quote") {
      return `<blockquote class="lrdl-box v9-quote" data-box="${boxMode(o, "sm")}" data-tone="${esc(o.tone || "sun")}"${o.fill ? ` data-fill="${esc(o.fill)}"` : ""}><span class="quote-mark" aria-hidden="true">“</span><p>${body || esc(o.text || "")}</p>${o.by ? `<small>— ${esc(o.by)}</small>` : ""}</blockquote>`;
    }
    if (kind === "stat") {
      return `<div class="lrdl-box stat" data-box="${boxMode(o, "sm")}" data-box-lift${tf}><span class="stat-l">${esc(o.label || "Metric")}</span><span class="stat-v">${esc(o.value || "0")}</span>${o.delta || o.note ? `<span class="stat-d">${esc(o.delta || "")}${o.delta && o.note ? " · " : ""}${esc(o.note || "")}</span>` : ""}</div>`;
    }
    if (kind === "fold") {
      return `<details class="lrdl-box fold" data-box="${boxMode(o, "sm")}"${tf}${has(o, "open") ? " open" : ""}><summary><span>${esc(o.title || "Details")}</span><span class="fold-plus" aria-hidden="true">+</span></summary><div class="fold-body">${body || esc(o.text || "")}</div></details>`;
    }
    const defBox = kind === "card" ? "sm" : "md";
    const lift = has(o, "lift") || kind === "panel" || kind === "card" ? " data-box-lift" : "";
    return `<div class="lrdl-box" data-box="${boxMode(o, defBox)}"${lift}${tf}>${o.title ? `<h3 class="h3">${esc(o.title)}</h3>` : ""}${o.text ? `<p>${esc(o.text)}</p>` : ""}${body || ""}</div>`;
  },

  /* 5. btn — interactive actions & playful triggers
        (kind=default|primary|ghost|accent|chunky|confetti|sparkle|jello|magnetic|pill-glow|skip) */
  btn: (o, body) => {
    const rawLabel = body || esc(o.text || o.label || "Action");
    const label = has(o, "arrow") ? `${rawLabel} <span class="btn-arrow" aria-hidden="true">→</span>` : rawLabel;
    const kind = String(o.kind || "").toLowerCase();
    if (kind === "skip") {
      return `<a class="skip" href="${esc(safeHref(o.href, "#main"))}">${body || esc(o.text || "Skip to content")}</a>`;
    }
    const isConfetti = has(o, "confetti") || kind === "confetti";
    const isSparkle = has(o, "sparkle") || kind === "sparkle";
    const isJello = kind === "jello";
    const isMag = kind === "magnetic";
    const attrs = `class="btn"${o.kind ? ` data-kind="${esc(o.kind)}"` : ""}${o.size ? ` data-size="${esc(o.size)}"` : ""}${o.tone ? ` data-tone="${esc(o.tone)}"` : ""}${isConfetti ? " data-confetti" : ""}${isSparkle ? " data-sparkle" : ""}${isJello ? " data-jello" : ""}${isMag ? " data-magnetic" : ""}`;
    if (o.href) return `<a ${attrs} href="${esc(safeHref(o.href))}">${label}</a>`;
    return `<button type="button" ${attrs}>${label}</button>`;
  },

  /* 6. badge — inline status, taxonomy pills & clickable pill links
        (version=badge|tag|chip|pill|dot|sparkle|stamp|solid|outline) */
  badge: (o, body) => {
    const ver = esc(o.version || o.variant || "badge");
    const tone = o.tone ? ` data-tone="${esc(o.tone)}"` : "";
    const fill = o.fill ? ` data-fill="${esc(o.fill)}"` : "";
    const inner = body || esc(o.text || o.label || "Badge");
    if (o.href) {
      return `<a class="badge badge-link" data-version="${ver}"${tone}${fill} href="${esc(safeHref(o.href))}">${inner}</a>`;
    }
    return `<span class="badge" data-version="${ver}"${tone}${fill}>${inner}</span>`;
  },

  /* 7. meter — progress / gauge bars & radial ring
        (version=default|striped|segmented|rainbow|glow|radial) */
  meter: (o) => {
    const max = num(o.max, 100, 1);
    const val = num(o.value, 0, 0, max);
    const pct = Math.round((val / max) * 100);
    const p = (val / max).toFixed(3);
    const ver = String(o.version || o.variant || "").toLowerCase();
    const tone = o.tone ? ` data-tone="${esc(o.tone)}"` : "";
    if (ver === "radial") {
      const r = 38;
      const circ = (2 * Math.PI * r).toFixed(2);
      const off = (Number(circ) * (1 - val / max)).toFixed(2);
      return `<div class="lrdl-box meter-radial" data-box="sm" data-box-lift${tone} role="progressbar" aria-label="${esc(o.label || "Progress")}" aria-valuemin="0" aria-valuemax="${max}" aria-valuenow="${val}"><svg viewBox="0 0 96 96" aria-hidden="true"><circle class="mr-track" cx="48" cy="48" r="${r}"/><circle class="mr-fill" cx="48" cy="48" r="${r}" stroke-dasharray="${circ}" stroke-dashoffset="${off}"/></svg><div class="mr-meta"><b>${esc(o.text || `${pct}%`)}</b><span>${esc(o.label || "Score")}</span></div></div>`;
    }
    const verAttr = ver ? ` data-version="${esc(ver)}"` : "";
    return `<div class="meter"${tone}${verAttr}><div class="meter-head"><span>${esc(o.label || "Progress")}</span><span class="meter-val">${esc(o.text || `${pct}%`)}</span></div><div class="meter-track" role="progressbar" aria-valuemin="0" aria-valuemax="${max}" aria-valuenow="${val}"><i class="meter-fill" style="--p:${p}"></i></div></div>`;
  },

  /* 8. field — all form & tactile value controls
        (kind=input|switch|segmented|stepper|rating|slider|wiggly-slider|emoji-slider|color-slider|elastic-slider|stepped-slider) */
  field: (o) => {
    const kind = String(o.kind || "input").toLowerCase();
    const tone = o.tone ? ` data-tone="${esc(o.tone)}"` : "";
    if (kind === "switch") {
      return `<label class="switch"${tone}><input type="checkbox"${has(o, "checked") ? " checked" : ""}><span class="track" aria-hidden="true"></span><span>${esc(o.label || "Toggle")}</span></label>`;
    }
    if (kind === "segmented") {
      const name = uid("seg");
      const items = list(o.items || "One|Two|Three");
      return `<div class="segmented" role="radiogroup" aria-label="${esc(o.label || "Options")}"${tone}>${items.map((it, i) => `<label><input type="radio" name="${name}" value="${esc(it)}"${i === 0 ? " checked" : ""}><span>${esc(it)}</span></label>`).join("")}</div>`;
    }
    if (kind === "rating") {
      const max = num(o.max, 5, 3, 10);
      const val = num(o.value, 4, 0, max);
      const stars = Array.from({ length: max }, (_, i) => `<button type="button" class="star-btn${i < val ? " is-on" : ""}" data-star="${i + 1}" aria-label="${i + 1} of ${max} stars" aria-pressed="${i < val}">★</button>`).join("");
      return `<div class="lrdl-box rating-field" data-box="sm" data-rating data-value="${val}"${tone}><div class="meter-head"><span>${esc(o.label || "Rate the feel")}</span><output data-rating-out>${val} / ${max}</output></div><div class="star-row" role="group" aria-label="${esc(o.label || "Star rating")}">${stars}</div></div>`;
    }
    if (kind.endsWith("slider")) {
      const id = uid("sl");
      const min = num(o.min, 0), max = num(o.max, kind === "color-slider" ? 360 : 100);
      const val = num(o.value, Math.round((min + max) / 2), min, max);
      const step = num(o.step, 1, 0.01);
      if (kind === "wiggly-slider") {
        return `<div class="slider-field slider-wiggly" data-wiggly-slider${tone}><div class="meter-head"><label for="${id}">${esc(o.label || "Wiggle factor")}</label><output>${val}</output></div><div class="wiggly-wrap"><svg class="wiggly-svg" viewBox="0 0 320 36" preserveAspectRatio="none" aria-hidden="true"><path class="wiggly-bg" d=""/><path class="wiggly-fg" d=""/></svg><input id="${id}" class="slider wiggly-input" type="range" min="${min}" max="${max}" step="${step}" value="${val}"></div></div>`;
      }
      if (kind === "emoji-slider") {
        return `<div class="slider-field slider-emoji" data-emoji-slider${tone}><div class="meter-head"><label for="${id}">${esc(o.label || "Vibe check")}</label><output class="emoji-out">😄 ${val}</output></div><input id="${id}" class="slider" type="range" min="${min}" max="${max}" step="${step}" value="${val}"></div>`;
      }
      if (kind === "color-slider") {
        return `<div class="slider-field slider-color" data-color-slider${tone}><div class="meter-head"><label for="${id}">${esc(o.label || "Hue spectrum")}</label><output class="color-out"><i class="hue-dot" aria-hidden="true"></i><span>${val}°</span></output></div><input id="${id}" class="slider" type="range" min="${min}" max="${max}" step="${step}" value="${val}"></div>`;
      }
      if (kind === "elastic-slider") {
        return `<div class="slider-field slider-elastic" data-elastic-slider${tone}><div class="meter-head"><label for="${id}">${esc(o.label || "Elastic spring")}</label><output>${val}</output></div><div class="elastic-wrap"><span class="elastic-bubble" aria-hidden="true">${val}</span><input id="${id}" class="slider" type="range" min="${min}" max="${max}" step="${step}" value="${val}"></div></div>`;
      }
      if (kind === "stepped-slider") {
        const notches = Math.min(11, Math.max(3, Math.round((max - min) / step) + 1));
        const dots = Array.from({ length: notches }, (_, i) => `<i style="--np:${((i / (notches - 1)) * 100).toFixed(2)}%"></i>`).join("");
        return `<div class="slider-field slider-stepped" data-stepped-slider${tone}><div class="meter-head"><label for="${id}">${esc(o.label || "Detent notches")}</label><output>${val}</output></div><div class="stepped-wrap"><div class="stepped-dots" aria-hidden="true">${dots}</div><input id="${id}" class="slider" type="range" min="${min}" max="${max}" step="${step}" value="${val}"></div></div>`;
      }
      const ver = o.version ? ` data-version="${esc(o.version)}"` : "";
      return `<div class="slider-field"${tone}${ver}><div class="meter-head"><label for="${id}">${esc(o.label || "Value")}</label><output>${val}</output></div><input id="${id}" class="slider" type="range" min="${min}" max="${max}" step="${step}" value="${val}"></div>`;
    }
    if (kind === "stepper") {
      const min = num(o.min, 0), max = num(o.max, 20), val = num(o.value, 3, min, max);
      return `<div class="stepper" data-stepper data-min="${min}" data-max="${max}" role="group" aria-label="${esc(o.label || "Counter")}"${tone}><button type="button" data-step="-1" aria-label="Decrease">−</button><output data-value aria-live="polite">${val}</output><button type="button" data-step="1" aria-label="Increase">+</button></div>`;
    }
    const id = uid("fld");
    const type = o.type || "text";
    if (type === "textarea") return `<div class="field"><label for="${id}">${esc(o.label || "Text")}</label><textarea id="${id}" class="textarea" rows="${num(o.rows, 3, 1, 12)}" placeholder="${esc(o.placeholder || "")}"></textarea></div>`;
    return `<div class="field"><label for="${id}">${esc(o.label || "Field")}</label><input id="${id}" class="input" type="${esc(type)}" placeholder="${esc(o.placeholder || "")}" value="${esc(o.value || "")}"></div>`;
  },

  /* 9. list — collections, definitions & shortcuts (type=ul|ol|kv|keys) */
  list: (o) => {
    const t = has(o, "ordered") ? "ol" : String(o.type || o.version || "ul").toLowerCase();
    if (t === "kv") {
      return `<dl class="kv-list">${pairs(o.items).map(([k, v]) => `<div class="kv-row"><dt>${esc(k)}</dt><dd>${esc(v)}</dd></div>`).join("")}</dl>`;
    }
    if (t === "keys") {
      return `<div class="stack stack-tight">${pairs(o.items).map(([k, l]) => `<div class="cluster cluster-between"><span>${esc(l)}</span><span class="cluster cluster-tight">${k.split("+").map((x) => `<kbd class="kbd">${esc(x.trim())}</kbd>`).join("")}</span></div>`).join("")}</div>`;
    }
    const tag = t === "ol" ? "ol" : "ul";
    return `<${tag}>${list(o.items).map((x) => `<li>${esc(x)}</li>`).join("")}</${tag}>`;
  },

  /* 9a. Front-door & editorial helpers (links, tags, shelf, accordion, footer, rule) */
  links: (o) => {
    const items = list(o.items).map((x) => {
      const [t, href] = x.split("|");
      return `<a class="badge badge-link" data-version="pill" href="${esc(safeHref((href || "").trim()))}">${esc((t || "").trim())}</a>`;
    }).join("");
    return `<div class="cluster">${items}</div>`;
  },
  tags: (o) => {
    const items = list(o.items).map((x) => {
      const [t, tone] = x.split("|");
      return `<span class="badge" data-version="tag"${tone ? ` data-tone="${esc(tone.trim())}"` : ""}>${esc((t || "").trim())}</span>`;
    }).join("");
    return `<div class="cluster">${items}</div>`;
  },
  shelf: (o, body) => `<div class="shelf">${o.label ? `<p class="hero-kicker">${esc(o.label)}</p>` : ""}<div class="shelf-track">${body || ""}</div></div>`,
  card: (o, body) => corePack.box({ ...o, kind: "card" }, body),
  accordion: (o) => {
    const items = list(o.items).map((x) => {
      const i = x.indexOf("|");
      const q = i >= 0 ? x.slice(0, i) : x;
      const a = i >= 0 ? x.slice(i + 1) : "";
      return corePack.box({ kind: "fold", title: q.trim(), text: a.trim(), tone: o.tone }, "");
    }).join("");
    return `<div class="stack stack-tight">${items}</div>`;
  },
  footer: (o) => {
    const links = list(o.links).map((x) => {
      const [t, href] = x.split("|");
      return `<a class="badge badge-link" data-version="pill" href="${esc(safeHref((href || "").trim()))}">${esc((t || "").trim())}</a>`;
    }).join("");
    return `<footer class="section" style="padding-top:0"><div class="wrap"><div class="lrdl-box" data-box="md"><div class="cluster cluster-between" style="align-items:flex-start"><div><p class="hero-kicker">${esc(o.brand || "")}</p><p>${esc(o.note || "")}</p></div><div class="cluster">${links}</div></div></div></div></footer>`;
  },
  rule: (o, body) => {
    const n = esc(o.n || o.num || o.number || "");
    return `<div class="row rule"><span class="rule-num">${n}</span><div class="rule-copy">${o.title ? `<div class="row-label">${esc(o.title)}</div>` : ""}${o.text ? `<div class="row-sub">${esc(o.text)}</div>` : ""}${body || ""}</div></div>`;
  },

  /* 10. code — zero-scroll wrapping code, diff & terminal blocks with copy button */
  code: (o, body) => {
    const kind = String(o.version || o.kind || "code").toLowerCase();
    const raw = body || String(o.text || o.lines || "").replace(/\\n/g, "\n");
    const lines = raw.split(/[;\n]/).filter(Boolean);
    const plain = lines.join("\n");
    const inner = kind === "diff"
      ? lines.map((l) => `<span class="${l[0] === "+" ? "add" : l[0] === "-" ? "del" : ""}">${esc(l)}</span>`).join("")
      : kind === "terminal"
        ? lines.map((l) => `<span class="term-line"><i>$</i> ${esc(l.replace(/^\$\s*/, ""))}</span>`).join("")
        : esc(plain);
    const dots = kind === "terminal" ? `<span class="code-dots" aria-hidden="true"><i></i><i></i><i></i></span>` : "";
    const label = esc(o.label || (kind === "diff" ? "Diff" : kind === "terminal" ? "Terminal" : "Code"));
    return `<div class="lrdl-box code-shell" data-box="sm" data-kind="${esc(kind)}"><div class="code-head">${dots}<span>${label}</span><button type="button" class="code-copy" data-copy-code="${esc(plain)}">Copy</button></div><pre class="code-box" tabindex="0" role="region" aria-label="${label}"><code>${inner}</code></pre></div>`;
  },

  /* 11. table — responsive zero-horizontal-scroll table */
  table: (o) => {
    const head = list(o.head || "Name|Role|Status");
    const rows = pairs(o.rows || "Box|Surface|Live;Motion|Springs|Live;Haptics|Feedback|Live");
    const tone = o.tone ? ` data-tone="${esc(o.tone)}"` : "";
    return `<div class="lrdl-box table-wrap" data-box="sm"${tone}><table class="v9-table"><thead><tr>${head.map((h) => `<th scope="col">${esc(h)}</th>`).join("")}</tr></thead><tbody>${rows.map((r) => `<tr>${r.map((c, ci) => `<td data-label="${esc(head[ci] || "")}">${esc(c)}</td>`).join("")}</tr>`).join("")}</tbody></table></div>`;
  },

  /* 12. tabs — wrapping ARIA tablist + animated panels */
  tabs: (o) => {
    const id = uid("tabs");
    const rows = pairs(o.items || "Overview|Clean unified primitives.;Motion|GPU-composited springs.;Haptics|One tactile engine.");
    const tone = o.tone ? ` data-tone="${esc(o.tone)}"` : "";
    return `<div class="v9-tabs" data-v9-tabs${tone}><div class="v9-tabs-bar" role="tablist">${rows.map(([l], i) => `<button type="button" role="tab" class="v9-tab" id="${id}-t${i}" aria-controls="${id}-p${i}" aria-selected="${i === 0}" tabindex="${i === 0 ? 0 : -1}">${esc(l)}</button>`).join("")}</div>${rows.map(([, c], i) => `<div class="lrdl-box v9-tabpanel" data-box="sm" role="tabpanel" id="${id}-p${i}" aria-labelledby="${id}-t${i}"${i ? " hidden" : ""}><p>${esc(c)}</p></div>`).join("")}</div>`;
  },

  /* 13. bar — morphing nav bar & declarative bar pages (kind=bar|page) */
  bar: (o, body) => {
    if (String(o.kind || "").toLowerCase() === "page") {
      const id = String(o.id || o.name || "page").toLowerCase().replace(/[^a-z0-9_-]/g, "-");
      return `<template data-bar-page id="${esc(id)}" data-label="${esc(o.label || o.title || id)}"${has(o, "searchable") ? " data-searchable" : ""}>${body || esc(o.text || "")}</template>`;
    }
    return `<lrdl-bar brand="${esc(o.brand || "Paperback")}"${o.mark ? ` mark="${esc(o.mark)}"` : ""}${o.items ? ` items="${esc(o.items)}"` : ""}></lrdl-bar>`;
  },
};

DS.addWirer((root) => {
  /* Wiggly animated SVG sine-wave slider (syncs with wireSliders visual spring) */
  root.querySelectorAll("[data-wiggly-slider]").forEach((wrap) => {
    if (wrap.__ws) return; wrap.__ws = true;
    const inp = wrap.querySelector("input[type=range]");
    const out = wrap.querySelector("output");
    const bg = wrap.querySelector(".wiggly-bg");
    const fg = wrap.querySelector(".wiggly-fg");
    if (!inp || !bg || !fg) return;
    let phase = 0, raf = 0, active = false;
    const min = Number(inp.min || 0), max = Number(inp.max || 100);
    const draw = () => {
      const val = Number(inp.value);
      const visPct = typeof inp.__visPct === "number" ? inp.__visPct : ((val - min) / Math.max(1, max - min)) * 100;
      const t = Math.max(0, Math.min(1, visPct / 100));
      const amp = 2.5 + t * 11;
      const freq = 0.045 + t * 0.068;
      const splitX = t * 320;
      const build = (xMax) => {
        let d = "";
        const n = Math.max(2, Math.round(xMax / 4));
        for (let i = 0; i <= n; i++) {
          const x = (i / n) * xMax;
          const y = 18 + Math.sin(x * freq + phase) * amp;
          d += (i === 0 ? "M" : "L") + x.toFixed(1) + "," + y.toFixed(1);
        }
        return d;
      };
      bg.setAttribute("d", build(320));
      fg.setAttribute("d", splitX > 2 ? build(splitX) : "M0,18L0,18");
      if (out) out.textContent = String(val);
      if (active && !DS.reduced()) { phase += 0.2 + t * 0.22; raf = requestAnimationFrame(draw); }
      else { raf = 0; }
    };
    const start = () => { active = true; if (!raf) draw(); };
    const stop = () => { active = false; };
    inp.addEventListener("pointerdown", start);
    inp.addEventListener("focus", start);
    inp.addEventListener("pointerup", stop);
    inp.addEventListener("pointercancel", stop);
    inp.addEventListener("blur", stop);
    inp.addEventListener("lrdl:slvis", () => { if (!raf) draw(); });
    inp.addEventListener("input", () => { if (!raf) draw(); });
    draw();
  });

  /* Emoji mood slider */
  const MOODS = ["😴", "🥱", "🙂", "😄", "🤩", "🔥", "🚀"];
  const MOOD_TONES = ["var(--sky)", "var(--sky)", "var(--mint)", "var(--mint)", "var(--sun)", "var(--rust)", "var(--rust)"];
  root.querySelectorAll("[data-emoji-slider]").forEach((wrap) => {
    if (wrap.__es) return; wrap.__es = true;
    const inp = wrap.querySelector("input[type=range]");
    const out = wrap.querySelector(".emoji-out");
    if (!inp || !out) return;
    const min = Number(inp.min || 0), max = Number(inp.max || 100);
    let last = -1;
    const sync = () => {
      const v = Number(inp.value);
      const t = max > min ? (v - min) / (max - min) : 0;
      const idx = Math.min(MOODS.length - 1, Math.floor(t * MOODS.length));
      out.textContent = `${MOODS[idx]} ${v}`;
      wrap.style.setProperty("--sl-accent", MOOD_TONES[idx]);
      if (last !== -1 && idx !== last) {
        DS.haptic?.("select", inp);
        if (!DS.reduced()) { out.classList.remove("is-pop"); void out.offsetWidth; out.classList.add("is-pop"); }
      }
      last = idx;
    };
    inp.addEventListener("input", sync);
    sync();
  });

  /* Color spectrum slider */
  root.querySelectorAll("[data-color-slider]").forEach((wrap) => {
    if (wrap.__cs) return; wrap.__cs = true;
    const inp = wrap.querySelector("input[type=range]");
    const dot = wrap.querySelector(".hue-dot");
    const txt = wrap.querySelector(".color-out span");
    if (!inp) return;
    const sync = () => {
      const h = Number(inp.value);
      const col = `hsl(${h} 84% 56%)`;
      wrap.style.setProperty("--hue-col", col);
      if (dot) dot.style.background = col;
      if (txt) txt.textContent = `${h}°`;
    };
    inp.addEventListener("input", sync);
    sync();
  });

  /* Elastic bubble slider */
  root.querySelectorAll("[data-elastic-slider]").forEach((wrap) => {
    if (wrap.__el) return; wrap.__el = true;
    const inp = wrap.querySelector("input[type=range]");
    const bubble = wrap.querySelector(".elastic-bubble");
    if (!inp || !bubble) return;
    const sync = () => { bubble.textContent = inp.value; };
    inp.addEventListener("input", sync);
    sync();
  });

  /* Stepped detent slider */
  root.querySelectorAll("[data-stepped-slider]").forEach((wrap) => {
    if (wrap.__st) return; wrap.__st = true;
    const inp = wrap.querySelector("input[type=range]");
    const dots = [...wrap.querySelectorAll(".stepped-dots i")];
    if (!inp || !dots.length) return;
    const min = Number(inp.min || 0), max = Number(inp.max || 100);
    const sync = () => {
      const pct = max > min ? ((Number(inp.value) - min) / (max - min)) * 100 : 0;
      dots.forEach((d, i) => {
        const dp = (i / Math.max(1, dots.length - 1)) * 100;
        d.classList.toggle("is-lit", dp <= pct + 0.5);
      });
    };
    inp.addEventListener("input", sync);
    sync();
  });

  /* Interactive star rating */
  root.querySelectorAll("[data-rating]").forEach((box) => {
    if (box.__rt) return; box.__rt = true;
    const stars = [...box.querySelectorAll("[data-star]")];
    const out = box.querySelector("[data-rating-out]");
    const max = stars.length;
    const setVal = (v, popEl) => {
      box.dataset.value = String(v);
      stars.forEach((s, i) => {
        const on = i < v;
        s.classList.toggle("is-on", on);
        s.setAttribute("aria-pressed", String(on));
      });
      if (out) out.textContent = `${v} / ${max}`;
      if (popEl) {
        DS.haptic?.(v === max ? "success" : "select", popEl);
        DS.motion?.pop?.(popEl);
        if (v === max) burstParticles(popEl, "sparkle");
      }
    };
    box.addEventListener("click", (e) => {
      const btn = e.target.closest("[data-star]");
      if (btn) setVal(Number(btn.dataset.star), btn);
    });
  });

  /* Interactive 3D flip card */
  root.querySelectorAll("[data-flip-card]").forEach((card) => {
    if (card.__fc) return; card.__fc = true;
    card.addEventListener("click", () => {
      const flipped = card.classList.toggle("is-flipped");
      card.setAttribute("aria-pressed", String(flipped));
      DS.haptic?.("select", card);
    });
  });

  /* Interactive checklist (confetti when 100% checked!) */
  root.querySelectorAll("[data-checklist]").forEach((box) => {
    if (box.__ck) return; box.__ck = true;
    const items = [...box.querySelectorAll("[data-chk-item]")];
    const badge = box.querySelector("[data-chk-count]");
    box.addEventListener("change", (e) => {
      const inp = e.target.closest("[data-chk-item]");
      if (!inp) return;
      const row = inp.closest(".chk-row");
      if (row) row.classList.toggle("is-done", inp.checked);
      const done = items.filter((i) => i.checked).length;
      if (badge) badge.textContent = `${done}/${items.length}`;
      if (done === items.length) {
        DS.haptic?.("success", box);
        burstParticles(badge || box, "confetti");
      } else {
        DS.haptic?.("tick", inp);
      }
    });
  });

  /* Interactive reaction bar */
  root.querySelectorAll("[data-reactions]").forEach((box) => {
    if (box.__rx) return; box.__rx = true;
    box.addEventListener("click", (e) => {
      const btn = e.target.closest("[data-react-btn]");
      if (!btn) return;
      const on = btn.classList.toggle("is-on");
      btn.setAttribute("aria-pressed", String(on));
      const nEl = btn.querySelector("[data-react-n]");
      if (nEl) nEl.textContent = String(Math.max(0, Number(nEl.textContent || 0) + (on ? 1 : -1)));
      DS.haptic?.(on ? "select" : "tap", btn);
      DS.motion?.pop?.(btn);
      if (on) burstParticles(btn, "sparkle");
    });
  });

  /* Confetti, sparkle, jello, magnetic buttons & playful poster/wobbly/stamp/typewriter */
  root.querySelectorAll("[data-confetti]").forEach((btn) => {
    if (btn.__cf) return; btn.__cf = true;
    btn.addEventListener("click", () => {
      DS.haptic?.("success", btn);
      DS.motion?.pop?.(btn);
      burstParticles(btn, "confetti");
    });
  });
  root.querySelectorAll("[data-sparkle]").forEach((btn) => {
    if (btn.__sp) return; btn.__sp = true;
    btn.addEventListener("click", () => {
      DS.haptic?.("select", btn);
      DS.motion?.pop?.(btn);
      burstParticles(btn, "sparkle");
    });
  });
  root.querySelectorAll("[data-jello]").forEach((btn) => {
    if (btn.__jl) return; btn.__jl = true;
    btn.addEventListener("click", () => {
      DS.haptic?.("tap", btn);
      if (DS.reduced()) return;
      btn.classList.remove("is-jello");
      void btn.offsetWidth;
      btn.classList.add("is-jello");
    });
  });
  root.querySelectorAll("[data-magnetic]").forEach((btn) => {
    if (btn.__mg) return; btn.__mg = true;
    btn.addEventListener("pointermove", (e) => {
      if (DS.reduced() || e.pointerType === "touch") return;
      const r = btn.getBoundingClientRect();
      const dx = ((e.clientX - (r.left + r.width / 2)) / (r.width / 2)) * 7;
      const dy = ((e.clientY - (r.top + r.height / 2)) / (r.height / 2)) * 5;
      btn.style.transform = `translate3d(${dx.toFixed(1)}px, ${dy.toFixed(1)}px, 0)`;
    });
    btn.addEventListener("pointerleave", () => { btn.style.transform = ""; });
  });
  root.querySelectorAll("[data-poster-pop]").forEach((el) => {
    if (el.__pp) return; el.__pp = true;
    const pop = () => {
      DS.haptic?.("select", el);
      burstParticles(el, "sparkle");
    };
    el.addEventListener("click", pop);
    el.addEventListener("keydown", (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); pop(); } });
  });
  root.querySelectorAll("[data-wobbly]").forEach((el) => {
    if (el.__wb) return; el.__wb = true;
    const bounce = () => {
      DS.haptic?.("tick", el);
      if (DS.reduced()) return;
      el.classList.remove("is-bouncing");
      void el.offsetWidth;
      el.classList.add("is-bouncing");
      clearTimeout(el.__wbT);
      el.__wbT = setTimeout(() => el.classList.remove("is-bouncing"), 950);
    };
    el.addEventListener("click", bounce);
    el.addEventListener("keydown", (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); bounce(); } });
  });
  root.querySelectorAll("[data-stamp-pop]").forEach((el) => {
    if (el.__stPop) return; el.__stPop = true;
    el.addEventListener("click", () => {
      DS.haptic?.("success", el);
      DS.motion?.pop?.(el);
      burstParticles(el, "sparkle");
    });
  });
  root.querySelectorAll("[data-typewriter]").forEach((el) => {
    if (el.__tw) return; el.__tw = true;
    const out = el.querySelector(".tw-out");
    let phrases = [];
    try { phrases = JSON.parse(el.dataset.phrases || "[]"); } catch { phrases = []; }
    if (!out || phrases.length < 2) return;
    let idx = 0;
    el.addEventListener("click", () => {
      idx = (idx + 1) % phrases.length;
      out.textContent = phrases[idx];
      DS.haptic?.("tick", el);
      DS.motion?.pop?.(el);
    });
  });
  root.querySelectorAll("[data-copy-code]").forEach((btn) => {
    if (btn.__cc) return; btn.__cc = true;
    btn.addEventListener("click", () => {
      DS.copy?.(btn.dataset.copyCode || "");
      DS.haptic?.("success", btn);
      const prev = btn.textContent;
      btn.textContent = "Copied!";
      DS.toast?.({ text: "Snippet copied", tone: "ok", ms: 1400 });
      setTimeout(() => { btn.textContent = prev; }, 1200);
    });
  });
  root.querySelectorAll("[data-haptic]").forEach((el) => {
    if (el.__hp) return; el.__hp = true;
    el.addEventListener("click", () => DS.haptic?.(el.dataset.haptic || "tap", el));
  });
  root.querySelectorAll("details.fold").forEach((det) => {
    if (det.__fl) return; det.__fl = true;
    det.addEventListener("toggle", () => DS.haptic?.("tick", det));
  });

  /* Tabs & steppers */
  root.querySelectorAll("[data-v9-tabs]").forEach((el) => {
    wireTabs(el, {
      onChange: (_, tab, panel) => {
        if (panel) DS.motion?.pop?.(panel);
        if (tab) DS.haptic?.("select", tab);
      },
    });
  });
  root.querySelectorAll("[data-stepper]").forEach((el) => {
    if (el.__st) return; el.__st = true;
    const min = Number(el.dataset.min ?? 0), max = Number(el.dataset.max ?? 20);
    const out = el.querySelector("[data-value]");
    const dec = el.querySelector('[data-step="-1"]');
    const inc = el.querySelector('[data-step="1"]');
    const set = (v) => {
      const clamped = Math.max(min, Math.min(max, v));
      if (out) {
        out.textContent = String(clamped);
        if (!DS.reduced()) { out.classList.remove("is-pop"); void out.offsetWidth; out.classList.add("is-pop"); }
      }
      if (dec) dec.disabled = clamped <= min;
      if (inc) inc.disabled = clamped >= max;
      DS.haptic?.(clamped === v ? "tick" : "warn", el);
    };
    dec?.addEventListener("click", () => set(Number(out?.textContent || 0) - 1));
    inc?.addEventListener("click", () => set(Number(out?.textContent || 0) + 1));
    set(Number(out?.textContent || 0));
  });
});
