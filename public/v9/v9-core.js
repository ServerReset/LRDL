/* LRDL v9 (Rebuilt & Consolidated) — 13 orthogonal tagged base components.
   Flags: kind= (role), type= (subtype), version= (visual preset).
   Every surface uses .lrdl-box / [data-box] from surface.css.
   Every interactive control uses DS.motion, DS.haptic, and kit.js. */

import { esc, has, list, pairs, num, uid, safeHref } from "./helpers.js";
import { DS } from "./runtime.js";
import { wireTabs } from "./kit.js";

const BOX_MODES = new Set(["none", "flat", "xs", "sm", "md", "lg", "xl", "soft", "glass"]);
const boxMode = (o, fb = "md") => {
  if (has(o, "flat")) return "flat";
  if (has(o, "glass")) return "glass";
  const raw = String(o.version || o.box || o.shadow || o.variant || fb).toLowerCase();
  return BOX_MODES.has(raw) ? raw : fb;
};

export const corePack = {
  /* 1. section — page landmarks & theme scopes (kind=section|hero|palette) */
  section: (o, body) => {
    const kind = String(o.kind || o.version || "section").toLowerCase();
    if (kind === "hero") {
      return `<header class="hero"${o.id ? ` id="${esc(o.id)}"` : ""}>${o.kicker ? `<span class="hero-kicker">${esc(o.kicker)}</span>` : ""}<h1 class="hero-title">${o.em ? esc(o.title || "").replace(esc(o.em), `<em>${esc(o.em)}</em>`) : esc(o.title || "")}</h1>${o.lead ? `<p class="hero-lead">${esc(o.lead)}</p>` : ""}${body || ""}</header>`;
    }
    if (kind === "palette") {
      return `<div data-palette="${esc(o.name || "paperback")}">${body || ""}</div>`;
    }
    return `<section class="section"${o.id ? ` id="${esc(o.id)}"` : ""}${o.nav ? ` data-nav="${esc(o.nav)}"` : ""}>${o.title ? `<h2 class="h2">${esc(o.title)}</h2>` : ""}${o.lead ? `<p class="lead">${esc(o.lead)}</p>` : ""}${body || ""}</section>`;
  },

  /* 2. layout — flow & separators (kind=stack|cluster|split|grid|divider|sep) */
  layout: (o, body) => {
    const kind = String(o.kind || o.version || "stack").toLowerCase();
    if (kind === "divider") return `<hr class="divider">`;
    if (kind === "sep") return `<span class="sep" aria-hidden="true"></span>`;
    if (kind === "grid") {
      const cols = o.cols === "2" ? " grid-2" : o.cols === "3" ? " grid-3" : "";
      return `<div class="grid${cols}">${body || ""}</div>`;
    }
    if (kind === "split") return `<div class="split">${body || ""}</div>`;
    if (kind === "cluster") return `<div class="cluster">${body || ""}</div>`;
    return `<div class="stack">${body || ""}</div>`;
  },

  /* 3. text — typography, inline spans & raw escape (type=p|h2|h3|h4|prose|span|kbd|inline|raw) */
  text: (o, body) => {
    const t = String(o.type || o.version || "p").toLowerCase();
    const idAttr = o.id ? ` id="${esc(o.id)}"` : "";
    const content = body || esc(o.text || "");
    if (t === "raw") return body || o.html || "";
    if (t === "inline") return content;
    if (t === "span") return `<span${o.cls ? ` class="${esc(o.cls)}"` : ""}${idAttr}>${content}</span>`;
    if (t === "kbd") return `<kbd class="kbd">${content}</kbd>`;
    if (t === "h2" || t === "h3" || t === "h4") return `<${t} class="${t}"${idAttr}>${content}</${t}>`;
    if (t === "poster") {
      const text = esc(o.text || body || "WOW!");
      const tone = o.tone ? ` data-tone="${esc(o.tone)}"` : "";
      return `<div class="poster-text"${idAttr}${tone} role="presentation" aria-label="${text}"><span>${text}</span></div>`;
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
      let ci = 0; const letters = raw.split(" ").map((w) => `<span class="wobble-word" style="display:inline-block;white-space:nowrap">${[...w].map((ch) => `<span style="--i:${ci++}">${esc(ch)}</span>`).join("")}</span>`).join(" ");
      return `<p class="wobbly-text"${idAttr} aria-label="${esc(raw)}">${letters}</p>`;
    }
    if (t === "marquee") {
      const items = list(o.items || o.text || "Paper|Ink|Springs|Haptics|Tokens|Shadows|Glass|Color");
      const row = items.map((it) => `<span>${esc(it)}</span><i aria-hidden="true">✦</i>`).join("");
      const tone = o.tone ? ` data-tone="${esc(o.tone)}"` : "";
      return `<div class="marquee"${idAttr}${tone} role="region" aria-label="Ticker"><div class="marquee-track">${row}${row}</div></div>`;
    }
    if (t === "prose") return `<div class="prose"${idAttr}>${content}</div>`;
    return `<p${idAttr}>${content}</p>`;
  },

  /* 4. box — all .lrdl-box surfaces (kind=box|panel|card|notice|quote|stat|fold) */
  box: (o, body) => {
    const kind = String(o.kind || "box").toLowerCase();
    const toneAttr = o.tone ? ` data-tone="${esc(o.tone)}"` : "";
    const fillAttr = o.fill ? ` data-fill="${esc(o.fill)}"` : "";
    if (kind === "sticker") {
      const tilt = esc(o.tilt || "-2deg");
      return `<div class="lrdl-box box-sticker" data-box="${boxMode(o, "lg")}" data-box-lift${toneAttr}${fillAttr} style="--tilt:${tilt}">${o.title ? `<h3 class="h3">${esc(o.title)}</h3>` : ""}${o.text ? `<p>${esc(o.text)}</p>` : ""}${body || ""}</div>`;
    }
    if (kind === "ticket") {
      return `<div class="lrdl-box box-ticket" data-box="${boxMode(o, "sm")}" data-box-lift${toneAttr}${fillAttr}><div class="ticket-main">${o.title ? `<h3 class="h3">${esc(o.title)}</h3>` : ""}${o.text ? `<p>${esc(o.text)}</p>` : ""}${body || ""}</div><div class="ticket-stub"><b>${esc(o.stub || o.code || "NO.09")}</b></div></div>`;
    }
    if (kind === "callout") {
      return `<div class="lrdl-box box-callout" data-box="${boxMode(o, "xs")}"${toneAttr}${fillAttr}>${o.title ? `<b>${esc(o.title)}</b>` : ""}${o.text ? `<p>${esc(o.text)}</p>` : ""}${body || ""}</div>`;
    }
    if (kind === "ribbon") {
      return `<div class="lrdl-box box-ribbon" data-box="${boxMode(o, "md")}" data-box-lift${toneAttr}${fillAttr}>${o.label ? `<span class="ribbon-tag">${esc(o.label)}</span>` : ""}${o.title ? `<h3 class="h3">${esc(o.title)}</h3>` : ""}${o.text ? `<p>${esc(o.text)}</p>` : ""}${body || ""}</div>`;
    }
    if (kind === "polaroid") {
      return `<figure class="lrdl-box box-polaroid" data-box="${boxMode(o, "md")}" data-box-lift${toneAttr}${fillAttr}><div class="polaroid-art">${body || `<span>${esc(o.art || "✦")}</span>`}</div><figcaption>${esc(o.title || o.text || "Snapshot")}</figcaption></figure>`;
    }
    if (kind === "stamp") {
      return `<div class="lrdl-box box-stamp" data-box="flat"${toneAttr}${fillAttr}><span>${esc(o.text || o.title || "APPROVED")}</span></div>`;
    }
    if (kind === "notice") {
      return `<div class="lrdl-box notice" data-box="${boxMode(o, "xs")}"${toneAttr} role="${o.tone === "rust" ? "alert" : "note"}">${o.title ? `<b>${esc(o.title)}</b>` : ""}<p>${body || esc(o.text || "")}</p></div>`;
    }
    if (kind === "quote") {
      return `<blockquote class="lrdl-box notice" data-box="${boxMode(o, "xs")}" data-tone="${esc(o.tone || "sun")}"><p>${body || esc(o.text || "")}</p>${o.by ? `<small>— ${esc(o.by)}</small>` : ""}</blockquote>`;
    }
    if (kind === "stat") {
      return `<div class="lrdl-box stat" data-box="${boxMode(o, "sm")}"${toneAttr}><span class="stat-l">${esc(o.label || "Metric")}</span><span class="stat-v">${esc(o.value || "0")}</span>${o.delta || o.note ? `<span class="stat-d">${esc(o.delta || "")}${o.delta && o.note ? " · " : ""}${esc(o.note || "")}</span>` : ""}</div>`;
    }
    if (kind === "fold") {
      return `<details class="lrdl-box fold" data-box="${boxMode(o, "xs")}"${has(o, "open") ? " open" : ""}><summary>${esc(o.title || "Details")}</summary><div class="fold-body">${body || esc(o.text || "")}</div></details>`;
    }
    const defBox = kind === "card" ? "sm" : "md";
    const lift = has(o, "lift") || kind === "panel" || kind === "card" ? " data-box-lift" : "";
    return `<div class="lrdl-box" data-box="${boxMode(o, defBox)}"${lift}${toneAttr}${fillAttr}>${o.title ? `<h3 class="h3">${esc(o.title)}</h3>` : ""}${o.text ? `<p>${esc(o.text)}</p>` : ""}${body || ""}</div>`;
  },

  /* 5. btn — interactive actions & skip link (kind=default|primary|ghost|accent|skip) */
  btn: (o, body) => {
    const label = body || esc(o.text || o.label || "Action");
    if (String(o.kind || "").toLowerCase() === "skip") {
      return `<a class="skip" href="${esc(safeHref(o.href, "#main"))}">${body || esc(o.text || "Skip to content")}</a>`;
    }
    const isConfetti = has(o, "confetti") || String(o.kind || "").toLowerCase() === "confetti";
    const attrs = `class="btn"${o.kind ? ` data-kind="${esc(o.kind)}"` : ""}${o.size ? ` data-size="${esc(o.size)}"` : ""}${o.tone ? ` data-tone="${esc(o.tone)}"` : ""}${isConfetti ? " data-confetti" : ""}`;
    if (o.href) return `<a ${attrs} href="${esc(safeHref(o.href))}">${label}</a>`;
    return `<button type="button" ${attrs}>${label}</button>`;
  },

  /* 6. badge — inline status & taxonomy pills (version=badge|tag|chip|pill) */
  badge: (o, body) => `<span class="badge" data-version="${esc(o.version || o.variant || "badge")}"${o.tone ? ` data-tone="${esc(o.tone)}"` : ""}>${body || esc(o.text || o.label || "Badge")}</span>`,

  /* 7. meter — progress / gauge bar */
  meter: (o) => {
    const max = num(o.max, 100, 1);
    const val = num(o.value, 0, 0, max);
    const p = (val / max).toFixed(3);
    const ver = String(o.version || o.variant || "").toLowerCase();
    const verAttr = ver ? ` data-version="${esc(ver)}"` : "";
    return `<div class="meter"${o.tone ? ` data-tone="${esc(o.tone)}"` : ""}${verAttr}><div class="meter-head"><span>${esc(o.label || "Progress")}</span><span>${esc(o.text || `${Math.round((val / max) * 100)}%`)}</span></div><div class="meter-track" role="progressbar" aria-valuemin="0" aria-valuemax="${max}" aria-valuenow="${val}"><i class="meter-fill" style="--p:${p}"></i></div></div>`;
  },

  /* 8. field — all form & value controls (kind=input|switch|segmented|slider|stepper) */
  field: (o) => {
    const kind = String(o.kind || "input").toLowerCase();
    if (kind === "switch") {
      return `<label class="switch"><input type="checkbox"${has(o, "checked") ? " checked" : ""}><span class="track" aria-hidden="true"></span><span>${esc(o.label || "Toggle")}</span></label>`;
    }
    if (kind === "segmented") {
      const name = uid("seg");
      const items = list(o.items || "One|Two|Three");
      return `<div class="segmented" role="radiogroup" aria-label="${esc(o.label || "Options")}">${items.map((it, i) => `<label><input type="radio" name="${name}" value="${esc(it)}"${i === 0 ? " checked" : ""}><span>${esc(it)}</span></label>`).join("")}</div>`;
    }
    if (kind === "slider" || kind === "wiggly-slider" || kind === "emoji-slider" || kind === "color-slider") {
      const id = uid("sl");
      const min = num(o.min, 0), max = num(o.max, 100), val = num(o.value, 50, min, max);
      const step = num(o.step, 1, 0.01);
      if (kind === "wiggly-slider") {
        return `<div class="slider-field slider-wiggly" data-wiggly-slider><div class="meter-head"><label for="${id}">${esc(o.label || "Wiggle factor")}</label><output>${val}</output></div><div class="wiggly-wrap"><svg class="wiggly-svg" viewBox="0 0 320 32" preserveAspectRatio="none" aria-hidden="true"><path class="wiggly-bg" d=""/><path class="wiggly-fg" d=""/></svg><input id="${id}" class="slider wiggly-input" type="range" min="${min}" max="${max}" step="${step}" value="${val}"></div></div>`;
      }
      if (kind === "emoji-slider") {
        return `<div class="slider-field slider-emoji" data-emoji-slider><div class="meter-head"><label for="${id}">${esc(o.label || "Vibe check")}</label><output class="emoji-out">😄 ${val}</output></div><input id="${id}" class="slider" type="range" min="${min}" max="${max}" step="${step}" value="${val}"></div>`;
      }
      if (kind === "color-slider") {
        return `<div class="slider-field slider-color" data-color-slider><div class="meter-head"><label for="${id}">${esc(o.label || "Hue shift")}</label><output class="color-out"><i class="hue-dot" aria-hidden="true"></i><span>${val}°</span></output></div><input id="${id}" class="slider" type="range" min="${min}" max="${max}" step="${step}" value="${val}"></div>`;
      }
      return `<div class="slider-field"><div class="meter-head"><label for="${id}">${esc(o.label || "Value")}</label><output>${val}</output></div><input id="${id}" class="slider" type="range" min="${min}" max="${max}" step="${step}" value="${val}"></div>`;
    }
    if (kind === "stepper") {
      const min = num(o.min, 0), max = num(o.max, 20), val = num(o.value, 3, min, max);
      return `<div class="stepper" data-stepper data-min="${min}" data-max="${max}" role="group" aria-label="${esc(o.label || "Counter")}"><button type="button" data-step="-1" aria-label="Decrease">−</button><output data-value aria-live="polite">${val}</output><button type="button" data-step="1" aria-label="Increase">+</button></div>`;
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
      return `<dl class="stack">${pairs(o.items).map(([k, v]) => `<div class="cluster"><dt>${esc(k)}</dt><dd>${esc(v)}</dd></div>`).join("")}</dl>`;
    }
    if (t === "keys") {
      return `<div class="stack">${pairs(o.items).map(([k, l]) => `<div class="cluster"><span>${esc(l)}</span><span class="cluster">${k.split("+").map((x) => `<kbd class="kbd">${esc(x.trim())}</kbd>`).join("")}</span></div>`).join("")}</div>`;
    }
    const tag = t === "ol" ? "ol" : "ul";
    return `<${tag}>${list(o.items).map((x) => `<li>${esc(x)}</li>`).join("")}</${tag}>`;
  },

  /* 9a. links / tags / shelf / accordion / footer */
  links: (o) => {
    const items = list(o.items).map(x=>{const [t,href]=x.split("|"); return `<a class="pill" href="${esc(safeHref((href||"").trim()))}">${esc((t||"").trim())}</a>`;}).join("");
    return `<div class="cluster">${items}</div>`;
  },
  tags: (o) => {
    const items = list(o.items).map(x=>{const [t,tone]=x.split("|"); return `<span class="tag"${tone?` data-tone="${esc(tone.trim())}"`:''}>${esc((t||"").trim())}</span>`;}).join("");
    return `<div class="cluster">${items}</div>`;
  },
  shelf: (o, body) => {
    return `<div class="shelf">${o.label?`<p class="kicker">${esc(o.label)}</p>`:""}<div class="shelf-track">${body||""}</div></div>`;
  },
  card: (o, body) => {
    const defBox = "sm";
    const lift = " data-box-lift";
    const toneAttr = o.tone ? ` data-tone="${esc(o.tone)}"` : "";
    const fillAttr = o.fill ? ` data-fill="${esc(o.fill)}"` : "";
    return `<div class="lrdl-box shelf-card" data-box="${boxMode(o, defBox)}"${lift}${toneAttr}${fillAttr}>${o.title ? `<h3 class="h3">${esc(o.title)}</h3>` : ""}${o.text ? `<p>${esc(o.text)}</p>` : ""}${body || ""}</div>`;
  },
  accordion: (o) => {
    const items = list(o.items).map(x=>{const i=x.indexOf("|"); const q=i>=0?x.slice(0,i):x; const a=i>=0?x.slice(i+1):""; return `<details class="lrdl-box fold" data-box="xs"><summary>${esc(q.trim())}</summary><div class="fold-body">${esc(a.trim())}</div></details>`;}).join("");
    return `<div class="stack">${items}</div>`;
  },
  footer: (o) => {
    const links = list(o.links).map(x=>{const [t,href]=x.split("|"); return `<a class="pill" href="${esc(safeHref((href||"").trim()))}">${esc((t||"").trim())}</a>`;}).join("");
    return `<footer class="section" style="padding-top:0"><div class="wrap"><div class="lrdl-box" data-box="md"><div class="cluster" style="justify-content:space-between;align-items:flex-start"><div><p class="kicker">${esc(o.brand||"")}</p><p>${esc(o.note||"")}</p></div><div class="cluster">${links}</div></div></div></div></footer>`;
  },

  /* 9b. rule — numbered rule row (games/services) */
  rule: (o, body) => {
    const n = esc(o.n || o.num || o.number || "");
    return `<div class="row rule"><span class="rule-num">${n}</span><div class="rule-copy">${o.title ? `<div class="row-label">${esc(o.title)}</div>` : ""}${o.text ? `<div class="row-sub">${esc(o.text)}</div>` : ""}${body || ""}</div></div>`;
  },

  /* 10. code — preformatted code & diff blocks (version=code|diff) */
  code: (o, body) => {
    const kind = String(o.version || o.kind || "code").toLowerCase();
    const raw = body || String(o.text || o.lines || "").replace(/\\n/g, "\n");
    const inner = kind === "diff"
      ? raw.split(/[;\n]/).filter(Boolean).map((l) => `<span class="${l[0] === "+" ? "add" : l[0] === "-" ? "del" : ""}">${esc(l)}</span>`).join("")
      : esc(raw);
    return `<pre class="lrdl-box code-box" data-box="sm" data-kind="${esc(kind)}" tabindex="0" role="region" aria-label="${esc(o.label || (kind === "diff" ? "Diff snippet" : "Code snippet"))}"><code>${inner}</code></pre>`;
  },

  /* 11. table — tabular data */
  table: (o) => {
    const head = list(o.head || "Name|Role|Status");
    const rows = pairs(o.rows || "Box|Surface|Live;Motion|Springs|Live;Haptics|Feedback|Live");
    return `<div class="lrdl-box table-wrap" data-box="sm"><table class="v9-table"><thead><tr>${head.map((h) => `<th scope="col">${esc(h)}</th>`).join("")}</tr></thead><tbody>${rows.map((r) => `<tr>${r.map((c) => `<td>${esc(c)}</td>`).join("")}</tr>`).join("")}</tbody></table></div>`;
  },

  /* 12. tabs — ARIA tablist + panels */
  tabs: (o) => {
    const id = uid("tabs");
    const rows = pairs(o.items || "Overview|Clean unified primitives.;Motion|GPU-composited springs.;Haptics|One tactile engine.");
    return `<div class="v9-tabs" data-v9-tabs><div class="v9-tabs-bar" role="tablist">${rows.map(([l], i) => `<button type="button" role="tab" class="v9-tab" id="${id}-t${i}" aria-controls="${id}-p${i}" aria-selected="${i === 0}" tabindex="${i === 0 ? 0 : -1}">${esc(l)}</button>`).join("")}</div>${rows.map(([, c], i) => `<div class="lrdl-box v9-tabpanel" data-box="sm" role="tabpanel" id="${id}-p${i}" aria-labelledby="${id}-t${i}"${i ? " hidden" : ""}><p>${esc(c)}</p></div>`).join("")}</div>`;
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
  // Wiggly SVG wave slider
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
      const t = max > min ? (val - min) / (max - min) : 0;
      const amp = 2 + t * 9.5;
      const freq = 0.045 + t * 0.065;
      const splitX = t * 320;
      const build = (xMax) => {
        let d = "";
        const n = Math.max(2, Math.round(xMax / 4));
        for (let i = 0; i <= n; i++) {
          const x = (i / n) * xMax;
          const y = 16 + Math.sin(x * freq + phase) * amp;
          d += (i === 0 ? "M" : "L") + x.toFixed(1) + "," + y.toFixed(1);
        }
        return d;
      };
      bg.setAttribute("d", build(320));
      fg.setAttribute("d", splitX > 2 ? build(splitX) : "M0,16L0,16");
      if (out) out.textContent = String(val);
      if (active && !DS.reduced()) { phase += 0.18 + t * 0.18; raf = requestAnimationFrame(draw); }
      else { raf = 0; }
    };
    const start = () => { active = true; if (!raf) draw(); };
    const stop = () => { active = false; };
    inp.addEventListener("pointerdown", start);
    inp.addEventListener("pointerup", stop);
    inp.addEventListener("pointercancel", stop);
    inp.addEventListener("blur", stop);
    inp.addEventListener("input", () => { draw(); if (Number(inp.value) % 25 === 0) DS.haptic?.("tick", inp); });
    draw();
  });

  // Emoji mood slider
  const MOODS = ["😴", "🥱", "🙂", "😄", "🤩", "🔥", "🚀"];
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
      out.textContent = MOODS[idx] + " " + v;
      if (last !== -1 && idx !== last) DS.haptic?.("tick", inp);
      last = idx;
    };
    inp.addEventListener("input", sync);
    sync();
  });

  // Color spectrum slider
  root.querySelectorAll("[data-color-slider]").forEach((wrap) => {
    if (wrap.__cs) return; wrap.__cs = true;
    const inp = wrap.querySelector("input[type=range]");
    const dot = wrap.querySelector(".hue-dot");
    const txt = wrap.querySelector(".color-out span");
    if (!inp) return;
    const sync = () => {
      const h = Number(inp.value);
      const col = `hsl(${h} 82% 56%)`;
      wrap.style.setProperty("--hue-col", col);
      if (dot) dot.style.background = col;
      if (txt) txt.textContent = h + "°";
    };
    inp.addEventListener("input", sync);
    sync();
  });

  // Confetti burst button
  root.querySelectorAll("[data-confetti]").forEach((btn) => {
    if (btn.__cf) return; btn.__cf = true;
    btn.addEventListener("click", () => {
      DS.haptic?.("success", btn);
      if (DS.reduced()) return;
      const r = btn.getBoundingClientRect();
      const cx = r.left + r.width / 2, cy = r.top + r.height / 2;
      const colors = ["var(--rust)", "var(--sun)", "var(--sky)", "var(--mint)", "var(--ink)"];
      for (let i = 0; i < 18; i++) {
        const dot = document.createElement("span");
        dot.className = "v9-confetti";
        const ang = (Math.PI * 2 * i) / 18 + (Math.random() - 0.5) * 0.4;
        const dist = 48 + Math.random() * 68;
        dot.style.left = cx + "px";
        dot.style.top = cy + "px";
        dot.style.background = colors[i % colors.length];
        dot.style.setProperty("--dx", (Math.cos(ang) * dist).toFixed(1) + "px");
        dot.style.setProperty("--dy", (Math.sin(ang) * dist - 28).toFixed(1) + "px");
        dot.style.setProperty("--rot", (Math.random() * 540 - 270).toFixed(0) + "deg");
        document.body.appendChild(dot);
        setTimeout(() => dot.remove(), 760);
      }
    });
  });

  root.querySelectorAll("[data-v9-tabs]").forEach((el) => {
    wireTabs(el, {
      onChange: (_, tab, panel) => {
        if (panel) DS.motion?.pop?.(panel);
        if (tab) DS.haptic?.("select", tab);
      },
    });
  });
});
