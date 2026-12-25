/* LRDL v9 — Fun & Useful Interactive Component Pack.
   12 one-line blocks registered via register() and wired via DS.addWirer().
   Built exclusively on the shared DS.haptic, DS.motion, DS.token, and kit.js engines
   so every component reacts live to palette, theme, motion, and spacing token changes. */

import { register } from "./blocks.js";
import { DS } from "./runtime.js";
import * as kit from "./kit.js";
import { esc, uid, num } from "./helpers.js";

const fmtTime = (sec) => {
  const s = Math.max(0, Math.round(sec));
  const m = Math.floor(s / 60);
  const r = s % 60;
  return `${String(m).padStart(2, "0")}:${String(r).padStart(2, "0")}`;
};

const fmtMs = (ms) => {
  const t = Math.max(0, Math.floor(ms));
  const m = Math.floor(t / 60000);
  const s = Math.floor((t % 60000) / 1000);
  const cs = Math.floor((t % 1000) / 10);
  return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}.${String(cs).padStart(2, "0")}`;
};

const gcd = (a, b) => {
  let x = Math.abs(Math.round(a)) || 1;
  let y = Math.abs(Math.round(b)) || 1;
  while (y) { const t = y; y = x % y; x = t; }
  return x || 1;
};

const safeLoad = (key, fallback) => {
  try { const raw = localStorage.getItem(key); return raw ? JSON.parse(raw) : fallback; }
  catch { return fallback; }
};
const safeSave = (key, val) => {
  try { localStorage.setItem(key, JSON.stringify(val)); } catch {}
};

/* ── Block definitions (all single-line LRDL markup) ────────────────── */
const playBlocks = {
  pomodoro: (o) => {
    const id = uid("pomo");
    const work = num(o.work, 25, 1, 120);
    const shortB = num(o.break ?? o.short, 5, 1, 60);
    const longB = num(o.long, 15, 1, 90);
    const label = esc(o.label || "Focus Timer");
    const circ = 2 * Math.PI * 54;
    return `<article class="play-card" id="${id}" data-play="pomodoro" data-mode="work" data-work="${work}" data-short="${shortB}" data-long="${longB}">
      <div class="play-head"><h3 class="play-title">${label}</h3><span class="play-kicker" data-pomo-sessions>0 sessions</span></div>
      <div class="play-row" role="group" aria-label="Timer mode">
        <button type="button" class="play-chip" data-pomo-mode="work" aria-pressed="true">Focus</button>
        <button type="button" class="play-chip" data-pomo-mode="short" aria-pressed="false">Short</button>
        <button type="button" class="play-chip" data-pomo-mode="long" aria-pressed="false">Long</button>
      </div>
      <div class="pomo-stage">
        <svg class="pomo-svg" viewBox="0 0 132 132" aria-hidden="true">
          <circle class="pomo-track" cx="66" cy="66" r="54"></circle>
          <circle class="pomo-ring" data-pomo-ring cx="66" cy="66" r="54" stroke-dasharray="${circ.toFixed(2)}" stroke-dashoffset="0"></circle>
        </svg>
        <div class="pomo-center"><span class="pomo-time" data-pomo-time>${fmtTime(work * 60)}</span><span class="pomo-phase" data-pomo-phase>Focus</span></div>
      </div>
      <div class="play-row-between">
        <button type="button" class="play-btn is-primary" data-pomo-toggle>Start</button>
        <button type="button" class="play-btn" data-pomo-reset>Reset</button>
      </div>
    </article>`;
  },

  scratchcard: (o) => {
    const id = uid("scr");
    const title = esc(o.title || "Scratch Card");
    const reveal = esc(o.reveal || "LRDL-V9-UNLOCKED");
    const hint = esc(o.hint || "Scratch the foil to reveal");
    return `<article class="play-card" id="${id}" data-play="scratch">
      <div class="play-head"><h3 class="play-title">${title}</h3><span class="play-kicker" data-scr-pct>0%</span></div>
      <div class="scratch-box" data-scr-box aria-label="${hint}">
        <span class="scratch-secret">${reveal}</span>
        <canvas class="scratch-canvas" data-scr-canvas aria-hidden="true"></canvas>
      </div>
      <div class="play-row-between">
        <span class="play-meta">${hint}</span>
        <div class="play-row">
          <button type="button" class="play-btn is-accent" data-scr-reveal>Reveal</button>
          <button type="button" class="play-btn" data-scr-reset>Reset</button>
        </div>
      </div>
    </article>`;
  },

  dice: (o) => {
    const id = uid("dice");
    const label = esc(o.label || "Dice Roller");
    const sides = num(o.sides, 6, 2, 1000);
    const count = num(o.count, 2, 1, 6);
    const opts = o.options ? esc(o.options) : "";
    return `<article class="play-card" id="${id}" data-play="dice" data-sides="${sides}" data-dice-n="${count}" data-options="${opts}">
      <div class="play-head"><h3 class="play-title">${label}</h3><span class="play-kicker" data-dice-total>${opts ? "Picker" : `${count}d${sides}`}</span></div>
      <div class="dice-stage" data-dice-stage aria-live="polite">
        ${opts ? `<span class="dice-pick">Tap roll</span>` : Array.from({ length: count }, () => `<span class="dice-die">–</span>`).join("")}
      </div>
      <div class="play-row-between">
        <button type="button" class="play-btn is-primary" data-dice-roll>Roll</button>
        ${opts ? "" : `<div class="play-row">${[6, 12, 20].map((s) => `<button type="button" class="play-chip" data-dice-sides="${s}" aria-pressed="${s === sides}">d${s}</button>`).join("")}</div>`}
      </div>
      <div class="dice-history" data-dice-history aria-label="Roll history"></div>
    </article>`;
  },

  habit: (o) => {
    const id = uid("hab");
    const title = esc(o.title || "Habit Tracker");
    const items = kit.splitItems(o.items || "Design,Code,Test,Ship");
    const key = esc(o.key || `lrdl-habit-${title.toLowerCase().replace(/[^a-z0-9]+/g, "-")}`);
    const days = ["M", "T", "W", "T", "F", "S", "S"];
    return `<article class="play-card" id="${id}" data-play="habit" data-key="${key}">
      <div class="play-head"><h3 class="play-title">${title}</h3><span class="play-kicker" data-hab-score>0%</span></div>
      <div class="play-meter" aria-hidden="true"><i data-hab-bar style="transform:scaleX(0)"></i></div>
      <div class="habit-list" data-hab-list>
        ${items.map((name, r) => `<div class="habit-row">
          <span class="habit-name">${esc(name)}</span>
          <div class="habit-dots">${days.map((d, c) => `<button type="button" class="habit-dot" data-hab-r="${r}" data-hab-c="${c}" aria-pressed="false" aria-label="${esc(name)} day ${c + 1} (${d})" title="${d}"></button>`).join("")}</div>
        </div>`).join("")}
      </div>
      <div class="play-row-between">
        <span class="play-meta" data-hab-streak>0 checked</span>
        <button type="button" class="play-btn" data-hab-clear>Clear</button>
      </div>
    </article>`;
  },

  soundboard: (o) => {
    const id = uid("snd");
    const label = esc(o.label || "Ambient Mixer");
    const chs = [
      ["rain", "Rain"],
      ["brown", "Focus noise"],
      ["wind", "Soft wind"],
      ["drone", "Warm drone"],
    ];
    return `<article class="play-card" id="${id}" data-play="soundboard">
      <div class="play-head"><h3 class="play-title">${label}</h3><button type="button" class="play-btn is-primary" data-snd-toggle aria-pressed="false">Play</button></div>
      <div class="snd-list">
        ${chs.map(([k, n]) => `<label class="snd-row">
          <span class="snd-label">${n}</span>
          <input class="play-range" type="range" min="0" max="100" value="${k === "brown" ? 40 : k === "rain" ? 25 : 0}" data-snd-ch="${k}">
          <span class="snd-val" data-snd-val="${k}">${k === "brown" ? 40 : k === "rain" ? 25 : 0}%</span>
        </label>`).join("")}
      </div>
      <span class="play-meta">Synthesized live with Web Audio — zero downloads.</span>
    </article>`;
  },

  celebrate: (o) => {
    const id = uid("cel");
    const label = esc(o.label || "Ship it");
    const count = num(o.count, 42, 0, 999999);
    const emoji = esc(o.emoji || "✨");
    return `<article class="play-card" id="${id}" data-play="celebrate" data-cel-init="${count}">
      <div class="play-head"><h3 class="play-title">${label}</h3><span class="cel-combo" data-cel-combo hidden>×1</span></div>
      <div class="cel-stage">
        <span class="cel-count" data-cel-count>${count}</span>
        <button type="button" class="play-btn is-accent" data-cel-btn>${emoji} <span>Celebrate</span></button>
      </div>
      <span class="play-meta">Tap rapidly for a combo burst.</span>
    </article>`;
  },

  mood: (o) => {
    const id = uid("mood");
    const label = esc(o.label || "Energy Check-in");
    const opts = [
      [1, "😫", "Low"],
      [2, "😕", "Meh"],
      [3, "🙂", "Okay"],
      [4, "😄", "Good"],
      [5, "🤩", "Great"],
    ];
    return `<article class="play-card" id="${id}" data-play="mood" data-mood="3">
      <div class="play-head"><h3 class="play-title">${label}</h3><span class="play-kicker" data-mood-label>Okay</span></div>
      <div class="mood-scale" role="group" aria-label="${label}">
        ${opts.map(([v, em, txt]) => `<button type="button" class="mood-btn" data-mood-val="${v}" data-mood-txt="${txt}" aria-pressed="${v === 3}"><span class="mood-em" aria-hidden="true">${em}</span><span>${txt}</span></button>`).join("")}
      </div>
      <span class="play-meta" data-mood-note>Card wash adapts live to the active palette.</span>
    </article>`;
  },

  stopwatch: (o) => {
    const id = uid("sw");
    const label = esc(o.label || "Stopwatch");
    return `<article class="play-card" id="${id}" data-play="stopwatch">
      <div class="play-head"><h3 class="play-title">${label}</h3><span class="play-kicker" data-sw-count>0 laps</span></div>
      <div class="sw-time" data-sw-time>00:00.00</div>
      <div class="play-row-between">
        <div class="play-row">
          <button type="button" class="play-btn is-primary" data-sw-toggle>Start</button>
          <button type="button" class="play-btn" data-sw-lap disabled>Lap</button>
        </div>
        <div class="play-row">
          <button type="button" class="play-btn" data-sw-copy>Copy</button>
          <button type="button" class="play-btn" data-sw-reset>Reset</button>
        </div>
      </div>
      <ol class="sw-laps" data-sw-laps></ol>
    </article>`;
  },

  ratio: (o) => {
    const id = uid("rat");
    const label = esc(o.label || "Aspect Ratio");
    const w = num(o.w, 16, 1, 10000);
    const h = num(o.h, 9, 1, 10000);
    const g = gcd(w, h);
    return `<article class="play-card" id="${id}" data-play="ratio">
      <div class="play-head"><h3 class="play-title">${label}</h3><span class="play-kicker" data-rat-out>${w / g}:${h / g}</span></div>
      <div class="ratio-preview-wrap"><div class="ratio-frame" data-rat-frame style="aspect-ratio:${w}/${h}">${w / g}:${h / g}</div></div>
      <div class="ratio-inputs">
        <label class="play-meta">Width<input class="play-input" type="number" min="1" value="${w}" data-rat-w></label>
        <label class="play-meta">Height<input class="play-input" type="number" min="1" value="${h}" data-rat-h></label>
      </div>
      <div class="play-row-between">
        <div class="play-row">${["1:1", "4:3", "16:9", "21:9", "9:16"].map((p) => `<button type="button" class="play-chip" data-rat-preset="${p}">${p}</button>`).join("")}</div>
        <button type="button" class="play-btn is-primary" data-rat-copy>Copy CSS</button>
      </div>
    </article>`;
  },

  passgen: (o) => {
    const id = uid("pg");
    const label = esc(o.label || "Token Generator");
    const len = num(o.length, 16, 6, 64);
    return `<article class="play-card" id="${id}" data-play="passgen">
      <div class="play-head"><h3 class="play-title">${label}</h3><span class="play-kicker" data-pg-len>${len} chars</span></div>
      <div class="pg-out" data-pg-out aria-live="polite"></div>
      <div class="play-meter" aria-hidden="true"><i data-pg-bar style="transform:scaleX(0.7)"></i></div>
      <input class="play-range" type="range" min="6" max="64" value="${len}" data-pg-range aria-label="Length">
      <div class="play-row-between">
        <div class="play-row">
          <button type="button" class="play-chip" data-pg-opt="upper" aria-pressed="true">ABC</button>
          <button type="button" class="play-chip" data-pg-opt="lower" aria-pressed="true">abc</button>
          <button type="button" class="play-chip" data-pg-opt="num" aria-pressed="true">123</button>
          <button type="button" class="play-chip" data-pg-opt="sym" aria-pressed="false">!@#</button>
        </div>
        <div class="play-row">
          <button type="button" class="play-btn" data-pg-gen>Roll</button>
          <button type="button" class="play-btn is-primary" data-pg-copy>Copy</button>
        </div>
      </div>
    </article>`;
  },

  quicktasks: (o) => {
    const id = uid("qt");
    const label = esc(o.label || "Quick Tasks");
    const init = kit.splitItems(o.items || "Polish bar,Test mobile,Push main");
    const key = esc(o.key || `lrdl-qt-${label.toLowerCase().replace(/[^a-z0-9]+/g, "-")}`);
    return `<article class="play-card" id="${id}" data-play="quicktasks" data-key="${key}" data-init="${esc(JSON.stringify(init))}">
      <div class="play-head"><h3 class="play-title">${label}</h3><span class="play-kicker" data-qt-pct>0%</span></div>
      <div class="play-meter" aria-hidden="true"><i data-qt-bar style="transform:scaleX(0)"></i></div>
      <form class="qt-form" data-qt-form>
        <input class="play-input" type="text" placeholder="Add a quick task…" data-qt-input aria-label="New task">
        <button type="submit" class="play-btn is-primary">Add</button>
      </form>
      <ul class="qt-list" data-qt-list></ul>
      <div class="play-row-between">
        <span class="play-meta" data-qt-stat>0 left</span>
        <button type="button" class="play-btn" data-qt-clear>Clear done</button>
      </div>
    </article>`;
  },

  breathe: (o) => {
    const id = uid("br");
    const label = esc(o.label || "Breathing Pacer");
    const pat = esc(o.pattern || "4-4-4-4");
    return `<article class="play-card" id="${id}" data-play="breathe" data-pattern="${pat}">
      <div class="play-head"><h3 class="play-title">${label}</h3><span class="play-kicker" data-br-cycles>0 cycles</span></div>
      <div class="br-stage">
        <div class="br-orb" data-br-orb><div class="br-text"><span data-br-phase>Ready</span><span class="br-sec" data-br-sec>–</span></div></div>
      </div>
      <div class="play-row-between">
        <button type="button" class="play-btn is-mint" data-br-toggle>Start</button>
        <div class="play-row">
          ${["4-4-4-4", "4-7-8", "5-5"].map((p) => `<button type="button" class="play-chip" data-br-pat="${p}" aria-pressed="${p === pat}">${p}</button>`).join("")}
        </div>
      </div>
    </article>`;
  },
};

register(playBlocks);

/* ── Wiring via shared DS engines ───────────────────────────────────── */
function wirePomodoro(card) {
  if (card.__playWired) return;
  card.__playWired = true;
  const ring = card.querySelector("[data-pomo-ring]");
  const timeEl = card.querySelector("[data-pomo-time]");
  const phaseEl = card.querySelector("[data-pomo-phase]");
  const sessEl = card.querySelector("[data-pomo-sessions]");
  const toggleBtn = card.querySelector("[data-pomo-toggle]");
  const circ = 2 * Math.PI * 54;
  const durs = {
    work: num(card.dataset.work, 25) * 60,
    short: num(card.dataset.short, 5) * 60,
    long: num(card.dataset.long, 15) * 60,
  };
  let mode = "work", total = durs.work, rem = durs.work, running = false, timer = 0, sessions = 0;

  const paint = () => {
    timeEl.textContent = fmtTime(rem);
    phaseEl.textContent = mode === "work" ? "Focus" : mode === "short" ? "Short break" : "Long break";
    ring.style.strokeDashoffset = String(circ * (1 - rem / Math.max(1, total)));
    toggleBtn.textContent = running ? "Pause" : "Start";
    sessEl.textContent = `${sessions} session${sessions === 1 ? "" : "s"}`;
  };
  const stop = () => { clearInterval(timer); timer = 0; running = false; paint(); };
  const setMode = (m) => {
    stop();
    mode = m;
    card.dataset.mode = m;
    total = rem = durs[m] || durs.work;
    card.querySelectorAll("[data-pomo-mode]").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.pomoMode === m)));
    DS.motion.pop(ring);
    DS.haptic("select", card);
    paint();
  };
  toggleBtn.addEventListener("click", () => {
    if (running) { stop(); DS.haptic("tap", toggleBtn); return; }
    running = true;
    DS.motion.pulse(toggleBtn, 1.06);
    DS.haptic("open", toggleBtn);
    paint();
    timer = setInterval(() => {
      rem -= 1;
      if (rem <= 0) {
        rem = 0;
        stop();
        if (mode === "work") { sessions++; DS.confetti(card.getBoundingClientRect().left + card.offsetWidth / 2, card.getBoundingClientRect().top + 40, 22); }
        DS.haptic("success", card);
        DS.toast({ text: mode === "work" ? "Focus block complete!" : "Break finished!", tone: "ok" });
        setMode(mode === "work" ? "short" : "work");
      } else {
        paint();
      }
    }, 1000);
  });
  card.querySelector("[data-pomo-reset]").addEventListener("click", () => { stop(); rem = total; DS.motion.shake(timeEl); DS.haptic?.("close", timeEl); paint(); });
  card.querySelectorAll("[data-pomo-mode]").forEach((b) => b.addEventListener("click", () => setMode(b.dataset.pomoMode)));
  addEventListener("pagehide", () => { if (timer) stop(); });
  paint();
}

function wireScratch(card) {
  if (card.__playWired) return;
  card.__playWired = true;
  const box = card.querySelector("[data-scr-box]");
  const canvas = card.querySelector("[data-scr-canvas]");
  const pctEl = card.querySelector("[data-scr-pct]");
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  let drawing = false, revealed = false, lastTick = 0;

  const resolveColor = (name, fallback) => {
    const raw = DS.token(name, fallback);
    try {
      const probe = document.createElement("span");
      probe.style.cssText = "position:fixed;opacity:0;pointer-events:none;color:" + raw;
      document.body.appendChild(probe);
      const out = getComputedStyle(probe).color;
      probe.remove();
      return out || fallback;
    } catch {
      return fallback;
    }
  };

  const paintFoil = () => {
    const r = box.getBoundingClientRect();
    const w = Math.max(200, Math.round(r.width));
    const h = Math.max(100, Math.round(r.height));
    canvas.width = w;
    canvas.height = h;
    ctx.globalCompositeOperation = "source-over";
    const c1 = resolveColor("--ink", "#15130f");
    const c2 = resolveColor("--rust", "#e2552b");
    const c3 = resolveColor("--sun", "#ffc83d");
    const grad = ctx.createLinearGradient(0, 0, w, h);
    grad.addColorStop(0, c1);
    grad.addColorStop(0.55, c2);
    grad.addColorStop(1, c3);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = resolveColor("--paper", "#fbf6ec");
    ctx.font = `700 13px ${DS.token("--sans", "sans-serif")}`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText("SCRATCH HERE", w / 2, h / 2);
    revealed = false;
    box.classList.remove("is-revealed");
    pctEl.textContent = "0%";
  };

  const revealAll = () => {
    if (revealed) return;
    revealed = true;
    box.classList.add("is-revealed");
    pctEl.textContent = "100%";
    DS.motion.pop(box);
    DS.haptic("success", box);
    const r = box.getBoundingClientRect();
    DS.confetti(r.left + r.width / 2, r.top + r.height / 2, 20);
  };

  const measure = () => {
    const data = ctx.getImageData(0, 0, canvas.width, canvas.height).data;
    let clear = 0, total = 0;
    for (let i = 3; i < data.length; i += 64) {
      total++;
      if (data[i] < 128) clear++;
    }
    const pct = Math.min(100, Math.round((clear / Math.max(1, total)) * 100));
    pctEl.textContent = `${pct}%`;
    if (pct >= 45) revealAll();
  };

  const scratch = (e) => {
    if (revealed) return;
    const r = canvas.getBoundingClientRect();
    const x = (e.clientX - r.left) * (canvas.width / r.width);
    const y = (e.clientY - r.top) * (canvas.height / r.height);
    ctx.globalCompositeOperation = "destination-out";
    ctx.beginPath();
    ctx.arc(x, y, 18, 0, Math.PI * 2);
    ctx.fill();
    const now = performance.now();
    if (now - lastTick > 75) { lastTick = now; DS.haptic("drag", canvas); measure(); }
  };

  canvas.addEventListener("pointerdown", (e) => { drawing = true; canvas.setPointerCapture?.(e.pointerId); scratch(e); });
  canvas.addEventListener("pointermove", (e) => { if (drawing) scratch(e); });
  canvas.addEventListener("pointerup", () => { drawing = false; measure(); });
  canvas.addEventListener("pointercancel", () => { drawing = false; });
  card.querySelector("[data-scr-reveal]").addEventListener("click", revealAll);
  card.querySelector("[data-scr-reset]").addEventListener("click", () => { paintFoil(); DS.motion.pop(box); DS.haptic("tap", box); });
  requestAnimationFrame(paintFoil);
  new MutationObserver(() => {
    if (!revealed && pctEl.textContent === "0%") requestAnimationFrame(paintFoil);
  }).observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme", "data-palette"] });
  if (typeof ResizeObserver === "function") {
    let lastW = 0, lastH = 0, rRaf = 0;
    new ResizeObserver((entries) => {
      const cr = entries[0]?.contentRect;
      if (!cr || revealed || pctEl.textContent !== "0%") return;
      const nw = Math.round(cr.width), nh = Math.round(cr.height);
      if (Math.abs(nw - lastW) <= 2 && Math.abs(nh - lastH) <= 2) return;
      lastW = nw; lastH = nh;
      if (rRaf) return;
      rRaf = requestAnimationFrame(() => { rRaf = 0; paintFoil(); });
    }).observe(box);
  }
}

function wireDice(card) {
  if (card.__playWired) return;
  card.__playWired = true;
  const stage = card.querySelector("[data-dice-stage]");
  const totalEl = card.querySelector("[data-dice-total]");
  const histEl = card.querySelector("[data-dice-history]");
  const options = card.dataset.options ? kit.splitItems(card.dataset.options) : null;
  let sides = num(card.dataset.sides, 6, 2, 1000);
  const count = num(card.dataset.diceN, 2, 1, 6);
  const hist = [];

  card.querySelectorAll("[data-dice-sides]").forEach((b) => {
    b.addEventListener("click", () => {
      sides = Number(b.dataset.diceSides);
      card.querySelectorAll("[data-dice-sides]").forEach((x) => x.setAttribute("aria-pressed", String(x === b)));
      totalEl.textContent = `${count}d${sides}`;
      DS.haptic("select", b);
    });
  });

  const roll = () => {
    DS.haptic("snap", stage);
    if (options && options.length) {
      const pick = options[Math.floor(Math.random() * options.length)];
      stage.innerHTML = `<span class="dice-pick">${esc(pick)}</span>`;
      hist.unshift(pick);
    } else {
      const vals = Array.from({ length: count }, () => 1 + Math.floor(Math.random() * sides));
      const sum = vals.reduce((a, b) => a + b, 0);
      stage.innerHTML = vals.map((v) => `<span class="dice-die">${v}</span>`).join("");
      totalEl.textContent = `Total: ${sum}`;
      hist.unshift(String(sum));
    }
    stage.querySelectorAll(".dice-die, .dice-pick").forEach((el, i) => {
      DS.motion.spring({
        from: -18 + i * 6,
        to: 0,
        stiffness: 320,
        damping: 14,
        onUpdate: (v) => { el.style.transform = `translate3d(0, ${v}px, 0) rotate(${v * 1.1}deg)`; },
      });
    });
    if (hist.length > 6) hist.length = 6;
    histEl.innerHTML = hist.map((h) => `<span class="dice-hist-chip">${esc(h)}</span>`).join("");
  };
  card.querySelector("[data-dice-roll]").addEventListener("click", roll);
  stage.style.cursor = "pointer";
  stage.addEventListener("click", roll);
}

function wireHabit(card) {
  if (card.__playWired) return;
  card.__playWired = true;
  const key = card.dataset.key;
  const dots = [...card.querySelectorAll(".habit-dot")];
  const scoreEl = card.querySelector("[data-hab-score]");
  const streakEl = card.querySelector("[data-hab-streak]");
  const bar = card.querySelector("[data-hab-bar]");
  let state = safeLoad(key, {});

  const paint = () => {
    let on = 0;
    dots.forEach((d) => {
      const k = `${d.dataset.habR}:${d.dataset.habC}`;
      const v = Boolean(state[k]);
      d.setAttribute("aria-pressed", String(v));
      if (v) on++;
    });
    const pct = Math.round((on / Math.max(1, dots.length)) * 100);
    scoreEl.textContent = `${pct}%`;
    streakEl.textContent = `${on} / ${dots.length} checked`;
    bar.style.transform = `scaleX(${(pct / 100).toFixed(3)})`;
    bar.style.backgroundColor = pct === 100 ? "var(--mint)" : "";
    return pct;
  };
  dots.forEach((d) => d.addEventListener("click", () => {
    const k = `${d.dataset.habR}:${d.dataset.habC}`;
    state[k] = !state[k];
    safeSave(key, state);
    DS.motion.pulse(d, 1.2);
    const pct = paint();
    if (state[k] && pct === 100) {
      DS.haptic("success", card);
      const r = card.getBoundingClientRect();
      DS.confetti(r.left + r.width / 2, r.top + 40, 24);
    } else {
      DS.haptic(state[k] ? "select" : "tap", d);
    }
  }));
  card.querySelector("[data-hab-clear]").addEventListener("click", () => {
    state = {};
    safeSave(key, state);
    DS.haptic("close", card);
    paint();
  });
  paint();
}

function wireSoundboard(card) {
  if (card.__playWired) return;
  card.__playWired = true;
  const toggleBtn = card.querySelector("[data-snd-toggle]");
  let actx = null, playing = false;
  const gains = {};

  const initAudio = () => {
    if (actx) return;
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    actx = new AC();
    const len = actx.sampleRate * 2;
    const makeNoise = (type) => {
      const buf = actx.createBuffer(1, len, actx.sampleRate);
      const data = buf.getChannelData(0);
      let last = 0;
      for (let i = 0; i < len; i++) {
        const w = Math.random() * 2 - 1;
        if (type === "brown") { last = (last + 0.02 * w) / 1.02; data[i] = last * 3; }
        else if (type === "wind") { data[i] = w * 0.4; }
        else { data[i] = w * 0.3; }
      }
      const src = actx.createBufferSource();
      src.buffer = buf; src.loop = true;
      const filt = actx.createBiquadFilter();
      filt.type = type === "wind" ? "bandpass" : "lowpass";
      filt.frequency.value = type === "rain" ? 1800 : type === "wind" ? 420 : 280;
      const g = actx.createGain();
      g.gain.value = 0;
      src.connect(filt).connect(g).connect(actx.destination);
      src.start();
      return g;
    };
    gains.rain = makeNoise("rain");
    gains.brown = makeNoise("brown");
    gains.wind = makeNoise("wind");
    const osc = actx.createOscillator();
    osc.type = "sine"; osc.frequency.value = 110;
    const dg = actx.createGain(); dg.gain.value = 0;
    osc.connect(dg).connect(actx.destination); osc.start();
    gains.drone = dg;
  };

  const sync = () => {
    card.querySelectorAll("[data-snd-ch]").forEach((inp) => {
      const ch = inp.dataset.sndCh;
      const v = Number(inp.value) / 100;
      const out = card.querySelector(`[data-snd-val="${ch}"]`);
      if (out) out.textContent = `${Math.round(v * 100)}%`;
      if (gains[ch] && actx) gains[ch].gain.setTargetAtTime(playing ? v * 0.25 : 0, actx.currentTime, 0.08);
    });
  };

  toggleBtn.addEventListener("click", () => {
    initAudio();
    playing = !playing;
    if (playing) actx?.resume?.();
    toggleBtn.setAttribute("aria-pressed", String(playing));
    toggleBtn.textContent = playing ? "Stop" : "Play";
    DS.motion.pulse(toggleBtn, 1.08);
    DS.haptic("toggle", toggleBtn);
    sync();
    if (!playing && actx) setTimeout(() => { if (!playing) actx?.suspend?.().catch?.(() => {}); }, 260);
  });
  card.querySelectorAll("[data-snd-ch]").forEach((inp) => inp.addEventListener("input", sync));
  addEventListener("pagehide", () => {
    playing = false;
    toggleBtn.setAttribute("aria-pressed", "false");
    toggleBtn.textContent = "Play";
    actx?.suspend?.().catch?.(() => {});
  });
}

function wireCelebrate(card) {
  if (card.__playWired) return;
  card.__playWired = true;
  const countEl = card.querySelector("[data-cel-count]");
  const comboEl = card.querySelector("[data-cel-combo]");
  const btn = card.querySelector("[data-cel-btn]");
  const key = `lrdl-cel-${card.id || "default"}`;
  if (countEl && !countEl.hasAttribute("aria-live")) countEl.setAttribute("aria-live", "polite");
  const saved = safeLoad(key, null);
  let count = Number.isFinite(saved) ? saved : num(card.dataset.celInit, 0);
  countEl.textContent = String(count);
  let combo = 0, lastTap = 0, resetT = 0;

  btn.addEventListener("click", () => {
    const now = performance.now();
    combo = now - lastTap < 650 ? combo + 1 : 1;
    lastTap = now;
    count += combo;
    safeSave(key, count);
    countEl.textContent = String(count);
    comboEl.hidden = combo < 2;
    comboEl.textContent = `×${combo}`;
    DS.motion.pulse(countEl, Math.min(1.3, 1.08 + combo * 0.03));
    DS.haptic("snap", btn);
    const r = btn.getBoundingClientRect();
    DS.confetti(r.left + r.width / 2, r.top, Math.min(30, 8 + combo * 3));
    clearTimeout(resetT);
    resetT = setTimeout(() => { combo = 0; comboEl.hidden = true; }, 1200);
  });
  addEventListener("pagehide", () => { clearTimeout(resetT); combo = 0; comboEl.hidden = true; });
}

function wireMood(card) {
  if (card.__playWired) return;
  card.__playWired = true;
  const labelEl = card.querySelector("[data-mood-label]");
  const key = `lrdl-mood-${card.id || "default"}`;
  const apply = (val, animate = true) => {
    const btn = card.querySelector(`[data-mood-val="${val}"]`);
    if (!btn) return;
    card.dataset.mood = btn.dataset.moodVal;
    labelEl.textContent = btn.dataset.moodTxt;
    card.querySelectorAll("[data-mood-val]").forEach((x) => x.setAttribute("aria-pressed", String(x === btn)));
    if (animate) { DS.motion.pop(btn); DS.haptic("select", btn); }
  };
  const saved = safeLoad(key, null);
  if (saved) apply(saved, false);
  card.querySelectorAll("[data-mood-val]").forEach((btn) => {
    btn.addEventListener("click", () => {
      safeSave(key, btn.dataset.moodVal);
      apply(btn.dataset.moodVal, true);
    });
  });
}

function wireStopwatch(card) {
  if (card.__playWired) return;
  card.__playWired = true;
  const timeEl = card.querySelector("[data-sw-time]");
  const lapsEl = card.querySelector("[data-sw-laps]");
  const countEl = card.querySelector("[data-sw-count]");
  const toggleBtn = card.querySelector("[data-sw-toggle]");
  const lapBtn = card.querySelector("[data-sw-lap]");
  let running = false, startAt = 0, acc = 0, raf = 0, laps = [];

  const tick = () => {
    if (!running) return;
    timeEl.textContent = fmtMs(acc + (performance.now() - startAt));
    raf = requestAnimationFrame(tick);
  };
  addEventListener("pagehide", () => { if (raf) { cancelAnimationFrame(raf); raf = 0; } });
  const renderLaps = () => {
    countEl.textContent = `${laps.length} lap${laps.length === 1 ? "" : "s"}`;
    const min = Math.min(...laps), max = Math.max(...laps);
    lapsEl.innerHTML = laps.map((t, i) => {
      const cls = laps.length > 1 ? (t === min ? "is-best" : t === max ? "is-worst" : "") : "";
      return `<li class="${cls}"><span>Lap ${laps.length - i}</span><span>${fmtMs(t)}</span></li>`;
    }).join("");
  };
  toggleBtn.addEventListener("click", () => {
    if (running) {
      acc += performance.now() - startAt;
      running = false;
      cancelAnimationFrame(raf);
      toggleBtn.textContent = "Resume";
      lapBtn.disabled = true;
    } else {
      startAt = performance.now();
      running = true;
      toggleBtn.textContent = "Pause";
      lapBtn.disabled = false;
      tick();
    }
    DS.haptic("toggle", toggleBtn);
  });
  lapBtn.addEventListener("click", () => {
    if (!running) return;
    laps.unshift(acc + (performance.now() - startAt));
    renderLaps();
    DS.motion.pop(lapsEl.firstElementChild);
    DS.haptic("tick", lapBtn);
  });
  card.querySelector("[data-sw-copy]").addEventListener("click", () => {
    kit.copyText(laps.map((t, i) => `Lap ${laps.length - i}: ${fmtMs(t)}`).join("\n") || timeEl.textContent);
    DS.toast({ text: "Copied stopwatch times", tone: "ok" });
  });
  card.querySelector("[data-sw-reset]").addEventListener("click", () => {
    running = false; cancelAnimationFrame(raf); acc = 0; laps = [];
    timeEl.textContent = "00:00.00"; toggleBtn.textContent = "Start"; lapBtn.disabled = true;
    renderLaps(); DS.haptic("close", card);
  });
}

function wireRatio(card) {
  if (card.__playWired) return;
  card.__playWired = true;
  const wIn = card.querySelector("[data-rat-w]");
  const hIn = card.querySelector("[data-rat-h]");
  const frame = card.querySelector("[data-rat-frame]");
  const out = card.querySelector("[data-rat-out]");

  const presets = [...card.querySelectorAll("[data-rat-preset]")];
  const update = () => {
    const w = Math.max(1, num(wIn.value, 16));
    const h = Math.max(1, num(hIn.value, 9));
    const g = gcd(w, h);
    const lbl = `${w / g}:${h / g}`;
    out.textContent = lbl;
    frame.textContent = lbl;
    frame.style.aspectRatio = `${w}/${h}`;
    presets.forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.ratPreset === lbl)));
  };
  wIn.addEventListener("input", update);
  hIn.addEventListener("input", update);
  presets.forEach((b) => {
    b.addEventListener("click", () => {
      const [pw, ph] = b.dataset.ratPreset.split(":");
      wIn.value = pw; hIn.value = ph; update();
      DS.motion.pulse(frame, 1.06);
      DS.haptic("select", b);
    });
  });
  card.querySelector("[data-rat-copy]").addEventListener("click", () => {
    kit.copyText(`aspect-ratio: ${wIn.value} / ${hIn.value};`);
    DS.toast({ text: `Copied aspect-ratio: ${wIn.value} / ${hIn.value}`, tone: "ok" });
  });
  update();
}

function wirePassgen(card) {
  if (card.__playWired) return;
  card.__playWired = true;
  const out = card.querySelector("[data-pg-out]");
  const lenEl = card.querySelector("[data-pg-len]");
  const range = card.querySelector("[data-pg-range]");
  const bar = card.querySelector("[data-pg-bar]");
  const sets = { upper: "ABCDEFGHJKLMNPQRSTUVWXYZ", lower: "abcdefghijkmnopqrstuvwxyz", num: "23456789", sym: "!@#$%^&*-_+=" };

  const gen = (animate = true) => {
    let pool = "";
    card.querySelectorAll("[data-pg-opt]").forEach((b) => {
      if (b.getAttribute("aria-pressed") === "true") pool += sets[b.dataset.pgOpt] || "";
    });
    if (!pool) {
      const lowerBtn = card.querySelector('[data-pg-opt="lower"]');
      lowerBtn?.setAttribute("aria-pressed", "true");
      pool = sets.lower;
    }
    const len = num(range.value, 16, 6, 64);
    const bits = Math.round(len * Math.log2(pool.length));
    const strength = bits >= 96 ? "Strong" : bits >= 64 ? "Good" : "Weak";
    lenEl.textContent = `${len} chars · ${strength} (${bits}b)`;
    const arr = new Uint32Array(len);
    crypto.getRandomValues(arr);
    let str = "";
    for (let i = 0; i < len; i++) str += pool[arr[i] % pool.length];
    out.textContent = str;
    const entropy = Math.min(1, bits / 128);
    bar.style.transform = `scaleX(${entropy.toFixed(3)})`;
    bar.style.backgroundColor = bits >= 96 ? "var(--mint)" : bits >= 64 ? "var(--sun)" : "var(--rust)";
    if (animate) DS.motion.pop(out);
  };
  range.addEventListener("input", () => gen(false));
  card.querySelectorAll("[data-pg-opt]").forEach((b) => b.addEventListener("click", () => {
    const on = b.getAttribute("aria-pressed") === "true";
    b.setAttribute("aria-pressed", String(!on));
    DS.haptic("toggle", b);
    gen(true);
  }));
  card.querySelector("[data-pg-gen]").addEventListener("click", () => { DS.haptic("snap", out); gen(true); });
  card.querySelector("[data-pg-copy]").addEventListener("click", () => { kit.copyText(out.textContent); DS.toast({ text: "Token copied", tone: "ok" }); });
  gen(false);
}

function wireQuickTasks(card) {
  if (card.__playWired) return;
  card.__playWired = true;
  const key = card.dataset.key;
  const listEl = card.querySelector("[data-qt-list]");
  const form = card.querySelector("[data-qt-form]");
  const input = card.querySelector("[data-qt-input]");
  const pctEl = card.querySelector("[data-qt-pct]");
  const statEl = card.querySelector("[data-qt-stat]");
  const bar = card.querySelector("[data-qt-bar]");
  let init = [];
  try { init = JSON.parse(card.dataset.init || "[]"); } catch {}
  let items = safeLoad(key, init.map((t) => ({ t, d: false })));

  const render = () => {
    safeSave(key, items);
    const done = items.filter((x) => x.d).length;
    const pct = items.length ? Math.round((done / items.length) * 100) : 0;
    pctEl.textContent = `${pct}%`;
    statEl.textContent = `${items.length - done} left`;
    bar.style.transform = `scaleX(${(pct / 100).toFixed(3)})`;
    listEl.innerHTML = items.map((x, i) => `<li class="qt-item${x.d ? " is-done" : ""}">
      <input type="checkbox" data-qt-chk="${i}" ${x.d ? "checked" : ""} aria-label="${esc(x.t)}">
      <span>${esc(x.t)}</span>
      <button type="button" class="qt-del" data-qt-del="${i}" aria-label="Remove ${esc(x.t)}">×</button>
    </li>`).join("");
  };
  form.addEventListener("submit", (e) => {
    e.preventDefault();
    const v = input.value.trim();
    if (!v) {
      DS.motion.shake(input);
      DS.haptic("warn", input);
      input.focus();
      return;
    }
    items.push({ t: v, d: false });
    input.value = "";
    DS.haptic("select", form);
    render();
    DS.motion.pop(listEl.lastElementChild);
  });
  listEl.addEventListener("change", (e) => {
    const chk = e.target.closest("[data-qt-chk]");
    if (!chk) return;
    const i = Number(chk.dataset.qtChk);
    items[i].d = chk.checked;
    DS.haptic(chk.checked ? "success" : "tap", chk);
    render();
    if (items.length && items.every((x) => x.d)) {
      const r = card.getBoundingClientRect();
      DS.confetti(r.left + r.width / 2, r.top + 40, 24);
    }
  });
  listEl.addEventListener("click", (e) => {
    const del = e.target.closest("[data-qt-del]");
    if (!del) return;
    items.splice(Number(del.dataset.qtDel), 1);
    DS.haptic("close", card);
    render();
  });
  card.querySelector("[data-qt-clear]").addEventListener("click", () => {
    items = items.filter((x) => !x.d);
    DS.haptic("tap", card);
    render();
  });
  render();
}

function wireBreathe(card) {
  if (card.__playWired) return;
  card.__playWired = true;
  const orb = card.querySelector("[data-br-orb]");
  const phaseEl = card.querySelector("[data-br-phase]");
  const secEl = card.querySelector("[data-br-sec]");
  const cyclesEl = card.querySelector("[data-br-cycles]");
  const toggleBtn = card.querySelector("[data-br-toggle]");
  let pat = card.dataset.pattern.split("-").map((x) => num(x, 4, 1, 16));
  const names = ["Inhale", "Hold", "Exhale", "Rest"];
  let running = false, timer = 0, pIdx = 0, sec = pat[0], cycles = 0;

  let stopSpring = null;
  const animateOrb = (scale) => {
    stopSpring?.();
    stopSpring = DS.motion.spring({
      from: parseFloat(orb.dataset.scale || "0.76"),
      to: scale,
      stiffness: 45,
      damping: 12,
      onUpdate: (v) => { orb.dataset.scale = String(v); orb.style.transform = `scale(${v.toFixed(3)})`; },
    });
  };
  const stop = () => {
    clearInterval(timer); timer = 0; running = false;
    toggleBtn.textContent = "Start"; phaseEl.textContent = "Ready"; secEl.textContent = "–";
    animateOrb(0.76);
  };
  addEventListener("pagehide", () => { clearInterval(timer); timer = 0; running = false; stopSpring?.(); });
  const stepPhase = () => {
    const lbl = pat.length === 2 ? (pIdx === 0 ? "Inhale" : "Exhale") : names[pIdx % 4];
    phaseEl.textContent = lbl;
    secEl.textContent = String(sec);
    if (lbl === "Inhale") animateOrb(1.18);
    else if (lbl === "Exhale") animateOrb(0.72);
    DS.haptic("soft", orb);
  };

  toggleBtn.addEventListener("click", () => {
    if (running) { stop(); return; }
    running = true; pIdx = 0; sec = pat[0];
    toggleBtn.textContent = "Stop";
    stepPhase();
    timer = setInterval(() => {
      sec--;
      if (sec <= 0) {
        pIdx++;
        if (pIdx >= pat.length) { pIdx = 0; cycles++; cyclesEl.textContent = `${cycles} cycle${cycles === 1 ? "" : "s"}`; }
        sec = pat[pIdx];
        stepPhase();
      } else {
        secEl.textContent = String(sec);
      }
    }, 1000);
  });
  card.querySelectorAll("[data-br-pat]").forEach((b) => {
    b.addEventListener("click", () => {
      stop();
      pat = b.dataset.brPat.split("-").map((x) => num(x, 4, 1, 16));
      card.querySelectorAll("[data-br-pat]").forEach((x) => x.setAttribute("aria-pressed", String(x === b)));
      DS.haptic("select", b);
    });
  });
}

const WIRERS = {
  pomodoro: wirePomodoro,
  scratch: wireScratch,
  dice: wireDice,
  habit: wireHabit,
  soundboard: wireSoundboard,
  celebrate: wireCelebrate,
  mood: wireMood,
  stopwatch: wireStopwatch,
  ratio: wireRatio,
  passgen: wirePassgen,
  quicktasks: wireQuickTasks,
  breathe: wireBreathe,
};

DS.addWirer((root) => {
  if (!root?.querySelectorAll) return;
  root.querySelectorAll("[data-play]").forEach((el) => {
    const fn = WIRERS[el.dataset.play];
    if (fn) fn(el);
  });
});
