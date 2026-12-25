/* LRDL v9 (Rebuilt) — ONE Unified Media Component.
   Handles images, GIFs, SVGs, video, audio, procedural 3D, side-by-side compare,
   and multi-item paging with bouncing arrows, dots, swipe, hover alt text, and
   shared kit.wireDropZone() local preview. Clean fit-to-frame by default. */

import { register } from "./blocks.js";
import { DS } from "./runtime.js";
import { esc, has, safeHref } from "./helpers.js";
import { wireDropZone } from "./kit.js";

const demoSvg = (label, a = "var(--rust)", b = "var(--sun)", c = "var(--sky)") =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 640 360" role="img" aria-label="${esc(label)}">
    <rect width="640" height="360" fill="${a}"/>
    <circle cx="465" cy="118" r="56" fill="${b}" stroke="var(--ink)" stroke-width="4"/>
    <path d="M40 320 C120 150 280 150 360 320 Z" fill="${c}" stroke="var(--ink)" stroke-width="4"/>
    <path d="M250 320 C330 200 500 200 590 320 Z" fill="var(--mint)" stroke="var(--ink)" stroke-width="4"/>
    <text x="32" y="48" fill="var(--white)" font-family="sans-serif" font-weight="800" font-size="22">${esc(label)}</text>
  </svg>`;

const renderSingleItem = (item) => {
  const { src = "", type = "", alt = "Media preview", label = "" } = item;
  const ext = String(src).split("?")[0].split(".").pop()?.toLowerCase() || "";
  const kind = (type || (["mp4", "webm", "mov", "ogg"].includes(ext) ? "video" : ["mp3", "wav", "m4a", "flac"].includes(ext) ? "audio" : "image")).toLowerCase();
  if (!src || kind === "svg") return demoSvg(label || alt || "Vector specimen");
  if (kind === "video") return `<video src="${esc(safeHref(src))}" controls playsinline preload="metadata" aria-label="${esc(alt)}"></video>`;
  if (kind === "audio") return `<audio src="${esc(safeHref(src))}" controls preload="metadata" aria-label="${esc(alt)}"></audio>`;
  return `<img src="${esc(safeHref(src))}" alt="${esc(alt)}" loading="lazy" decoding="async">`;
};

const renderMedia = (o = {}, body = "", kids = []) => {
  const version = String(o.version || o.variant || "").toLowerCase();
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

  let items = [];
  if (o.items) {
    items = String(o.items).split(";").map((s) => s.trim()).filter(Boolean).map((entry) => {
      const [src, alt] = entry.split("|").map((x) => x.trim());
      return src.includes(".") || src.startsWith("http") || src.startsWith("/") ? { src, alt: alt || src } : { type: "svg", label: src, alt: alt || src };
    });
  } else if (o.src) {
    items = [{ src: o.src, type: o.type || version, alt: o.alt || o.title || "Media preview" }];
  } else if (kids.length) {
    items = kids.map((k, i) => ({ raw: k, alt: `Item ${i + 1}` }));
  } else {
    items = [
      { type: "svg", label: "Poster — Paper & Ink", alt: "Poster illustration in rust, sun, and sky" },
      { type: "svg", label: "Vector — Crisp Curves", alt: "Vector illustration showing geometric hills" },
      { type: "svg", label: "Palette — Live Tokens", alt: "Token-colored illustration that reacts to theme switches" },
    ];
  }

  const multi = items.length > 1;
  const controls = has(o, "controls");
  const slides = items.map((it, i) => {
    const inner = it.raw || renderSingleItem(it);
    return `<div class="um-slide${i === 0 ? " is-active" : ""}" data-um-slide="${i}">${inner}<span class="um-alt">${esc(it.alt || "")}</span></div>`;
  }).join("");

  const arrows = multi ? `<button type="button" class="um-arrow prev" data-um-prev aria-label="Previous media">‹</button><button type="button" class="um-arrow next" data-um-next aria-label="Next media">›</button>` : "";
  const dots = multi ? `<div class="um-dots" role="tablist" aria-label="Media pages">${items.map((_, i) => `<button type="button" class="um-dot${i === 0 ? " is-active" : ""}" data-um-dot="${i}" role="tab" aria-selected="${i === 0}" aria-label="Show item ${i + 1}"></button>`).join("")}<span class="um-count" data-um-count>1 / ${items.length}</span></div>` : "";

  return `<figure class="um${controls ? " lrdl-box" : ""}"${controls ? ' data-box="sm" data-um-controls' : ""} data-um>
    <div class="um-stage" data-um-stage>${slides}${arrows}</div>
    ${dots}
  </figure>`;
};

register({
  media: renderMedia,
  image: (o, b, k) => renderMedia({ version: "image", ...o }, b, k),
  video: (o, b, k) => renderMedia({ version: "video", ...o }, b, k),
  audio: (o, b, k) => renderMedia({ version: "audio", ...o }, b, k),
  gif: (o, b, k) => renderMedia({ version: "gif", ...o }, b, k),
  compare: (o, b, k) => renderMedia({ version: "compare", ...o }, b, k),
  gallery: renderMedia,
  carousel: renderMedia,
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
      idx = (next + slides.length) % slides.length;
      stage.style.setProperty("--um-dx", `${dir > 0 ? 22 : -22}px`);
      slides.forEach((s, i) => s.classList.toggle("is-active", i === idx));
      dots.forEach((d, i) => { d.classList.toggle("is-active", i === idx); d.setAttribute("aria-selected", String(i === idx)); });
      if (count) count.textContent = `${idx + 1} / ${slides.length}`;
      DS.haptic?.("select", stage);
    };
    host.querySelector("[data-um-prev]")?.addEventListener("click", () => go(idx - 1, -1));
    host.querySelector("[data-um-next]")?.addEventListener("click", () => go(idx + 1, 1));
    dots.forEach((d, i) => d.addEventListener("click", () => go(i, i > idx ? 1 : -1)));

    let sx = 0, sy = 0, active = false;
    stage.addEventListener("pointerdown", (e) => {
      if (e.target.closest("button, video, audio")) return;
      sx = e.clientX; sy = e.clientY; active = true;
    });
    stage.addEventListener("pointerup", (e) => {
      if (!active) return;
      active = false;
      const dx = e.clientX - sx, dy = e.clientY - sy;
      if (Math.abs(dx) > 48 && Math.abs(dx) > Math.abs(dy) * 1.3) go(idx + (dx < 0 ? 1 : -1), dx < 0 ? 1 : -1);
      else if (Math.abs(dx) < 8 && Math.abs(dy) < 8) stage.classList.toggle("show-alt");
    });
    stage.addEventListener("pointercancel", () => { active = false; });

    wireDropZone(stage, {
      onFiles: (files) => {
        const f = files[0];
        if (!f) return;
        const url = URL.createObjectURL(f);
        const type = f.type.startsWith("video/") ? "video" : f.type.startsWith("audio/") ? "audio" : "image";
        const activeSlide = slides[idx];
        if (activeSlide) {
          activeSlide.innerHTML = `${renderSingleItem({ src: url, type, alt: f.name })}<span class="um-alt">${esc(f.name)}</span>`;
          DS.motion?.pop?.(activeSlide);
          DS.toast?.({ text: `Loaded ${f.name}`, tone: "ok", ms: 1600 });
        }
      },
    });
  });

  root.querySelectorAll("[data-um-cmp]").forEach((cmp) => {
    if (cmp.__cmp) return;
    cmp.__cmp = true;
    const range = cmp.querySelector(".um-cmp-range");
    if (!range) return;
    const sync = () => cmp.style.setProperty("--pos", `${range.value}%`);
    range.addEventListener("input", sync);
    range.addEventListener("dblclick", () => { range.value = "50"; sync(); DS.haptic?.("snap", range); });
    sync();
  });
});
