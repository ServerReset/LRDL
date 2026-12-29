/* LRDL v9 — Standard Form & Selection Control Wrappers.
   Thin wrappers delegating validation, quantization, ARIA, haptics,
   drag-and-drop, and resizing to engine.js, backend.js, and scaffold.js. */

import { esc, has, list, uid } from "./helpers.js";
import { DS } from "./runtime.js";

const { define, surfaceAttrs } = DS.component;
const box = (o, def = {}) => `class="lrdl-box${def.cls ? " " + def.cls : ""}" ${surfaceAttrs(o, def)}`;

/* 1. select */
define("select", {
  render: (o) => {
    const id = uid("sel");
    const opts = list(o.items || "Option A|Option B|Option C");
    return `<div class="field"><label for="${id}">${esc(o.label || "Choose")}</label><div class="select-wrap"><select id="${id}" name="${esc(o.name || id)}" class="select">${opts.map((x) => `<option value="${esc(x)}">${esc(x)}</option>`).join("")}</select><span class="select-chev" aria-hidden="true">▾</span></div></div>`;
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
const OTP_WORDS = { 3: "YAY", 4: "GOOD", 5: "GREAT", 6: "SUPERB", 7: "AWESOME", 8: "SPLENDID" };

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
