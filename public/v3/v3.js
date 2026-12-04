/* ══ LRDL v3 — components + the one-line page language ════════════════════
   V3.mount("#app", `
     hero eyebrow'Hello' display'One line.' lead'…'
     section title'Parts' body[
       grid[
         card img'a.jpg' title'A' text'…',
         box title'B' text'…'
       ]
     ]
   `)
   Everything renders semantic, labelled, focusable markup from tokens.css. */
(function () {
  "use strict";
  const esc = (v) => String(v ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  // author shorthand: *soft* becomes <em>, **strong** becomes <b>
  const rich = (v) => esc(v).replace(/\*\*([^*]+)\*\*/g, "<b>$1</b>").replace(/\*([^*]+)\*/g, "<em>$1</em>");
  let seq = 0;
  const uid = (p) => p + "-" + (++seq);

  /* ── the parser ─────────────────────────────────────────────────────── */
  function parse(src) {
    // newlines outside quotes are separators, so a page can be written in lines
    let text = "", q = false;
    for (let k = 0; k < src.length; k++) {
      const ch = src[k];
      if (ch === "\\" && q) { text += ch + (src[k + 1] || ""); k++; continue; }
      if (ch === "'") { q = !q; text += ch; continue; }
      text += q ? ch : (ch === "\n" || ch === "\r" ? "," : ch);
    }
    let i = 0;
    // the transformed string is the same length as the source, so an index
    // still maps to a line number for error messages
    const lineAt = (k) => 1 + src.slice(0, k).split("\n").length - 1;
    // spaces separate args; commas separate nodes
    const space = () => { while (i < text.length && /[ \t]/.test(text[i])) i++; };
    const gap = () => { while (i < text.length && /[ \t,]/.test(text[i])) i++; };
    const quoted = () => {
      i++; // '
      let out = "";
      while (i < text.length) {
        if (text[i] === "\\") { out += text[i + 1] || ""; i += 2; continue; }
        if (text[i] === "'") { i++; return out; }
        out += text[i++];
      }
      throw new Error(`v3: line ${lineAt(i)} — unclosed ' at column ${i}`);
    };
    const IDENT = /^[A-Za-z][\w-]*/;
    function node() {
      space();
      const m = IDENT.exec(text.slice(i));
      if (!m) throw new Error(`v3: line ${lineAt(i)} — expected a component near '${text.slice(i, i + 24)}'`);
      const kind = m[0]; i += kind.length;
      if (text[i] === ":") i++;
      const args = {}; let primary = null;
      for (;;) {
        const save = i;
        space();
        if (text[i] === "[" || text[i] === "]" || i >= text.length) { i = save; break; }
        const nm = IDENT.exec(text.slice(i));
        if (nm && text[i + nm[0].length] === "'") { i += nm[0].length; args[nm[0]] = quoted(); continue; }
        if (nm) { args[nm[0]] = "1"; i += nm[0].length; continue; }   // bare flag
        if (text[i] === "'") { primary = quoted(); continue; }
        i = save; break;
      }
      const children = [];
      space();
      if (text[i] === "[") {
        i++;
        for (;;) {
          gap();
          if (i >= text.length) break;
          if (text[i] === "]") { i++; break; }
          children.push(node());
          gap();
        }
      }
      return { kind, args, children, text: primary };
    }
    const out = [];
    while (i < text.length) {
      gap();
      if (i >= text.length) break;
      out.push(node());
      gap();
    }
    return out;
  }

  /* ── small helpers ──────────────────────────────────────────────────── */
  const cls = (base, extra) => base + (extra ? " " + extra : "");
  const flag = (a, ...names) => names.some((n) => a[n] === "1" || a[n] === true);
  // the floating bar reads these for its chapter rail
  const metaAttrs = (a) => (a.nav ? ` data-nav="${esc(a.nav)}"` : "") + (a.icon ? ` data-icon="${esc(a.icon)}"` : "");
  const tone = (a) => (a.tone ? "tone-" + a.tone : "");
  const toneAttr = (a) => (a.tone ? ` data-tone="${esc(a.tone)}"` : "");
  const sectionHead = (a, level) => {
    const id = uid("h");
    const h = level === 1 ? "h1" : "h2";
    return {
      id,
      html: `<header class="v3-section-head">` +
        (a.eyebrow ? `<span class="v3-eyebrow">${esc(a.eyebrow)}</span>` : "") +
        `<${h} class="${level === 1 ? "v3-display" : "v3-title"}" id="${id}">${rich(a.title || a.text || "")}</${h}>` +
        (a.lead ? `<p class="v3-lead">${rich(a.lead)}</p>` : "") +
        `</header>`,
    };
  };
  // custom-built controls: buttons with ARIA, no native widgets
  const checkRow = (a, type) => {
    const radio = type === "radio";
    const on = a.checked === "1";
    return `<button class="v3-check${on ? " is-on" : ""}" type="button" role="${radio ? "radio" : "checkbox"}"` +
      ` aria-checked="${on}"${a.value ? ` data-value="${esc(a.value)}"` : ""}` +
      `${radio ? ` data-radio="${esc(a.name || a.group || "g")}"` : ""} data-check>` +
      `<span class="v3-check-box" aria-hidden="true"></span>` +
      `<span class="v3-check-text"><b>${esc(a.label || "")}</b>` +
      (a.hint ? `<small>${esc(a.hint)}</small>` : "") + `</span></button>`;
  };
  const media = (a, kind, bleed) => {
    const ar = a.ratio ? ` style="--ar:${esc(a.ratio)}"` : "";
    const mcls = "v3-media" + (a.plain === "1" ? " is-plain" : "") + (bleed ? " is-bleed" : "");
    const battr = bleed ? " data-bleed" : "";
    if (kind === "video") {
      return `<figure class="${mcls}"${battr}>` +
        `<video src="${esc(a.src)}"${a.poster ? ` poster="${esc(a.poster)}"` : ""} controls preload="metadata" playsinline${ar}></video>` +
        (a.caption ? `<figcaption>${esc(a.caption)}</figcaption>` : "") + `</figure>`;
    }
    return `<figure class="${mcls}"${battr}>` +
      `<img src="${esc(a.src)}" alt="${esc(a.alt ?? a.caption ?? "")}" loading="lazy" decoding="async"${ar}>` +
      (a.caption ? `<figcaption>${esc(a.caption)}</figcaption>` : "") + `</figure>`;
  };

  /* ── components: kind → markup ──────────────────────────────────────── */
  const K = {
    header(a, kids) {
      return `<header class="v3-header"><a class="v3-brand" href="${esc(a.href || "#")}">` +
        `<i class="v3-brand-dot" aria-hidden="true"></i><b>${esc(a.brand || "")}</b>` +
        (a.tag ? `<span>${esc(a.tag)}</span>` : "") + `</a>` +
        `<div class="v3-header-side">${kids}</div></header>`;
    },
    hero(a, kids) {
      const head = sectionHead({ eyebrow: a.eyebrow, title: a.display || a.title, lead: a.lead }, 1);
      const meta = metaAttrs(a);
      const art = a.img
        ? `<figure class="v3-hero-art"><img src="${esc(a.img)}" alt="${esc(a.alt || "")}" loading="eager" decoding="async">` +
          (a.caption ? `<figcaption>${esc(a.caption)}</figcaption>` : "") + `</figure>`
        : "";
      return `<section class="v3-hero${art ? "" : " is-solo"}"${a.id ? ` id="${esc(a.id)}"` : ""}${meta} aria-labelledby="${head.id}"><div class="v3-hero-copy">${head.html}${kids}</div>${art}</section>`;
    },
    section(a, kids) {
      const id = a.id ? ` id="${esc(a.id)}"` : "";
      const meta = metaAttrs(a);
      if (!a.title && !a.eyebrow && !a.lead) return `<section class="v3-section"${id}${meta}>${kids}</section>`;
      const head = sectionHead(a, 2);
      return `<section class="v3-section"${id}${meta} aria-labelledby="${head.id}">${head.html}${kids ? `<div class="v3-section-body">${kids}</div>` : ""}</section>`;
    },
    stack(a, kids) { return `<div class="${cls("v3-stack", [flag(a, "tight", "is-tight") && "is-tight", flag(a, "loose", "is-loose") && "is-loose"].filter(Boolean).join(" "))}">${kids}</div>`; },
    row(a, kids) { return `<div class="${cls("v3-row", flag(a, "between", "is-between") ? "is-between" : "")}">${kids}</div>`; },
    grid(a, kids) {
      const extra = [flag(a, "cards", "is-cards") && "is-cards", flag(a, "wide", "is-wide") && "is-wide"].filter(Boolean).join(" ");
      return `<div class="${cls("v3-grid", extra)}">${kids}</div>`;
    },
    box(a, kids) {
      return `<div class="${cls("v3-box", [tone(a), a.flat === "1" && "is-flat"].filter(Boolean).join(" "))}"${toneAttr(a)}>` +
        (a.title ? `<h3>${esc(a.title)}</h3>` : "") +
        (a.text ? `<p class="v3-text">${esc(a.text)}</p>` : "") +
        (kids || "") + `</div>`;
    },
    card(a, kids) {
      const href = a.href || a.link;
      const tag = href ? "a" : "article";
      const linkAttr = href ? ` href="${esc(href)}"` : "";
      const pic = a.img ? media({ src: a.img, alt: a.alt || a.title, ratio: a.ratio }) : a.video ? media({ src: a.video, poster: a.poster, ratio: a.ratio }, "video") : "";
      return `<${tag} class="${cls("v3-card", tone(a))}"${linkAttr}${toneAttr(a)}>` +
        pic +
        `<div class="v3-card-body">` +
          (a.num ? `<span class="v3-card-num" aria-hidden="true">${esc(a.num)}</span>` : "") +
          (a.title ? `<h3>${esc(a.title)}</h3>` : "") +
          (a.text ? `<p class="v3-text">${esc(a.text)}</p>` : "") +
          (a.meta ? `<span class="v3-meta">${esc(a.meta)}</span>` : "") +
          (kids || "") +
        `</div></${tag}>`;
    },
    callout(a) {
      return `<div class="${cls("v3-callout", tone(a))}"${toneAttr(a)} role="note">` +
        `<span class="v3-callout-icon" aria-hidden="true">${esc(a.icon || "i")}</span>` +
        `<div>${a.title ? `<b>${esc(a.title)}</b>` : ""}${a.text ? `<p>${esc(a.text)}</p>` : ""}</div></div>`;
    },
    sticker(a) {
      const tilt = a.tilt ? ` style="--tilt:${esc(a.tilt)}deg"` : "";
      return `<div class="${cls("v3-sticker", tone(a))}"${toneAttr(a)}${tilt}>` +
        (a.num ? `<span class="v3-sticker-num">${esc(a.num)}</span>` : "") +
        (a.title ? `<b class="v3-sticker-title">${esc(a.title)}</b>` : "") +
        (a.text ? `<p>${rich(a.text)}</p>` : "") + `</div>`;
    },
    eyebrow(a) { return `<span class="v3-eyebrow">${esc(a.text || "")}</span>`; },
    title(a) { return `<h2 class="v3-title">${rich(a.text || "")}</h2>`; },
    h3(a) { return `<h3 class="v3-h3">${rich(a.text || "")}</h3>`; },
    text(a) { return `<p class="${cls("v3-text", a.strong === "1" ? "v3-strong" : "")}">${rich(a.text || "")}</p>`; },
    lead(a) { return `<p class="v3-lead">${rich(a.text || "")}</p>`; },
    meta(a) { return `<span class="v3-meta">${esc(a.text || "")}</span>`; },
    image(a) { return media(a, "image", true); },
    video(a) { return media(a, "video", true); },
    audio(a) {
      return `<div class="${cls("v3-audio", tone(a))}"${toneAttr(a)}>` +
        `<span class="v3-audio-badge" aria-hidden="true">♪</span>` +
        `<div><b>${esc(a.title || "Audio")}</b>${a.meta ? `<span class="v3-meta">${esc(a.meta)}</span>` : ""}` +
        `<audio controls preload="metadata" src="${esc(a.src)}"></audio></div></div>`;
    },
    btn(a) {
      const kind = [a.kind === "ghost" && "is-ghost", a.kind === "tone" && "is-tone", a.size === "sm" && "is-sm", a.block === "1" && "is-block"].filter(Boolean).join(" ");
      const label = esc(a.text || a.label || "");
      const cl = cls("v3-btn", [kind, tone(a)].filter(Boolean).join(" "));
      const extra = (a.tip ? ` data-tip="${esc(a.tip)}"` : "") +
        (a.opens ? ` data-open-modal="${esc(a.opens)}"` : "") +
        (a.closes === "1" ? ` data-close` : "") +
        (a.toast ? ` data-toast="${esc(a.toast)}"` : "") +
        (a.tone ? ` data-tone="${esc(a.tone)}"` : "");
      const attrs = `${toneAttr(a)}${a.href ? ` href="${esc(a.href)}"` : ` type="button"`}${extra}`;
      const tag = a.href ? "a" : "button";
      return `<${tag} class="${cl}"${attrs}>${label}</${tag}>`;
    },
    link(a) { return `<a class="v3-link" href="${esc(a.href || "#")}"${a.tip ? ` data-tip="${esc(a.tip)}"` : ""}>${esc(a.text || "")}</a>`; },
    badge(a) { return `<span class="${cls("v3-badge", tone(a))}"${toneAttr(a)}>${a.dot === "1" ? `<i class="dot" aria-hidden="true"></i>` : ""}${esc(a.text || "")}</span>`; },
    quote(a) { return `<figure class="${cls("v3-quote", tone(a))}"${toneAttr(a)}><blockquote>${rich(a.text || "")}</blockquote>${a.cite ? `<cite>${esc(a.cite)}</cite>` : ""}</figure>`; },
    metrics(a, kids) { return `<div class="v3-metrics">${kids}</div>`; },
    metric(a) { return `<div class="v3-metric"><b>${esc(a.value || "")}</b><span>${esc(a.label || "")}</span></div>`; },
    list(a, kids) {
      const items = kids || (a.text ? a.text.split("|").map((t) => `<li>${esc(t.trim())}</li>`).join("") : "");
      return `<ul class="${cls("v3-list", a.numbered === "1" ? "is-numbered" : "")}">${items}</ul>`;
    },
    item(a, kids) { return `<li>${esc(a.text || "")}${kids || ""}</li>`; },
    table(a) {
      const head = (a.head || "").split("|").map((h) => `<th scope="col">${esc(h.trim())}</th>`).join("");
      const rows = (a.rows || "").split(";").filter(Boolean).map((r) =>
        `<tr>${r.split("|").map((c) => `<td>${esc(c.trim())}</td>`).join("")}</tr>`).join("");
      return `<div class="v3-table-wrap"><table class="v3-table">${head ? `<thead><tr>${head}</tr></thead>` : ""}<tbody>${rows}</tbody></table></div>`;
    },
    divider() { return `<hr class="v3-divider" style="border:0;border-top:var(--border) solid var(--line);margin:var(--s-5) 0">`; },
    marquee(a) {
      const items = String(a.text || a.items || "").split("|").filter(Boolean).map((t) => `<span>${esc(t.trim())}</span>`).join("");
      return `<div class="v3-marquee" aria-hidden="true"><div class="v3-marquee-track">${items}${items}</div></div>`;
    },
    field(a) {
      const id = uid("f");
      const err = a.error ? uid("e") : "";
      const described = [a.hint ? `${id}-h` : "", err].filter(Boolean).join(" ");
      const bad = a.error ? ` aria-invalid="true"${described ? ` aria-describedby="${described}"` : ""}` : (a.hint ? ` aria-describedby="${id}-h"` : "");
      const control = a.type === "textarea"
        ? `<textarea id="${id}" dir="auto" name="${esc(a.name || "")}" placeholder="${esc(a.placeholder || "")}"${bad}>${esc(a.value || "")}</textarea>`
        : `<input id="${id}" dir="auto" type="${esc(a.type || "text")}" name="${esc(a.name || "")}" placeholder="${esc(a.placeholder || "")}" value="${esc(a.value || "")}"${a.required === "1" ? " required" : ""}${bad}>`;
      return `<label class="v3-field${a.error ? " is-bad" : ""}" for="${id}"><span>${esc(a.label || "")}</span>${control}` +
        (a.hint ? `<small id="${id}-h">${esc(a.hint)}</small>` : "") +
        (a.error ? `<small class="v3-field-error" id="${err}" role="alert">${esc(a.error)}</small>` : "") + `</label>`;
    },
    "switch"(a) {
      const on = a.checked === "1";
      return `<button class="v3-switch${on ? " is-on" : ""}" type="button" role="switch" aria-checked="${on}" data-switch>` +
        `<span class="v3-switch-track" aria-hidden="true"><i></i></span>` +
        `<span class="v3-switch-text"><b>${esc(a.label || "")}</b>` +
        (a.hint ? `<small>${esc(a.hint)}</small>` : "") + `</span></button>`;
    },
    fold(a, kids) {
      const id = uid("d");
      const open = a.open === "1";
      return `<div class="v3-fold${open ? " is-open" : ""}" data-fold>` +
        `<button class="v3-fold-btn" type="button" aria-expanded="${open}" aria-controls="${id}">` +
        `<span>${esc(a.title || a.text || "")}</span><span class="v3-fold-icon" aria-hidden="true"></span></button>` +
        `<div class="v3-fold-body" id="${id}"${open ? "" : " inert"}><div class="v3-fold-inner">${kids}</div></div></div>`;
    },
    tabs(a, kids) { return `<div class="v3-tabs" data-tabs>${kids}</div>`; },
    tablist(a, kids) { return `<div class="v3-tablist" role="tablist" aria-label="${esc(a.label || "Tabs")}">${kids}</div>`; },
    tab(a) {
      const id = uid("t");
      const panel = a.panel || a.id || "";
      return `<button class="v3-tab" type="button" role="tab" id="${id}" aria-selected="false" aria-controls="${esc(panel)}" tabindex="-1" data-panel="${esc(panel)}">${esc(a.title || a.text || "")}</button>`;
    },
    tabpanel(a, kids) { return `<div class="v3-tabpanel" role="tabpanel" id="${esc(a.id || "")}" tabindex="0" hidden>${kids}</div>`; },
    select(a) {
      const id = uid("s");
      const pairs = (a.options || "").split("|").filter(Boolean).map((o) => {
        const cut = o.indexOf(":");
        return cut > -1
          ? { v: o.slice(0, cut).trim(), t: o.slice(cut + 1).trim() }
          : { v: o.trim(), t: o.trim() };
      });
      const current = pairs.find((x) => x.v === String(a.value)) || pairs[0] || { v: "", t: "" };
      const opts = pairs.map((x) =>
        `<li class="v3-select-opt" role="option" data-value="${esc(x.v)}" aria-selected="${x.v === current.v}">${esc(x.t)}</li>`).join("");
      return `<div class="v3-field"><span id="${id}-l">${esc(a.label || "")}</span>` +
        `<span class="v3-select" data-select>` +
        `<button class="v3-select-btn" type="button" aria-haspopup="listbox" aria-expanded="false" aria-labelledby="${id}-l" aria-controls="${id}">` +
        `<span data-select-value>${esc(current.t)}</span><svg viewBox="0 0 24 24" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg></button>` +
        `<ul class="v3-select-menu" id="${id}" role="listbox" hidden>${opts}</ul>` +
        `<input type="hidden" tabindex="-1" name="${esc(a.name || "")}" value="${esc(current.v)}">` +
        `</span>` + (a.hint ? `<small>${esc(a.hint)}</small>` : "") + `</div>`;
    },
    checks(a, kids) {
      const radios = /role="radio"/.test(kids || "");
      return `<div class="v3-checks" role="${radios ? "radiogroup" : "group"}"${radios && a.label ? ` aria-label="${esc(a.label)}"` : ""}>${kids}</div>`;
    },
    check(a) { return checkRow(a, "checkbox"); },
    radio(a) { return checkRow(a, "radio"); },
    progress(a) {
      const v = Math.max(0, Math.min(100, Number(a.value) || 0));
      return `<div class="${cls("v3-progress", tone(a))}"${toneAttr(a)} role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${v}" aria-label="${esc(a.label || "Progress")}">` +
        (a.label ? `<div class="v3-progress-head"><span>${esc(a.label)}</span><span>${v}%</span></div>` : "") +
        `<div class="v3-progress-track"><span class="v3-progress-fill" style="--v:${v}%"></span></div></div>`;
    },
    steps(a, kids) { return `<ol class="v3-steps">${kids}</ol>`; },
    step(a) {
      return `<li class="v3-step"><span class="v3-step-num" aria-hidden="true"></span>` +
        `<div><b>${esc(a.title || a.text || "")}</b>${a.body ? `<p>${esc(a.body)}</p>` : ""}</div></li>`;
    },
    code(a) {
      return `<div class="v3-code"><div class="v3-code-head"><span>${esc(a.lang || "code")}</span>` +
        `<button type="button" data-copy>Copy</button></div>` +
        `<pre><code>${esc(a.text || "")}</code></pre></div>`;
    },
    avatar(a) {
      const initials = String(a.name || a.text || "?").trim().split(/\s+/).map((w) => w[0] || "").slice(0, 2).join("").toUpperCase();
      const cls2 = [a.size === "sm" && "is-sm", a.size === "lg" && "is-lg"].filter(Boolean).join(" ");
      return `<span class="${cls("v3-avatar", cls2)}"${a.name ? ` title="${esc(a.name)}"` : ""}>` +
        (a.src ? `<img src="${esc(a.src)}" alt="${esc(a.name || "")}" loading="lazy" decoding="async">` : esc(initials)) + `</span>`;
    },
    modal(a, kids) {
      const id = a.id || uid("m");
      // an in-page overlay, not a browser dialog: no system popup is involved
      return `<div class="v3-modal" id="${esc(id)}" role="dialog" aria-modal="true" aria-labelledby="${esc(id)}-t" hidden>` +
        `<div class="v3-modal-scrim" data-close></div>` +
        `<div class="v3-modal-card" role="document">` +
        `<div class="v3-modal-head"><h2 id="${esc(id)}-t">${esc(a.title || "")}</h2>` +
        `<button class="v3-modal-close" type="button" data-close aria-label="Close">×</button></div>` +
        (a.text ? `<p class="v3-text">${esc(a.text)}</p>` : "") + (kids || "") + `</div></div>`;
    },
    tag(a) { return `<span class="${cls("v3-tag", tone(a))}"${toneAttr(a)}>${esc(a.text || a.label || "")}</span>`; },
    chip(a) {
      const on = a.on === "1";
      return `<button class="v3-chip${on ? " is-on" : ""}" type="button" aria-pressed="${on}" data-chip>${esc(a.text || a.label || "")}</button>`;
    },
    segmented(a, kids) {
      return `<div class="v3-seg" role="radiogroup" aria-label="${esc(a.label || "Options")}" data-seg>${kids}</div>`;
    },
    seg(a) {
      const on = a.on === "1";
      return `<button class="v3-seg-btn" type="button" role="radio" aria-checked="${on}" data-segbtn${on ? ' tabindex="0"' : ' tabindex="-1"'}>${esc(a.text || a.label || "")}</button>`;
    },
    slider(a) {
      const v = Math.max(0, Math.min(100, Number(a.value) || 0));
      return `<div class="v3-slider" data-slider role="slider" tabindex="0" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${v}" aria-label="${esc(a.label || "Value")}">` +
        `<div class="v3-slider-head"><span>${esc(a.label || "")}</span><b data-slider-out>${v}</b></div>` +
        `<div class="v3-slider-track"><span class="v3-slider-fill" style="--v:${v}%"><i class="v3-slider-thumb" aria-hidden="true"></i></span></div>` +
        (a.hint ? `<small class="v3-slider-hint">${esc(a.hint)}</small>` : "") + `</div>`;
    },
    stat(a) {
      return `<div class="${cls("v3-stat", tone(a))}"${toneAttr(a)}><b>${esc(a.value || "")}</b><span>${esc(a.label || "")}</span></div>`;
    },
    skeleton(a) {
      const lines = Number(a.lines) || 3;
      return `<div class="v3-skeleton" aria-hidden="true">` +
        (a.media === "1" ? `<span class="v3-skeleton-media"></span>` : "") +
        Array.from({ length: lines }, (_, i) => `<span class="v3-skeleton-line"${i === lines - 1 ? ' style="width:62%"' : ""}></span>`).join("") + `</div>`;
    },
    empty(a, kids) {
      return `<div class="v3-empty"><span class="v3-empty-icon" aria-hidden="true">${esc(a.icon || "∅")}</span>` +
        `<b>${esc(a.title || "")}</b>${a.text ? `<p>${esc(a.text)}</p>` : ""}${kids || ""}</div>`;
    },
    kbd(a) { return `<kbd class="v3-kbd">${esc(a.text || "")}</kbd>`; },
    photo(a) {
      return `<figure class="v3-photo"><img src="${esc(a.src)}" alt="${esc(a.alt || a.label || "")}" loading="lazy" decoding="async">` +
        `<figcaption>${a.tag ? `<span class="v3-tag">${esc(a.tag)}</span>` : ""}<b>${esc(a.label || "")}</b>` +
        (a.meta ? `<span>${esc(a.meta)}</span>` : "") + `</figcaption></figure>`;
    },
    timeline(a, kids) { return `<ol class="v3-timeline" aria-label="${esc(a.label || "Timeline")}">${kids}</ol>`; },
    trow(a) {
      return `<li class="v3-trow"><i class="v3-trow-dot${a.tone ? " tone-" + esc(a.tone) : ""}" aria-hidden="true"></i>` +
        `<span class="v3-trow-label">${esc(a.label || "")}</span>` +
        `<b class="v3-trow-value">${esc(a.value || "")}</b>` +
        `<span class="v3-trow-trail">${esc(a.trail || "")}</span></li>`;
    },
    facts(a, kids) { return `<div class="v3-facts">${kids}</div>`; },
    fact(a) {
      return `<div class="v3-fact"><span>${esc(a.label || "")}</span><b>${esc(a.value || "")}</b></div>`;
    },
    services(a, kids) { return `<div class="v3-rows" aria-label="${esc(a.label || "Services")}">${kids}</div>`; },
    svc(a) {
      return `<a class="v3-svc" href="${esc(a.href || "#")}">` +
        `<span class="v3-svc-glyph" aria-hidden="true">${esc(a.icon || "•")}</span>` +
        `<span class="v3-svc-name"><b>${esc(a.name || "")}</b>${a.meta ? `<small>${esc(a.meta)}</small>` : ""}</span>` +
        `<span class="v3-svc-trail">${esc(a.trail || "↗")}</span></a>`;
    },
    footer(a, kids) {
      return `<footer class="v3-footer"><div class="v3-footer-brand">` +
        `<span class="v3-brand-dot" aria-hidden="true"></span><b>${esc(a.brand || "")}</b>` +
        (a.tag ? `<span>${esc(a.tag)}</span>` : "") + `</div>` +
        `<div class="v3-footer-links">${kids}</div>` +
        (a.note ? `<p class="v3-footer-note">${esc(a.note)}</p>` : "") + `</footer>`;
    },
    seal(a) {
      return `<div class="v3-seal${a.tilt ? "" : ""}" style="--tilt:${esc(a.tilt || "-10")}deg" aria-hidden="true">${rich(a.text || "")}</div>`;
    },
    aside(a, kids) {
      return `<section class="${cls("v3-aside", tone(a))}"${toneAttr(a)}>` +
        (a.kicker ? `<span class="v3-eyebrow">${esc(a.kicker)}</span>` : "") +
        `<p class="v3-aside-quote">${rich(a.quote || a.text || "")}</p>` +
        (a.body ? `<p class="v3-aside-body">${rich(a.body)}</p>` : "") + (kids || "") + `</section>`;
    },
    cta(a, kids) {
      const ink = a.kind === "ink" ? " is-ink" : "";
      return `<section class="${cls("v3-cta" + ink, tone(a))}"${toneAttr(a)}>` +
        (a.title ? `<h2 class="v3-title">${esc(a.title)}</h2>` : "") +
        (a.text ? `<p class="v3-lead">${esc(a.text)}</p>` : "") +
        (kids || "") + `</section>`;
    },
    gallery(a, kids) {
      const id = uid("g");
      return `<div class="v3-gallery is-bleed" data-gallery data-bleed aria-roledescription="carousel" aria-label="${esc(a.label || "Gallery")}">` +
        `<div class="v3-gallery-track" id="${id}" tabindex="0">${kids}</div>` +
        `<button class="v3-gallery-nav prev" type="button" data-gallery-prev aria-label="Previous" aria-controls="${id}"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 5 8 12l7 7"/></svg></button>` +
        `<button class="v3-gallery-nav next" type="button" data-gallery-next aria-label="Next" aria-controls="${id}"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="m9 5 7 7-7 7"/></svg></button>` +
        `<p class="v3-sr" data-gallery-status aria-live="polite" aria-atomic="true"></p>` +
        `</div>`;
    },
    gitem(a) {
      const ar = a.ratio ? ` style="--ar:${esc(a.ratio)}"` : "";
      const pic = a.video
        ? `<video src="${esc(a.video)}"${a.poster ? ` poster="${esc(a.poster)}"` : ""} controls preload="metadata" playsinline></video>`
        : `<img src="${esc(a.img || a.src)}" alt="${esc(a.alt ?? a.label ?? "")}" loading="lazy" decoding="async">`;
      return `<figure class="v3-gallery-item"${ar}>${pic}` +
        (a.label || a.meta ? `<figcaption>${a.label ? `<b>${esc(a.label)}</b>` : ""}${a.meta ? `<span>${esc(a.meta)}</span>` : ""}</figcaption>` : "") +
        `</figure>`;
    },
  };

  /* ── render ─────────────────────────────────────────────────────────── */
  // the names people actually type first
  const ALIAS = { div: "box", box2: "box", img: "image", pic: "image", photo: "image",
    txt: "text", p: "text", copy: "text", sec: "section", head: "title",
    button: "btn", a: "link", hr: "divider", dialog: "modal", checkbox: "check",
    select: "select", video: "video", embed: "video", mp4: "video", audio: "audio" };
  function render(nodes) {
    return nodes.map((n) => {
      const kind = ALIAS[n.kind] || n.kind;
      const kids = n.children.length ? render(n.children) : "";
      const fn = K[kind];
      if (!fn) {
        return `<p class="v3-callout" role="note"><span class="v3-callout-icon" aria-hidden="true">?</span><div><b>Unknown component</b><p>${esc(n.kind)}</p></div></p>`;
      }
      return fn({ ...n.args, ...(n.text != null && n.text !== "" ? { text: n.text } : {}) }, kids, n);
    }).join("");
  }

  /* ── wiring: tabs, galleries, toasts ────────────────────────────────── */
  function wire(root) {
    // tabs
    root.querySelectorAll("[data-tabs]").forEach((tabs) => {
      const list = tabs.querySelector(".v3-tablist");
      const panels = [...tabs.querySelectorAll(".v3-tabpanel")];
      const tabEls = [...tabs.querySelectorAll(".v3-tab")];
      if (!list || !tabEls.length) return;
      const select = (i) => {
        tabEls.forEach((t, k) => {
          const on = k === i;
          t.setAttribute("aria-selected", String(on));
          t.tabIndex = on ? 0 : -1;
          const p = document.getElementById(t.dataset.panel);
          if (p) p.hidden = !on;
        });
      };
      tabEls.forEach((t, i) => {
        if (panels[i] && !panels[i].id) panels[i].id = t.dataset.panel;
        if (!t.dataset.panel && panels[i]) t.dataset.panel = panels[i].id;
        t.setAttribute("aria-controls", t.dataset.panel);
        if (panels[i]) panels[i].setAttribute("aria-labelledby", t.id);
        t.addEventListener("click", () => select(i));
        t.addEventListener("keydown", (e) => {
          const dir = e.key === "ArrowRight" ? 1 : e.key === "ArrowLeft" ? -1 : e.key === "Home" ? -i : e.key === "End" ? tabEls.length - 1 - i : 0;
          if (!dir) return;
          e.preventDefault();
          const next = (i + dir + tabEls.length) % tabEls.length;
          tabEls[next].focus();
          select(next);
        });
      });
      select(Math.max(0, tabEls.findIndex((t) => t.getAttribute("aria-selected") === "true")));
    });

    // galleries: page one item, exact snap positions
    root.querySelectorAll("[data-gallery]").forEach((g) => {
      const track = g.querySelector(".v3-gallery-track");
      const prev = g.querySelector("[data-gallery-prev]");
      const next = g.querySelector("[data-gallery-next]");
      if (!track) return;
      const items = () => [...track.querySelectorAll(".v3-gallery-item")];
      // each slide says where it is, and one polite line announces the change
      items().forEach((el, i) => {
        el.setAttribute("role", "group");
        el.setAttribute("aria-roledescription", "slide");
        el.setAttribute("aria-label", i + 1 + " of " + items().length);
      });
      const status = g.querySelector("[data-gallery-status]");
      const say = () => {
        if (!status) return;
        const all = items(); const i = at();
        const cap = all[i] && all[i].querySelector("figcaption b");
        status.textContent = "Slide " + (i + 1) + " of " + all.length + (cap ? ": " + cap.textContent : "");
      };
      // a bleeding strip has inline padding; positions are measured after it
      const startPad = () => parseFloat(getComputedStyle(track).paddingInlineStart) || 0;
      const pos = (el) => Math.max(0, el.offsetLeft - startPad());
      const at = () => {
        const all = items();
        const max = track.scrollWidth - track.clientWidth;
        if (max > 2 && track.scrollLeft >= max - 2) return all.length - 1;
        if (track.scrollLeft <= startPad() + 2) return 0;
        let best = 0, bd = Infinity;
        all.forEach((el, i) => { const d = Math.abs(pos(el) - track.scrollLeft); if (d < bd) { bd = d; best = i; } });
        return best;
      };
      const go = (dir) => {
        const all = items();
        const i = Math.max(0, Math.min(all.length - 1, at() + dir));
        track.scrollTo({ left: pos(all[i]), behavior: "smooth" });
        setTimeout(say, 420);
      };
      const sync = () => {
        if (!prev || !next) return;
        const max = track.scrollWidth - track.clientWidth - 2;
        prev.disabled = track.scrollLeft <= startPad() + 2;
        next.disabled = track.scrollLeft >= max;
      };
      if (prev) prev.addEventListener("click", () => go(-1));
      if (next) next.addEventListener("click", () => go(1));
      track.addEventListener("scroll", sync, { passive: true });
      track.addEventListener("keydown", (e) => {
        if (e.key === "ArrowRight") { e.preventDefault(); go(1); }
        if (e.key === "ArrowLeft") { e.preventDefault(); go(-1); }
        if (e.key === "Home" || e.key === "End") {
          e.preventDefault();
          const all = items();
          const i = e.key === "Home" ? 0 : all.length - 1;
          track.scrollTo({ left: pos(all[i]), behavior: "smooth" });
          setTimeout(say, 420);
        }
      });
      if ("ResizeObserver" in window) { try { new ResizeObserver(sync).observe(track); } catch (_) {} }
      sync();
      // one polite update when a swipe settles, throttled
      let settle;
      track.addEventListener("scroll", () => { clearTimeout(settle); settle = setTimeout(say, 220); }, { passive: true });
      say();
      // the floating arrows only appear while this strip is on screen
      if ("IntersectionObserver" in window) {
        new IntersectionObserver(([e]) => g.classList.toggle("is-near", e.isIntersecting), { threshold: 0.12 }).observe(g);
      }
    });

    // ── custom controls ─────────────────────────────────────────────────
    root.querySelectorAll("[data-switch]").forEach((b) => {
      if (b.__wired) return;
      b.__wired = true;
      const flip = () => b.setAttribute("aria-checked", b.getAttribute("aria-checked") === "true" ? "false" : "true");
      b.addEventListener("click", flip);
      b.addEventListener("keydown", (e) => { if (e.key === " " || e.key === "Enter") { e.preventDefault(); flip(); } });
    });

    root.querySelectorAll("[data-check]").forEach((b) => {
      if (b.__wired) return;
      b.__wired = true;
      const flip = () => {
        const radio = b.getAttribute("role") === "radio";
        if (radio) {
          if (b.getAttribute("aria-checked") === "true") return;
          const group = b.getAttribute("data-radio");
          root.querySelectorAll('[data-radio="' + group + '"]').forEach((o) => o.setAttribute("aria-checked", "false"));
          b.setAttribute("aria-checked", "true");
        } else {
          b.setAttribute("aria-checked", b.getAttribute("aria-checked") === "true" ? "false" : "true");
        }
      };
      b.addEventListener("click", flip);
      b.addEventListener("keydown", (e) => { if (e.key === " " || e.key === "Enter") { e.preventDefault(); flip(); } });
    });

    root.querySelectorAll("[data-select]").forEach((sel) => {
      if (sel.__wired) return;
      sel.__wired = true;
      const btn = sel.querySelector(".v3-select-btn");
      const menu = sel.querySelector(".v3-select-menu");
      const out = sel.querySelector("[data-select-value]");
      const input = sel.querySelector("input");
      const opts = [...menu.querySelectorAll('[role="option"]')];
      let active = Math.max(0, opts.findIndex((o) => o.getAttribute("aria-selected") === "true"));
      const isOpen = () => !menu.hidden;
      const setActive = (i) => {
        active = (i + opts.length) % opts.length;
        opts.forEach((o, k) => o.classList.toggle("is-active", k === active));
        if (opts[active]) opts[active].scrollIntoView({ block: "nearest" });
      };
      const close = () => { sel.classList.remove("is-open"); btn.setAttribute("aria-expanded", "false"); menu.hidden = true; btn.focus(); };
      const open = () => { sel.classList.add("is-open"); btn.setAttribute("aria-expanded", "true"); menu.hidden = false; setActive(active); };
      const pick = (o) => {
        const i = opts.indexOf(o);
        opts.forEach((x) => x.setAttribute("aria-selected", String(x === o)));
        out.textContent = o.textContent;
        input.value = o.dataset.value;
        active = i;
        close();
        input.dispatchEvent(new Event("change", { bubbles: true }));
      };
      btn.addEventListener("click", () => (isOpen() ? close() : open()));
      btn.addEventListener("keydown", (e) => {
        if (!isOpen() && (e.key === "ArrowDown" || e.key === "Enter" || e.key === " ")) { e.preventDefault(); open(); return; }
        if (!isOpen()) return;
        if (e.key === "ArrowDown") { e.preventDefault(); setActive(active + 1); }
        if (e.key === "ArrowUp") { e.preventDefault(); setActive(active - 1); }
        if (e.key === "Home") { e.preventDefault(); setActive(0); }
        if (e.key === "End") { e.preventDefault(); setActive(opts.length - 1); }
        if (e.key === "Enter" || e.key === " ") { e.preventDefault(); if (opts[active]) pick(opts[active]); }
        if (e.key === "Escape") { e.preventDefault(); close(); }
      });
      menu.addEventListener("click", (e) => { const o = e.target.closest('[role="option"]'); if (o) pick(o); });
      menu.addEventListener("mousemove", (e) => { const o = e.target.closest('[role="option"]'); if (o) setActive(opts.indexOf(o)); });
      document.addEventListener("click", (e) => { if (isOpen() && !sel.contains(e.target)) { sel.classList.remove("is-open"); btn.setAttribute("aria-expanded", "false"); menu.hidden = true; } });
    });

    root.querySelectorAll("[data-seg]").forEach((g) => {
      if (g.__wired) return;
      g.__wired = true;
      const btns = [...g.querySelectorAll("[data-segbtn]")];
      const pick = (i) => btns.forEach((b, k) => { b.setAttribute("aria-checked", String(k === i)); b.tabIndex = k === i ? 0 : -1; });
      btns.forEach((b, i) => b.addEventListener("click", () => pick(i)));
      g.addEventListener("keydown", (e) => {
        const i = btns.indexOf(document.activeElement);
        if (i < 0) return;
        const next = e.key === "ArrowRight" ? i + 1 : e.key === "ArrowLeft" ? i - 1 : e.key === "Home" ? 0 : e.key === "End" ? btns.length - 1 : -1;
        if (next < 0) return;
        e.preventDefault();
        const j = (next + btns.length) % btns.length;
        pick(j); btns[j].focus();
      });
    });

    root.querySelectorAll("[data-slider]").forEach((sl) => {
      if (sl.__wired) return;
      sl.__wired = true;
      const fill = sl.querySelector(".v3-slider-fill");
      const out = sl.querySelector("[data-slider-out]");
      const track = sl.querySelector(".v3-slider-track");
      const set = (v) => {
        v = Math.max(0, Math.min(100, Math.round(v)));
        sl.setAttribute("aria-valuenow", v);
        fill.style.setProperty("--v", v + "%");
        if (out) out.textContent = v;
      };
      const fromX = (x) => { const r = track.getBoundingClientRect(); set(((x - r.left) / r.width) * 100); };
      let drag = false;
      sl.addEventListener("pointerdown", (e) => { drag = true; fromX(e.clientX); if (sl.setPointerCapture) sl.setPointerCapture(e.pointerId); });
      sl.addEventListener("pointermove", (e) => { if (drag) fromX(e.clientX); });
      sl.addEventListener("pointerup", () => { drag = false; });
      sl.addEventListener("keydown", (e) => {
        const v = Number(sl.getAttribute("aria-valuenow")) || 0;
        const map = { ArrowRight: v + 1, ArrowUp: v + 1, ArrowLeft: v - 1, ArrowDown: v - 1, Home: 0, End: 100, PageUp: v + 10, PageDown: v - 10 };
        if (e.key in map) { e.preventDefault(); set(map[e.key]); }
      });
    });

    root.querySelectorAll("[data-chip]").forEach((c) => {
      if (c.__wired) return;
      c.__wired = true;
      c.addEventListener("click", () => c.setAttribute("aria-pressed", c.getAttribute("aria-pressed") === "true" ? "false" : "true"));
    });

    root.querySelectorAll("[data-fold]").forEach((f) => {
      if (f.__wired) return;
      f.__wired = true;
      const btn = f.querySelector(".v3-fold-btn");
      const body = f.querySelector(".v3-fold-body");
      btn.addEventListener("click", () => {
        const open = f.classList.toggle("is-open");
        btn.setAttribute("aria-expanded", String(open));
        if (open) body.removeAttribute("inert"); else body.setAttribute("inert", "");
      });
    });

    // ── reveal + counters ───────────────────────────────────────────────
    const reduce = window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (!reduce && "IntersectionObserver" in window) {
      const io = new IntersectionObserver((entries) => {
        entries.forEach((e) => {
          if (!e.isIntersecting) return;
          e.target.classList.add("is-in");
          io.unobserve(e.target);
        });
      }, { threshold: 0.12, rootMargin: "0px 0px -40px" });
      root.querySelectorAll(".v3-section-head, .v3-card, .v3-cta, .v3-metrics, .v3-photo, .v3-facts, .v3-rows, .v3-stat")
        .forEach((el) => { if (el.__rise) return; el.__rise = true; el.classList.add("v3-rise"); io.observe(el); });
    }
    if (!reduce && "IntersectionObserver" in window) {
      const co = new IntersectionObserver((entries) => {
        entries.forEach((e) => {
          if (!e.isIntersecting) return;
          const b = e.target;
          co.unobserve(b);
          const target = parseInt(String(b.textContent).replace(/[^0-9]/g, ""), 10);
          if (!target) return;
          const suffix = String(b.textContent).replace(/[0-9]/g, "");
          const t0 = performance.now();
          const step = (t) => {
            const k = Math.min(1, (t - t0) / 700);
            b.textContent = Math.round(target * (1 - Math.pow(1 - k, 3))) + suffix;
            if (k < 1) requestAnimationFrame(step);
          };
          requestAnimationFrame(step);
        });
      }, { threshold: 0.6 });
      root.querySelectorAll(".v3-metric b").forEach((b) => { if (b.__count) return; b.__count = true; co.observe(b); });
    }

    // overlays: in-page dialog, focus trapped by hand, no browser popup
    const openModal = (d) => {
      if (!d || !d.hidden) return;
      d.__return = document.activeElement;
      d.hidden = false;
      d.classList.add("is-open");
      document.documentElement.classList.add("v3-modal-open");
      const first = d.querySelector("button, [href], input, select, textarea, [tabindex]:not([tabindex='-1'])");
      if (first) first.focus();
    };
    const closeModal = (d) => {
      if (!d || d.hidden) return;
      d.hidden = true;
      d.classList.remove("is-open");
      document.documentElement.classList.remove("v3-modal-open");
      if (d.__return && d.__return.focus) d.__return.focus();
    };
    root.querySelectorAll("[data-open-modal]").forEach((b) => {
      if (b.__wired) return;
      b.__wired = true;
      b.addEventListener("click", () => openModal(document.getElementById(b.dataset.openModal)));
    });
    root.querySelectorAll("[data-close]").forEach((b) => {
      if (b.__wired) return;
      b.__wired = true;
      b.addEventListener("click", () => closeModal(b.closest(".v3-modal")));
    });
    root.querySelectorAll(".v3-modal").forEach((d) => {
      if (d.__wiredModal) return;
      d.__wiredModal = true;
      d.addEventListener("keydown", (e) => {
        if (e.key === "Escape") { e.preventDefault(); closeModal(d); return; }
        if (e.key !== "Tab") return;
        const focusable = [...d.querySelectorAll("button, [href], input, select, textarea, [tabindex]:not([tabindex='-1'])")]
          .filter((el) => !el.hasAttribute("disabled") && el.offsetParent !== null);
        if (!focusable.length) return;
        const first = focusable[0], last = focusable[focusable.length - 1];
        if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
        else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
      });
    });
    root.querySelectorAll("[data-toast]").forEach((b) => {
      if (b.__wired) return;
      b.__wired = true;
      b.addEventListener("click", () => toast({ text: b.dataset.toast, tone: b.dataset.tone || "", icon: b.dataset.tone === "bad" ? "×" : b.dataset.tone === "warn" ? "!" : "✓" }));
    });
    root.querySelectorAll("[data-copy]").forEach((b) => {
      if (b.__wired) return;
      b.__wired = true;
      b.addEventListener("click", async () => {
        const box = b.closest(".v3-code");
        const text = box ? box.querySelector("code").textContent : "";
        try { await navigator.clipboard.writeText(text); toast({ text: "Copied", tone: "mint", icon: "✓" }); }
        catch (_) { toast({ text: "Select and copy", tone: "sun", icon: "!" }); }
      });
    });
  }

  /* ── toast ──────────────────────────────────────────────────────────── */
  let toastHost = null;
  function toast(msgOrObj) {
    const o = typeof msgOrObj === "string" ? { text: msgOrObj } : (msgOrObj || {});
    if (!toastHost) {
      toastHost = document.createElement("div");
      toastHost.className = "v3-toasts";
      toastHost.setAttribute("role", "region");
      toastHost.setAttribute("aria-label", "Notifications");
      toastHost.setAttribute("aria-live", "polite");
      document.body.appendChild(toastHost);
    }
    const el = document.createElement("div");
    el.className = "v3-toast" + (o.tone ? " tone-" + o.tone : "");
    el.innerHTML = `<span class="v3-toast-icon" aria-hidden="true">${esc(o.icon || "✓")}</span>` +
      `<div>${o.title ? `<b>${esc(o.title)}</b>` : ""}<p>${esc(o.text || "")}</p></div>` +
      `<button type="button" aria-label="Dismiss">×</button>`;
    const close = () => { el.classList.add("is-out"); setTimeout(() => el.remove(), 260); };
    el.querySelector("button").addEventListener("click", close);
    toastHost.appendChild(el);
    setTimeout(close, o.ms || 3200);
    return el;
  }

  /* ── public API ─────────────────────────────────────────────────────── */
  function mount(target, src) {
    const el = typeof target === "string" ? document.querySelector(target) : target;
    if (!el) throw new Error("v3: no mount target " + target);
    try {
      el.innerHTML = render(parse(src));
    } catch (err) {
      // a typo should show where it is, not leave a blank page
      console.error(err);
      const msg = String((err && err.message) || err);
      el.innerHTML = `<div class="v3-callout tone-rust" role="alert"><span class="v3-callout-icon" aria-hidden="true">!</span><div><b>The page did not compile</b><p>${esc(msg)}</p></div></div>`;
      return el;
    }
    // every component is its own dodge target: one shift per component, not a
    // group shift. `data-dodge-self` stops the dock lifting to a layout box.
    el.querySelectorAll(".v3-hero, .v3-section-head, .v3-title, .v3-lead, .v3-box, .v3-card, .v3-callout, .v3-media, .v3-audio, .v3-quote, .v3-metric, .v3-table-wrap, .v3-fold, .v3-tabs, .v3-cta, .v3-gallery, .v3-btn, .v3-field, .v3-switch")
      .forEach((n) => { n.setAttribute("data-lrdl", ""); n.setAttribute("data-dodge-self", ""); });
    wire(el);
    return el;
  }

  // compile-check without touching the DOM (handy in CI)
  function check(src) {
    try { return { ok: true, nodes: parse(src).length }; }
    catch (err) { return { ok: false, error: String((err && err.message) || err) }; }
  }

  window.V3 = { mount, render, parse, check, toast, wire, parts: () => Object.keys(K).sort(), version: "3.3" };

  // full-bleed media: measure the gutters from the page wrap, not 100vw
  function layoutBleed() {
    document.querySelectorAll(".is-bleed").forEach((el) => {
      const wrap = el.closest(".v3-wrap") || el.parentElement;
      if (!wrap) return;
      const wr = wrap.getBoundingClientRect();
      const cs = getComputedStyle(wrap);
      const left = Math.max(0, wr.left + (parseFloat(cs.paddingLeft) || 0));
      const vw = document.documentElement.clientWidth;
      const right = Math.max(0, vw - (wr.right - (parseFloat(cs.paddingRight) || 0)));
      el.style.setProperty("--bl", Math.round(left) + "px");
      el.style.setProperty("--br", Math.round(right) + "px");
    });
  }
  const measureScrollbar = layoutBleed;
  measureScrollbar();
  if ("ResizeObserver" in window) {
    try { new ResizeObserver(measureScrollbar).observe(document.documentElement); } catch (_) {}
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", measureScrollbar);
  else setTimeout(measureScrollbar, 0);
  window.addEventListener("load", measureScrollbar);
  setTimeout(layoutBleed, 60);
  setTimeout(layoutBleed, 400);
  window.addEventListener("resize", measureScrollbar, { passive: true });

  // zero-JS pages: a <script type="text/v3" data-target="#app">…</script> mounts
  // itself, so a page is markup + the DSL and nothing else
  function autoboot() {
    document.querySelectorAll('script[type="text/v3"]').forEach((el) => {
      if (el.__mounted) return;
      el.__mounted = true;
      const sel = el.getAttribute("data-target");
      const target = sel ? document.querySelector(sel) : (el.previousElementSibling || el.parentElement);
      if (target) mount(target, el.textContent || "");
    });
    // opt-in dock: <body data-dock="LRDL" data-dock-nav="…"> builds the shared bar
    const b = document.body;
    if (b && b.hasAttribute("data-dock") && window.UI && typeof UI.dock === "function" && !window.__dock) {
      window.__dock = UI.dock({
        label: b.getAttribute("data-dock") || document.title,
        autoNav: !b.hasAttribute("data-dock-no-nav"),
        navSelector: b.getAttribute("data-dock-nav") || ".v3-main section[id], .v3-hero[id]"
      });
    }
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", autoboot);
  else setTimeout(autoboot, 0);
})();
