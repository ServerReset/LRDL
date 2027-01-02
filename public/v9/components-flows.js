/* LRDL v9 — Mega Flows & Wild Flair Kit
   Thin declarative wrappers for expressive expanding text, payment screens,
   checkout wizard, ride-share booking, appointment reservation, onboarding
   wizard, boarding pass, music player, and live chat thread. */

import { esc, list, uid } from "./helpers.js";
import { DS } from "./runtime.js";

const { define } = DS.component;
const { box, btn, badge, field, bindCopy, setLabel } = DS.ui;
const morphH = (el, fn) => (DS.anim?.morphHeight ? DS.anim.morphHeight(el, fn, { duration: 260 }) : fn());

/* ── 1. pop-word (giant expanding/popping display word) ─────────────────── */
define("pop-word", {
  ownAttrs: ["tone"],
  render: (o) => {
    const words = list(o.items || o.text || "BOOM!|POP!|WHOA!|ZOOM!");
    const tone = o.tone || "sun";
    return `<div class="lrdl-pop-word" data-pop-word data-tone="${esc(tone)}" data-words="${esc(words.join("|"))}" role="button" tabindex="0" aria-label="Tap to expand and cycle word"><span class="pw-big" data-pw-big>${esc(words[0] || "BOOM!")}</span><span class="pw-hint">${esc(o.hint || "Hover or tap to blow it up")}</span></div>`;
  },
  wire: (root) => {
    root.querySelectorAll("[data-pop-word]").forEach((host) => {
      if (host.__pw) return; host.__pw = true;
      const words = (host.dataset.words || "BOOM!").split("|").filter(Boolean);
      const wordEl = host.querySelector("[data-pw-big]");
      let idx = 0;
      const pop = () => {
        idx = (idx + 1) % words.length;
        host.classList.toggle("is-big");
        setLabel(wordEl, words[idx], { duration: 220 });
        DS.fx?.confetti?.(host, { count: 16 });
        DS.haptic?.("success", host);
      };
      host.addEventListener("click", pop);
      host.addEventListener("keydown", (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); pop(); } });
    });
  },
});

/* ── 2. accordion-text (dramatically expanding stretched letter banner) ─── */
define("accordion-text", {
  ownAttrs: ["tone"],
  render: (o) => {
    const text = String(o.text || "STRETCH ME");
    const chars = [...text].map((ch, i) => `<span class="at-ch" style="--i:${i}">${ch === " " ? "&nbsp;" : esc(ch)}</span>`).join("");
    return `<div class="lrdl-acc-text" data-acc-text data-tone="${esc(o.tone || "mint")}" role="button" tabindex="0" aria-label="${esc(text)} — tap to expand">${chars}</div>`;
  },
  wire: (root) => {
    root.querySelectorAll("[data-acc-text]").forEach((host) => {
      if (host.__at) return; host.__at = true;
      const toggle = () => {
        host.classList.toggle("is-wide");
        DS.haptic?.("tick", host);
      };
      host.addEventListener("click", toggle);
      host.addEventListener("keydown", (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); toggle(); } });
    });
  },
});

/* ── 3. marquee-stack (dual counter-scrolling ribbons) ──────────────────── */
define("marquee-stack", {
  render: (o) => {
    const a = list(o.top || "POP TYPE|PAYMENTS|CHECKOUT|RIDE SHARE|BOOKING|ONBOARDING");
    const b = list(o.bottom || "60FPS GPU|ZERO BUILD|WCAG AA|AUTO CONTRAST|ONE IMPORT|HAPTICS");
    const row = (arr) => arr.concat(arr).map((w) => `<span>${esc(w)}</span><span aria-hidden="true">✦</span>`).join("");
    return `<div class="lrdl-mstack" aria-hidden="true"><div class="ms-band is-a"><div class="ms-track">${row(a)}</div></div><div class="ms-band is-b"><div class="ms-track">${row(b)}</div></div></div>`;
  },
});

/* ── 4. flip-ticker (retro split-flap expanding phrase card) ────────────── */
define("flip-ticker", {
  render: (o) => {
    const items = list(o.items || "SHIP FAST|60FPS|ZERO BUILD|ALL AA|BIG FLAIR");
    return `<div class="lrdl-fticker" data-fticker data-items="${esc(items.join("|"))}" role="button" tabindex="0"><span class="ft-prefix">${esc(o.label || "Built for")}</span><span class="ft-word" data-ft-word>${esc(items[0])}</span></div>`;
  },
  wire: (root) => {
    root.querySelectorAll("[data-fticker]").forEach((host) => {
      if (host.__ft) return; host.__ft = true;
      const items = (host.dataset.items || "LIVE").split("|").filter(Boolean);
      const word = host.querySelector("[data-ft-word]");
      let i = 0;
      const step = () => {
        i = (i + 1) % items.length;
        if (!word) return;
        word.classList.remove("is-flip");
        void word.offsetWidth;
        word.textContent = items[i];
        word.classList.add("is-flip");
      };
      host.addEventListener("click", () => { step(); DS.haptic?.("tick", host); });
    });
  },
});

/* ── 5. payment-screen (3D virtual card + validated checkout + receipt) ─── */
define("payment-screen", {
  render: (o) => {
    const id = uid("pay");
    const amt = o.amount || "$49.00";
    return `<div ${box(o, { box: "md", cls: "lrdl-pay" })} data-pay-screen data-amount="${esc(amt)}">
      <div class="sv-head"><div class="sv-meta">${badge("Encrypted Demo", { version: "pill", tone: "mint" })}${badge(amt, { version: "pill", tone: "sun", fill: "solid" })}</div><b>Payment Details</b></div>
      <div class="pay-layout" data-pay-body>
        <div class="pay-card-scene">
          <div class="pay-card-3d" data-pay-3d>
            <div class="pay-face">
              <div class="pay-top"><span class="pay-chip" aria-hidden="true"></span><span class="pay-brand" data-pay-brand>CARD</span></div>
              <div class="pay-num" data-pay-num>4242 •••• •••• 4242</div>
              <div class="pay-bot"><div><small>Cardholder</small><span data-pay-holder>ADA LOVELACE</span></div><div><small>Expires</small><span data-pay-exp>08/29</span></div></div>
            </div>
            <div class="pay-face is-back">
              <div class="pay-stripe" aria-hidden="true"></div>
              <small style="font:800 10px/1 var(--mono);text-transform:uppercase">Security Code (CVV)</small>
              <div class="pay-cvv-box" data-pay-cvv>•••</div>
            </div>
          </div>
        </div>
        <form class="pay-form" data-pay-form novalidate>
          ${field("Cardholder Name", `${id}-name`, `<input id="${id}-name" class="input" type="text" value="Ada Lovelace" data-pi-name autocomplete="off">`)}
          ${field("Card Number", `${id}-num`, `<input id="${id}-num" class="input" type="text" inputmode="numeric" maxlength="19" placeholder="4242 4242 4242 4242" data-pi-num autocomplete="off">`)}
          <div class="pay-row-2">
            ${field("Expiry", `${id}-exp`, `<input id="${id}-exp" class="input" type="text" maxlength="5" placeholder="08/29" data-pi-exp autocomplete="off">`)}
            ${field("CVV", `${id}-cvv`, `<input id="${id}-cvv" class="input" type="text" inputmode="numeric" maxlength="4" placeholder="123" data-pi-cvv autocomplete="off">`)}
          </div>
          ${btn(`Pay ${amt}`, { type: "submit", kind: "primary", extra: "data-pay-submit" })}
        </form>
      </div>
      <div class="pay-receipt" data-pay-receipt hidden>
        <h4>✓ Payment confirmed</h4>
        <p>Demo charge of <b>${esc(amt)}</b> succeeded. Receipt <code data-pay-rcpt>LRDL-4092</code></p>
        <div class="cluster">
          ${btn("Copy receipt", { kind: "default", size: "sm", extra: "data-pay-copy" })}
          ${btn("New payment", { kind: "ghost", size: "sm", extra: "data-pay-reset" })}
        </div>
      </div>
    </div>`;
  },
  wire: (root) => {
    root.querySelectorAll("[data-pay-screen]").forEach((host) => {
      if (host.__pay) return; host.__pay = true;
      const card3d = host.querySelector("[data-pay-3d]");
      const numOut = host.querySelector("[data-pay-num]");
      const holdOut = host.querySelector("[data-pay-holder]");
      const expOut = host.querySelector("[data-pay-exp]");
      const cvvOut = host.querySelector("[data-pay-cvv]");
      const brandOut = host.querySelector("[data-pay-brand]");
      const body = host.querySelector("[data-pay-body]");
      const rcpt = host.querySelector("[data-pay-receipt]");
      const rcptCode = host.querySelector("[data-pay-rcpt]");
      const form = host.querySelector("[data-pay-form]");
      const nameIn = host.querySelector("[data-pi-name]");
      const numIn = host.querySelector("[data-pi-num]");
      const expIn = host.querySelector("[data-pi-exp]");
      const cvvIn = host.querySelector("[data-pi-cvv]");

      nameIn?.addEventListener("input", () => { if (holdOut) holdOut.textContent = (nameIn.value || "CARDHOLDER").toUpperCase().slice(0, 22); });
      numIn?.addEventListener("input", () => {
        const digits = numIn.value.replace(/\D/g, "").slice(0, 16);
        const grouped = digits.replace(/(\d{4})(?=\d)/g, "$1 ");
        numIn.value = grouped;
        if (numOut) numOut.textContent = grouped || "4242 •••• •••• 4242";
        if (brandOut) brandOut.textContent = digits.startsWith("4") ? "VISA" : digits.startsWith("5") ? "MC" : digits.startsWith("3") ? "AMEX" : "CARD";
      });
      expIn?.addEventListener("input", () => {
        const d = expIn.value.replace(/\D/g, "").slice(0, 4);
        expIn.value = d.length > 2 ? `${d.slice(0, 2)}/${d.slice(2)}` : d;
        if (expOut) expOut.textContent = expIn.value || "08/29";
      });
      cvvIn?.addEventListener("focus", () => card3d?.classList.add("is-flipped"));
      cvvIn?.addEventListener("blur", () => card3d?.classList.remove("is-flipped"));
      cvvIn?.addEventListener("input", () => {
        cvvIn.value = cvvIn.value.replace(/\D/g, "").slice(0, 4);
        if (cvvOut) cvvOut.textContent = cvvIn.value || "•••";
      });
      bindCopy(host.querySelector("[data-pay-copy]"), () => rcptCode?.textContent || "LRDL-4092", { toastText: "Receipt copied!" });
      form?.addEventListener("submit", (e) => {
        e.preventDefault();
        const code = `LRDL-${1000 + Math.floor(Math.random() * 9000)}`;
        if (rcptCode) rcptCode.textContent = code;
        morphH(host, () => { body.hidden = true; rcpt.hidden = false; });
        DS.fx?.confetti?.(host, { count: 24 });
        DS.haptic?.("success", host);
      });
      host.querySelector("[data-pay-reset]")?.addEventListener("click", () => {
        morphH(host, () => { rcpt.hidden = true; body.hidden = false; });
        DS.haptic?.("tap", host);
      });
    });
  },
});

/* ── 6. checkout-flow (Cart -> Ship -> Pay -> Done wizard) ──────────────── */
define("checkout-flow", {
  render: (o) => {
    const id = uid("co");
    return `<div ${box(o, { box: "md", cls: "lrdl-checkout" })} data-checkout>
      <div class="lrdl-phase-rail" data-co-rail role="tablist">
        <button type="button" class="pr-step is-active" data-co-tab="0"><span class="pr-num">1</span><span>Cart</span></button>
        <button type="button" class="pr-step" data-co-tab="1"><span class="pr-num">2</span><span>Ship</span></button>
        <button type="button" class="pr-step" data-co-tab="2"><span class="pr-num">3</span><span>Done</span></button>
      </div>
      <div class="co-step" data-co-step="0">
        <div class="co-items">
          <div class="co-item" data-co-item data-price="24"><div class="co-item-info"><b>LRDL Paperback Tee</b><small>$24 each · Cream</small></div><div class="co-qty">${btn("−", { kind: "ghost", size: "sm", extra: "data-co-dec" })}<b data-co-q>1</b>${btn("+", { kind: "ghost", size: "sm", extra: "data-co-inc" })}</div></div>
          <div class="co-item" data-co-item data-price="12"><div class="co-item-info"><b>Sticker Sheet Pack</b><small>$12 each · Gloss</small></div><div class="co-qty">${btn("−", { kind: "ghost", size: "sm", extra: "data-co-dec" })}<b data-co-q>2</b>${btn("+", { kind: "ghost", size: "sm", extra: "data-co-inc" })}</div></div>
        </div>
        <div class="co-promo"><input class="input" type="text" placeholder="Promo code (try SAVE20)" aria-label="Promo code" data-co-code>${btn("Apply", { kind: "default", size: "sm", extra: "data-co-apply" })}</div>
        <div class="co-totals">
          <div class="co-tot-row"><span>Subtotal</span><span data-co-sub>$48.00</span></div>
          <div class="co-tot-row"><span>Discount</span><span data-co-disc>$0.00</span></div>
          <div class="co-tot-row is-grand"><span>Total</span><span data-co-tot>$48.00</span></div>
        </div>
        <div class="co-nav"><span></span>${btn("Continue to shipping →", { kind: "primary", size: "sm", extra: "data-co-next" })}</div>
      </div>
      <div class="co-step" data-co-step="1" hidden>
        ${field("Full Name", `${id}-fn`, `<input id="${id}-fn" class="input" type="text" value="Ada Lovelace">`)}
        ${field("Address", `${id}-ad`, `<input id="${id}-ad" class="input" type="text" placeholder="123 Paperback Way, Sunnyvale">`)}
        <div class="co-nav">${btn("← Back", { kind: "ghost", size: "sm", extra: "data-co-prev" })}${btn("Place order →", { kind: "primary", size: "sm", extra: "data-co-place" })}</div>
      </div>
      <div class="co-step" data-co-step="2" hidden>
        <div class="pay-receipt"><h4>✓ Order placed!</h4><p>Total charged: <b data-co-final>$48.00</b> · Confirmation <code>ORD-8821</code></p>${btn("Start over", { kind: "default", size: "sm", extra: "data-co-restart" })}</div>
      </div>
    </div>`;
  },
  wire: (root) => {
    root.querySelectorAll("[data-checkout]").forEach((host) => {
      if (host.__co) return; host.__co = true;
      let step = 0, pctOff = 0;
      const steps = [...host.querySelectorAll("[data-co-step]")];
      const tabs = [...host.querySelectorAll("[data-co-tab]")];
      const subEl = host.querySelector("[data-co-sub]");
      const discEl = host.querySelector("[data-co-disc]");
      const totEl = host.querySelector("[data-co-tot]");
      const finEl = host.querySelector("[data-co-final]");
      const recalc = () => {
        let sub = 0;
        host.querySelectorAll("[data-co-item]").forEach((it) => {
          sub += (Number(it.dataset.price) || 0) * (Number(it.querySelector("[data-co-q]")?.textContent) || 0);
        });
        const disc = sub * pctOff;
        const tot = Math.max(0, sub - disc);
        setLabel(subEl, `$${sub.toFixed(2)}`, { duration: 180 });
        setLabel(discEl, `-$${disc.toFixed(2)}`, { duration: 180 });
        setLabel(totEl, `$${tot.toFixed(2)}`, { duration: 200 });
        if (finEl) finEl.textContent = `$${tot.toFixed(2)}`;
      };
      const go = (n) => {
        step = Math.max(0, Math.min(2, n));
        morphH(host, () => {
          steps.forEach((s, i) => { s.hidden = i !== step; });
          tabs.forEach((t, i) => {
            t.classList.toggle("is-active", i === step);
            t.classList.toggle("is-done", i < step);
            const num = t.querySelector(".pr-num");
            if (num) num.textContent = i < step ? "✓" : String(i + 1);
          });
        });
        DS.haptic?.("select", host);
      };
      host.addEventListener("click", (e) => {
        const inc = e.target.closest("[data-co-inc]");
        const dec = e.target.closest("[data-co-dec]");
        if (inc || dec) {
          const item = (inc || dec).closest("[data-co-item]");
          const q = item?.querySelector("[data-co-q]");
          if (!q) return;
          const next = Math.max(0, (Number(q.textContent) || 0) + (inc ? 1 : -1));
          setLabel(q, String(next), { duration: 160 });
          recalc();
          return;
        }
        if (e.target.closest("[data-co-apply]")) {
          const code = (host.querySelector("[data-co-code]")?.value || "").trim().toUpperCase();
          pctOff = code === "SAVE20" ? 0.2 : 0;
          recalc();
          DS.toast?.({ text: pctOff ? "SAVE20 applied — 20% off!" : "Try code SAVE20", tone: pctOff ? "ok" : "warn", ms: 1800, origin: e.target.closest("button") });
        } else if (e.target.closest("[data-co-next]")) go(1);
        else if (e.target.closest("[data-co-prev]")) go(0);
        else if (e.target.closest("[data-co-place]")) { go(2); DS.fx?.confetti?.(host, { count: 22 }); }
        else if (e.target.closest("[data-co-restart]")) { pctOff = 0; go(0); recalc(); }
      });
    });
  },
});

/* ── 7. rideshare-book (map + route + tier picker + live ETA card) ──────── */
define("rideshare-book", {
  render: (o) => {
    const id = uid("ride");
    return `<div ${box(o, { box: "md", cls: "lrdl-ride" })} data-ride>
      <div class="sv-head"><div class="sv-meta">${badge("Live Demo", { version: "pill", tone: "mint" })}${badge("Ride Share", { version: "tag" })}</div><b>Book a Ride</b></div>
      <div class="ride-grid">
        <div class="ride-map" aria-hidden="true">
          <svg viewBox="0 0 360 220" preserveAspectRatio="xMidYMid slice">
            <rect width="360" height="220" fill="var(--tint-sky)"/>
            <path d="M0 60h360M0 130h360M0 185h360M70 0v220M170 0v220M275 0v220" stroke="var(--surface)" stroke-width="10" stroke-opacity="0.72"/>
            <path class="ride-route" d="M72 162 Q 168 158 176 112 T 278 62" fill="none" stroke="var(--ink)" stroke-width="5" stroke-linecap="round"/>
            <circle cx="72" cy="162" r="9" fill="var(--good)" stroke="var(--ink)" stroke-width="3"/>
            <circle cx="278" cy="62" r="9" fill="var(--bad)" stroke="var(--ink)" stroke-width="3"/>
          </svg>
        </div>
        <div class="stack" data-ride-pick>
          ${field("Pickup", `${id}-pu`, `<input id="${id}-pu" class="input" type="text" value="Sunnyvale Caltrain">`)}
          ${field("Dropoff", `${id}-do`, `<input id="${id}-do" class="input" type="text" value="San Jose Airport (SJC)">`)}
          <div class="ride-tiers">
            <button type="button" class="ride-tier is-sel" data-ride-tier="EV Sedan" data-price="$18.40" data-eta="3 min"><span><b>EV Sedan</b><small>3 min away · IONIQ 5</small></span><span class="ride-price">$18.40</span></button>
            <button type="button" class="ride-tier" data-ride-tier="Comfort" data-price="$23.90" data-eta="5 min"><span><b>Comfort</b><small>5 min away · Extra legroom</small></span><span class="ride-price">$23.90</span></button>
            <button type="button" class="ride-tier" data-ride-tier="XL" data-price="$31.50" data-eta="7 min"><span><b>XL</b><small>7 min away · Seats 6</small></span><span class="ride-price">$31.50</span></button>
          </div>
          ${btn("Request EV Sedan · $18.40", { kind: "primary", extra: "data-ride-go" })}
        </div>
        <div class="ride-status" data-ride-status hidden>
          <b>🚗 Driver on the way!</b>
          <p><span data-ride-drv>EV Sedan</span> · Arriving in <b data-ride-eta>3 min</b></p>
          <small>Plate: <b>LRDL-9EV</b> · 4.98 ★</small>
          ${btn("Cancel ride", { kind: "ghost", size: "sm", extra: "data-ride-cancel" })}
        </div>
      </div>
    </div>`;
  },
  wire: (root) => {
    root.querySelectorAll("[data-ride]").forEach((host) => {
      if (host.__ride) return; host.__ride = true;
      let sel = { name: "EV Sedan", price: "$18.40", eta: "3 min" };
      const pick = host.querySelector("[data-ride-pick]");
      const status = host.querySelector("[data-ride-status]");
      const goBtn = host.querySelector("[data-ride-go]");
      host.querySelectorAll("[data-ride-tier]").forEach((t) => {
        t.addEventListener("click", () => {
          host.querySelectorAll("[data-ride-tier]").forEach((x) => x.classList.remove("is-sel"));
          t.classList.add("is-sel");
          sel = { name: t.dataset.rideTier, price: t.dataset.price, eta: t.dataset.eta };
          setLabel(goBtn, `Request ${sel.name} · ${sel.price}`, { duration: 180 });
          DS.haptic?.("tick", t);
        });
      });
      goBtn?.addEventListener("click", () => {
        host.querySelector("[data-ride-drv]").textContent = sel.name;
        host.querySelector("[data-ride-eta]").textContent = sel.eta;
        morphH(host, () => { pick.hidden = true; status.hidden = false; });
        DS.fx?.confetti?.(host, { count: 16 });
        DS.haptic?.("success", host);
      });
      host.querySelector("[data-ride-cancel]")?.addEventListener("click", () => {
        morphH(host, () => { status.hidden = true; pick.hidden = false; });
        DS.haptic?.("tap", host);
      });
    });
  },
});

/* ── 8. booking-flow (date + time slots + guest count + confirmation) ───── */
define("booking-flow", {
  render: (o) => `<div ${box(o, { box: "md", cls: "lrdl-book" })} data-book>
    <div class="sv-head"><b>Reserve a Table</b>${badge("Instant", { version: "pill", tone: "mint" })}</div>
    <div class="bk-dates">${["Fri 2", "Sat 3", "Sun 4", "Mon 5"].map((d, i) => `<button type="button" class="bk-chip${i === 0 ? " is-sel" : ""}" data-bk-date="${d}">${d}</button>`).join("")}</div>
    <div class="bk-slots">${["5:30 PM", "6:15 PM", "7:00 PM", "7:45 PM", "8:30 PM"].map((t, i) => `<button type="button" class="bk-chip${i === 2 ? " is-sel" : ""}" data-bk-time="${t}">${t}</button>`).join("")}</div>
    <div class="bk-sum">
      <span data-bk-summary>Fri 2 · 7:00 PM · 2 guests</span>
      <span class="co-qty">${btn("−", { kind: "ghost", size: "sm", extra: "data-bk-dec" })}<b data-bk-guests>2</b>${btn("+", { kind: "ghost", size: "sm", extra: "data-bk-inc" })}</span>
    </div>
    ${btn("Confirm reservation", { kind: "primary", extra: "data-bk-go" })}
  </div>`,
  wire: (root) => {
    root.querySelectorAll("[data-book]").forEach((host) => {
      if (host.__bk) return; host.__bk = true;
      let date = "Fri 2", time = "7:00 PM", guests = 2;
      const sum = host.querySelector("[data-bk-summary]");
      const gEl = host.querySelector("[data-bk-guests]");
      const sync = () => {
        setLabel(gEl, String(guests), { duration: 150 });
        setLabel(sum, `${date} · ${time} · ${guests} guest${guests === 1 ? "" : "s"}`, { duration: 180 });
      };
      host.addEventListener("click", (e) => {
        const d = e.target.closest("[data-bk-date]");
        const t = e.target.closest("[data-bk-time]");
        if (d) { host.querySelectorAll("[data-bk-date]").forEach((x) => x.classList.remove("is-sel")); d.classList.add("is-sel"); date = d.dataset.bkDate; sync(); }
        else if (t) { host.querySelectorAll("[data-bk-time]").forEach((x) => x.classList.remove("is-sel")); t.classList.add("is-sel"); time = t.dataset.bkTime; sync(); }
        else if (e.target.closest("[data-bk-inc]")) { guests = Math.min(12, guests + 1); sync(); }
        else if (e.target.closest("[data-bk-dec]")) { guests = Math.max(1, guests - 1); sync(); }
        else if (e.target.closest("[data-bk-go]")) {
          DS.fx?.confetti?.(e.target.closest("button"), { count: 18 });
          DS.toast?.({ text: `Booked ${date} at ${time} for ${guests}!`, tone: "ok", ms: 2400, origin: e.target.closest("button") });
        }
      });
    });
  },
});

/* ── 9. onboarding-flow (3-step welcome wizard with progress bar) ─────────── */
define("onboarding-flow", {
  render: (o) => `<div ${box(o, { box: "md", cls: "lrdl-onboard" })} data-onboard>
    <div class="sv-head"><b>Welcome Setup</b><span class="dt-count" data-ob-step-lbl>Step 1 of 3</span></div>
    <div class="ob-bar"><div class="ob-fill" data-ob-fill style="width:33%"></div></div>
    <div class="ob-step" data-ob-step="0">
      <p style="margin:0 0 8px">What are you building first?</p>
      <div class="ob-goals">${["Web app", "Dashboard", "Storefront", "Docs", "Game", "Mobile"].map((g, i) => `<button type="button" class="ob-goal${i === 0 ? " is-sel" : ""}" data-ob-goal>${g}</button>`).join("")}</div>
    </div>
    <div class="ob-step" data-ob-step="1" hidden>
      <p style="margin:0 0 8px">Pick your starting palette vibe:</p>
      <div class="ob-goals">${["default:Cream Pop", "arcade:Arcade", "citrus:Citrus", "reef:Reef", "candy:Candy"].map((x) => { const [id, lbl] = x.split(":"); return `<button type="button" class="ob-goal" data-ob-pal="${id}">${lbl}</button>`; }).join("")}</div>
    </div>
    <div class="ob-step" data-ob-step="2" hidden>
      <div class="pay-receipt"><h4>🚀 You're all set!</h4><p>LRDL v9 is ready with single-line import, floating glass bar, and auto-contrast.</p></div>
    </div>
    <div class="co-nav">${btn("← Back", { kind: "ghost", size: "sm", extra: "data-ob-prev" })}${btn("Next →", { kind: "primary", size: "sm", extra: "data-ob-next" })}</div>
  </div>`,
  wire: (root) => {
    root.querySelectorAll("[data-onboard]").forEach((host) => {
      if (host.__ob) return; host.__ob = true;
      let step = 0;
      const steps = [...host.querySelectorAll("[data-ob-step]")];
      const fill = host.querySelector("[data-ob-fill]");
      const lbl = host.querySelector("[data-ob-step-lbl]");
      const nextBtn = host.querySelector("[data-ob-next]");
      const sync = () => {
        morphH(host, () => steps.forEach((s, i) => { s.hidden = i !== step; }));
        if (fill) fill.style.width = `${((step + 1) / 3) * 100}%`;
        setLabel(lbl, `Step ${step + 1} of 3`, { duration: 160 });
        setLabel(nextBtn, step === 2 ? "Restart" : "Next →", { duration: 180 });
      };
      host.addEventListener("click", (e) => {
        const g = e.target.closest("[data-ob-goal]");
        const p = e.target.closest("[data-ob-pal]");
        if (g) { g.classList.toggle("is-sel"); DS.haptic?.("tick", g); }
        else if (p) {
          document.documentElement.setAttribute("data-palette", p.dataset.obPal);
          host.querySelectorAll("[data-ob-pal]").forEach((x) => x.classList.toggle("is-sel", x === p));
          DS.haptic?.("select", p);
        } else if (e.target.closest("[data-ob-prev]")) { step = Math.max(0, step - 1); sync(); }
        else if (e.target.closest("[data-ob-next]")) {
          if (step === 2) step = 0;
          else { step++; if (step === 2) DS.fx?.confetti?.(host, { count: 20 }); }
          sync();
        }
      });
    });
  },
});

/* ── 10. flight-pass (boarding pass / event ticket) ─────────────────────── */
define("flight-pass", {
  render: (o) => `<div ${box(o, { box: "md", cls: "lrdl-pass" })} data-pass>
    <div class="sv-head">${badge("Boarding Pass", { version: "pill", tone: "sky" })}${badge(o.gate || "GATE B14", { version: "tag" })}</div>
    <div class="fp-route"><span class="fp-code">${esc(o.from || "SJC")}</span><span class="fp-dash" aria-hidden="true">✈</span><span class="fp-code">${esc(o.to || "NRT")}</span></div>
    <div class="fp-perf" aria-hidden="true"></div>
    <div class="fp-meta"><div><small>Flight</small><b>${esc(o.flight || "LR-901")}</b></div><div><small>Seat</small><b>${esc(o.seat || "12A")}</b></div><div><small>Boards</small><b>${esc(o.time || "10:40")}</b></div><div><small>Group</small><b>1</b></div></div>
    <div class="fp-foot"><small class="dt-count">REF: <b>${esc(o.code || "LRDL7X")}</b></small>${btn("Copy code", { kind: "primary", size: "sm", extra: `data-fp-copy="${esc(o.code || "LRDL7X")}"` })}</div>
  </div>`,
  wire: (root) => {
    root.querySelectorAll("[data-fp-copy]").forEach((b) => bindCopy(b, () => b.dataset.fpCopy, { toastText: "Confirmation code copied!" }));
  },
});

/* ── 11. music-player (animated vinyl + equalizer + live timer) ─────────── */
define("music-player", {
  render: (o) => `<div ${box(o, { box: "md", cls: "lrdl-player" })} data-player>
    <div class="mp-head">
      <div class="mp-disc" aria-hidden="true"></div>
      <div class="mp-info"><b data-mp-title>${esc(o.title || "Paperback Groove")}</b><small data-mp-artist>${esc(o.artist || "Lord Reset · Lo-Fi Lab")}</small></div>
      <div class="mp-eq" aria-hidden="true"><i></i><i></i><i></i><i></i></div>
    </div>
    <div class="mp-prog"><div class="mp-fill" data-mp-fill style="width:24%"></div></div>
    <div class="mp-ctrls">
      <span class="mp-time" data-mp-time>0:42 / 2:55</span>
      <div class="cluster">${btn("Prev", { kind: "ghost", size: "sm", extra: "data-mp-prev" })}${btn("Play", { kind: "primary", size: "sm", extra: "data-mp-play" })}${btn("Next", { kind: "ghost", size: "sm", extra: "data-mp-next" })}</div>
    </div>
  </div>`,
  wire: (root) => {
    const tracks = [["Paperback Groove", "Lord Reset · Lo-Fi Lab", 175], ["Midnight Homelab", "ServerReset · Synth", 210], ["Neon Freeway", "IONIQ Nights · Electro", 192]];
    root.querySelectorAll("[data-player]").forEach((host) => {
      if (host.__mp) return; host.__mp = true;
      let idx = 0, sec = 42, playing = false, iv = 0;
      const playBtn = host.querySelector("[data-mp-play]");
      const fill = host.querySelector("[data-mp-fill]");
      const timeEl = host.querySelector("[data-mp-time]");
      const titleEl = host.querySelector("[data-mp-title]");
      const artEl = host.querySelector("[data-mp-artist]");
      const fmt = (s) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
      const draw = () => {
        const [t, a, d] = tracks[idx];
        if (titleEl && titleEl.textContent !== t) setLabel(titleEl, t, { duration: 200 });
        if (artEl) artEl.textContent = a;
        if (fill) fill.style.width = `${Math.min(100, (sec / d) * 100).toFixed(1)}%`;
        if (timeEl) timeEl.textContent = `${fmt(sec)} / ${fmt(d)}`;
      };
      const job = DS.scheduler.every(host, 1000, () => { sec = (sec + 1) % tracks[idx][2]; draw(); }, { active: false });
      playBtn?.addEventListener("click", () => {
        playing = !playing;
        host.classList.toggle("is-playing", playing);
        setLabel(playBtn, playing ? "Pause" : "Play", { duration: 160 });
        playing ? job.resume() : job.pause();
        DS.haptic?.("select", playBtn);
      });
      host.querySelector("[data-mp-next]")?.addEventListener("click", () => { idx = (idx + 1) % tracks.length; sec = 0; draw(); });
      host.querySelector("[data-mp-prev]")?.addEventListener("click", () => { idx = (idx - 1 + tracks.length) % tracks.length; sec = 0; draw(); });
    });
  },
});

/* ── 12. chat-flow (live support / messaging thread) ────────────────────── */
define("chat-flow", {
  render: (o) => `<div ${box(o, { box: "md", cls: "lrdl-chat" })} data-chat>
    <div class="sv-head"><b>Support Chat</b>${badge("Online", { version: "pill", tone: "mint" })}</div>
    <div class="ch-log" data-ch-log aria-live="polite"><div class="ch-msg is-bot">Hey! Need help with LRDL v9, payments, or ride booking?</div></div>
    <div class="ch-quick">${["Show components", "Dark mode?", "Pricing?"].map((q) => `<button type="button" class="bk-chip" data-ch-q="${q}">${q}</button>`).join("")}</div>
    <form class="ch-form" data-ch-form><input class="input" type="text" placeholder="Type a message…" aria-label="Chat message" data-ch-in>${btn("Send", { type: "submit", kind: "primary", size: "sm" })}</form>
  </div>`,
  wire: (root) => {
    const replies = {
      "Show components": "One line imports everything: lrdl.css + lrdl.js!",
      "Dark mode?": "Yep — auto-contrast across light, dark & all 5 palettes.",
      "Pricing?": "100% dependency-free and zero trackers.",
    };
    root.querySelectorAll("[data-chat]").forEach((host) => {
      if (host.__ch) return; host.__ch = true;
      const log = host.querySelector("[data-ch-log]");
      const inp = host.querySelector("[data-ch-in]");
      const send = (txt) => {
        const clean = String(txt || "").trim();
        if (!clean) return;
        const u = document.createElement("div"); u.className = "ch-msg is-user"; u.textContent = clean; log.appendChild(u);
        log.scrollTop = log.scrollHeight;
        setTimeout(() => {
          const b = document.createElement("div"); b.className = "ch-msg is-bot";
          b.textContent = replies[clean] || `Got it! "${clean}" — all live in LRDL v9.`;
          log.appendChild(b); log.scrollTop = log.scrollHeight;
        }, 380);
        DS.haptic?.("tap", host);
      };
      host.querySelectorAll("[data-ch-q]").forEach((q) => q.addEventListener("click", () => send(q.dataset.chQ)));
      host.querySelector("[data-ch-form]")?.addEventListener("submit", (e) => { e.preventDefault(); send(inp.value); inp.value = ""; });
    });
  },
});
