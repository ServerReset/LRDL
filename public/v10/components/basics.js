/* Basics: page structure, surfaces, buttons, chips, people, artwork. */
import { define, html, raw, oneOf, list, attrs } from "../core/element.js";
import { btn, chip, avatar, head, empty, media, icon, ibtn } from "../kit/parts.js";
import { copy } from "../core/input.js";

/* emph("Lock it up", "up"): the light italic aside inside a heavy title */
const emph = (t, em) => { const i = em ? t.indexOf(em) : -1; return i < 0 ? t : html`${t.slice(0, i)}<em>${em}</em>${t.slice(i + em.length)}`; };

export default () => {
  const SIZE = () => oneOf("md", "sm", "lg");

  define("button", {
    inline: true,
    props: { label: "", icon: "", trail: "", tone: "", variant: oneOf("solid", "soft", "ghost", "link"), size: SIZE(), href: "", target: "", type: "button", disabled: false, loading: false, pressed: "", aria: "", full: false },
    render: (c) => { const p = c.p; const label = p.label || c.text(); return btn({ ...p, label: p.label, body: !p.label && c.has() ? html`<span data-slot=""></span>` : "", pressed: p.pressed === "" ? null : p.pressed === "true", aria: p.aria || (!label && p.icon) || null, disabled: p.disabled || p.loading }); },
    on: { "click button": (e, t, c) => { if (t.type === "submit" || t.type === "reset") return; if (c.p.pressed !== "") { c.set({ pressed: String(c.p.pressed !== "true") }); c.emit("change", { pressed: c.p.pressed === "true" }); } } },
    update: (c, ch) => { if (ch.has("loading")) c.el.toggleAttribute("aria-busy", c.p.loading); },
  });

  define("buttons", { props: { attached: false }, host: "lr-cluster" });
  define("icon", { inline: true, props: { name: "", label: "", size: 0, tone: "", tile: false, fill: false }, render: (c) => (c.p.tile ? html`<span class="lr-tile"${attrs({ tone: c.p.tone, style: c.p.size && `--tile:${c.p.size / 16}rem` })}>${icon(c.p.name, c.p)}</span>` : html`<span class="lr-icon"${attrs({ style: c.p.size && `--i:${c.p.size / 16}rem` })}>${icon(c.p.name, c.p)}</span>`) });
  define("chip", { inline: true, props: { label: "", tone: "", fill: oneOf("soft", "solid"), icon: "", dot: false, pressed: "", removable: false },
    render: (c) => { const p = c.p; return chip(p.label || c.text(), { ...p, button: p.pressed !== "", pressed: p.pressed === "" ? null : p.pressed === "true", trail: p.removable && "x" }); },
    on: { "click .lr-chip": (e, t, c) => { if (c.p.pressed !== "") { c.set({ pressed: String(c.p.pressed !== "true") }); c.emit("change", { pressed: c.p.pressed === "true" }); } } } });
  define("chips", { props: { items: list("label", "tone", "icon"), tone: "" }, render: (c) => html`<div class="lr-cluster" style="--g:.5rem">${c.p.items.map((i) => chip(i.label, { tone: i.tone || c.p.tone, icon: i.icon }))}</div>` });

  define("card", {
    host: "lr-surface",
    props: { title: "", kicker: "", text: "", icon: "", image: "", art: "", tone: "", fill: oneOf("soft", "solid", "stripe", "dots"), href: "", action: "", ar: "16/9" },
    render: (c) => { const p = c.p; return html`${(p.image || p.art) && html`<div class="lr-bleed lr-card-art">${media(p.image, "", { seed: p.title || p.art, kind: p.art, ar: p.ar })}</div>`}${p.icon && html`<span class="lr-tile lr-card-icon">${icon(p.icon)}</span>`}${head({ kicker: p.kicker, title: p.href ? html`<a class="lr-card-link" href="${p.href}">${p.title}</a>` : p.title, trail: c.slot("actions", "lr-cluster") })}${p.text && html`<p class="lr-card-text">${p.text}</p>`}${c.slot("", "lr-card-body lr-stack")}${p.action && html`<div class="lr-card-foot">${btn({ label: p.action, href: p.href, tone: p.fill === "solid" ? "" : p.tone || "accent", size: "sm", act: "action" })}</div>`}${c.slot("footer", "lr-card-foot lr-cluster")}`; },
    on: { "click [data-act=action]": (e, t, c) => c.emit("action") },
    setup: (c) => { if (c.p.href) c.el.classList.add("lr-press"); },
  });

  define("section", { props: { title: "", em: "", kicker: "", lead: "", icon: "", tone: "", nav: "", wide: false },
    render: (c) => { const p = c.p; return html`${(p.title || p.kicker) && html`<header class="lr-section-head">${p.icon && html`<span class="lr-tile" aria-hidden="true">${icon(p.icon)}</span>`}<div class="lr-stack" style="--g:.625rem">${p.kicker && html`<p class="lr-kicker" pill>${p.kicker}</p>`}<h2>${emph(p.title, p.em)}</h2>${p.lead && html`<p class="lr-section-lead">${p.lead}</p>`}</div>${c.slot("actions", "lr-cluster lr-section-acts")}</header>`}${c.slot("", "lr-section-body")}`; } });
  define("hero", { props: { title: "", em: "", kicker: "", lead: "", art: "", image: "", align: oneOf("start", "center"), tone: "" },
    render: (c) => { const p = c.p; const side = c.has("media") || p.art || p.image; return html`<div class="lr-hero-copy">${p.kicker && html`<p class="lr-kicker" pill>${p.kicker}</p>`}<h1>${emph(p.title, p.em)}</h1>${p.lead && html`<p class="lr-hero-lead">${p.lead}</p>`}${c.slot("", "lr-cluster lr-hero-acts")}</div>${side && html`<div class="lr-hero-media">${c.slot("media") || html`<div class="lr-surface lr-hero-art">${media(p.image, "", { seed: p.art || p.title, kind: p.art, ar: "5/4" })}</div>`}</div>`}`; } });

  /* layout: no template, children stay where you put them */
  const style = (fn) => ({ setup: (c) => fn(c), update: (c) => fn(c) });
  const css = (c, o) => { for (const [k, v] of Object.entries(o)) if (v) c.el.style.setProperty(k, v); else c.el.style.removeProperty(k); };
  const GAP = { none: "0px", xs: ".375rem", sm: ".75rem", md: "", lg: "2rem" };
  define("grid", { props: { cols: 0, min: 0, gap: oneOf("md", "none", "xs", "sm", "lg"), fit: true }, host: "lr-auto", ...style((c) => css(c, { "--min": c.p.min ? `${c.p.min / 16}rem` : c.p.cols ? `clamp(${c.p.cols > 3 ? 10.5 : 14.5}rem, calc((100% - ${c.p.cols - 1} * var(--g, var(--gap))) / ${c.p.cols}), ${c.p.cols > 3 ? 21 : 26}rem)` : "", "--g": GAP[c.p.gap] })) });
  define("stack", { props: { gap: oneOf("md", "none", "xs", "sm", "lg"), align: "" }, host: "lr-stack", ...style((c) => css(c, { "--g": GAP[c.p.gap], "align-items": c.p.align })) });
  define("cluster", { props: { gap: oneOf("sm", "none", "xs", "md", "lg"), align: "", justify: "" }, host: "lr-cluster", ...style((c) => css(c, { "--g": c.p.gap === "sm" ? "" : GAP[c.p.gap], "align-items": c.p.align, "justify-content": c.p.justify })) });
  define("split", { props: { ratio: "1/1", at: 720, gap: oneOf("md", "lg") }, ...style((c) => { const [a, b] = c.p.ratio.split("/"); css(c, { "--a": `${a}fr`, "--b": `${b || 1}fr`, "--g": GAP[c.p.gap] }); }) });
  define("divider", { props: { label: "" }, render: (c) => (c.p.label ? html`<div class="lr-divider" role="separator"><span class="lr-meta">${c.p.label}</span></div>` : raw("<hr>")) });

  define("avatar", { inline: true, props: { name: "", src: "", size: oneOf("md", "xs", "sm", "lg", "xl"), status: "", tone: "" }, render: (c) => avatar(c.p.name, c.p) });
  define("avatars", { inline: true, props: { items: list("name", "src"), max: 5, size: oneOf("md", "sm", "lg") }, render: (c) => { const { items, max, size } = c.p; const more = items.length - max; return html`<span class="lr-avatars" role="img" aria-label="${items.map((i) => i.name).join(", ")}">${items.slice(0, max).map((i) => avatar(i.name, { ...i, size, deco: true }))}${more > 0 && html`<span class="lr-av" tone="ink"${attrs({ size: size !== "md" && size })} aria-hidden="true">+${more}</span>`}</span>`; } });
  define("empty", { props: { icon: "inbox", title: "", text: "", action: "", tone: "" }, render: (c) => empty({ ...c.p, action: c.p.action ? btn({ label: c.p.action, tone: "accent", act: "action" }) : c.slot("", "lr-cluster") }), on: { "click [data-act=action]": (e, t, c) => c.emit("action") } });
  define("text", { props: { size: oneOf("md", "sm", "lg", "xl") } });
  define("art", { props: { seed: "", kind: "", tone: "", ar: "4/3", alt: "" }, host: "lr-surface lr-art-box", render: (c) => media("", c.p.alt, { ...c.p, seed: c.p.seed || c.p.kind || "art" }) });
  define("code", { props: { code: "", title: "" },
    render: (c) => html`<div class="lr-code">${c.p.title && html`<p class="lr-code-title">${c.p.title}</p>`}<pre tabindex="0"><code>${c.p.code || c.text()}</code></pre>${ibtn("copy", "Copy code", { act: "copy", size: "sm" })}</div>`,
    on: { "click [data-act=copy]": async (e, t, c) => { if (await copy(c.p.code || c.text())) { c.$(".lr-btn").innerHTML = String(icon("check")); setTimeout(() => { const b = c.$(".lr-btn"); if (b) b.innerHTML = String(icon("copy")); }, 1400); } } } });
};
