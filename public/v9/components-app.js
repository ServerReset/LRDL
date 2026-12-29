/* LRDL v9 — App & Website Component Wrappers.
   Icons, illustrated profile photos, multi-person galleries, comments,
   notifications, chat threads, command palette, rating breakdowns,
   sparkline metrics, key-value details, activity timelines, and image grids.
   All thin wrappers delegating behavior to engine.js, backend.js, and scaffold.js. */

import { esc, has, list, pairs, num, uid, safeHref } from "./helpers.js";
import { DS } from "./runtime.js";

const { define } = DS.component;
const { box } = DS.ui;
const { ICONS, icon: iconSvg, portrait: portraitSvg, hash: hashSeed } = DS.res;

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
    return `<div class="lrdl-img-grid" data-img-grid>${tiles.map(([label, bg], i) => `<button type="button" class="ig-tile" data-ig-open="${esc(label)}">${DS.res.art(label, { variant: "tile", a: bg || "var(--sun)", index: i })}</button>`).join("")}</div>`;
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
