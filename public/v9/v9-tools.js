/* LRDL v9 (Rebuilt) — Lean Interactive Studios & Play Tools Deck.
   Every tool is a .lrdl-box built on surface.css, DS.motion, DS.haptic, and kit.js. */

import { register } from "./blocks.js";
import { DS } from "./runtime.js";
import { esc, num } from "./helpers.js";
import { wireDropZone, wireTabs, copyText } from "./kit.js";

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

const pack = {
  "palette-studio": () => `
    <div class="lrdl-box tool-card" data-box="sm" data-pal-studio>
      <div class="tool-head"><h3 class="tool-title">Live Palettes</h3><span class="badge" data-tone="sun">10 Themes</span></div>
      <div class="pal-grid">${PALETTES.map(([id, name, dots]) => `<button type="button" class="pal-btn" data-pal="${id}" aria-pressed="false"><span class="pal-dots">${dots.map((c) => `<i style="background:${c}"></i>`).join("")}</span><span>${esc(name)}</span></button>`).join("")}</div>
    </div>`,

  "motion-studio": () => `
    <div class="lrdl-box tool-card" data-box="sm" data-mot-studio>
      <div class="tool-head"><h3 class="tool-title">Motion Curves</h3><button type="button" class="btn" data-kind="ghost" data-size="sm" data-ms-replay>Replay</button></div>
      <div class="stack">
        ${[["--ease-out-expo", "Expo Out"], ["--spring", "System Spring"], ["--bar-spring", "Bar Spring"]].map(([tok, label]) => `
          <div><div class="meter-head"><span>${label}</span><code>${tok}</code></div>
          <div class="ms-track" data-ms-track data-tok="${tok}" role="button" tabindex="0" aria-label="Play ${label}"><span class="ms-puck"></span></div></div>`).join("")}
      </div>
    </div>`,

  "code-sandbox": () => `
    <div class="lrdl-box tool-card" data-box="sm" data-cs>
      <div class="tool-head"><h3 class="tool-title">Code Sandbox</h3><button type="button" class="btn" data-size="sm" data-cs-run>Run</button></div>
      <textarea class="textarea" data-cs-in rows="4" aria-label="HTML snippet">&lt;div style="font-family:sans-serif;padding:18px;text-align:center"&gt;&lt;h3 style="margin:0 0 8px"&gt;Hello Paperback&lt;/h3&gt;&lt;button style="padding:8px 18px;border-radius:99px;border:2px solid #15130f;background:#ffc83d;font-weight:700"&gt;Live!&lt;/button&gt;&lt;/div&gt;</textarea>
      <iframe class="cs-frame" data-cs-out sandbox="allow-scripts" title="Live sandbox preview"></iframe>
    </div>`,

  "data-studio": () => `
    <div class="lrdl-box tool-card" data-box="sm" data-data-studio>
      <div class="tool-head"><h3 class="tool-title">Data Viewer</h3><span class="badge">Drop CSV/JSON</span></div>
      <div class="table-wrap" data-ds-out>
        <table class="v9-table"><thead><tr><th>Component</th><th>Shadow</th><th>Motion</th><th>Haptics</th></tr></thead>
        <tbody><tr><td>box</td><td>surface.css</td><td>DS.motion</td><td>DS.haptic</td></tr><tr><td>media</td><td>clean / opt-in</td><td>WAAPI + CSS</td><td>swipe + select</td></tr><tr><td>bar</td><td>drop-3</td><td>single morph</td><td>drag + tick</td></tr></tbody></table>
      </div>
    </div>`,

  "focus-timer": () => `
    <div class="lrdl-box tool-card" data-box="sm" data-pomo>
      <div class="tool-head"><h3 class="tool-title">Focus Timer</h3><span class="badge" data-tone="rust">Focus</span></div>
      <div class="tool-big" data-pomo-t aria-live="off">25:00</div>
      <div class="cluster"><button type="button" class="btn" data-size="sm" data-pomo-go>Start</button><button type="button" class="btn" data-kind="ghost" data-size="sm" data-pomo-reset>Reset</button></div>
    </div>`,

  "dice-roller": () => `
    <div class="lrdl-box tool-card" data-box="sm" data-dice>
      <div class="tool-head"><h3 class="tool-title">Dice Roller</h3><span class="badge" data-tone="sun" data-dice-sides>d6</span></div>
      <div class="dice-stage" data-dice-roll role="button" tabindex="0" aria-label="Roll die"><span class="dice-die" data-dice-val>4</span></div>
      <div class="cluster"><button type="button" class="btn" data-size="sm" data-dice-btn="6">d6</button><button type="button" class="btn" data-kind="ghost" data-size="sm" data-dice-btn="20">d20</button></div>
    </div>`,

  "habit-tracker": () => `
    <div class="lrdl-box tool-card" data-box="sm" data-habit>
      <div class="tool-head"><h3 class="tool-title">Habit Streak</h3><span class="badge" data-tone="mint" data-hab-n>0 / 5</span></div>
      <div class="habit-row">${["M", "T", "W", "T", "F"].map((d) => `<button type="button" class="habit-dot" aria-pressed="false" aria-label="${d}"></button>`).join("")}</div>
      <div class="meter" data-tone="mint"><div class="meter-track"><i class="meter-fill" data-hab-bar style="--p:0"></i></div></div>
    </div>`,

  "quick-tasks": () => `
    <div class="lrdl-box tool-card" data-box="sm" data-qt>
      <div class="tool-head"><h3 class="tool-title">Quick Tasks</h3><span class="badge" data-qt-n>0</span></div>
      <form class="cluster" data-qt-form><input class="input" data-qt-in placeholder="Add task…" aria-label="New task" style="flex:1"><button type="submit" class="btn" data-size="sm">Add</button></form>
      <ul class="qt-list" data-qt-list></ul>
    </div>`,

  "pass-gen": () => `
    <div class="lrdl-box tool-card" data-box="sm" data-pg>
      <div class="tool-head"><h3 class="tool-title">Token Generator</h3><button type="button" class="btn" data-kind="ghost" data-size="sm" data-pg-copy>Copy</button></div>
      <div class="tool-big" data-pg-out style="font-size:1.1rem;word-break:break-all">—</div>
      <div class="cluster"><input type="range" min="8" max="32" value="16" data-pg-len aria-label="Length" style="flex:1"><button type="button" class="btn" data-size="sm" data-pg-go>New</button></div>
    </div>`,

  breathe: () => `
    <div class="lrdl-box tool-card" data-box="sm" data-breathe>
      <div class="tool-head"><h3 class="tool-title">Breathe</h3><span class="badge" data-tone="sky" data-br-lbl>Ready</span></div>
      <div class="breathe-orb" data-br-orb></div>
      <div class="cluster"><button type="button" class="btn" data-size="sm" data-br-go>Start</button></div>
    </div>`,

  hub: (_, body) => `<div class="hub" data-v9-hub>${body || ""}</div>`,
};

register(pack);

DS.addWirer((root) => {
  /* Palettes */
  root.querySelectorAll("[data-pal-studio]").forEach((host) => {
    if (host.__ps) return; host.__ps = true;
    const btns = [...host.querySelectorAll("[data-pal]")];
    const sync = () => {
      const cur = document.documentElement.dataset.palette || "paperback";
      btns.forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.pal === cur)));
    };
    btns.forEach((b) => b.addEventListener("click", () => {
      document.documentElement.dataset.palette = b.dataset.pal;
      try { localStorage.setItem("lrdl-palette", b.dataset.pal); } catch {}
      DS.motion?.pulse?.(b, 1.05);
      sync();
    }));
    sync();
  });

  /* Motion Curves */
  root.querySelectorAll("[data-mot-studio]").forEach((host) => {
    if (host.__ms) return; host.__ms = true;
    const tracks = [...host.querySelectorAll("[data-ms-track]")];
    const play = (tr) => {
      const puck = tr.querySelector(".ms-puck");
      if (!puck || DS.reduced()) return;
      const dist = Math.max(40, tr.clientWidth - 40);
      const ease = getComputedStyle(document.documentElement).getPropertyValue(tr.dataset.tok).trim() || "ease";
      puck.animate(
        [{ transform: "translate3d(0, -50%, 0)" }, { transform: `translate3d(${dist}px, -50%, 0)` }],
        { duration: 600, easing: ease, fill: "forwards" }
      );
    };
    tracks.forEach((tr) => {
      const fire = () => { play(tr); DS.haptic?.("tick", tr); };
      tr.addEventListener("click", fire);
      tr.addEventListener("keydown", (e) => {
        if (e.key === "Enter" || e.key === " ") { e.preventDefault(); fire(); }
      });
    });
    host.querySelector("[data-ms-replay]")?.addEventListener("click", () => tracks.forEach(play));
  });

  /* Code Sandbox */
  root.querySelectorAll("[data-cs]").forEach((host) => {
    if (host.__cs) return; host.__cs = true;
    const inp = host.querySelector("[data-cs-in]");
    const out = host.querySelector("[data-cs-out]");
    const run = () => { if (out && inp) out.srcdoc = inp.value; };
    host.querySelector("[data-cs-run]")?.addEventListener("click", () => { run(); DS.motion?.pulse?.(out, 1.015); });
    run();
  });

  /* Data Viewer (CSV/JSON drop via shared kit.wireDropZone) */
  root.querySelectorAll("[data-data-studio]").forEach((host) => {
    if (host.__ds) return; host.__ds = true;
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
          }
        });
      },
    });
  });

  /* Focus Timer */
  root.querySelectorAll("[data-pomo]").forEach((host) => {
    if (host.__pm) return; host.__pm = true;
    const disp = host.querySelector("[data-pomo-t]");
    const go = host.querySelector("[data-pomo-go]");
    let rem = 25 * 60, timer = null;
    const fmt = (s) => `${String(Math.floor(s / 60)).padStart(2, "0")}:${String(s % 60).padStart(2, "0")}`;
    const stop = () => { if (timer) { clearInterval(timer); timer = null; } if (go) go.textContent = "Start"; };
    go?.addEventListener("click", () => {
      if (timer) { stop(); return; }
      go.textContent = "Pause";
      timer = setInterval(() => {
        rem = Math.max(0, rem - 1);
        if (disp) disp.textContent = fmt(rem);
        if (rem === 0) { stop(); DS.confetti?.(host.getBoundingClientRect().left + 80, host.getBoundingClientRect().top + 40, 20); DS.haptic?.("success", host); }
      }, 1000);
    });
    host.querySelector("[data-pomo-reset]")?.addEventListener("click", () => { stop(); rem = 25 * 60; if (disp) disp.textContent = fmt(rem); DS.motion?.shake?.(disp); });
    addEventListener("pagehide", stop, { once: true });
  });

  /* Dice Roller */
  root.querySelectorAll("[data-dice]").forEach((host) => {
    if (host.__dc) return; host.__dc = true;
    const val = host.querySelector("[data-dice-val]");
    const lbl = host.querySelector("[data-dice-sides]");
    let sides = 6;
    const roll = () => {
      if (val) val.textContent = String(1 + Math.floor(Math.random() * sides));
      DS.motion?.pop?.(val);
      DS.haptic?.("tick", val);
    };
    const stage = host.querySelector("[data-dice-roll]");
    stage?.addEventListener("click", roll);
    stage?.addEventListener("keydown", (e) => {
      if (e.key === "Enter" || e.key === " ") { e.preventDefault(); roll(); }
    });
    const sideBtns = [...host.querySelectorAll("[data-dice-btn]")];
    const syncDice = () => sideBtns.forEach((btn) => {
      const active = num(btn.dataset.diceBtn, 6, 2, 100) === sides;
      btn.setAttribute("aria-pressed", String(active));
      btn.dataset.kind = active ? "" : "ghost";
    });
    sideBtns.forEach((b) => b.addEventListener("click", () => {
      sides = num(b.dataset.diceBtn, 6, 2, 100);
      if (lbl) lbl.textContent = `d${sides}`;
      syncDice();
      roll();
    }));
    syncDice();
  });

  /* Habit Streak */
  root.querySelectorAll("[data-habit]").forEach((host) => {
    if (host.__hb) return; host.__hb = true;
    const dots = [...host.querySelectorAll(".habit-dot")];
    const bar = host.querySelector("[data-hab-bar]");
    const nEl = host.querySelector("[data-hab-n]");
    const sync = (evt) => {
      const done = dots.filter((d) => d.getAttribute("aria-pressed") === "true").length;
      if (nEl) nEl.textContent = `${done} / ${dots.length}`;
      if (bar) bar.style.setProperty("--p", String(done / Math.max(1, dots.length)));
      if (evt && done === dots.length) { DS.confetti?.(host.getBoundingClientRect().left + 80, host.getBoundingClientRect().top + 40, 20); DS.haptic?.("success", host); }
    };
    dots.forEach((d) => d.addEventListener("click", () => {
      d.setAttribute("aria-pressed", String(d.getAttribute("aria-pressed") !== "true"));
      DS.motion?.pulse?.(d, 1.12);
      sync(true);
    }));
  });

  /* Quick Tasks */
  root.querySelectorAll("[data-qt]").forEach((host) => {
    if (host.__qt) return; host.__qt = true;
    const form = host.querySelector("[data-qt-form]");
    const inp = host.querySelector("[data-qt-in]");
    const ul = host.querySelector("[data-qt-list]");
    const cnt = host.querySelector("[data-qt-n]");
    let items = [];
    try { items = JSON.parse(localStorage.getItem("lrdl-qt") || "[]"); } catch { items = []; }
    const render = () => {
      try { localStorage.setItem("lrdl-qt", JSON.stringify(items)); } catch {}
      if (cnt) cnt.textContent = String(items.length);
      if (ul) ul.innerHTML = items.map((t, i) => `<li class="qt-item${t.done ? " is-done" : ""}"><input type="checkbox"${t.done ? " checked" : ""} data-qt-chk="${i}"><span>${esc(t.text)}</span><button type="button" data-qt-del="${i}" aria-label="Remove ${esc(t.text)}">×</button></li>`).join("");
    };
    form?.addEventListener("submit", (e) => {
      e.preventDefault();
      const v = inp?.value.trim() || "";
      if (!v) { DS.motion?.shake?.(inp); DS.haptic?.("warn", inp); return; }
      items.push({ text: v, done: false });
      inp.value = "";
      render();
      DS.haptic?.("tick", form);
    });
    ul?.addEventListener("click", (e) => {
      const del = e.target.closest("[data-qt-del]");
      if (del) { items.splice(Number(del.dataset.qtDel), 1); render(); return; }
      const chk = e.target.closest("[data-qt-chk]");
      if (chk) { items[Number(chk.dataset.qtChk)].done = chk.checked; render(); }
    });
    render();
  });

  /* Token Generator */
  root.querySelectorAll("[data-pg]").forEach((host) => {
    if (host.__pg) return; host.__pg = true;
    const out = host.querySelector("[data-pg-out]");
    const len = host.querySelector("[data-pg-len]");
    const chars = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789!@#$%&*";
    const gen = () => {
      const n = num(len?.value, 16, 8, 32);
      const buf = new Uint32Array(n);
      crypto.getRandomValues(buf);
      if (out) out.textContent = [...buf].map((x) => chars[x % chars.length]).join("");
      DS.motion?.pulse?.(out, 1.03);
    };
    host.querySelector("[data-pg-go]")?.addEventListener("click", gen);
    len?.addEventListener("input", gen);
    host.querySelector("[data-pg-copy]")?.addEventListener("click", () => copyText(out?.textContent || ""));
    gen();
  });

  /* Breathe */
  root.querySelectorAll("[data-breathe]").forEach((host) => {
    if (host.__br) return; host.__br = true;
    const orb = host.querySelector("[data-br-orb]");
    const lbl = host.querySelector("[data-br-lbl]");
    const go = host.querySelector("[data-br-go]");
    let running = false, timer = null, step = 0, cancelSpring = null;
    const phases = [["Inhale", 1.35], ["Hold", 1.35], ["Exhale", 0.85]];
    const stop = () => {
      running = false;
      clearTimeout(timer);
      cancelSpring?.();
      if (lbl) lbl.textContent = "Ready";
      if (go) go.textContent = "Start";
    };
    const tick = () => {
      if (!running) return;
      const [name, scale] = phases[step++ % phases.length];
      if (lbl) lbl.textContent = name;
      cancelSpring?.();
      if (orb && DS.motion?.spring) {
        cancelSpring = DS.motion.spring({
          from: parseFloat(orb.dataset.s || "1"),
          to: scale,
          stiffness: 45,
          damping: 12,
          onUpdate: (v) => { orb.dataset.s = String(v); orb.style.transform = `scale(${v.toFixed(3)})`; },
        });
      }
      timer = setTimeout(tick, 3200);
    };
    go?.addEventListener("click", () => {
      if (running) { stop(); return; }
      running = true; go.textContent = "Stop"; step = 0; tick();
    });
    addEventListener("pagehide", stop, { once: true });
  });

  root.querySelectorAll("[data-v9-hub]").forEach((el) => wireTabs(el));
});
