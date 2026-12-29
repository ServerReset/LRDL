/* LRDL v9 — Real-World App & Website Pattern Components.
   Ready-to-ship composed patterns built over the same shared backend engines
   with single-tag variant flags and generous shadow-aware spacing. */

import { esc, has, list, pairs, num, uid, safeHref } from "./helpers.js";
import { DS } from "./runtime.js";

const { define } = DS.component;
const { box, btn, badge, track, field, stars } = DS.ui;

/* ---- 1. auth-card (variant: login | signup | reset) — Used for: SaaS sign-in, portals ---- */
define("auth-card", {
  render: (o) => {
    const v = ["login", "signup", "reset"].includes(o.variant) ? o.variant : "login";
    const id = uid("auth");
    const pwBtn = btn("Show", { kind: "ghost", size: "sm", extra: 'data-pw-toggle aria-label="Show password"' });
    const ctaBtn = btn(v === "signup" ? "Sign up" : v === "reset" ? "Send link" : "Sign in", { kind: "primary", type: "submit", extra: "data-auth-cta" });
    return `<div ${box(o, { box: "md", cls: "lrdl-auth" })} data-auth data-variant="${v}"><div class="auth-tabs" role="tablist" aria-label="Account action"><button type="button" data-auth-mode="login" aria-selected="${v === "login"}">Sign in</button><button type="button" data-auth-mode="signup" aria-selected="${v === "signup"}">Create</button><button type="button" data-auth-mode="reset" aria-selected="${v === "reset"}">Reset</button></div><h3 class="h3" data-auth-title>${v === "signup" ? "Create your account" : v === "reset" ? "Reset password" : "Welcome back"}</h3><form class="auth-form" data-auth-form>${field("Full name", `${id}-n`, `<input id="${id}-n" class="input" type="text" placeholder="Maya Chen">`, { extra: `data-auth-name-wrap${v === "signup" ? "" : " hidden"}` })}${field("Email", `${id}-e`, `<input id="${id}-e" class="input" type="email" placeholder="you@studio.dev" required>`)}${field("Password", `${id}-p`, `<div class="pw-row"><input id="${id}-p" class="input" type="password" placeholder="••••••••" minlength="6">${pwBtn}</div>`, { extra: `data-auth-pw-wrap${v === "reset" ? " hidden" : ""}` })}${ctaBtn}</form></div>`;
  },
  wire: (root) => {
    root.querySelectorAll("[data-auth]").forEach((card) => {
      if (card.__au) return; card.__au = true;
      const title = card.querySelector("[data-auth-title]");
      const cta = card.querySelector("[data-auth-cta]");
      const nameWrap = card.querySelector("[data-auth-name-wrap]");
      const pwWrap = card.querySelector("[data-auth-pw-wrap]");
      const pwBtn = card.querySelector("[data-pw-toggle]");
      const pwInp = pwWrap?.querySelector("input");
      card.querySelectorAll("[data-auth-mode]").forEach((tab) => {
        tab.addEventListener("click", () => {
          const m = tab.dataset.authMode;
          card.dataset.variant = m;
          card.querySelectorAll("[data-auth-mode]").forEach((t) => t.setAttribute("aria-selected", String(t === tab)));
          const toggle = () => {
            nameWrap.hidden = m !== "signup";
            pwWrap.hidden = m === "reset";
          };
          if (DS.anim?.morphHeight) DS.anim.morphHeight(card, toggle);
          else toggle();
          DS.text?.swap?.(title, m === "signup" ? "Create your account" : m === "reset" ? "Reset password" : "Welcome back", { effect: "fade", resize: false });
          const nextCta = m === "signup" ? "Sign up" : m === "reset" ? "Send link" : "Sign in";
          if (DS.anim?.reel) DS.anim.reel(cta, nextCta, { duration: 220 });
          else cta.textContent = nextCta;
          DS.haptic?.("select", tab);
        });
      });
      pwBtn?.addEventListener("click", () => {
        const show = pwInp.type === "password";
        pwInp.type = show ? "text" : "password";
        const nextLbl = show ? "Hide" : "Show";
        if (DS.anim?.reel) DS.anim.reel(pwBtn, nextLbl, { duration: 180 });
        else pwBtn.textContent = nextLbl;
      });
      card.querySelector("[data-auth-form]")?.addEventListener("submit", (e) => {
        e.preventDefault();
        DS.haptic?.("success", card);
        DS.anim?.play(card, "pulse");
        DS.toast?.({ text: `${cta.textContent} ready!`, tone: "ok", ms: 1800 });
      });
    });
  },
});

/* ---- 2. product-card (variant: card | compact | horizontal) — Used for: stores, merch ---- */
define("product-card", {
  ownAttrs: ["tone"],
  render: (o) => {
    const v = ["card", "compact", "horizontal"].includes(o.variant) ? o.variant : "card";
    const name = o.title || "Paperback Hoodie";
    const price = o.price || "$68";
    const old = o.compare || "";
    const b = o.badge ? badge(o.badge, { version: "pill", tone: o.tone || "rust", fill: "solid", cls: "pc-badge" }) : "";
    return `<article ${box(o, { box: "sm", lift: true, cls: "lrdl-product" })} data-variant="${v}" data-product><div class="pc-media">${b}${DS.res.artCard(name, o.bg || "var(--tint-sun)", "var(--mint)")}</div><div class="pc-body"><div class="pc-head"><b>${esc(name)}</b><span class="pc-price">${old ? `<s>${esc(old)}</s>` : ""}<strong>${esc(price)}</strong></span></div><p>${esc(o.text || "Heavyweight cotton fleece with bold embroidered ink crest.")}</p><div class="pc-foot">${stars(5)}${btn("Add to cart", { kind: "primary", size: "sm", extra: 'data-pc-add data-qty="0"' })}</div></div></article>`;
  },
  wire: (root) => {
    root.querySelectorAll("[data-pc-add]").forEach((btn) => {
      if (btn.__pc) return; btn.__pc = true;
      btn.addEventListener("click", () => {
        const q = Number(btn.dataset.qty || 0) + 1;
        btn.dataset.qty = String(q);
        DS.text?.swap ? DS.text.swap(btn, `In cart (${q})`, { effect: "reel", resize: false }) : (btn.textContent = `In cart (${q})`);
        DS.anim?.play(btn, "pop");
        DS.haptic?.("success", btn);
      });
    });
  },
});

/* ---- 3. cart-summary — Used for: checkout flows, order drawers ---- */
define("cart-summary", {
  render: (o) => {
    const rows = pairs(o.items || "Paperback Hoodie|$68;Sticker Pack|$14;Design Guide|$24");
    const subtotal = rows.reduce((s, [, p]) => s + (parseFloat(String(p).replace(/[^0-9.]/g, "")) || 0), 0);
    return `<div ${box(o, { box: "sm", cls: "lrdl-cart" })} data-cart data-sub="${subtotal}"><span class="stat-l">Order Summary</span><div class="cart-items">${rows.map(([n, p]) => `<div class="cart-row"><span>${esc(n)}</span><b>${esc(p)}</b></div>`).join("")}</div><div class="cart-promo"><input class="input" type="text" placeholder="Code: SAVE10" aria-label="Promo code">${btn("Apply", { kind: "ghost", size: "sm", extra: "data-cart-apply" })}</div><div class="cart-total"><span>Total</span><b data-cart-total>$${subtotal.toFixed(2)}</b></div></div>`;
  },
  wire: (root) => {
    root.querySelectorAll("[data-cart]").forEach((card) => {
      if (card.__ct) return; card.__ct = true;
      const inp = card.querySelector("input");
      const out = card.querySelector("[data-cart-total]");
      const sub = Number(card.dataset.sub || 0);
      card.querySelector("[data-cart-apply]")?.addEventListener("click", () => {
        const ok = inp.value.trim().toUpperCase() === "SAVE10";
        const tot = ok ? sub * 0.9 : sub;
        DS.text?.swap?.(out, `$${tot.toFixed(2)}`, { effect: "slide", resize: false });
        DS.haptic?.(ok ? "success" : "warn", card);
        DS.toast?.({ text: ok ? "10% discount applied!" : "Try code SAVE10", tone: ok ? "ok" : "warn", ms: 1700 });
      });
    });
  },
});

/* ---- 4. stat-grid (variant: cards | strip) — Used for: dashboards, analytics ---- */
define("stat-grid", {
  render: (o) => {
    const v = ["cards", "strip"].includes(o.variant) ? o.variant : "cards";
    const items = String(o.items || "Revenue:$48.2k:+14%;Orders:1,284:+8%;Churn:1.4%:-0.3%;NPS:72:+6")
      .split(";").map((s) => s.trim()).filter(Boolean).map((s) => {
        const [label, val, delta] = s.split(":");
        return { label, val, delta: delta || "" };
      });
    return `<div ${box(o, { box: v === "strip" ? "sm" : "flat", cls: "lrdl-statgrid" })} data-variant="${v}">${items.map((it, i) => {
      const cardAttr = v === "cards" ? box({}, { box: "sm", lift: true, tone: ["sun", "mint", "sky", "paper"][i % 4], cls: "sg-item" }) : 'class="sg-item"';
      return `<div ${cardAttr}><span class="stat-l">${esc(it.label)}</span><b>${esc(it.val)}</b>${it.delta ? badge(it.delta, { version: "pill", tone: it.delta.startsWith("-") ? "rust" : "mint", fill: "solid" }) : ""}</div>`;
    }).join("")}</div>`;
  },
});

/* ---- 5. activity-log (variant: timeline | compact) — Used for: changelogs, team feeds ---- */
define("activity-log", {
  render: (o) => {
    const v = ["timeline", "compact"].includes(o.variant) ? o.variant : "timeline";
    const items = String(o.items || "Ada|Pushed DS.anim backend|2m ago|sun;Grace|Fixed alert collapse guard|18m ago|mint;Maya|Added 30+ inline SVG icons|1h ago|sky;Leo|Brightened palette tokens|3h ago|rust")
      .split(";").map((s) => s.trim()).filter(Boolean).map((s) => {
        const [who, act, time, tone] = s.split("|");
        return { who, act, time, tone: tone || "sun" };
      });
    return `<ol class="lrdl-activity" data-variant="${v}" data-choreograph="cascade">${items.map((it) => `<li class="act-item"><i class="act-dot" data-tone="${esc(it.tone)}" aria-hidden="true"></i><div class="act-copy"><b>${esc(it.who)}</b> <span>${esc(it.act)}</span><small>${esc(it.time)}</small></div></li>`).join("")}</ol>`;
  },
});

/* ---- 6. cta-band (variant: bold | split | bleed) — Used for: newsletters, launch CTAs ---- */
define("cta-band", {
  ownAttrs: ["tone"],
  render: (o) => {
    const v = has(o, "bleed") ? "bleed" : (["bold", "split", "bleed"].includes(o.variant) ? o.variant : "bold");
    return `<section ${box(o, { box: v === "bleed" ? "flat" : "lg", tone: o.tone || "sun", fill: o.fill || "solid", cls: "lrdl-cta" })} data-variant="${v}"><div class="cta-copy"><h3 class="h3">${esc(o.title || "Ready to ship something bold?")}</h3><p>${esc(o.text || "Drop in one CSS link and one script tag — zero build step required.")}</p></div><form class="cta-form" data-cta-form><input class="input" type="email" placeholder="you@domain.com" aria-label="Email address" required>${btn(o.cta || "Subscribe", { kind: "primary", type: "submit" })}</form></section>`;
  },
  wire: (root) => {
    root.querySelectorAll("[data-cta-form]").forEach((f) => {
      if (f.__cf) return; f.__cf = true;
      f.addEventListener("submit", (e) => {
        e.preventDefault();
        DS.haptic?.("success", f);
        DS.fx?.confetti?.(f);
        DS.toast?.({ text: "You're on the list!", tone: "ok", ms: 2000 });
        f.reset();
      });
    });
  },
});

/* ---- 7. article-card (variant: card | featured | list) — Used for: blogs, docs, news ---- */
define("article-card", {
  ownAttrs: ["tone"],
  render: (o) => {
    const v = ["card", "featured", "list"].includes(o.variant) ? o.variant : "card";
    return `<article ${box(o, { box: "sm", lift: true, cls: "lrdl-article" })} data-variant="${v}"><div class="art-thumb">${DS.res.artCard(o.tag || "Guide", o.bg || "var(--sky)", "var(--sun)")}</div><div class="art-copy"><div class="art-meta">${badge(o.tag || "Guide", { version: "tag", tone: o.tone || "sun" })}<small>${esc(o.read || "4 min read")}</small></div><h3 class="h3">${esc(o.title || "Designing with shadow-aware spacing")}</h3><p>${esc(o.text || "Why hard sticker shadows need explicit motion and gap budgets across every viewport.")}</p></div></article>`;
  },
});

/* ---- 8. settings-group — Used for: user preferences, workspace admin ---- */
define("settings-group", {
  render: (o) => {
    const items = pairs(o.items || "Reduced motion|Honor OS preference and cut springs;Haptic feedback|Light vibration on taps and snaps;High contrast|Boost borders and text legibility");
    return `<div ${box(o, { box: "sm", cls: "lrdl-settings" })} data-settings-group><span class="stat-l">${esc(o.title || "Preferences")}</span>${items.map(([label, desc], i) => `<label class="sg-row"><div><b>${esc(label)}</b><small>${esc(desc)}</small></div><input type="checkbox"${i === 1 ? " checked" : ""} aria-label="${esc(label)}"></label>`).join("")}</div>`;
  },
});

/* ---- 9. leaderboard — Used for: communities, games, contributor rankings ---- */
define("leaderboard", {
  render: (o) => {
    const rows = pairs(o.items || "Ada Lovelace|9840;Grace Hopper|9120;Maya Chen|8460;Alan Turing|7920");
    const max = Math.max(1, ...rows.map(([, s]) => num(s, 0)));
    return `<div ${box(o, { box: "sm", cls: "lrdl-lb" })}><span class="stat-l">${esc(o.title || "Top Contributors")}</span>${rows.map(([name, score], i) => `<div class="lb-row"><span class="lb-rank is-r${i + 1}">${i + 1}</span><div class="lb-main"><div><b>${esc(name)}</b><small>${num(score, 0).toLocaleString()} pts</small></div>${track(Math.round((num(score, 0) / max) * 100), { bg: ["var(--sun)", "var(--mint)", "var(--sky)", "var(--rust)"][i % 4] })}</div></div>`).join("")}</div>`;
  },
});
