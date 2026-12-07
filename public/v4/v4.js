/* ══ LRDL v4 — a page language over the real components ═══════════════════
   Every part here is the component the sites already use: `.btn`, `.sticker`,
   `.panel`, `.field`, `.select`, `.disc`, `.tabs`, `.table`, `.carousel` and
   `UI.*` behind them. v4 adds no look of its own; it adds a terse page DSL.

   box text'Hi'                 → UI.panel
   sticker num'01' title'Bloo'  → the work sticker the homepage uses
   grid[ card … ]               → .auto-grid
   section title'Work' [ … ]    → UI.section with the numbered head
*/
(() => {
  "use strict";
  const UI = window.UI;
  if (!UI) throw new Error("v4 needs ui.js");

  const esc = (v) => String(v ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const rich = (v) => esc(v).replace(/\*\*([^*]+)\*\*/g, "<b>$1</b>").replace(/\*([^*]+)\*/g, "<em>$1</em>");
  let seq = 0;
  const uid = (p) => p + "-" + (++seq);

  let secNo = 0;
  let hasHero = false;
  // a small line icon per section so the dock can present a side rail
  const ICONS = [
    '<path d="M4 11 12 4l8 7v9a1 1 0 0 1-1 1h-5v-6H10v6H5a1 1 0 0 1-1-1z"/>',
    '<rect x="4" y="4" width="7" height="7" rx="2"/><rect x="13" y="4" width="7" height="7" rx="2"/><rect x="4" y="13" width="7" height="7" rx="2"/><rect x="13" y="13" width="7" height="7" rx="2"/>',
    '<path d="M4 7h16M4 12h10M4 17h7"/>',
    '<rect x="4" y="5" width="16" height="14" rx="3"/><path d="M8 10h8M8 14h5"/>',
    '<path d="M4 18V9M10 18V5M16 18v-6M22 18V7"/>',
    '<rect x="3" y="5" width="18" height="14" rx="3"/><path d="m10 9 5 3-5 3z"/>',
    '<circle cx="12" cy="12" r="7"/><path d="M12 8v4l3 2"/>'
  ];
  const flag = (a, ...names) => names.some((n) => a[n] === "1" || a[n] === true);
  const toneClass = (a) => (a.tone ? " tone-" + a.tone : "");
  const toneAttr = (a) => (a.tone ? ` data-tone="${esc(a.tone)}"` : "");
  const hrefOf = (a) => a.href || a.link || "";

  /* ── DSL parser ───────────────────────────────────────────────────── */
  function parse(src) {
    let text = "", q = false;
    for (let k = 0; k < src.length; k++) {
      const ch = src[k];
      if (ch === "\\" && q) { text += ch + (src[k + 1] || ""); k++; continue; }
      if (ch === "'") { q = !q; text += ch; continue; }
      text += q ? ch : (ch === "\n" || ch === "\r" ? "," : ch);
    }
    let i = 0;
    const lineAt = (k) => 1 + src.slice(0, k).split("\n").length - 1;
    const space = () => { while (i < text.length && /[ \t]/.test(text[i])) i++; };
    const gap = () => { while (i < text.length && /[ \t,]/.test(text[i])) i++; };
    const quoted = () => {
      i++;
      let out = "";
      while (i < text.length) {
        if (text[i] === "\\") { out += text[i + 1] || ""; i += 2; continue; }
        if (text[i] === "'") { i++; return out; }
        out += text[i++];
      }
      throw new Error(`v4: line ${lineAt(i)} — unclosed '`);
    };
    const IDENT = /^[A-Za-z][\w-]*/;
    function node() {
      space();
      const m = IDENT.exec(text.slice(i));
      if (!m) throw new Error(`v4: line ${lineAt(i)} — expected a component near '${text.slice(i, i + 24)}'`);
      const kind = m[0]; i += kind.length;
      if (text[i] === ":") i++;
      const args = {}; let primary = null;
      for (;;) {
        space();
        if (i >= text.length || text[i] === "]" || text[i] === ",") break;
        const nm = IDENT.exec(text.slice(i));
        if (nm && text[i + nm[0].length] === "'") { i += nm[0].length; args[nm[0]] = quoted(); continue; }
        if (nm) { args[nm[0]] = "1"; i += nm[0].length; continue; }
        if (text[i] === "'") { primary = quoted(); continue; }
        break;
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

  /* ── helpers ───────────────────────────────────────────────────────── */
  const btn = (a, label) => {
    const cls = ["btn", a.kind === "ghost" && "btn-ghost", a.kind === "sun" && "btn-sun",
      a.kind === "mint" && "btn-mint", a.kind === "rust" && "btn-rust", a.size === "sm" && "btn-sm",
      a.size === "lg" && "btn-lg", a.cls || ""].filter(Boolean).join(" ");
    const extra = (a.opens ? ` data-open-modal="${esc(a.opens)}"` : "") + (a.toast ? ` data-toast="${esc(a.toast)}"` : "")
      + (a.confetti ? " data-confetti" : "");
    return hrefOf(a)
      ? `<a class="${cls}" href="${esc(hrefOf(a))}"${extra}>${rich(label)}</a>`
      : `<button class="${cls}" type="button"${extra}>${rich(label)}</button>`;
  };

  const panel = (a, kids) => UI.panel({
    id: a.id || "", kicker: a.eyebrow || "", title: a.title || "",
    body: `<div class="stack tight">${a.text ? `<p>${rich(a.text)}</p>` : ""}${kids || ""}</div>`,
    cls: a.cls || "",
  });

  const displayOf = (s) => {
    const parts = String(s || "").split("|").map((x) => x.trim()).filter(Boolean);
    return parts.length > 1
      ? UI.display({ lines: parts.map((p) => ({ text: p.replace(/\*/g, ""), em: (p.match(/\*([^*]+)\*/) || [])[1] })) })
      : UI.display({ title: String(s || "").replace(/\*/g, ""), em: (String(s || "").match(/\*([^*]+)\*/) || [])[1] });
  };

  /* ── components ────────────────────────────────────────────────────── */
  const K = {
    header(a, kids) {
      const brand = a.brand || a.title || "";
      return `<header class="v4-head"${a.id ? ` id="${esc(a.id)}"` : ""}><div class="wrap v4-head-in">`
        + `<a class="masthead" href="${esc(a.href || "#")}"><span class="masthead-dot" aria-hidden="true"></span><b>${esc(brand)}</b>`
        + (a.tag ? `<span class="masthead-tag">${esc(a.tag)}</span>` : "") + `</a>`
        + `<div class="cluster v4-head-nav">${kids || ""}</div></div></header>`;
    },
    hero(a, kids) {
      hasHero = true;
      const id = a.id ? ` id="${esc(a.id)}"` : "";
      const nav = a.nav || "Top";
      const eyebrow = a.eyebrow
        ? `<p class="masthead v4-hero-eyebrow" data-lrdl><span class="masthead-dot" aria-hidden="true"></span>${esc(a.eyebrow)}</p>`
        : "";
      // Each part of the opener is its own dodge target, so the eyebrow, the
      // display, the lead and the actions flex one by one as the side bar
      // moves — the whole hero never slides as a single block.
      return `<section class="section v4-hero"${id} data-nav="${esc(nav)}" data-icon="<path d='M4 11 12 4l8 7v9a1 1 0 0 1-1 1h-5v-6H10v6H5a1 1 0 0 1-1-1z'/>"><div class="wrap">`
        + `<div class="v4-hero-body">${eyebrow}`
        + `<h1 class="display hero-title" data-lrdl>${rich(a.display || a.title || "")}</h1>`
        + (a.lead ? `<p class="lede hero-lead" data-lrdl>${rich(a.lead)}</p>` : "")
        + `<div class="hero-foot" data-lrdl>${kids || ""}</div></div></div></section>`;
    },
    section(a, kids) {
      const index = a.num || a.index || String(++secNo).padStart(2, "0");
      return UI.section({
        id: a.id || "", index, kicker: a.eyebrow || "",
        title: a.title || "", lead: a.lead || "",
        body: kids ? `<div class="stack">${kids}</div>` : "",
        nav: a.nav || "", icon: a.icon || ICONS[secNo % ICONS.length],
        // without a hero, the first section's title is the page's h1
        heading: !hasHero && secNo === 1 ? "h1" : "h2",
      });
    },
    group(a, kids) {
      const cols = a.cols || "3";
      return `<section class="group" data-cols="${esc(cols)}" data-kind="${esc(a.kind || "")}">`
        + `<div class="group-head"><span class="group-no" aria-hidden="true"></span>`
        + `<h3 class="group-title">${esc(a.title || "")}</h3><span class="group-rule"></span>`
        + (a.meta ? `<span class="group-meta">${esc(a.meta)}</span>` : "") + `</div>`
        + `<div class="auto-grid">${kids || ""}</div></section>`;
    },
    stack(a, kids) { return `<div class="stack${flag(a, "tight") ? " tight" : ""}">${kids}</div>`; },
    row(a, kids) { return `<div class="cluster">${kids}</div>`; },
    grid(a, kids, n) { return `<div class="auto-grid" data-n="${n && n.children ? n.children.length : ""}">${kids}</div>`; },
    box(a, kids) { return panel(a, kids); },
    panel(a, kids) { return panel(a, kids); },
    card(a, kids) {
      if (a.img) {
        return `<article class="panel v4-card" data-lrdl>${UI.media({ src: a.img, alt: a.alt || a.title || "", ratio: a.ratio || "4 / 3" })}`
          + `<div class="v4-card-body">${a.title ? `<h3 class="h3">${esc(a.title)}</h3>` : ""}`
          + (a.text ? `<p>${rich(a.text)}</p>` : "") + (a.meta ? `<span class="meta">${esc(a.meta)}</span>` : "") + (kids || "") + `</div></article>`;
      }
      return UI.card({ variant: "work", num: a.num || "", title: a.title || "", body: a.text || "", links: a.href ? [{ href: a.href, label: a.link || "Open" }] : [] });
    },
    sticker(a, kids) { return UI.card({ variant: "work", num: a.num || "", title: a.title || (a.body ? "" : a.text) || "", body: a.body || (a.title ? a.text : "") || "", links: a.href ? [{ href: a.href, label: a.link || "Open" }] : [], cls: "sticker" }); },
    callout(a, kids) { return `<div class="callout v4-callout" data-lrdl><b>${esc(a.title || "")}</b>${a.text ? `<p>${rich(a.text)}</p>` : ""}${kids || ""}</div>`; },
    alert(a) { return UI.alert({ tone: a.tone || "info", title: a.title || "", body: a.text || "" }); },
    btn(a) { return btn(a, a.text || a.label || ""); },
    link(a) { return `<a class="v4-link" href="${esc(a.href || "#")}">${esc(a.text || a.label || "")}</a>`; },
    tag(a) { return UI.tag(a.text || a.label || "", a.tone ? "tag-" + a.tone : ""); },
    badge(a) { return UI.badge({ text: a.text || a.label || "", tone: a.tone || "neutral", dot: a.dot === "1" }); },
    avatar(a) { return UI.avatar(a.name || a.text || "?", a.size === "lg" ? "lg" : a.size === "sm" ? "sm" : ""); },
    kbd(a) { return UI.kbd(a.text || ""); },
    meta(a) { return `<p class="meta">${esc(a.text || "")}</p>`; },
    lede(a) { return `<p class="lede">${rich(a.text || "")}</p>`; },
    text(a) { return `<p>${rich(a.text || "")}</p>`; },
    h3(a) { return `<h3 class="h3">${rich(a.text || a.title || "")}</h3>`; },
    title(a) { return `<h2 class="h2">${rich(a.text || "")}</h2>`; },
    eyebrow(a) { return `<span class="kicker">${esc(a.text || "")}</span>`; },

    field(a) {
      return UI.field({ id: a.id || "", label: a.label || "", name: a.name || "", type: a.type || "text",
        value: a.value || "", placeholder: a.placeholder || "", hint: a.hint || "", required: a.required === "1" });
    },
    select(a) {
      const options = String(a.options || "").split("|").filter(Boolean).map((o) => {
        const c = o.indexOf(":");
        return c > -1 ? { id: o.slice(0, c).trim(), label: o.slice(c + 1).trim() } : { id: o.trim(), label: o.trim() };
      });
      const id = uid("sel");
      return `<div class="field"><span class="field-label">${esc(a.label || "")}</span>`
        + UI.select({ id, inputId: id + "-v", name: a.name || "", options, value: a.value || (options[0] && options[0].id) })
        + (a.hint ? `<p class="field-hint">${esc(a.hint)}</p>` : "") + `</div>`;
    },
    switch(a) { return UI.switch({ id: a.id || uid("sw"), name: a.name || "", label: a.label || "", hint: a.hint || "", checked: a.checked === "1", setting: a.setting || "" }); },
    checks(a, kids) { return `<div class="v4-checks">${kids}</div>`; },
    check(a) { return UI.checkbox({ label: a.label || "", hint: a.hint || "", checked: a.checked === "1" }); },
    radio(a) {
      return `<label class="check"><input type="radio" name="${esc(a.name || "r")}"${a.checked === "1" ? " checked" : ""}>`
        + `<span class="check-box" aria-hidden="true"></span><span class="check-text"><b>${esc(a.label || "")}</b>`
        + (a.hint ? `<small>${esc(a.hint)}</small>` : "") + `</span></label>`;
    },
    progress(a) { return UI.progress({ value: Number(a.value) || 0, label: a.label || "", id: a.id || uid("pr") }); },
    slider(a) {
      // fixed: the thumb snaps to the named stops; dynamic: continuous 0-100
      const labels = String(a.steps || "").split("|").map((s) => s.trim()).filter(Boolean);
      const fixed = labels.length > 1 || a.fixed;
      const steps = fixed
        ? labels.map((label, i) => ({ value: Math.round((i / (labels.length - 1)) * 100), label, hint: "" }))
        : [];
      return UI.slider({ id: a.id || uid("sl"), inputId: uid("slv"), name: a.name || "", min: 0, max: 100,
        value: Math.max(0, Math.min(100, Number(a.value) || 0)), label: a.label || "",
        steps, variant: fixed ? "fixed" : "dynamic" });
    },
    fold(a, kids) { return UI.fold({ id: a.id || uid("d"), title: a.title || a.text || "", body: kids || "", open: a.open === "1" }); },
    tabs(a, kids, n) {
      const list = (n.children || []).find((c) => c.kind === "tablist");
      const panels = (n.children || []).filter((c) => c.kind === "tabpanel");
      const tabs = ((list && list.children) || []).map((t) => {
        const id = t.args.id || uid("t");
        const panel = panels.find((p) => p.args.id === id);
        return { id, label: t.args.title || t.args.text || "", body: panel ? render(panel.children) : "" };
      });
      return UI.tabs({ id: a.id || uid("tabs"), tabs });
    },
    tablist() { return ""; },
    tab(a) { return ""; },
    tabpanel(a, kids) { return ""; },
    table(a) {
      const head = String(a.head || "").split("|").map((h) => h.trim()).filter(Boolean);
      const rows = String(a.rows || "").split(";").filter(Boolean).map((r) => r.split("|").map((c) => c.trim()));
      return UI.table({ head, rows });
    },
    quote(a) { return UI.quote({ text: a.text || "", cite: a.cite || "" }); },
    metrics(a, kids) { return `<div class="metrics" data-lrdl>${kids}</div>`; },
    rating(a) { return UI.rating({ value: Number(a.value) || 0, max: Number(a.max) || 5, label: a.label || "Rating" }); },
    swatches(a) { return UI.swatches({ colors: String(a.colors || "").split("|").map((x) => x.trim()).filter(Boolean), note: a.note || "" }); },
    datagrid(a) {
      const columns = String(a.columns || "").split("|").map((x) => x.trim()).filter(Boolean)
        .map((label) => ({ label: label.replace(/#$/, ""), num: /#$/.test(label) }));
      const rows = String(a.rows || "").split(";").map((r) => r.split("|").map((c) => c.trim())).filter((r) => r.length);
      return UI.datagrid({ columns, rows, sum: a.sum || "", search: a.search || "Filter rows…", label: a.label || "Table", cls: a.wide === "1" ? "dg-wide" : "" });
    },
    spark(a) { return UI.spark({ values: String(a.values || "").split(","), label: a.label || "Trend" }); },
    chart(a) { return UI.chart({ kind: a.kind || "bars", key: a.key || "", label: a.label || "", unit: a.unit || "", note: a.note || "Last 12 hours", cls: a.wide === "1" ? "chart-wide" : "" }); },
    integration(a) {
      return UI.integration({
        key: a.key || "", service: a.service || "", title: a.title || "", value: a.value || "",
        state: a.state || "", detail: a.detail || "", href: a.href || "", icon: a.icon || "",
      });
    },
    bars(a) { return UI.bars({ values: String(a.values || "").split(","), label: a.label || "Bars" }); },
    donut(a) { return UI.donut({ value: Number(a.value) || 0, max: Number(a.max) || 100, label: a.label || "", unit: a.unit || "%" }); },
    pager(a) { return UI.pager({ pages: Number(a.pages) || 5, page: Number(a.page) || 1, label: a.label || "Pages" }); },
    crumbs(a) { return UI.crumbs({ items: String(a.items || "").split("|").map((x) => x.trim()).filter(Boolean) }); },
    skeleton(a) { return UI.skeleton({ lines: Number(a.lines) || 3, avatar: a.avatar === "1" }); },
    activity(a) {
      const items = String(a.items || "").split(";").map((x) => x.split("|").map((y) => y.trim())).filter((x) => x[0])
        .map(([text, time, flag]) => ({ text, time: time || "", now: flag === "now" }));
      return UI.activity({ items });
    },
    chat(a, kids) { return `<div class="chat" data-lrdl>${kids}</div>`; },
    msg(a) {
      return `<div class="chat-msg ${a.me ? "me" : "them"}">${a.name ? `<b>${esc(a.name)}</b>` : ""}`
        + `${a.typing ? `<span class="chat-typing" role="status"><span class="sr-only">typing</span><i aria-hidden="true"></i><i aria-hidden="true"></i><i aria-hidden="true"></i></span>` : esc(a.text || "")}</div>`;
    },
    timeline(a, kids) { return `<ol class="timeline" data-lrdl>${kids}</ol>`; },
    titem(a) { return `<li${a.now ? ' class="is-now"' : ""}><b>${esc(a.title || "")}</b><span>${esc(a.meta || "")}</span></li>`; },
    metric(a) { return `<div class="metric"><b>${esc(a.value || "")}</b><span>${esc(a.label || "")}</span></div>`; },
    stat(a) { return UI.stat({ label: a.label || "", value: a.value || 0, tone: a.tone || "mint" }); },
    steps(a, kids) { return `<ol class="steps" data-lrdl>${kids}</ol>`; },
    step(a) { return `<li class="step"><span class="step-num" aria-hidden="true"></span><div><b>${esc(a.title || a.text || "")}</b>${a.body ? `<p>${esc(a.body)}</p>` : ""}</div></li>`; },
    code(a) { return UI.code({ code: a.text || "", lang: a.lang || "", copy: a.copy !== "0" }); },
    list(a, kids) { return `<ul class="list">${kids || ""}</ul>`; },
    item(a) { return `<li>${rich(a.text || "")}</li>`; },
    marquee(a) { return UI.marquee(String(a.text || "").split("|").filter(Boolean)); },
    image(a) { return UI.media({ src: a.src || a.text || "", alt: a.alt || a.caption || "", ratio: a.ratio || "16 / 9", caption: a.caption || "" }); },
    video(a) {
      return `<figure class="media v4-video" style="aspect-ratio:${esc(a.ratio || "16 / 9")}"><div class="media-frame">`
        + `<video src="${esc(a.src || a.text || "")}"${a.poster ? ` poster="${esc(a.poster)}"` : ""} controls preload="metadata" playsinline></video></div>`
        + (a.caption ? `<figcaption class="media-cap">${esc(a.caption)}</figcaption>` : "") + `</figure>`;
    },
    audio(a) { return UI.audioPlayer({ src: a.src || a.text || "", title: a.title || "", artist: a.artist || "" }); },
    gallery(a, kids, n) {
      const items = (n.children || []).filter((c) => c.kind === "gitem").map((c) => {
        const video = c.args.video || "";
        const audio = c.args.audio || "";
        return {
          src: video || audio || c.args.img || c.args.src || "",
          type: video ? "video" : audio ? "audio" : undefined,
          poster: c.args.poster || "",
          ratio: Number(c.args.ratio) || 1.6,
          label: c.args.label || "",
          meta: c.args.meta || "",
        };
      });
      return UI.photoCarousel({ items, label: a.label || "Media" });
    },
    gitem(a) {
      return `<figure class="carousel-slide"><img src="${esc(a.img || a.src || "")}" alt="${esc(a.alt || a.label || "")}" loading="lazy" decoding="async">`
        + `<figcaption><b>${esc(a.label || "")}</b><span>${esc(a.meta || "")}</span></figcaption></figure>`;
    },
    photo(a) { return UI.photoTile({ src: a.src || a.text || "", alt: a.alt || a.label || "", label: a.label || "", meta: a.meta || "", cls: a.cls || "" }); },
    player(a) { return UI.mediaPlayer({ title: a.title || "", artist: a.artist || "", art: a.art || "", time: a.time || "0:00", total: a.total || "3:00" }); },
    file(a) { return UI.fileViewer({ src: a.src || a.text || "", name: a.name || a.label || "", kind: a.kind || "other", size: a.size || "", note: a.note || "", thumb: a.thumb || "" }); },
    avatars(a) { return UI.avatarGroup(String(a.names || a.text || "").split("|").filter(Boolean), Number(a.max) || 4); },
    segmented(a, kids) {
      const options = String(a.options || "").split("|").filter(Boolean).map((o) => {
        const c = o.indexOf(":");
        return c > -1 ? { id: o.slice(0, c).trim(), label: o.slice(c + 1).trim() } : { id: o.trim(), label: o.trim() };
      });
      return UI.segmented({ kind: a.kind || "seg", options, value: a.value || (options[0] && options[0].id) });
    },
    empty(a, kids) { return UI.empty({ icon: a.icon || "", title: a.title || "", body: a.text || "", action: kids || "" }); },
    bottombar(a, kids) {
      return UI.bottombar({ name: a.brand || a.text || "", accent: a.accent || "", href: a.href || "", actions: kids || "", label: a.label || "" });
    },
    cta(a, kids) { return `<div class="wrap"><div class="cta" data-lrdl><div class="cta-copy"><b>${rich(a.title || "")}</b>${a.text ? `<p>${rich(a.text)}</p>` : ""}</div><div class="cta-actions">${kids || ""}</div></div></div>`; },
    divider() { return `<hr class="divider">`; },
    modal(a, kids) {
      const id = a.id || uid("m");
      return `<div class="modal-backdrop" id="${esc(id)}" data-modal hidden><div class="modal sheet" role="dialog" aria-modal="true" aria-label="${esc(a.title || "")}">`
        + `<header class="sheet-head"><div class="sheet-titles">${a.kicker ? `<span class="sheet-kicker">${esc(a.kicker)}</span>` : ""}<h2>${esc(a.title || "")}</h2></div>`
        + `<button class="sheet-close" type="button" data-modal-close aria-label="Close">×</button></header>`
        + `<div class="sheet-body">${a.text ? `<p>${rich(a.text)}</p>` : ""}${kids || ""}</div></div></div>`;
    },
    counter(a) { return UI.counter({ value: a.value || a.text || "0", label: a.label || "", note: a.note || "" }); },
    eq(a) { return UI.eq({ bars: Number(a.bars) || 5, label: a.label || "Level", tone: a.tone || "" }); },
    like(a) { return UI.like({ count: Number(a.count) || 0, label: a.label || "Like", id: a.id || "" }); },
    spacer(a) { return `<div style="height:${esc(a.h || "24")}px"></div>`; },
  };

  const ALIAS = { div: "box", p: "text", txt: "text", a: "link", button: "btn", img: "image", pic: "image", hr: "divider" };

  function render(nodes) {
    return nodes.map((n) => {
      const kind = ALIAS[n.kind] || n.kind;
      const kids = n.children.length ? render(n.children) : "";
      const fn = K[kind];
      if (!fn) return `<p class="callout"><b>Unknown component</b> ${esc(n.kind)}</p>`;
      return fn({ ...n.args, ...(n.text != null && n.text !== "" ? { text: n.text } : {}) }, kids, n);
    }).join("");
  }

  function mount(target, src) {
    const el = typeof target === "string" ? document.querySelector(target) : target;
    if (!el) throw new Error("v4: no mount target " + target);
    secNo = 0;
    try {
      el.innerHTML = render(parse(src));
    } catch (err) {
      console.error(err);
      el.innerHTML = `<div class="callout"><b>The page did not compile</b><p>${esc(String(err && err.message || err))}</p></div>`;
      return el;
    }
    // a switch that names a real setting is the setting, not a demo: the bar's
    // own Dodge content / Reduce motion controls had lookalikes on the page
    // that did nothing. Reflect the stored value and write through on change.
    el.querySelectorAll("[data-setting]").forEach((wrap) => {
      const key = wrap.getAttribute("data-setting");
      const input = wrap.querySelector("input");
      if (!input || !window.DS || !DS.prefs) return;
      const prefOn = () => (key === "dodge" ? DS.prefs.get("dodge") !== "0" : DS.prefs.get(key) === "1");
      input.checked = prefOn();
      input.addEventListener("change", () => {
        const on = input.checked;
        if (key === "dodge" && window.__dock && __dock.dodge) window.__dock.dodge(on);
        else DS.prefs.set(key, on ? "1" : "0");
        if (key === "motion" && window.__dock && __dock.refresh) __dock.refresh();
      });
      // the bar's own settings card can change the same pref
      window.addEventListener("lrdl:frame", () => { if (!input.matches(":focus")) input.checked = prefOn(); });
    });

    // a loose part dropped at page level still aligns with the sections
    [...el.children].forEach((child) => {
      if (child.matches(".section, .v4-head, .marquee, .modal-backdrop, .wrap")) return;
      const w = document.createElement("div");
      w.className = "wrap";
      el.insertBefore(w, child);
      w.appendChild(child);
    });
    // the site runtime: reveal the .rise elements and wire carousel/video controls
    if (window.DS && DS.revealRise) requestAnimationFrame(() => DS.revealRise());
    if (window.UI && UI.wireMedia) { try { UI.wireMedia(); } catch (_) {} }
    if (window.UI && UI.wireMarquee) { try { UI.wireMarquee(); } catch (_) {} }
    if (window.UI && UI.wireCounter) { try { UI.wireCounter(); } catch (_) {} }
    if (window.UI && UI.wireLike) { try { UI.wireLike(); } catch (_) {} }
    return el;
  }

  function check(src) {
    try { return { ok: true, nodes: parse(src).length }; }
    catch (err) { return { ok: false, error: String(err && err.message || err) }; }
  }

  /* ── the bits UI does not wire for us ──────────────────────────────── */
  // keep the dodge in step with the page: the bar re-scans shortly after a scroll
  let dodgeT = 0;
  window.addEventListener("scroll", () => {
    clearTimeout(dodgeT);
    dodgeT = setTimeout(() => { if (window.__dock && __dock.refresh) __dock.refresh(); }, 120);
  }, { passive: true });

  document.addEventListener("click", (e) => {
    const open = e.target.closest("[data-open-modal]");
    if (open && window.UI && UI.openModal) UI.openModal(open.getAttribute("data-open-modal"));
    const toast = e.target.closest("[data-toast]");
    if (toast && window.DS && DS.toast) DS.toast({ text: toast.getAttribute("data-toast"), tone: toast.getAttribute("data-tone") || "" });
  });

  /* zero-JS pages: <script type="text/v4" data-target="#app">… */
  function autoboot() {
    document.querySelectorAll('script[type="text/v4"]').forEach((el) => {
      if (el.__mounted) return;
      el.__mounted = true;
      const sel = el.getAttribute("data-target");
      const target = sel ? document.querySelector(sel) : el.previousElementSibling;
      if (target) mount(target, el.textContent || "");
    });
    // a hash link into an SPA page has to wait for the sections to exist
    if (location.hash) {
      setTimeout(() => {
        try { const t = document.querySelector(location.hash); if (t) t.scrollIntoView(); } catch (_) {}
      }, 30);
    }
    const b = document.body;
    if (b && b.hasAttribute("data-dock") && window.UI && UI.dock && !window.__dock) {
      window.__dock = UI.dock({ label: b.getAttribute("data-dock") || document.title, autoNav: true, navSelector: "main .section[id]" });
      setTimeout(() => { try { __dock.refresh(); } catch (_) {} }, 60);
      // the page is on screen now: split it into words and remember where they are
      setTimeout(() => { try { if (window.DS && DS.reflow) { DS.reflow.split(); DS.reflow.capture(); } } catch (_) {} }, 120);
    }
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", autoboot);
  else setTimeout(autoboot, 0);

  window.V4 = { mount, parse, render, check, version: "4.0" };
})();
