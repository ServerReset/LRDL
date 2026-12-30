/* LRDL v9 — Game & Party Kit Wrappers (extracted from just one!)
   Thin declarative wrappers: timer-ring, phase-rail, clue-wall,
   word-card, invite-btn. Backed by DS.ui, DS.anim, DS.fx, DS.haptic. */

import { esc, has, list } from "./helpers.js";
import { DS } from "./runtime.js";

const { define } = DS.component;
const { box, btn, badge } = DS.ui;

/* 1. timer-ring (SVG countdown ring with live stroke + reel seconds) */
define("timer-ring", {
  ownAttrs: ["tone"],
  render: (o) => {
    const secs = Math.max(5, Math.min(300, Number(o.seconds || o.duration || 45)));
    const lbl = o.label || "Round timer";
    const r = 36, c = 2 * Math.PI * r;
    return `<div ${box(o, { box: "sm", cls: "lrdl-timer-ring" })} data-timer-ring data-seconds="${secs}" data-state="ok">
      <div class="tr-dial">
        <svg viewBox="0 0 88 88" aria-hidden="true">
          <circle class="tr-track" cx="44" cy="44" r="${r}"></circle>
          <circle class="tr-prog" cx="44" cy="44" r="${r}" stroke-dasharray="${c.toFixed(1)}" stroke-dashoffset="0" data-tr-prog></circle>
        </svg>
        <span class="tr-readout" data-tr-val aria-live="off">${secs}</span>
      </div>
      <div class="tr-meta">
        <span class="tr-label">${esc(lbl)}</span>
        <div class="tr-acts">
          ${btn("Start", { kind: "primary", size: "sm", extra: "data-tr-toggle" })}
          ${btn("Reset", { kind: "ghost", size: "sm", extra: "data-tr-reset" })}
        </div>
      </div>
    </div>`;
  },
  wire: (root) => {
    root.querySelectorAll("[data-timer-ring]").forEach((host) => {
      if (host.__tr) return; host.__tr = true;
      const total = Math.max(5, Number(host.dataset.seconds) || 45);
      const prog = host.querySelector("[data-tr-prog]");
      const valEl = host.querySelector("[data-tr-val]");
      const toggleBtn = host.querySelector("[data-tr-toggle]");
      const resetBtn = host.querySelector("[data-tr-reset]");
      const circ = 2 * Math.PI * 36;
      let left = total, timer = 0, running = false;

      const render = (roll = true) => {
        const pct = Math.max(0, Math.min(1, left / total));
        if (prog) prog.setAttribute("stroke-dashoffset", String((circ * (1 - pct)).toFixed(1)));
        const state = pct <= 0.2 ? "low" : pct <= 0.45 ? "warn" : "ok";
        host.dataset.state = state;
        const txt = String(Math.max(0, Math.ceil(left)));
        if (valEl && valEl.textContent !== txt) {
          if (roll && DS.anim?.reel) DS.anim.reel(valEl, txt, { duration: 180 });
          else valEl.textContent = txt;
        }
      };

      const setBtn = (lbl) => {
        if (DS.anim?.reel) DS.anim.reel(toggleBtn, lbl, { duration: 180 });
        else toggleBtn.textContent = lbl;
      };

      const stop = () => {
        running = false;
        clearInterval(timer);
        timer = 0;
        if (toggleBtn) setBtn(left <= 0 ? "Restart" : "Start");
      };

      toggleBtn?.addEventListener("click", () => {
        if (running) {
          stop();
          DS.haptic?.("tap", host);
          return;
        }
        if (left <= 0) { left = total; render(false); }
        running = true;
        setBtn("Pause");
        DS.haptic?.("select", host);
        timer = setInterval(() => {
          left = Math.max(0, left - 1);
          render(true);
          if (left <= 0) {
            stop();
            DS.haptic?.("warn", host);
            DS.component.dispatch(host, "done", { total });
          }
        }, 1000);
      });

      resetBtn?.addEventListener("click", () => {
        stop();
        left = total;
        render(true);
        DS.haptic?.("tap", host);
      });

      host.__trControl = {
        reset: (nextTotal) => {
          stop();
          left = nextTotal ? Number(nextTotal) : total;
          render(true);
        },
      };
      render(false);
    });
  },
});

/* 2. phase-rail (cooperative game step indicator) */
define("phase-rail", {
  render: (o) => {
    const steps = list(o.items || "Clues|Check|Guess|Judge|Next");
    const cur = Math.max(0, Math.min(steps.length - 1, Number(o.current ?? 0)));
    return `<div ${box(o, { box: "flat", cls: "lrdl-phase-rail" })} data-phase-rail role="tablist" aria-label="${esc(o.label || "Game phase")}">${steps.map((s, i) => `<button type="button" class="pr-step${i < cur ? " is-done" : i === cur ? " is-active" : ""}" role="tab" aria-selected="${i === cur}" data-pr-i="${i}"><span class="pr-num">${i < cur ? "✓" : i + 1}</span><span>${esc(s)}</span></button>`).join("")}</div>`;
  },
  wire: (root) => {
    root.querySelectorAll("[data-phase-rail]").forEach((host) => {
      if (host.__pr) return; host.__pr = true;
      const steps = [...host.querySelectorAll("[data-pr-i]")];
      const setPhase = (idx) => {
        steps.forEach((s, i) => {
          s.classList.toggle("is-done", i < idx);
          s.classList.toggle("is-active", i === idx);
          s.setAttribute("aria-selected", String(i === idx));
          const n = s.querySelector(".pr-num");
          if (n) n.textContent = i < idx ? "✓" : String(i + 1);
        });
      };
      host.addEventListener("click", (e) => {
        const b = e.target.closest("[data-pr-i]");
        if (!b) return;
        const idx = Number(b.dataset.prI);
        setPhase(idx);
        DS.haptic?.("tick", b);
        DS.component.dispatch(host, "change", { phase: idx, label: b.textContent.trim() });
      });
      host.__setPhase = setPhase;
    });
  },
});

/* 3. clue-wall (duplicate clues automatically cross out & hide) */
define("clue-wall", {
  render: (o) => {
    const raw = list(o.items || "Ada:Galaxy|Ben:Orbit|Cy:Galaxy|Dee:Moon");
    const cards = raw.map((entry) => {
      const [who, word] = entry.includes(":") ? entry.split(":") : ["Player", entry];
      return { who: who.trim(), word: (word || "").trim() };
    });
    return `<div ${box(o, { box: "md", cls: "lrdl-clue-wall" })} data-clue-wall>
      <div class="cw-grid" data-cw-grid>${cards.map((c) => `<div class="cw-card" data-cw-card data-cw-word="${esc(c.word.toLowerCase())}"><span class="cw-who">${esc(c.who)}</span><span class="cw-word">${esc(c.word)}</span></div>`).join("")}</div>
      <div class="cw-acts">
        ${btn("Check duplicates", { kind: "primary", size: "sm", extra: "data-cw-dedup" })}
        ${btn("Hide / Reveal", { kind: "ghost", size: "sm", extra: "data-cw-toggle" })}
        ${btn("Reset", { kind: "ghost", size: "sm", extra: "data-cw-reset" })}
      </div>
    </div>`;
  },
  wire: (root) => {
    root.querySelectorAll("[data-clue-wall]").forEach((host) => {
      if (host.__cw) return; host.__cw = true;
      const checkDups = () => {
        const cards = [...host.querySelectorAll("[data-cw-card]")];
        const counts = new Map();
        cards.forEach((c) => {
          const w = (c.dataset.cwWord || c.querySelector(".cw-word")?.textContent || "").trim().toLowerCase();
          if (!w) return;
          counts.set(w, (counts.get(w) || 0) + 1);
        });
        let dups = 0;
        cards.forEach((c) => {
          const w = (c.dataset.cwWord || c.querySelector(".cw-word")?.textContent || "").trim().toLowerCase();
          const isDup = (counts.get(w) || 0) > 1;
          c.classList.toggle("is-dup", isDup);
          c.classList.toggle("is-survivor", !isDup && Boolean(w));
          c.querySelector(".cw-tag")?.remove();
          if (isDup) {
            dups++;
            const t = document.createElement("span");
            t.className = "cw-tag";
            t.textContent = "Duplicate";
            c.appendChild(t);
          }
        });
        DS.haptic?.(dups > 0 ? "warn" : "success", host);
        DS.toast?.({ text: dups > 0 ? `${dups} duplicate clue${dups === 1 ? "" : "s"} crossed out` : "All clues are unique!", tone: dups > 0 ? "warn" : "ok", ms: 2000, origin: host.querySelector("[data-cw-dedup]") });
        return dups;
      };
      host.querySelector("[data-cw-dedup]")?.addEventListener("click", checkDups);
      host.querySelector("[data-cw-toggle]")?.addEventListener("click", () => {
        host.querySelectorAll("[data-cw-card]").forEach((c) => c.classList.toggle("is-hidden"));
        DS.haptic?.("tap", host);
      });
      host.querySelector("[data-cw-reset]")?.addEventListener("click", () => {
        host.querySelectorAll("[data-cw-card]").forEach((c) => {
          c.classList.remove("is-dup", "is-survivor", "is-hidden");
          c.querySelector(".cw-tag")?.remove();
        });
        DS.haptic?.("tap", host);
      });
      host.__checkDups = checkDups;
    });
  },
});

/* 4. word-card (spotlight secret word with blur toggle & win/miss stamp) */
define("word-card", {
  ownAttrs: ["tone"],
  render: (o) => {
    const words = list(o.words || o.word || "SATURN|COMPASS|VOLCANO|LANTERN|ORIGAMI|GLACIER");
    const hideInit = has(o, "hidden");
    return `<div ${box(o, { box: "lg", tone: o.tone || "sun", cls: `lrdl-word-card${hideInit ? " is-hidden" : ""}` })} data-word-card data-words="${esc(words.join("|"))}">
      <div class="wc-top">
        ${badge(o.level || "Mystery Word", { version: "pill", tone: "ink", fill: "solid" })}
      </div>
      <div class="wc-word" data-wc-word>${esc(words[0] || "SATURN")}</div>
      <div class="wc-acts">
        ${btn(hideInit ? "Reveal" : "Hide", { kind: "ghost", size: "sm", extra: "data-wc-hide" })}
        ${btn("Next word", { kind: "default", size: "sm", extra: "data-wc-next" })}
        ${btn("Got it!", { kind: "primary", size: "sm", extra: "data-wc-win" })}
        ${btn("Missed", { kind: "ghost", size: "sm", extra: "data-wc-miss" })}
      </div>
    </div>`;
  },
  wire: (root) => {
    root.querySelectorAll("[data-word-card]").forEach((host) => {
      if (host.__wc) return; host.__wc = true;
      const pool = (host.dataset.words || "SATURN").split("|").map((s) => s.trim()).filter(Boolean);
      let idx = 0;
      const wordEl = host.querySelector("[data-wc-word]");
      const hideBtn = host.querySelector("[data-wc-hide]");

      const clearStamp = () => host.querySelector(".wc-stamp")?.remove();
      const stamp = (verdict, label) => {
        clearStamp();
        const el = document.createElement("span");
        el.className = "wc-stamp";
        el.dataset.verdict = verdict;
        el.textContent = label;
        host.appendChild(el);
        el.animate?.([{ transform: "scale(1.5) rotate(14deg)", opacity: 0 }, { transform: "scale(1) rotate(8deg)", opacity: 1 }], { duration: 240, easing: "cubic-bezier(0.34, 1.56, 0.64, 1)" });
      };

      hideBtn?.addEventListener("click", () => {
        const isHid = host.classList.toggle("is-hidden");
        const lbl = isHid ? "Reveal" : "Hide";
        if (DS.anim?.reel) DS.anim.reel(hideBtn, lbl, { duration: 180 });
        else hideBtn.textContent = lbl;
        DS.haptic?.("tap", host);
      });

      host.querySelector("[data-wc-next]")?.addEventListener("click", () => {
        clearStamp();
        idx = (idx + 1) % pool.length;
        const next = pool[idx];
        if (DS.anim?.reel) DS.anim.reel(wordEl, next, { duration: 260 });
        else wordEl.textContent = next;
        DS.haptic?.("tick", host);
        DS.component.dispatch(host, "next", { word: next, index: idx });
      });

      host.querySelector("[data-wc-win]")?.addEventListener("click", (e) => {
        host.classList.remove("is-hidden");
        stamp("win", "YES!");
        DS.fx?.confetti?.(e.currentTarget, { count: 22 });
        DS.haptic?.("success", host);
        DS.component.dispatch(host, "verdict", { ok: true, word: pool[idx] });
      });

      host.querySelector("[data-wc-miss]")?.addEventListener("click", () => {
        host.classList.remove("is-hidden");
        stamp("miss", "WOMP WOMP");
        DS.motion?.shake?.(host);
        DS.haptic?.("error", host);
        DS.component.dispatch(host, "verdict", { ok: false, word: pool[idx] });
      });
    });
  },
});

/* 5. invite-btn (copy invite link with reel morph + confetti) */
define("invite-btn", {
  ownAttrs: ["tone", "size"],
  render: (o) => btn(o.label || "Copy invite link", {
    kind: o.kind || "primary",
    tone: o.tone,
    size: o.size,
    cls: "lrdl-invite-btn",
    extra: `data-invite-btn data-invite-url="${esc(o.url || "")}"`,
  }),
  wire: (root) => {
    root.querySelectorAll("[data-invite-btn]").forEach((b) => {
      if (b.__inv) return; b.__inv = true;
      const orig = b.textContent.trim();
      let tid = 0;
      b.addEventListener("click", async () => {
        const url = b.dataset.inviteUrl || location.href;
        try {
          if (navigator.clipboard?.writeText) await navigator.clipboard.writeText(url);
        } catch { /* fallback ok */ }
        b.classList.add("is-copied");
        if (DS.anim?.reel) DS.anim.reel(b, "✓ Link copied", { duration: 220 });
        else b.textContent = "✓ Link copied";
        DS.fx?.confetti?.(b, { count: 16 });
        DS.haptic?.("success", b);
        DS.toast?.({ text: "Invite link copied!", tone: "ok", ms: 2000, origin: b });
        clearTimeout(tid);
        tid = setTimeout(() => {
          b.classList.remove("is-copied");
          if (DS.anim?.reel) DS.anim.reel(b, orig, { duration: 220 });
          else b.textContent = orig;
        }, 2200);
      });
    });
  },
});
