/* LRDL v9 (Rebuilt & Consolidated) — ONE tagged `tool` component + `hub` layout.
   Use: `tool type="palette|motion|sandbox|data|timer|dice|habit|tasks|token|breathe"`
   All 10 legacy studio/toy names stay registered as thin aliases. */

import { register } from "./blocks.js";
import { DS } from "./runtime.js";
import { esc, num } from "./helpers.js";
import { wireDropZone, copyText } from "./kit.js";

const PALETTES = [
  ["paperback", "Paperback", ["#fbf6ec", "#15130f", "#e2552b"]],
  ["ink", "Ink Press", ["#f4f3ef", "#111111", "#2f5bea"]],
  ["meadow", "Meadow", ["#f2f7f1", "#16241a", "#2b8a5f"]],
  ["ocean", "Ocean", ["#eef5f9", "#10212b", "#0f7696"]],
  ["dusk", "Dusk", ["#f5f0f7", "#23142e", "#9b3d8e"]],
  ["amber", "Amber", ["#fbf4e6", "#231a0d", "#c87119"]],
  ["mono", "Mono", ["#f5f5f5", "#141414", "#555555"]],
  ["candy", "Candy", ["#fff3f6", "#251424", "#e03e7c"]],
  ["slate", "Slate", ["#f1f4f8", "#121a26", "#445a78"]],
  ["device", "Device", ["Canvas", "CanvasText", "AccentColor"]],
];

const onActivate = (el, fn) => {
  if (!el) return;
  el.addEventListener("click", fn);
  el.addEventListener("keydown", (e) => {
    if (e.key === "Enter" || e.key === " ") { e.preventDefault(); fn(); }
  });
};

const celebrate = (host) => {
  const r = host.getBoundingClientRect();
  DS.confetti?.(r.left + r.width / 2, r.top + 40, 20);
  DS.haptic?.("success", host);
};

const TOOLS = {
  spacing: {
    title: "Universal Spacing System",
    head: `<button type="button" class="btn" data-kind="ghost" data-size="sm" data-sp-guides aria-pressed="false">Show spacing guides</button>`,
    body: () => `<div class="space-ref" data-sp-ref>
      <div class="space-legend">
        <span><i style="background:var(--sky)"></i>Base <b data-sp-base>16px</b></span>
        <span><i style="background:var(--sun)"></i>Shadow <b data-sp-bleed>6px</b></span>
        <span><i style="background:var(--mint)"></i>Motion <b data-sp-motion>10px</b></span>
        <span class="space-spec-gap">= <b data-sp-total>32px</b></span>
      </div>
      <div class="space-ruler" role="img" aria-label="Spacing breakdown bar" data-sp-ruler>
        <span class="space-seg is-base" data-sp-seg-base style="flex-grow:16">16</span>
        <span class="space-seg is-bleed" data-sp-seg-bleed style="flex-grow:6">6</span>
        <span class="space-seg is-motion" data-sp-seg-motion style="flex-grow:10">10</span>
      </div>
      <div class="cluster" data-sp-presets>
        ${["flat", "xs", "sm", "md", "lg", "xl", "glass"].map((p) => `<button type="button" class="btn" data-size="sm" data-kind="${p === "md" ? "" : "ghost"}" data-sp-preset="${p}" aria-pressed="${p === "md"}">${p}</button>`).join("")}
      </div>
      <div class="space-spec-row" data-sp-row>
        <div class="lrdl-box" data-box="md" data-sp-box>Card A (md)</div>
        <div class="lrdl-box" data-box="md" data-sp-box>Card B (md)</div>
      </div>
    </div>`,
    wire(host) {
      const guidesBtn = host.querySelector("[data-sp-guides]");
      const boxes = [...host.querySelectorAll("[data-sp-box]")];
      const row = host.querySelector("[data-sp-row]");
      const presetBtns = [...host.querySelectorAll("[data-sp-preset]")];
      const syncGuides = () => {
        const on = DS.spacing?.isGuidesOn?.() || false;
        guidesBtn?.setAttribute("aria-pressed", String(on));
        if (guidesBtn) {
          guidesBtn.textContent = on ? "Hide spacing guides" : "Show spacing guides";
          if (on) delete guidesBtn.dataset.kind;
          else guidesBtn.dataset.kind = "ghost";
        }
      };
      const syncReadout = () => {
        const m = DS.spacing?.measureElement?.(boxes[0]) || { base: 16, bleed: 0, motion: 10, total: 26 };
        const set = (sel, val) => { const el = host.querySelector(sel); if (el) el.textContent = val; };
        set("[data-sp-base]", `${m.base}px`);
        set("[data-sp-bleed]", `${m.bleed}px`);
        set("[data-sp-motion]", `${m.motion}px`);
        set("[data-sp-total]", `${m.total}px`);
        const sb = host.querySelector("[data-sp-seg-base]");
        const ss = host.querySelector("[data-sp-seg-bleed]");
        const sm = host.querySelector("[data-sp-seg-motion]");
        if (sb) { sb.style.flexGrow = String(Math.max(1, m.base)); sb.textContent = `${m.base}`; }
        if (ss) { ss.style.flexGrow = String(Math.max(0.01, m.bleed)); ss.textContent = m.bleed > 0 ? `${m.bleed}` : ""; }
        if (sm) { sm.style.flexGrow = String(Math.max(0.01, m.motion)); sm.textContent = m.motion > 0 ? `${m.motion}` : ""; }
        const ruler = host.querySelector("[data-sp-ruler]");
        if (ruler) ruler.setAttribute("aria-label", `Spacing breakdown: ${m.base}px base + ${m.bleed}px shadow + ${m.motion}px motion = ${m.total}px total`);
        if (row) row.style.setProperty("--dyn-computed-gap", `${m.total}px`);
        DS.spacing?.refresh?.(document);
      };
      presetBtns.forEach((btn) => btn.addEventListener("click", () => {
        const p = btn.dataset.spPreset;
        boxes.forEach((b, i) => { b.dataset.box = p; b.textContent = `Card ${i === 0 ? "A" : "B"} (${p})`; });
        presetBtns.forEach((b) => {
          const active = b === btn;
          b.setAttribute("aria-pressed", String(active));
          if (active) delete b.dataset.kind;
          else b.dataset.kind = "ghost";
        });
        requestAnimationFrame(syncReadout);
        DS.haptic?.("select", btn);
      }));
      guidesBtn?.addEventListener("click", () => {
        DS.spacing?.toggleGuides?.();
        syncGuides();
        DS.haptic?.("select", guidesBtn);
      });
      syncGuides();
      requestAnimationFrame(syncReadout);
      new MutationObserver(() => requestAnimationFrame(syncReadout)).observe(document.documentElement, {
        attributes: true,
        attributeFilter: ["data-motion", "data-palette"],
      });
    },
  },
  palette: {
    title: "Live Palettes",
    head: `<span class="badge" data-tone="sun">10 Themes</span>`,
    body: () => `<div class="pal-grid">${PALETTES.map(([id, name, dots]) => `<button type="button" class="pal-btn" data-pal="${id}" aria-pressed="false"><span class="pal-dots">${dots.map((c) => `<i style="background:${c}"></i>`).join("")}</span><span>${esc(name)}</span></button>`).join("")}</div>`,
    wire(host) {
      const btns = [...host.querySelectorAll("[data-pal]")];
      const sync = () => {
        const cur = document.documentElement.dataset.palette || "paperback";
        btns.forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.pal === cur)));
      };
      btns.forEach((b) => b.addEventListener("click", () => {
        document.documentElement.dataset.palette = b.dataset.pal;
        try { localStorage.setItem("lrdl-palette", b.dataset.pal); } catch {}
        DS.motion?.pulse?.(b, 1.05);
        DS.haptic?.("select", b);
        sync();
      }));
      new MutationObserver(sync).observe(document.documentElement, { attributes: true, attributeFilter: ["data-palette"] });
      sync();
    },
  },
  motion: {
    title: "Motion Curves",
    head: `<button type="button" class="btn" data-kind="ghost" data-size="sm" data-ms-replay>Replay</button>`,
    body: () => `<div class="stack">${[["--ease-out-expo", "Expo Out"], ["--spring", "System Spring"], ["--bar-spring", "Bar Spring"]].map(([tok, label]) => `<div><div class="meter-head"><span>${label}</span><code>${tok}</code></div><div class="ms-track" data-ms-track data-tok="${tok}" role="button" tabindex="0" aria-label="Play ${label}"><span class="ms-puck"></span></div></div>`).join("")}</div>`,
    wire(host) {
      const tracks = [...host.querySelectorAll("[data-ms-track]")];
      const play = (tr) => {
        const puck = tr.querySelector(".ms-puck");
        if (!puck || DS.reduced()) return;
        const dist = Math.max(40, tr.clientWidth - 40);
        const ease = getComputedStyle(document.documentElement).getPropertyValue(tr.dataset.tok).trim() || "ease";
        puck.animate([{ transform: "translate3d(0, -50%, 0)" }, { transform: `translate3d(${dist}px, -50%, 0)` }], { duration: 600, easing: ease, fill: "forwards" });
      };
      tracks.forEach((tr) => onActivate(tr, () => { play(tr); DS.haptic?.("tick", tr); }));
      host.querySelector("[data-ms-replay]")?.addEventListener("click", (e) => { tracks.forEach(play); DS.haptic?.("tick", e.currentTarget); });
    },
  },
  sandbox: {
    title: "Code Sandbox",
    head: `<button type="button" class="btn" data-size="sm" data-cs-run>Run</button>`,
    body: () => `<textarea class="textarea" data-cs-in rows="4" aria-label="HTML snippet">&lt;div style="font-family:sans-serif;padding:18px;text-align:center"&gt;&lt;h3 style="margin:0 0 8px"&gt;Hello Paperback&lt;/h3&gt;&lt;button style="padding:8px 18px;border-radius:99px;border:2px solid #15130f;background:#ffc83d;font-weight:700"&gt;Live!&lt;/button&gt;&lt;/div&gt;</textarea><iframe class="cs-frame" data-cs-out sandbox="allow-scripts" title="Live sandbox preview"></iframe>`,
    wire(host) {
      const inp = host.querySelector("[data-cs-in]");
      const out = host.querySelector("[data-cs-out]");
      const run = () => { if (out && inp) out.srcdoc = inp.value; };
      const trigger = () => { run(); DS.motion?.pulse?.(out, 1.015); DS.haptic?.("select", out); };
      host.querySelector("[data-cs-run]")?.addEventListener("click", trigger);
      inp?.addEventListener("keydown", (e) => {
        if ((e.metaKey || e.ctrlKey) && e.key === "Enter") { e.preventDefault(); trigger(); }
      });
      run();
    },
  },
  data: {
    title: "Data Viewer",
    head: `<span class="badge">Drop CSV/JSON</span>`,
    body: () => `<div class="table-wrap" data-ds-out><table class="v9-table"><thead><tr><th>Component</th><th>Shadow</th><th>Motion</th><th>Haptics</th></tr></thead><tbody><tr><td>box</td><td>surface.css</td><td>DS.motion</td><td>DS.haptic</td></tr><tr><td>media</td><td>clean / opt-in</td><td>WAAPI + CSS</td><td>swipe + select</td></tr><tr><td>bar</td><td>drop-3</td><td>single morph</td><td>drag + tick</td></tr></tbody></table></div>`,
    wire(host) {
      const out = host.querySelector("[data-ds-out]");
      wireDropZone(host, {
        onFiles: (files) => {
          const f = files[0];
          if (!f || !out) return;
          f.text().then((txt) => {
            try {
              if (f.name.endsWith(".json")) {
                out.innerHTML = `<pre class="code-box"><code>${esc(JSON.stringify(JSON.parse(txt), null, 2))}</code></pre>`;
              } else {
                const rows = txt.trim().split(/\r?\n/).slice(0, 40).map((l) => l.split(","));
                const head = rows[0] || [];
                out.innerHTML = `<table class="v9-table"><thead><tr>${head.map((c) => `<th>${esc(c)}</th>`).join("")}</tr></thead><tbody>${rows.slice(1).map((r) => `<tr>${r.map((c) => `<td>${esc(c)}</td>`).join("")}</tr>`).join("")}</tbody></table>`;
              }
              DS.motion?.pop?.(out);
              DS.toast?.({ text: `Loaded ${f.name}`, tone: "ok", ms: 1600 });
            } catch {
              DS.motion?.shake?.(host);
              DS.haptic?.("error", host);
              DS.toast?.({ text: `Could not parse ${f.name}`, tone: "bad", ms: 2000 });
            }
          });
        },
      });
    },
  },
  timer: {
    title: "Focus Timer",
    head: `<span class="badge" data-tone="rust">Focus</span>`,
    body: () => `<div class="tool-big" data-pomo-t aria-live="off">25:00</div><div class="cluster"><button type="button" class="btn" data-size="sm" data-pomo-go>Start</button><button type="button" class="btn" data-kind="ghost" data-size="sm" data-pomo-reset>Reset</button></div>`,
    wire(host) {
      const disp = host.querySelector("[data-pomo-t]");
      const go = host.querySelector("[data-pomo-go]");
      let rem = 25 * 60, timer = null;
      const fmt = (s) => `${String(Math.floor(s / 60)).padStart(2, "0")}:${String(s % 60).padStart(2, "0")}`;
      const stop = () => { if (timer) { clearInterval(timer); timer = null; } if (go) go.textContent = "Start"; };
      go?.addEventListener("click", () => {
        if (timer) { stop(); DS.haptic?.("select", go); return; }
        if (rem === 0) { rem = 25 * 60; if (disp) disp.textContent = fmt(rem); }
        go.textContent = "Pause";
        DS.haptic?.("select", go);
        timer = setInterval(() => {
          rem = Math.max(0, rem - 1);
          if (disp) disp.textContent = fmt(rem);
          if (rem === 0) { stop(); celebrate(host); }
        }, 1000);
      });
      host.querySelector("[data-pomo-reset]")?.addEventListener("click", () => { stop(); rem = 25 * 60; if (disp) disp.textContent = fmt(rem); DS.motion?.shake?.(disp); DS.haptic?.("tick", disp); });
      addEventListener("pagehide", stop, { once: true });
    },
  },
  dice: {
    title: "Dice Roller",
    head: `<span class="badge" data-tone="sun" data-dice-sides>d6</span>`,
    body: () => `<div class="dice-stage" data-dice-roll role="button" tabindex="0" aria-label="Roll die"><span class="dice-die" data-dice-val>4</span></div><div class="cluster"><button type="button" class="btn" data-size="sm" data-dice-btn="6">d6</button><button type="button" class="btn" data-kind="ghost" data-size="sm" data-dice-btn="20">d20</button></div>`,
    wire(host) {
      const val = host.querySelector("[data-dice-val]");
      const lbl = host.querySelector("[data-dice-sides]");
      let sides = 6;
      const roll = () => {
        if (val) val.textContent = String(1 + Math.floor(Math.random() * sides));
        DS.motion?.pop?.(val);
        DS.haptic?.("tick", val);
      };
      onActivate(host.querySelector("[data-dice-roll]"), roll);
      const sideBtns = [...host.querySelectorAll("[data-dice-btn]")];
      const syncDice = () => sideBtns.forEach((btn) => {
        const active = num(btn.dataset.diceBtn, 6, 2, 100) === sides;
        btn.setAttribute("aria-pressed", String(active));
        if (active) delete btn.dataset.kind;
        else btn.dataset.kind = "ghost";
      });
      sideBtns.forEach((b) => b.addEventListener("click", () => {
        sides = num(b.dataset.diceBtn, 6, 2, 100);
        if (lbl) lbl.textContent = `d${sides}`;
        syncDice();
        roll();
      }));
      syncDice();
    },
  },
  habit: {
    title: "Habit Streak",
    head: `<span class="badge" data-tone="mint" data-hab-n>0 / 5</span>`,
    body: () => `<div class="habit-row">${[["M","Monday"],["T","Tuesday"],["W","Wednesday"],["T","Thursday"],["F","Friday"]].map(([s,l]) => `<button type="button" class="habit-dot" aria-pressed="false" aria-label="${l}" title="${l}">${s}</button>`).join("")}</div><div class="meter" data-tone="mint"><div class="meter-track"><i class="meter-fill" data-hab-bar style="--p:0"></i></div></div>`,
    wire(host) {
      const dots = [...host.querySelectorAll(".habit-dot")];
      const bar = host.querySelector("[data-hab-bar]");
      const lbl = host.querySelector("[data-hab-n]");
      const sync = () => {
        const n = dots.filter((d) => d.getAttribute("aria-pressed") === "true").length;
        if (lbl) lbl.textContent = `${n} / ${dots.length}`;
        if (bar) bar.style.setProperty("--p", (n / dots.length).toFixed(3));
        if (n === dots.length) celebrate(host);
      };
      dots.forEach((d) => d.addEventListener("click", () => {
        d.setAttribute("aria-pressed", String(d.getAttribute("aria-pressed") !== "true"));
        DS.motion?.pulse?.(d, 1.18);
        DS.haptic?.("select", d);
        sync();
      }));
    },
  },
  tasks: {
    title: "Quick Tasks",
    head: `<span class="badge" data-qt-n>0</span>`,
    body: () => `<form class="cluster" data-qt-form><input class="input" data-qt-in placeholder="Add task…" aria-label="New task" style="flex:1"><button type="submit" class="btn" data-size="sm">Add</button></form><ul class="qt-list" data-qt-list></ul>`,
    wire(host) {
      const form = host.querySelector("[data-qt-form]");
      const inp = host.querySelector("[data-qt-in]");
      const ul = host.querySelector("[data-qt-list]");
      const nEl = host.querySelector("[data-qt-n]");
      const sync = () => { if (nEl) nEl.textContent = String(ul.querySelectorAll("li").length); };
      form?.addEventListener("submit", (e) => {
        e.preventDefault();
        const txt = inp?.value.trim();
        if (!txt) return DS.motion?.shake?.(inp);
        const li = document.createElement("li");
        li.className = "qt-item";
        li.innerHTML = `<input type="checkbox" aria-label="Mark done"><span>${esc(txt)}</span><button type="button" aria-label="Remove">×</button>`;
        ul.appendChild(li);
        inp.value = "";
        DS.motion?.pop?.(li);
        DS.haptic?.("select", li);
        sync();
      });
      ul?.addEventListener("click", (e) => {
        const li = e.target.closest("li");
        if (!li) return;
        if (e.target.matches("button")) { li.remove(); DS.haptic?.("tick", ul); sync(); }
        else if (e.target.matches('input[type="checkbox"]')) li.classList.toggle("is-done", e.target.checked);
      });
    },
  },
  token: {
    title: "Token Generator",
    head: `<button type="button" class="btn" data-kind="ghost" data-size="sm" data-pg-copy>Copy</button>`,
    body: () => `<div class="tool-big" data-pg-out style="font-size:1.1rem;word-break:break-all">—</div><div class="cluster"><input type="range" min="8" max="32" value="16" data-pg-len aria-label="Length" style="flex:1"><output class="badge" data-pg-len-out style="font-variant-numeric:tabular-nums">16</output><button type="button" class="btn" data-size="sm" data-pg-go>New</button></div>`,
    wire(host) {
      const out = host.querySelector("[data-pg-out]");
      const len = host.querySelector("[data-pg-len]");
      const lenOut = host.querySelector("[data-pg-len-out]");
      const alpha = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789-_";
      const gen = () => {
        const n = num(len?.value, 16, 8, 32);
        if (lenOut) lenOut.textContent = String(n);
        const arr = new Uint8Array(n);
        crypto.getRandomValues(arr);
        if (out) out.textContent = [...arr].map((v) => alpha[v % alpha.length]).join("");
        DS.motion?.pop?.(out);
      };
      host.querySelector("[data-pg-go]")?.addEventListener("click", () => { gen(); DS.haptic?.("tick", out); });
      host.querySelector("[data-pg-copy]")?.addEventListener("click", () => {
        copyText(out?.textContent || "");
        DS.toast?.({ text: "Token copied", tone: "ok", ms: 1400 });
        DS.haptic?.("success", host);
      });
      len?.addEventListener("input", gen);
      gen();
    },
  },
  breathe: {
    title: "Breathe",
    head: `<span class="badge" data-tone="sky" data-br-lbl>Ready</span>`,
    body: () => `<div class="breathe-orb" data-br-orb></div><div class="cluster"><button type="button" class="btn" data-size="sm" data-br-go>Start</button></div>`,
    wire(host) {
      const orb = host.querySelector("[data-br-orb]");
      const lbl = host.querySelector("[data-br-lbl]");
      const go = host.querySelector("[data-br-go]");
      let active = false, timer = null, anim = null, phase = 0;
      const phases = [["Inhale", 1.32], ["Hold", 1.32], ["Exhale", 0.92]];
      const resetOrb = () => {
        try { anim?.cancel(); } catch {}
        anim = null;
        if (!DS.reduced() && orb) {
          orb.animate([{ transform: "scale(1)" }], { duration: 260, easing: "ease-out", fill: "forwards" });
        }
      };
      const step = () => {
        if (!active) return;
        const [name, s] = phases[phase % 3];
        if (lbl) lbl.textContent = name;
        if (!DS.reduced() && orb) {
          try { anim?.cancel(); } catch {}
          anim = orb.animate([{ transform: `scale(${s})` }], { duration: 3000, easing: "ease-in-out", fill: "forwards" });
        }
        phase++;
        timer = setTimeout(step, 3100);
      };
      go?.addEventListener("click", () => {
        active = !active;
        go.textContent = active ? "Stop" : "Start";
        if (active) { phase = 0; step(); }
        else { clearTimeout(timer); phase = 0; resetOrb(); if (lbl) lbl.textContent = "Ready"; }
        DS.haptic?.("select", go);
      });
      addEventListener("pagehide", () => clearTimeout(timer), { once: true });
    },
  },
};

const renderTool = (o = {}, body = "") => {
  const type = String(o.type || o.version || o.variant || "palette").toLowerCase();
  if (type === "hub") return `<div class="hub" data-v9-hub>${body || ""}</div>`;
  const spec = TOOLS[type] || TOOLS.palette;
  const key = TOOLS[type] ? type : "palette";
  return `<div class="lrdl-box tool-card" data-box="${esc(o.box || "sm")}" data-tool="${esc(key)}">
    <div class="tool-head"><h3 class="tool-title">${esc(o.title || spec.title)}</h3>${spec.head || ""}</div>
    ${spec.body()}
  </div>`;
};

const LEGACY = {
  "palette-studio": "palette",
  "motion-studio": "motion",
  "code-sandbox": "sandbox",
  "data-studio": "data",
  "focus-timer": "timer",
  "dice-roller": "dice",
  "habit-tracker": "habit",
  "quick-tasks": "tasks",
  "pass-gen": "token",
  breathe: "breathe",
};

register({
  tool: renderTool,
  hub: (_, body) => `<div class="hub" data-v9-hub>${body || ""}</div>`,
  ...Object.fromEntries(Object.entries(LEGACY).map(([name, type]) => [name, (o, b) => renderTool({ type, ...o }, b)])),
});

DS.addWirer((root) => {
  root.querySelectorAll("[data-tool]").forEach((host) => {
    if (host.__tool) return;
    host.__tool = true;
    TOOLS[host.dataset.tool]?.wire?.(host);
  });
});
