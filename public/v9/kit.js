/* LRDL v9 — shared component runtime kit & universal haptic system.
   One tiny ES module providing haptics, delimiter-safe parsing, clipboard,
   downloads, drop zones, fullscreen, tabs, status lines, and utilities so
   every studio and block shares the same backend primitives. */

export const HAPTIC_PATTERNS = Object.freeze({
  tap: [8],
  tick: [4],
  soft: [6],
  heavy: [18],
  select: [10],
  toggle: [12],
  open: [10, 24, 14],
  close: [12, 20, 8],
  drag: [6],
  snap: [14, 18, 6],
  success: [10, 30, 16],
  warn: [18, 28, 18],
  error: [24, 30, 24, 30, 24],
});

let _hapticsEnabled = () => {
  try {
    if (document.documentElement.dataset.haptics === "off") return false;
    return localStorage.getItem("lrdl-haptics") !== "off";
  } catch {
    return true;
  }
};

export function setHapticsCheck(fn) {
  if (typeof fn === "function") _hapticsEnabled = fn;
}

const _canPulseFallback = () => {
  try {
    if (typeof navigator.vibrate === "function") return false;
    if (!matchMedia("(pointer: coarse)").matches) return false;
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return false;
    return document.documentElement.dataset.motion !== "off";
  } catch {
    return false;
  }
};

function _visualPulse(el, kind) {
  if (!el || typeof el.animate !== "function" || !_canPulseFallback()) return false;
  const key = typeof kind === "string" ? kind : "tap";
  const frames = key === "error" || key === "warn"
    ? [{ transform: "translateX(0)" }, { transform: "translateX(-2px)" }, { transform: "translateX(2px)" }, { transform: "translateX(0)" }]
    : key === "open" || key === "success" || key === "snap"
      ? [{ transform: "scale(1)" }, { transform: "scale(1.035)" }, { transform: "scale(1)" }]
      : key === "tick" || key === "drag"
        ? [{ transform: "scale(1)" }, { transform: "scale(0.985)" }, { transform: "scale(1)" }]
        : [{ transform: "scale(1)" }, { transform: "scale(0.965)" }, { transform: "scale(1)" }];
  const dur = key === "error" ? 160 : key === "tick" || key === "drag" ? 80 : 120;
  try {
    el.animate(frames, { duration: dur, easing: "cubic-bezier(0.2, 0.8, 0.2, 1)" });
    return true;
  } catch {
    return false;
  }
}

export function haptic(kind = "tap", el = null) {
  if (!_hapticsEnabled()) return false;
  const pat = Array.isArray(kind) || typeof kind === "number"
    ? kind
    : (HAPTIC_PATTERNS[kind] ?? HAPTIC_PATTERNS.tap);
  try {
    if (typeof navigator.vibrate === "function" && (!navigator.userActivation || navigator.userActivation.hasBeenActive)) {
      return Boolean(navigator.vibrate(pat));
    }
  } catch { /* fall through to visual pulse */ }
  return _visualPulse(el, kind);
}

export const haptics = Object.freeze(
  Object.fromEntries(Object.keys(HAPTIC_PATTERNS).map((k) => [k, (el) => haptic(k, el)]))
);

/* ── Delimiter-safe parsers (never split pipe-delimited fields on |) ── */
export function splitItems(v) {
  const str = String(v ?? "").trim();
  if (!str) return [];
  const sep = str.includes(";") ? ";" : ",";
  return str.split(sep).map((x) => x.trim()).filter(Boolean);
}

export function parsePairs(v, sep = ":") {
  return splitItems(v).map((raw) => {
    const s = raw.includes(sep) ? sep : (raw.includes("|") ? "|" : sep);
    const idx = raw.indexOf(s);
    if (idx < 0) return [raw.trim(), ""];
    return [raw.slice(0, idx).trim(), raw.slice(idx + 1).trim()];
  }).filter(([k]) => k);
}

export function parseRows(v) {
  return splitItems(v).map((raw) => raw.split("|").map((x) => x.trim()));
}

/* ── Utilities ──────────────────────────────────────────────────────── */
export const clamp = (v, min, max) => Math.max(min, Math.min(max, v));

export function debounce(fn, ms = 120) {
  let t = 0;
  return (...args) => {
    clearTimeout(t);
    t = setTimeout(() => fn(...args), ms);
  };
}

export function formatBytes(bytes) {
  const n = Math.max(0, Number(bytes) || 0);
  if (n < 1024) return `${n} B`;
  if (n < 1024 * 1024) return `${(n / 1024).toFixed(n < 10240 ? 1 : 0)} KB`;
  if (n < 1024 * 1024 * 1024) return `${(n / 1048576).toFixed(1)} MB`;
  return `${(n / 1073741824).toFixed(2)} GB`;
}

/* ── Clipboard & downloads ──────────────────────────────────────────── */
export async function copyText(text) {
  const s = String(text ?? "");
  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(s);
      haptic("success");
      return true;
    }
  } catch { /* fall through */ }
  try {
    const ta = document.createElement("textarea");
    ta.value = s;
    ta.setAttribute("readonly", "");
    ta.style.cssText = "position:fixed;left:-9999px;opacity:0";
    document.body.appendChild(ta);
    ta.select();
    const ok = document.execCommand("copy");
    ta.remove();
    if (ok) haptic("success");
    return ok;
  } catch {
    return false;
  }
}

export function downloadBlob(blob, filename = "download") {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  haptic("success");
}

export function downloadText(text, filename = "file.txt", mime = "text/plain;charset=utf-8") {
  downloadBlob(new Blob([String(text ?? "")], { type: mime }), filename);
}

/* ── Reusable UI wirers ─────────────────────────────────────────────── */
export function setStatus(el, msg, tone = "") {
  if (!el) return;
  el.textContent = String(msg ?? "");
  if (tone) el.dataset.tone = tone;
  else delete el.dataset.tone;
}

export function wireDropZone(el, { onFiles, className = "is-dragover" } = {}) {
  if (!el || el.__kitDrop) return;
  el.__kitDrop = true;
  let depth = 0;
  el.addEventListener("dragenter", (e) => {
    e.preventDefault();
    depth++;
    el.classList.add(className);
  });
  el.addEventListener("dragover", (e) => {
    e.preventDefault();
    if (e.dataTransfer) e.dataTransfer.dropEffect = "copy";
  });
  el.addEventListener("dragleave", () => {
    depth = Math.max(0, depth - 1);
    if (depth === 0) el.classList.remove(className);
  });
  el.addEventListener("drop", (e) => {
    e.preventDefault();
    depth = 0;
    el.classList.remove(className);
    const files = [...(e.dataTransfer?.files || [])];
    if (files.length && typeof onFiles === "function") {
      haptic("select", el);
      onFiles(files, e);
    }
  });
}

export function wireFullscreen(target, btn) {
  if (!target || !btn || btn.__kitFs) return;
  btn.__kitFs = true;
  btn.addEventListener("click", () => {
    if (!btn.matches?.("button")) haptic("toggle", btn);
    if (document.fullscreenElement === target) {
      document.exitFullscreen?.().catch(() => {});
    } else {
      target.requestFullscreen?.().catch(() => {});
    }
  });
}

export function wireTabs(root, { tabSel = '[role="tab"]', panelSel = '[role="tabpanel"]', onChange } = {}) {
  if (!root || root.__kitTabs) return;
  root.__kitTabs = true;
  const tabs = [...root.querySelectorAll(tabSel)];
  const panels = [...root.querySelectorAll(panelSel)];
  const activate = (idx) => {
    tabs.forEach((t, i) => {
      const on = i === idx;
      t.setAttribute("aria-selected", String(on));
      t.classList.toggle("is-active", on);
      t.tabIndex = on ? 0 : -1;
    });
    panels.forEach((p, i) => { p.hidden = i !== idx; });
    if (!tabs[idx]?.matches?.("[role='tab']")) haptic("select", tabs[idx]);
    onChange?.(idx, tabs[idx], panels[idx]);
  };
  tabs.forEach((t, i) => t.addEventListener("click", () => activate(i)));
}
