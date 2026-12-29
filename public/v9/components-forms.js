/* LRDL v9 — Standard Form & Selection Control Wrappers.
   Thin wrappers delegating validation, quantization, ARIA, haptics,
   drag-and-drop, and resizing to engine.js, backend.js, and scaffold.js. */

import { esc, has, list, uid } from "./helpers.js";
import { DS } from "./runtime.js";

const { define } = DS.component;
const { box } = DS.ui;
const { OTP_WORDS } = DS.res;

/* 1. select (custom fluid listbox — zero native OS popup) */
define("select", {
  render: (o) => {
    const id = uid("sel");
    const opts = list(o.items || "Option A|Option B|Option C");
    const initial = opts[0] || "";
    return `<div class="field lrdl-sel" data-lrdl-sel><label id="${id}-lbl" for="${id}-btn">${esc(o.label || "Choose")}</label><input type="hidden" name="${esc(o.name || id)}" value="${esc(initial)}" data-sel-val><div class="select-wrap"><button id="${id}-btn" type="button" class="select sel-trigger" role="combobox" aria-haspopup="listbox" aria-expanded="false" aria-controls="${id}-list" aria-labelledby="${id}-lbl ${id}-btn" data-sel-btn><span data-sel-text>${esc(initial)}</span></button><span class="select-chev" aria-hidden="true">▾</span><ul id="${id}-list" class="sel-list lrdl-box" data-box="sm" role="listbox" aria-labelledby="${id}-lbl" hidden>${opts.map((x, i) => `<li class="sel-opt${i === 0 ? " is-sel" : ""}" role="option" tabindex="-1" aria-selected="${i === 0}" data-sel-opt="${esc(x)}">${esc(x)}</li>`).join("")}</ul></div></div>`;
  },
  wire: (root) => {
    root.querySelectorAll("[data-lrdl-sel]").forEach((host) => {
      if (host.__sel) return; host.__sel = true;
      const btn = host.querySelector("[data-sel-btn]");
      const txt = host.querySelector("[data-sel-text]");
      const inp = host.querySelector("[data-sel-val]");
      const menu = host.querySelector(".sel-list");
      const opts = [...host.querySelectorAll("[data-sel-opt]")];
      if (!btn || !menu || !opts.length) return;
      let offEsc = null, offOut = null, idx = 0, closing = false;
      const pick = (i, focusBtn = true) => {
        idx = Math.max(0, Math.min(opts.length - 1, i));
        const val = opts[idx].dataset.selOpt;
        opts.forEach((el, k) => {
          el.classList.toggle("is-sel", k === idx);
          el.setAttribute("aria-selected", String(k === idx));
        });
        if (inp) inp.value = val;
        if (txt && txt.textContent !== val) {
          if (DS.text?.swap) DS.text.swap(txt, val, { effect: "reel", resize: false });
          else txt.textContent = val;
        }
        inp?.dispatchEvent(new Event("change", { bubbles: true }));
        DS.haptic?.("tap", btn);
        close(focusBtn);
      };
      const close = (focusBtn = false) => {
        if (menu.hidden || closing) return;
        offEsc?.(); offEsc = null; offOut?.(); offOut = null;
        btn.setAttribute("aria-expanded", "false");
        host.classList.remove("is-open");
        const finish = () => { menu.hidden = true; closing = false; if (focusBtn) btn.focus(); };
        if (typeof menu.animate === "function" && !DS.anim?.reduced?.()) {
          closing = true;
          const a = menu.animate(
            [{ opacity: 1, transform: "translateY(0) scale(1)" }, { opacity: 0, transform: "translateY(-6px) scale(.97)" }],
            { duration: 140, easing: "cubic-bezier(.4,0,1,1)" }
          );
          a.onfinish = finish; a.oncancel = finish;
        } else finish();
      };
      const open = () => {
        if (!menu.hidden && !closing) { close(false); return; }
        closing = false;
        menu.hidden = false;
        btn.setAttribute("aria-expanded", "true");
        host.classList.add("is-open");
        if (typeof menu.animate === "function" && !DS.anim?.reduced?.()) {
          menu.animate(
            [{ opacity: 0, transform: "translateY(-8px) scale(.96)" }, { opacity: 1, transform: "translateY(0) scale(1)" }],
            { duration: 220, easing: "cubic-bezier(.22,1.28,.36,1)" }
          );
        }
        DS.haptic?.("open", btn);
        offEsc = DS.guard?.escape?.(() => { close(true); return true; }) || null;
        offOut = DS.guard?.outsideClick?.(menu, () => close(false), { ignore: btn }) || null;
        opts[idx]?.focus();
      };
      btn.addEventListener("click", open);
      btn.addEventListener("keydown", (e) => {
        if (e.key === "ArrowDown" || e.key === "ArrowUp" || e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          open();
        }
      });
      menu.addEventListener("click", (e) => {
        const opt = e.target.closest("[data-sel-opt]");
        if (!opt) return;
        pick(opts.indexOf(opt), true);
      });
      menu.addEventListener("keydown", (e) => {
        const cur = opts.indexOf(document.activeElement);
        if (e.key === "ArrowDown") { e.preventDefault(); opts[(cur + 1) % opts.length]?.focus(); }
        else if (e.key === "ArrowUp") { e.preventDefault(); opts[(cur - 1 + opts.length) % opts.length]?.focus(); }
        else if (e.key === "Home") { e.preventDefault(); opts[0]?.focus(); }
        else if (e.key === "End") { e.preventDefault(); opts[opts.length - 1]?.focus(); }
        else if (e.key === "Enter" || e.key === " ") { e.preventDefault(); if (cur >= 0) pick(cur, true); }
      });
    });
  },
});

/* 2. checkbox (variant: box | switch | card) */
define("checkbox", {
  ownAttrs: ["tone"],
  render: (o) => {
    const id = uid("cb");
    const v = ["box", "switch", "card"].includes(o.variant) ? o.variant : "box";
    return `<label class="lrdl-cb" data-variant="${v}" for="${id}"${o.tone ? ` data-tone="${esc(o.tone)}"` : ""}><input id="${id}" name="${esc(o.name || id)}" type="checkbox"${has(o, "checked") ? " checked" : ""}><span class="cb-box" aria-hidden="true">${v === "switch" ? "" : "✓"}</span><span>${esc(o.label || "Accept terms")}</span></label>`;
  },
});

/* 3. radio-group (variant: stack | row | cards | segmented) */
define("radio-group", {
  ownAttrs: ["tone"],
  render: (o) => {
    const name = uid("rg");
    const v = ["stack", "row", "cards", "segmented"].includes(o.variant) ? o.variant : "stack";
    const opts = list(o.items || "Small|Medium|Large");
    return `<fieldset class="lrdl-rg" data-variant="${v}"${o.tone ? ` data-tone="${esc(o.tone)}"` : ""}><legend>${esc(o.label || "Select one")}</legend><div class="rg-items">${opts.map((x, i) => `<label class="lrdl-radio"><input type="radio" name="${name}" value="${esc(x)}"${i === 0 ? " checked" : ""}><span class="rd-dot" aria-hidden="true"></span><span>${esc(x)}</span></label>`).join("")}</div></fieldset>`;
  },
});

/* 4. search (with clear button & Escape clear; variant: pill | box | minimal) */
define("search", {
  render: (o) => {
    const id = uid("srch");
    const v = ["pill", "box", "minimal"].includes(o.variant) ? o.variant : "pill";
    return `<div class="lrdl-search" data-variant="${v}" data-search-field><span class="srch-ico" aria-hidden="true">⌕</span><label class="sr-only" for="${id}">${esc(o.label || "Search")}</label><input id="${id}" class="srch-input" type="search" placeholder="${esc(o.placeholder || "Search components…")}" autocomplete="off"><button type="button" class="srch-clear" data-srch-clear aria-label="Clear search" hidden>×</button></div>`;
  },
  wire: (root) => {
    root.querySelectorAll("[data-search-field]").forEach((host) => {
      if (host.__sr) return; host.__sr = true;
      const inp = host.querySelector(".srch-input");
      const clr = host.querySelector("[data-srch-clear]");
      const sync = () => { if (clr) clr.hidden = !inp.value; };
      inp.addEventListener("input", () => { sync(); DS.bus?.emit("search:input", { query: inp.value, el: host }); });
      inp.addEventListener("keydown", (e) => { if (e.key === "Escape" && inp.value) { e.stopPropagation(); inp.value = ""; sync(); inp.dispatchEvent(new Event("input", { bubbles: true })); } });
      clr?.addEventListener("click", () => { inp.value = ""; sync(); inp.focus(); DS.haptic?.("tap", clr); inp.dispatchEvent(new Event("input", { bubbles: true })); });
      sync();
    });
  },
});

/* 5. otp (one-time passcode; length 3-8; variant: box | underline | pill) */
define("otp", {
  render: (o) => {
    const v = ["box", "underline", "pill"].includes(o.variant) ? o.variant : "box";
    const len = DS.control.quantize(o.length ?? 4, { min: 3, max: 8, step: 1 });
    const boxes = Array.from({ length: len }, (_, i) => `<input class="otp-cell" type="text" inputmode="numeric" maxlength="1" pattern="[0-9]*" aria-label="Digit ${i + 1} of ${len}" data-otp-i="${i}">`).join("");
    return `<div class="field" data-otp-field data-variant="${v}" data-len="${len}"><span class="otp-label">${esc(o.label || "Verification code")}</span><div class="otp-wrap"><div class="otp-row" role="group" aria-label="${esc(o.label || "One-time passcode")}">${boxes}</div><button type="button" class="btn" data-kind="primary" data-size="sm" data-otp-enter>Enter</button></div></div>`;
  },
  wire: (root) => {
    root.querySelectorAll("[data-otp-field]").forEach((host) => {
      if (host.__otp) return; host.__otp = true;
      const cells = [...host.querySelectorAll(".otp-cell")];
      const enterBtn = host.querySelector("[data-otp-enter]");
      const len = cells.length;
      const word = OTP_WORDS[len] || "GOOD";
      let spinning = false, won = false;

      const clearWon = () => {
        if (!won) return;
        won = false;
        cells.forEach((c) => { c.value = ""; c.classList.remove("is-won", "is-spin"); });
      };

      const emit = () => {
        const val = cells.map((c) => c.value).join("");
        if (val.length === len && !won) {
          DS.haptic?.("select", host);
          DS.bus?.emit("otp:complete", { code: val, el: host });
          DS.component.dispatch(host, "complete", { code: val });
        }
      };

      const runSlot = () => {
        if (spinning) return;
        spinning = true;
        won = false;
        cells.forEach((c) => { c.classList.remove("is-won"); c.classList.add("is-spin"); });
        const pool = "0123456789ABCDEFGHJKLMNPQRSTUVWXYZ";
        const reduced = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches || document.documentElement?.dataset?.motion === "off";

        if (reduced) {
          cells.forEach((c, i) => { c.value = word[i] || ""; c.classList.remove("is-spin"); c.classList.add("is-won"); });
          spinning = false; won = true;
          DS.haptic?.("success", host);
          return;
        }

        const timers = [];
        cells.forEach((cell, i) => {
          const spinIv = setInterval(() => {
            cell.value = pool[Math.floor(Math.random() * pool.length)];
          }, 48);
          timers.push(spinIv);
          const lockDelay = 260 + i * 115;
          setTimeout(() => {
            clearInterval(spinIv);
            cell.value = word[i] || "";
            cell.classList.remove("is-spin");
            cell.classList.add("is-won");
            DS.anim?.play(cell, "pop", { duration: 240 });
            DS.haptic?.("tick", cell);
            if (i === len - 1) {
              spinning = false;
              won = true;
              DS.haptic?.("success", host);
              DS.fx?.confetti?.(host);
              DS.bus?.emit("otp:verified", { word, length: len, el: host });
            }
          }, lockDelay);
        });
      };

      enterBtn?.addEventListener("click", runSlot);

      cells.forEach((cell, i) => {
        cell.addEventListener("focus", () => { if (won && !spinning) clearWon(); });
        cell.addEventListener("input", () => {
          if (spinning) return;
          if (won) clearWon();
          cell.value = cell.value.replace(/\D/g, "").slice(0, 1);
          if (cell.value && cells[i + 1]) cells[i + 1].focus();
          DS.haptic?.("tick", cell);
          emit();
        });
        cell.addEventListener("keydown", (e) => {
          if (e.key === "Enter") { e.preventDefault(); runSlot(); return; }
          if (e.key === "Backspace" && !cell.value && cells[i - 1]) cells[i - 1].focus();
          else if (e.key === "ArrowLeft" && cells[i - 1]) { e.preventDefault(); cells[i - 1].focus(); }
          else if (e.key === "ArrowRight" && cells[i + 1]) { e.preventDefault(); cells[i + 1].focus(); }
        });
        cell.addEventListener("paste", (e) => {
          const digits = (e.clipboardData?.getData("text") || "").replace(/\D/g, "").slice(0, cells.length);
          if (!digits) return;
          e.preventDefault();
          clearWon();
          digits.split("").forEach((d, idx) => { if (cells[idx]) cells[idx].value = d; });
          cells[Math.min(digits.length, cells.length - 1)]?.focus();
          emit();
        });
      });
    });
  },
});

/* 6. tag-input (add/remove chips; variant: box | pill) */
define("tag-input", {
  render: (o) => {
    const v = ["box", "pill"].includes(o.variant) ? o.variant : "box";
    const initial = list(o.items || "Paper|Ink|Motion");
    const chips = initial.map((t) => `<span class="ti-chip" data-ti-val="${esc(t)}">${esc(t)}<button type="button" data-ti-rm aria-label="Remove ${esc(t)}">×</button></span>`).join("");
    return `<div class="field" data-tag-input data-variant="${v}"><span class="otp-label">${esc(o.label || "Tags")}</span><div class="lrdl-box ti-box" data-box="flat" data-auto-resize="height"><div class="ti-chips">${chips}</div><input class="ti-inp" type="text" placeholder="${esc(o.placeholder || "Type & press Enter…")}" aria-label="Add tag"></div></div>`;
  },
  wire: (root) => {
    root.querySelectorAll("[data-tag-input]").forEach((host) => {
      if (host.__ti) return; host.__ti = true;
      const boxEl = host.querySelector(".ti-chips");
      const inp = host.querySelector(".ti-inp");
      const addTag = (raw) => {
        const val = String(raw || "").trim();
        if (!val) return;
        const exists = [...boxEl.querySelectorAll(".ti-chip")].some((c) => c.dataset.tiVal.toLowerCase() === val.toLowerCase());
        if (exists) { DS.haptic?.("warn", inp); DS.motion?.shake?.(inp); return; }
        const chip = document.createElement("span");
        chip.className = "ti-chip";
        chip.dataset.tiVal = val;
        chip.innerHTML = `${esc(val)}<button type="button" data-ti-rm aria-label="Remove ${esc(val)}">×</button>`;
        boxEl.appendChild(chip);
        DS.motion?.pop?.(chip);
        DS.haptic?.("select", chip);
      };
      inp.addEventListener("keydown", (e) => {
        if (e.key === "Enter" || e.key === ",") { e.preventDefault(); addTag(inp.value); inp.value = ""; }
        else if (e.key === "Backspace" && !inp.value) { const last = boxEl.lastElementChild; if (last) { last.remove(); DS.haptic?.("tap", boxEl); } }
      });
      boxEl.addEventListener("click", (e) => {
        const rm = e.target.closest("[data-ti-rm]");
        if (!rm) return;
        rm.closest(".ti-chip")?.remove();
        DS.haptic?.("tap", boxEl);
      });
    });
  },
});

/* 7. color-pick (swatches + native picker; variant: dots | squares | pills) */
define("color-pick", {
  render: (o) => {
    const v = ["dots", "squares", "pills"].includes(o.variant) ? o.variant : "dots";
    const swatches = list(o.swatches || "var(--c1)|var(--c2)|var(--c3)|var(--c4)|var(--c5)|var(--good)|var(--warn)|var(--bad)");
    const init = o.value || swatches[0];
    const id = uid("cp");
    return `<div ${box(o, { box: "sm", cls: "lrdl-colorpick" })} data-color-pick data-variant="${v}"><div class="meter-head"><label for="${id}">${esc(o.label || "Accent color")}</label><output data-cp-out>${esc(init)}</output></div><div class="cp-row"><input id="${id}" type="color" class="cp-native" value="${esc(init)}"><div class="cp-swatches">${swatches.map((hex) => `<button type="button" class="cp-sw" data-cp-sw="${esc(hex)}" style="background:${esc(hex)}" aria-label="Pick ${esc(hex)}"></button>`).join("")}</div></div></div>`;
  },
  wire: (root) => {
    root.querySelectorAll("[data-color-pick]").forEach((host) => {
      if (host.__cp) return; host.__cp = true;
      const inp = host.querySelector(".cp-native");
      const out = host.querySelector("[data-cp-out]");
      const set = (hex) => { inp.value = hex; if (out) out.textContent = hex; DS.haptic?.("tick", host); };
      inp.addEventListener("input", () => set(inp.value));
      host.addEventListener("click", (e) => { const sw = e.target.closest("[data-cp-sw]"); if (sw) set(sw.dataset.cpSw); });
    });
  },
});

/* 8. file-drop (drag-and-drop upload zone reusing DS.kit.wireDropZone) */
define("file-drop", {
  render: (o) => {
    const id = uid("fd");
    return `<div ${box(o, { box: "flat", cls: "lrdl-filedrop" })} data-file-drop><input id="${id}" type="file" class="sr-only" multiple><label for="${id}" class="fd-inner"><span class="fd-ico" aria-hidden="true">↑</span><b>${esc(o.title || "Drop files here")}</b><span>${esc(o.text || "or click to browse")}</span></label><ul class="fd-list" data-fd-list hidden></ul></div>`;
  },
  wire: (root) => {
    root.querySelectorAll("[data-file-drop]").forEach((host) => {
      if (host.__fd) return; host.__fd = true;
      const inp = host.querySelector("input[type=file]");
      const ul = host.querySelector("[data-fd-list]");
      const show = (files) => {
        if (!files.length) return;
        ul.hidden = false;
        ul.innerHTML = files.map((f) => `<li><span>${esc(f.name)}</span><small>${esc(DS.kit?.formatBytes?.(f.size) || `${f.size} B`)}</small></li>`).join("");
        DS.haptic?.("success", host);
      };
      DS.kit?.wireDropZone?.(host, { onFiles: show });
      inp?.addEventListener("change", () => show([...(inp.files || [])]));
    });
  },
});

/* 9. form-demo (showcases DS.form serialize, validate, shake, error text & reset) */
define("form-demo", {
  render: (o) => `<form ${box(o, { box: "md", cls: "lrdl-form-demo" })} data-form-demo novalidate><h3 class="h3">${esc(o.title || "Validated Form")}</h3><div class="field"><label for="fd-name">Name</label><input id="fd-name" name="name" class="input" type="text" placeholder="Ada Lovelace"><small class="field-err" data-error-for="name" hidden></small></div><div class="field"><label for="fd-email">Email</label><input id="fd-email" name="email" class="input" type="email" placeholder="ada@example.com"><small class="field-err" data-error-for="email" hidden></small></div><div class="cluster"><button type="submit" class="btn" data-kind="primary">Validate &amp; Submit</button><button type="reset" class="btn" data-kind="ghost">Reset</button></div><p class="form-status" data-form-status role="status" aria-live="polite" hidden></p></form>`,
  wire: (root) => {
    root.querySelectorAll("[data-form-demo]").forEach((form) => {
      if (form.__fm) return; form.__fm = true;
      const status = form.querySelector("[data-form-status]");
      form.addEventListener("submit", (e) => {
        e.preventDefault();
        const res = DS.form.validate(form, {
          name: { required: true, minLength: 2, message: "Enter at least 2 characters" },
          email: { required: true, pattern: /^[^\s@]+@[^\s@]+\.[^\s@]+$/, message: "Enter a valid email address" },
        });
        if (res.valid) {
          status.hidden = false;
          status.textContent = `Valid! Submitted for ${res.values.name} (${res.values.email}).`;
          DS.fx.confetti(form.querySelector("[type=submit]") || form, { count: 14 });
        } else {
          status.hidden = true;
        }
      });
      form.addEventListener("reset", () => {
        DS.form.reset(form);
        status.hidden = true;
      });
    });
  },
});
