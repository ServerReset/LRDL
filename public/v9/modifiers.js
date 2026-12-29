/* LRDL v9 — Centralized Universal Modifier-Tag System.
   Hooks into blocks.js renderDemoSpec() so EVERY one-line LRDL block
   automatically gains universal modifier tags with zero per-component boilerplate:
     tone=     ink | rust | sun | sky | mint | ok | warn | err
     size=     xs | sm | md | lg | xl
     elevate=  bare flag or 1 | 2 | 3
     motion=   none | pop | pulse | rise | float | shake
     badge=    corner label string
     tooltip=  desktop hover caption (reuses global data-hover-tip)
     copy=     bare flag (copies block text) or explicit string
     share=    bare flag or URL (reuses global data-share)
     compact   tighter internal padding/spacing
     glass     frosted glass surface
     split=    bare flag (2) or 2 | 3 | 4
     live      aria-live region (polite | assertive)
   Zero DOM overhead when a line uses no modifiers. */

import { esc, has } from "./helpers.js";
import { DS } from "./runtime.js";

const TONE_MAP = {
  ink: "ink",
  rust: "rust",
  accent: "rust",
  sun: "sun",
  sky: "sky",
  info: "sky",
  mint: "mint",
  ok: "mint",
  success: "mint",
  warn: "sun",
  warning: "sun",
  err: "rust",
  error: "rust",
  danger: "rust",
};
const SIZES = new Set(["xs", "sm", "md", "lg", "xl"]);
const MOTIONS = new Set(["none", "pop", "pulse", "rise", "float", "shake"]);

/* Blocks that natively consume tone/size/badge attrs keep them directly */
const OWN_ATTRS = {
  "btn": new Set(["size", "tone"]),
  "button": new Set(["size", "tone"]),
  "cta-btn": new Set(["size", "tone"]),
  "chunky": new Set(["size", "tone"]),
  "confetti": new Set(["size", "tone"]),
  "sparkle": new Set(["size", "tone"]),
  "jello": new Set(["size", "tone"]),
  "magnetic": new Set(["size", "tone"]),
  "badge": new Set(["tone", "size"]),
  "tag": new Set(["tone", "size"]),
  "chip": new Set(["tone", "size"]),
  "pill": new Set(["tone", "size"]),
  "box": new Set(["tone", "box", "badge"]),
  "panel": new Set(["tone", "box", "badge"]),
  "card": new Set(["tone", "box", "badge"]),
  "notice": new Set(["tone", "box", "badge"]),
  "callout": new Set(["tone", "box", "badge"]),
  "alert": new Set(["tone", "box", "badge"]),
  "info": new Set(["tone", "box", "badge"]),
  "warn": new Set(["tone", "box", "badge"]),
  "success": new Set(["tone", "box", "badge"]),
  "quote": new Set(["tone", "box", "badge"]),
  "stat": new Set(["tone", "box", "badge"]),
  "fold": new Set(["tone", "box", "badge"]),
  "details": new Set(["tone", "box", "badge"]),
  "accordion": new Set(["tone", "box", "badge"]),
  "sticker": new Set(["tone", "box", "badge"]),
  "ticket": new Set(["tone", "box", "badge"]),
  "ribbon": new Set(["tone", "box", "badge"]),
  "polaroid": new Set(["tone", "box", "badge"]),
  "stamp": new Set(["tone", "box", "badge"]),
  "flip-card": new Set(["tone", "box", "badge"]),
  "checklist": new Set(["tone", "box", "badge"]),
  "reactions": new Set(["tone", "box", "badge"]),
  "timeline": new Set(["tone", "box", "badge"]),
  "meter": new Set(["tone"]),
  "radial": new Set(["tone"]),
  "barrow": new Set(["tone"]),
  "field": new Set(["tone"]),
  "slider": new Set(["tone"]),
  "wiggly-slider": new Set(["tone"]),
  "emoji-slider": new Set(["tone"]),
  "color-slider": new Set(["tone"]),
  "elastic-slider": new Set(["tone"]),
  "stepped-slider": new Set(["tone"]),
  "switch": new Set(["tone"]),
  "toggle": new Set(["tone"]),
  "segmented": new Set(["tone"]),
  "stepper": new Set(["tone"]),
  "rating": new Set(["tone"]),
  "text": new Set(["tone"]),
  "poster": new Set(["tone"]),
  "display": new Set(["tone"]),
  "highlight": new Set(["tone"]),
  "marquee": new Set(["tone"]),
  "typewriter": new Set(["tone"]),
  "table": new Set(["tone"]),
  "tabs": new Set(["tone"]),
  "tags": new Set(["tone"]),
};

export function registerOwnAttrs(blockName, keys = []) {
  const name = String(blockName || "").toLowerCase();
  if (!name) return;
  if (!OWN_ATTRS[name]) OWN_ATTRS[name] = new Set();
  keys.forEach((k) => OWN_ATTRS[name].add(String(k).toLowerCase()));
}

const MOD_KEYS = [
  "tone", "size", "elevate", "motion", "badge", "tooltip",
  "copy", "share", "compact", "glass", "split", "live", "box",
  "resize", "fx", "text-anim", "magnetic", "tilt-3d", "ripple",
  "pin", "at", "tilt", "overlap",
];
const TEXT_ANIMS = new Set(["rise", "wave", "pop", "blur", "type", "scramble"]);
const FX_MODES = new Set(["confetti", "sparkle", "jello"]);
const BOX_MODES = new Set(["none", "flat", "xs", "sm", "md", "lg", "xl", "soft", "glass"]);

export function extractModifiers(attrs = {}, blockName = "") {
  const cleanAttrs = { ...attrs };
  const mods = {};
  let hasMods = false;
  const own = OWN_ATTRS[blockName];

  for (const key of MOD_KEYS) {
    if (!Object.prototype.hasOwnProperty.call(attrs, key)) continue;
    if (own && own.has(key)) continue;
    const raw = String(attrs[key] ?? "").trim();
    if (raw.toLowerCase() === "false") {
      delete cleanAttrs[key];
      continue;
    }

    if (key === "tone") {
      const t = TONE_MAP[raw.toLowerCase()];
      if (t) { mods.tone = t; hasMods = true; delete cleanAttrs[key]; }
    } else if (key === "size") {
      const s = raw.toLowerCase();
      if (SIZES.has(s)) { mods.size = s; hasMods = true; delete cleanAttrs[key]; }
    } else if (key === "elevate") {
      const n = raw === "" || raw === "true" ? "1" : (["0", "1", "2", "3"].includes(raw) ? raw : "1");
      mods.elevate = n; hasMods = true; delete cleanAttrs[key];
    } else if (key === "motion") {
      const m = raw.toLowerCase();
      if (MOTIONS.has(m)) { mods.motion = m; hasMods = true; delete cleanAttrs[key]; }
    } else if (key === "badge" && raw) {
      mods.badge = raw; hasMods = true; delete cleanAttrs[key];
    } else if (key === "tooltip" && raw) {
      mods.tooltip = raw; hasMods = true; delete cleanAttrs[key];
    } else if (key === "copy") {
      mods.copy = raw && raw !== "true" ? raw : "@text";
      hasMods = true; delete cleanAttrs[key];
    } else if (key === "share") {
      mods.share = raw && raw !== "true" ? raw : "@url";
      hasMods = true; delete cleanAttrs[key];
    } else if (key === "compact" && has(attrs, "compact")) {
      mods.compact = true; hasMods = true; delete cleanAttrs[key];
    } else if (key === "glass" && has(attrs, "glass")) {
      mods.glass = true; hasMods = true; delete cleanAttrs[key];
    } else if (key === "split") {
      const n = ["2", "3", "4"].includes(raw) ? raw : "2";
      mods.split = n; hasMods = true; delete cleanAttrs[key];
    } else if (key === "live" && has(attrs, "live")) {
      mods.live = raw === "assertive" ? "assertive" : "polite";
      hasMods = true; delete cleanAttrs[key];
    } else if (key === "box") {
      const b = raw.toLowerCase();
      mods.box = b === "" || b === "true" ? "md" : (BOX_MODES.has(b) ? b : "md");
      hasMods = true; delete cleanAttrs[key];
    } else if (key === "resize") {
      const ax = raw.toLowerCase();
      mods.resize = ["height", "width", "both"].includes(ax) ? ax : "both";
      hasMods = true; delete cleanAttrs[key];
    } else if (key === "fx") {
      const f = raw.toLowerCase();
      if (FX_MODES.has(f)) { mods.fx = f; hasMods = true; delete cleanAttrs[key]; }
    } else if (key === "text-anim") {
      const ta = raw.toLowerCase();
      if (TEXT_ANIMS.has(ta)) { mods.textAnim = ta; hasMods = true; delete cleanAttrs[key]; }
    } else if (key === "magnetic" && has(attrs, "magnetic")) {
      mods.magnetic = true; hasMods = true; delete cleanAttrs[key];
    } else if (key === "tilt-3d" && has(attrs, "tilt-3d")) {
      mods.tilt3d = true; hasMods = true; delete cleanAttrs[key];
    } else if (key === "ripple" && has(attrs, "ripple")) {
      mods.ripple = true; hasMods = true; delete cleanAttrs[key];
    } else if ((key === "pin" || key === "at") && raw) {
      mods.pin = DS.res?.normalizePin ? DS.res.normalizePin(raw) : raw.toLowerCase();
      hasMods = true; delete cleanAttrs[key];
    } else if (key === "tilt" && raw) {
      mods.tilt = raw; hasMods = true; delete cleanAttrs[key];
    } else if (key === "overlap" && has(attrs, "overlap")) {
      mods.overlap = true; hasMods = true; delete cleanAttrs[key];
    }
  }

  return { cleanAttrs, mods, hasMods };
}

export function applyModifiers(html, mods, blockName = "") {
  const hasRootBox = /^\s*<[a-z0-9-]+[^>]*class="[^"]*\blrdl-box\b/i.test(html);
  const onlyBox = mods.box && !mods.tone && !mods.size && !mods.elevate && !mods.motion && !mods.tooltip && !mods.compact && !mods.glass && !mods.split && !mods.live && !mods.badge && !mods.copy && !mods.share && !mods.resize && !mods.fx && !mods.textAnim && !mods.magnetic && !mods.tilt3d && !mods.ripple && !mods.pin && !mods.tilt && !mods.overlap;
  if (hasRootBox && onlyBox) {
    if (/^\s*<[a-z0-9-]+[^>]*\bdata-box="[^"]*"/i.test(html)) {
      return html.replace(/(\bdata-box=")[^"]*(")/i, `$1${esc(mods.box)}$2`);
    }
    return html.replace(/^(\s*<[a-z0-9-]+)/i, `$1 data-box="${esc(mods.box)}"`);
  }
  const cls = `lrdl-mod${mods.motion === "rise" ? " rise" : ""}${mods.box && !hasRootBox ? " lrdl-box" : ""}`;
  const attrParts = [`class="${cls}"`, `data-lrdl-block="${esc(blockName)}"`];
  if (mods.tone) attrParts.push(`data-tone="${esc(mods.tone)}"`);
  if (mods.size) attrParts.push(`data-size="${esc(mods.size)}"`);
  if (mods.elevate) attrParts.push(`data-elevate="${esc(mods.elevate)}"`);
  if (mods.box) attrParts.push(`data-box="${esc(mods.box)}"`);
  if (mods.motion) attrParts.push(`data-lrdl-motion="${esc(mods.motion)}"`);
  if (mods.tooltip) attrParts.push(`data-hover-tip="${esc(mods.tooltip)}"`);
  if (mods.compact) attrParts.push("data-compact");
  if (mods.glass) attrParts.push("data-glass");
  if (mods.split) attrParts.push(`data-split="${esc(mods.split)}"`);
  if (mods.live) attrParts.push(`aria-live="${esc(mods.live)}"`, "data-live");
  if (mods.resize) attrParts.push(`data-auto-resize="${esc(mods.resize)}"`);
  if (mods.fx) attrParts.push(`data-fx="${esc(mods.fx)}"`);
  if (mods.textAnim) attrParts.push(`data-text-anim="${esc(mods.textAnim)}"`);
  if (mods.magnetic) attrParts.push("data-magnetic");
  if (mods.tilt3d) attrParts.push("data-tilt-3d");
  if (mods.ripple) attrParts.push("data-ripple");
  if (mods.pin) attrParts.push(`data-pin="${esc(mods.pin)}"`);
  if (mods.overlap) attrParts.push('data-overlap="true"');
  if (mods.tilt) attrParts.push(`style="--tilt:${esc(mods.tilt)}"`);

  const chrome = [];
  if (mods.badge) {
    chrome.push(`<span class="lrdl-mod-badge">${esc(mods.badge)}</span>`);
  }
  if (mods.copy || mods.share) {
    const btns = [];
    if (mods.copy) btns.push(`<button type="button" class="lrdl-mod-btn" data-lrdl-copy="${esc(mods.copy)}" aria-label="Copy">Copy</button>`);
    if (mods.share) btns.push(`<button type="button" class="lrdl-mod-btn" data-share${mods.share !== "@url" ? ` data-url="${esc(mods.share)}"` : ""} aria-label="Share">Share</button>`);
    chrome.push(`<div class="lrdl-mod-actions">${btns.join("")}</div>`);
  }

  return `<div ${attrParts.join(" ")}>${chrome.join("")}${html}</div>`;
}

DS.addWirer((root) => {
  if (!root?.querySelectorAll) return;

  root.querySelectorAll("[data-lrdl-copy]").forEach((btn) => {
    if (btn.__lrdlCopy) return;
    btn.__lrdlCopy = true;
    btn.addEventListener("click", (e) => {
      e.stopPropagation();
      const spec = btn.dataset.lrdlCopy;
      let txt = spec;
      if (spec === "@text") {
        const host = btn.closest(".lrdl-mod");
        if (host) {
          const clone = host.cloneNode(true);
          clone.querySelectorAll(".lrdl-mod-actions, .lrdl-mod-badge, script, style").forEach((n) => n.remove());
          txt = (clone.textContent || "").replace(/\s+/g, " ").trim();
        } else {
          txt = "";
        }
      }
      DS.copy?.(txt);
      DS.haptic?.("success", btn);
      if (!btn.dataset.origLabel) btn.dataset.origLabel = btn.textContent || "Copy";
      clearTimeout(btn.__copyTimer);
      btn.textContent = "Copied";
      btn.setAttribute("aria-label", "Copied to clipboard");
      btn.__copyTimer = setTimeout(() => {
        btn.textContent = btn.dataset.origLabel;
        btn.setAttribute("aria-label", btn.dataset.origLabel);
      }, 1200);
    });
  });

  root.querySelectorAll("[data-lrdl-motion]").forEach((el) => {
    if (el.__lrdlMot) return;
    el.__lrdlMot = true;
    const m = el.dataset.lrdlMotion;
    if (m === "pop" || m === "pulse" || m === "shake") {
      if (typeof IntersectionObserver === "function") {
        const io = new IntersectionObserver((entries) => {
          entries.forEach((en) => {
            if (!en.isIntersecting) return;
            DS.motion?.[m]?.(el);
            io.disconnect();
          });
        }, { threshold: 0.2 });
        io.observe(el);
      }
    }
  });
});
