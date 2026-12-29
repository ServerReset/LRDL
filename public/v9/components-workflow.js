/* LRDL v9 — Workflow, Developer, Ops & Data Component Wrappers.
   Single-component + flag-switched wrappers powered by DS.anim, DS.resize,
   DS.haptic, DS.text, DS.copy, and DS.fx with zero horizontal page overflow. */

import { esc, has, list, pairs, num, safeHref } from "./helpers.js";
import { DS } from "./runtime.js";

const { define, surfaceAttrs } = DS.component;
const box = (o, def = {}) => `class="lrdl-box${def.cls ? " " + def.cls : ""}" ${surfaceAttrs(o, def)}`;

/* ---- 1. data-table (variant: card | striped | compact) — live filter + sort + row select ---- */
define("data-table", {
  render: (o) => {
    const v = ["card", "striped", "compact"].includes(o.variant) ? o.variant : "card";
    const cols = list(o.cols || "Member|Role|Status|Tasks");
    const raw = o.rows || "Ada Lovelace|Architect|Active|24;Grace Hopper|Systems|Active|19;Maya Chen|Design Eng|Review|14;Leo Park|Motion|Active|11;Alan Turing|Logic|Paused|8";
    const rows = raw.split(";").map((r) => r.trim()).filter(Boolean).map((r) => r.split("|").map((c) => c.trim()));
    const toneFor = (s) => s === "Active" ? "mint" : s === "Review" ? "sun" : "rust";
    const ths = cols.map((c, i) => `<th><button type="button" class="dt-sort" data-dt-col="${i}" data-dir="">${esc(c)} <span aria-hidden="true">↕</span></button></th>`).join("");
    const trs = rows.map((r) => `<tr data-dt-row><td><input type="checkbox" data-dt-chk aria-label="Select ${esc(r[0] || "row")}"></td>${r.map((c, i) => i === 2 ? `<td><span class="badge" data-version="pill" data-tone="${toneFor(c)}" data-fill="solid">${esc(c)}</span></td>` : `<td>${esc(c)}</td>`).join("")}</tr>`).join("");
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
        if (countEl) countEl.textContent = sel ? `${sel} selected · ${vis} shown` : `${vis} rows`;
        if (emptyEl) emptyEl.hidden = vis > 0;
      };
      search?.addEventListener("input", () => {
        const q = search.value.trim().toLowerCase();
        tbody.querySelectorAll("[data-dt-row]").forEach((tr) => {
          tr.hidden = Boolean(q && !tr.textContent.toLowerCase().includes(q));
        });
        updateCount();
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
    const btns = items.map((label, i) => `<button type="button" class="fb-chip" data-fb-chip aria-pressed="${i === 0}">${esc(label)}</button>`).join("");
    return `<div class="lrdl-filterbar${v === "toolbar" ? " lrdl-box" : ""}"${v === "toolbar" ? ' data-box="sm"' : ""} data-filterbar data-variant="${v}" data-exclusive="${ex}" role="group" aria-label="${esc(o.label || "Filters")}"><div class="fb-list">${btns}</div><span class="fb-meta" data-fb-meta>1 active</span><button type="button" class="fb-clear" data-fb-clear>Reset</button></div>`;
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
      chips.forEach((chip) => {
        chip.addEventListener("click", () => {
          if (ex) chips.forEach((c) => c.setAttribute("aria-pressed", String(c === chip)));
          else chip.setAttribute("aria-pressed", String(chip.getAttribute("aria-pressed") !== "true"));
          DS.anim?.play(chip, "pop", { duration: 180 });
          DS.haptic?.("select", chip);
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
    return `<div ${box(o, { box: v === "minimal" ? "flat" : "sm", cls: "lrdl-codeed" })} data-codeed data-variant="${v}"><div class="ce-head"><span class="badge" data-version="tag" data-tone="sun">${esc(lang.toUpperCase())}</span><div class="ce-actions"><button type="button" class="ce-btn" data-ce-wrap aria-pressed="false">Wrap</button><button type="button" class="ce-btn" data-ce-copy data-code="${esc(lines.join("\n"))}">Copy</button></div></div><pre class="ce-pre" data-ce-pre>${numbered}</pre></div>`;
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
      copyBtn?.addEventListener("click", () => {
        DS.copy?.(copyBtn.dataset.code || "");
        DS.text?.swap?.(copyBtn, "Copied!", { effect: "fade", resize: false });
        DS.haptic?.("success", copyBtn);
        setTimeout(() => DS.text?.swap?.(copyBtn, "Copy", { effect: "fade", resize: false }), 1200);
      });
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
    return `<div ${box(o, { box: "sm", cls: "lrdl-invoice" })} data-variant="${v}"><div class="inv-head"><div><span class="stat-l">Invoice #${esc(o.number || "INV-2026-09")}</span><b>${esc(o.client || "Acme Design Co.")}</b></div><span class="badge" data-version="pill" data-tone="${o.status === "Due" ? "sun" : "mint"}" data-fill="solid">${esc(o.status || "Paid")}</span></div><div class="inv-lines">${items.map(([n, p]) => `<div class="inv-row"><span>${esc(n)}</span><b>${esc(p)}</b></div>`).join("")}</div><div class="inv-totals"><div class="inv-row"><span>Subtotal</span><span>$${sub.toFixed(2)}</span></div><div class="inv-row"><span>Tax (8%)</span><span>$${tax.toFixed(2)}</span></div><div class="inv-row is-total"><span>Total</span><b>$${(sub + tax).toFixed(2)}</b></div></div></div>`;
  },
});

/* ---- 6. onboarding-checklist (variant: card | compact) — live progress + confetti ---- */
define("onboarding-checklist", {
  render: (o) => {
    const v = ["card", "compact"].includes(o.variant) ? o.variant : "card";
    const items = list(o.items || "Pick your palette|Customize floating bar|Wire DS.anim presets|Ship to production");
    const rows = items.map((t, i) => `<label class="ob-row"><input type="checkbox" data-ob-chk${i < 2 ? " checked" : ""}><span>${esc(t)}</span></label>`).join("");
    const pct = Math.round((Math.min(2, items.length) / items.length) * 100);
    return `<div ${box(o, { box: "sm", cls: "lrdl-onboard" })} data-onboard data-variant="${v}"><div class="ob-head"><span class="stat-l">${esc(o.title || "Launch Checklist")}</span><b data-ob-pct>${pct}%</b></div><div class="rs-track"><i data-ob-bar style="width:${pct}%;background:var(--mint)"></i></div><div class="ob-list">${rows}</div></div>`;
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
    root.querySelectorAll("[data-reactions]").forEach((bar) => {
      if (bar.__rx) return; bar.__rx = true;
      bar.querySelectorAll("[data-rx-btn]").forEach((btn) => {
        btn.addEventListener("click", () => {
          const on = btn.getAttribute("aria-pressed") !== "true";
          btn.setAttribute("aria-pressed", String(on));
          const n = Number(btn.dataset.base || 0) + (on ? 1 : 0);
          btn.querySelector("[data-rx-n]").textContent = String(n);
          DS.anim?.play(btn, on ? "pop" : "pulse", { duration: 220 });
          DS.haptic?.(on ? "select" : "tick", btn);
        });
      });
    });
  },
});

/* ---- 8. status-page (variant: card | compact) — service uptime + 14-day strip ---- */
define("status-page", {
  render: (o) => {
    const v = ["card", "compact"].includes(o.variant) ? o.variant : "card";
    const services = pairs(o.items || "API Gateway|ok;CDN Edge|ok;Build Pipeline|warn;Auth Service|ok");
    const strip = (st) => Array.from({ length: 14 }, (_, i) => {
      const cls = st === "warn" && i === 11 ? "is-warn" : "is-ok";
      return `<i class="${cls}" aria-hidden="true"></i>`;
    }).join("");
    return `<div ${box(o, { box: "sm", cls: "lrdl-status" })} data-variant="${v}"><div class="st-head"><span class="stat-l">System Status</span><span class="badge" data-version="pill" data-tone="mint" data-fill="solid">99.98% Uptime</span></div><div class="st-list">${services.map(([name, st]) => `<div class="st-row"><div class="st-meta"><i class="st-dot is-${esc(st)}"></i><b>${esc(name)}</b><small>${st === "warn" ? "Degraded" : "Operational"}</small></div><div class="st-bars">${strip(st)}</div></div>`).join("")}</div></div>`;
  },
});

/* ---- 9. announcement-bar (variant: bleed | pill) — dismissible launch/release strip ---- */
define("announcement-bar", {
  ownAttrs: ["tone"],
  render: (o) => {
    const v = has(o, "pill") ? "pill" : "bleed";
    return `<div ${box(o, { box: v === "pill" ? "sm" : "flat", cls: "lrdl-announce" })} data-announce data-variant="${v}"${o.tone ? ` data-tone="${esc(o.tone)}"` : ""}><div class="an-copy"><span class="badge" data-version="pill" data-tone="rust" data-fill="solid">${esc(o.kicker || o.tag || "NEW")}</span><span>${esc(o.text || "LRDL v9 now ships DS.anim, Workflow Kit, and shadow-aware spacing.")}</span>${o.href ? `<a href="${esc(safeHref(o.href))}">${esc(o.cta || "Read notes →")}</a>` : ""}</div><button type="button" class="alert-x" data-an-x aria-label="Dismiss announcement">×</button></div>`;
  },
  wire: (root) => {
    root.querySelectorAll("[data-announce]").forEach((bar) => {
      if (bar.__an) return; bar.__an = true;
      bar.querySelector("[data-an-x]")?.addEventListener("click", async () => {
        DS.haptic?.("close", bar);
        await DS.resize.expand(bar, false, { duration: 220 });
      });
    });
  },
});
