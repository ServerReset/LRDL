/* LRDL v9 — Shared Resources & Primitive UI Builders (DS.res & DS.ui).
   Every resource previously trapped inside a single component lives here once:
   - Icons (39 crisp vector glyphs on 24×24 grid)
   - Illustrated portraits & deterministic hash seed
   - Token-driven SVG artwork generator (replaces demoSvg / artSvg / inline tiles)
   - Canonical palette, stoplight & tone tables
   - OTP celebration word map
   - Shared primitive builders: box(), btn(), badge(), chip(), avatar(), stat()
   - Shared behavior helpers: bindCopy() */

import { esc, safeHref, num, list, pairs, has, uid } from "./helpers.js";
import { DS } from "./runtime.js";

/* ── Canonical Palette & Tone Tables ────────────────────────────────── */
const STOPLIGHT = ["good", "warn", "bad"];
const TONES = ["c1", "c2", "c3", "c4", "c5"];
const LEGACY_TONES = ["sun", "mint", "sky", "rust", "plum"];
const TONE_VAR = {
  good: "var(--good)", ok: "var(--good)", success: "var(--good)", mint: "var(--good)",
  warn: "var(--warn)", warning: "var(--warn)", sun: "var(--warn)",
  bad: "var(--bad)", danger: "var(--bad)", error: "var(--bad)",
  c1: "var(--c1)", sky: "var(--c1)",
  c2: "var(--c2)", rust: "var(--c2)",
  c3: "var(--c3)", plum: "var(--c3)",
  c4: "var(--c4)", pink: "var(--c4)",
  c5: "var(--c5)", teal: "var(--c5)",
  paper: "var(--paper)", white: "var(--white)", ink: "var(--ink)",
};
const PALETTES = [
  ["default", "Cream Pop", "var(--c2)"],
  ["arcade", "Arcade", "var(--c1)"],
  ["citrus", "Citrus", "var(--warn)"],
  ["reef", "Reef", "var(--c5)"],
  ["candy", "Candy", "var(--c4)"],
];
const OTP_WORDS = {
  3: "YAY",
  4: "GOOD",
  5: "GREAT",
  6: "SUPERB",
  7: "AWESOME",
  8: "SPLENDID",
};
const OTP_BAD_WORDS = {
  3: "BAD",
  4: "NOPE",
  5: "WRONG",
  6: "DENIED",
  7: "INVALID",
  8: "MISMATCH",
};

const toneVar = (name, fallback = "var(--c1)") => TONE_VAR[String(name || "").toLowerCase()] || fallback;
const toneOf = (i, pool = LEGACY_TONES) => pool[Math.abs(Number(i) || 0) % pool.length];

const TONE_GLYPHS = {
  rust: "!", bad: "!", danger: "!", error: "!",
  mint: "✓", good: "✓", ok: "✓", success: "✓",
  sun: "★", warn: "★", warning: "★",
  sky: "i", c1: "i", info: "i",
};
const toneGlyph = (tone) => TONE_GLYPHS[String(tone || "").toLowerCase()] || "i";

/* ── Deterministic Hash Helper ──────────────────────────────────────── */
const hash = (str = "") => {
  let h = 0;
  const s = String(str);
  for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) | 0;
  return Math.abs(h);
};

/* ── Shared Inline SVG Icon Library (stroke=currentColor, 24×24) ────── */
const ICONS = {
  home: '<path d="M3 10.5 12 3l9 7.5"/><path d="M5 9.5V20h14V9.5"/>',
  user: '<circle cx="12" cy="8" r="4"/><path d="M4 20c1.8-4 14.2-4 16 0"/>',
  users: '<circle cx="9" cy="8" r="3.5"/><path d="M2.5 19.5c1.5-3.4 11.5-3.4 13 0"/><circle cx="17" cy="9" r="2.8"/><path d="M16 14.5c2.4.4 4.2 1.8 5.2 4.2"/>',
  heart: '<path d="M12 20.5S4 15.2 4 9.2A4.4 4.4 0 0 1 12 6.6a4.4 4.4 0 0 1 8 2.6c0 6-8 11.3-8 11.3Z"/>',
  star: '<path d="m12 3 2.8 5.7 6.2.9-4.5 4.4 1.1 6.2L12 17.3 6.4 20.2l1.1-6.2L3 9.6l6.2-.9Z"/>',
  check: '<path d="m5 12.5 4.5 4.5L19 7.5"/>',
  x: '<path d="M6 6l12 12M18 6 6 18"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  minus: '<path d="M5 12h14"/>',
  search: '<circle cx="11" cy="11" r="6.5"/><path d="m16 16 4.5 4.5"/>',
  settings: '<circle cx="12" cy="12" r="3.2"/><path d="M12 3v2.4M12 18.6V21M3 12h2.4M18.6 12H21M5.6 5.6l1.7 1.7M16.7 16.7l1.7 1.7M18.4 5.6l-1.7 1.7M7.3 16.7l-1.7 1.7"/>',
  bell: '<path d="M6 16V10a6 6 0 1 1 12 0v6l2 2H4Z"/><path d="M9.5 18a2.5 2.5 0 0 0 5 0"/>',
  mail: '<rect x="3" y="5" width="18" height="14" rx="2.5"/><path d="m3.5 6.5 8.5 6.5 8.5-6.5"/>',
  send: '<path d="m21 3-9.5 9.5M21 3l-6.5 18-3-8.5L3 9.5Z"/>',
  lock: '<rect x="5" y="10.5" width="14" height="10" rx="2.5"/><path d="M8 10.5V7.5a4 4 0 0 1 8 0v3"/>',
  unlock: '<rect x="5" y="10.5" width="14" height="10" rx="2.5"/><path d="M8 10.5V7.5a4 4 0 0 1 7.6-1.6"/>',
  shield: '<path d="M12 3 5 6v6c0 4.5 3.1 7.7 7 9 3.9-1.3 7-4.5 7-9V6Z"/><path d="m9 12 2.2 2.2L15.5 10"/>',
  camera: '<path d="M4 8.5h3.2L9 6h6l1.8 2.5H20a1.5 1.5 0 0 1 1.5 1.5v8.5A1.5 1.5 0 0 1 20 20H4a1.5 1.5 0 0 1-1.5-1.5V10A1.5 1.5 0 0 1 4 8.5Z"/><circle cx="12" cy="14" r="3.4"/>',
  image: '<rect x="3" y="4.5" width="18" height="15" rx="2.5"/><circle cx="8.5" cy="9.5" r="1.8"/><path d="m4.5 17 5-5 4 4 2.5-2.5 3.5 3.5"/>',
  video: '<rect x="3" y="6" width="13" height="12" rx="2.5"/><path d="m16 10 5-3v10l-5-3Z"/>',
  music: '<path d="M9 17.5V6l11-2v11.5"/><circle cx="6.5" cy="17.5" r="2.5"/><circle cx="17.5" cy="15.5" r="2.5"/>',
  pin: '<path d="M12 21s7-6.2 7-11.5a7 7 0 1 0-14 0C5 14.8 12 21 12 21Z"/><circle cx="12" cy="9.5" r="2.5"/>',
  calendar: '<rect x="3.5" y="5" width="17" height="15.5" rx="2.5"/><path d="M3.5 9.5h17M8 3v4M16 3v4"/>',
  clock: '<circle cx="12" cy="12" r="8.5"/><path d="M12 7v5.2l3.4 2"/>',
  link: '<path d="M10 14a4.5 4.5 0 0 1 0-6.4l2.2-2.2a4.5 4.5 0 1 1 6.4 6.4l-1.3 1.3"/><path d="M14 10a4.5 4.5 0 0 1 0 6.4l-2.2 2.2a4.5 4.5 0 0 1-6.4-6.4l1.3-1.3"/>',
  share: '<circle cx="18" cy="5.5" r="2.5"/><circle cx="6" cy="12" r="2.5"/><circle cx="18" cy="18.5" r="2.5"/><path d="m8.2 10.8 7.6-4.1M8.2 13.2l7.6 4.1"/>',
  download: '<path d="M12 4v11M7.5 11.5 12 16l4.5-4.5M4.5 19.5h15"/>',
  upload: '<path d="M12 16V5M7.5 8.5 12 4l4.5 4.5M4.5 19.5h15"/>',
  bookmark: '<path d="M6.5 4h11v16.5L12 16.5l-5.5 4Z"/>',
  bolt: '<path d="M13 2.5 5 13h6l-1 8.5L19 11h-6Z"/>',
  sparkles: '<path d="m12 3 1.8 4.7L18.5 9.5l-4.7 1.8L12 16l-1.8-4.7L5.5 9.5l4.7-1.8Z"/><path d="m19 15.5.9 2.1 2.1.9-2.1.9-.9 2.1-.9-2.1-2.1-.9 2.1-.9Z"/>',
  menu: '<path d="M4 7h16M4 12h16M4 17h16"/>',
  "arrow-right": '<path d="M5 12h14m-5.5-5.5L19 12l-5.5 5.5"/>',
  edit: '<path d="m4 20 4.5-1 10-10a2.1 2.1 0 0 0-3-3l-10 10Z"/>',
  trash: '<path d="M4.5 6.5h15M9.5 6.5V4.5h5v2M7 6.5l1 13h8l1-13"/>',
  copy: '<rect x="9" y="9" width="11" height="11" rx="2"/><path d="M5 15H4.5A1.5 1.5 0 0 1 3 13.5v-9A1.5 1.5 0 0 1 4.5 3h9A1.5 1.5 0 0 1 15 4.5V5"/>',
  code: '<path d="m8.5 7-5 5 5 5M15.5 7l5 5-5 5M13.5 4.5l-3 15"/>',
  globe: '<circle cx="12" cy="12" r="8.5"/><ellipse cx="12" cy="12" rx="3.8" ry="8.5"/><path d="M3.8 9.2h16.4M3.8 14.8h16.4"/>',
  chat: '<path d="M4.5 5.5h15v10.5H10l-4.5 3.5v-3.5h-1Z"/>',
  verified: '<path d="m12 3 2.5 1.8 3.1.2 1.1 2.9 2.3 2-.8 3 .8 3-2.3 2-1.1 2.9-3.1.2L12 22l-2.5-1.8-3.1-.2-1.1-2.9-2.3-2 .8-3-.8-3 2.3-2 1.1-2.9 3.1-.2Z"/><path d="m8.8 12.4 2.2 2.2 4.4-4.6"/>',
};

const icon = (name, size = 20, cls = "lrdl-ico-svg") => {
  const path = ICONS[name] || ICONS.sparkles;
  return `<svg class="${esc(cls)}" viewBox="0 0 24 24" width="${size}" height="${size}" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${path}</svg>`;
};

/* ── Shared Illustrated Portrait Generator (offline, palette-backed) ── */
const PERSON_PRESETS = [
  { bg: "var(--sun)", skin: "#f4c9a3", hair: "#2b1c12", shirt: "var(--rust)", style: "bob", glasses: false },
  { bg: "var(--sky)", skin: "#8d5524", hair: "#1a1410", shirt: "var(--mint)", style: "afro", glasses: true },
  { bg: "var(--mint)", skin: "#e0ac69", hair: "#3d2314", shirt: "var(--plum)", style: "short", glasses: false },
  { bg: "var(--rust)", skin: "#f1d3bd", hair: "#b55228", shirt: "var(--sun)", style: "bun", glasses: true },
  { bg: "var(--plum)", skin: "#c68642", hair: "#18140f", shirt: "var(--sky)", style: "cap", glasses: false },
  { bg: "var(--tint-sun)", skin: "#613618", hair: "#18140f", shirt: "var(--rust)", style: "curly", glasses: false },
];

const portrait = (seed = 0, name = "Person") => {
  const p = PERSON_PRESETS[Math.abs(seed) % PERSON_PRESETS.length];
  let hairBack = "";
  let hairFront = "";
  if (p.style === "bob") {
    hairBack = `<path d="M22 46c0-17 12-28 28-28s28 11 28 28v22H22Z" fill="${p.hair}" stroke="var(--ink)" stroke-width="3"/>`;
    hairFront = `<path d="M28 40c6-12 38-12 44 0-6-4-12-5-22-5s-16 1-22 5Z" fill="${p.hair}"/>`;
  } else if (p.style === "afro") {
    hairBack = `<circle cx="50" cy="39" r="27" fill="${p.hair}" stroke="var(--ink)" stroke-width="3"/>`;
  } else if (p.style === "bun") {
    hairBack = `<circle cx="50" cy="18" r="10" fill="${p.hair}" stroke="var(--ink)" stroke-width="3"/><path d="M28 44c0-15 10-25 22-25s22 10 22 25Z" fill="${p.hair}" stroke="var(--ink)" stroke-width="3"/>`;
    hairFront = `<path d="M29 40c7-11 35-11 42 0-9-5-33-5-42 0Z" fill="${p.hair}"/>`;
  } else if (p.style === "cap") {
    hairFront = `<path d="M27 36c0-13 10-21 23-21s23 8 23 21Z" fill="var(--sun)" stroke="var(--ink)" stroke-width="3"/><path d="M23 36h56v5c0 2-2 3-4 3H27c-2 0-4-1-4-3Z" fill="var(--sun)" stroke="var(--ink)" stroke-width="3"/>`;
  } else if (p.style === "curly") {
    hairBack = `<circle cx="31" cy="32" r="10" fill="${p.hair}"/><circle cx="50" cy="23" r="12" fill="${p.hair}"/><circle cx="69" cy="32" r="10" fill="${p.hair}"/><circle cx="29" cy="44" r="8" fill="${p.hair}"/><circle cx="71" cy="44" r="8" fill="${p.hair}"/>`;
  } else {
    hairFront = `<path d="M29 41c0-14 9-23 21-23s21 9 21 23c-4-7-10-10-21-10s-17 3-21 10Z" fill="${p.hair}" stroke="var(--ink)" stroke-width="2.5"/>`;
  }
  const glasses = p.glasses
    ? `<g fill="none" stroke="var(--ink)" stroke-width="2.6"><circle cx="41" cy="46" r="6"/><circle cx="59" cy="46" r="6"/><path d="M47 46h6"/></g>`
    : "";
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100" role="img" aria-label="${esc(name)}"><rect width="100" height="100" fill="${p.bg}"/><circle cx="82" cy="18" r="12" fill="var(--white)" opacity=".28"/>${hairBack}<path d="M16 100c3-20 17-30 34-30s31 10 34 30Z" fill="${p.shirt}" stroke="var(--ink)" stroke-width="3"/><rect x="43" y="61" width="14" height="14" rx="4" fill="${p.skin}" stroke="var(--ink)" stroke-width="2.5"/><circle cx="50" cy="45" r="20" fill="${p.skin}" stroke="var(--ink)" stroke-width="3"/><circle cx="42" cy="46" r="2.6" fill="var(--ink)"/><circle cx="58" cy="46" r="2.6" fill="var(--ink)"/>${glasses}<path d="M43 55c2.2 3.2 11.8 3.2 14 0" fill="none" stroke="var(--ink)" stroke-width="2.6" stroke-linecap="round"/>${hairFront}</svg>`;
};

/* ── Shared Token-Driven SVG Artwork Generator ──────────────────────── */
const art = (label, opts = {}) => {
  const variant = opts.variant || "card";
  const a = opts.a || "var(--c2)";
  const b = opts.b || "var(--warn)";
  const c = opts.c || "var(--c1)";
  if (variant === "wide") {
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 640 360" role="img" aria-label="${esc(label)}"><rect width="640" height="360" fill="${a}"/><circle cx="470" cy="112" r="54" fill="${b}" stroke="var(--ink)" stroke-width="4"/><path d="M36 320 C130 140 280 140 360 320 Z" fill="${c}" stroke="var(--ink)" stroke-width="4"/><path d="M250 320 C330 190 500 190 595 320 Z" fill="var(--good)" stroke="var(--ink)" stroke-width="4"/><text x="30" y="48" fill="var(--on-bright)" font-family="sans-serif" font-weight="800" font-size="24">${esc(label)}</text></svg>`;
  }
  if (variant === "tile") {
    const i = Number(opts.index || 0);
    const fg = a === "var(--plum)" || a === "var(--rust)" ? "var(--on-bright)" : "var(--ink)";
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 320 220" role="img" aria-label="${esc(label)}"><rect width="320" height="220" fill="${a}"/><circle cx="${70 + (i * 41) % 180}" cy="${68 + (i * 19) % 50}" r="${34 + (i % 3) * 8}" fill="var(--white)" opacity=".32" stroke="var(--ink)" stroke-width="3"/><path d="M0 170 Q90 ${110 + (i % 3) * 20} 180 165 T320 155 V220 H0Z" fill="var(--ink)" opacity=".18"/><text x="18" y="200" fill="${fg}" font-family="sans-serif" font-weight="900" font-size="18">${esc(label)}</text></svg>`;
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 320 200" role="img" aria-label="${esc(label)}"><rect width="320" height="200" fill="${a}"/><rect x="28" y="34" width="120" height="120" rx="22" fill="${b}" stroke="var(--ink)" stroke-width="4" transform="rotate(-6 88 94)"/><circle cx="230" cy="110" r="46" fill="var(--paper)" stroke="var(--ink)" stroke-width="4"/><text x="20" y="182" fill="var(--ink)" font-family="sans-serif" font-weight="900" font-size="16">${esc(label)}</text></svg>`;
};

const artCard = (label, a, b) => art(label, { variant: "card", a, b });
const artWide = (label, a = "var(--rust)", b = "var(--sun)", c = "var(--sky)") => art(label, { variant: "wide", a, b, c });

/* Genuine ISO/IEC 18004 byte-mode QR Code SVG encoder (Versions 1–6, ECC-L, zero deps).
   Produces crisp, phone-scannable single-path SVGs with a 4-module quiet zone. */
const QR_GF_EXP = new Uint8Array(512);
const QR_GF_LOG = new Uint8Array(256);
{
  let x = 1;
  for (let i = 0; i < 255; i++) {
    QR_GF_EXP[i] = x;
    QR_GF_LOG[x] = i;
    x = (x << 1) ^ (x & 0x80 ? 0x11d : 0);
  }
  for (let i = 255; i < 512; i++) QR_GF_EXP[i] = QR_GF_EXP[i - 255];
}
/* Version specs for ECC-L: [version, dataCodewords, ecPerBlock, blocks, alignCoords] */
const QR_VERSIONS = [
  [1, 19, 7, 1, []],
  [2, 34, 10, 1, [6, 18]],
  [3, 55, 15, 1, [6, 22]],
  [4, 80, 20, 1, [6, 26]],
  [5, 108, 26, 1, [6, 30]],
  [6, 136, 18, 2, [6, 34]],
];
const qrRsEncode = (data, ecLen) => {
  let gen = [1];
  for (let i = 0; i < ecLen; i++) {
    const next = new Array(gen.length + 1).fill(0);
    const root = QR_GF_EXP[i];
    for (let j = 0; j < gen.length; j++) {
      next[j] ^= gen[j];
      if (gen[j]) next[j + 1] ^= QR_GF_EXP[QR_GF_LOG[gen[j]] + QR_GF_LOG[root]];
    }
    gen = next;
  }
  const rem = new Uint8Array(ecLen);
  for (let i = 0; i < data.length; i++) {
    const f = data[i] ^ rem[0];
    rem.copyWithin(0, 1);
    rem[ecLen - 1] = 0;
    if (f) {
      const lf = QR_GF_LOG[f];
      for (let j = 0; j < ecLen; j++) rem[j] ^= QR_GF_EXP[QR_GF_LOG[gen[j + 1]] + lf];
    }
  }
  return rem;
};
const qrEncodeMatrix = (text) => {
  const bytes = typeof TextEncoder !== "undefined"
    ? new TextEncoder().encode(String(text || "https://lordreset.duckdns.org/"))
    : Uint8Array.from(String(text || "https://lordreset.duckdns.org/"), (c) => c.charCodeAt(0) & 0xff);
  const spec = QR_VERSIONS.find(([, dc]) => bytes.length + 2 <= dc) || QR_VERSIONS[QR_VERSIONS.length - 1];
  const [ver, totalData, ecPerBlock, numBlocks, align] = spec;
  const payload = bytes.length + 2 <= totalData ? bytes : bytes.slice(0, totalData - 2);
  /* Build bit buffer: mode 0100 (byte) + 8-bit length + payload + terminator + 0xEC/0x11 pad */
  const bits = [];
  const pushBits = (val, len) => { for (let i = len - 1; i >= 0; i--) bits.push((val >> i) & 1); };
  pushBits(0b0100, 4);
  pushBits(payload.length, 8);
  for (const b of payload) pushBits(b, 8);
  const capBits = totalData * 8;
  for (let i = 0; i < 4 && bits.length < capBits; i++) bits.push(0);
  while (bits.length % 8) bits.push(0);
  const dataCw = [];
  for (let i = 0; i < bits.length; i += 8) {
    let v = 0;
    for (let j = 0; j < 8; j++) v = (v << 1) | bits[i + j];
    dataCw.push(v);
  }
  for (let p = 0; dataCw.length < totalData; p++) dataCw.push(p % 2 === 0 ? 0xec : 0x11);
  /* Split blocks, compute RS ECC, interleave */
  const blkLen = totalData / numBlocks;
  const dataBlks = [];
  const ecBlks = [];
  for (let b = 0; b < numBlocks; b++) {
    const slice = dataCw.slice(b * blkLen, (b + 1) * blkLen);
    dataBlks.push(slice);
    ecBlks.push(qrRsEncode(slice, ecPerBlock));
  }
  const codewords = [];
  for (let i = 0; i < blkLen; i++) for (let b = 0; b < numBlocks; b++) codewords.push(dataBlks[b][i]);
  for (let i = 0; i < ecPerBlock; i++) for (let b = 0; b < numBlocks; b++) codewords.push(ecBlks[b][i]);
  /* Build module matrix + function mask */
  const N = 17 + 4 * ver;
  const mod = Array.from({ length: N }, () => new Uint8Array(N));
  const fn = Array.from({ length: N }, () => new Uint8Array(N));
  const setFn = (r, c, v) => { if (r >= 0 && r < N && c >= 0 && c < N) { mod[r][c] = v ? 1 : 0; fn[r][c] = 1; } };
  const drawFinder = (r0, c0) => {
    for (let dr = -1; dr <= 7; dr++) {
      for (let dc = -1; dc <= 7; dc++) {
        const on = dr >= 0 && dr <= 6 && dc >= 0 && dc <= 6 &&
          (dr === 0 || dr === 6 || dc === 0 || dc === 6 || (dr >= 2 && dr <= 4 && dc >= 2 && dc <= 4));
        setFn(r0 + dr, c0 + dc, on);
      }
    }
  };
  drawFinder(0, 0);
  drawFinder(0, N - 7);
  drawFinder(N - 7, 0);
  for (const r of align) {
    for (const c of align) {
      if (fn[r][c]) continue;
      for (let dr = -2; dr <= 2; dr++) {
        for (let dc = -2; dc <= 2; dc++) {
          setFn(r + dr, c + dc, Math.max(Math.abs(dr), Math.abs(dc)) !== 1);
        }
      }
    }
  }
  for (let i = 8; i < N - 8; i++) { setFn(6, i, i % 2 === 0); setFn(i, 6, i % 2 === 0); }
  setFn(4 * ver + 9, 8, 1);
  for (let i = 0; i < 9; i++) { if (i !== 6) { fn[8][i] = 1; fn[i][8] = 1; } }
  for (let i = N - 8; i < N; i++) fn[8][i] = 1;
  for (let i = N - 7; i < N; i++) fn[i][8] = 1;
  /* Zigzag data placement */
  let bitIdx = 0;
  const totalBits = codewords.length * 8;
  for (let right = N - 1; right >= 1; right -= 2) {
    if (right === 6) right = 5;
    const upward = (((N - 1 - right) >> 1) % 2) === 0;
    for (let step = 0; step < N; step++) {
      const r = upward ? N - 1 - step : step;
      for (let dx = 0; dx < 2; dx++) {
        const c = right - dx;
        if (fn[r][c]) continue;
        const bit = bitIdx < totalBits ? ((codewords[bitIdx >> 3] >> (7 - (bitIdx & 7))) & 1) : 0;
        mod[r][c] = bit;
        bitIdx++;
      }
    }
  }
  /* Pick best mask (0..7) by balance + consecutive-run penalty */
  const maskFn = [
    (r, c) => (r + c) % 2 === 0,
    (r) => r % 2 === 0,
    (_, c) => c % 3 === 0,
    (r, c) => (r + c) % 3 === 0,
    (r, c) => ((r >> 1) + Math.floor(c / 3)) % 2 === 0,
    (r, c) => ((r * c) % 2) + ((r * c) % 3) === 0,
    (r, c) => (((r * c) % 2) + ((r * c) % 3)) % 2 === 0,
    (r, c) => (((r + c) % 2) + ((r * c) % 3)) % 2 === 0,
  ];
  let bestMask = 0;
  let bestScore = Infinity;
  for (let m = 0; m < 8; m++) {
    let dark = 0;
    let pen = 0;
    for (let r = 0; r < N; r++) {
      let run = 1;
      let prev = mod[r][0] ^ (!fn[r][0] && maskFn[m](r, 0) ? 1 : 0);
      dark += prev;
      for (let c = 1; c < N; c++) {
        const v = mod[r][c] ^ (!fn[r][c] && maskFn[m](r, c) ? 1 : 0);
        dark += v;
        if (v === prev) { run++; if (run === 5) pen += 3; else if (run > 5) pen += 1; }
        else { run = 1; prev = v; }
      }
    }
    const pct = Math.abs((dark * 100) / (N * N) - 50);
    pen += Math.floor(pct / 5) * 10;
    if (pen < bestScore) { bestScore = pen; bestMask = m; }
  }
  for (let r = 0; r < N; r++) {
    for (let c = 0; c < N; c++) {
      if (!fn[r][c] && maskFn[bestMask](r, c)) mod[r][c] ^= 1;
    }
  }
  /* Format info: ECC-L (01) + 3-bit mask -> BCH(15,5) ^ 0x5412 */
  const fmtData = (0b01 << 3) | bestMask;
  let fmt = fmtData << 10;
  for (let i = 14; i >= 10; i--) if ((fmt >> i) & 1) fmt ^= 0x537 << (i - 10);
  const fmtBits = ((fmtData << 10) | fmt) ^ 0x5412;
  const fBit = (i) => (fmtBits >> i) & 1;
  const c1 = [[8,0],[8,1],[8,2],[8,3],[8,4],[8,5],[8,7],[8,8],[7,8],[5,8],[4,8],[3,8],[2,8],[1,8],[0,8]];
  c1.forEach(([r, c], idx) => { mod[r][c] = fBit(14 - idx); });
  for (let i = 0; i < 7; i++) mod[N - 1 - i][8] = fBit(14 - i);
  for (let i = 0; i < 8; i++) mod[8][N - 8 + i] = fBit(7 - i);
  return { N, mod };
};

const qrSvg = (opts = {}) => {
  const o = typeof opts === "string" ? { data: opts } : (opts || {});
  const data = String(o.data || o.url || o.text || "https://lordreset.duckdns.org/");
  const { N, mod } = qrEncodeMatrix(data);
  const q = 4;
  const parts = [];
  for (let r = 0; r < N; r++) {
    let c = 0;
    while (c < N) {
      if (!mod[r][c]) { c++; continue; }
      const start = c;
      while (c < N && mod[r][c]) c++;
      parts.push(`M${start + q} ${r + q}h${c - start}v1h-${c - start}z`);
    }
  }
  const size = N + q * 2;
  const cls = o.cls ? ` ${o.cls}` : "";
  return `<svg viewBox="0 0 ${size} ${size}" class="qr-svg${cls}" shape-rendering="crispEdges" role="img" aria-label="${esc(o.label || `QR code for ${data}`)}"><rect width="100%" height="100%" fill="#ffffff"/><path d="${parts.join("")}" fill="#111111"/></svg>`;
};

/* Shared starburst polygon points calculator */
const starburstPoints = (spikes = 14, rOut = 48, rIn = 35) => {
  const pts = [];
  for (let i = 0; i < spikes * 2; i++) {
    const r = i % 2 === 0 ? rOut : rIn;
    const a = (i * Math.PI) / spikes;
    pts.push(`${(50 + r * Math.cos(a)).toFixed(1)},${(50 + r * Math.sin(a)).toFixed(1)}`);
  }
  return pts.join(" ");
};

/* Offline vector sparkline SVG generator */
const sparkline = (ptsRaw = "20|38|32|56|48|74|68|92", width = 120, height = 42, opts = {}) => {
  const pts = (Array.isArray(ptsRaw) ? ptsRaw : String(ptsRaw).split(/[|;,]/)).map((x) => Math.max(0, parseFloat(x) || 0));
  const max = Math.max(1, ...pts);
  const pad = opts.pad ?? 4;
  const h = opts.h ?? (height - pad * 2 - (height === 42 ? 2 : 0));
  const poly = pts.map((v, i) => `${((i / Math.max(1, pts.length - 1)) * width).toFixed(1)},${(height - pad - (v / max) * h).toFixed(1)}`).join(" ");
  return `<svg class="mt-spark${opts.cls ? " " + opts.cls : ""}" viewBox="0 0 ${width} ${height}" aria-hidden="true"><polyline points="${poly}" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
};

/* Offline map preview SVG generator */
const map = (label = "Map preview", opts = {}) =>
  `<svg viewBox="0 0 320 140" class="mc-svg${opts.cls ? " " + opts.cls : ""}" role="img" aria-label="${esc(label)}"><rect width="320" height="140" fill="var(--tint-mint)"/><path d="M0 40 L320 55 M0 95 L320 82 M85 0 L72 140 M180 0 L195 140 M260 0 L250 140" stroke="var(--white)" stroke-width="10"/><path d="M0 40 L320 55 M0 95 L320 82 M85 0 L72 140 M180 0 L195 140 M260 0 L250 140" stroke="var(--ink)" stroke-width="1" opacity="0.2"/><circle cx="160" cy="70" r="20" fill="var(--rust)" opacity="0.28" class="mc-pulse"/><circle cx="160" cy="70" r="9" fill="var(--rust)" stroke="var(--ink)" stroke-width="2.5"/></svg>`;

/* Starburst geometric component generator */
const starburst = (label = "POW!", opts = {}) => {
  const tone = opts.tone || "rust";
  const sub = opts.sub || "";
  const pts = starburstPoints(14, 48, 35);
  const pin = opts.pin || opts.at || "";
  const pinAttr = pin ? ` data-pin="${esc(DS.res?.normalizePin ? DS.res.normalizePin(pin) : pin)}"` : "";
  const sizeAttr = ["xs", "sm", "md", "lg"].includes(opts.size) ? ` data-size="${esc(opts.size)}"` : "";
  const ovAttr = opts.overlap ? ' data-overlap="true"' : "";
  const styleAttr = opts.tilt ? ` style="--tilt:${esc(opts.tilt)}"` : "";
  const aria = sub ? `${label} ${sub}` : label;
  return `<button type="button" class="lrdl-starburst${opts.cls ? " " + opts.cls : ""}" data-sb data-tone="${esc(tone)}"${pinAttr}${sizeAttr}${ovAttr}${styleAttr} aria-label="${esc(opts.aria || aria)}"><svg viewBox="0 0 100 100" aria-hidden="true"><polygon points="${pts}" stroke="var(--ink)" stroke-width="3.2" stroke-linejoin="round"/></svg><span class="sb-text"><b>${esc(label)}</b>${sub ? `<small>${esc(sub)}</small>` : ""}</span></button>`;
};

/* Offline vector chart SVG generator */
const chartSvg = (variant = "bar", itemsRaw = "Mon:42;Tue:68;Wed:54;Thu:86;Fri:74;Sat:92", opts = {}) => {
  const items = (Array.isArray(itemsRaw) ? itemsRaw : String(itemsRaw).split(";"))
    .map((s) => (typeof s === "string" ? s.trim() : s)).filter(Boolean)
    .map((it, i) => {
      if (typeof it === "object" && it !== null) return { label: it.label || `#${i + 1}`, val: Number(it.val || 0), color: it.color || toneVar(toneOf(i)) };
      const [l, v] = String(it).split(":");
      return { label: (l || `#${i + 1}`).trim(), val: Math.max(0, parseFloat(v) || 0), color: toneVar(toneOf(i)) };
    });
  const max = Math.max(1, ...items.map((d) => d.val));
  const total = Math.max(1, items.reduce((a, b) => a + b.val, 0));
  if (variant === "bar") {
    const bw = 280 / items.length;
    const bars = items.map((d, i) => {
      const h = (d.val / max) * 112;
      const x = 20 + i * bw + bw * 0.16;
      const w = bw * 0.68;
      return `<rect class="ch-bar" x="${x.toFixed(1)}" y="${(132 - h).toFixed(1)}" width="${w.toFixed(1)}" height="${h.toFixed(1)}" rx="6" fill="${d.color}" stroke="var(--ink)" stroke-width="2.2"><title>${esc(d.label)}: ${d.val}</title></rect><text x="${(x + w / 2).toFixed(1)}" y="150" text-anchor="middle" font-size="11" font-weight="700" fill="currentColor">${esc(d.label)}</text>`;
    }).join("");
    return `<svg viewBox="0 0 320 160" class="lrdl-chart-svg" role="img" aria-label="${esc(opts.title || "Bar chart")}">${bars}</svg>`;
  }
  if (variant === "line" || variant === "area") {
    const pts = items.map((d, i) => {
      const x = 20 + (i / Math.max(1, items.length - 1)) * 280;
      const y = 128 - (d.val / max) * 104;
      return [x, y, d];
    });
    const poly = pts.map(([x, y]) => `${x.toFixed(1)},${y.toFixed(1)}`).join(" ");
    const fillPath = variant === "area"
      ? `<polygon points="20,132 ${poly} 300,132" fill="${toneVar(opts.tone || "sky")}" opacity="0.45"/>`
      : "";
    const dots = pts.map(([x, y, d]) => `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="5" fill="${toneVar(opts.tone || "sun")}" stroke="var(--ink)" stroke-width="2"><title>${esc(d.label)}: ${d.val}</title></circle><text x="${x.toFixed(1)}" y="150" text-anchor="middle" font-size="11" font-weight="700" fill="currentColor">${esc(d.label)}</text>`).join("");
    return `<svg viewBox="0 0 320 160" class="lrdl-chart-svg" role="img" aria-label="${esc(opts.title || "Line chart")}">${fillPath}<polyline points="${poly}" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>${dots}</svg>`;
  }
  let acc = 0;
  const r = 50, circ = 2 * Math.PI * r;
  const segs = items.map((d) => {
    const len = (d.val / total) * circ;
    const dash = `<circle cx="80" cy="80" r="${r}" fill="none" stroke="${d.color}" stroke-width="24" stroke-dasharray="${len.toFixed(2)} ${circ.toFixed(2)}" stroke-dashoffset="${(-acc).toFixed(2)}"><title>${esc(d.label)}: ${d.val}</title></circle>`;
    acc += len;
    return dash;
  }).join("");
  const legend = items.map((d) => `<span><i style="background:${d.color}"></i>${esc(d.label)} <b>${Math.round((d.val / total) * 100)}%</b></span>`).join("");
  return `<div class="ch-donut-wrap"><svg viewBox="0 0 160 160" class="lrdl-chart-donut" role="img" aria-label="${esc(opts.title || "Donut chart")}">${segs}<circle cx="80" cy="80" r="38" fill="var(--white)" stroke="var(--ink)" stroke-width="2"/><text x="80" y="85" text-anchor="middle" font-size="16" font-weight="900" fill="currentColor">${total}</text></svg><div class="ch-legend">${legend}</div></div>`;
};

/* Canonical MM:SS time string formatter */
const formatTime = (totalSec = 0) => {
  const s = Math.max(0, Math.floor(Number(totalSec) || 0));
  return `${String(Math.floor(s / 60)).padStart(2, "0")}:${String(s % 60).padStart(2, "0")}`;
};

/* Canonical countdown time unit splitter */
const splitTime = (totalSec = 0) => {
  const secs = Math.max(0, Math.floor(Number(totalSec) || 0));
  return {
    d: String(Math.floor(secs / 86400)).padStart(2, "0"),
    h: String(Math.floor((secs % 86400) / 3600)).padStart(2, "0"),
    m: String(Math.floor((secs % 3600) / 60)).padStart(2, "0"),
    s: String(secs % 60).padStart(2, "0"),
  };
};

/* Canonical status-to-tone resolver */
const statusTone = (status = "") => {
  const s = String(status || "").toLowerCase();
  if (["active", "paid", "ok", "good", "done", "operational"].includes(s)) return "mint";
  if (["review", "due", "warn", "warning", "degraded"].includes(s)) return "sun";
  if (["paused", "danger", "error", "bad", "down"].includes(s)) return "rust";
  return "sun";
};

/* Canonical uptime bar strip generator */
const uptimeStrip = (status = "ok", count = 14) =>
  Array.from({ length: count }, (_, i) => {
    const cls = status === "warn" && i === 11 ? "is-warn" : "is-ok";
    return `<i class="${cls}" aria-hidden="true"></i>`;
  }).join("");

/* ── Shared Primitive UI Builders (DS.ui) ───────────────────────────── */
const box = (o = {}, def = {}) =>
  `class="lrdl-box${def.cls ? " " + def.cls : ""}${o.cls ? " " + o.cls : ""}" ${DS.component.surfaceAttrs(o, def)}`;

const btn = (label, opts = {}) => {
  const tag = opts.href ? "a" : "button";
  const pin = opts.pin || opts.at || "";
  const pinAttr = pin ? ` data-pin="${esc(DS.res?.normalizePin ? DS.res.normalizePin(pin) : pin)}"` : "";
  const styleAttr = opts.tilt ? ` style="--tilt:${esc(opts.tilt)}"` : "";
  const fxAttr = opts.kind === "confetti" ? ' data-fx="confetti"' : opts.kind === "sparkle" ? ' data-fx="sparkle"' : opts.kind === "jello" ? " data-jello" : opts.kind === "magnetic" ? " data-magnetic" : "";
  const attrs = [
    `class="btn${opts.cls ? " " + opts.cls : ""}"`,
    opts.href ? `href="${esc(safeHref(opts.href))}"` : `type="${esc(opts.type || "button")}"`,
    opts.kind ? `data-kind="${esc(opts.kind)}"` : "",
    opts.tone ? `data-tone="${esc(opts.tone)}"` : "",
    opts.size ? `data-size="${esc(opts.size)}"` : "",
    pinAttr,
    styleAttr,
    fxAttr,
    opts.extra || "",
    opts.aria ? `aria-label="${esc(opts.aria)}"` : "",
  ].filter(Boolean).join(" ");
  const ico = opts.icon ? icon(opts.icon, opts.size === "sm" ? 14 : 16) : "";
  const inner = opts.raw ? label : esc(label);
  return `<${tag} ${attrs}>${ico}${inner}</${tag}>`;
};

const badge = (label, opts = {}) => {
  const tag = opts.href ? "a" : (opts.tag || "span");
  const v = opts.version || opts.variant || opts.defaultVersion || "pill";
  const tone = opts.tone ? ` data-tone="${esc(opts.tone)}"` : "";
  const fill = opts.fill ? ` data-fill="${esc(opts.fill)}"` : "";
  const href = opts.href ? ` href="${esc(safeHref(opts.href))}"` : "";
  const type = tag === "button" ? ` type="${esc(opts.type || "button")}"` : "";
  const pin = opts.pin || opts.at || "";
  const pinAttr = pin ? ` data-pin="${esc(DS.res?.normalizePin ? DS.res.normalizePin(pin) : pin)}"` : "";
  const sizeAttr = opts.size ? ` data-size="${esc(opts.size)}"` : "";
  const styleAttr = opts.tilt ? ` style="--tilt:${esc(opts.tilt)}"` : "";
  const extra = opts.extra ? " " + opts.extra : "";
  const cls = `badge${opts.href ? " badge-link" : ""}${opts.cls ? " " + opts.cls : ""}`;
  const inner = opts.raw ? label : esc(label);
  return `<${tag} class="${cls}" data-version="${esc(v)}"${tone}${fill}${pinAttr}${sizeAttr}${styleAttr}${href}${type}${extra}>${inner}</${tag}>`;
};

const chip = (label, opts = {}) => {
  const pressed = opts.pressed !== undefined ? ` aria-pressed="${String(Boolean(opts.pressed))}"` : "";
  const tone = opts.tone ? ` data-tone="${esc(opts.tone)}"` : "";
  return `<button type="button" class="fb-chip${opts.cls ? " " + opts.cls : ""}"${pressed}${tone}${opts.extra ? " " + opts.extra : ""}>${esc(label)}</button>`;
};

const avatar = (name = "LR", opts = {}) => {
  const v = ["circle", "rounded", "square"].includes(opts.variant) ? opts.variant : "circle";
  const size = ["xs", "sm", "md", "lg", "xl"].includes(opts.size) ? opts.size : "md";
  const initials = String(name).split(/\s+/).map((p) => p[0] || "").join("").slice(0, 2).toUpperCase();
  const status = ["online", "away", "busy"].includes(opts.status)
    ? `<i class="av-status is-${opts.status}" aria-label="${opts.status}"></i>`
    : "";
  const inner = opts.src
    ? `<img src="${esc(safeHref(opts.src))}" alt="${esc(name)}" data-guard-media>`
    : opts.illustrated
      ? portrait(opts.seed ?? hash(name), name)
      : `<span>${esc(initials)}</span>`;
  return `<span class="lrdl-avatar is-${size}" data-variant="${v}"${opts.tone ? ` data-tone="${esc(opts.tone)}"` : ""} title="${esc(name)}">${inner}${status}</span>`;
};

const stat = (label, value, opts = {}) =>
  `<div ${box(opts, { box: "sm", cls: `stat-tile${opts.cls ? " " + opts.cls : ""}` })}><span class="stat-l">${esc(label)}</span><b class="stat-v" data-reel>${esc(value)}</b>${opts.delta ? `<small class="stat-d">${esc(opts.delta)}</small>` : ""}</div>`;

/* Shared progress / level track bar */
const track = (pct = 0, opts = {}) => {
  const p = Math.max(0, Math.min(100, Number(pct) || 0));
  const bg = opts.tone ? toneVar(opts.tone) : (opts.bg || "");
  const style = `width:${p}%${bg ? `;background:${bg}` : ""}`;
  return `<div class="rs-track${opts.cls ? " " + opts.cls : ""}"><i${opts.extra ? " " + opts.extra : ""} style="${style}"></i></div>`;
};

/* Shared reel-animated label setter (single source of truth for word/number changes) */
const setLabel = (el, text, opts = {}) => {
  if (!el) return;
  const next = String(text ?? "");
  if (el.textContent === next && !opts.force) return;
  if (DS.anim?.reel && opts.animate !== false) DS.anim.reel(el, next, { duration: opts.duration ?? 200, prev: opts.prev, dir: opts.dir });
  else el.textContent = next;
};

/* Minimal DOM element builder for thin Layer 2 wrappers */
const makeEl = (tag = "div", cls = "", text = "") => {
  const node = document.createElement(tag);
  if (cls) node.className = cls;
  if (text !== "" && text != null) node.textContent = String(text);
  return node;
};

/* Shared copy-to-clipboard button behavior with text swap + toast + haptic */
const bindCopy = (el, getText, opts = {}) => {
  if (!el || el.__lrdlCopy) return;
  el.__lrdlCopy = true;
  if (!el.dataset.lrdlOrigLabel) el.dataset.lrdlOrigLabel = (el.textContent || "").trim();
  el.addEventListener("click", () => {
    const val = typeof getText === "function" ? getText(el) : String(getText ?? "");
    DS.copy?.(val);
    DS.haptic?.("success", el);
    DS.anim?.play?.(el, "pop", { duration: 220 });
    if (opts.confetti) DS.fx?.confetti?.(el, { count: typeof opts.confetti === "number" ? opts.confetti : 14 });
    if (opts.copiedClass) el.classList.add(opts.copiedClass);
    if (opts.swap !== false) {
      const orig = el.dataset.lrdlOrigLabel || "Copy";
      setLabel(el, opts.doneLabel || "Copied!", { duration: 190 });
      clearTimeout(el.__lrdlCopyT);
      el.__lrdlCopyT = setTimeout(() => {
        if (opts.copiedClass) el.classList.remove(opts.copiedClass);
        setLabel(el, orig, { duration: 190 });
      }, opts.ms || 1400);
    }
    if (opts.toast !== false) {
      const txt = typeof opts.toastText === "function" ? opts.toastText(el) : (opts.toastText || "Copied");
      DS.toast?.({ text: txt, tone: "ok", ms: 1500, origin: el });
    }
    opts.onCopy?.(el, val);
  });
};

/* Shared dismiss / collapse action (alert, announcement, cookie card) */
const bindDismiss = (btn, getTarget, opts = {}) => {
  if (!btn || btn.__lrdlDsm) return;
  btn.__lrdlDsm = true;
  btn.addEventListener("click", async () => {
    const target = typeof getTarget === "function" ? getTarget(btn) : (getTarget || btn.closest?.(opts.sel || "[data-alert], [data-cookie-card], [data-announce]"));
    if (!target) return;
    DS.haptic?.("close", btn);
    await DS.resize?.expand?.(target, false, { duration: opts.duration ?? 220 });
    opts.onDismiss?.(target);
  });
};

/* Shared open/close controller for inline floating surfaces (select, popover, menu) */
const bindSurface = (trigger, panel, opts = {}) => {
  if (!trigger || !panel || trigger.__lrdlSurf) return null;
  trigger.__lrdlSurf = true;
  let offEsc = null, offOut = null, closing = false;
  const host = opts.host || trigger.closest?.("[data-lrdl-sel], [data-popover]");
  const close = (restoreFocus = false) => {
    if (panel.hidden || closing) return;
    offEsc?.(); offEsc = null; offOut?.(); offOut = null;
    trigger.setAttribute("aria-expanded", "false");
    host?.classList.remove("is-open");
    closing = true;
    DS.anim?.surface?.(panel, false, () => {
      closing = false;
      opts.onClose?.();
      if (restoreFocus) trigger.focus();
    }, opts);
  };
  const open = () => {
    if (!panel.hidden && !closing) { close(false); return; }
    closing = false;
    trigger.setAttribute("aria-expanded", "true");
    host?.classList.add("is-open");
    DS.anim?.surface?.(panel, true, null, opts);
    DS.haptic?.("open", trigger);
    offEsc = DS.guard?.escape?.(() => { close(true); return true; }) || null;
    offOut = DS.guard?.outsideClick?.(panel, () => close(false), { ignore: trigger }) || null;
    opts.onOpen?.();
  };
  trigger.addEventListener("click", open);
  return { open, close, isOpen: () => !panel.hidden && !closing };
};

/* Shared aria-pressed toggle behavior with label reel swap + haptic + optional toast */
const bindToggle = (el, opts = {}) => {
  if (!el || el.__lrdlTog) return;
  el.__lrdlTog = true;
  el.addEventListener("click", () => {
    const on = el.getAttribute("aria-pressed") !== "true";
    el.setAttribute("aria-pressed", String(on));
    if (opts.onKind !== undefined || opts.offKind !== undefined) {
      el.dataset.kind = on ? (opts.onKind || "default") : (opts.offKind || "primary");
    }
    if (opts.onLabel && opts.offLabel) {
      const next = on ? opts.onLabel : opts.offLabel;
      if (DS.text?.swap) DS.text.swap(el, next, { effect: opts.effect || "reel", resize: false });
      else el.textContent = next;
    }
    DS.haptic?.(on ? "success" : "tap", el);
    opts.onChange?.(on, el);
  });
};

/* Shared close / dismiss button */
const closeBtn = (label = "Close", opts = {}) => {
  const cls = opts.cls || "alert-x";
  const extra = opts.extra ? " " + opts.extra : "";
  const hidden = opts.hidden ? " hidden" : "";
  return `<button type="button" class="${esc(cls)}" aria-label="${esc(label)}"${extra}${hidden}>×</button>`;
};

/* Shared directional pagination / navigation arrow button */
const arrowBtn = (dir = "prev", opts = {}) => {
  const isPrev = dir === "prev" || dir === "left";
  const glyph = opts.glyph || (isPrev ? "‹" : "›");
  const cls = opts.cls || "pg-btn";
  const dis = opts.disabled ? " disabled" : "";
  const extra = opts.extra ? " " + opts.extra : "";
  const aria = opts.aria || (isPrev ? "Previous" : "Next");
  return `<button type="button" class="${esc(cls)}" aria-label="${esc(aria)}"${extra}${dis}>${glyph}</button>`;
};

/* Shared star rating display */
const stars = (val = 5, max = 5, opts = {}) => {
  const v = Math.max(1, Math.min(max, Number(val) || 5));
  const glyphs = "★".repeat(v) + "☆".repeat(Math.max(0, max - v));
  const aria = opts.hidden ? ' aria-hidden="true"' : ` aria-label="${esc(opts.label || opts.aria || `${v} out of ${max} stars`)}"`;
  return `<span class="tm-stars${opts.cls ? " " + opts.cls : ""}"${aria}>${glyphs}</span>`;
};

/* Shared form field wrapper */
const field = (label, forId, controlHtml, opts = {}) => {
  const extra = opts.extra ? " " + opts.extra : "";
  const labelHtml = label ? `<label${forId ? ` for="${esc(forId)}"` : ""}>${esc(label)}</label>` : "";
  return `<div class="field${opts.cls ? " " + opts.cls : ""}"${extra}>${labelHtml}${controlHtml}</div>`;
};

/* Universal keyboard shortcut badge */
const kbd = (text, opts = {}) =>
  `<kbd class="kbd${opts.cls ? " " + opts.cls : ""}"${opts.id ? ` id="${esc(opts.id)}"` : ""}>${esc(text)}</kbd>`;

/* Universal numeric stepper component */
const stepper = (val = 3, opts = {}) => {
  const min = Number(opts.min ?? 0);
  const max = Number(opts.max ?? 20);
  const step = Number(opts.step ?? 1);
  const tone = opts.tone ? ` data-tone="${esc(opts.tone)}"` : "";
  return `<div class="stepper${opts.cls ? " " + opts.cls : ""}" data-wrap-stepper data-min="${min}" data-max="${max}" data-step="${step}" role="group" aria-label="${esc(opts.label || "Counter")}"${tone}><button type="button" data-step="-1" aria-label="Decrease">−</button><output data-value aria-live="polite">${val}</output><button type="button" data-step="1" aria-label="Increase">+</button></div>`;
};

/* Universal switch toggle input */
const switchToggle = (label = "Toggle", opts = {}) => {
  const tone = opts.tone ? ` data-tone="${esc(opts.tone)}"` : "";
  const checked = opts.checked ? " checked" : "";
  const idAttr = opts.id ? ` id="${esc(opts.id)}"` : "";
  return `<label class="switch${opts.cls ? " " + opts.cls : ""}"${tone}><input type="checkbox"${idAttr}${checked}><span class="track" aria-hidden="true"></span><span>${esc(label)}</span></label>`;
};

/* Semantic responsive table wrapper */
const table = (head = [], rows = [], opts = {}) => {
  const hList = Array.isArray(head) ? head : String(head || "").split(/[|;,]/).map((s) => s.trim()).filter(Boolean);
  const rList = Array.isArray(rows) ? rows : String(rows || "").split(";").map((r) => r.trim()).filter(Boolean).map((r) => r.split("|").map((c) => c.trim()));
  const thead = `<thead><tr>${hList.map((h) => `<th scope="col">${esc(h)}</th>`).join("")}</tr></thead>`;
  const tbody = `<tbody>${rList.map((r) => `<tr>${r.map((c, i) => `<td data-label="${esc(hList[i] || "")}">${esc(c)}</td>`).join("")}</tr>`).join("")}</tbody>`;
  return `<div ${box(opts, { box: "sm", cls: `table-wrap${opts.cls ? " " + opts.cls : ""}` })}><table class="v9-table">${thead}${tbody}</table></div>`;
};

/* Tactile sticker button generator */
const sticker = (label = "STICKER", opts = {}) => {
  const tone = opts.tone || "sun";
  const pin = opts.pin || opts.at || "";
  const pinAttr = pin ? ` data-pin="${esc(DS.res?.normalizePin ? DS.res.normalizePin(pin) : pin)}"` : "";
  const sizeAttr = ["xs", "sm", "md", "lg"].includes(opts.size) ? ` data-size="${esc(opts.size)}"` : "";
  const ovAttr = opts.overlap ? ' data-overlap="true"' : "";
  const tiltVal = opts.tilt || opts.stTilt || "";
  const styleAttr = tiltVal ? ` style="--tilt:${esc(tiltVal)};--st-tilt:${esc(tiltVal)}"` : "";
  const cls = `st-pill${opts.cls ? " " + opts.cls : ""}`;
  const aria = opts.aria || label;
  const extra = opts.extra ? " " + opts.extra : "";
  return `<button type="button" class="${cls}" data-st-btn data-tone="${esc(tone)}"${pinAttr}${sizeAttr}${ovAttr}${styleAttr}${extra} aria-label="${esc(aria)}">${esc(label)}</button>`;
};

/* Universal meter / progress bar generator (bar or radial SVG) */
const meter = (val = 0, max = 100, opts = {}) => {
  const m = Math.max(1, Number(max) || 100);
  const v = Math.max(0, Math.min(m, Number(val) || 0));
  const pct = Math.round((v / m) * 100);
  const version = String(opts.version || opts.variant || "").toLowerCase();
  const tone = opts.tone ? ` data-tone="${esc(opts.tone)}"` : "";
  if (version === "radial") {
    const c = (2 * Math.PI * 38).toFixed(2);
    return `<div ${box(opts, { box: "sm", lift: true, cls: `meter-radial${opts.cls ? " " + opts.cls : ""}` })} role="progressbar" aria-valuemin="0" aria-valuemax="${m}" aria-valuenow="${v}"><svg viewBox="0 0 96 96" aria-hidden="true"><circle class="mr-track" cx="48" cy="48" r="38"/><circle class="mr-fill" cx="48" cy="48" r="38" stroke-dasharray="${c}" stroke-dashoffset="${(c * (1 - v / m)).toFixed(2)}"/></svg><div class="mr-meta"><b data-count-to="${v}" data-count-suffix="%">${pct}%</b><span>${esc(opts.label || "Score")}</span></div></div>`;
  }
  return `<div class="meter${opts.cls ? " " + opts.cls : ""}"${tone}${version ? ` data-version="${esc(version)}"` : ""}><div class="meter-head"><span>${esc(opts.label || "Progress")}</span><span>${esc(opts.text || `${pct}%`)}</span></div><div class="meter-track" role="progressbar" aria-valuemin="0" aria-valuemax="${m}" aria-valuenow="${v}"><i class="meter-fill" style="--p:${(v / m).toFixed(3)}"></i></div></div>`;
};

/* Segmented radio control group with sliding indicator host */
const segmented = (items = ["One", "Two", "Three"], opts = {}) => {
  const listArr = Array.isArray(items) ? items : list(items);
  const tone = opts.tone ? ` data-tone="${esc(opts.tone)}"` : "";
  const cls = `segmented lrdl-indicator-host${opts.cls ? " " + opts.cls : ""}`;
  return `<div class="${cls}" data-control-group="single" role="radiogroup" aria-label="${esc(opts.label || "Options")}"${tone}><span class="lrdl-indicator" aria-hidden="true"></span>${listArr.map((it, i) => `<button type="button" data-item role="radio" aria-checked="${i === 0}" aria-pressed="${i === 0}" tabindex="${i === 0 ? 0 : -1}">${esc(it)}</button>`).join("")}</div>`;
};

/* Universal checkbox wrapper (box, switch, card) */
const checkbox = (label = "Accept terms", opts = {}) => {
  const id = opts.id || uid("cb");
  const v = ["box", "switch", "card"].includes(opts.variant) ? opts.variant : "box";
  const checked = opts.checked || has(opts, "checked") ? " checked" : "";
  const tone = opts.tone ? ` data-tone="${esc(opts.tone)}"` : "";
  const cls = `lrdl-cb${opts.cls ? " " + opts.cls : ""}`;
  const name = opts.name || id;
  return `<label class="${cls}" data-variant="${v}" for="${id}"${tone}><input id="${id}" name="${esc(name)}" type="checkbox"${checked}><span class="cb-box" aria-hidden="true">${v === "switch" ? "" : "✓"}</span><span>${esc(label)}</span></label>`;
};

/* Universal radio group fieldset */
const radioGroup = (label = "Select one", items = ["Small", "Medium", "Large"], opts = {}) => {
  const name = opts.name || uid("rg");
  const v = ["stack", "row", "cards", "segmented"].includes(opts.variant) ? opts.variant : "stack";
  const listArr = Array.isArray(items) ? items : list(items);
  const tone = opts.tone ? ` data-tone="${esc(opts.tone)}"` : "";
  const cls = `lrdl-rg${opts.cls ? " " + opts.cls : ""}`;
  return `<fieldset class="${cls}" data-variant="${v}"${tone}><legend>${esc(label)}</legend><div class="rg-items">${listArr.map((x, i) => `<label class="lrdl-radio"><input type="radio" name="${esc(name)}" value="${esc(x)}"${i === 0 ? " checked" : ""}><span class="rd-dot" aria-hidden="true"></span><span>${esc(x)}</span></label>`).join("")}</div></fieldset>`;
};

/* Breadcrumb navigation list */
const breadcrumb = (items = [["Home", "#"], ["Docs", "#"], ["Components", "#"]], opts = {}) => {
  const sep = ["slash", "chevron", "dot"].includes(opts.sep) ? opts.sep : "slash";
  const pairsArr = Array.isArray(items) ? items : pairs(items);
  const last = pairsArr.length - 1;
  const html = pairsArr.map(([label, href], i) => {
    if (i === last) return `<li><span aria-current="page">${esc(label)}</span></li>`;
    return `<li><a href="${esc(safeHref(href))}">${esc(label)}</a></li>`;
  }).join("");
  return `<nav class="lrdl-bc${opts.cls ? " " + opts.cls : ""}" data-sep="${sep}" aria-label="${esc(opts.label || "Breadcrumb")}"><ol>${html}</ol></nav>`;
};

/* Workflow progress stepper markup */
const steps = (items = ["Draft", "Review", "Polish", "Ship"], cur = 2, opts = {}) => {
  const v = ["line", "pills", "minimal"].includes(opts.variant) ? opts.variant : "line";
  const listArr = Array.isArray(items) ? items : list(items);
  const curNum = num(cur, 2, 1, listArr.length);
  const interactive = opts.interactive ?? has(opts, "interactive");
  const lis = listArr.map((label, i) => {
    const n = i + 1;
    const state = n < curNum ? "done" : n === curNum ? "active" : "pending";
    const content = `<span class="step-dot" aria-hidden="true">${state === "done" ? "✓" : n}</span><span class="step-label">${esc(label)}</span>`;
    return `<li class="step-item is-${state}" data-step-i="${n}">${interactive ? `<button type="button" class="step-btn" data-step-go="${n}" aria-current="${state === "active" ? "step" : "false"}">${content}</button>` : content}</li>`;
  }).join("");
  const vert = opts.vertical || has(opts, "vertical") ? " is-vertical" : "";
  return `<ol class="lrdl-steps${vert}${opts.cls ? " " + opts.cls : ""}" data-steps data-variant="${v}" data-current="${curNum}" aria-label="${esc(opts.label || "Progress steps")}"${opts.tone ? ` data-tone="${esc(opts.tone)}"` : ""}>${lis}</ol>`;
};

/* Stepper click & state wiring */
const bindSteps = (ol, opts = {}) => {
  if (!ol || ol.__st) return;
  ol.__st = true;
  ol.addEventListener("click", (e) => {
    const btn = e.target.closest("[data-step-go]");
    if (!btn) return;
    const cur = Number(btn.dataset.stepGo);
    ol.dataset.current = String(cur);
    ol.querySelectorAll(".step-item").forEach((li) => {
      const n = Number(li.dataset.stepI);
      const state = n < cur ? "done" : n === cur ? "active" : "pending";
      li.className = `step-item is-${state}`;
      const dot = li.querySelector(".step-dot");
      if (dot) dot.textContent = state === "done" ? "✓" : String(n);
      const b = li.querySelector(".step-btn");
      if (b) b.setAttribute("aria-current", state === "active" ? "step" : "false");
    });
    DS.haptic?.("select", btn);
    DS.bus?.emit("steps:change", { step: cur, el: ol });
    opts.onChange?.(cur, ol);
  });
};

/* Content placeholder skeleton generator */
const skeleton = (opts = {}) => {
  const kind = String(opts.kind || "card").toLowerCase();
  const v = ["shimmer", "pulse", "static"].includes(opts.variant) ? opts.variant : "shimmer";
  if (kind === "text") return `<div class="lrdl-skel-group${opts.cls ? " " + opts.cls : ""}" data-variant="${v}" aria-busy="true" aria-label="Loading"><span class="lrdl-skel is-line"></span><span class="lrdl-skel is-line is-short"></span><span class="lrdl-skel is-line is-med"></span></div>`;
  if (kind === "avatar") return `<div class="lrdl-skel-row${opts.cls ? " " + opts.cls : ""}" data-variant="${v}" aria-busy="true" aria-label="Loading"><span class="lrdl-skel is-circle"></span><div class="lrdl-skel-group"><span class="lrdl-skel is-line is-med"></span><span class="lrdl-skel is-line is-short"></span></div></div>`;
  return `<div ${box(opts, { box: "sm", cls: `lrdl-skel-card${opts.cls ? " " + opts.cls : ""}` })} data-variant="${v}" aria-busy="true" aria-label="Loading"><span class="lrdl-skel is-block"></span><span class="lrdl-skel is-line is-med"></span><span class="lrdl-skel is-line is-short"></span></div>`;
};

/* Accessible loading spinner generator */
const spinner = (opts = {}) => {
  const v = ["ring", "dots", "bars"].includes(opts.variant) ? opts.variant : "ring";
  const size = ["sm", "md", "lg"].includes(opts.size) ? opts.size : "md";
  const tone = opts.tone ? ` data-tone="${esc(opts.tone)}"` : "";
  const glyph = v === "dots"
    ? `<span class="lrdl-spin-dots" data-size="${size}"${tone} aria-hidden="true"><i></i><i></i><i></i></span>`
    : v === "bars"
      ? `<span class="lrdl-spin-bars" data-size="${size}"${tone} aria-hidden="true"><i></i><i></i><i></i><i></i></span>`
      : `<span class="lrdl-spinner" data-size="${size}"${tone} aria-hidden="true"></span>`;
  return `<span class="lrdl-spinner-wrap${opts.cls ? " " + opts.cls : ""}" role="status" aria-live="polite">${glyph}${opts.label ? `<span>${esc(opts.label)}</span>` : `<span class="sr-only">Loading…</span>`}</span>`;
};

/* Color swatch tile button */
const swatch = (name = "Color", hex = "var(--c1)", opts = {}) => {
  const cls = `sw-tile${opts.cls ? " " + opts.cls : ""}`;
  return `<button type="button" class="${cls}" data-sw-hex="${esc(hex)}" style="--sw:${esc(hex)}" aria-label="Copy ${esc(name)} ${esc(hex)}"><span class="sw-chip" aria-hidden="true"></span><span class="sw-meta"><b>${esc(name)}</b><small>${esc(hex)}</small></span></button>`;
};

/* Keyboard shortcuts list */
const shortcuts = (items = [["Command palette", "⌘K"], ["Toggle theme", "⇧T"]], opts = {}) => {
  const v = ["inline", "card", "list"].includes(opts.variant) ? opts.variant : "list";
  const pairsArr = Array.isArray(items) ? items : pairs(items);
  return `<div ${box(opts, { box: v === "inline" ? "flat" : "sm", cls: `lrdl-shortcuts${opts.cls ? " " + opts.cls : ""}` })} data-variant="${v}">${pairsArr.map(([label, keys]) => `<div class="sc-row"><span>${esc(label)}</span>${kbd(keys)}</div>`).join("")}</div>`;
};

/* Semantic key-value list */
const keyValue = (items = [["Status", "Active"], ["Plan", "Studio Pro"]], opts = {}) => {
  const v = ["rows", "grid", "card"].includes(opts.variant) ? opts.variant : "rows";
  const pairsArr = Array.isArray(items) ? items : pairs(items);
  return `<dl ${box(opts, { box: v === "card" ? "sm" : "flat", cls: `lrdl-kv${opts.cls ? " " + opts.cls : ""}` })} data-variant="${v}">${pairsArr.map(([k, val]) => `<div class="kv-row"><dt>${esc(k)}</dt><dd>${esc(val)}</dd></div>`).join("")}</dl>`;
};

/* Rating breakdown summary */
const ratingSummary = (score = 4.8, total = 1284, barsRaw = "78|14|5|2|1", opts = {}) => {
  const sc = num(score, 4.8, 0, 5);
  const tot = num(total, 1284, 0);
  const counts = (Array.isArray(barsRaw) ? barsRaw : list(barsRaw)).map((x) => num(x, 0, 0, 100));
  const bars = [5, 4, 3, 2, 1].map((s, i) => `<div class="rs-row"><span>${s}★</span>${track(counts[i] || 0)}<small>${counts[i] || 0}%</small></div>`).join("");
  return `<div ${box(opts, { box: "sm", cls: `lrdl-rating-sum${opts.cls ? " " + opts.cls : ""}` })}><div class="rs-head"><b>${sc.toFixed(1)}</b><div>${stars(5, 5, { hidden: true })}<small>${tot.toLocaleString()} reviews</small></div></div><div class="rs-bars">${bars}</div></div>`;
};

/* Notification row with unread dot */
const notification = (title = "New update", text = "Just now", opts = {}) => {
  const unread = Boolean(opts.unread || has(opts, "unread"));
  const ico = opts.icon || "bell";
  return `<button type="button" ${box(opts, { box: "sm", cls: `lrdl-notif${unread ? " is-unread" : ""}${opts.cls ? " " + opts.cls : ""}` })} data-notif aria-label="${esc(title)}"><span class="lrdl-icon" data-variant="circle" data-size="sm" data-tone="${esc(opts.tone || "sun")}" aria-hidden="true">${icon(ico, 16)}</span><span class="nt-copy"><b>${esc(title)}</b><small>${esc(text)}</small></span>${unread ? `<i class="nt-dot" aria-label="Unread"></i>` : ""}</button>`;
};

/* Notification mark-as-read click handler */
const bindNotification = (root, opts = {}) => {
  const els = root.matches?.("[data-notif]") ? [root] : [...root.querySelectorAll("[data-notif]")];
  els.forEach((el) => {
    if (el.__nt) return;
    el.__nt = true;
    el.addEventListener("click", () => {
      el.classList.remove("is-unread");
      el.querySelector(".nt-dot")?.remove();
      DS.haptic?.("tick", el);
      opts.onClick?.(el);
    });
  });
};

/* Rating input star field */
const ratingField = (val = 4, max = 5, opts = {}) => {
  const m = num(max, 5, 3, 10);
  const v = num(val, 4, 0, m);
  return `<div ${box(opts, { box: "sm", cls: `rating-field${opts.cls ? " " + opts.cls : ""}` })} data-wrap-rating><div class="meter-head"><span>${esc(opts.label || "Rating")}</span><output data-r-out>${v}/${m}</output></div><div class="star-row">${Array.from({ length: m }, (_, i) => `<button type="button" class="star-btn${i < v ? " is-on" : ""}" data-star="${i + 1}" aria-pressed="${i < v}">★</button>`).join("")}</div></div>`;
};

/* Interactive star rating selection wiring */
const bindRating = (el, opts = {}) => {
  if (!el || el.__rt) return;
  el.__rt = true;
  const btns = [...el.querySelectorAll("[data-star]")];
  const out = el.querySelector("[data-r-out]");
  el.addEventListener("click", (e) => {
    const b = e.target.closest("[data-star]");
    if (!b) return;
    const v = Number(b.dataset.star);
    btns.forEach((s, i) => {
      s.classList.toggle("is-on", i < v);
      s.setAttribute("aria-pressed", String(i < v));
    });
    if (out) out.textContent = `${v}/${btns.length}`;
    if (v === btns.length) DS.fx?.sparkle?.(b);
    else DS.haptic?.("select", b);
    opts.onChange?.(v, el);
  });
};

/* Reaction bar toggle & counter increment */
const bindReactions = (el, opts = {}) => {
  if (!el || el.__rx) return;
  el.__rx = true;
  el.addEventListener("click", (e) => {
    const btn = e.target.closest(".react-btn, [data-rx-btn]");
    if (!btn) return;
    const on = btn.classList.toggle("is-on");
    btn.setAttribute("aria-pressed", String(on));
    const n = btn.querySelector("[data-n], [data-rx-n]");
    if (n) {
      const base = btn.dataset.base !== undefined ? Number(btn.dataset.base) : Number(n.textContent) - (on ? 0 : 1);
      n.textContent = String(Math.max(0, base + (on ? 1 : 0)));
    }
    DS.haptic?.(on ? "select" : "tick", btn);
    DS.anim?.play?.(btn, on ? "pop" : "pulse", { duration: 220 });
    opts.onChange?.(btn, on);
  });
};

/* Interactive checklist wiring with confetti celebration */
const bindChecklist = (el, opts = {}) => {
  if (!el || el.__cl) return;
  el.__cl = true;
  const out = el.querySelector("[data-chk-out]");
  el.addEventListener("change", (e) => {
    const cb = e.target.closest("input[type=checkbox]");
    if (!cb) return;
    cb.closest(".chk-row")?.classList.toggle("is-done", cb.checked);
    const all = [...el.querySelectorAll("input[type=checkbox]")];
    const done = all.filter((x) => x.checked).length;
    if (out) DS.text?.swap ? DS.text.swap(out, `${done}/${all.length}`, { effect: "fade", resize: false }) : (out.textContent = `${done}/${all.length}`);
    if (done === all.length) {
      DS.fx?.confetti?.(out || el);
      DS.haptic?.("success", el);
    } else {
      DS.haptic?.("tick", cb);
    }
    opts.onChange?.(done, all.length, el);
  });
};

/* Infinite marquee ticker track */
const marquee = (items = "Paper|Ink|Springs|Haptics|Tokens|Color", opts = {}) => {
  const v = has(opts, "pill") ? "pill" : has(opts, "bleed") || has(opts, "edge") ? "bleed" : (opts.variant || "bleed");
  const rev = has(opts, "reverse") || opts.reverse ? ' data-reverse="true"' : "";
  const spd = ["fast", "slow"].includes(opts.speed) ? ` data-speed="${opts.speed}"` : "";
  const idAttr = opts.id ? ` id="${esc(opts.id)}"` : "";
  const toneAttr = opts.tone ? ` data-tone="${esc(opts.tone)}"` : "";
  const glyph = opts.glyph || "✦";
  const listArr = Array.isArray(items) ? items : list(items);
  const row = listArr.map((it) => `<span>${esc(it)}</span><i aria-hidden="true">${esc(glyph)}</i>`).join("");
  const cls = opts.cls || "marquee";
  const aria = opts.aria || "Ticker";
  return `<div class="${cls}"${idAttr}${toneAttr} data-variant="${v}"${rev}${spd} role="region" aria-label="${esc(aria)}"><div class="${opts.trackCls || "marquee-track"}">${row}${row}</div></div>`;
};

/* Multi-file upload progress queue */
const uploadQueue = (items = [["design-tokens.json", 100], ["hero-banner.svg", 68]], opts = {}) => {
  const v = ["card", "compact"].includes(opts.variant) ? opts.variant : "card";
  const files = Array.isArray(items) ? items : pairs(items);
  return `<div ${box(opts, { box: "sm", cls: `lrdl-uploads${opts.cls ? " " + opts.cls : ""}` })} data-variant="${v}" data-choreograph="cascade">${files.map(([name, pct]) => `<div class="uq-row"><div class="uq-head"><b>${esc(name)}</b><small>${esc(pct)}%</small></div>${track(num(pct, 0, 0, 100), { bg: num(pct, 0) >= 100 ? "var(--mint)" : "var(--sky)" })}</div>`).join("")}</div>`;
};

/* Shared modal / drawer controller with focus-trap, escape guard, and floating bar delegation */
const bindModal = (trigger, target, opts = {}) => {
  if (!trigger || !target || trigger.__lrdlModal) return null;
  trigger.__lrdlModal = true;
  const panel = target.querySelector(opts.panelSel || ".lrdl-modal-card, .lrdl-drawer-panel");
  const titleEl = target.querySelector(".h3, .modal-head h3");
  const bodyEl = target.querySelector(".modal-body");
  const closeSel = opts.closeSel || "[data-modal-close], [data-drawer-close]";
  let offEsc = null, restore = null, releaseTrap = null;

  const close = () => {
    if (target.hidden) return;
    target.hidden = true;
    offEsc?.(); offEsc = null;
    releaseTrap?.(); releaseTrap = null;
    restore?.(); restore = null;
    DS.haptic?.("close", trigger);
    opts.onClose?.();
  };

  const open = () => {
    const bar = document.querySelector("lrdl-bar");
    if (bar && typeof bar.openCustomPanel === "function" && opts.barPanel !== false) {
      const clone = bodyEl ? bodyEl.cloneNode(true) : document.createElement("div");
      let acts = null;
      if (opts.hasActions !== false && target.querySelector(".modal-foot")) {
        acts = document.createElement("div");
        acts.className = "modal-foot";
        const cancel = document.createElement("button");
        cancel.type = "button"; cancel.className = "btn"; cancel.dataset.kind = "ghost"; cancel.textContent = "Cancel";
        const ok = document.createElement("button");
        ok.type = "button"; ok.className = "btn"; ok.dataset.kind = "primary"; ok.textContent = "Confirm";
        cancel.addEventListener("click", () => bar.close());
        ok.addEventListener("click", () => { bar.close(); DS.toast?.({ text: "Confirmed", tone: "ok", ms: 1600, origin: ok }); });
        acts.append(cancel, ok);
      }
      bar.openCustomPanel({
        id: target.id,
        title: titleEl ? titleEl.textContent : "Dialog",
        content: clone,
        actions: acts,
        opener: trigger,
      });
      return;
    }
    restore = DS.guard?.focusRestore?.(trigger);
    target.hidden = false;
    if (panel) {
      DS.motion?.pop?.(panel);
      DS.haptic?.("open", panel);
      releaseTrap = DS.trapFocus?.(panel);
    }
    offEsc = DS.guard?.escape?.(() => { close(); return true; });
    target.querySelector(closeSel)?.focus();
    opts.onOpen?.();
  };

  trigger.addEventListener("click", open);
  target.addEventListener("click", (e) => {
    if (e.target === target || e.target.closest(closeSel)) close();
  });

  return { open, close };
};

const normalizePin = (raw = "") => {
  const k = String(raw || "").trim().toLowerCase().replace(/[\s_]+/g, "-");
  const map = {
    tl: "top-left", "left-top": "top-left", "top-left": "top-left",
    tc: "top-center", tm: "top-center", top: "top-center", "top-middle": "top-center", "top-center": "top-center",
    tr: "top-right", "right-top": "top-right", "top-right": "top-right",
    lc: "left-center", lm: "left-center", left: "left-center", "left-middle": "left-center", "middle-left": "left-center", "left-center": "left-center",
    rc: "right-center", rm: "right-center", right: "right-center", "right-middle": "right-center", "middle-right": "right-center", "right-center": "right-center",
    bl: "bottom-left", "left-bottom": "bottom-left", "bottom-left": "bottom-left",
    bc: "bottom-center", bm: "bottom-center", bottom: "bottom-center", "bottom-middle": "bottom-center", "bottom-center": "bottom-center",
    br: "bottom-right", "right-bottom": "bottom-right", "bottom-right": "bottom-right",
    c: "center", mid: "center", middle: "center", center: "center",
  };
  return map[k] || "top-right";
};

DS.res = {
  STOPLIGHT,
  TONES,
  LEGACY_TONES,
  TONE_VAR,
  PALETTES,
  OTP_WORDS,
  OTP_BAD_WORDS,
  ICONS,
  PERSON_PRESETS,
  toneVar,
  toneOf,
  toneGlyph,
  hash,
  icon,
  portrait,
  art,
  artCard,
  artWide,
  qrSvg,
  starburstPoints,
  sparkline,
  map,
  starburst,
  chartSvg,
  formatTime,
  splitTime,
  statusTone,
  uptimeStrip,
  normalizePin,
};

/* ═══════════════════════════════════════════════════════════════════════
   DS.pin — Universal 8-Point Pinning & Automatic Collision Avoidance Engine
   ═══════════════════════════════════════════════════════════════════════ */

const PIN_SLOTS = [
  "top-left", "top-center", "top-right",
  "left-center", "center", "right-center",
  "bottom-left", "bottom-center", "bottom-right"
];

const PIN_DODGE_PREFS = {
  "top-left": ["bottom-left", "top-center", "left-center", "bottom-center", "bottom-right", "top-right"],
  "top-center": ["bottom-center", "top-left", "top-right", "bottom-left", "bottom-right"],
  "top-right": ["bottom-right", "top-center", "right-center", "bottom-center", "bottom-left", "top-left"],
  "left-center": ["bottom-left", "top-left", "bottom-center", "top-center"],
  "right-center": ["bottom-right", "top-right", "bottom-center", "top-center"],
  "bottom-left": ["top-left", "bottom-center", "left-center", "top-center", "bottom-right"],
  "bottom-center": ["top-center", "bottom-left", "bottom-right", "top-left", "top-right"],
  "bottom-right": ["top-right", "bottom-center", "right-center", "top-center", "bottom-left"],
  "center": ["top-center", "bottom-center", "top-left", "top-right", "bottom-left", "bottom-right"]
};

const isRectColliding = (r1, r2, pad = 10) => {
  if (!r1 || !r2) return false;
  return !(
    r1.right + pad < r2.left ||
    r1.left - pad > r2.right ||
    r1.bottom + pad < r2.top ||
    r1.top - pad > r2.bottom
  );
};

const clampPinToViewport = (el, margin = 8, vwOverride = 0) => {
  if (!el || typeof window === "undefined") return;
  const vw = vwOverride || document.documentElement.clientWidth || window.innerWidth;
  if (!vw) return;
  const prevTrans = el.style.transition;
  el.style.transition = "none";
  el.style.setProperty("--pin-nudge-x", "0px");
  el.style.setProperty("--pin-nudge-y", "0px");
  const r = el.getBoundingClientRect();
  let nx = 0;
  if (r.left < margin) {
    nx = Math.ceil(margin - r.left);
  } else if (r.right > vw - margin) {
    nx = Math.floor((vw - margin) - r.right);
  }
  el.style.setProperty("--pin-nudge-x", `${nx}px`);
  if (nx !== 0) {
    el.dataset.clamped = "true";
  } else {
    delete el.dataset.clamped;
  }
  if (nx !== 0) void el.offsetWidth;
  el.style.transition = prevTrans;
};

const resolvePinCollisions = (root = document) => {
  if (!root?.querySelectorAll) return;
  const pinned = [...root.querySelectorAll("[data-pin]")].filter((el) => {
    return el.offsetParent !== null && !el.closest("[hidden]");
  });
  if (!pinned.length) return;

  pinned.forEach((el) => {
    if (!el.dataset.origPin) {
      el.dataset.origPin = el.getAttribute("data-pin") || "";
    }
    el.style.setProperty("--pin-nudge-x", "0px");
    el.style.setProperty("--pin-nudge-y", "0px");
  });

  if (pinned.length >= 2) {
    const hostOf = (el) => {
      return el.closest(".lrdl-pin-stage, .lrdl-box, [data-box], .panel, .card, article") || el.parentElement;
    };

    const placed = [];

    for (let i = 0; i < pinned.length; i++) {
      const el = pinned[i];
      const host = hostOf(el);
      const origPin = el.dataset.origPin || el.getAttribute("data-pin") || "top-right";
      let curPin = el.getAttribute("data-pin") || origPin;

      let rCur = el.getBoundingClientRect();
      let collisionWith = placed.find((p) => isRectColliding(rCur, p.rect, 8));

      if (collisionWith) {
        const occupiedOnHost = new Set(
          placed.filter((p) => p.host === host).map((p) => p.pin)
        );

        const prefs = PIN_DODGE_PREFS[origPin] || PIN_SLOTS;
        let resolvedSlot = null;

        for (const candidate of prefs) {
          if (candidate === curPin || occupiedOnHost.has(candidate)) continue;

          el.setAttribute("data-pin", candidate);
          const rTest = el.getBoundingClientRect();

          const hits = placed.some((p) => isRectColliding(rTest, p.rect, 8));
          if (!hits) {
            resolvedSlot = candidate;
            rCur = rTest;
            break;
          }
        }

        if (resolvedSlot) {
          curPin = resolvedSlot;
          el.setAttribute("data-pin", resolvedSlot);
          el.dataset.dodged = "true";
          el.dataset.dodgedFrom = origPin;
          el.classList.add("is-dodged");
        } else {
          el.setAttribute("data-pin", curPin);
        }
      } else {
        if (el.dataset.dodged === "true" && curPin !== origPin) {
          el.setAttribute("data-pin", origPin);
          const rOrig = el.getBoundingClientRect();
          const hits = placed.some((p) => isRectColliding(rOrig, p.rect, 8));
          if (!hits) {
            curPin = origPin;
            rCur = rOrig;
            delete el.dataset.dodged;
            delete el.dataset.dodgedFrom;
            el.classList.remove("is-dodged");
          } else {
            el.setAttribute("data-pin", curPin);
          }
        }
      }

      placed.push({ el, host, pin: curPin, rect: rCur });
    }
  }

  /* Shove any sticker that bleeds past the left or right viewport edges back on-screen */
  const vw = typeof window !== "undefined" ? (document.documentElement.clientWidth || window.innerWidth) : 0;
  if (vw) pinned.forEach((el) => clampPinToViewport(el, 8, vw));
};

DS.pin = {
  normalize: normalizePin,
  normalizePin,
  resolveCollisions: resolvePinCollisions,
  clampToViewport: clampPinToViewport,
  isColliding: isRectColliding,
  SLOTS: PIN_SLOTS,
  PREFS: PIN_DODGE_PREFS,
};

DS.addWirer((root) => {
  resolvePinCollisions(root);
});

if (typeof window !== "undefined") {
  let _pinResizeTimer = null;
  const _refreshPins = () => {
    clearTimeout(_pinResizeTimer);
    _pinResizeTimer = setTimeout(() => resolvePinCollisions(document), 60);
  };
  window.addEventListener("resize", _refreshPins);
  window.addEventListener("load", _refreshPins);
  document.addEventListener("lrdl:side-change", _refreshPins);
}

DS.ui = {
  box,
  btn,
  badge,
  chip,
  avatar,
  stat,
  track,
  stars,
  closeBtn,
  arrowBtn,
  field,
  kbd,
  stepper,
  switchToggle,
  table,
  sticker,
  meter,
  segmented,
  checkbox,
  radioGroup,
  breadcrumb,
  steps,
  bindSteps,
  skeleton,
  spinner,
  swatch,
  shortcuts,
  keyValue,
  ratingSummary,
  notification,
  bindNotification,
  ratingField,
  bindRating,
  bindReactions,
  bindChecklist,
  marquee,
  uploadQueue,
  bindCopy,
  setLabel,
  el: makeEl,
  bindDismiss,
  bindSurface,
  bindModal,
  bindToggle,
};

export { DS };


