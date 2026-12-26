/* LRDL v9 (Rebuilt & Consolidated) — ONE Unified Media Component.
   Handles image, gif, svg, video, audio, side-by-side compare, and multi-item
   paging with arrows, dots, swipe, keyboard arrows, hover alt text, and
   kit.wireDropZone() with object URL cleanup. */

import { register } from "./blocks.js";
import { DS } from "./runtime.js";
import { esc, has, pairs, safeHref } from "./helpers.js";
import { wireDropZone } from "./kit.js";

const demoSvg = (label, a = "var(--rust)", b = "var(--sun)", c = "var(--sky)") =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 640 360" role="img" aria-label="${esc(label)}">
    <rect width="640" height="360" fill="${a}"/>
    <circle cx="465" cy="118" r="56" fill="${b}" stroke="var(--ink)" stroke-width="4"/>
    <path d="M40 320 C120 150 280 150 360 320 Z" fill="${c}" stroke="var(--ink)" stroke-width="4"/>
    <path d="M250 320 C330 200 500 200 590 320 Z" fill="var(--mint)" stroke="var(--ink)" stroke-width="4"/>
    <text x="32" y="48" fill="var(--white)" font-family="sans-serif" font-weight="800" font-size="22">${esc(label)}</text>
  </svg>`;

const slideHtml = (inner, alt = "") => `${inner}<span class="um-alt">${esc(alt)}</span>`;

const renderSingleItem = (item) => {
  const { src = "", type = "", alt = "Media preview", label = "" } = item;
  const ext = String(src).split("?")[0].split(".").pop()?.toLowerCase() || "";
  const kind = (type || (["mp4", "webm", "mov", "ogg"].includes(ext) ? "video" : ["mp3", "wav", "m4a", "flac"].includes(ext) ? "audio" : "image")).toLowerCase();
  if (!src || kind === "svg") return demoSvg(label || alt || "Vector specimen");
  if (kind === "video") return `<video src="${esc(safeHref(src))}" controls playsinline preload="metadata" aria-label="${esc(alt)}"></video>`;
  if (kind === "audio") return `<audio src="${esc(safeHref(src))}" controls preload="metadata" aria-label="${esc(alt)}"></audio>`;
  return `<img src="${esc(safeHref(src))}" alt="${esc(alt)}" loading="lazy" decoding="async">`;
};

const renderMedia = (o = {}, _body = "", kids = []) => {
  const version = String(o.version || o.variant || o.type || "").toLowerCase();
  if (version === "compare") {
    const aLabel = o.before || "Before";
    const bLabel = o.after || "After";
    return `<figure class="um um-cmp" data-um-cmp style="--pos:50%">
      <div class="um-cmp-before">${demoSvg(aLabel, "var(--plum)", "var(--sun)", "var(--sky)")}</div>
      <div class="um-cmp-after">${demoSvg(bLabel, "var(--rust)", "var(--mint)", "var(--paper)")}</div>
      <div class="um-cmp-line" aria-hidden="true"></div>
      <input class="um-cmp-range" type="range" min="0" max="100" value="50" aria-label="Compare ${esc(aLabel)} and ${esc(bLabel)}">
    </figure>`;
  }

  const items = o.items
    ? pairs(o.items).map(([src, alt]) => (src.includes(".") || src.startsWith("http") || src.startsWith("/") ? { src, alt: alt || src } : { type: "svg", label: src, alt: alt || src }))
    : o.src
      ? [{ src: o.src, type: o.type || version, alt: o.alt || o.title || "Media preview" }]
      : kids.length
        ? kids.map((k, i) => ({ raw: k, alt: `Item ${i + 1}` }))
        : [
            { type: "svg", label: "Poster — Paper & Ink", alt: "Poster illustration in rust, sun, and sky" },
            { type: "svg", label: "Vector — Crisp Curves", alt: "Vector illustration showing geometric hills" },
            { type: "svg", label: "Palette — Live Tokens", alt: "Token-colored illustration that reacts to theme switches" },
          ];

  const multi = items.length > 1;
  const controls = has(o, "controls");
  const slides = items.map((it, i) => `<div class="um-slide${i === 0 ? " is-active" : ""}" data-um-slide="${i}">${slideHtml(it.raw || renderSingleItem(it), it.alt)}</div>`).join("");
  const arrows = multi ? `<button type="button" class="um-arrow prev" data-um-prev aria-label="Previous media">‹</button><button type="button" class="um-arrow next" data-um-next aria-label="Next media">›</button>` : "";
  const dots = multi ? `<div class="um-dots" role="tablist" aria-label="Media pages">${items.map((_, i) => `<button type="button" class="um-dot${i === 0 ? " is-active" : ""}" data-um-dot="${i}" role="tab" aria-selected="${i === 0}" aria-label="Show item ${i + 1}"></button>`).join("")}<span class="um-count" data-um-count aria-live="polite">1 / ${items.length}</span></div>` : "";

  return `<figure class="um${controls ? " lrdl-box" : ""}"${controls ? ' data-box="sm" data-um-controls' : ""} data-um tabindex="0"${multi ? ' role="region" aria-roledescription="carousel" aria-label="Media gallery"' : ""}>
    <div class="um-stage" data-um-stage>${slides}${arrows}</div>
    ${dots}
  </figure>`;
};

register({
  media: renderMedia,
  gallery: renderMedia,
  carousel: renderMedia,
  ...Object.fromEntries(["image", "video", "audio", "gif", "compare"].map((v) => [v, (o, b, k) => renderMedia({ version: v, ...o }, b, k)])),
});

DS.addWirer((root) => {
  root.querySelectorAll("[data-um]").forEach((host) => {
    if (host.__um) return;
    host.__um = true;
    const stage = host.querySelector("[data-um-stage]");
    const slides = [...host.querySelectorAll("[data-um-slide]")];
    const dots = [...host.querySelectorAll("[data-um-dot]")];
    const count = host.querySelector("[data-um-count]");
    if (!stage || !slides.length) return;
    let idx = 0;
    const go = (next, dir = 1) => {
      if (slides.length < 2) return;
      const target = (next + slides.length) % slides.length;
      if (target === idx) return;
      idx = target;
      stage.style.setProperty("--um-dx", `${dir > 0 ? 22 : -22}px`);
      slides.forEach((s, i) => s.classList.toggle("is-active", i === idx));
      dots.forEach((d, i) => { d.classList.toggle("is-active", i === idx); d.setAttribute("aria-selected", String(i === idx)); });
      if (count) count.textContent = `${idx + 1} / ${slides.length}`;
      DS.haptic?.("select", stage);
    };
    host.addEventListener("click", (e) => {
      if (e.target.closest("[data-um-prev]")) return go(idx - 1, -1);
      if (e.target.closest("[data-um-next]")) return go(idx + 1, 1);
      const dot = e.target.closest("[data-um-dot]");
      if (dot) { const i = Number(dot.dataset.umDot); go(i, i > idx ? 1 : -1); }
    });
    host.addEventListener("keydown", (e) => {
      if (e.target.closest("input, textarea, select")) return;
      if (e.key === "ArrowLeft") { e.preventDefault(); go(idx - 1, -1); }
      else if (e.key === "ArrowRight") { e.preventDefault(); go(idx + 1, 1); }
      else if (e.key === "Home") { e.preventDefault(); go(0, -1); }
      else if (e.key === "End") { e.preventDefault(); go(slides.length - 1, 1); }
    });

    let sx = 0, sy = 0, active = false;
    const cancelSwipe = () => { active = false; };
    stage.addEventListener("pointerdown", (e) => {
      if (e.pointerType === "mouse" && e.button !== 0) return;
      if (e.target.closest("button, video, audio")) return;
      sx = e.clientX; sy = e.clientY; active = true;
    });
    stage.addEventListener("pointerup", (e) => {
      if (!active) return;
      active = false;
      const dx = e.clientX - sx, dy = e.clientY - sy;
      if (Math.abs(dx) > 48 && Math.abs(dx) > Math.abs(dy) * 1.3) go(idx + (dx < 0 ? 1 : -1), dx < 0 ? 1 : -1);
    });
    stage.addEventListener("pointercancel", cancelSwipe);
    stage.addEventListener("pointerleave", cancelSwipe);

    wireDropZone(stage, {
      onFiles: (files) => {
        const f = files[0];
        if (!f || !slides[idx]) return;
        const slide = slides[idx];
        if (slide.__url) URL.revokeObjectURL(slide.__url);
        const url = URL.createObjectURL(f);
        slide.__url = url;
        const type = f.type.startsWith("video/") ? "video" : f.type.startsWith("audio/") ? "audio" : "image";
        slide.innerHTML = slideHtml(renderSingleItem({ src: url, type, alt: f.name }), f.name);
        DS.motion?.pop?.(slide);
      },
    });
  });

  root.querySelectorAll("[data-um-cmp]").forEach((cmp) => {
    if (cmp.__cmp) return;
    cmp.__cmp = true;
    const range = cmp.querySelector(".um-cmp-range");
    if (!range) return;
    let lastDetent = 50;
    range.addEventListener("input", () => {
      const v = Number(range.value);
      cmp.style.setProperty("--pos", `${v}%`);
      const d = v === 0 || v === 50 || v === 100 ? v : -1;
      if (d !== -1 && d !== lastDetent) { lastDetent = d; DS.haptic?.("tick", range); }
      else if (d === -1) lastDetent = -1;
    });
  });
});
