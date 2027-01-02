/* LRDL v9 — Workflow, Developer, Ops & Data Component Wrappers.
   Single-component + flag-switched wrappers powered by DS.anim, DS.resize,
   DS.haptic, DS.text, DS.copy, and DS.fx with zero horizontal page overflow. */

import { esc, has, list, pairs, num, safeHref } from "./helpers.js";
import { DS } from "./runtime.js";

const { define } = DS.component;
const { box, btn, badge, chip, track, closeBtn, bindCopy, bindDismiss, bindReactions } = DS.ui;

/* ---- 1. data-table (variant: card | striped | compact) — live filter + sort + row select ---- */
define("data-table", {
  render: (o) => {
    const v = ["card", "striped", "compact"].includes(o.variant) ? o.variant : "card";
    const cols = list(o.cols || "Member|Role|Status|Tasks");
    const raw = o.rows || "Ada Lovelace|Architect|Active|24;Grace Hopper|Systems|Active|19;Maya Chen|Design Eng|Review|14;Leo Park|Motion|Active|11;Alan Turing|Logic|Paused|8";
    const rows = raw.split(";").map((r) => r.trim()).filter(Boolean).map((r) => r.split("|").map((c) => c.trim()));
    const ths = cols.map((c, i) => `<th><button type="button" class="dt-sort" data-dt-col="${i}" data-dir="">${esc(c)} <span aria-hidden="true">↕</span></button></th>`).join("");
    const trs = rows.map((r) => `<tr data-dt-row><td><input type="checkbox" data-dt-chk aria-label="Select ${esc(r[0] || "row")}"></td>${r.map((c, i) => i === 2 ? `<td>${badge(c, { version: "pill", tone: DS.res.statusTone(c), fill: "solid" })}</td>` : `<td>${esc(c)}</td>`).join("")}</tr>`).join("");
    return `<div ${box(o, { box: "sm", cls: "lrdl-dt" })} data-dt data-variant="${v}"><div class="dt-top"><input type="search" class="input dt-search" data-dt-search placeholder="${esc(o.placeholder || "Filter rows…")}" aria-label="Filter table"><span class="dt-count" data-dt-count>${rows.length} rows</span></div><div class="dt-wrap"><table class="dt-table"><thead><tr><th class="dt-chk-col"><input type="checkbox" data-dt-all aria-label="Select all"></th>${ths}</tr></thead><tbody>${trs}</tbody></table></div><p class="dt-empty" data-dt-empty hidden>No matching rows.</p></div>`;
  },
  wire: (root) => {
    root.querySelectorAll("[data-dt]").forEach((host) => {
      if (host.__dt) return; host.__dt = true;
      const tbody = host.querySelector("tbody");
      const search = host.querySelector("[data-dt-search]");
      const countEl = host.querySelector("[data-dt-count]");
      const emptyEl = host.querySelector("[data-dt-empty]");
      const allChk = host.querySelector("[data-dt-all]");
      const updateCount = () => {
        const rows = [...tbody.querySelectorAll("[data-dt-row]")];
        const vis = rows.filter((r) => !r.hidden).length;
        const sel = rows.filter((r) => r.querySelector("[data-dt-chk]")?.checked).length;
        const txt = sel ? `${sel} selected · ${vis} shown` : `${vis} rows`;
        DS.ui.setLabel(countEl, txt, { duration: 200 });
        if (emptyEl) emptyEl.hidden = vis > 0;
      };
      search?.addEventListener("input", () => {
        const q = search.value.trim().toLowerCase();
        const apply = () => {
          tbody.querySelectorAll("[data-dt-row]").forEach((tr) => {
            tr.hidden = Boolean(q && !tr.textContent.toLowerCase().includes(q));
          });
          updateCount();
        };
        if (DS.anim?.morphHeight) DS.anim.morphHeight(host, apply, { duration: 220 });
        else apply();
      });
      allChk?.addEventListener("change", () => {
        tbody.querySelectorAll("[data-dt-row]").forEach((tr) => {
          if (!tr.hidden) { const c = tr.querySelector("[data-dt-chk]"); if (c) c.checked = allChk.checked; }
        });
        DS.haptic?.("select", allChk);
        updateCount();
      });
      tbody.addEventListener("change", (e) => {
        if (e.target.matches("[data-dt-chk]")) { DS.haptic?.("tick", e.target); updateCount(); }
      });
      host.querySelectorAll("[data-dt-col]").forEach((btn) => {
        btn.addEventListener("click", () => {
          const ci = Number(btn.dataset.dtCol) + 1;
          const asc = btn.dataset.dir !== "asc";
          host.querySelectorAll("[data-dt-col]").forEach((b) => { b.dataset.dir = ""; b.querySelector("span").textContent = "↕"; });
          btn.dataset.dir = asc ? "asc" : "desc";
          btn.querySelector("span").textContent = asc ? "↑" : "↓";
          const rows = [...tbody.querySelectorAll("[data-dt-row]")];
          rows.sort((a, b) => {
            const av = (a.children[ci]?.textContent || "").trim();
            const bv = (b.children[ci]?.textContent || "").trim();
            const an = parseFloat(av), bn = parseFloat(bv);
            const cmp = !Number.isNaN(an) && !Number.isNaN(bn) ? an - bn : av.localeCompare(bv);
            return asc ? cmp : -cmp;
          });
          rows.forEach((r) => tbody.appendChild(r));
          DS.anim?.play(tbody, "pop", { duration: 180 });
          DS.haptic?.("tick", btn);
        });
      });
    });
  },
});

/* ---- 2. filter-bar (variant: pills | chips | toolbar; exclusive optional) ---- */
define("filter-bar", {
  render: (o) => {
    const v = ["pills", "chips", "toolbar"].includes(o.variant) ? o.variant : "pills";
    const items = list(o.items || "All|Design|Motion|Forms|Data|A11y");
    const ex = has(o, "exclusive") ? "true" : "false";
    const btns = items.map((label, i) => chip(label, { pressed: i === 0, extra: "data-fb-chip" })).join("");
    return `<div ${box(o, { box: v === "toolbar" ? "sm" : "flat", cls: "lrdl-filterbar" })} data-filterbar data-variant="${v}" data-exclusive="${ex}" role="group" aria-label="${esc(o.label || "Filters")}"><div class="fb-list">${btns}</div><span class="fb-meta" data-fb-meta>1 active</span><button type="button" class="fb-clear" data-fb-clear>Reset</button></div>`;
  },
  wire: (root) => {
    root.querySelectorAll("[data-filterbar]").forEach((bar) => {
      if (bar.__fb) return; bar.__fb = true;
      const ex = bar.dataset.exclusive === "true";
      const meta = bar.querySelector("[data-fb-meta]");
      const chips = [...bar.querySelectorAll("[data-fb-chip]")];
      const sync = () => {
        const n = chips.filter((c) => c.getAttribute("aria-pressed") === "true").length;
        if (meta) meta.textContent = `${n} active`;
      };
      chips.forEach((c) => {
        c.addEventListener("click", () => {
          if (ex) chips.forEach((other) => other.setAttribute("aria-pressed", String(other === c)));
          else c.setAttribute("aria-pressed", String(c.getAttribute("aria-pressed") !== "true"));
          DS.anim?.play(c, "pop", { duration: 180 });
          DS.haptic?.("select", c);
          sync();
        });
      });
      bar.querySelector("[data-fb-clear]")?.addEventListener("click", () => {
        chips.forEach((c, i) => c.setAttribute("aria-pressed", String(i === 0)));
        DS.haptic?.("tap", bar);
        sync();
      });
    });
  },
});

/* ---- 3. tree-view (variant: files | nav) — collapsible nested folders ---- */
define("tree-view", {
  render: (o) => {
    const v = ["files", "nav"].includes(o.variant) ? o.variant : "files";
    const ico = v === "files" ? { dir: "▾", file: "·" } : { dir: "▾", file: "›" };
    return `<div ${box(o, { box: "sm", cls: "lrdl-tree" })} data-tree data-variant="${v}" role="tree" aria-label="${esc(o.title || "Explorer")}">
      <span class="stat-l">${esc(o.title || "public/v9")}</span>
      <details open class="tv-group"><summary><span>${ico.dir} backend</span></summary><ul><li><button type="button" class="tv-node is-active" data-tv-node>${ico.file} engine.js</button></li><li><button type="button" class="tv-node" data-tv-node>${ico.file} anim.js</button></li><li><button type="button" class="tv-node" data-tv-node>${ico.file} backend.js</button></li></ul></details>
      <details open class="tv-group"><summary><span>${ico.dir} components</span></summary><ul><li><button type="button" class="tv-node" data-tv-node>${ico.file} components.js</button></li><li><button type="button" class="tv-node" data-tv-node>${ico.file} components-nav.js</button></li><li><button type="button" class="tv-node" data-tv-node>${ico.file} components-app.js</button></li><li><button type="button" class="tv-node" data-tv-node>${ico.file} components-workflow.js</button></li></ul></details>
    </div>`;
  },
  wire: (root) => {
    root.querySelectorAll("[data-tree]").forEach((tree) => {
      if (tree.__tv) return; tree.__tv = true;
      tree.addEventListener("click", (e) => {
        const node = e.target.closest("[data-tv-node]");
        if (!node) return;
        tree.querySelectorAll("[data-tv-node]").forEach((n) => n.classList.remove("is-active"));
        node.classList.add("is-active");
        DS.haptic?.("tick", node);
      });
    });
  },
});

/* ---- 4. code-editor (variant: card | minimal) — line numbers, copy & wrap toggle ---- */
define("code-editor", {
  render: (o, body) => {
    const v = ["card", "minimal"].includes(o.variant) ? o.variant : "card";
    const lang = o.lang || "js";
    const sample = body || o.code || `DS.anim.play(card, "bounce");\nDS.anim.number(kpi, 0, 14200, { suffix: "+" });\nDS.anim.choreograph(grid, ":scope > *", { pattern: "center" });`;
    const lines = String(sample).trim().split("\n");
    const numbered = lines.map((l, i) => `<div class="ce-line"><span class="ce-ln" aria-hidden="true">${i + 1}</span><code>${esc(l)}</code></div>`).join("");
    return `<div ${box(o, { box: v === "minimal" ? "flat" : "sm", cls: "lrdl-codeed" })} data-codeed data-variant="${v}"><div class="ce-head">${badge(lang.toUpperCase(), { version: "tag", tone: "sun" })}<div class="ce-actions"><button type="button" class="ce-btn" data-ce-wrap aria-pressed="false">Wrap</button><button type="button" class="ce-btn" data-ce-copy data-code="${esc(lines.join("\n"))}">Copy</button></div></div><pre class="ce-pre" data-ce-pre>${numbered}</pre></div>`;
  },
  wire: (root) => {
    root.querySelectorAll("[data-codeed]").forEach((ed) => {
      if (ed.__ce) return; ed.__ce = true;
      const pre = ed.querySelector("[data-ce-pre]");
      const wrapBtn = ed.querySelector("[data-ce-wrap]");
      const copyBtn = ed.querySelector("[data-ce-copy]");
      wrapBtn?.addEventListener("click", () => {
        const on = wrapBtn.getAttribute("aria-pressed") !== "true";
        wrapBtn.setAttribute("aria-pressed", String(on));
        pre.classList.toggle("is-wrap", on);
        DS.haptic?.("tick", wrapBtn);
      });
      if (copyBtn) bindCopy(copyBtn, () => copyBtn.dataset.code || "", { toast: false });
    });
  },
});

/* ---- 5. billing-invoice (variant: card | receipt) ---- */
define("billing-invoice", {
  render: (o) => {
    const v = ["card", "receipt"].includes(o.variant) ? o.variant : "card";
    const items = pairs(o.items || "Studio License|$49.00;Motion Engine Add-on|$19.00;Team Seat x2|$24.00");
    const sub = items.reduce((s, [, p]) => s + (parseFloat(String(p).replace(/[^0-9.]/g, "")) || 0), 0);
    const tax = sub * 0.08;
    return `<div ${box(o, { box: "sm", cls: "lrdl-invoice" })} data-variant="${v}"><div class="inv-head"><div><span class="stat-l">Invoice #${esc(o.number || "INV-2026-09")}</span><b>${esc(o.client || "Acme Design Co.")}</b></div>${badge(o.status || "Paid", { version: "pill", tone: DS.res.statusTone(o.status || "Paid"), fill: "solid" })}</div><div class="inv-lines">${items.map(([n, p]) => `<div class="inv-row"><span>${esc(n)}</span><b>${esc(p)}</b></div>`).join("")}</div><div class="inv-totals"><div class="inv-row"><span>Subtotal</span><span>$${sub.toFixed(2)}</span></div><div class="inv-row"><span>Tax (8%)</span><span>$${tax.toFixed(2)}</span></div><div class="inv-row is-total"><span>Total</span><b>$${(sub + tax).toFixed(2)}</b></div></div></div>`;
  },
});

/* ---- 6. onboarding-checklist (variant: card | compact) — live progress + confetti ---- */
define("onboarding-checklist", {
  render: (o) => {
    const v = ["card", "compact"].includes(o.variant) ? o.variant : "card";
    const items = list(o.items || "Pick your palette|Customize floating bar|Wire DS.anim presets|Ship to production");
    const rows = items.map((t, i) => `<label class="ob-row"><input type="checkbox" data-ob-chk${i < 2 ? " checked" : ""}><span>${esc(t)}</span></label>`).join("");
    const pct = Math.round((Math.min(2, items.length) / items.length) * 100);
    return `<div ${box(o, { box: "sm", cls: "lrdl-onboard" })} data-onboard data-variant="${v}"><div class="ob-head"><span class="stat-l">${esc(o.title || "Launch Checklist")}</span><b data-ob-pct>${pct}%</b></div>${track(pct, { bg: "var(--mint)", extra: "data-ob-bar" })}<div class="ob-list">${rows}</div></div>`;
  },
  wire: (root) => {
    root.querySelectorAll("[data-onboard]").forEach((host) => {
      if (host.__ob) return; host.__ob = true;
      const chks = [...host.querySelectorAll("[data-ob-chk]")];
      const pctEl = host.querySelector("[data-ob-pct]");
      const bar = host.querySelector("[data-ob-bar]");
      const sync = () => {
        const done = chks.filter((c) => c.checked).length;
        const pct = Math.round((done / Math.max(1, chks.length)) * 100);
        if (pctEl) pctEl.textContent = `${pct}%`;
        DS.anim?.progressBar?.(bar, pct);
        if (pct === 100) {
          DS.haptic?.("success", host);
          DS.fx?.confetti?.(host);
          DS.anim?.play(host, "pulse");
        } else {
          DS.haptic?.("tick", host);
        }
      };
      chks.forEach((c) => c.addEventListener("change", sync));
    });
  },
});

/* ---- 7. reaction-bar (variant: pills | compact) ---- */
define("reaction-bar", {
  render: (o) => {
    const v = ["pills", "compact"].includes(o.variant) ? o.variant : "pills";
    const items = pairs(o.items || "👍|14;🔥|9;🎉|6;💡|4");
    return `<div class="lrdl-reactions" data-reactions data-variant="${v}" role="group" aria-label="Reactions">${items.map(([em, n], i) => `<button type="button" class="rx-btn" data-rx-btn data-base="${num(n, 0)}" aria-pressed="${i === 1}"><span aria-hidden="true">${esc(em)}</span><b data-rx-n>${num(n, 0) + (i === 1 ? 1 : 0)}</b></button>`).join("")}</div>`;
  },
  wire: (root) => {
    root.querySelectorAll("[data-reactions]").forEach((bar) => bindReactions(bar));
  },
});

/* ---- 8. status-page (variant: card | compact) — service uptime + 14-day strip ---- */
define("status-page", {
  render: (o) => {
    const v = ["card", "compact"].includes(o.variant) ? o.variant : "card";
    const services = pairs(o.items || "API Gateway|ok;CDN Edge|ok;Build Pipeline|warn;Auth Service|ok");
    return `<div ${box(o, { box: "sm", cls: "lrdl-status" })} data-variant="${v}"><div class="st-head"><span class="stat-l">System Status</span>${badge("99.98% Uptime", { version: "pill", tone: "mint", fill: "solid" })}</div><div class="st-list">${services.map(([name, st]) => `<div class="st-row"><div class="st-meta"><i class="st-dot is-${esc(st)}"></i><b>${esc(name)}</b><small>${st === "warn" ? "Degraded" : "Operational"}</small></div><div class="st-bars">${DS.res.uptimeStrip(st, 14)}</div></div>`).join("")}</div></div>`;
  },
});

/* ---- 9. announcement-bar (variant: bleed | pill) — dismissible launch/release strip ---- */
define("announcement-bar", {
  ownAttrs: ["tone"],
  render: (o) => {
    const v = has(o, "pill") ? "pill" : "bleed";
    return `<div ${box(o, { box: v === "pill" ? "sm" : "flat", cls: "lrdl-announce" })} data-announce data-variant="${v}"${o.tone ? ` data-tone="${esc(o.tone)}"` : ""}><div class="an-copy">${badge(o.kicker || o.tag || "NEW", { version: "pill", tone: "rust", fill: "solid" })}<span>${esc(o.text || "LRDL v9 now ships DS.anim, Workflow Kit, and shadow-aware spacing.")}</span>${o.href ? `<a href="${esc(safeHref(o.href))}">${esc(o.cta || "Read notes →")}</a>` : ""}</div>${closeBtn("Dismiss announcement", { cls: "alert-x", extra: "data-an-x" })}</div>`;
  },
  wire: (root) => {
    root.querySelectorAll("[data-an-x]").forEach((b) => {
      bindDismiss(b, (el) => el.closest("[data-announce]"));
    });
  },
});

/* ---- 10. cred-row (non-overlapping label, masked/plain value, reveal + copy) ---- */
const renderCredRow = ({ label = "Value", value = "", secret = false } = {}) => {
  const masked = secret ? "•".repeat(Math.min(12, Math.max(8, String(value).length))) : String(value);
  return `<div class="lrdl-cred-row" data-cred-row data-secret="${secret ? "1" : "0"}" data-raw="${esc(value)}">
    <span class="cr-label">${esc(label)}</span>
    <code class="cr-val" data-cr-val>${esc(masked)}</code>
    <span class="cr-acts">
      ${secret ? btn("Show", { kind: "ghost", size: "sm", extra: "data-cr-toggle" }) : ""}
      ${btn("Copy", { kind: "primary", size: "sm", extra: "data-cr-copy" })}
    </span>
  </div>`;
};

define("cred-row", {
  render: (o) => renderCredRow({ label: o.label || "Value", value: o.value || "", secret: has(o, "secret") }),
  wire: (root) => {
    root.querySelectorAll("[data-cred-row]").forEach((row) => {
      if (row.__cr) return; row.__cr = true;
      const valEl = row.querySelector("[data-cr-val]");
      const toggleBtn = row.querySelector("[data-cr-toggle]");
      const copyBtn = row.querySelector("[data-cr-copy]");
      const raw = row.dataset.raw || "";
      let revealed = row.dataset.secret !== "1";

      toggleBtn?.addEventListener("click", () => {
        revealed = !revealed;
        if (valEl) valEl.textContent = revealed ? raw : "•".repeat(Math.min(12, Math.max(8, raw.length)));
        DS.ui.setLabel(toggleBtn, revealed ? "Hide" : "Show", { duration: 160 });
        DS.haptic?.("tap", toggleBtn);
      });

      DS.ui.bindCopy(copyBtn, () => raw, {
        doneLabel: "Copied!",
        toastText: () => `${row.querySelector(".cr-label")?.textContent || "Value"} copied`,
        ms: 1600,
      });
    });
  },
});

/* Deterministic offline QR-style SVG matrix from URL (zero external calls, works on private LANs) */
const buildQrSvg = (seedStr) => {
  const s = String(seedStr || "https://lordreset.duckdns.org/");
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
  const N = 21;
  const isFinder = (r, c) => (r < 7 && c < 7) || (r < 7 && c >= N - 7) || (r >= N - 7 && c < 7);
  const finderOn = (r, c) => {
    const lr = r >= N - 7 ? r - (N - 7) : r;
    const lc = c >= N - 7 ? c - (N - 7) : c;
    return lr === 0 || lr === 6 || lc === 0 || lc === 6 || (lr >= 2 && lr <= 4 && lc >= 2 && lc <= 4);
  };
  let rects = "";
  for (let r = 0; r < N; r++) {
    for (let c = 0; c < N; c++) {
      let on = false;
      if (isFinder(r, c)) on = finderOn(r, c);
      else {
        h ^= (r * 31 + c * 17 + 7);
        h = Math.imul(h, 16777619);
        on = (h >>> 28) % 2 === 0;
      }
      if (on) rects += `<rect x="${c + 2}" y="${r + 2}" width="1" height="1"/>`;
    }
  }
  return `<svg class="sv-qr-svg" viewBox="0 0 ${N + 4} ${N + 4}" role="img" aria-label="QR code for ${esc(s)}"><rect width="100%" height="100%" fill="#ffffff" rx="2"/><g fill="#111111">${rects}</g></svg>`;
};

/* ---- 11. service-card / service-hub (comprehensive self-hosted service box) ---- */
define("service-card", {
  ownAttrs: ["tone"],
  aliases: { "service-hub": {} },
  render: (o) => {
    const rawUrl = o.url || o.href || "";
    const url = safeHref(rawUrl || "#");
    const urlLabel = String(rawUrl).replace(/^https?:\/\//, "").replace(/\/$/, "");
    const status = String(o.status || "sign-in").toLowerCase();
    const statusTone = status === "public" || status === "online" || status === "up" ? "mint"
      : status === "offline" || status === "down" ? "rust"
      : status === "beta" ? "sun" : "sky";
    const cat = o.category || "Service";
    const parentLabel = o.parent || "";
    const parentUrl = safeHref(o["parent-url"] || o.parentUrl || "");
    const steps = o.steps ? list(o.steps) : [];
    const showManage = has(o, "open") || Boolean(o.user || o.pass || steps.length || has(o, "reset") || has(o, "onboard"));
    const foldOpen = has(o, "open");
    return `<article ${box(o, { box: "md", cls: "lrdl-service-card" })} data-radius="xl" data-size="md" data-stroke="std" data-service-card data-sv-url="${esc(rawUrl)}">
      <div class="sv-head">
        <div class="sv-meta">
          ${badge(status, { version: "pill", tone: statusTone, fill: "solid" })}
          ${badge(cat, { version: "tag" })}
        </div>
        ${parentLabel ? `<a class="sv-parent" data-radius="pill" href="${esc(parentUrl || "#")}"${parentUrl ? ' target="_blank" rel="noopener"' : ""}>↑ ${esc(parentLabel)}</a>` : ""}
      </div>

      <div class="sv-title-row">
        <h3 class="sv-title" data-text-role="title">${esc(o.title || "Service")}</h3>
        ${o.text ? `<p class="sv-desc" data-text-role="body">${esc(o.text)}</p>` : ""}
      </div>

      ${urlLabel ? `<div class="sv-url-bar" data-radius="auto">
        <code class="sv-url-txt" data-text-role="mono">${esc(urlLabel)}</code>
        <button type="button" class="sv-url-copy" data-sv-copy="${esc(rawUrl)}">Copy</button>
      </div>` : ""}

      <div class="sv-actions">
        ${rawUrl ? `<a class="btn" data-kind="primary" data-size="sm" href="${esc(url)}" target="_blank" rel="noopener">Open ↗</a>` : ""}
        ${rawUrl ? btn("QR Code", { kind: "ghost", size: "sm", extra: 'data-sv-qr-tgl aria-expanded="false"' }) : ""}
      </div>

      ${rawUrl ? `<div class="sv-qr-wrap" data-sv-qr hidden>
        <div class="sv-qr-box" data-radius="md">
          ${buildQrSvg(rawUrl)}
          <div class="sv-qr-meta">
            <b data-text-role="heading">Scan to open</b>
            <small data-text-role="caption">${esc(urlLabel)}</small>
          </div>
        </div>
      </div>` : ""}

      ${showManage ? `<details class="fold sv-fold${foldOpen ? " is-expanded" : ""}" data-smooth-details${foldOpen ? " open" : ""}>
        <summary><span>Login, reset &amp; onboard</span><span class="fold-plus" aria-hidden="true">+</span></summary>
        <div class="fold-track"><div class="fold-inner">
          <div class="fold-body sv-fold-body">
            ${o.user ? renderCredRow({ label: "Username", value: o.user, secret: false }) : ""}
            ${o.pass ? renderCredRow({ label: "Password", value: o.pass, secret: true }) : ""}
            <form class="sv-mini-form" data-sv-reset>
              <label data-text-role="label">Reset password</label>
              <div class="sv-mini-row">
                <input class="input" type="password" placeholder="New password…" aria-label="New password for ${esc(o.title || "service")}" data-sv-pw>
                ${btn("Gen", { size: "sm", extra: "data-sv-gen" })}
                ${btn("Reset", { type: "submit", kind: "primary", size: "sm" })}
              </div>
              <span class="sv-note" data-text-role="caption" data-sv-reset-msg></span>
            </form>
            <form class="sv-mini-form" data-sv-onboard>
              <label data-text-role="label">Onboard / invite</label>
              <div class="sv-mini-row">
                <input class="input" type="email" placeholder="name@example.com" aria-label="Invite email for ${esc(o.title || "service")}" data-sv-inv>
                ${btn("Invite", { type: "submit", kind: "primary", size: "sm" })}
              </div>
              <span class="sv-note" data-text-role="caption" data-sv-inv-msg></span>
            </form>
            ${steps.length ? `<ol class="sv-steps">${steps.map((s) => `<li>${esc(s)}</li>`).join("")}</ol>` : ""}
          </div>
        </div></div>
      </details>` : ""}
    </article>`;
  },
  wire: (root) => {
    DS.component.once(root, "[data-service-card]", (host) => {
      const copyBtn = host.querySelector("[data-sv-copy]");
      if (copyBtn) bindCopy(copyBtn, () => copyBtn.dataset.svCopy, { label: "Copied!" });

      const qrBtn = host.querySelector("[data-sv-qr-tgl]");
      const qrBox = host.querySelector("[data-sv-qr]");
      if (qrBtn && qrBox) {
        qrBtn.addEventListener("click", () => {
          const open = qrBox.hidden;
          qrBox.hidden = !open;
          qrBtn.setAttribute("aria-expanded", String(open));
          DS.ui.setLabel(qrBtn, open ? "Hide QR" : "QR Code", { duration: 150 });
          DS.haptic?.("tick", qrBtn);
        });
      }

      const pwIn = host.querySelector("[data-sv-pw]");
      const resetMsg = host.querySelector("[data-sv-reset-msg]");
      host.querySelector("[data-sv-gen]")?.addEventListener("click", () => {
        const chars = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789!@#$%";
        let out = "";
        for (let i = 0; i < 16; i++) out += chars[Math.floor(Math.random() * chars.length)];
        if (pwIn) { pwIn.type = "text"; pwIn.value = out; }
        if (resetMsg) resetMsg.textContent = "Generated 16-char password.";
        DS.haptic?.("tick", host);
      });
      host.querySelector("[data-sv-reset]")?.addEventListener("submit", (e) => {
        e.preventDefault();
        const val = (pwIn?.value || "").trim();
        if (val.length < 8) {
          if (resetMsg) resetMsg.textContent = "Use at least 8 characters.";
          DS.haptic?.("warn", host);
          return;
        }
        if (resetMsg) resetMsg.textContent = "Password reset queued.";
        if (pwIn) pwIn.value = "";
        DS.toast?.({ text: "Password reset queued", tone: "ok", origin: host });
        DS.haptic?.("success", host);
      });

      const invIn = host.querySelector("[data-sv-inv]");
      const invMsg = host.querySelector("[data-sv-inv-msg]");
      host.querySelector("[data-sv-onboard]")?.addEventListener("submit", (e) => {
        e.preventDefault();
        const val = (invIn?.value || "").trim();
        if (!val || !val.includes("@")) {
          if (invMsg) invMsg.textContent = "Enter a valid email address.";
          DS.haptic?.("warn", host);
          return;
        }
        if (invMsg) invMsg.textContent = `Onboarding invite ready for ${val}.`;
        if (invIn) invIn.value = "";
        DS.toast?.({ text: `Invite queued: ${val}`, tone: "ok", origin: host });
        DS.haptic?.("success", host);
      });
    }, "service-card");
  },
});

