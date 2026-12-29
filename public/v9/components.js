/* LRDL v9 — Thin Component Wrappers.
   Every component is a tiny declarative wrapper that delegates state, math,
   animations, resizing, haptics, ARIA, FX, and edge cases to engine.js & backend.js. */

import { esc, has, list, pairs, num, uid, safeHref } from "./helpers.js";
import { DS } from "./runtime.js";

const { define } = DS.component;
const { box, badge, btn, field, bindCopy } = DS.ui;

/* 1. section (hero | palette | section) */
define("section", {
  render: (o, body) => {
    const k = String(o.kind || "section").toLowerCase();
    if (k === "hero") {
      const t = o.em ? esc(o.title || "").replace(esc(o.em), `<em>${esc(o.em)}</em>`) : esc(o.title || "");
      return `<header class="hero"${o.id ? ` id="${esc(o.id)}"` : ""}>${o.kicker ? `<span class="hero-kicker">${esc(o.kicker)}</span>` : ""}<h1 class="hero-title" data-text-anim="rise" data-text-trigger="mount">${t}</h1>${o.lead ? `<p class="hero-lead">${esc(o.lead)}</p>` : ""}${body || ""}</header>`;
    }
    if (k === "palette") return `<div data-palette="${esc(o.name || "default")}">${body || ""}</div>`;
    return `<section class="section"${o.id ? ` id="${esc(o.id)}"` : ""}${o.nav ? ` data-nav="${esc(o.nav)}"` : ""}>${o.kicker ? `<span class="hero-kicker">${esc(o.kicker)}</span>` : ""}${o.title ? `<h2 class="h2">${esc(o.title)}</h2>` : ""}${o.lead ? `<p class="lead">${esc(o.lead)}</p>` : ""}${body || ""}</section>`;
  },
  aliases: { hero: { kind: "hero" }, palette: { kind: "palette" } },
});

/* 2. layout (stack | cluster | grid | split | bento | center | divider | sep) */
define("layout", {
  render: (o, body) => {
    const k = String(o.kind || "stack").toLowerCase();
    if (k === "divider") return `<hr class="divider">`;
    if (k === "sep") return `<span class="sep" aria-hidden="true"></span>`;
    if (k === "grid") return `<div class="grid${["2", "3", "4"].includes(o.cols) ? ` grid-${o.cols}` : ""}">${body || ""}</div>`;
    return `<div class="${k}">${body || ""}</div>`;
  },
  aliases: Object.fromEntries(["stack", "cluster", "grid", "split", "bento", "center", "divider", "sep"].map((k) => [k, { kind: k }])),
});

/* 3. text (p | h2..h4 | prose | kbd | poster | gradient | highlight | wobbly | marquee | typewriter) */
define("text", {
  ownAttrs: ["tone"],
  render: (o, body) => {
    const t = String(o.type || o.version || "p").toLowerCase();
    const id = o.id ? ` id="${esc(o.id)}"` : "";
    const txt = esc(o.text || "");
    const inner = body || txt;
    const tone = o.tone ? ` data-tone="${esc(o.tone)}"` : "";
    if (t === "h2" || t === "h3" || t === "h4") return `<${t} class="${t}"${id}>${inner}</${t}>`;
    if (t === "prose") return `<div class="prose"${id}>${inner}</div>`;
    if (t === "kbd") return DS.ui.kbd(body || o.text || "", { id: o.id });
    if (t === "highlight") return `<mark class="hl-text"${id}${tone}>${inner}</mark>`;
    if (t === "gradient") return `<p class="grad-text"${id}>${inner}</p>`;
    if (t === "poster") return `<div class="poster-text"${id}${tone} data-poster="${esc(o.style || "stack")}" data-fx="sparkle" data-text-fit="28,116,0.11" tabindex="0" role="button" aria-label="${txt}"><span>${txt}</span></div>`;
    if (t === "wobbly") return `<p class="wobbly-text"${id} data-text-anim="wave" data-text-trigger="hover" tabindex="0">${txt}</p>`;
    if (t === "marquee") {
      const v = has(o, "pill") ? "pill" : has(o, "bleed") || has(o, "edge") ? "bleed" : (["pill", "bleed"].includes(o.variant) ? o.variant : "bleed");
      const rev = has(o, "reverse") ? ' data-reverse="true"' : "";
      const spd = ["fast", "slow"].includes(o.speed) ? ` data-speed="${o.speed}"` : "";
      const row = list(o.items || o.text || "Paper|Ink|Springs|Haptics|Tokens|Color").map((it) => `<span>${esc(it)}</span><i aria-hidden="true">✦</i>`).join("");
      return `<div class="marquee"${id}${tone} data-variant="${v}"${rev}${spd} role="region" aria-label="Ticker"><div class="marquee-track">${row}${row}</div></div>`;
    }
    if (t === "typewriter") {
      const phrases = list(o.items || o.text || "Thin wrappers, deep backend.|Animated with DS.resize & DS.text.");
      return `<button type="button" ${box(o, { box: "sm", lift: true, cls: "typewriter-pill" })} data-tw-phrases="${esc(JSON.stringify(phrases))}" aria-label="Cycle text"><span class="tw-prompt" aria-hidden="true">▸</span><span class="tw-body"><span data-tw-out>${esc(phrases[0] || "")}</span><span class="tw-caret" aria-hidden="true"></span></span></button>`;
    }
    return `<p${id}>${inner}</p>`;
  },
  wire: (root) => {
    root.querySelectorAll("[data-tw-phrases]").forEach((btn) => {
      if (btn.__tw) return; btn.__tw = true;
      const out = btn.querySelector("[data-tw-out]");
      const items = JSON.parse(btn.dataset.twPhrases || "[]");
      let i = 0;
      DS.interact.press(btn, {
        haptic: "tick",
        onPress: () => { i = (i + 1) % items.length; DS.text.swap(out, items[i], { effect: "slide", resizeTarget: btn }); },
      });
    });
  },
  aliases: {
    p: { type: "p" }, h2: { type: "h2" }, h3: { type: "h3" }, h4: { type: "h4" },
    prose: { type: "prose" }, kbd: { type: "kbd" }, poster: { type: "poster" },
    gradient: { type: "gradient" }, highlight: { type: "highlight" },
    wobbly: { type: "wobbly" }, marquee: { type: "marquee" }, typewriter: { type: "typewriter" },
  },
});

/* 4. box (panel | card | notice | callout | quote | stat | fold | sticker | ticket | ribbon | polaroid | stamp | flip-card | checklist | reactions | timeline) */
define("box", {
  ownAttrs: ["tone", "box", "badge", "fill", "pin", "tilt"],
  render: (o, body) => {
    const k = String(o.kind || "box").toLowerCase();
    const head = `${o.title ? `<h3 class="h3">${esc(o.title)}</h3>` : ""}${o.text ? `<p>${esc(o.text)}</p>` : ""}${body || ""}`;
    if (k === "fold") return `<details ${box(o, { box: "sm", cls: "fold" })} data-smooth-details${has(o, "open") ? " open" : ""}><summary><span>${esc(o.title || "Details")}</span><span class="fold-plus" aria-hidden="true">+</span></summary><div class="fold-body">${body || esc(o.text || "")}</div></details>`;
    if (k === "notice" || k === "callout") return `<div ${box(o, { box: "sm", cls: k })} role="${o.tone === "rust" ? "alert" : "note"}"><span class="box-ico" aria-hidden="true">${DS.res.toneGlyph(o.tone)}</span><div>${o.title ? `<b>${esc(o.title)}</b>` : ""}${body || `<p>${esc(o.text || "")}</p>`}</div></div>`;
    if (k === "quote") return `<blockquote ${box(o, { box: "sm", tone: o.tone || "sun", cls: "v9-quote" })}><p>${body || esc(o.text || "")}</p>${o.by ? `<small>— ${esc(o.by)}</small>` : ""}</blockquote>`;
    if (k === "stat") return `<div ${box(o, { box: "sm", lift: true, cls: "stat" })}><span class="stat-l">${esc(o.label || "Metric")}</span><span class="stat-v" data-count-to="${esc(num(o.value, 0))}" data-count-suffix="${esc(o.suffix || "")}">${esc(o.value || "0")}</span>${o.delta || o.note ? `<span class="stat-d">${esc(o.delta || "")}${o.delta && o.note ? " · " : ""}${esc(o.note || "")}</span>` : ""}</div>`;
    if (k === "sticker") {
      const pin = o.pin || o.at || "";
      const pinAttr = pin ? ` data-pin="${esc(DS.res.normalizePin ? DS.res.normalizePin(pin) : pin)}"` : "";
      if (pin && !o.title && !body) {
        const tone = o.tone || "sun";
        const label = esc(o.text || o.label || o.badge || "STICKER");
        return `<button type="button" class="st-pill lrdl-sticker" data-st-btn data-tone="${esc(tone)}"${pinAttr} style="--tilt:${esc(o.tilt || "-2deg")}" aria-label="${label}">${label}</button>`;
      }
      return `<div ${box(o, { box: "lg", lift: true, cls: "box-sticker" })} data-haptic="tap"${pinAttr} style="--tilt:${esc(o.tilt || "-2deg")}">${o.badge ? `<span class="sticker-kicker">${esc(o.badge)}</span>` : ""}${head}</div>`;
    }
    if (k === "ticket") return `<div ${box(o, { box: "md", lift: true, cls: "box-ticket" })} data-haptic="tap"><div class="ticket-main">${head}</div><div class="ticket-stub"><b>${esc(o.stub || "NO.09")}</b><small>${esc(o.sub || "PASS")}</small></div></div>`;
    if (k === "ribbon") return `<div ${box(o, { box: "md", lift: true, cls: "box-ribbon" })}>${o.label ? `<span class="ribbon-tag">${esc(o.label)}</span>` : ""}${head}</div>`;
    if (k === "polaroid") return `<figure ${box(o, { box: "md", lift: true, cls: "box-polaroid" })} data-haptic="tap"><div class="polaroid-art">${body || `<span>${esc(o.art || "✦")}</span>`}</div><figcaption>${esc(o.title || o.text || "Snapshot")}</figcaption></figure>`;
    if (k === "stamp") return `<button type="button" ${box(o, { box: "flat", cls: "box-stamp" })} data-fx="sparkle"><span>${esc(o.text || o.title || "OK")}</span></button>`;
    if (k === "flip-card") return `<button type="button" class="flip-card" data-flip aria-pressed="false"><span class="flip-inner"><span ${box(o, { box: "md", cls: "flip-face" })}><h3 class="h3">${esc(o.title || "Flip me")}</h3><p>${esc(o.front || o.text || "Click to flip.")}</p></span><span ${box(o, { box: "md", tone: o.backTone || o.tone || "ink", fill: "solid", cls: "flip-face flip-back" })}><h3 class="h3">${esc(o["back-title"] || "Back")}</h3><p>${esc(o.back || "Thin wrapper + CSS 3D.")}</p></span></span></button>`;
    if (k === "checklist") {
      const items = pairs(o.items || "Thin wrappers|done;Backend handles state|done;Check all for confetti");
      const done = items.filter(([, s]) => String(s).toLowerCase() === "done").length;
      return `<div ${box(o, { box: "md", cls: "v9-checklist" })} data-checklist><div class="chk-head"><h3 class="h3">${esc(o.title || "Checklist")}</h3>${badge(`${done}/${items.length}`, { version: "pill", tone: "mint", extra: "data-chk-out" })}</div>${items.map(([l, s]) => `<label class="chk-row${String(s).toLowerCase() === "done" ? " is-done" : ""}"><input type="checkbox"${String(s).toLowerCase() === "done" ? " checked" : ""}><span class="chk-mark" aria-hidden="true">✓</span><span>${esc(l)}</span></label>`).join("")}</div>`;
    }
    if (k === "reactions") {
      const items = pairs(o.items || "🔥|12;🎉|9;💖|7;⚡|5");
      return `<div ${box(o, { box: "sm", cls: "v9-reactions" })} data-reactions>${o.title ? `<span class="stat-l">${esc(o.title)}</span>` : ""}<div class="cluster">${items.map(([e, n]) => `<button type="button" class="react-btn" aria-pressed="false" data-fx="sparkle"><span>${esc(e)}</span><span data-n>${num(n, 0, 0)}</span></button>`).join("")}</div></div>`;
    }
    if (k === "timeline") {
      return `<div ${box(o, { box: "md", cls: "v9-timeline" })}>${o.title ? `<h3 class="h3">${esc(o.title)}</h3>` : ""}<ol class="tl-list">${pairs(o.items || "Engine|Resize + Text + FX;Backend|Store + Control + Guard;Wrappers|Thin declarative UI").map(([t, d]) => `<li><b>${esc(t)}</b><p>${esc(d)}</p></li>`).join("")}</ol></div>`;
    }
    return `<div ${box(o, { box: k === "card" ? "sm" : "md", lift: k === "panel" || k === "card" || has(o, "lift") })}>${head}</div>`;
  },
  wire: (root) => {
    root.querySelectorAll("[data-flip]").forEach((el) => {
      if (el.__fl) return; el.__fl = true;
      DS.interact.press(el, { haptic: "select", onPress: () => el.setAttribute("aria-pressed", String(el.classList.toggle("is-flipped"))) });
    });
    root.querySelectorAll("[data-checklist]").forEach((el) => {
      if (el.__cl) return; el.__cl = true;
      const out = el.querySelector("[data-chk-out]");
      el.addEventListener("change", (e) => {
        const cb = e.target.closest("input[type=checkbox]");
        if (!cb) return;
        cb.closest(".chk-row")?.classList.toggle("is-done", cb.checked);
        const all = [...el.querySelectorAll("input[type=checkbox]")];
        const done = all.filter((x) => x.checked).length;
        if (out) DS.text.swap(out, `${done}/${all.length}`, { effect: "fade", resize: false });
        if (done === all.length) DS.fx.confetti(out || el); else DS.haptic?.("tick", cb);
      });
    });
    root.querySelectorAll("[data-reactions]").forEach((el) => {
      if (el.__rx) return; el.__rx = true;
      el.addEventListener("click", (e) => {
        const btn = e.target.closest(".react-btn");
        if (!btn) return;
        const on = btn.classList.toggle("is-on");
        btn.setAttribute("aria-pressed", String(on));
        const n = btn.querySelector("[data-n]");
        if (n) n.textContent = String(Math.max(0, Number(n.textContent) + (on ? 1 : -1)));
      });
    });
  },
  aliases: Object.fromEntries(["panel", "card", "notice", "callout", "quote", "stat", "fold", "sticker", "ticket", "ribbon", "polaroid", "stamp", "flip-card", "checklist", "reactions", "timeline"].map((k) => [k, { kind: k }])),
});

/* 5. btn (default | primary | accent | ghost | chunky | confetti | sparkle | jello | magnetic | skip) */
define("btn", {
  ownAttrs: ["size", "tone"],
  render: (o, body) => {
    const k = String(o.kind || "").toLowerCase();
    const label = body || esc(o.text || o.label || "Action");
    if (k === "skip") return `<a class="skip" href="${esc(safeHref(o.href, "#main"))}">${label}</a>`;
    const fxAttr = k === "confetti" ? ' data-fx="confetti"' : k === "sparkle" ? ' data-fx="sparkle"' : k === "jello" ? " data-jello" : k === "magnetic" ? " data-magnetic" : "";
    const attrs = `class="btn"${o.kind ? ` data-kind="${esc(o.kind)}"` : ""}${o.size ? ` data-size="${esc(o.size)}"` : ""}${o.tone ? ` data-tone="${esc(o.tone)}"` : ""}${fxAttr} data-ripple`;
    return o.href ? `<a ${attrs} href="${esc(safeHref(o.href))}">${label}</a>` : `<button type="button" ${attrs}>${label}</button>`;
  },
  aliases: { chunky: { kind: "chunky" }, confetti: { kind: "confetti" }, sparkle: { kind: "sparkle" }, jello: { kind: "jello" }, magnetic: { kind: "magnetic" }, skip: { kind: "skip" } },
});

/* 6. badge (badge | tag | chip | pill | dot | sparkle | stamp | outline | solid) */
define("badge", {
  ownAttrs: ["tone", "size", "pin", "tilt"],
  render: (o, body) => {
    const pin = o.pin || o.at || "";
    const pinAttr = pin ? ` data-pin="${esc(DS.res?.normalizePin ? DS.res.normalizePin(pin) : pin)}"` : "";
    const styleAttr = o.tilt ? ` style="--tilt:${esc(o.tilt)}"` : "";
    const attrs = `class="badge${o.href ? " badge-link" : ""}" data-version="${esc(o.version || "badge")}"${o.tone ? ` data-tone="${esc(o.tone)}"` : ""}${o.fill ? ` data-fill="${esc(o.fill)}"` : ""}${pinAttr}${styleAttr}`;
    const inner = body || esc(o.text || o.label || "Badge");
    return o.href ? `<a ${attrs} href="${esc(safeHref(o.href))}">${inner}</a>` : `<span ${attrs}>${inner}</span>`;
  },
  aliases: { tag: { version: "tag" }, chip: { version: "chip" }, pill: { version: "pill" } },
});

/* 7. meter (default | striped | segmented | rainbow | radial) */
define("meter", {
  ownAttrs: ["tone"],
  render: (o) => {
    const max = num(o.max, 100, 1), val = num(o.value, 0, 0, max), pct = Math.round((val / max) * 100);
    const v = String(o.version || "").toLowerCase();
    const tone = o.tone ? ` data-tone="${esc(o.tone)}"` : "";
    if (v === "radial") {
      const c = (2 * Math.PI * 38).toFixed(2);
      return `<div ${box(o, { box: "sm", lift: true, cls: "meter-radial" })} role="progressbar" aria-valuemin="0" aria-valuemax="${max}" aria-valuenow="${val}"><svg viewBox="0 0 96 96" aria-hidden="true"><circle class="mr-track" cx="48" cy="48" r="38"/><circle class="mr-fill" cx="48" cy="48" r="38" stroke-dasharray="${c}" stroke-dashoffset="${(c * (1 - val / max)).toFixed(2)}"/></svg><div class="mr-meta"><b data-count-to="${val}" data-count-suffix="%">${pct}%</b><span>${esc(o.label || "Score")}</span></div></div>`;
    }
    return `<div class="meter"${tone}${v ? ` data-version="${esc(v)}"` : ""}><div class="meter-head"><span>${esc(o.label || "Progress")}</span><span>${esc(o.text || `${pct}%`)}</span></div><div class="meter-track" role="progressbar" aria-valuemin="0" aria-valuemax="${max}" aria-valuenow="${val}"><i class="meter-fill" style="--p:${(val / max).toFixed(3)}"></i></div></div>`;
  },
  aliases: { radial: { version: "radial" } },
});

/* 8. field (input | textarea | switch | segmented | stepper | rating | slider | wiggly-slider | emoji-slider | color-slider | elastic-slider | stepped-slider) */
define("field", {
  ownAttrs: ["tone"],
  render: (o) => {
    const k = String(o.kind || "input").toLowerCase();
    const tone = o.tone ? ` data-tone="${esc(o.tone)}"` : "";
    const id = uid("f");
    if (k === "switch") return DS.ui.switchToggle(o.label || "Toggle", { tone: o.tone, checked: has(o, "checked") });
    if (k === "segmented") {
      const items = list(o.items || "One|Two|Three");
      return `<div class="segmented lrdl-indicator-host" data-control-group="single" role="radiogroup" aria-label="${esc(o.label || "Options")}"${tone}><span class="lrdl-indicator" aria-hidden="true"></span>${items.map((it, i) => `<button type="button" data-item role="radio" aria-checked="${i === 0}" aria-pressed="${i === 0}" tabindex="${i === 0 ? 0 : -1}">${esc(it)}</button>`).join("")}</div>`;
    }
    if (k === "stepper") return DS.ui.stepper(num(o.value, 3), { min: num(o.min, 0), max: num(o.max, 20), step: num(o.step, 1, 0.1), tone: o.tone, label: o.label || "Counter" });
    if (k === "rating") {
      const max = num(o.max, 5, 3, 10), val = num(o.value, 4, 0, max);
      return `<div ${box(o, { box: "sm", cls: "rating-field" })} data-wrap-rating><div class="meter-head"><span>${esc(o.label || "Rating")}</span><output data-r-out>${val}/${max}</output></div><div class="star-row">${Array.from({ length: max }, (_, i) => `<button type="button" class="star-btn${i < val ? " is-on" : ""}" data-star="${i + 1}" aria-pressed="${i < val}">★</button>`).join("")}</div></div>`;
    }
    if (k.endsWith("slider")) {
      const min = num(o.min, 0), max = num(o.max, k === "color-slider" ? 360 : 100), step = num(o.step, 1, 0.01);
      const val = DS.control.quantize(o.value ?? (min + max) / 2, { min, max, step });
      const span = Math.max(0.0001, max - min);
      const pct = Math.max(0, Math.min(100, ((val - min) / span) * 100));
      const pos = (pct / 100).toFixed(4);
      const n = Math.min(11, Math.max(3, Math.round((max - min) / step) + 1));
      const MOODS = ["😴", "🥱", "🙂", "😄", "🤩", "🔥", "🚀"];
      const mood = MOODS[Math.min(MOODS.length - 1, Math.max(0, Math.floor((pct / 100) * MOODS.length)))];
      const initialText = k === "emoji-slider" ? `${mood} ${Math.round(val)}`
        : k === "color-slider" ? `${Math.round(val)}°`
        : String(Math.round(val));

      const extra = k === "wiggly-slider" ? `<svg class="wiggly-svg" viewBox="0 0 320 36" preserveAspectRatio="none" aria-hidden="true"><path class="wiggly-bg"/><path class="wiggly-fg"/></svg>`
        : k === "elastic-slider" ? `<span class="elastic-bubble" aria-hidden="true" style="left:calc(12px + (100% - 24px) * ${pos})">${Math.round(val)}</span>`
        : k === "stepped-slider" ? `<div class="stepped-dots" aria-hidden="true">${Array.from({ length: n }, (_, i) => `<i class="${i <= Math.round((pct / 100) * (n - 1)) ? "is-lit" : ""}" style="--np:${((i / (n - 1)) * 100).toFixed(1)}%"></i>`).join("")}</div>` : "";

      const hueStyle = k === "color-slider" ? `--hue-col:hsl(${Math.round(val)} 84% 56%);` : "";
      const styleAttr = ` style="${hueStyle}--sl-pct:${pct.toFixed(2)}%;--sl-pos:${pos};--sl-fill:calc(12px + (100% - 24px) * ${pos});"`;

      return `<div class="slider-field sl-${esc(k)}" data-wrap-slider="${esc(k)}"${tone}${styleAttr}><div class="meter-head"><label for="${id}">${esc(o.label || "Value")}</label><output>${initialText}</output></div><div class="sl-stage">${extra}<input id="${id}" class="slider" type="range" min="${min}" max="${max}" step="${step}" value="${val}"${styleAttr}></div></div>`;
    }
    if (o.type === "textarea") return field(o.label || "Text", id, `<textarea id="${id}" class="textarea" rows="${num(o.rows, 3, 1, 12)}" placeholder="${esc(o.placeholder || "")}"></textarea>`);
    return field(o.label || "Field", id, `<input id="${id}" class="input" type="${esc(o.type || "text")}" placeholder="${esc(o.placeholder || "")}" value="${esc(o.value || "")}">`);
  },
  wire: (root) => {
    const MOODS = ["😴", "🥱", "🙂", "😄", "🤩", "🔥", "🚀"];
    root.querySelectorAll("[data-wrap-stepper]").forEach((el) => DS.control.stepper(el));
    root.querySelectorAll("[data-wrap-rating]").forEach((el) => {
      if (el.__rt) return; el.__rt = true;
      const btns = [...el.querySelectorAll("[data-star]")], out = el.querySelector("[data-r-out]");
      el.addEventListener("click", (e) => {
        const b = e.target.closest("[data-star]"); if (!b) return;
        const v = Number(b.dataset.star);
        btns.forEach((s, i) => { s.classList.toggle("is-on", i < v); s.setAttribute("aria-pressed", String(i < v)); });
        if (out) out.textContent = `${v}/${btns.length}`;
        if (v === btns.length) DS.fx.sparkle(b); else DS.haptic?.("select", b);
      });
    });
    root.querySelectorAll("[data-wrap-slider]").forEach((host) => {
      const inp = host.querySelector("input[type=range]"); if (!inp || inp.__ws) return; inp.__ws = true;
      inp.__sl = true; // Mark handled so runtime wireSliders does not conflict and inject raw unrounded floats
      const kind = host.dataset.wrapSlider, out = host.querySelector("output");
      const bubble = host.querySelector(".elastic-bubble"), bg = host.querySelector(".wiggly-bg"), fg = host.querySelector(".wiggly-fg");
      const dots = [...host.querySelectorAll(".stepped-dots i")];
      const min = Number(inp.min || 0);
      const max = Number(inp.max || (kind === "color-slider" ? 360 : 100));
      const step = Number(inp.step || 1) || 1;
      const span = Math.max(0.0001, max - min);

      const getQuantized = (v) => DS.control.quantize(v, { min, max, step });
      const formatVal = (v) => {
        const q = getQuantized(v);
        const s = String(step);
        const dec = s.includes(".") ? s.split(".")[1].length : 0;
        return dec > 0 ? q.toFixed(dec) : String(Math.round(q));
      };
      const updateOutputs = (qVal, p) => {
        const textVal = formatVal(qVal);
        if (out) {
          if (kind === "emoji-slider") {
            const moodIdx = Math.min(MOODS.length - 1, Math.max(0, Math.floor((p / 100) * MOODS.length)));
            out.textContent = `${MOODS[moodIdx]} ${textVal}`;
          } else if (kind === "color-slider") {
            out.textContent = `${textVal}°`;
          } else {
            out.textContent = textVal;
          }
        }
        if (bubble) {
          bubble.textContent = textVal;
        }
      };

      let phase = 0, raf = 0, active = false;
      const drawWave = (p) => {
        if (!bg || !fg) return;
        const t = Math.max(0, Math.min(100, p)) / 100;
        const amp = 4.8;
        const freq = 0.055;
        const w = inp.offsetWidth || 320;
        const xEnd = Math.max(0, Math.min(320, ((12 + t * (w - 24)) / w) * 320));
        const mk = (xStart, xMax) => {
          if (xMax <= xStart + 0.1) return "M0,18L0,18";
          const segs = Math.max(2, Math.round((xMax - xStart) / 4));
          const pts = [];
          for (let i = 0; i <= segs; i++) {
            const x = xStart + (i / segs) * (xMax - xStart);
            const y = 18 + Math.sin(x * freq + phase) * amp;
            pts.push(`${i === 0 ? "M" : "L"}${x.toFixed(1)},${y.toFixed(1)}`);
          }
          return pts.join("");
        };
        bg.setAttribute("d", mk(0, 320));
        fg.setAttribute("d", xEnd > 0.5 ? mk(0, xEnd) : "M0,18L0,18");
      };

      const syncVisuals = (p, v) => {
        const pos = (p / 100).toFixed(4);
        host.style.setProperty("--sl-pos", pos);
        inp.style.setProperty("--sl-pos", pos);
        host.style.setProperty("--sl-fill", `calc(12px + (100% - 24px) * ${pos})`);
        inp.style.setProperty("--sl-fill", `calc(12px + (100% - 24px) * ${pos})`);

        const q = getQuantized(v);
        updateOutputs(q, p);

        if (bubble) {
          bubble.style.left = `calc(12px + (100% - 24px) * ${pos})`;
        }
        if (kind === "wiggly-slider") {
          drawWave(p);
        }
        if (kind === "color-slider") {
          const hue = Math.round(q) % 360;
          host.style.setProperty("--hue-col", `hsl(${hue} 84% 56%)`);
        }
        if (dots.length) {
          const curStep = Math.round((p / 100) * (dots.length - 1));
          dots.forEach((d, i) => d.classList.toggle("is-lit", i <= curStep));
        }
      };

      DS.control.slider(inp, {
        host,
        output: out,
        customOutput: true,
        onVisual: (p, v) => {
          syncVisuals(p, v);
        },
        onChange: (v, p) => {
          const q = getQuantized(v);
          updateOutputs(q, p);
          if (kind === "color-slider") {
            const hue = Math.round(q) % 360;
            host.style.setProperty("--hue-col", `hsl(${hue} 84% 56%)`);
          }
        },
      });

      inp.addEventListener("input", () => {
        const q = getQuantized(inp.value);
        const p = Math.max(0, Math.min(100, ((q - min) / span) * 100));
        syncVisuals(p, q);
      });

      if (kind === "wiggly-slider") {
        const loop = () => {
          if (!active || DS.reduced()) { raf = 0; return; }
          phase += 0.22;
          drawWave(inp.__visPct ?? ((Number(inp.value) - min) / span) * 100);
          raf = requestAnimationFrame(loop);
        };
        inp.addEventListener("pointerdown", () => { active = true; if (!raf) loop(); });
        ["pointerup", "pointercancel", "blur"].forEach((ev) => inp.addEventListener(ev, () => { active = false; }));
        drawWave(inp.__visPct ?? ((Number(inp.value) - min) / span) * 100);
      }

      // Initial visual synchronization
      const initQ = getQuantized(inp.value);
      const initP = Math.max(0, Math.min(100, ((initQ - min) / span) * 100));
      syncVisuals(initP, initQ);
    });
  },
  aliases: Object.fromEntries(["input", "switch", "segmented", "stepper", "rating", "slider", "wiggly-slider", "emoji-slider", "color-slider", "elastic-slider", "stepped-slider"].map((k) => [k, { kind: k }])),
});

/* 9. list / table / code / tabs (thin semantic wrappers) */
define("list", {
  render: (o) => {
    const t = String(o.type || "ul").toLowerCase();
    if (t === "kv") return `<dl class="kv-list">${pairs(o.items).map(([k, v]) => `<div class="kv-row"><dt>${esc(k)}</dt><dd>${esc(v)}</dd></div>`).join("")}</dl>`;
    if (t === "keys") return `<div class="stack stack-tight">${pairs(o.items).map(([k, l]) => `<div class="cluster cluster-between"><span>${esc(l)}</span><span class="cluster cluster-tight">${k.split("+").map((x) => DS.ui.kbd(x.trim())).join("")}</span></div>`).join("")}</div>`;
    return `<${t === "ol" ? "ol" : "ul"}>${list(o.items).map((x) => `<li>${esc(x)}</li>`).join("")}</${t === "ol" ? "ol" : "ul"}>`;
  },
  aliases: { kv: { type: "kv" }, dl: { type: "kv" }, keys: { type: "keys" } },
});

define("table", {
  ownAttrs: ["tone"],
  render: (o) => DS.ui.table(o.head || "Name|Role|Status", o.rows || "Engine|Backend|Live;Wrappers|Thin UI|Live", o),
});

define("code", {
  render: (o, body) => {
    const k = String(o.version || o.kind || "code").toLowerCase();
    const lines = (body || String(o.text || "")).split(/[;\n]/).filter(Boolean);
    const plain = lines.join("\n");
    const inner = k === "diff" ? lines.map((l) => `<span class="${l[0] === "+" ? "add" : l[0] === "-" ? "del" : ""}">${esc(l)}</span>`).join("")
      : k === "terminal" ? lines.map((l) => `<span class="term-line"><i>$</i> ${esc(l.replace(/^\$\s*/, ""))}</span>`).join("") : esc(plain);
    return `<div ${box(o, { box: "sm", cls: "code-shell" })} data-kind="${esc(k)}"><div class="code-head"><span>${esc(o.label || k)}</span><button type="button" class="code-copy" data-copy-snippet="${esc(plain)}">Copy</button></div><pre class="code-box"><code>${inner}</code></pre></div>`;
  },
  wire: (root) => root.querySelectorAll("[data-copy-snippet]").forEach((b) => {
    bindCopy(b, () => b.dataset.copySnippet || "", { toast: false, effect: "fade", ms: 1200 });
  }),
  aliases: { diff: { version: "diff" }, terminal: { version: "terminal" } },
});

define("tabs", {
  ownAttrs: ["tone"],
  render: (o) => {
    const id = uid("t"), rows = pairs(o.items || "Overview|Thin declarative wrappers.;Backend|State, FLIP, haptics & ARIA.");
    return `<div class="v9-tabs" data-wrap-tabs${o.tone ? ` data-tone="${esc(o.tone)}"` : ""}><div class="v9-tabs-bar lrdl-indicator-host" role="tablist"><span class="lrdl-indicator" aria-hidden="true"></span>${rows.map(([l], i) => `<button type="button" role="tab" class="v9-tab" id="${id}-t${i}" aria-controls="${id}-p${i}" aria-selected="${i === 0}" tabindex="${i === 0 ? 0 : -1}">${esc(l)}</button>`).join("")}</div><div class="v9-tabpanels" data-auto-resize="height">${rows.map(([, c], i) => `<div ${box(o, { box: "sm", cls: "v9-tabpanel" })} role="tabpanel" id="${id}-p${i}" aria-labelledby="${id}-t${i}"${i ? " hidden" : ""}><p>${esc(c)}</p></div>`).join("")}</div></div>`;
  },
  wire: (root) => root.querySelectorAll("[data-wrap-tabs]").forEach((host) => {
    const bar = host.querySelector("[role=tablist]"), panels = [...host.querySelectorAll("[role=tabpanel]")];
    DS.control.group(bar, {
      itemSel: "[role=tab]", ariaAttr: "aria-selected",
      onChange: (_v, tab) => panels.forEach((p) => { p.hidden = p.id !== tab.getAttribute("aria-controls"); if (!p.hidden) DS.motion?.pop?.(p); }),
    });
  }),
});
