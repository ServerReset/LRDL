/* LRDL v9 - PDF & Document Studio Module
   Registers 3 rich one-line document blocks via register() and wires their
   interactive behaviour via DS.addWirer():
     - pdf-viewer (alias: doc-viewer): vendored PDF.js viewer + built-in 3-page PDF generator
     - slide-deck: animated presentation viewer with overview grid
     - markdown-studio: split-pane live Markdown editor & sanitized preview
   Zero CDNs; uses vendored PDF.js only. */

import { register } from "./blocks.js";
import { DS } from "./runtime.js";
import { esc, clsx, num, list, safeHref } from "./helpers.js";

/* ── Lazy vendored PDF.js loader (zero CDNs) ───────────────────────── */
let _pdfjsPromise = null;
function loadPdfJs() {
  if (!_pdfjsPromise) {
    const libUrl = new URL("../vendor/pdfjs/pdf.min.js", import.meta.url).href;
    const workerUrl = new URL("../vendor/pdfjs/pdf.worker.min.js", import.meta.url).href;
    _pdfjsPromise = import(libUrl).then((mod) => {
      const pdfjsLib = mod?.getDocument ? mod : (mod?.default || globalThis.pdfjsLib);
      if (!pdfjsLib || typeof pdfjsLib.getDocument !== "function") {
        throw new Error("Vendored PDF.js module missing getDocument()");
      }
      if (pdfjsLib.GlobalWorkerOptions) {
        pdfjsLib.GlobalWorkerOptions.workerSrc = workerUrl;
      }
      return pdfjsLib;
    }).catch((err) => {
      _pdfjsPromise = null;
      throw err;
    });
  }
  return _pdfjsPromise;
}

/* ── Pure-JS minimal valid 3-page PDF 1.4 generator ────────────────── */
function pdfEsc(str) {
  return String(str ?? "")
    .replace(/[^\x20-\x7e]/g, " ")
    .replace(/\\/g, "\\\\")
    .replace(/\(/g, "\\(")
    .replace(/\)/g, "\\)");
}

function wrapPdfLines(text, maxChars = 76) {
  const words = String(text ?? "").split(/\s+/).filter(Boolean);
  const lines = [];
  let cur = "";
  for (const w of words) {
    if (!cur) cur = w;
    else if (cur.length + 1 + w.length <= maxChars) cur += " " + w;
    else { lines.push(cur); cur = w; }
  }
  if (cur) lines.push(cur);
  return lines;
}

function buildSamplePdf(title = "LRDL v9 Document Specification") {
  const cleanTitle = String(title || "LRDL v9 Document Specification").trim().slice(0, 72);
  const enc = new TextEncoder();

  const pagesSpec = [
    {
      kicker: "PAGE 01 / OVERVIEW",
      heading: cleanTitle,
      lead: "A self-contained, multi-page PDF generated in pure JavaScript and rendered live through vendored PDF.js with zero external CDN dependencies.",
      sections: [
        {
          title: "1. One-Line Document Architecture",
          body: "LRDL v9 turns single-line declarations into complete interactive studio components. The pdf-viewer block lazily imports local PDF.js, initializes its dedicated web worker, and renders crisp HiDPI pages with full text search.",
        },
        {
          title: "2. Built-In Reader Capabilities",
          body: "Navigate pages with the thumbnail sidebar rail, keyboard arrows, or direct page jump. Zoom to fit width, rotate clockwise in 90 degree steps, invert paper for dark reading, or drop any local PDF file directly onto the stage.",
        },
      ],
      code: 'pdf-viewer demo="spec" title="' + cleanTitle + '"',
      footer: "LRDL v9 Document Studio  |  Sample PDF  |  Page 1 of 3",
    },
    {
      kicker: "PAGE 02 / INTERACTION & SEARCH",
      heading: "Full-Text Search & Navigation",
      lead: "Every page exposes its text layer via PDF.js getTextContent(), enabling instant cross-page keyword search and match jumping.",
      sections: [
        {
          title: "3. Keyboard Shortcuts",
          body: "Focus the viewer and press ArrowLeft or ArrowRight to turn pages, Plus or Minus to adjust zoom magnification, R to rotate the canvas 90 degrees clockwise, and Home or End to jump to the first or last page.",
        },
        {
          title: "4. Local File Inspection",
          body: "Click Open PDF or drag and drop any .pdf file from your machine onto the document stage. The file is parsed entirely inside your browser using an ArrayBuffer with no server upload required.",
        },
      ],
      code: 'slide-deck title="Q4 Review" slides="Welcome|Subtitle,Results|Zero deps"',
      footer: "LRDL v9 Document Studio  |  Sample PDF  |  Page 2 of 3",
    },
    {
      kicker: "PAGE 03 / DESIGN TOKENS & ACCESSIBILITY",
      heading: "Token-Driven Surface & Motion",
      lead: "All studio chrome inherits the LRDL v9 three-layer token contract so palettes, dark mode, high contrast, and reduced motion apply automatically.",
      sections: [
        {
          title: "5. Accessible Controls",
          body: "Toolbar buttons expose clear labels, pressed states, and keyboard focus rings. Live regions announce page turns and search hits for assistive technologies without interrupting reading flow.",
        },
        {
          title: "6. Export & Print Ready",
          body: "Use the Download button to save the active PDF bytes locally, or trigger Print to open a clean print preview. Try searching for words like worker, zoom, or token to test cross-page search right now.",
        },
      ],
      code: 'markdown-studio title="Notes" text="# Hello\\n\\nWrite **markdown** here."',
      footer: "LRDL v9 Document Studio  |  Sample PDF  |  Page 3 of 3",
    },
  ];

  const makeStream = (spec, idx) => {
    const ops = [];
    /* Page background & header band */
    ops.push("1 1 1 rg 0 0 612 792 re f");
    ops.push("0.96 0.94 0.90 rg 48 708 516 42 re f");
    ops.push("0.12 0.11 0.10 RG 1.2 w 48 708 m 564 708 l S");
    ops.push("0.78 0.30 0.18 rg 58 720 74 18 re f");
    ops.push(`BT /F2 9 Tf 1 1 1 rg 69 726 Td (${pdfEsc("LRDL v9")}) Tj ET`);
    ops.push(`BT /F2 9.5 Tf 0.25 0.23 0.21 rg 144 726 Td (${pdfEsc(spec.kicker)}) Tj ET`);
    ops.push(`BT /F1 9.5 Tf 0.42 0.40 0.38 rg 496 726 Td (${pdfEsc(`Page ${idx + 1} / 3`)}) Tj ET`);

    /* Main heading */
    ops.push(`BT /F2 22 Tf 0.10 0.09 0.08 rg 48 662 Td (${pdfEsc(spec.heading)}) Tj ET`);

    /* Lead paragraph */
    let y = 634;
    const leadLines = wrapPdfLines(spec.lead, 74);
    ops.push("BT /F1 12 Tf 0.28 0.26 0.24 rg 17 TL");
    ops.push(`48 ${y} Td (${pdfEsc(leadLines[0] || "")}) Tj`);
    for (let i = 1; i < leadLines.length; i++) {
      ops.push(`T* (${pdfEsc(leadLines[i])}) Tj`);
      y -= 17;
    }
    ops.push("ET");
    y -= 28;

    /* Divider rule */
    ops.push(`0.84 0.81 0.76 RG 0.8 w 48 ${y} m 564 ${y} l S`);
    y -= 28;

    /* Sections */
    for (const sec of spec.sections) {
      ops.push(`BT /F2 13.5 Tf 0.10 0.09 0.08 rg 48 ${y} Td (${pdfEsc(sec.title)}) Tj ET`);
      y -= 20;
      const bodyLines = wrapPdfLines(sec.body, 80);
      ops.push("BT /F1 11 Tf 0.22 0.20 0.18 rg 16 TL");
      ops.push(`48 ${y} Td (${pdfEsc(bodyLines[0] || "")}) Tj`);
      for (let i = 1; i < bodyLines.length; i++) {
        ops.push(`T* (${pdfEsc(bodyLines[i])}) Tj`);
        y -= 16;
      }
      ops.push("ET");
      y -= 30;
    }

    /* Code callout box */
    const boxY = Math.max(120, y - 48);
    ops.push(`0.14 0.13 0.12 rg 48 ${boxY} 516 44 re f`);
    ops.push(`0.78 0.30 0.18 rg 48 ${boxY} 5 44 re f`);
    ops.push(`BT /F3 10 Tf 0.96 0.94 0.90 rg 64 ${boxY + 18} Td (${pdfEsc(spec.code)}) Tj ET`);

    /* Footer */
    ops.push("0.84 0.81 0.76 RG 0.8 w 48 72 m 564 72 l S");
    ops.push(`BT /F1 9 Tf 0.45 0.43 0.40 rg 48 54 Td (${pdfEsc(spec.footer)}) Tj ET`);

    return ops.join("\n") + "\n";
  };

  const streams = pagesSpec.map((s, i) => makeStream(s, i));
  const objects = [
    null, /* 1-indexed */
    "<< /Type /Catalog /Pages 2 0 R >>",
    "<< /Type /Pages /Kids [3 0 R 4 0 R 5 0 R] /Count 3 >>",
    "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 6 0 R /F2 7 0 R /F3 8 0 R >> >> /Contents 9 0 R >>",
    "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 6 0 R /F2 7 0 R /F3 8 0 R >> >> /Contents 10 0 R >>",
    "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 6 0 R /F2 7 0 R /F3 8 0 R >> >> /Contents 11 0 R >>",
    "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>",
    "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold >>",
    "<< /Type /Font /Subtype /Type1 /BaseFont /Courier >>",
    ...streams.map((st) => `<< /Length ${enc.encode(st).length} >>\nstream\n${st}endstream`),
  ];

  const chunks = [];
  const offsets = [0];
  let bytePos = 0;
  const pushStr = (s) => {
    const b = enc.encode(s);
    chunks.push(b);
    bytePos += b.length;
  };

  pushStr("%PDF-1.4\n");
  for (let i = 1; i < objects.length; i++) {
    offsets[i] = bytePos;
    pushStr(`${i} 0 obj\n${objects[i]}\nendobj\n`);
  }

  const xrefOffset = bytePos;
  pushStr(`xref\n0 ${objects.length}\n`);
  pushStr("0000000000 65535 f \n");
  for (let i = 1; i < objects.length; i++) {
    pushStr(`${String(offsets[i]).padStart(10, "0")} 00000 n \n`);
  }
  pushStr(`trailer\n<< /Size ${objects.length} /Root 1 0 R >>\nstartxref\n${xrefOffset}\n%%EOF\n`);

  const out = new Uint8Array(bytePos);
  let cursor = 0;
  for (const c of chunks) {
    out.set(c, cursor);
    cursor += c.length;
  }
  return out;
}

/* ── Safe Markdown renderer (pure JS, escapes HTML first) ──────────── */
function renderInlineMd(raw) {
  const codeSpans = [];
  let s = String(raw ?? "").replace(/`([^`\n]+)`/g, (_, code) => {
    const idx = codeSpans.push(`<code>${esc(code)}</code>`) - 1;
    return `\u0000C${idx}\u0000`;
  });

  s = esc(s);

  /* Links: [label](url) sanitized via safeHref */
  s = s.replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, (_, label, url) => {
    const href = safeHref(url, "#");
    const ext = /^https?:\/\//i.test(href) ? ' target="_blank" rel="noopener noreferrer"' : "";
    return `<a href="${esc(href)}"${ext}>${label}</a>`;
  });

  /* Bold + Italic, Bold, Italic, Strikethrough */
  s = s.replace(/\*\*\*([^*]+)\*\*\*/g, "<strong><em>$1</em></strong>");
  s = s.replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>");
  s = s.replace(/__([^_]+)__/g, "<strong>$1</strong>");
  s = s.replace(/(^|[\s(])\*([^*\n]+)\*(?=[\s).,!?:;]|$)/g, "$1<em>$2</em>");
  s = s.replace(/(^|[\s(])_([^_\n]+)_(?=[\s).,!?:;]|$)/g, "$1<em>$2</em>");
  s = s.replace(/~~([^~]+)~~/g, "<del>$1</del>");

  /* Restore inline code spans */
  s = s.replace(/\u0000C(\d+)\u0000/g, (_, i) => codeSpans[Number(i)] || "");
  return s;
}

function renderMarkdown(src) {
  const lines = String(src ?? "").replace(/\r\n?/g, "\n").split("\n");
  const out = [];
  let i = 0;

  while (i < lines.length) {
    const line = lines[i];

    /* Blank line */
    if (!line.trim()) { i++; continue; }

    /* Fenced code block */
    const fence = line.match(/^```([a-zA-Z0-9_-]*)\s*$/);
    if (fence) {
      const lang = fence[1] ? ` data-lang="${esc(fence[1])}"` : "";
      const codeLines = [];
      i++;
      while (i < lines.length && !/^```\s*$/.test(lines[i])) {
        codeLines.push(lines[i]);
        i++;
      }
      if (i < lines.length) i++;
      out.push(`<pre class="mds-pre"${lang}><code>${esc(codeLines.join("\n"))}</code></pre>`);
      continue;
    }

    /* Horizontal rule */
    if (/^\s*(?:[-*_]\s*){3,}$/.test(line)) {
      out.push("<hr>");
      i++;
      continue;
    }

    /* Heading */
    const h = line.match(/^(#{1,6})\s+(.+?)\s*#*$/);
    if (h) {
      const lvl = h[1].length;
      out.push(`<h${lvl}>${renderInlineMd(h[2])}</h${lvl}>`);
      i++;
      continue;
    }

    /* Blockquote */
    if (/^\s*>\s?/.test(line)) {
      const qLines = [];
      while (i < lines.length && /^\s*>\s?/.test(lines[i])) {
        qLines.push(lines[i].replace(/^\s*>\s?/, ""));
        i++;
      }
      out.push(`<blockquote>${qLines.map((l) => `<p>${renderInlineMd(l)}</p>`).join("")}</blockquote>`);
      continue;
    }

    /* Unordered list */
    if (/^\s*[-*+]\s+/.test(line)) {
      const items = [];
      while (i < lines.length && /^\s*[-*+]\s+/.test(lines[i])) {
        items.push(`<li>${renderInlineMd(lines[i].replace(/^\s*[-*+]\s+/, ""))}</li>`);
        i++;
      }
      out.push(`<ul>${items.join("")}</ul>`);
      continue;
    }

    /* Ordered list */
    if (/^\s*\d+\.\s+/.test(line)) {
      const items = [];
      while (i < lines.length && /^\s*\d+\.\s+/.test(lines[i])) {
        items.push(`<li>${renderInlineMd(lines[i].replace(/^\s*\d+\.\s+/, ""))}</li>`);
        i++;
      }
      out.push(`<ol>${items.join("")}</ol>`);
      continue;
    }

    /* Paragraph */
    const pLines = [];
    while (
      i < lines.length
      && lines[i].trim()
      && !/^```/.test(lines[i])
      && !/^#{1,6}\s+/.test(lines[i])
      && !/^\s*>\s?/.test(lines[i])
      && !/^\s*[-*+]\s+/.test(lines[i])
      && !/^\s*\d+\.\s+/.test(lines[i])
      && !/^\s*(?:[-*_]\s*){3,}$/.test(lines[i])
    ) {
      pLines.push(lines[i]);
      i++;
    }
    out.push(`<p>${pLines.map(renderInlineMd).join("<br>")}</p>`);
  }

  return out.join("\n") || '<p class="mds-empty">Start typing Markdown to see a live preview.</p>';
}

/* ── Slide parser helper ───────────────────────────────────────────── */
function parseSlidesAttr(raw) {
  const str = String(raw ?? "").trim();
  if (!str) {
    return [
      { title: "Welcome", body: "One-line presentation decks powered by LRDL v9.", tag: "01" },
      { title: "Architecture", body: "Modular, token-styled blocks with zero external dependencies.", tag: "02" },
      { title: "Ready to Present", body: "Use arrow keys, overview grid, or fullscreen mode.", tag: "03" },
    ];
  }
  const chunks = str.includes(";") ? str.split(";") : str.split(",");
  const slides = chunks.map((chunk) => chunk.trim()).filter(Boolean).map((chunk, i) => {
    const parts = chunk.split("|").map((p) => p.trim());
    return {
      title: parts[0] || `Slide ${i + 1}`,
      body: parts[1] || "",
      tag: parts[2] || String(i + 1).padStart(2, "0"),
    };
  });
  return slides.length ? slides : [{ title: "Slide 1", body: "", tag: "01" }];
}

/* ── Block definitions ─────────────────────────────────────────────── */
function renderPdfViewer(o) {
  const title = o.title || (o.demo ? "LRDL v9 Specification" : "Document Viewer");
  const src = o.src ? safeHref(o.src, "") : "";
  const demo = o.demo || (!src ? "spec" : "");
  const startPage = Math.max(1, Math.round(num(o.page, 1, 1, 9999)));
  const sidebarClosed = String(o.sidebar || "").toLowerCase() === "closed";

  return `<section class="${clsx(o, "pdf-studio")}${sidebarClosed ? " is-rail-closed" : ""}" data-pdf-viewer tabindex="0"`
    + ` data-src="${esc(src)}" data-demo="${esc(demo)}" data-title="${esc(title)}" data-page="${startPage}"`
    + ` aria-label="${esc(title)}">`
    + `<header class="pdf-bar" role="toolbar" aria-label="Document controls">`
    + `<div class="pdf-group pdf-brand">`
    + `<button type="button" class="pdf-btn" data-pdf-rail aria-pressed="${sidebarClosed ? "false" : "true"}" title="Toggle thumbnails">Rail</button>`
    + `<span class="pdf-title" data-pdf-title>${esc(title)}</span>`
    + `</div>`
    + `<div class="pdf-group pdf-nav">`
    + `<button type="button" class="pdf-btn" data-pdf-prev aria-label="Previous page" title="Previous page (Left)">&lsaquo;</button>`
    + `<label class="pdf-page-box" aria-label="Page number">`
    + `<input type="number" class="pdf-page-in" data-pdf-page min="1" value="${startPage}" inputmode="numeric">`
    + `<span class="pdf-page-sep">/</span><span class="pdf-page-total" data-pdf-total>&ndash;</span>`
    + `</label>`
    + `<button type="button" class="pdf-btn" data-pdf-next aria-label="Next page" title="Next page (Right)">&rsaquo;</button>`
    + `</div>`
    + `<div class="pdf-group pdf-zoom">`
    + `<button type="button" class="pdf-btn" data-pdf-zout aria-label="Zoom out" title="Zoom out (-)">&minus;</button>`
    + `<span class="pdf-zoom-val" data-pdf-zval>Fit</span>`
    + `<button type="button" class="pdf-btn" data-pdf-zin aria-label="Zoom in" title="Zoom in (+)">+</button>`
    + `<button type="button" class="pdf-btn pdf-btn-sm" data-pdf-preset="fit" title="Fit width">Fit</button>`
    + `<button type="button" class="pdf-btn pdf-btn-sm" data-pdf-preset="1" title="100% zoom">100%</button>`
    + `<button type="button" class="pdf-btn pdf-btn-sm" data-pdf-preset="1.5" title="150% zoom">150%</button>`
    + `</div>`
    + `<div class="pdf-group pdf-tools">`
    + `<button type="button" class="pdf-btn" data-pdf-rot title="Rotate 90° CW (R)" aria-label="Rotate clockwise">&#x21bb;</button>`
    + `<button type="button" class="pdf-btn" data-pdf-invert aria-pressed="false" title="Invert paper colors">Invert</button>`
    + `<label class="pdf-btn pdf-file-lbl" title="Open local PDF file">Open<input type="file" accept="application/pdf,.pdf" data-pdf-file hidden></label>`
    + `<button type="button" class="pdf-btn" data-pdf-dl title="Download PDF">Download</button>`
    + `<button type="button" class="pdf-btn" data-pdf-print title="Print PDF">Print</button>`
    + `<button type="button" class="pdf-btn" data-pdf-fs aria-pressed="false" title="Fullscreen">Full</button>`
    + `</div>`
    + `</header>`
    + `<div class="pdf-search-bar">`
    + `<input type="search" class="pdf-search-in" data-pdf-q placeholder="Search text across pages..." aria-label="Search document text">`
    + `<span class="pdf-search-count" data-pdf-qcount aria-live="polite"></span>`
    + `<button type="button" class="pdf-btn pdf-btn-sm" data-pdf-qprev aria-label="Previous match" disabled>&uarr;</button>`
    + `<button type="button" class="pdf-btn pdf-btn-sm" data-pdf-qnext aria-label="Next match" disabled>&darr;</button>`
    + `<span class="pdf-status" data-pdf-status aria-live="polite">Loading PDF engine...</span>`
    + `</div>`
    + `<div class="pdf-workspace">`
    + `<aside class="pdf-rail" data-pdf-rail-list aria-label="Page thumbnails"></aside>`
    + `<div class="pdf-stage" data-pdf-stage>`
    + `<div class="pdf-drop-hint" aria-hidden="true">Drop a .pdf file to open</div>`
    + `<div class="pdf-canvas-frame" data-pdf-frame>`
    + `<canvas class="pdf-canvas" data-pdf-canvas></canvas>`
    + `</div>`
    + `</div>`
    + `</div>`
    + `</section>`;
}

const pack = {
  "pdf-viewer": renderPdfViewer,
  "doc-viewer": renderPdfViewer,

  "slide-deck": (o) => {
    const title = o.title || "Presentation";
    const slides = parseSlidesAttr(o.slides);
    const total = slides.length;
    const slidesHtml = slides.map((s, i) => (
      `<article class="sld-slide${i === 0 ? " is-active" : ""}" data-sld-idx="${i}" aria-hidden="${i === 0 ? "false" : "true"}">`
      + `<span class="sld-kicker">${esc(s.tag)}</span>`
      + `<h3 class="sld-heading">${esc(s.title)}</h3>`
      + (s.body ? `<p class="sld-body">${esc(s.body)}</p>` : "")
      + `</article>`
    )).join("");

    const gridHtml = slides.map((s, i) => (
      `<button type="button" class="sld-thumb${i === 0 ? " is-active" : ""}" data-sld-jump="${i}">`
      + `<span class="sld-thumb-num">${i + 1}</span>`
      + `<b>${esc(s.title)}</b>`
      + (s.body ? `<small>${esc(s.body)}</small>` : "")
      + `</button>`
    )).join("");

    return `<section class="${clsx(o, "sld-deck")}" data-slide-deck data-total="${total}" tabindex="0" aria-label="${esc(title)}">`
      + `<header class="sld-head">`
      + `<div class="sld-title-wrap"><span class="sld-badge">DECK</span><b class="sld-title">${esc(title)}</b></div>`
      + `<div class="sld-actions">`
      + `<span class="sld-counter" data-sld-counter aria-live="polite">1 / ${total}</span>`
      + `<button type="button" class="pdf-btn pdf-btn-sm" data-sld-grid aria-pressed="false" title="Overview grid (G)">Grid</button>`
      + `<button type="button" class="pdf-btn pdf-btn-sm" data-sld-fs aria-pressed="false" title="Fullscreen (F)">Full</button>`
      + `</div>`
      + `</header>`
      + `<div class="sld-progress" role="progressbar" aria-valuemin="1" aria-valuemax="${total}" aria-valuenow="1" data-sld-prog>`
      + `<span class="sld-progress-fill" data-sld-fill style="width:${(100 / total).toFixed(2)}%"></span>`
      + `</div>`
      + `<div class="sld-stage" data-sld-stage>${slidesHtml}</div>`
      + `<div class="sld-overview" data-sld-overview hidden>${gridHtml}</div>`
      + `<footer class="sld-foot">`
      + `<button type="button" class="pdf-btn" data-sld-prev aria-label="Previous slide" disabled>&larr; Prev</button>`
      + `<div class="sld-dots" data-sld-dots>`
      + slides.map((_, i) => `<button type="button" class="sld-dot${i === 0 ? " is-active" : ""}" data-sld-jump="${i}" aria-label="Go to slide ${i + 1}"></button>`).join("")
      + `</div>`
      + `<button type="button" class="pdf-btn" data-sld-next aria-label="Next slide"${total <= 1 ? " disabled" : ""}>Next &rarr;</button>`
      + `</footer>`
      + `</section>`;
  },

  "markdown-studio": (o) => {
    const title = o.title || "Markdown Studio";
    const initialText = String(o.text ?? "# Hello\n\nWrite **markdown** here.\n\n- Live split preview\n- Safe link sanitization\n- Copy HTML or download `.md`")
      .replace(/\\n/g, "\n")
      .replace(/\\t/g, "\t");
    const mode = ["split", "edit", "preview"].includes(String(o.mode || "").toLowerCase())
      ? String(o.mode).toLowerCase()
      : "split";

    return `<section class="${clsx(o, "mds-studio")}" data-md-studio data-mode="${mode}" data-title="${esc(title)}" aria-label="${esc(title)}">`
      + `<header class="mds-bar">`
      + `<div class="mds-brand"><span class="mds-badge">MD</span><b class="mds-title">${esc(title)}</b></div>`
      + `<div class="mds-modes" role="group" aria-label="View mode">`
      + `<button type="button" class="pdf-btn pdf-btn-sm" data-mds-mode="split" aria-pressed="${mode === "split"}">Split</button>`
      + `<button type="button" class="pdf-btn pdf-btn-sm" data-mds-mode="edit" aria-pressed="${mode === "edit"}">Edit</button>`
      + `<button type="button" class="pdf-btn pdf-btn-sm" data-mds-mode="preview" aria-pressed="${mode === "preview"}">Preview</button>`
      + `</div>`
      + `<div class="mds-acts">`
      + `<button type="button" class="pdf-btn pdf-btn-sm" data-mds-copy>Copy HTML</button>`
      + `<button type="button" class="pdf-btn pdf-btn-sm" data-mds-dl>Download .md</button>`
      + `</div>`
      + `</header>`
      + `<div class="mds-panes">`
      + `<div class="mds-editor-pane">`
      + `<textarea class="mds-textarea" data-mds-input spellcheck="true" aria-label="Markdown source">${esc(initialText)}</textarea>`
      + `</div>`
      + `<div class="mds-preview-pane">`
      + `<div class="mds-preview" data-mds-preview>${renderMarkdown(initialText)}</div>`
      + `</div>`
      + `</div>`
      + `<footer class="mds-foot">`
      + `<span class="mds-stats" data-mds-stats aria-live="polite"></span>`
      + `<span class="mds-hint">Supports headings, bold, italic, code, lists, quotes &amp; links</span>`
      + `</footer>`
      + `</section>`;
  },
};

register(pack);

/* ── Shared download & fullscreen helpers ──────────────────────────── */
function triggerDownload(blob, filename) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
}

function toggleFullscreen(el, btn) {
  const active = document.fullscreenElement === el;
  const finish = () => {
    if (btn) btn.setAttribute("aria-pressed", String(document.fullscreenElement === el));
  };
  if (active) {
    document.exitFullscreen?.().then(finish).catch(finish);
  } else {
    el.requestFullscreen?.().then(finish).catch(() => {
      DS.toast?.({ text: "Fullscreen unavailable in this context", ms: 2000 });
    });
  }
}

/* ── Interactive wiring via DS.addWirer ────────────────────────────── */
function wirePdfViewer(el) {
  if (el.__pdfWired) return;
  el.__pdfWired = true;

  const titleEl = el.querySelector("[data-pdf-title]");
  const railBtn = el.querySelector("[data-pdf-rail]");
  const railList = el.querySelector("[data-pdf-rail-list]");
  const prevBtn = el.querySelector("[data-pdf-prev]");
  const nextBtn = el.querySelector("[data-pdf-next]");
  const pageInput = el.querySelector("[data-pdf-page]");
  const totalEl = el.querySelector("[data-pdf-total]");
  const zOutBtn = el.querySelector("[data-pdf-zout]");
  const zInBtn = el.querySelector("[data-pdf-zin]");
  const zValEl = el.querySelector("[data-pdf-zval]");
  const rotBtn = el.querySelector("[data-pdf-rot]");
  const invertBtn = el.querySelector("[data-pdf-invert]");
  const fileInput = el.querySelector("[data-pdf-file]");
  const dlBtn = el.querySelector("[data-pdf-dl]");
  const printBtn = el.querySelector("[data-pdf-print]");
  const fsBtn = el.querySelector("[data-pdf-fs]");
  const qInput = el.querySelector("[data-pdf-q]");
  const qCountEl = el.querySelector("[data-pdf-qcount]");
  const qPrevBtn = el.querySelector("[data-pdf-qprev]");
  const qNextBtn = el.querySelector("[data-pdf-qnext]");
  const statusEl = el.querySelector("[data-pdf-status]");
  const stageEl = el.querySelector("[data-pdf-stage]");
  const canvas = el.querySelector("[data-pdf-canvas]");
  const ctx = canvas.getContext("2d");

  const state = {
    pdfDoc: null,
    pdfBytes: null,
    srcUrl: el.dataset.src || "",
    title: el.dataset.title || "Document",
    page: Math.max(1, Number(el.dataset.page) || 1),
    total: 0,
    zoomMode: "fit", /* "fit" or "custom" */
    scale: 1,
    rotation: 0,
    renderTask: null,
    pageTexts: [],
    matches: [],
    matchIdx: -1,
    thumbToken: 0,
  };

  const setStatus = (msg) => { if (statusEl) statusEl.textContent = msg; };

  const syncNav = () => {
    if (pageInput) {
      pageInput.value = String(state.page);
      pageInput.max = String(Math.max(1, state.total));
    }
    if (totalEl) totalEl.textContent = state.total ? String(state.total) : "–";
    if (prevBtn) prevBtn.disabled = state.page <= 1;
    if (nextBtn) nextBtn.disabled = state.total === 0 || state.page >= state.total;
    if (zValEl) {
      zValEl.textContent = state.zoomMode === "fit"
        ? `Fit (${Math.round(state.scale * 100)}%)`
        : `${Math.round(state.scale * 100)}%`;
    }
    railList?.querySelectorAll(".pdf-thumb").forEach((b) => {
      const active = Number(b.dataset.page) === state.page;
      b.classList.toggle("is-active", active);
      b.setAttribute("aria-current", active ? "page" : "false");
    });
  };

  const renderPage = async () => {
    if (!state.pdfDoc) return;
    if (state.renderTask) {
      try { state.renderTask.cancel(); } catch { /* ignore */ }
      state.renderTask = null;
    }

    const pageNum = Math.max(1, Math.min(state.total, state.page));
    state.page = pageNum;
    setStatus(`Rendering page ${pageNum} of ${state.total}...`);

    try {
      const page = await state.pdfDoc.getPage(pageNum);
      const baseVp = page.getViewport({ scale: 1, rotation: state.rotation });
      if (state.zoomMode === "fit" && stageEl) {
        const availW = Math.max(260, stageEl.clientWidth - 48);
        state.scale = Math.max(0.4, Math.min(2.5, availW / baseVp.width));
      }
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const vp = page.getViewport({ scale: state.scale, rotation: state.rotation });
      canvas.width = Math.floor(vp.width * dpr);
      canvas.height = Math.floor(vp.height * dpr);
      canvas.style.width = `${Math.floor(vp.width)}px`;
      canvas.style.height = `${Math.floor(vp.height)}px`;

      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      const task = page.render({ canvasContext: ctx, viewport: vp });
      state.renderTask = task;
      await task.promise;
      if (state.renderTask === task) state.renderTask = null;
      syncNav();
      setStatus(`Page ${pageNum} of ${state.total}`);
      DS.announce?.(`Showing page ${pageNum} of ${state.total}`);
    } catch (err) {
      if (err?.name === "RenderingCancelledException") return;
      setStatus("Could not render page.");
    }
  };

  const buildThumbnails = async (doc, token) => {
    if (!railList) return;
    railList.innerHTML = "";
    for (let p = 1; p <= doc.numPages; p++) {
      if (token !== state.thumbToken) return;
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = `pdf-thumb${p === state.page ? " is-active" : ""}`;
      btn.dataset.page = String(p);
      btn.setAttribute("aria-label", `Go to page ${p}`);
      const tc = document.createElement("canvas");
      tc.className = "pdf-thumb-canvas";
      const lbl = document.createElement("span");
      lbl.className = "pdf-thumb-num";
      lbl.textContent = String(p);
      btn.append(tc, lbl);
      btn.addEventListener("click", () => {
        state.page = p;
        renderPage();
      });
      railList.appendChild(btn);

      try {
        const page = await doc.getPage(p);
        if (token !== state.thumbToken) return;
        const base = page.getViewport({ scale: 1 });
        const thumbScale = 112 / base.width;
        const vp = page.getViewport({ scale: thumbScale });
        tc.width = Math.max(1, Math.floor(vp.width));
        tc.height = Math.max(1, Math.floor(vp.height));
        const tctx = tc.getContext("2d");
        await page.render({ canvasContext: tctx, viewport: vp }).promise;
      } catch { /* ignore individual thumbnail failures */ }
    }
    syncNav();
  };

  const indexSearchText = async (doc, token) => {
    state.pageTexts = [];
    for (let p = 1; p <= doc.numPages; p++) {
      if (token !== state.thumbToken) return;
      try {
        const page = await doc.getPage(p);
        const content = await page.getTextContent();
        const text = (content.items || []).map((it) => it.str || "").join(" ");
        state.pageTexts[p - 1] = text;
      } catch {
        state.pageTexts[p - 1] = "";
      }
    }
    if (qInput?.value.trim()) runSearch(qInput.value);
  };

  const syncSearchUi = () => {
    const n = state.matches.length;
    if (qCountEl) {
      if (!qInput?.value.trim()) qCountEl.textContent = "";
      else if (n === 0) qCountEl.textContent = "0 matches";
      else qCountEl.textContent = `${state.matchIdx + 1} / ${n} (p.${state.matches[state.matchIdx].page})`;
    }
    if (qPrevBtn) qPrevBtn.disabled = n === 0;
    if (qNextBtn) qNextBtn.disabled = n === 0;
  };

  const jumpToMatch = (idx) => {
    if (!state.matches.length) return;
    state.matchIdx = (idx + state.matches.length) % state.matches.length;
    const hit = state.matches[state.matchIdx];
    syncSearchUi();
    if (hit.page !== state.page) {
      state.page = hit.page;
      renderPage();
    }
    setStatus(`Match ${state.matchIdx + 1} of ${state.matches.length} on page ${hit.page}`);
  };

  const runSearch = (rawQuery) => {
    const q = String(rawQuery || "").trim().toLowerCase();
    state.matches = [];
    state.matchIdx = -1;
    if (!q) {
      syncSearchUi();
      return;
    }
    for (let i = 0; i < state.pageTexts.length; i++) {
      const hay = (state.pageTexts[i] || "").toLowerCase();
      let pos = 0;
      while ((pos = hay.indexOf(q, pos)) !== -1) {
        state.matches.push({ page: i + 1, index: pos });
        pos += q.length;
      }
    }
    if (state.matches.length > 0) jumpToMatch(0);
    else {
      syncSearchUi();
      setStatus(`No matches for "${rawQuery.trim()}"`);
    }
  };

  const loadDocument = async ({ bytes = null, url = "", title = state.title } = {}) => {
    setStatus("Loading PDF...");
    state.thumbToken += 1;
    const token = state.thumbToken;
    state.title = title || "Document";
    if (titleEl) titleEl.textContent = state.title;

    if (state.pdfDoc) {
      try { await state.pdfDoc.destroy(); } catch { /* ignore */ }
      state.pdfDoc = null;
    }

    try {
      const pdfjsLib = await loadPdfJs();
      let docParam;
      if (bytes) {
        /* Copy bytes because PDF.js transfers the buffer to its worker */
        state.pdfBytes = new Uint8Array(bytes);
        state.srcUrl = "";
        docParam = { data: new Uint8Array(bytes), useSystemFonts: true };
      } else if (url) {
        state.pdfBytes = null;
        state.srcUrl = url;
        docParam = { url, useSystemFonts: true };
      } else {
        const sample = buildSamplePdf(state.title);
        state.pdfBytes = new Uint8Array(sample);
        state.srcUrl = "";
        docParam = { data: new Uint8Array(sample), useSystemFonts: true };
      }

      const loadingTask = pdfjsLib.getDocument(docParam);
      const doc = await loadingTask.promise;
      if (token !== state.thumbToken) {
        doc.destroy?.();
        return;
      }
      state.pdfDoc = doc;
      state.total = doc.numPages;
      state.page = Math.max(1, Math.min(state.total, state.page));
      state.matches = [];
      state.matchIdx = -1;
      syncSearchUi();
      syncNav();
      await renderPage();
      buildThumbnails(doc, token);
      indexSearchText(doc, token);
    } catch (err) {
      setStatus(`Unable to load PDF (${err?.message || "check file"})`);
    }
  };

  const openLocalFile = async (file) => {
    if (!file) return;
    if (!/\.pdf$/i.test(file.name) && file.type !== "application/pdf") {
      DS.toast?.({ text: "Please choose a .pdf file", ms: 2200 });
      return;
    }
    const buf = await file.arrayBuffer();
    state.page = 1;
    state.rotation = 0;
    await loadDocument({ bytes: new Uint8Array(buf), title: file.name });
    DS.toast?.({ text: `Opened ${file.name}`, tone: "ok", ms: 2000 });
  };

  /* Wire toolbar events */
  railBtn?.addEventListener("click", () => {
    const closed = el.classList.toggle("is-rail-closed");
    railBtn.setAttribute("aria-pressed", String(!closed));
    if (state.zoomMode === "fit") setTimeout(() => renderPage(), 180);
  });

  prevBtn?.addEventListener("click", () => {
    if (state.page > 1) { state.page -= 1; renderPage(); }
  });
  nextBtn?.addEventListener("click", () => {
    if (state.page < state.total) { state.page += 1; renderPage(); }
  });
  pageInput?.addEventListener("change", () => {
    const target = Math.max(1, Math.min(state.total || 1, Math.round(Number(pageInput.value) || 1)));
    state.page = target;
    renderPage();
  });

  zOutBtn?.addEventListener("click", () => {
    state.zoomMode = "custom";
    state.scale = Math.max(0.4, Number((state.scale - 0.15).toFixed(2)));
    renderPage();
  });
  zInBtn?.addEventListener("click", () => {
    state.zoomMode = "custom";
    state.scale = Math.min(3, Number((state.scale + 0.15).toFixed(2)));
    renderPage();
  });
  el.querySelectorAll("[data-pdf-preset]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const p = btn.dataset.pdfPreset;
      if (p === "fit") state.zoomMode = "fit";
      else {
        state.zoomMode = "custom";
        state.scale = num(p, 1, 0.4, 3);
      }
      renderPage();
    });
  });

  rotBtn?.addEventListener("click", () => {
    state.rotation = (state.rotation + 90) % 360;
    renderPage();
  });

  invertBtn?.addEventListener("click", () => {
    const on = el.classList.toggle("is-inverted");
    invertBtn.setAttribute("aria-pressed", String(on));
  });

  fileInput?.addEventListener("change", () => {
    if (fileInput.files?.[0]) openLocalFile(fileInput.files[0]);
    fileInput.value = "";
  });

  dlBtn?.addEventListener("click", async () => {
    const safeName = `${state.title.replace(/[^a-z0-9._-]+/gi, "_").replace(/^_+|_+$/g, "") || "document"}.pdf`;
    if (state.pdfBytes) {
      triggerDownload(new Blob([state.pdfBytes], { type: "application/pdf" }), safeName);
    } else if (state.pdfDoc?.getData) {
      try {
        const data = await state.pdfDoc.getData();
        triggerDownload(new Blob([data], { type: "application/pdf" }), safeName);
      } catch {
        if (state.srcUrl) window.open(state.srcUrl, "_blank", "noopener");
      }
    } else if (state.srcUrl) {
      const a = document.createElement("a");
      a.href = state.srcUrl;
      a.download = safeName;
      a.click();
    }
  });

  printBtn?.addEventListener("click", async () => {
    try {
      let bytes = state.pdfBytes;
      if (!bytes && state.pdfDoc?.getData) bytes = await state.pdfDoc.getData();
      if (bytes) {
        const url = URL.createObjectURL(new Blob([bytes], { type: "application/pdf" }));
        const frame = document.createElement("iframe");
        frame.style.cssText = "position:fixed;width:0;height:0;border:0;opacity:0;pointer-events:none";
        frame.src = url;
        document.body.appendChild(frame);
        frame.onload = () => {
          try { frame.contentWindow?.focus(); frame.contentWindow?.print(); } catch { window.print(); }
          setTimeout(() => { frame.remove(); URL.revokeObjectURL(url); }, 60000);
        };
        return;
      }
    } catch { /* fallback below */ }
    window.print();
  });

  fsBtn?.addEventListener("click", () => toggleFullscreen(el, fsBtn));
  document.addEventListener("fullscreenchange", () => {
    if (fsBtn) fsBtn.setAttribute("aria-pressed", String(document.fullscreenElement === el));
    if (state.zoomMode === "fit" && state.pdfDoc) setTimeout(() => renderPage(), 120);
  });

  /* Search wiring */
  let searchTimer = null;
  qInput?.addEventListener("input", () => {
    clearTimeout(searchTimer);
    searchTimer = setTimeout(() => runSearch(qInput.value), 160);
  });
  qInput?.addEventListener("keydown", (e) => {
    if (e.key === "Enter") {
      e.preventDefault();
      if (state.matches.length) jumpToMatch(state.matchIdx + (e.shiftKey ? -1 : 1));
      else runSearch(qInput.value);
    }
  });
  qPrevBtn?.addEventListener("click", () => jumpToMatch(state.matchIdx - 1));
  qNextBtn?.addEventListener("click", () => jumpToMatch(state.matchIdx + 1));

  /* Drag and drop local .pdf files */
  if (stageEl) {
    let dragDepth = 0;
    stageEl.addEventListener("dragenter", (e) => {
      e.preventDefault();
      dragDepth += 1;
      stageEl.classList.add("is-dragover");
    });
    stageEl.addEventListener("dragover", (e) => { e.preventDefault(); });
    stageEl.addEventListener("dragleave", () => {
      dragDepth = Math.max(0, dragDepth - 1);
      if (dragDepth === 0) stageEl.classList.remove("is-dragover");
    });
    stageEl.addEventListener("drop", (e) => {
      e.preventDefault();
      dragDepth = 0;
      stageEl.classList.remove("is-dragover");
      const file = e.dataTransfer?.files?.[0];
      if (file) openLocalFile(file);
    });
  }

  /* Keyboard navigation */
  el.addEventListener("keydown", (e) => {
    const tag = (e.target?.tagName || "").toUpperCase();
    if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return;
    if (e.key === "ArrowLeft" || e.key === "PageUp") {
      e.preventDefault();
      if (state.page > 1) { state.page -= 1; renderPage(); }
    } else if (e.key === "ArrowRight" || e.key === "PageDown") {
      e.preventDefault();
      if (state.page < state.total) { state.page += 1; renderPage(); }
    } else if (e.key === "+" || e.key === "=") {
      e.preventDefault();
      state.zoomMode = "custom";
      state.scale = Math.min(3, Number((state.scale + 0.15).toFixed(2)));
      renderPage();
    } else if (e.key === "-" || e.key === "_") {
      e.preventDefault();
      state.zoomMode = "custom";
      state.scale = Math.max(0.4, Number((state.scale - 0.15).toFixed(2)));
      renderPage();
    } else if (e.key === "r" || e.key === "R") {
      e.preventDefault();
      state.rotation = (state.rotation + 90) % 360;
      renderPage();
    } else if (e.key === "Home") {
      e.preventDefault();
      if (state.page !== 1) { state.page = 1; renderPage(); }
    } else if (e.key === "End") {
      e.preventDefault();
      if (state.total && state.page !== state.total) { state.page = state.total; renderPage(); }
    }
  });

  /* Initial load */
  if (el.dataset.src && !el.dataset.demo) {
    loadDocument({ url: el.dataset.src, title: state.title });
  } else {
    loadDocument({ bytes: buildSamplePdf(state.title), title: state.title });
  }
}

function wireSlideDeck(el) {
  if (el.__sldWired) return;
  el.__sldWired = true;

  const slides = [...el.querySelectorAll(".sld-slide")];
  const dots = [...el.querySelectorAll(".sld-dot")];
  const thumbs = [...el.querySelectorAll(".sld-thumb")];
  const counterEl = el.querySelector("[data-sld-counter]");
  const progEl = el.querySelector("[data-sld-prog]");
  const fillEl = el.querySelector("[data-sld-fill]");
  const stageEl = el.querySelector("[data-sld-stage]");
  const overviewEl = el.querySelector("[data-sld-overview]");
  const prevBtn = el.querySelector("[data-sld-prev]");
  const nextBtn = el.querySelector("[data-sld-next]");
  const gridBtn = el.querySelector("[data-sld-grid]");
  const fsBtn = el.querySelector("[data-sld-fs]");

  let idx = 0;
  let overviewOpen = false;
  const total = slides.length;

  const setOverview = (open) => {
    overviewOpen = open;
    if (overviewEl) overviewEl.hidden = !open;
    if (stageEl) stageEl.hidden = open;
    if (gridBtn) gridBtn.setAttribute("aria-pressed", String(open));
  };

  const go = (next) => {
    const clamped = Math.max(0, Math.min(total - 1, next));
    if (clamped === idx && !overviewOpen) return;
    const dir = clamped >= idx ? "next" : "prev";
    idx = clamped;

    slides.forEach((s, i) => {
      const active = i === idx;
      s.classList.remove("is-active", "from-next", "from-prev");
      s.setAttribute("aria-hidden", String(!active));
      if (active) {
        s.classList.add("is-active", dir === "next" ? "from-next" : "from-prev");
      }
    });
    dots.forEach((d, i) => d.classList.toggle("is-active", i === idx));
    thumbs.forEach((t, i) => t.classList.toggle("is-active", i === idx));
    if (counterEl) counterEl.textContent = `${idx + 1} / ${total}`;
    if (progEl) progEl.setAttribute("aria-valuenow", String(idx + 1));
    if (fillEl) fillEl.style.width = `${(((idx + 1) / Math.max(1, total)) * 100).toFixed(2)}%`;
    if (prevBtn) prevBtn.disabled = idx <= 0;
    if (nextBtn) nextBtn.disabled = idx >= total - 1;
    if (overviewOpen) setOverview(false);
  };

  prevBtn?.addEventListener("click", () => go(idx - 1));
  nextBtn?.addEventListener("click", () => go(idx + 1));
  gridBtn?.addEventListener("click", () => setOverview(!overviewOpen));
  fsBtn?.addEventListener("click", () => toggleFullscreen(el, fsBtn));
  document.addEventListener("fullscreenchange", () => {
    if (fsBtn) fsBtn.setAttribute("aria-pressed", String(document.fullscreenElement === el));
  });

  el.querySelectorAll("[data-sld-jump]").forEach((btn) => {
    btn.addEventListener("click", () => go(Number(btn.dataset.sldJump) || 0));
  });

  el.addEventListener("keydown", (e) => {
    if (e.key === "ArrowLeft" || e.key === "PageUp") { e.preventDefault(); go(idx - 1); }
    else if (e.key === "ArrowRight" || e.key === "PageDown" || e.key === " ") { e.preventDefault(); go(idx + 1); }
    else if (e.key === "Home") { e.preventDefault(); go(0); }
    else if (e.key === "End") { e.preventDefault(); go(total - 1); }
    else if (e.key === "g" || e.key === "G") { e.preventDefault(); setOverview(!overviewOpen); }
    else if (e.key === "f" || e.key === "F") { e.preventDefault(); toggleFullscreen(el, fsBtn); }
    else if (e.key === "Escape" && overviewOpen) { e.preventDefault(); setOverview(false); }
  });
}

function wireMarkdownStudio(el) {
  if (el.__mdsWired) return;
  el.__mdsWired = true;

  const input = el.querySelector("[data-mds-input]");
  const preview = el.querySelector("[data-mds-preview]");
  const statsEl = el.querySelector("[data-mds-stats]");
  const copyBtn = el.querySelector("[data-mds-copy]");
  const dlBtn = el.querySelector("[data-mds-dl]");
  const modeBtns = [...el.querySelectorAll("[data-mds-mode]")];

  const sync = () => {
    const text = input?.value || "";
    if (preview) preview.innerHTML = renderMarkdown(text);
    const words = text.trim() ? text.trim().split(/\s+/).length : 0;
    const chars = text.length;
    if (statsEl) statsEl.textContent = `${words} ${words === 1 ? "word" : "words"} · ${chars} ${chars === 1 ? "char" : "chars"}`;
  };

  input?.addEventListener("input", sync);

  modeBtns.forEach((btn) => {
    btn.addEventListener("click", () => {
      const m = btn.dataset.mdsMode || "split";
      el.dataset.mode = m;
      modeBtns.forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.mdsMode === m)));
    });
  });

  copyBtn?.addEventListener("click", () => {
    const html = preview?.innerHTML || "";
    if (DS.copy) DS.copy(html);
    else navigator.clipboard?.writeText?.(html);
  });

  dlBtn?.addEventListener("click", () => {
    const slug = (el.dataset.title || "notes").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "notes";
    triggerDownload(new Blob([input?.value || ""], { type: "text/markdown;charset=utf-8" }), `${slug}.md`);
    DS.toast?.({ text: `Downloaded ${slug}.md`, tone: "ok", ms: 2000 });
  });

  sync();
}

DS.addWirer((root) => {
  root.querySelectorAll("[data-pdf-viewer]").forEach(wirePdfViewer);
  root.querySelectorAll("[data-slide-deck]").forEach(wireSlideDeck);
  root.querySelectorAll("[data-md-studio]").forEach(wireMarkdownStudio);
});

export { buildSamplePdf, renderMarkdown, loadPdfJs };
