/* LRDL v9 - runtime. One delegated wiring pass; every interactive component
   is inert markup until wire() runs, and wire() is idempotent. */

const $ = (sel, root = document) => root.querySelector(sel);
const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];

const reduced = () => matchMedia("(prefers-reduced-motion: reduce)").matches
  || document.documentElement.dataset.motion === "off";

/* ── preferences ───────────────────────────────────────────────────── */
const PREF_KEY = "lrdl-v9-prefs";
const prefs = {
  _all() {
    try { return JSON.parse(localStorage.getItem(PREF_KEY) || "{}"); } catch { return {}; }
  },
  get(key) { return this._all()[key]; },
  set(key, value) {
    const all = this._all();
    all[key] = value;
    try { localStorage.setItem(PREF_KEY, JSON.stringify(all)); } catch { /* private mode */ }
    this.apply();
    return value;
  },
  all() { return this._all(); },
  reset() {
    try { localStorage.removeItem(PREF_KEY); } catch { /* ignore */ }
    this.apply();
  },
  apply() {
    const html = document.documentElement;
    const p = this._all();
    /* only touch what was actually chosen - never wipe a theme a page set */
    if (p.theme === "light" || p.theme === "dark") html.dataset.theme = p.theme;
    else if ("theme" in p) delete html.dataset.theme;
    if (p.motion === "off") html.dataset.motion = "off";
    else if ("motion" in p) delete html.dataset.motion;
    if (p.contrast === "more") html.dataset.contrast = "more";
    else if ("contrast" in p) delete html.dataset.contrast;
    if (p.palette && p.palette !== "default") html.dataset.palette = p.palette;
    else if ("palette" in p) delete html.dataset.palette;
  },
};

/* ── toasts ─────────────────────────────────────────────────────────── */
const toastHost = () => {
  let host = $("#v9-toasts");
  if (!host) {
    host = document.createElement("div");
    host.id = "v9-toasts";
    host.className = "toast-region";
    host.setAttribute("aria-live", "polite");
    host.style.cssText = "position:fixed;left:50%;bottom:calc(var(--bar-bottom, 76px) + 12px);transform:translateX(-50%);z-index:var(--z-toast);width:max-content;max-width:calc(100vw - 24px);align-items:center;";
    document.body.appendChild(host);
  }
  return host;
};
function toast(input, ms = 3600) {
  const o = typeof input === "string" ? { text: input } : (input || {});
  const el = document.createElement("div");
  el.className = "toast";
  if (o.tone) el.dataset.tone = o.tone;
  el.setAttribute("role", "status");
  el.textContent = o.text || "";
  toastHost().appendChild(el);
  const life = o.ms ?? ms;
  const close = () => { el.style.opacity = "0"; el.style.transition = "opacity .2s"; setTimeout(() => el.remove(), 220); };
  el.addEventListener("click", close);
  if (life > 0) setTimeout(close, life);
  return el;
}

function confetti(x, y, count = 18) {
  if (reduced()) return;
  const host = document.createElement("div");
  host.className = "confetti";
  host.style.cssText = `position:fixed;left:${x}px;top:${y}px;width:0;height:0;z-index:120;pointer-events:none`;
  const colours = ["var(--rust)", "var(--sun)", "var(--sky)", "var(--mint)"];
  for (let i = 0; i < count; i++) {
    const bit = document.createElement("i");
    bit.style.cssText = `--x:${(Math.random() * 160 - 80).toFixed(0)}px;--c:${colours[i % 4]};--d:${(Math.random() * 160).toFixed(0)}ms;--r:${(Math.random() * 360).toFixed(0)}deg;left:0;top:0`;
    host.appendChild(bit);
  }
  document.body.appendChild(host);
  setTimeout(() => host.remove(), 1600);
}

/* ── small helpers ─────────────────────────────────────────────────── */
function copyText(text) {
  const done = () => toast({ text: "Copied", tone: "ok", ms: 1600 });
  if (navigator.clipboard?.writeText) {
    navigator.clipboard.writeText(text).then(done).catch(() => fallback());
  } else fallback();
  function fallback() {
    const ta = document.createElement("textarea");
    ta.value = text; ta.style.position = "fixed"; ta.style.opacity = "0";
    document.body.appendChild(ta); ta.select();
    try { document.execCommand("copy"); done(); } catch { /* nothing to do */ }
    ta.remove();
  }
}

function trapFocus(root, onClose) {
  const prev = document.activeElement;
  const sel = 'a[href],button:not([disabled]),input:not([disabled]),select,textarea,[tabindex]:not([tabindex="-1"])';
  const first = root.querySelector(sel);
  (first || root).focus();
  const onKey = (e) => {
    if (e.key === "Escape") { e.preventDefault(); onClose(); }
    if (e.key !== "Tab") return;
    const items = [...root.querySelectorAll(sel)].filter((el) => el.offsetParent !== null);
    if (!items.length) return;
    const f = items[0], l = items[items.length - 1];
    if (e.shiftKey && document.activeElement === f) { e.preventDefault(); l.focus(); }
    else if (!e.shiftKey && document.activeElement === l) { e.preventDefault(); f.focus(); }
  };
  root.addEventListener("keydown", onKey);
  return () => {
    root.removeEventListener("keydown", onKey);
    if (prev && prev.focus) prev.focus();
  };
}

/* ── the wiring ────────────────────────────────────────────────────── */
function wire(root = document) {
  wireReveals(root);
  wireTabs(root);
  wireSelects(root);
  wireDialogs(root);
  wireCarousels(root);
  wirePlayers(root);
  wireCounters(root);
  wireTimers(root);
  wirePolls(root);
  wireToggles(root);
  wireCopy(root);
  wireTagsInputs(root);
  wireInlineEdits(root);
  wireFilterbars(root);
  wireCommands(root);
  wireAutocompletes(root);
  wireSignature(root);
  wirePlayful(root);
  wireSteppers(root);
  wireOtp(root);
  wireDraglists(root);
  wireContextMenus(root);

  $$("[data-theme-set]", root).forEach((b) => {
    const box = b.closest(".themeswitch");
    if (!box || box.__ts) return;
    box.__ts = true;
    const sync = () => {
      const cur = document.documentElement.dataset.theme || "auto";
      $$("[data-theme-set]", box).forEach((x) => x.setAttribute("aria-pressed", String(x.dataset.themeSet === cur)));
    };
    box.addEventListener("click", (e) => {
      const x = e.target.closest("[data-theme-set]");
      if (!x) return;
      prefs.set("theme", x.dataset.themeSet === "auto" ? null : x.dataset.themeSet);
      if (x.dataset.themeSet === "auto") delete document.documentElement.dataset.theme;
      sync();
    });
    sync();
  });
}

function wireReveals(root) {
  const els = $$(".rise", root).filter((el) => !el.__rise);
  if (!els.length) return;
  els.forEach((el) => { el.__rise = true; });
  if (!("IntersectionObserver" in window) || reduced()) {
    els.forEach((el) => el.classList.add("in"));
    return;
  }
  const io = new IntersectionObserver((entries) => entries.forEach((e) => {
    if (!e.isIntersecting) return;
    e.target.classList.add("in");
    io.unobserve(e.target);
  }), { threshold: 0.12, rootMargin: "0px 0px -4% 0px" });
  els.forEach((el) => io.observe(el));
}

function wireTabs(root) {
  $$("[data-tabs]", root).forEach((box) => {
    if (box.__tabs) return;
    box.__tabs = true;
    const tabs = $$('[role="tab"]', box);
    const panels = $$('[role="tabpanel"]', box);
    const pick = (i, focus) => {
      tabs.forEach((t, j) => {
        const on = i === j;
        t.setAttribute("aria-selected", String(on));
        t.tabIndex = on ? 0 : -1;
        if (panels[j]) panels[j].hidden = !on;
      });
      if (focus && tabs[i]) tabs[i].focus();
    };
    tabs.forEach((t, i) => {
      t.addEventListener("click", () => pick(i));
      t.addEventListener("keydown", (e) => {
        let n = null;
        if (e.key === "ArrowRight" || e.key === "ArrowDown") n = (i + 1) % tabs.length;
        else if (e.key === "ArrowLeft" || e.key === "ArrowUp") n = (i - 1 + tabs.length) % tabs.length;
        else if (e.key === "Home") n = 0;
        else if (e.key === "End") n = tabs.length - 1;
        if (n === null) return;
        e.preventDefault();
        pick(n, true);
      });
    });
    if (tabs.length) pick(Math.max(0, tabs.findIndex((t) => t.getAttribute("aria-selected") === "true")));
  });
}

function wireSelects(root) {
  $$("[data-select]", root).forEach((box) => {
    if (box.__sel) return;
    box.__sel = true;
    const btn = $(".select-btn", box);
    const menu = $(".select-menu", box);
    const out = $("output[data-select-out]", box);
    const input = $("input[data-select-input]", box);
    if (!btn || !menu) return;
    const opts = $$('[role="option"]', menu);
    let cursor = Math.max(0, opts.findIndex((o) => o.getAttribute("aria-selected") === "true"));
    const open = (on) => {
      btn.setAttribute("aria-expanded", String(on));
      menu.hidden = !on;
      if (on) { opts.forEach((o) => (o.tabIndex = -1)); const o = opts[cursor]; if (o) { o.tabIndex = 0; o.focus(); } }
    };
    const choose = (o) => {
      opts.forEach((x) => x.setAttribute("aria-selected", String(x === o)));
      const label = o.dataset.label || o.textContent.trim();
      if (out) out.textContent = label;
      if (input) { input.value = o.dataset.value ?? label; input.dispatchEvent(new Event("change", { bubbles: true })); }
      btn.firstChild.textContent = label;
      open(false);
      btn.focus();
    };
    btn.addEventListener("click", () => open(menu.hidden));
    opts.forEach((o, i) => {
      o.addEventListener("click", () => choose(o));
      o.addEventListener("keydown", (e) => {
        if (e.key === "ArrowDown" || e.key === "ArrowUp") {
          e.preventDefault();
          cursor = (i + (e.key === "ArrowDown" ? 1 : -1) + opts.length) % opts.length;
          opts[cursor].focus();
        } else if (e.key === "Enter" || e.key === " ") { e.preventDefault(); choose(o); }
        else if (e.key === "Escape") { open(false); btn.focus(); }
      });
    });
    document.addEventListener("click", (e) => { if (!box.contains(e.target) && !menu.hidden) open(false); });
  });
}

function wireDialogs(root) {
  $$("[data-dlg-open]", root).forEach((b) => {
    if (b.__dlg) return;
    b.__dlg = true;
    b.addEventListener("click", () => {
      const d = document.getElementById(b.dataset.dlgOpen);
      if (!d) return;
      if (d.showModal) d.showModal(); else d.setAttribute("open", "");
      trapFocus(d, () => { d.close ? d.close() : d.removeAttribute("open"); });
    });
  });
  $$("[data-dlg-close]", root).forEach((b) => {
    if (b.__dc) return;
    b.__dc = true;
    b.addEventListener("click", () => { const d = b.closest("dialog"); if (d) d.close ? d.close() : d.removeAttribute("open"); });
  });
  $$("[data-lb-open]", root).forEach((b) => {
    if (b.__lb) return;
    b.__lb = true;
    b.addEventListener("click", () => { const d = document.getElementById(b.dataset.lbOpen); if (d?.showModal) d.showModal(); });
  });
  $$("[data-lb-close]", root).forEach((b) => {
    if (b.__lc) return;
    b.__lc = true;
    b.addEventListener("click", () => b.closest("dialog")?.close());
  });
}

function wireCarousels(root) {
  $$("[data-carousel]", root).forEach((box) => {
    if (box.__car) return;
    box.__car = true;
    const track = $(".car-track", box);
    const prev = $("[data-prev]", box);
    const next = $("[data-next]", box);
    if (!track) return;
    const step = () => {
      const first = track.firstElementChild;
      return first ? first.getBoundingClientRect().width + 16 : track.clientWidth * 0.9;
    };
    if (prev) prev.addEventListener("click", () => track.scrollBy({ left: -step(), behavior: reduced() ? "auto" : "smooth" }));
    if (next) next.addEventListener("click", () => track.scrollBy({ left: step(), behavior: reduced() ? "auto" : "smooth" }));
  });
}

function wirePlayers(root) {
  $$("[data-audio-player]", root).forEach((box) => {
    if (box.__ap) return;
    box.__ap = true;
    const audio = $("[data-ap-audio]", box);
    const btn = $("[data-ap-toggle]", box);
    const seek = $("[data-ap-seek]", box);
    const time = $("[data-ap-time]", box);
    if (!audio || !btn) return;
    const fmt = (t) => (isFinite(t) ? `${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, "0")}` : "0:00");
    btn.addEventListener("click", () => {
      if (audio.paused) audio.play?.().catch(() => {});
      else audio.pause();
    });
    audio.addEventListener("play", () => { btn.textContent = "❚❚"; btn.setAttribute("aria-label", "Pause"); });
    audio.addEventListener("pause", () => { btn.textContent = "▶"; btn.setAttribute("aria-label", "Play"); });
    audio.addEventListener("timeupdate", () => {
      if (time) time.textContent = fmt(audio.currentTime);
      if (seek && audio.duration) seek.value = String((audio.currentTime / audio.duration) * 100);
    });
    seek?.addEventListener("input", () => { if (audio.duration) audio.currentTime = (seek.value / 100) * audio.duration; });
  });
}

function wireCounters(root) {
  $$("[data-count]", root).forEach((el) => {
    if (el.__cu) return;
    el.__cu = true;
    const to = Number(el.dataset.count);
    if (!isFinite(to) || reduced()) return;
    const io = new IntersectionObserver(([e]) => {
      if (!e.isIntersecting) return;
      io.disconnect();
      const t0 = performance.now();
      const step = (t) => {
        const p = Math.min(1, (t - t0) / 900);
        el.textContent = String(Math.round(to * (1 - Math.pow(1 - p, 3))));
        if (p < 1) requestAnimationFrame(step);
      };
      requestAnimationFrame(step);
    }, { threshold: 0.5 });
    io.observe(el);
  });
}

function wireTimers(root) {
  $$("[data-timer]", root).forEach((box) => {
    if (box.__tm) return;
    box.__tm = true;
    const disp = $(".timer-display", box);
    const laps = $(".timer-laps", box);
    const go = $("[data-timer-go]", box);
    let t = 0, started = 0, tick = null;
    const fmt = (ms) => `${String(Math.floor(ms / 60000)).padStart(2, "0")}:${String(Math.floor((ms % 60000) / 1000)).padStart(2, "0")}.${Math.floor((ms % 1000) / 100)}`;
    box.addEventListener("click", (e) => {
      if (e.target.closest("[data-timer-go]")) {
        if (tick) { clearInterval(tick); tick = null; t = Date.now() - started; if (go) go.textContent = "Start"; }
        else { started = Date.now() - t; tick = setInterval(() => { t = Date.now() - started; if (disp) disp.textContent = fmt(t); }, 100); if (go) go.textContent = "Pause"; }
      }
      if (e.target.closest("[data-timer-lap]") && laps && disp) {
        const li = document.createElement("li"); li.textContent = disp.textContent; laps.prepend(li);
      }
      if (e.target.closest("[data-timer-reset]")) {
        clearInterval(tick); tick = null; t = 0;
        if (disp) disp.textContent = fmt(0); if (laps) laps.innerHTML = ""; if (go) go.textContent = "Start";
      }
    });
  });
  $$("[data-countdown]", root).forEach((el) => {
    if (el.__cd) return;
    el.__cd = true;
    const to = new Date(el.dataset.to || Date.now() + 3600e3).getTime();
    const draw = () => {
      const d = Math.max(0, to - Date.now());
      const h = Math.floor(d / 3600e3), m = Math.floor((d % 3600e3) / 60e3), s = Math.floor((d % 60e3) / 1000);
      el.textContent = `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
    };
    draw(); setInterval(draw, 1000);
  });
}

function wirePolls(root) {
  $$("[data-poll]", root).forEach((box) => {
    if (box.__poll) return;
    box.__poll = true;
    const btn = $("[data-poll-vote]", box);
    btn?.addEventListener("click", () => {
      if (!box.querySelector("input:checked")) { toast({ text: "Pick an option first.", tone: "warn" }); return; }
      btn.textContent = "Counted";
      btn.disabled = true;
      toast({ text: "Vote counted.", tone: "ok" });
    });
  });
}

function wireToggles(root) {
  $$("[data-flip]", root).forEach((b) => {
    if (b.__fl) return;
    b.__fl = true;
    b.addEventListener("click", () => {
      b.classList.toggle("is-flipped");
      b.setAttribute("aria-pressed", String(b.classList.contains("is-flipped")));
    });
  });
  $$("[data-sig-clear]", root).forEach((b) => {
    if (b.__sc) return;
    b.__sc = true;
    b.addEventListener("click", () => {
      const cv = b.closest(".sig")?.querySelector(".sig-canvas");
      const ctx = cv?.getContext("2d");
      if (cv && ctx) ctx.clearRect(0, 0, cv.width, cv.height);
    });
  });
}

function wireCopy(root) {
  $$("[data-copy]", root).forEach((b) => {
    if (b.__cp) return;
    b.__cp = true;
    b.addEventListener("click", () => {
      copyText(b.dataset.copy || "");
      const old = b.textContent;
      b.textContent = "Copied";
      setTimeout(() => { b.textContent = old; }, 1400);
    });
  });
}

function wireTagsInputs(root) {
  $$("[data-tagsinput]", root).forEach((box) => {
    if (box.__ti) return;
    box.__ti = true;
    const tags = $(".ti-tags", box);
    const input = $(".ti-input", box);
    if (!tags || !input) return;
    const add = (v) => {
      const text = String(v || "").trim();
      if (!text) return;
      const tag = document.createElement("span");
      tag.className = "ti-tag";
      tag.textContent = text;
      const x = document.createElement("button");
      x.type = "button"; x.className = "ti-x"; x.dataset.tiX = "";
      x.setAttribute("aria-label", `Remove ${text}`); x.textContent = "×";
      tag.appendChild(x); tags.appendChild(tag);
    };
    input.addEventListener("keydown", (e) => {
      if (e.key === "Enter" && input.value.trim()) { e.preventDefault(); add(input.value); input.value = ""; }
      else if (e.key === "Backspace" && !input.value && tags.lastElementChild) tags.lastElementChild.remove();
    });
    tags.addEventListener("click", (e) => {
      const x = e.target.closest("[data-ti-x]");
      x?.closest(".ti-tag")?.remove();
    });
  });
}

function wireInlineEdits(root) {
  $$("[data-inline-edit]", root).forEach((box) => {
    if (box.__ie) return;
    box.__ie = true;
    const t = $(".ie-text", box);
    if (!t) return;
    const start = () => { if (t.isContentEditable) return; t.contentEditable = "true"; t.focus(); };
    const stop = () => { if (!t.isContentEditable) return; t.contentEditable = "false"; };
    t.addEventListener("click", start);
    t.addEventListener("focus", start);
    t.addEventListener("blur", stop);
    t.addEventListener("keydown", (e) => {
      if (e.key === "Enter" || e.key === "Escape") { e.preventDefault(); t.blur(); }
    });
  });
}

function wireFilterbars(root) {
  $$("[data-filterbar]", root).forEach((box) => {
    if (box.__fb) return;
    box.__fb = true;
    const input = $(".filterbar-input", box);
    const count = $("[data-count]", box);
    const clear = $("[data-clear]", box);
    const list = box.nextElementSibling;
    if (!input || !list) return;
    const items = $$(".filter-item", list);
    const run = () => {
      const q = input.value.trim().toLowerCase();
      let n = 0;
      items.forEach((it) => { const hit = !q || it.textContent.toLowerCase().includes(q); it.hidden = !hit; if (hit) n++; });
      if (count) count.textContent = String(n);
      if (clear) clear.hidden = !q;
    };
    input.addEventListener("input", run);
    clear?.addEventListener("click", () => { input.value = ""; run(); input.focus(); });
  });
}

function wireCommands(root) {
  $$("[data-command]", root).forEach((box) => {
    if (box.__cmd) return;
    box.__cmd = true;
    const input = $("input", box);
    const items = $$(".cmd-item", box);
    const empty = $(".cmd-empty", box);
    if (!input) return;
    const run = () => {
      const q = input.value.trim().toLowerCase();
      let n = 0;
      items.forEach((it) => { const hit = !q || it.textContent.toLowerCase().includes(q); it.hidden = !hit; if (hit) n++; });
      if (empty) empty.hidden = n > 0;
    };
    input.addEventListener("input", run);
    input.addEventListener("keydown", (e) => {
      if (e.key !== "Enter") return;
      const first = items.find((i) => !i.hidden);
      if (first) { e.preventDefault(); first.click(); }
    });
  });
}

function wireAutocompletes(root) {
  $$("[data-autocomplete]", root).forEach((box) => {
    if (box.__ac) return;
    box.__ac = true;
    const input = $("input", box);
    const list = $(".ac-list", box);
    const empty = $(".ac-empty", box);
    const items = $$(".ac-item", box);
    if (!input || !list) return;
    const run = () => {
      const q = input.value.trim().toLowerCase();
      let n = 0;
      items.forEach((it) => { const hit = !q || it.textContent.toLowerCase().includes(q); it.hidden = !hit; if (hit) n++; });
      list.hidden = !q;
      input.setAttribute("aria-expanded", String(!!q));
      if (empty) empty.hidden = n > 0;
    };
    input.addEventListener("input", run);
    input.addEventListener("keydown", (e) => {
      if (e.key === "Escape") { list.hidden = true; input.setAttribute("aria-expanded", "false"); }
    });
    items.forEach((it) => it.addEventListener("click", () => {
      input.value = it.textContent.trim();
      list.hidden = true;
      input.setAttribute("aria-expanded", "false");
    }));
    document.addEventListener("click", (e) => { if (!box.contains(e.target)) list.hidden = true; });
  });
}

function wireSignature(root) {
  $$(".sig-canvas", root).forEach((cv) => {
    if (cv.__sg) return;
    cv.__sg = true;
    const ctx = cv.getContext("2d");
    if (!ctx) return;
    ctx.lineWidth = 2.5; ctx.lineCap = "round"; ctx.lineJoin = "round";
    ctx.strokeStyle = getComputedStyle(cv).color || "#111";
    let on = false;
    const pt = (e) => {
      const r = cv.getBoundingClientRect();
      return [(e.clientX - r.left) * cv.width / r.width, (e.clientY - r.top) * cv.height / r.height];
    };
    cv.addEventListener("pointerdown", (e) => { on = true; try { cv.setPointerCapture(e.pointerId); } catch { /* ignore */ } const p = pt(e); ctx.beginPath(); ctx.moveTo(p[0], p[1]); });
    cv.addEventListener("pointermove", (e) => { if (!on) return; const p = pt(e); ctx.lineTo(p[0], p[1]); ctx.stroke(); });
    const stop = () => { on = false; };
    cv.addEventListener("pointerup", stop);
    cv.addEventListener("pointercancel", stop);
  });
}

function wirePlayful(root) {
  $$("[data-magnetic]", root).forEach((b) => {
    if (b.__mg) return;
    b.__mg = true;
    b.addEventListener("pointermove", (e) => {
      const r = b.getBoundingClientRect();
      const dx = (e.clientX - (r.left + r.width / 2)) / r.width * 12;
      const dy = (e.clientY - (r.top + r.height / 2)) / r.height * 12;
      b.style.transform = `translate(${dx.toFixed(1)}px, ${dy.toFixed(1)}px)`;
    });
    b.addEventListener("pointerleave", () => { b.style.transform = ""; });
  });
  $$("[data-scramble]", root).forEach((el) => {
    if (el.__sc) return;
    el.__sc = true;
    const final = el.dataset.scramble || el.textContent;
    if (reduced()) return;
    const chars = "!<>-_/[]{}-=+*^?#";
    let frame = 0;
    const total = Math.max(8, final.length * 2);
    const iv = setInterval(() => {
      frame++;
      el.textContent = final.split("").map((ch, i) => ch === " " ? " " : i < frame / 2 ? ch : chars[Math.floor(Math.random() * chars.length)]).join("");
      if (frame >= total) { clearInterval(iv); el.textContent = final; }
    }, 40);
  });
  $$("[data-tilt]", root).forEach((box) => {
    if (box.__tl) return;
    box.__tl = true;
    box.addEventListener("pointermove", (e) => {
      const r = box.getBoundingClientRect();
      const px = (e.clientX - r.left) / r.width - 0.5;
      const py = (e.clientY - r.top) / r.height - 0.5;
      box.style.transform = `perspective(600px) rotateX(${(-py * 10).toFixed(2)}deg) rotateY(${(px * 10).toFixed(2)}deg)`;
    });
    box.addEventListener("pointerleave", () => { box.style.transform = ""; });
  });
  $$("[data-spotlight]", root).forEach((box) => {
    if (box.__sp) return;
    box.__sp = true;
    box.addEventListener("pointermove", (e) => {
      const r = box.getBoundingClientRect();
      box.style.setProperty("--mx", `${e.clientX - r.left}px`);
      box.style.setProperty("--my", `${e.clientY - r.top}px`);
      box.classList.add("is-lit");
    });
    box.addEventListener("pointerleave", () => box.classList.remove("is-lit"));
  });
  $$("[data-zoom]", root).forEach((st) => {
    if (st.__zm) return;
    st.__zm = true;
    const img = $("img", st);
    const lens = $(".zoom-lens", st);
    if (!img || !lens) return;
    lens.style.backgroundImage = `url("${st.dataset.src || img.src}")`;
    st.addEventListener("pointermove", (e) => {
      const r = st.getBoundingClientRect();
      const x = e.clientX - r.left, y = e.clientY - r.top;
      const lw = lens.offsetWidth || 130, lh = lens.offsetHeight || 130;
      lens.style.left = `${x}px`; lens.style.top = `${y}px`;
      lens.style.backgroundSize = `${r.width * 2}px ${r.height * 2}px`;
      lens.style.backgroundPosition = `${lw / 2 - x * 2}px ${lh / 2 - y * 2}px`;
      lens.style.opacity = "1";
    });
    st.addEventListener("pointerleave", () => { lens.style.opacity = "0"; });
  });
}

function wireSteppers(root) {
  $$("[data-stepper]", root).forEach((box) => {
    if (box.__st) return;
    box.__st = true;
    const out = $("[data-value]", box);
    const min = Number(box.dataset.min ?? 0);
    const max = Number(box.dataset.max ?? 99);
    box.addEventListener("click", (e) => {
      const b = e.target.closest("[data-step]");
      if (!b || !out) return;
      const v = Math.max(min, Math.min(max, (Number(out.textContent) || 0) + Number(b.dataset.step)));
      out.textContent = String(v);
    });
  });
}

function wireOtp(root) {
  $$(".otp", root).forEach((box) => {
    if (box.__otp) return;
    box.__otp = true;
    const inputs = $$("input", box);
    inputs.forEach((inp, i) => {
      inp.addEventListener("input", () => {
        inp.value = inp.value.replace(/\D/g, "").slice(0, 1);
        if (inp.value && inputs[i + 1]) inputs[i + 1].focus();
      });
      inp.addEventListener("keydown", (e) => {
        if (e.key === "Backspace" && !inp.value && inputs[i - 1]) inputs[i - 1].focus();
      });
      inp.addEventListener("paste", (e) => {
        const text = (e.clipboardData?.getData("text") || "").replace(/\D/g, "");
        if (!text) return;
        e.preventDefault();
        inputs.forEach((x, j) => { if (text[j]) x.value = text[j]; });
        inputs[Math.min(inputs.length - 1, text.length)].focus();
      });
    });
  });
}

function wireDraglists(root) {
  $$("[data-draglist]", root).forEach((list) => {
    if (list.__dl) return;
    list.__dl = true;
    let from = null;
    list.addEventListener("dragstart", (e) => {
      const li = e.target.closest(".dl-item");
      if (!li) return;
      from = li; li.classList.add("is-dragging");
      e.dataTransfer?.setData("text/plain", "");
      if (e.dataTransfer) e.dataTransfer.effectAllowed = "move";
    });
    list.addEventListener("dragend", () => { from?.classList.remove("is-dragging"); from = null; });
    list.addEventListener("dragover", (e) => {
      e.preventDefault();
      const to = e.target.closest(".dl-item");
      if (!to || !from || to === from) return;
      const r = to.getBoundingClientRect();
      list.insertBefore(from, e.clientY > r.top + r.height / 2 ? to.nextSibling : to);
    });
  });
}

function wireContextMenus(root) {
  $$("[data-ctx-zone]", root).forEach((zone) => {
    if (zone.__ctx) return;
    zone.__ctx = true;
    zone.addEventListener("contextmenu", (e) => {
      e.preventDefault();
      const menu = document.getElementById(zone.dataset.ctxZone);
      if (!menu) return;
      menu.style.left = `${e.clientX}px`;
      menu.style.top = `${e.clientY}px`;
      try { menu.showPopover(); } catch { /* ignore */ }
    });
  });
}

/* ── the public runtime ────────────────────────────────────────────── */
const DS = {
  wire, toast, confetti, prefs, copy: copyText, reduced, trapFocus,
  haptic(pattern = 8) {
    if (prefs.get("haptics") === "off") return;
    try { navigator.vibrate?.(pattern); } catch { /* ignore */ }
  },
  motionOff: reduced,
  announce(msg) {
    let live = $("#v9-live");
    if (!live) {
      live = document.createElement("div");
      live.id = "v9-live"; live.className = "sr-only";
      live.setAttribute("aria-live", "polite");
      document.body.appendChild(live);
    }
    live.textContent = msg;
  },
  ready(fn) {
    if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", fn, { once: true });
    else fn();
  },
};

prefs.apply();
window.DS = DS;
export { DS, wire, toast, confetti, prefs };
