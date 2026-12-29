/* LRDL v9 — App & Website Component Wrappers.
   Icons, illustrated profile photos, multi-person galleries, comments,
   notifications, chat threads, command palette, rating breakdowns,
   sparkline metrics, key-value details, activity timelines, and image grids.
   All thin wrappers delegating behavior to engine.js, backend.js, and scaffold.js. */

import { esc, has, list, pairs, num, uid, safeHref } from "./helpers.js";
import { DS } from "./runtime.js";

const { define, surfaceAttrs } = DS.component;
const box = (o, def = {}) => `class="lrdl-box${def.cls ? " " + def.cls : ""}" ${surfaceAttrs(o, def)}`;

/* ---- Inline SVG Icon Library (stroke=currentColor, crisp 24x24 grid) ---- */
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

const iconSvg = (name, size = 20) => {
  const path = ICONS[name] || ICONS.sparkles;
  return `<svg class="lrdl-ico-svg" viewBox="0 0 24 24" width="${size}" height="${size}" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${path}</svg>`;
};

/* ---- Illustrated Portrait Generator (distinct people, palette tokens, offline) ---- */
const PERSON_PRESETS = [
  { bg: "var(--sun)", skin: "#f4c9a3", hair: "#2b1c12", shirt: "var(--rust)", style: "bob", glasses: false },
  { bg: "var(--sky)", skin: "#8d5524", hair: "#1a1410", shirt: "var(--mint)", style: "afro", glasses: true },
  { bg: "var(--mint)", skin: "#e0ac69", hair: "#3d2314", shirt: "var(--plum)", style: "short", glasses: false },
  { bg: "var(--rust)", skin: "#f1d3bd", hair: "#b55228", shirt: "var(--sun)", style: "bun", glasses: true },
  { bg: "var(--plum)", skin: "#c68642", hair: "#18140f", shirt: "var(--sky)", style: "cap", glasses: false },
  { bg: "var(--tint-sun)", skin: "#613618", hair: "#18140f", shirt: "var(--rust)", style: "curly", glasses: false },
];

const portraitSvg = (seed = 0, name = "Person") => {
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
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100" role="img" aria-label="${esc(name)}"><rect width="100" height="100" fill="${p.bg}"/><circle cx="82" cy="18" r="12" fill="#fff" opacity=".28"/>${hairBack}<path d="M16 100c3-20 17-30 34-30s31 10 34 30Z" fill="${p.shirt}" stroke="var(--ink)" stroke-width="3"/><rect x="43" y="61" width="14" height="14" rx="4" fill="${p.skin}" stroke="var(--ink)" stroke-width="2.5"/><circle cx="50" cy="45" r="20" fill="${p.skin}" stroke="var(--ink)" stroke-width="3"/><circle cx="42" cy="46" r="2.6" fill="var(--ink)"/><circle cx="58" cy="46" r="2.6" fill="var(--ink)"/>${glasses}<path d="M43 55c2.2 3.2 11.8 3.2 14 0" fill="none" stroke="var(--ink)" stroke-width="2.6" stroke-linecap="round"/>${hairFront}</svg>`;
};

const hashSeed = (str) => {
  let h = 0;
  for (let i = 0; i < str.length; i++) h = (h * 31 + str.charCodeAt(i)) | 0;
  return Math.abs(h);
};

/* ---- 1. icon (variant: plain | badge | circle | square; size: sm | md | lg | xl) ---- */
define("icon", {
  ownAttrs: ["tone"],
  render: (o) => {
    const name = String(o.name || o.icon || "sparkles").toLowerCase();
    const v = ["plain", "badge", "circle", "square"].includes(o.variant) ? o.variant : "plain";
    const size = ["sm", "md", "lg", "xl"].includes(o.size) ? o.size : "md";
    const px = size === "sm" ? 16 : size === "lg" ? 26 : size === "xl" ? 34 : 20;
    return `<span class="lrdl-icon" data-variant="${v}" data-size="${size}"${o.tone ? ` data-tone="${esc(o.tone)}"` : ""} role="img" aria-label="${esc(o.label || name)}">${iconSvg(name, px)}</span>`;
  },
});

define("icon-set", {
  render: (o) => {
    const names = o.items ? list(o.items) : Object.keys(ICONS).slice(0, 24);
    const v = ["plain", "badge", "circle", "square"].includes(o.variant) ? o.variant : "badge";
    const tones = ["sun", "mint", "sky", "rust"];
    return `<div class="lrdl-icon-set">${names.map((n, i) => `<div class="icon-tile" data-tone="${tones[i % tones.length]}"><span class="lrdl-icon" data-variant="${v}" data-size="md" data-tone="${tones[i % tones.length]}" aria-hidden="true">${iconSvg(n, 20)}</span><small>${esc(n)}</small></div>`).join("")}</div>`;
  },
});

/* ---- 2. profile (variant: card | banner | inline | mini) ---- */
define("profile", {
  ownAttrs: ["tone", "fill"],
  render: (o) => {
    const v = ["card", "banner", "inline", "mini"].includes(o.variant) ? o.variant : "card";
    const name = o.name || "Maya Chen";
    const handle = o.handle || "@mayachen";
    const bio = o.bio || "Design engineer building bold, tactile web interfaces.";
    const status = ["online", "away", "busy"].includes(o.status) ? `<i class="av-status is-${o.status}" aria-label="${o.status}"></i>` : "";
    const seed = o.seed !== undefined ? num(o.seed, 0) : hashSeed(name);
    const photo = o.src
      ? `<img src="${esc(safeHref(o.src))}" alt="${esc(name)}" data-guard-media>`
      : portraitSvg(seed, name);
    const stats = o.stats
      ? String(o.stats).split(/[|;]/).map((s) => s.trim()).filter(Boolean).map((s) => {
          const [k, ...rest] = s.split(":");
          return `<div><b>${esc(rest.join(":") || "")}</b><span>${esc(k || "")}</span></div>`;
        }).join("")
      : "";
    const verified = has(o, "verified") ? `<span class="pf-verified" title="Verified" aria-label="Verified">${iconSvg("verified", 16)}</span>` : "";
    const cta = o.cta !== "none" ? `<button type="button" class="btn" data-kind="${has(o, "following") ? "default" : "primary"}" data-size="sm" data-pf-follow aria-pressed="${has(o, "following")}">${has(o, "following") ? "Following" : esc(o.cta || "Follow")}</button>` : "";
    return `<article ${box(o, { box: v === "mini" ? "flat" : "md", lift: v === "card", cls: "lrdl-profile" })} data-variant="${v}">${v === "banner" ? `<div class="pf-cover"${o.tone ? ` data-tone="${esc(o.tone)}"` : ""}></div>` : ""}<div class="pf-top"><div class="pf-photo">${photo}${status}</div><div class="pf-id"><div class="pf-name"><b>${esc(name)}</b>${verified}</div><span class="pf-handle">${esc(handle)}</span></div>${cta}</div>${v !== "mini" && v !== "inline" ? `<p class="pf-bio">${esc(bio)}</p>` : ""}${stats && v !== "mini" ? `<div class="pf-stats">${stats}</div>` : ""}</article>`;
  },
  wire: (root) => {
    root.querySelectorAll("[data-pf-follow]").forEach((btn) => {
      if (btn.__pf) return; btn.__pf = true;
      btn.addEventListener("click", () => {
        const on = btn.getAttribute("aria-pressed") !== "true";
        btn.setAttribute("aria-pressed", String(on));
        btn.dataset.kind = on ? "default" : "primary";
        DS.text.swap(btn, on ? "Following" : "Follow", { effect: "fade", resize: false });
        DS.haptic?.(on ? "success" : "tap", btn);
      });
    });
  },
});

/* ---- 3. people (multi-image portraits: variant grid | cards | row | stack) ---- */
define("people", {
  ownAttrs: ["tone"],
  render: (o) => {
    const v = ["grid", "cards", "row", "stack"].includes(o.variant) ? o.variant : "grid";
    const raw = o.items || "Ada Lovelace|Architect;Grace Hopper|Systems;Alan Turing|Logic;Margaret Hamilton|Flight;Maya Chen|UI;Leo Park|Motion";
    const ppl = pairs(raw).map(([name, role], i) => ({ name, role: role || "Member", seed: i }));
    const max = num(o.max, ppl.length, 1, 12);
    const shown = ppl.slice(0, max);
    const extra = ppl.length > max ? `<span class="ppl-more">+${ppl.length - max}</span>` : "";
    if (v === "stack" || v === "row") {
      return `<div class="lrdl-people" data-variant="${v}" role="list" aria-label="${esc(o.label || "People")}">${shown.map((p) => `<div class="ppl-chip" role="listitem" title="${esc(p.name)} — ${esc(p.role)}"><div class="pf-photo is-sm">${portraitSvg(p.seed, p.name)}</div>${v === "row" ? `<span>${esc(p.name.split(" ")[0])}</span>` : ""}</div>`).join("")}${extra}</div>`;
    }
    return `<div class="lrdl-people" data-variant="${v}" role="list" aria-label="${esc(o.label || "Team")}">${shown.map((p) => `<figure class="ppl-card${v === "cards" ? " lrdl-box" : ""}"${v === "cards" ? ' data-box="sm" data-lift' : ""} role="listitem"><div class="ppl-img">${portraitSvg(p.seed, p.name)}</div><figcaption><b>${esc(p.name)}</b><small>${esc(p.role)}</small></figcaption></figure>`).join("")}</div>`;
  },
});

/* ---- 4. comment (social thread item with like toggle) ---- */
define("comment", {
  render: (o) => {
    const v = ["card", "flat", "nested"].includes(o.variant) ? o.variant : "card";
    const name = o.name || "Grace Hopper";
    const likes = num(o.likes, 12, 0);
    return `<article ${box(o, { box: v === "card" ? "sm" : "flat", cls: "lrdl-comment" })} data-variant="${v}"><div class="pf-photo is-sm">${portraitSvg(num(o.seed, hashSeed(name)), name)}</div><div class="cm-body"><div class="cm-head"><b>${esc(name)}</b><small>${esc(o.time || "2m ago")}</small></div><p>${esc(o.text || "This shared variant system makes every page feel cohesive without duplicating CSS.")}</p><div class="cm-actions"><button type="button" class="cm-act" data-cm-like data-count="${likes}" aria-pressed="false">${iconSvg("heart", 14)}<span>${likes}</span></button><button type="button" class="cm-act" data-cm-reply>${iconSvg("chat", 14)}<span>Reply</span></button></div></div></article>`;
  },
  wire: (root) => {
    root.querySelectorAll("[data-cm-like]").forEach((btn) => {
      if (btn.__lk) return; btn.__lk = true;
      btn.addEventListener("click", () => {
        const on = btn.getAttribute("aria-pressed") !== "true";
        const n = Number(btn.dataset.count || 0) + (on ? 1 : 0);
        btn.setAttribute("aria-pressed", String(on));
        btn.querySelector("span").textContent = String(n);
        DS.haptic?.(on ? "success" : "tap", btn);
      });
    });
    root.querySelectorAll("[data-cm-reply]").forEach((btn) => {
      if (btn.__rp) return; btn.__rp = true;
      btn.addEventListener("click", () => { DS.haptic?.("tap", btn); DS.toast?.({ text: "Reply composer ready", tone: "ok", ms: 1500 }); });
    });
  },
});

/* ---- 5. notification (unread dot, mark-as-read on click) ---- */
define("notification", {
  ownAttrs: ["tone"],
  render: (o) => {
    const unread = has(o, "unread");
    const ico = o.icon || "bell";
    return `<button type="button" ${box(o, { box: "sm", cls: `lrdl-notif${unread ? " is-unread" : ""}` })} data-notif aria-label="${esc(o.title || "Notification")}"><span class="lrdl-icon" data-variant="circle" data-size="sm" data-tone="${esc(o.tone || "sun")}" aria-hidden="true">${iconSvg(ico, 16)}</span><span class="nt-copy"><b>${esc(o.title || "New comment on your post")}</b><small>${esc(o.text || "Just now")}</small></span>${unread ? `<i class="nt-dot" aria-label="Unread"></i>` : ""}</button>`;
  },
  wire: (root) => {
    root.querySelectorAll("[data-notif]").forEach((el) => {
      if (el.__nt) return; el.__nt = true;
      el.addEventListener("click", () => {
        el.classList.remove("is-unread");
        el.querySelector(".nt-dot")?.remove();
        DS.haptic?.("tick", el);
      });
    });
  },
});

/* ---- 6. rating-summary (score + stars + 5->1 breakdown bars) ---- */
define("rating-summary", {
  render: (o) => {
    const score = num(o.score, 4.8, 0, 5);
    const total = num(o.total, 1284, 0);
    const counts = list(o.bars || "78|14|5|2|1").map((x) => num(x, 0, 0, 100));
    const bars = [5, 4, 3, 2, 1].map((s, i) => `<div class="rs-row"><span>${s}★</span><div class="rs-track"><i style="width:${counts[i] || 0}%"></i></div><small>${counts[i] || 0}%</small></div>`).join("");
    return `<div ${box(o, { box: "sm", cls: "lrdl-rating-sum" })}><div class="rs-head"><b>${score.toFixed(1)}</b><div><span class="tm-stars" aria-hidden="true">★★★★★</span><small>${total.toLocaleString()} reviews</small></div></div><div class="rs-bars">${bars}</div></div>`;
  },
});

/* ---- 7. chat (message bubbles + live send input) ---- */
define("chat", {
  render: (o) => {
    const raw = o.items || "in|Ada|Did the new bright palette pass contrast?;out|You|Every single one passed AA on the first run!;in|Ada|Love the full-bleed marquee too.";
    const msgs = String(raw).split(";").map((m) => m.trim()).filter(Boolean).map((m) => {
      const [side, who, ...rest] = m.split("|");
      return { side: side?.trim() === "out" ? "out" : "in", who: (who || "Ada").trim(), text: rest.join("|").trim() || m };
    });
    const bubbles = msgs.map((m) => `<div class="chat-msg is-${m.side}">${m.side === "in" ? `<div class="pf-photo is-xs">${portraitSvg(hashSeed(m.who), m.who)}</div>` : ""}<div class="chat-bubble"><b>${esc(m.who)}</b><p>${esc(m.text)}</p></div></div>`).join("");
    return `<div ${box(o, { box: "md", cls: "lrdl-chat" })} data-chat><div class="chat-log" data-chat-log aria-live="polite">${bubbles}</div><form class="chat-form" data-chat-form><input class="input" type="text" placeholder="Write a message…" aria-label="Message"><button type="submit" class="btn" data-kind="primary" data-size="sm" aria-label="Send">${iconSvg("send", 16)}</button></form></div>`;
  },
  wire: (root) => {
    root.querySelectorAll("[data-chat]").forEach((host) => {
      if (host.__ch) return; host.__ch = true;
      const log = host.querySelector("[data-chat-log]");
      const form = host.querySelector("[data-chat-form]");
      const inp = form?.querySelector("input");
      form?.addEventListener("submit", (e) => {
        e.preventDefault();
        const txt = (inp?.value || "").trim();
        if (!txt) return;
        const div = document.createElement("div");
        div.className = "chat-msg is-out";
        div.innerHTML = `<div class="chat-bubble"><b>You</b><p>${esc(txt)}</p></div>`;
        log.appendChild(div);
        DS.motion?.pop?.(div);
        inp.value = "";
        DS.haptic?.("tap", form);
      });
    });
  },
});

/* ---- 8. key-value (variant: rows | grid | card) ---- */
define("key-value", {
  render: (o) => {
    const v = ["rows", "grid", "card"].includes(o.variant) ? o.variant : "rows";
    const rows = pairs(o.items || "Status|Active;Plan|Studio Pro;Version|10.7;Contrast|AA+ Verified");
    return `<dl ${box(o, { box: v === "card" ? "sm" : "flat", cls: "lrdl-kv" })} data-variant="${v}">${rows.map(([k, val]) => `<div class="kv-row"><dt>${esc(k)}</dt><dd>${esc(val)}</dd></div>`).join("")}</dl>`;
  },
});

/* ---- 9. metric-row (KPI card with inline SVG sparkline) ---- */
define("metric-row", {
  ownAttrs: ["tone"],
  render: (o) => {
    const pts = list(o.points || "20|38|32|56|48|74|68|92").map((x) => num(x, 0, 0, 100));
    const max = Math.max(1, ...pts);
    const poly = pts.map((v, i) => `${((i / Math.max(1, pts.length - 1)) * 120).toFixed(1)},${(38 - (v / max) * 32).toFixed(1)}`).join(" ");
    return `<div ${box(o, { box: "sm", lift: true, cls: "lrdl-metric" })}${o.tone ? ` data-tone="${esc(o.tone)}"` : ""}><div class="mt-copy"><span class="stat-l">${esc(o.label || "Active Users")}</span><b>${esc(o.value || "14.2k")}</b><small>${esc(o.delta || "+18.4% this week")}</small></div><svg class="mt-spark" viewBox="0 0 120 42" aria-hidden="true"><polyline points="${poly}" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/></svg></div>`;
  },
});

/* ---- 10. cmdk (Command Palette button + Ctrl/Cmd+K modal with live filter) ---- */
define("cmdk", {
  render: (o) => {
    const id = uid("cmdk");
    const items = pairs(o.items || "Go to Boxes|#boxes;Go to Sliders|#sliders;Go to Forms|#forms;Go to App Kit|#app;Toggle Theme|#theme;Show Toast|#toast");
    return `<div class="lrdl-cmdk-wrap"><button type="button" class="lrdl-cmdk-btn" data-cmdk-open="${id}">${iconSvg("search", 16)}<span>${esc(o.label || "Quick command…")}</span><kbd class="kbd">⌘K</kbd></button><div id="${id}" class="lrdl-modal-backdrop" role="dialog" aria-modal="true" aria-label="Command palette" hidden><div class="lrdl-box lrdl-cmdk-card" data-box="lg"><div class="cmdk-head">${iconSvg("search", 18)}<input type="search" class="cmdk-inp" placeholder="Type a command…" autocomplete="off" aria-label="Filter commands"><button type="button" class="modal-x" data-cmdk-close aria-label="Close">×</button></div><div class="cmdk-list" role="listbox">${items.map(([label, href]) => `<a class="cmdk-item" href="${esc(safeHref(href))}" role="option" data-cmdk-item>${esc(label)}</a>`).join("")}</div></div></div></div>`;
  },
  wire: (root) => {
    root.querySelectorAll("[data-cmdk-open]").forEach((btn) => {
      if (btn.__ck) return; btn.__ck = true;
      const modal = document.getElementById(btn.dataset.cmdkOpen);
      if (!modal) return;
      const inp = modal.querySelector(".cmdk-inp");
      const items = [...modal.querySelectorAll("[data-cmdk-item]")];
      let offEsc = null, restore = null;
      const close = () => { if (modal.hidden) return; modal.hidden = true; offEsc?.(); offEsc = null; restore?.(); restore = null; };
      const open = () => { restore = DS.guard.focusRestore(btn); modal.hidden = false; inp.value = ""; items.forEach((a) => (a.hidden = false)); offEsc = DS.guard.escape(() => { close(); return true; }); inp.focus(); DS.haptic?.("open", modal); };
      btn.addEventListener("click", open);
      modal.addEventListener("click", (e) => { if (e.target === modal || e.target.closest("[data-cmdk-close]") || e.target.closest("[data-cmdk-item]")) close(); });
      inp.addEventListener("input", () => { const q = inp.value.trim().toLowerCase(); items.forEach((a) => { a.hidden = q && !a.textContent.toLowerCase().includes(q); }); });
    });
  },
});

/* ---- 11. image-grid (colorful vector photo gallery + click lightbox) ---- */
define("image-grid", {
  render: (o) => {
    const tiles = pairs(o.items || "Studio Dusk|var(--rust);Sunlit Grid|var(--sun);Harbor Sky|var(--sky);Mint Field|var(--mint);Night Plum|var(--plum);Paper Stack|var(--tint-sun)");
    const art = (label, bg, i) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 320 220" role="img" aria-label="${esc(label)}"><rect width="320" height="220" fill="${bg}"/><circle cx="${70 + (i * 41) % 180}" cy="${68 + (i * 19) % 50}" r="${34 + (i % 3) * 8}" fill="var(--white)" opacity=".32" stroke="var(--ink)" stroke-width="3"/><path d="M0 170 Q90 ${110 + (i % 3) * 20} 180 165 T320 155 V220 H0Z" fill="var(--ink)" opacity=".18"/><text x="18" y="200" fill="${bg === "var(--plum)" || bg === "var(--rust)" ? "var(--on-plum)" : "var(--ink)"}" font-family="sans-serif" font-weight="900" font-size="18">${esc(label)}</text></svg>`;
    return `<div class="lrdl-img-grid" data-img-grid>${tiles.map(([label, bg], i) => `<button type="button" class="ig-tile" data-ig-open="${esc(label)}">${art(label, bg || "var(--sun)", i)}</button>`).join("")}</div>`;
  },
  wire: (root) => {
    root.querySelectorAll("[data-ig-open]").forEach((tile) => {
      if (tile.__ig) return; tile.__ig = true;
      tile.addEventListener("click", () => {
        DS.haptic?.("open", tile);
        DS.toast?.({ text: `Opened: ${tile.dataset.igOpen}`, tone: "ok", ms: 1600 });
      });
    });
  },
});
