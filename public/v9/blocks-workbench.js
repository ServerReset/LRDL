/* LRDL v9 - Universal File Workbench, Palette Studio, Motion Studio & Command Palette.
   Registers 4 interactive one-line blocks via register() and wires them via DS.addWirer().
   Zero external dependencies. */

import { register, blocks } from "./blocks.js";
import { DS } from "./runtime.js";
import { esc, clsx, num, list, safeHref } from "./helpers.js";
import { splitItems } from "./kit.js";

/* ── shared constants ──────────────────────────────────────────────── */
const PALETTES = [
  { id: "device",     name: "Device",     note: "OS / Android dynamic color" },
  { id: "default",    name: "Cream",      note: "Warm paperback default" },
  { id: "blueprint",  name: "Blueprint",  note: "Architectural drafting blue" },
  { id: "newsprint",  name: "Newsprint",  note: "Editorial broadsheet ink" },
  { id: "forest",     name: "Forest",     note: "Botanical field notebook" },
  { id: "terracotta", name: "Terracotta", note: "Kiln clay & ochre" },
  { id: "matcha",     name: "Matcha",     note: "Ceremonial tea green" },
  { id: "studio",     name: "Studio",     note: "Clean cobalt drafting table" },
  { id: "ink",        name: "Ink",        note: "High-contrast monochrome + red" },
  { id: "rosepaper",  name: "Rosepaper",  note: "Blush cotton & crimson" },
  { id: "midnight",   name: "Midnight",   note: "Deep nocturnal indigo" },
];

const MOTION_CURVES = [
  {
    id: "ease",
    label: "Standard Ease",
    token: "--ease",
    bezier: [0.2, 0.8, 0.2, 1],
    note: "Smooth UI state transitions",
  },
  {
    id: "ease-out-expo",
    label: "Expo Out",
    token: "--ease-out-expo",
    bezier: [0.16, 1, 0.3, 1],
    note: "Crisp entrances & drawer reveals",
  },
  {
    id: "spring",
    label: "System Spring",
    token: "--spring",
    bezier: [0.34, 1.72, 0.52, 1],
    note: "Playful tactile overshoot",
  },
  {
    id: "bar-spring",
    label: "Bar Spring",
    token: "--bar-spring",
    bezier: [0.28, 1.12, 0.36, 1],
    note: "Floating dock settle & morph",
  },
];

const VIEWER_META = {
  "model3d":         { label: "3D Model",     badge: "3D",   fallback: "model" },
  "pdf-viewer":      { label: "PDF Viewer",   badge: "PDF",  fallback: "pdf" },
  "spreadsheet":     { label: "Spreadsheet",  badge: "CSV" },
  "json-viewer":     { label: "JSON Tree",    badge: "JSON" },
  "hex-viewer":      { label: "Hex Inspector", badge: "HEX" },
  "archive-viewer":  { label: "Archive",      badge: "ZIP" },
  "image-studio":    { label: "Image Studio", badge: "IMG" },
  "svg-studio":      { label: "SVG Studio",   badge: "SVG" },
  "audio-studio":    { label: "Audio Studio", badge: "AUD" },
  "video-studio":    { label: "Video Studio", badge: "VID" },
  "markdown-studio": { label: "Markdown",     badge: "MD" },
  "geojson-map":     { label: "GeoJSON Map",  badge: "GEO" },
  "font-studio":     { label: "Font Studio",  badge: "FNT" },
  "code-studio":     { label: "Code Studio",  badge: "CODE" },
};

const VIEWER_ORDER = Object.keys(VIEWER_META);

const SAMPLES = [
  { id: "mesh",    label: "3D Mesh",     ext: "obj",  viewer: "model3d" },
  { id: "pdf",     label: "PDF Spec",    ext: "pdf",  viewer: "pdf-viewer" },
  { id: "csv",     label: "CSV Data",    ext: "csv",  viewer: "spreadsheet" },
  { id: "json",    label: "JSON Tree",   ext: "json", viewer: "json-viewer" },
  { id: "hex",     label: "Binary Hex",  ext: "bin",  viewer: "hex-viewer" },
  { id: "zip",     label: "ZIP Archive", ext: "zip",  viewer: "archive-viewer" },
  { id: "svg",     label: "SVG Vector",  ext: "svg",  viewer: "svg-studio" },
  { id: "audio",   label: "Audio Synth", ext: "wav",  viewer: "audio-studio" },
];

let wbUid = 0;
const nextId = (p) => `${p}-${(++wbUid).toString(36)}`;

/* ── file type detection ───────────────────────────────────────────── */
function detectViewer(file) {
  const name = String(file?.name || "").toLowerCase();
  const mime = String(file?.type || "").toLowerCase();
  const ext = name.includes(".") ? name.split(".").pop() : "";

  if (["glb", "gltf", "obj", "stl", "ply", "fbx", "3ds", "dae"].includes(ext) || mime.startsWith("model/")) {
    return "model3d";
  }
  if (ext === "pdf" || mime === "application/pdf") return "pdf-viewer";
  if (["csv", "tsv", "xlsx", "xls", "ods"].includes(ext) || mime === "text/csv" || mime === "text/tab-separated-values") {
    return "spreadsheet";
  }
  if (["geojson", "topojson", "kml", "gpx"].includes(ext) || mime === "application/geo+json") {
    return "geojson-map";
  }
  if (["json", "jsonl", "ndjson"].includes(ext) || mime === "application/json") return "json-viewer";
  if (["zip", "tar", "gz", "tgz", "rar", "7z"].includes(ext) || /zip|tar|gzip|compressed/.test(mime)) {
    return "archive-viewer";
  }
  if (ext === "svg" || mime === "image/svg+xml") return "svg-studio";
  if (["png", "jpg", "jpeg", "webp", "gif", "avif", "bmp", "ico", "tiff"].includes(ext) || mime.startsWith("image/")) {
    return "image-studio";
  }
  if (["mp3", "wav", "ogg", "flac", "m4a", "aac", "opus", "weba"].includes(ext) || mime.startsWith("audio/")) {
    return "audio-studio";
  }
  if (["mp4", "webm", "mov", "mkv", "ogv", "m4v"].includes(ext) || mime.startsWith("video/")) {
    return "video-studio";
  }
  if (["md", "markdown", "mdx"].includes(ext) || mime === "text/markdown") return "markdown-studio";
  if (["woff", "woff2", "ttf", "otf", "eot"].includes(ext) || mime.startsWith("font/")) return "font-studio";
  if (["bin", "wasm", "exe", "dll", "so", "o", "dat", "iso", "class", "pyc"].includes(ext)) return "hex-viewer";
  if (
    [
      "js", "mjs", "cjs", "ts", "tsx", "jsx", "css", "scss", "html", "htm", "xml",
      "yaml", "yml", "toml", "py", "rs", "go", "java", "c", "cpp", "h", "hpp",
      "sh", "bash", "sql", "txt", "log", "ini", "env", "ldl",
    ].includes(ext) || mime.startsWith("text/")
  ) {
    return "code-studio";
  }
  return "hex-viewer";
}

function formatBytes(bytes) {
  const n = Number(bytes) || 0;
  if (n < 1024) return `${n} B`;
  if (n < 1024 * 1024) return `${(n / 1024).toFixed(1)} KB`;
  if (n < 1024 * 1024 * 1024) return `${(n / (1024 * 1024)).toFixed(2)} MB`;
  return `${(n / (1024 * 1024 * 1024)).toFixed(2)} GB`;
}

/* ── sample file generators (real, valid files) ────────────────────── */
function crc32(bytes) {
  let c = 0xffffffff;
  for (let i = 0; i < bytes.length; i++) {
    c ^= bytes[i];
    for (let k = 0; k < 8; k++) c = (c >>> 1) ^ (0xedb88320 & -(c & 1));
  }
  return (c ^ 0xffffffff) >>> 0;
}

function buildMinimalZip(entries) {
  const enc = new TextEncoder();
  const parts = [];
  const central = [];
  let offset = 0;

  for (const { name, content } of entries) {
    const nameBytes = enc.encode(name);
    const dataBytes = typeof content === "string" ? enc.encode(content) : content;
    const crc = crc32(dataBytes);

    const local = new Uint8Array(30 + nameBytes.length);
    const lv = new DataView(local.buffer);
    lv.setUint32(0, 0x04034b50, true);
    lv.setUint16(4, 20, true);
    lv.setUint16(8, 0, true);
    lv.setUint32(14, crc, true);
    lv.setUint32(18, dataBytes.length, true);
    lv.setUint32(22, dataBytes.length, true);
    lv.setUint16(26, nameBytes.length, true);
    local.set(nameBytes, 30);
    parts.push(local, dataBytes);

    const cd = new Uint8Array(46 + nameBytes.length);
    const cv = new DataView(cd.buffer);
    cv.setUint32(0, 0x02014b50, true);
    cv.setUint16(4, 20, true);
    cv.setUint16(6, 20, true);
    cv.setUint32(16, crc, true);
    cv.setUint32(20, dataBytes.length, true);
    cv.setUint32(24, dataBytes.length, true);
    cv.setUint16(28, nameBytes.length, true);
    cv.setUint32(42, offset, true);
    cd.set(nameBytes, 46);
    central.push(cd);

    offset += local.length + dataBytes.length;
  }

  const cdSize = central.reduce((s, a) => s + a.length, 0);
  const eocd = new Uint8Array(22);
  const ev = new DataView(eocd.buffer);
  ev.setUint32(0, 0x06054b50, true);
  ev.setUint16(8, entries.length, true);
  ev.setUint16(10, entries.length, true);
  ev.setUint32(12, cdSize, true);
  ev.setUint32(16, offset, true);

  return new Blob([...parts, ...central, eocd], { type: "application/zip" });
}

function buildMinimalPdf() {
  const stream = "BT /F1 18 Tf 56 720 Td (LRDL v9 Universal Workbench Spec) Tj 0 -28 Td /F1 12 Tf (Generated client-side PDF 1.4 sample document.) Tj 0 -20 Td (Drop any local PDF to inspect pages, zoom, and metadata.) Tj ET";
  const objs = [
    "1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n",
    "2 0 obj\n<< /Type /Pages /Kids [3 0 R] /Count 1 >>\nendobj\n",
    "3 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >>\nendobj\n",
    `4 0 obj\n<< /Length ${stream.length} >>\nstream\n${stream}\nendstream\nendobj\n`,
    "5 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>\nendobj\n",
  ];
  let out = "%PDF-1.4\n";
  const offsets = [0];
  for (const o of objs) {
    offsets.push(out.length);
    out += o;
  }
  const xrefStart = out.length;
  out += `xref\n0 ${objs.length + 1}\n0000000000 65535 f \n`;
  for (let i = 1; i <= objs.length; i++) {
    out += `${String(offsets[i]).padStart(10, "0")} 00000 n \n`;
  }
  out += `trailer\n<< /Size ${objs.length + 1} /Root 1 0 R >>\nstartxref\n${xrefStart}\n%%EOF`;
  return new Blob([out], { type: "application/pdf" });
}

function buildSynthWav() {
  const sampleRate = 22050;
  const duration = 1.4;
  const numSamples = Math.floor(sampleRate * duration);
  const buf = new ArrayBuffer(44 + numSamples * 2);
  const v = new DataView(buf);
  const writeStr = (off, s) => { for (let i = 0; i < s.length; i++) v.setUint8(off + i, s.charCodeAt(i)); };

  writeStr(0, "RIFF");
  v.setUint32(4, 36 + numSamples * 2, true);
  writeStr(8, "WAVE");
  writeStr(12, "fmt ");
  v.setUint32(16, 16, true);
  v.setUint16(20, 1, true);
  v.setUint16(22, 1, true);
  v.setUint32(24, sampleRate, true);
  v.setUint32(28, sampleRate * 2, true);
  v.setUint16(32, 2, true);
  v.setUint16(34, 16, true);
  writeStr(36, "data");
  v.setUint32(40, numSamples * 2, true);

  const freqs = [261.63, 329.63, 392.0, 523.25];
  for (let i = 0; i < numSamples; i++) {
    const t = i / sampleRate;
    const env = Math.min(1, t * 18) * Math.exp(-t * 2.2);
    let s = 0;
    for (let f = 0; f < freqs.length; f++) {
      s += Math.sin(2 * Math.PI * freqs[f] * t) * (0.28 / (f * 0.35 + 1));
    }
    const clamped = Math.max(-1, Math.min(1, s * env));
    v.setInt16(44 + i * 2, Math.round(clamped * 32767), true);
  }
  return new Blob([buf], { type: "audio/wav" });
}

function createSampleFile(id) {
  switch (id) {
    case "mesh": {
      const obj = [
        "# LRDL v9 Octahedron Sample Mesh",
        "o Octahedron",
        "v  0.0  1.0  0.0",
        "v  1.0  0.0  0.0",
        "v  0.0  0.0  1.0",
        "v -1.0  0.0  0.0",
        "v  0.0  0.0 -1.0",
        "v  0.0 -1.0  0.0",
        "f 1 3 2", "f 1 4 3", "f 1 5 4", "f 1 2 5",
        "f 6 2 3", "f 6 3 4", "f 6 4 5", "f 6 5 2",
      ].join("\n");
      return new File([obj], "octahedron-sample.obj", { type: "model/obj" });
    }
    case "pdf":
      return new File([buildMinimalPdf()], "lrdl-v9-spec.pdf", { type: "application/pdf" });
    case "csv": {
      const csv = [
        "Palette,Theme,Ink_Paper_Ratio,Accent_Ratio,Status",
        "Cream,Light,16.9:1,4.6:1,AAA",
        "Blueprint,Light,14.8:1,4.9:1,AAA",
        "Newsprint,Light,16.1:1,6.2:1,AAA",
        "Forest,Light,15.2:1,5.7:1,AAA",
        "Terracotta,Light,15.6:1,5.3:1,AAA",
        "Matcha,Light,14.9:1,5.4:1,AAA",
        "Studio,Light,16.4:1,5.1:1,AAA",
        "Ink,Light,17.8:1,5.6:1,AAA",
        "Rosepaper,Light,16.0:1,5.8:1,AAA",
        "Midnight,Dark,16.7:1,7.3:1,AAA",
      ].join("\n");
      return new File([csv], "lrdl-palettes.csv", { type: "text/csv" });
    }
    case "json": {
      const data = {
        system: "LRDL v9 Paperback",
        version: "9.0.0",
        tokens: { layers: ["palette", "semantic", "derived"], palettes: 10 },
        motion: { spring: "cubic-bezier(0.34, 1.56, 0.64, 1)", easeOutExpo: "cubic-bezier(0.16, 1, 0.3, 1)" },
        workbench: { viewers: VIEWER_ORDER, zeroDependencies: true },
      };
      return new File([JSON.stringify(data, null, 2)], "lrdl-manifest.json", { type: "application/json" });
    }
    case "hex": {
      const bytes = new Uint8Array(128);
      const header = "LRDLv9\0BIN";
      for (let i = 0; i < header.length; i++) bytes[i] = header.charCodeAt(i);
      for (let i = header.length; i < bytes.length; i++) bytes[i] = (i * 19 + 7) & 0xff;
      return new File([bytes], "packet-dump.bin", { type: "application/octet-stream" });
    }
    case "zip": {
      const blob = buildMinimalZip([
        { name: "README.txt", content: "LRDL v9 Archive Sample\nUncompressed Store-mode ZIP generated in-browser.\n" },
        { name: "manifest.json", content: JSON.stringify({ name: "lrdl-bundle", files: 2, version: 9 }, null, 2) },
      ]);
      return new File([blob], "lrdl-bundle.zip", { type: "application/zip" });
    }
    case "svg": {
      const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 320 200" width="320" height="200">
  <rect x="8" y="8" width="304" height="184" rx="18" fill="#fbf6ec" stroke="#15130f" stroke-width="4"/>
  <circle cx="96" cy="100" r="46" fill="#ffc83d" stroke="#15130f" stroke-width="4"/>
  <rect x="158" y="54" width="96" height="92" rx="14" fill="#6fc3ff" stroke="#15130f" stroke-width="4"/>
  <path d="M74 100 L92 118 L122 82" fill="none" stroke="#15130f" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/>
  <circle cx="206" cy="100" r="22" fill="#e2552b" stroke="#15130f" stroke-width="4"/>
</svg>`;
      return new File([svg], "paperback-emblem.svg", { type: "image/svg+xml" });
    }
    case "audio":
      return new File([buildSynthWav()], "warm-chord.wav", { type: "audio/wav" });
    default:
      return new File(["Hello from LRDL v9 Workbench."], "note.txt", { type: "text/plain" });
  }
}

/* ── WCAG contrast calculation via computed styles ─────────────────── */
function parseCssColor(raw) {
  if (!raw) return [0, 0, 0, 1];
  const s = String(raw).trim();
  const m = s.match(/rgba?\(\s*([\d.]+)[,\s]+([\d.]+)[,\s]+([\d.]+)(?:[,/\s]+([\d.]+%?))?\s*\)/i);
  if (m) {
    let a = 1;
    if (m[4] !== undefined) a = m[4].endsWith("%") ? parseFloat(m[4]) / 100 : parseFloat(m[4]);
    return [parseFloat(m[1]), parseFloat(m[2]), parseFloat(m[3]), Number.isFinite(a) ? a : 1];
  }
  const srgb = s.match(/color\(srgb\s+([\d.]+)\s+([\d.]+)\s+([\d.]+)(?:\s*\/\s*([\d.]+%?))?\)/i);
  if (srgb) {
    let a = 1;
    if (srgb[4] !== undefined) a = srgb[4].endsWith("%") ? parseFloat(srgb[4]) / 100 : parseFloat(srgb[4]);
    return [parseFloat(srgb[1]) * 255, parseFloat(srgb[2]) * 255, parseFloat(srgb[3]) * 255, Number.isFinite(a) ? a : 1];
  }
  return [0, 0, 0, 1];
}

function compositeOver(fg, bg) {
  const a = Math.max(0, Math.min(1, fg[3] ?? 1));
  return [
    fg[0] * a + bg[0] * (1 - a),
    fg[1] * a + bg[1] * (1 - a),
    fg[2] * a + bg[2] * (1 - a),
    1,
  ];
}

function relativeLuminance([r, g, b]) {
  const lin = (c) => {
    const s = c / 255;
    return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
  };
  return 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
}

function contrastRatio(fg, bg) {
  const compFg = (fg[3] ?? 1) < 1 ? compositeOver(fg, bg) : fg;
  const l1 = relativeLuminance(compFg);
  const l2 = relativeLuminance(bg);
  const hi = Math.max(l1, l2);
  const lo = Math.min(l1, l2);
  return (hi + 0.05) / (lo + 0.05);
}

function wcagGrade(ratio) {
  if (ratio >= 7) return { grade: "AAA", tone: "ok" };
  if (ratio >= 4.5) return { grade: "AA", tone: "ok" };
  if (ratio >= 3) return { grade: "AA+", tone: "warn" };
  return { grade: "Fail", tone: "bad" };
}

/* ── SVG cubic-bezier curve preview ────────────────────────────────── */
function bezierSvg([x1, y1, x2, y2], label) {
  const ox = 14, oy = 84, w = 92, h = 64;
  const px = (x) => (ox + x * w).toFixed(1);
  const py = (y) => (oy - y * h).toFixed(1);
  const p0 = `${px(0)} ${py(0)}`;
  const c1 = `${px(x1)} ${py(y1)}`;
  const c2 = `${px(x2)} ${py(y2)}`;
  const p3 = `${px(1)} ${py(1)}`;
  return `<svg class="ms-svg" viewBox="0 0 120 100" role="img" aria-label="${esc(label)} cubic-bezier(${x1}, ${y1}, ${x2}, ${y2})">`
    + `<line class="ms-grid" x1="${px(0)}" y1="${py(1)}" x2="${px(1)}" y2="${py(1)}"/>`
    + `<line class="ms-grid" x1="${px(0)}" y1="${py(0)}" x2="${px(1)}" y2="${py(0)}"/>`
    + `<line class="ms-diag" x1="${px(0)}" y1="${py(0)}" x2="${px(1)}" y2="${py(1)}"/>`
    + `<line class="ms-handle" x1="${px(0)}" y1="${py(0)}" x2="${px(x1)}" y2="${py(y1)}"/>`
    + `<line class="ms-handle" x1="${px(1)}" y1="${py(1)}" x2="${px(x2)}" y2="${py(y2)}"/>`
    + `<path class="ms-curve" d="M ${p0} C ${c1}, ${c2}, ${p3}"/>`
    + `<circle class="ms-pt" cx="${px(x1)}" cy="${py(y1)}" r="3.2"/>`
    + `<circle class="ms-pt" cx="${px(x2)}" cy="${py(y2)}" r="3.2"/>`
    + `</svg>`;
}

/* ── block definitions ─────────────────────────────────────────────── */
const fileWorkbenchBlock = (o) => {
  const id = nextId("wb");
  const title = o.title || "Drop any file";
  const subtitle = o.subtitle || "Inspect 3D meshes, PDFs, spreadsheets, JSON, binary hex, ZIP archives, SVGs, audio, video, fonts & code locally.";
  const samplePills = SAMPLES.map((s) =>
    `<button class="wb-pill" type="button" data-wb-sample="${esc(s.id)}">`
    + `<span class="wb-pill-ext">.${esc(s.ext)}</span><span>${esc(s.label)}</span></button>`
  ).join("");

  return `<section class="${clsx(o, "wb-shell")}" data-file-workbench id="${id}" aria-label="${esc(title)}">`
    + `<header class="wb-head">`
    + `<div class="wb-head-copy">`
    + `<h3 class="wb-title">${esc(title)}</h3>`
    + `<p class="wb-sub">${esc(subtitle)}</p>`
    + `</div>`
    + `<div class="wb-head-acts">`
    + `<span class="wb-count" data-wb-count>0 files</span>`
    + `<button class="wb-btn wb-btn-primary" type="button" data-wb-pick>Open file…</button>`
    + `<button class="wb-btn" type="button" data-wb-clear hidden>Clear all</button>`
    + `<input class="sr-only" type="file" multiple data-wb-input${o.accept ? ` accept="${esc(o.accept)}"` : ""}>`
    + `</div>`
    + `</header>`
    + `<div class="wb-drop" data-wb-drop role="button" tabindex="0" aria-label="Drop files here or press Enter to browse">`
    + `<div class="wb-drop-icon" aria-hidden="true">⇪</div>`
    + `<div class="wb-drop-text">`
    + `<b>Drop any file here, or click to browse</b>`
    + `<span>Auto-routes to 14 LRDL v9 studio viewers — 100% client-side</span>`
    + `</div>`
    + `</div>`
    + `<div class="wb-samples" role="group" aria-label="Launch sample files">`
    + `<span class="wb-samples-lbl">Samples</span>`
    + `<div class="wb-pills">${samplePills}</div>`
    + `</div>`
    + `<div class="wb-stage-wrap" data-wb-stage-wrap hidden>`
    + `<div class="wb-tablist" role="tablist" aria-label="Open files" data-wb-tabs></div>`
    + `<div class="wb-meta" data-wb-meta></div>`
    + `<div class="wb-stage" data-wb-stage></div>`
    + `</div>`
    + `</section>`;
};

const paletteStudioBlock = (o) => {
  const id = nextId("ps");
  const title = o.title || "Palette & Contrast Studio";
  const cards = PALETTES.map((p) => {
    const isMidnight = p.id === "midnight";
    return `<article class="ps-card" data-ps-card="${esc(p.id)}" data-palette="${esc(p.id)}" data-theme="${isMidnight ? "dark" : "light"}">`
      + `<div class="ps-probes" aria-hidden="true">`
      + `<span data-probe="paper"></span><span data-probe="ink"></span>`
      + `<span data-probe="accent"></span><span data-probe="muted"></span>`
      + `</div>`
      + `<div class="ps-card-top">`
      + `<div><h4 class="ps-name">${esc(p.name)}</h4><p class="ps-note">${esc(p.note)}</p></div>`
      + `<span class="ps-active-tag" data-ps-active hidden>Active</span>`
      + `</div>`
      + `<div class="ps-swatches" aria-hidden="true">`
      + `<i class="ps-sw ps-sw-paper" title="Paper"></i>`
      + `<i class="ps-sw ps-sw-white" title="Raised"></i>`
      + `<i class="ps-sw ps-sw-ink" title="Ink"></i>`
      + `<i class="ps-sw ps-sw-rust" title="Accent"></i>`
      + `<i class="ps-sw ps-sw-sun" title="Sun"></i>`
      + `<i class="ps-sw ps-sw-sky" title="Sky"></i>`
      + `<i class="ps-sw ps-sw-mint" title="Mint"></i>`
      + `</div>`
      + `<div class="ps-preview">`
      + `<span class="ps-preview-title">Paperback Aa</span>`
      + `<span class="ps-preview-muted">Muted caption</span>`
      + `<span class="ps-preview-cta">Action</span>`
      + `</div>`
      + `<div class="ps-ratios" data-ps-ratios aria-label="WCAG contrast ratios"></div>`
      + `<div class="ps-card-foot">`
      + `<code class="ps-slug">${esc(p.id)}</code>`
      + `<button class="ps-apply" type="button" data-ps-apply="${esc(p.id)}">Apply to page</button>`
      + `</div>`
      + `</article>`;
  }).join("");

  return `<section class="${clsx(o, "ps-shell")}" data-palette-studio id="${id}" aria-label="${esc(title)}">`
    + `<header class="ps-head">`
    + `<div class="ps-head-copy">`
    + `<h3 class="ps-title">${esc(title)}</h3>`
    + `<p class="ps-sub">Preview all 10 LRDL v9 palettes in Light or Dark mode with live computed WCAG contrast ratios.</p>`
    + `</div>`
    + `<div class="ps-controls">`
    + `<div class="ps-mode" role="group" aria-label="Preview color mode">`
    + `<button class="ps-mode-btn" type="button" data-ps-mode="light" aria-pressed="true">Light</button>`
    + `<button class="ps-mode-btn" type="button" data-ps-mode="dark" aria-pressed="false">Dark</button>`
    + `</div>`
    + `<button class="ps-reset" type="button" data-ps-reset>Reset</button>`
    + `</div>`
    + `</header>`
    + `<div class="ps-grid">${cards}</div>`
    + `</section>`;
};

const motionStudioBlock = (o) => {
  const id = nextId("ms");
  const title = o.title || "Motion & Spring Lab";
  const dur = Math.round(num(o.duration, 680, 150, 1600));
  const lanes = MOTION_CURVES.map((c) =>
    `<div class="ms-lane" data-ms-lane="${esc(c.id)}" style="--ms-ease: var(${c.token})">`
    + `<div class="ms-lane-info">`
    + `<div class="ms-lane-head"><b>${esc(c.label)}</b><code class="ms-token">${esc(c.token)}</code></div>`
    + `<p class="ms-lane-note">${esc(c.note)}</p>`
    + `<code class="ms-bezier">cubic-bezier(${c.bezier.join(", ")})</code>`
    + `</div>`
    + `<div class="ms-curve-box">${bezierSvg(c.bezier, c.label)}</div>`
    + `<div class="ms-track-wrap">`
    + `<div class="ms-track" data-ms-track role="button" tabindex="0" aria-label="Replay ${esc(c.label)}">`
    + `<span class="ms-mark ms-mark-start" aria-hidden="true">0%</span>`
    + `<span class="ms-mark ms-mark-end" aria-hidden="true">100%</span>`
    + `<span class="ms-puck" data-ms-puck aria-hidden="true"></span>`
    + `</div>`
    + `</div>`
    + `</div>`
  ).join("");

  return `<section class="${clsx(o, "ms-shell")}" data-motion-studio id="${id}" style="--ms-dur:${dur}ms" aria-label="${esc(title)}">`
    + `<header class="ms-head">`
    + `<div class="ms-head-copy">`
    + `<h3 class="ms-title">${esc(title)}</h3>`
    + `<p class="ms-sub">Compare LRDL v9 easing curves side by side. Click Replay or any individual track.</p>`
    + `</div>`
    + `<div class="ms-controls">`
    + `<label class="ms-slider-lbl">`
    + `<span>Duration</span>`
    + `<input class="ms-slider" type="range" min="150" max="1600" step="10" value="${dur}" data-ms-dur aria-label="Animation duration in milliseconds">`
    + `<output class="ms-dur-out" data-ms-dur-out>${dur}ms</output>`
    + `</label>`
    + `<button class="ms-replay" type="button" data-ms-replay>Replay race</button>`
    + `</div>`
    + `</header>`
    + `<p class="ms-reduced" data-ms-reduced hidden role="status">Reduced motion is active — transitions are disabled to respect your preference.</p>`
    + `<div class="ms-lanes">${lanes}</div>`
    + `</section>`;
};

const commandPaletteBlock = (o) => {
  const id = nextId("cmdk");
  const key = String(o.shortcut || "k").trim().slice(0, 1).toLowerCase() || "k";
  const label = o.label || o.title || "Command Palette";
  const placeholder = o.placeholder || "Jump to section, switch palette, move bar…";
  const items = o.items || "";

  return `<div class="${clsx(o, "cmdk-wrap")}" data-command-palette data-shortcut="${esc(key)}" data-items="${esc(items)}" data-placeholder="${esc(placeholder)}" id="${id}">`
    + `<button class="cmdk-trigger" type="button" data-cmdk-open aria-haspopup="dialog" aria-expanded="false">`
    + `<span class="cmdk-ico" aria-hidden="true">⌘</span>`
    + `<span class="cmdk-lbl">${esc(label)}</span>`
    + `<kbd class="cmdk-kbd" data-cmdk-kbd>Ctrl ${esc(key.toUpperCase())}</kbd>`
    + `</button>`
    + `</div>`;
};

const pack = {
  "file-workbench": fileWorkbenchBlock,
  "universal-viewer": fileWorkbenchBlock,
  "palette-studio": paletteStudioBlock,
  "motion-studio": motionStudioBlock,
  "command-palette": commandPaletteBlock,
  "cmdk": commandPaletteBlock,
};

register(pack);

/* ── wiring: file workbench ────────────────────────────────────────── */
function renderFallbackPreview(file, url, viewer) {
  const mime = file.type || "";
  if (viewer === "image-studio" || viewer === "svg-studio" || mime.startsWith("image/")) {
    return `<div class="wb-fallback"><img class="wb-fb-img" src="${esc(url)}" alt="${esc(file.name)}"></div>`;
  }
  if (viewer === "audio-studio" || mime.startsWith("audio/")) {
    return `<div class="wb-fallback"><p class="wb-fb-note">Audio preview (${esc(file.name)})</p><audio class="wb-fb-media" controls src="${esc(url)}"></audio></div>`;
  }
  if (viewer === "video-studio" || mime.startsWith("video/")) {
    return `<div class="wb-fallback"><video class="wb-fb-media" controls src="${esc(url)}"></video></div>`;
  }
  return `<div class="wb-fallback" data-wb-fb-text><p class="wb-fb-note">Viewer <code>${esc(viewer)}</code> is not loaded on this page — showing built-in preview:</p><pre class="wb-fb-pre" data-wb-fb-pre>Loading preview…</pre></div>`;
}

function populateFallbackText(panel, file, viewer) {
  const pre = panel.querySelector("[data-wb-fb-pre]");
  if (!pre) return;
  if (viewer === "hex-viewer" || viewer === "archive-viewer" || viewer === "pdf-viewer" || viewer === "font-studio") {
    file.slice(0, 512).arrayBuffer().then((buf) => {
      const bytes = new Uint8Array(buf);
      const lines = [];
      for (let off = 0; off < bytes.length; off += 16) {
        const chunk = bytes.slice(off, off + 16);
        const hex = [...chunk].map((b) => b.toString(16).padStart(2, "0")).join(" ").padEnd(47, " ");
        const ascii = [...chunk].map((b) => (b >= 32 && b <= 126 ? String.fromCharCode(b) : ".")).join("");
        lines.push(`${off.toString(16).padStart(8, "0")}  ${hex}  |${ascii}|`);
      }
      pre.textContent = lines.join("\n") || "(empty file)";
    }).catch(() => { pre.textContent = "Unable to read binary preview."; });
  } else {
    file.slice(0, 16384).text().then((txt) => {
      pre.textContent = txt || "(empty file)";
    }).catch(() => { pre.textContent = "Unable to read text preview."; });
  }
}

function wireWorkbenches(root) {
  root.querySelectorAll("[data-file-workbench]").forEach((shell) => {
    if (shell.__wb) return;
    shell.__wb = true;

    const drop = shell.querySelector("[data-wb-drop]");
    const input = shell.querySelector("[data-wb-input]");
    const pickBtn = shell.querySelector("[data-wb-pick]");
    const clearBtn = shell.querySelector("[data-wb-clear]");
    const countEl = shell.querySelector("[data-wb-count]");
    const stageWrap = shell.querySelector("[data-wb-stage-wrap]");
    const tabsEl = shell.querySelector("[data-wb-tabs]");
    const metaEl = shell.querySelector("[data-wb-meta]");
    const stageEl = shell.querySelector("[data-wb-stage]");

    const entries = [];
    let activeId = null;

    const cleanupEntry = (entry) => {
      if (entry?.url) {
        try { URL.revokeObjectURL(entry.url); } catch { /* ignore */ }
      }
    };

    const renderViewerForEntry = (entry, panel) => {
      panel.innerHTML = "";
      const viewer = entry.viewer;
      const meta = VIEWER_META[viewer] || { label: viewer, badge: "FILE" };
      const blockFn = Object.hasOwn(blocks, viewer)
        ? blocks[viewer]
        : (meta.fallback && Object.hasOwn(blocks, meta.fallback) ? blocks[meta.fallback] : null);

      if (typeof blockFn === "function") {
        panel.innerHTML = blockFn({
          src: entry.url,
          title: entry.file.name,
          name: entry.file.name,
          filename: entry.file.name,
          caption: entry.file.name,
        }, "", []);
        DS.wire(panel);
        const detail = {
          file: entry.file,
          url: entry.url,
          name: entry.file.name,
          type: entry.file.type || "application/octet-stream",
          size: entry.file.size,
          viewer,
        };
        const target = panel.firstElementChild || panel;
        target.dispatchEvent(new CustomEvent("lrdl:load-file", { bubbles: true, detail }));
      } else {
        panel.innerHTML = renderFallbackPreview(entry.file, entry.url, viewer);
        populateFallbackText(panel, entry.file, viewer);
      }
    };

    const renderMeta = (entry) => {
      if (!entry) { metaEl.innerHTML = ""; return; }
      const mime = entry.file.type || "application/octet-stream";
      const opts = VIEWER_ORDER.map((v) =>
        `<option value="${esc(v)}"${v === entry.viewer ? " selected" : ""}>${esc(VIEWER_META[v].label)} (${esc(v)})</option>`
      ).join("");
      metaEl.innerHTML = `<div class="wb-meta-info">`
        + `<span class="wb-meta-item"><b>File</b> <span>${esc(entry.file.name)}</span></span>`
        + `<span class="wb-meta-item"><b>Size</b> <span>${esc(formatBytes(entry.file.size))}</span></span>`
        + `<span class="wb-meta-item"><b>MIME</b> <code>${esc(mime)}</code></span>`
        + `<span class="wb-meta-item"><b>Viewer</b> <span class="wb-viewer-tag">${esc(entry.viewer)}</span></span>`
        + `</div>`
        + `<div class="wb-meta-acts">`
        + `<label class="wb-switch-lbl"><span class="sr-only">Switch viewer</span><select class="wb-viewer-select" data-wb-viewer-select aria-label="Switch viewer">${opts}</select></label>`
        + `<a class="wb-btn wb-btn-sm" href="${esc(entry.url)}" download="${esc(entry.file.name)}">Download</a>`
        + `</div>`;

      const sel = metaEl.querySelector("[data-wb-viewer-select]");
      sel?.addEventListener("change", () => {
        entry.viewer = sel.value;
        const panel = stageEl.querySelector(`[data-wb-panel="${entry.id}"]`);
        if (panel) renderViewerForEntry(entry, panel);
        syncUi();
      });
    };

    const syncUi = () => {
      const n = entries.length;
      if (countEl) countEl.textContent = `${n} ${n === 1 ? "file" : "files"}`;
      if (clearBtn) clearBtn.hidden = n === 0;
      if (stageWrap) stageWrap.hidden = n === 0;

      if (!n) {
        tabsEl.innerHTML = "";
        metaEl.innerHTML = "";
        stageEl.innerHTML = "";
        activeId = null;
        return;
      }

      if (!entries.some((e) => e.id === activeId)) {
        activeId = entries[entries.length - 1].id;
      }

      tabsEl.innerHTML = entries.map((entry) => {
        const on = entry.id === activeId;
        const badge = (VIEWER_META[entry.viewer] || { badge: "FILE" }).badge;
        return `<div class="wb-tab-item${on ? " is-active" : ""}">`
          + `<button class="wb-tab" type="button" role="tab" aria-selected="${on}" tabindex="${on ? "0" : "-1"}" data-wb-tab="${esc(entry.id)}">`
          + `<span class="wb-tab-badge">${esc(badge)}</span>`
          + `<span class="wb-tab-name">${esc(entry.file.name)}</span>`
          + `</button>`
          + `<button class="wb-tab-x" type="button" data-wb-close="${esc(entry.id)}" aria-label="Close ${esc(entry.file.name)}">×</button>`
          + `</div>`;
      }).join("");

      const active = entries.find((e) => e.id === activeId);
      stageEl.querySelectorAll("[data-wb-panel]").forEach((p) => {
        p.hidden = p.dataset.wbPanel !== activeId;
      });
      renderMeta(active);
    };

    const addFiles = (fileList) => {
      const arr = [...(fileList || [])].filter(Boolean);
      if (!arr.length) return;
      for (const file of arr) {
        const id = nextId("wbf");
        const url = URL.createObjectURL(file);
        const viewer = detectViewer(file);
        const entry = { id, file, url, viewer };
        entries.push(entry);
        activeId = id;

        const panel = document.createElement("div");
        panel.className = "wb-panel";
        panel.setAttribute("role", "tabpanel");
        panel.dataset.wbPanel = id;
        stageEl.appendChild(panel);
        renderViewerForEntry(entry, panel);
      }
      syncUi();
      DS.announce(`Loaded ${arr.length} ${arr.length === 1 ? "file" : "files"} into workbench.`);
    };

    pickBtn?.addEventListener("click", () => input?.click());
    drop?.addEventListener("click", () => input?.click());
    drop?.addEventListener("keydown", (e) => {
      if (e.key === "Enter" || e.key === " ") { e.preventDefault(); input?.click(); }
    });
    input?.addEventListener("change", () => {
      if (input.files?.length) addFiles(input.files);
      input.value = "";
    });

    clearBtn?.addEventListener("click", () => {
      while (entries.length) cleanupEntry(entries.pop());
      syncUi();
    });

    ["dragenter", "dragover"].forEach((ev) => {
      drop?.addEventListener(ev, (e) => {
        e.preventDefault();
        drop.classList.add("is-dragover");
      });
    });
    ["dragleave", "dragend"].forEach((ev) => {
      drop?.addEventListener(ev, () => drop.classList.remove("is-dragover"));
    });
    drop?.addEventListener("drop", (e) => {
      e.preventDefault();
      drop.classList.remove("is-dragover");
      if (e.dataTransfer?.files?.length) addFiles(e.dataTransfer.files);
    });

    shell.addEventListener("click", (e) => {
      const sampleBtn = e.target.closest("[data-wb-sample]");
      if (sampleBtn) {
        const file = createSampleFile(sampleBtn.dataset.wbSample);
        addFiles([file]);
        return;
      }
      const closeBtn = e.target.closest("[data-wb-close]");
      if (closeBtn) {
        const id = closeBtn.dataset.wbClose;
        const idx = entries.findIndex((x) => x.id === id);
        if (idx !== -1) {
          cleanupEntry(entries[idx]);
          entries.splice(idx, 1);
          stageEl.querySelector(`[data-wb-panel="${id}"]`)?.remove();
          syncUi();
        }
        return;
      }
      const tabBtn = e.target.closest("[data-wb-tab]");
      if (tabBtn) {
        activeId = tabBtn.dataset.wbTab;
        syncUi();
      }
    });

    addEventListener("pagehide", () => {
      while (entries.length) cleanupEntry(entries.pop());
    }, { once: true });
  });
}

/* ── wiring: palette studio ────────────────────────────────────────── */
function wirePaletteStudios(root) {
  root.querySelectorAll("[data-palette-studio]").forEach((shell) => {
    if (shell.__ps) return;
    shell.__ps = true;

    const cards = [...shell.querySelectorAll("[data-ps-card]")];
    const modeBtns = [...shell.querySelectorAll("[data-ps-mode]")];
    const resetBtn = shell.querySelector("[data-ps-reset]");

    const measureCard = (card) => {
      const ratiosBox = card.querySelector("[data-ps-ratios]");
      if (!ratiosBox) return;
      const pPaper = card.querySelector('[data-probe="paper"]');
      const pInk = card.querySelector('[data-probe="ink"]');
      const pAccent = card.querySelector('[data-probe="accent"]');
      const pMuted = card.querySelector('[data-probe="muted"]');
      if (!pPaper || !pInk || !pAccent || !pMuted) return;

      const paperBg = parseCssColor(getComputedStyle(pPaper).backgroundColor);
      const inkFg = parseCssColor(getComputedStyle(pInk).color);
      const accentBg = parseCssColor(getComputedStyle(pAccent).backgroundColor);
      const onAccentFg = parseCssColor(getComputedStyle(pAccent).color);
      const mutedFg = parseCssColor(getComputedStyle(pMuted).color);

      const pairs = [
        { label: "Ink / Paper", ratio: contrastRatio(inkFg, paperBg) },
        { label: "Accent / On", ratio: contrastRatio(onAccentFg, accentBg) },
        { label: "Muted / Paper", ratio: contrastRatio(mutedFg, paperBg) },
      ];

      ratiosBox.innerHTML = pairs.map(({ label, ratio }) => {
        const { grade, tone } = wcagGrade(ratio);
        return `<div class="ps-ratio" data-tone="${tone}">`
          + `<span class="ps-ratio-lbl">${esc(label)}</span>`
          + `<b class="ps-ratio-val">${ratio.toFixed(1)}:1</b>`
          + `<span class="ps-ratio-grade">${grade}</span>`
          + `</div>`;
      }).join("");
    };

    const syncActive = () => {
      const current = document.documentElement.dataset.palette || "default";
      cards.forEach((card) => {
        const isCurrent = card.dataset.psCard === current;
        card.classList.toggle("is-active", isCurrent);
        const tag = card.querySelector("[data-ps-active]");
        if (tag) tag.hidden = !isCurrent;
        const btn = card.querySelector("[data-ps-apply]");
        if (btn) btn.textContent = isCurrent ? "Applied ✓" : "Apply to page";
      });
    };

    const setPreviewMode = (mode) => {
      modeBtns.forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.psMode === mode)));
      cards.forEach((card) => {
        card.dataset.theme = card.dataset.psCard === "midnight" ? "dark" : mode;
      });
      requestAnimationFrame(() => cards.forEach(measureCard));
    };

    shell.addEventListener("click", (e) => {
      const modeBtn = e.target.closest("[data-ps-mode]");
      if (modeBtn) {
        setPreviewMode(modeBtn.dataset.psMode);
        return;
      }
      const applyBtn = e.target.closest("[data-ps-apply]");
      if (applyBtn) {
        const pal = applyBtn.dataset.psApply;
        DS.prefs.set("palette", pal === "default" ? null : pal);
        if (pal === "default") delete document.documentElement.dataset.palette;
        const activeMode = modeBtns.find((b) => b.getAttribute("aria-pressed") === "true")?.dataset.psMode;
        if (pal === "midnight") DS.prefs.set("theme", "dark");
        else if (activeMode) DS.prefs.set("theme", activeMode);
        syncActive();
        DS.toast({ text: `Applied "${pal}" palette`, tone: "ok", ms: 2000 });
        return;
      }
    });

    resetBtn?.addEventListener("click", () => {
      DS.prefs.set("palette", null);
      delete document.documentElement.dataset.palette;
      syncActive();
      DS.toast({ text: "Reset to Cream palette", ms: 1800 });
    });

    DS.prefs.onChange(syncActive);
    syncActive();
    requestAnimationFrame(() => cards.forEach(measureCard));
  });
}

/* ── wiring: motion studio ─────────────────────────────────────────── */
function wireMotionStudios(root) {
  root.querySelectorAll("[data-motion-studio]").forEach((shell) => {
    if (shell.__ms) return;
    shell.__ms = true;

    const slider = shell.querySelector("[data-ms-dur]");
    const out = shell.querySelector("[data-ms-dur-out]");
    const replayBtn = shell.querySelector("[data-ms-replay]");
    const reducedNote = shell.querySelector("[data-ms-reduced]");
    const lanes = [...shell.querySelectorAll("[data-ms-lane]")];
    let direction = 1;

    const syncReduced = () => {
      if (reducedNote) reducedNote.hidden = !DS.reduced();
    };

    const runLane = (lane, toEnd) => {
      const puck = lane.querySelector("[data-ms-puck]");
      if (!puck) return;
      if (DS.reduced()) {
        puck.classList.toggle("is-end", toEnd);
        return;
      }
      puck.classList.add("is-resetting");
      puck.classList.toggle("is-end", !toEnd);
      void puck.offsetWidth;
      puck.classList.remove("is-resetting");
      requestAnimationFrame(() => {
        puck.classList.toggle("is-end", toEnd);
      });
    };

    const replayAll = () => {
      syncReduced();
      const toEnd = direction > 0;
      lanes.forEach((l) => runLane(l, toEnd));
      direction = -direction;
    };

    slider?.addEventListener("input", () => {
      const ms = Math.round(num(slider.value, 680, 150, 1600));
      shell.style.setProperty("--ms-dur", `${ms}ms`);
      if (out) out.textContent = `${ms}ms`;
    });

    replayBtn?.addEventListener("click", replayAll);

    shell.addEventListener("click", (e) => {
      const track = e.target.closest("[data-ms-track]");
      if (!track) return;
      const lane = track.closest("[data-ms-lane]");
      const puck = lane?.querySelector("[data-ms-puck]");
      if (!lane || !puck) return;
      runLane(lane, !puck.classList.contains("is-end"));
    });

    shell.addEventListener("keydown", (e) => {
      const track = e.target.closest("[data-ms-track]");
      if (!track || (e.key !== "Enter" && e.key !== " ")) return;
      e.preventDefault();
      track.click();
    });

    DS.prefs.onChange(syncReduced);
    syncReduced();
  });
}

/* ── wiring: command palette ───────────────────────────────────────── */
let globalCmdkController = null;

function setBarEdge(edge) {
  const valid = ["top", "bottom", "left", "right"].includes(edge) ? edge : "top";
  try { localStorage.setItem("v9-bar-edge", valid); } catch { /* ignore */ }
  document.querySelectorAll("lrdl-bar").forEach((bar) => {
    if (typeof bar._place === "function") bar._place(valid, true);
    else if (bar.shadowRoot) {
      const inner = bar.shadowRoot.querySelector(".bar");
      if (inner) inner.dataset.edge = valid;
    }
  });
  DS.toast({ text: `Bar moved to ${valid}`, ms: 1800 });
}

function collectCommands(customItemsRaw) {
  const cmds = [];

  /* 1. Custom author items="Label|Action;..." */
  splitItems(customItemsRaw).forEach((entry, i) => {
    const [label, action = ""] = entry.split("|").map((s) => s.trim());
    if (!label) return;
    cmds.push({
      id: `custom-${i}`,
      group: "Actions",
      label,
      hint: action || "Action",
      keywords: `${label} ${action}`,
      run: () => {
        if (!action) {
          document.dispatchEvent(new CustomEvent("lrdl:command", { detail: { label, action } }));
          return;
        }
        if (action.startsWith("#")) {
          const el = document.querySelector(action);
          el?.scrollIntoView({ behavior: DS.reduced() ? "auto" : "smooth", block: "start" });
        } else if (action.startsWith("palette:")) {
          const p = action.slice(8).trim();
          DS.prefs.set("palette", p === "default" ? null : p);
          if (p === "default") delete document.documentElement.dataset.palette;
        } else if (action.startsWith("theme:")) {
          const t = action.slice(6).trim();
          DS.prefs.set("theme", t === "auto" ? null : t);
          if (t === "auto") delete document.documentElement.dataset.theme;
        } else if (action.startsWith("bar:")) {
          setBarEdge(action.slice(4).trim());
        } else if (action.startsWith("toast:")) {
          DS.toast(action.slice(6).trim());
        } else if (/^https?:\/\/|^\//i.test(action)) {
          window.location.href = safeHref(action, "#");
        } else {
          document.dispatchEvent(new CustomEvent("lrdl:command", { detail: { label, action } }));
          DS.toast(label);
        }
      },
    });
  });

  /* 2. Page sections */
  const seen = new Set();
  document.querySelectorAll("main section[id], main .section[id], h1[id], h2[id], h3[id]").forEach((el) => {
    if (seen.has(el.id)) return;
    seen.add(el.id);
    const heading = el.matches("h1,h2,h3") ? el : el.querySelector("h1, h2, h3");
    const label = (heading?.textContent || el.id).trim();
    if (!label) return;
    cmds.push({
      id: `sec-${el.id}`,
      group: "Sections",
      label,
      hint: `#${el.id}`,
      keywords: `section jump ${label} ${el.id}`,
      run: () => {
        el.scrollIntoView({ behavior: DS.reduced() ? "auto" : "smooth", block: "start" });
      },
    });
  });

  /* 3. Theme switches */
  [
    ["Light Theme", "light", "Switch page to light mode"],
    ["Dark Theme", "dark", "Switch page to dark mode"],
    ["System Theme (Auto)", "auto", "Follow OS color scheme"],
  ].forEach(([label, val, hint]) => {
    cmds.push({
      id: `theme-${val}`,
      group: "Theme",
      label,
      hint,
      keywords: `theme mode appearance ${label} ${val}`,
      run: () => {
        DS.prefs.set("theme", val === "auto" ? null : val);
        if (val === "auto") delete document.documentElement.dataset.theme;
        DS.toast({ text: label, ms: 1800 });
      },
    });
  });

  /* 4. Palette switches */
  PALETTES.forEach((p) => {
    cmds.push({
      id: `pal-${p.id}`,
      group: "Palettes",
      label: `Palette: ${p.name}`,
      hint: p.note,
      keywords: `palette color theme ${p.id} ${p.name} ${p.note}`,
      run: () => {
        DS.prefs.set("palette", p.id === "default" ? null : p.id);
        if (p.id === "default") delete document.documentElement.dataset.palette;
        if (p.id === "midnight") DS.prefs.set("theme", "dark");
        DS.toast({ text: `Palette set to ${p.name}`, tone: "ok", ms: 1800 });
      },
    });
  });

  /* 5. Bar position switches */
  [
    ["Bar Position: Top", "top"],
    ["Bar Position: Bottom", "bottom"],
    ["Bar Position: Left", "left"],
    ["Bar Position: Right", "right"],
  ].forEach(([label, edge]) => {
    cmds.push({
      id: `bar-${edge}`,
      group: "Navigation Bar",
      label,
      hint: `Dock floating bar to ${edge}`,
      keywords: `bar dock position edge ${edge}`,
      run: () => setBarEdge(edge),
    });
  });

  /* 6. Accessibility & Reset */
  cmds.push({
    id: "pref-motion",
    group: "Preferences",
    label: "Toggle Reduced Motion",
    hint: DS.reduced() ? "Currently reduced" : "Currently active",
    keywords: "motion animation reduce accessibility",
    run: () => {
      const next = DS.prefs.get("motion") === "off" ? null : "off";
      DS.prefs.set("motion", next);
      DS.toast(next ? "Motion reduced" : "Motion restored");
    },
  });
  cmds.push({
    id: "pref-contrast",
    group: "Preferences",
    label: "Toggle High Contrast",
    hint: document.documentElement.dataset.contrast === "more" ? "Currently on" : "Currently standard",
    keywords: "contrast accessibility border",
    run: () => {
      const next = DS.prefs.get("contrast") === "more" ? null : "more";
      DS.prefs.set("contrast", next);
      DS.toast(next ? "High contrast enabled" : "Standard contrast restored");
    },
  });
  cmds.push({
    id: "pref-reset",
    group: "Preferences",
    label: "Reset All Preferences",
    hint: "Restore defaults",
    keywords: "reset clear defaults preferences",
    run: () => {
      DS.prefs.reset();
      DS.toast("Preferences reset");
    },
  });

  return cmds;
}

function ensureCmdkModal() {
  if (globalCmdkController) return globalCmdkController;

  const overlay = document.createElement("div");
  overlay.className = "cmdk-overlay";
  overlay.hidden = true;
  overlay.innerHTML = `<div class="cmdk-dialog" role="dialog" aria-modal="true" aria-label="Command palette">`
    + `<div class="cmdk-search-row">`
    + `<span class="cmdk-search-ico" aria-hidden="true">⌕</span>`
    + `<input class="cmdk-input" type="search" autocomplete="off" spellcheck="false" role="combobox" aria-expanded="true" aria-controls="cmdk-results" aria-autocomplete="list" data-cmdk-input>`
    + `<button class="cmdk-close" type="button" data-cmdk-close aria-label="Close command palette">Esc</button>`
    + `</div>`
    + `<div class="cmdk-results" id="cmdk-results" role="listbox" data-cmdk-list></div>`
    + `<footer class="cmdk-foot">`
    + `<span><kbd>↑</kbd><kbd>↓</kbd> Navigate</span>`
    + `<span><kbd>↵</kbd> Select</span>`
    + `<span><kbd>Esc</kbd> Close</span>`
    + `</footer>`
    + `</div>`;
  document.body.appendChild(overlay);

  const dialog = overlay.querySelector(".cmdk-dialog");
  const input = overlay.querySelector("[data-cmdk-input]");
  const listEl = overlay.querySelector("[data-cmdk-list]");
  const closeBtn = overlay.querySelector("[data-cmdk-close]");

  let allCmds = [];
  let filtered = [];
  let cursor = 0;
  let releaseTrap = null;
  let activeTrigger = null;

  const setActive = (idx) => {
    const items = [...listEl.querySelectorAll("[data-cmdk-idx]")];
    if (!items.length) {
      cursor = -1;
      input.removeAttribute("aria-activedescendant");
      return;
    }
    cursor = ((idx % items.length) + items.length) % items.length;
    items.forEach((el, i) => {
      const on = i === cursor;
      el.classList.toggle("is-active", on);
      el.setAttribute("aria-selected", String(on));
      if (on) {
        input.setAttribute("aria-activedescendant", el.id);
        el.scrollIntoView({ block: "nearest" });
      }
    });
  };

  const renderList = (query = "") => {
    const q = query.trim().toLowerCase();
    filtered = q
      ? allCmds.filter((c) => `${c.label} ${c.group} ${c.hint} ${c.keywords}`.toLowerCase().includes(q))
      : allCmds;

    if (!filtered.length) {
      listEl.innerHTML = `<p class="cmdk-empty">No matching commands for “${esc(query)}”.</p>`;
      cursor = -1;
      input.removeAttribute("aria-activedescendant");
      return;
    }

    let html = "";
    let lastGroup = "";
    filtered.forEach((cmd, i) => {
      if (cmd.group !== lastGroup) {
        lastGroup = cmd.group;
        html += `<div class="cmdk-group" role="presentation">${esc(cmd.group)}</div>`;
      }
      html += `<button class="cmdk-item" id="cmdk-opt-${i}" type="button" role="option" aria-selected="false" data-cmdk-idx="${i}">`
        + `<span class="cmdk-item-lbl">${esc(cmd.label)}</span>`
        + `<span class="cmdk-item-hint">${esc(cmd.hint)}</span>`
        + `</button>`;
    });
    listEl.innerHTML = html;
    setActive(0);
  };

  let closeTimer = 0;
  let closeToken = 0;
  const close = () => {
    if (overlay.hidden || overlay.classList.contains("is-closing")) return;
    const tok = ++closeToken;
    if (activeTrigger) activeTrigger.setAttribute("aria-expanded", "false");
    releaseTrap?.(true);
    releaseTrap = null;
    if (innerWidth >= 720 && !DS.reduced()) {
      overlay.classList.add("is-closing");
      document.dispatchEvent(new CustomEvent("lrdl:side-change"));
      closeTimer = setTimeout(() => {
        if (tok !== closeToken) return;
        overlay.classList.remove("is-closing");
        overlay.hidden = true;
        document.body.classList.remove("cmdk-open");
        document.dispatchEvent(new CustomEvent("lrdl:side-change"));
      }, 340);
    } else {
      overlay.classList.remove("is-closing");
      overlay.hidden = true;
      document.body.classList.remove("cmdk-open");
      document.dispatchEvent(new CustomEvent("lrdl:side-change"));
    }
  };

  const runIndex = (idx) => {
    const cmd = filtered[idx];
    if (!cmd) return;
    close();
    try { cmd.run(); } catch (e) { console.error(e); }
  };

  const open = ({ items = "", placeholder = "Type a command…", trigger = null } = {}) => {
    ++closeToken;
    clearTimeout(closeTimer);
    overlay.classList.remove("is-closing");
    activeTrigger = trigger;
    if (activeTrigger) activeTrigger.setAttribute("aria-expanded", "true");
    allCmds = collectCommands(items);
    input.placeholder = placeholder;
    input.value = "";
    overlay.hidden = false;
    const isDesk = innerWidth >= 720;
    dialog.setAttribute("aria-modal", String(!isDesk));
    document.body.classList.add("cmdk-open");
    document.dispatchEvent(new CustomEvent("lrdl:side-change"));
    renderList("");
    releaseTrap = isDesk ? null : DS.trapFocus(dialog, close);
    input.focus();
  };

  input.addEventListener("input", () => renderList(input.value));
  input.addEventListener("keydown", (e) => {
    if (e.key === "ArrowDown") { e.preventDefault(); setActive(cursor + 1); }
    else if (e.key === "ArrowUp") { e.preventDefault(); setActive(cursor - 1); }
    else if (e.key === "Home") { e.preventDefault(); setActive(0); }
    else if (e.key === "End") { e.preventDefault(); setActive(filtered.length - 1); }
    else if (e.key === "Enter" && cursor >= 0) { e.preventDefault(); runIndex(cursor); }
  });

  listEl.addEventListener("click", (e) => {
    const btn = e.target.closest("[data-cmdk-idx]");
    if (!btn) return;
    runIndex(Number(btn.dataset.cmdkIdx));
  });
  listEl.addEventListener("mousemove", (e) => {
    const btn = e.target.closest("[data-cmdk-idx]");
    if (!btn) return;
    const idx = Number(btn.dataset.cmdkIdx);
    if (idx !== cursor) setActive(idx);
  });

  closeBtn.addEventListener("click", close);
  overlay.addEventListener("click", (e) => { if (e.target === overlay) close(); });

  globalCmdkController = { open, close, isOpen: () => !overlay.hidden };
  return globalCmdkController;
}

function wireCommandPalettes(root) {
  const isMac = /mac|iphone|ipad|ipod/i.test(navigator.platform || navigator.userAgent || "");
  root.querySelectorAll("[data-command-palette]").forEach((wrap) => {
    if (wrap.__cmdk) return;
    wrap.__cmdk = true;

    const key = (wrap.dataset.shortcut || "k").toLowerCase();
    const kbd = wrap.querySelector("[data-cmdk-kbd]");
    if (kbd) kbd.textContent = isMac ? `⌘${key.toUpperCase()}` : `Ctrl ${key.toUpperCase()}`;

    const btn = wrap.querySelector("[data-cmdk-open]");
    const openThis = () => {
      const ctrl = ensureCmdkModal();
      ctrl.open({
        items: wrap.dataset.items || "",
        placeholder: wrap.dataset.placeholder || "Type a command…",
        trigger: btn,
      });
    };

    btn?.addEventListener("click", () => {
      if (DS.flyToBar) DS.flyToBar(btn, openThis);
      else openThis();
    });

    if (!window.__lrdlCmdkKeys) window.__lrdlCmdkKeys = new Set();
    if (!window.__lrdlCmdkKeys.has(key)) {
      window.__lrdlCmdkKeys.add(key);
      window.addEventListener("keydown", (e) => {
        if (!(e.metaKey || e.ctrlKey) || e.altKey || e.shiftKey) return;
        if (e.key.toLowerCase() !== key) return;
        e.preventDefault();
        const ctrl = ensureCmdkModal();
        if (ctrl.isOpen()) ctrl.close();
        else openThis();
      });
    }
  });
}

DS.addWirer((root) => {
  wireWorkbenches(root);
  wirePaletteStudios(root);
  wireMotionStudios(root);
  wireCommandPalettes(root);
});

export { pack, detectViewer, createSampleFile };
