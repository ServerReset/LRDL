/* LRDL v9 - Design & Content Component Pack
   Registers additional polished blocks via LRDL9.register() and interactive
   behaviour via DS.addWirer(). Zero external dependencies. */

import { esc, pairs, list, clsx, num, pct, safeHref } from "./helpers.js";
import { register } from "./blocks.js";
import { DS } from "./runtime.js";
import { splitItems } from "./kit.js";

const pack = {
  /* 2x2 or labeled matrix grid: items="Label|Detail,..." */
  matrix: (o, body) => {
    const cols = Math.max(1, Math.min(6, Math.round(num(o.cols, 2))));
    const items = splitItems(o.items).map((raw) => {
      const [label, detail = ""] = raw.split("|");
      return `<div class="mx-cell"><b>${esc(label.trim())}</b>${detail ? `<p>${esc(detail.trim())}</p>` : ""}</div>`;
    }).join("");
    return `<div class="${clsx(o, "mx-grid")}" style="--mx-cols:${cols}">${items}${body || ""}</div>`;
  },

  /* Stacked horizontal proportion bar: data="Label:30,Other:70" */
  stacked: (o) => {
    const tones = ["rust", "sun", "mint", "sky", "ink"];
    const rows = splitItems(o.data).map((raw) => {
      const sep = raw.includes(":") ? ":" : "|";
      const [k = "", v = "0"] = raw.split(sep);
      return [k.trim(), Math.max(0, num(v.trim(), 0))];
    }).filter(([k]) => k);
    const total = rows.reduce((n, [, v]) => n + v, 0) || 1;
    const segs = rows.map(([k, v], i) => {
      const w = (v / total) * 100;
      const tone = tones[i % tones.length];
      return `<span class="stk-seg" data-tone="${tone}" style="width:${w.toFixed(2)}%" title="${esc(k)}: ${esc(v)} (${w.toFixed(0)}%)"></span>`;
    }).join("");
    const legend = rows.map(([k, v], i) => {
      const tone = tones[i % tones.length];
      return `<li><i data-tone="${tone}" aria-hidden="true"></i><span>${esc(k)}</span><b>${esc(v)}</b></li>`;
    }).join("");
    return `<figure class="${clsx(o, "stk-wrap")}">${o.title ? `<figcaption class="stk-title">${esc(o.title)}</figcaption>` : ""}<div class="stk-bar" role="img" aria-label="${esc(o.title || "Stacked breakdown")}">${segs}</div><ul class="stk-legend">${legend}</ul></figure>`;
  },

  /* Bullet chart comparing value vs target: value=72 target=85 max=100 */
  bullet: (o) => {
    const max = Math.max(1, num(o.max, 100));
    const v = Math.max(0, Math.min(100, (num(o.value, 0) / max) * 100));
    const t = Math.max(0, Math.min(100, (num(o.target, 0) / max) * 100));
    return `<div class="${clsx(o, "blt")}" role="meter" aria-valuemin="0" aria-valuemax="${max}" aria-valuenow="${esc(o.value ?? 0)}" aria-label="${esc(o.label || "Metric")}">`
      + `<div class="blt-head"><b>${esc(o.label || "")}</b><span>${esc(o.value ?? 0)} / ${esc(o.target ?? max)}</span></div>`
      + `<div class="blt-track"><span class="blt-fill" style="width:${v.toFixed(1)}%"></span><span class="blt-target" style="inset-inline-start:${t.toFixed(1)}%" title="Target ${esc(o.target ?? max)}"></span></div>`
      + `</div>`;
  },

  /* Ranked leaderboard: items="Ada|980,Linus|940" */
  leaderboard: (o) => {
    const rows = splitItems(o.items).map((raw, i) => {
      const [name, score = "", note = ""] = raw.split("|");
      return `<li class="lb-row"><span class="lb-rank">${i + 1}</span><div class="lb-main"><b>${esc(name.trim())}</b>${note ? `<small>${esc(note.trim())}</small>` : ""}</div><span class="lb-score">${esc(score.trim())}</span></li>`;
    }).join("");
    return `<ol class="${clsx(o, "lb")}"${o.label ? ` aria-label="${esc(o.label)}"` : ""}>${rows}</ol>`;
  },

  /* Interactive checklist: items="Task one,Task two|done" */
  checklist: (o) => {
    const items = splitItems(o.items).map((raw, i) => {
      const [text, state = ""] = raw.split("|");
      const checked = state.trim().toLowerCase() === "done";
      return `<li class="chk-item${checked ? " is-done" : ""}"><label><input type="checkbox"${checked ? " checked" : ""} data-chk-idx="${i}"><span>${esc(text.trim())}</span></label></li>`;
    }).join("");
    return `<div class="${clsx(o, "chk-box")}" data-checklist>`
      + (o.title ? `<div class="chk-head"><b>${esc(o.title)}</b><span class="chk-meta" data-chk-meta></span></div>` : `<div class="chk-head"><span class="chk-meta" data-chk-meta></span></div>`)
      + `<ul class="chk-list">${items}</ul></div>`;
  },

  /* Article header with kicker, title, author, date, read time */
  "article-head": (o) => {
    const meta = [o.author, o.date, o.read].filter(Boolean).map((m) => `<span>${esc(m)}</span>`).join('<span aria-hidden="true">·</span>');
    return `<header class="${clsx(o, "art-head")}">`
      + (o.kicker ? `<p class="eyebrow">${esc(o.kicker)}</p>` : "")
      + `<h1 class="h1">${esc(o.title || "")}</h1>`
      + (o.lead ? `<p class="lede">${esc(o.lead)}</p>` : "")
      + (meta ? `<div class="art-meta">${meta}</div>` : "")
      + `</header>`;
  },

  /* Interactive reaction bar: items="👍|12,❤️|8,🔥|5" */
  reactions: (o) => {
    const items = splitItems(o.items || "👍|0,❤️|0,🔥|0").map((raw) => {
      const [emoji, count = "0"] = raw.split("|");
      return `<button class="rxn-btn" type="button" aria-pressed="false" data-rxn-count="${Math.max(0, Math.round(num(count, 0)))}"><span aria-hidden="true">${esc(emoji.trim())}</span><b class="rxn-n">${Math.max(0, Math.round(num(count, 0)))}</b></button>`;
    }).join("");
    return `<div class="${clsx(o, "rxn-bar")}" role="group" aria-label="${esc(o.label || "Reactions")}" data-reactions>${items}</div>`;
  },

  /* Pricing grid container */
  "pricing-grid": (o, body) => `<div class="${clsx(o, "pricing-grid")}">${body || ""}</div>`,

  /* Bento grid container */
  bento: (o, body) => `<div class="${clsx(o, "bento")}">${body || ""}</div>`,

  /* Wizard steps indicator: steps="Account,Details,Confirm" current=2 */
  "wizard-steps": (o) => {
    const cur = Math.max(1, Math.round(num(o.current, 1)));
    const items = splitItems(o.steps).map((label, i) => {
      const n = i + 1;
      const state = n < cur ? "is-done" : n === cur ? "is-current" : "";
      return `<li class="wz-step ${state}"${n === cur ? ' aria-current="step"' : ""}><span class="wz-num">${n < cur ? "✓" : n}</span><span class="wz-lbl">${esc(label)}</span></li>`;
    }).join("");
    return `<ol class="${clsx(o, "wz-steps")}" aria-label="${esc(o.label || "Steps")}">${items}</ol>`;
  },

  /* Changelog / What's new entry */
  whatsnew: (o, body) => `<article class="${clsx(o, "wn-item")}">`
    + `<div class="wn-meta">${o.version ? `<span class="badge">${esc(o.version)}</span>` : ""}${o.date ? `<time>${esc(o.date)}</time>` : ""}</div>`
    + `<div class="wn-body">${o.title ? `<h3>${esc(o.title)}</h3>` : ""}${o.text ? `<p>${esc(o.text)}</p>` : ""}${body || ""}</div></article>`,

  /* Consent banner (dismissible) */
  consent: (o) => `<aside class="${clsx(o, "cns-bar")}" role="region" aria-label="${esc(o.title || "Privacy notice")}" data-consent>`
    + `<div class="cns-copy"><b>${esc(o.title || "Cookies & storage")}</b><p>${esc(o.text || "We only use local storage to remember your reading preferences.")}</p></div>`
    + `<div class="cns-acts"><button class="btn ghost" type="button" data-cns="reject">${esc(o.reject || "Decline")}</button><button class="btn" type="button" data-cns="accept">${esc(o.accept || "Accept")}</button></div></aside>`,

  /* Help center card */
  "help-center": (o, body) => `<a class="${clsx(o, "hc-card")}" href="${esc(safeHref(o.href || "#"))}">`
    + (o.icon ? `<span class="hc-ico" aria-hidden="true">${esc(o.icon)}</span>` : "")
    + `<b>${esc(o.title || "Help topic")}</b>`
    + (o.text ? `<p>${esc(o.text)}</p>` : "")
    + `${body || ""}</a>`,

  /* Simple interactive quiz: q="..." options="A,B,C" answer=1 */
  quiz: (o) => {
    const ans = Math.max(0, Math.round(num(o.answer, 0)));
    const opts = splitItems(o.options).map((opt, i) => `<button class="qz-opt" type="button" data-qz-idx="${i}">${esc(opt)}</button>`).join("");
    return `<div class="${clsx(o, "qz-box")}" data-quiz data-answer="${ans}">`
      + `<p class="qz-q">${esc(o.q || o.title || "")}</p>`
      + `<div class="qz-opts">${opts}</div>`
      + `<p class="qz-msg" data-qz-msg aria-live="polite"></p></div>`;
  },

  /* Side-by-side / stacked diff view: removed="..." added="..." */
  "diff-view": (o) => `<div class="${clsx(o, "diff-box")}">`
    + (o.title ? `<div class="diff-head"><b>${esc(o.title)}</b></div>` : "")
    + `<div class="diff-grid">`
    + `<pre class="diff-del" aria-label="Removed">${esc(o.removed || "")}</pre>`
    + `<pre class="diff-add" aria-label="Added">${esc(o.added || "")}</pre>`
    + `</div></div>`,
};

register(pack);

DS.addWirer((root) => {
  /* Checklist progress counter */
  root.querySelectorAll("[data-checklist]").forEach((box) => {
    if (box.__chk) return;
    box.__chk = true;
    const meta = box.querySelector("[data-chk-meta]");
    let wasComplete = false;
    const sync = (isEvent) => {
      const inputs = [...box.querySelectorAll("input[type='checkbox']")];
      const done = inputs.filter((i) => i.checked).length;
      inputs.forEach((i) => i.closest(".chk-item")?.classList.toggle("is-done", i.checked));
      if (meta) meta.textContent = `${done}/${inputs.length} done`;
      const complete = inputs.length > 0 && done === inputs.length;
      if (isEvent && complete && !wasComplete) {
        DS.motion?.pulse?.(box, 1.03);
        DS.haptic?.("success", box);
      }
      wasComplete = complete;
    };
    box.addEventListener("change", () => sync(true));
    sync(false);
  });

  /* Reactions toggle */
  root.querySelectorAll("[data-reactions]").forEach((bar) => {
    if (bar.__rxn) return;
    bar.__rxn = true;
    bar.addEventListener("click", (e) => {
      const btn = e.target.closest(".rxn-btn");
      if (!btn) return;
      const on = btn.getAttribute("aria-pressed") === "true";
      btn.setAttribute("aria-pressed", String(!on));
      const base = Number(btn.dataset.rxnCount || 0);
      const n = btn.querySelector(".rxn-n");
      if (n) n.textContent = String(base + (on ? 0 : 1));
      DS.motion?.pulse?.(btn, 1.08);
    });
  });

  /* Consent banner: morph out of the floating bar when present */
  root.querySelectorAll("[data-consent]").forEach((bar) => {
    if (bar.__cns) return;
    bar.__cns = true;
    const hostBar = document.querySelector("lrdl-bar");
    if (hostBar && typeof hostBar.showNotice === "function" && !bar.classList.contains("inline")) {
      const title = bar.querySelector("b")?.textContent || "Cookies & storage";
      const text = bar.querySelector("p")?.textContent || "";
      const accept = bar.querySelector('[data-cns="accept"]')?.textContent || "Accept";
      const reject = bar.querySelector('[data-cns="reject"]')?.textContent || "Decline";
      bar.hidden = true;
      hostBar.showNotice({
        id: "consent",
        title,
        text,
        accept,
        reject,
        onAccept: () => hostBar.showToast?.({ text: "Preferences saved", tone: "ok", ms: 2000 }),
        onReject: () => hostBar.showToast?.({ text: "Optional storage declined", ms: 2000 }),
      });
      return;
    }
    bar.addEventListener("click", (e) => {
      const b = e.target.closest("[data-cns]");
      if (!b) return;
      DS.haptic?.(b.dataset.cns === "accept" ? "success" : "tap", b);
      bar.hidden = true;
    });
  });

  /* Quiz answer check */
  root.querySelectorAll("[data-quiz]").forEach((box) => {
    if (box.__qz) return;
    box.__qz = true;
    const ans = Number(box.dataset.answer || 0);
    const msg = box.querySelector("[data-qz-msg]");
    box.addEventListener("click", (e) => {
      const btn = e.target.closest(".qz-opt");
      if (!btn) return;
      const pick = Number(btn.dataset.qzIdx);
      box.querySelectorAll(".qz-opt").forEach((x) => x.classList.remove("is-right", "is-wrong"));
      if (pick === ans) {
        btn.classList.add("is-right");
        DS.motion?.pulse?.(btn, 1.06);
        DS.haptic?.("success", btn);
        if (msg) msg.textContent = "Correct!";
      } else {
        btn.classList.add("is-wrong");
        DS.motion?.shake?.(btn);
        DS.haptic?.("warn", btn);
        if (msg) msg.textContent = "Not quite — try again.";
      }
    });
  });
});

export { pack };
