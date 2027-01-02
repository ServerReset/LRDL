/* Mechanics shared by the media family: glass panes, pan and zoom, and the
   photo viewer that image, gallery, lightbox and file all open. */
import { html, uid } from "../core/element.js";
import { glass } from "../core/glass.js";
import { animate, tween, still, stagger, unit } from "../core/motion.js";
import { openModal } from "../core/overlay.js";
import { drag, clamp, rtl, roving, announce } from "../core/input.js";
import { feel } from "../core/feel.js";
import { media, ibtn, icon, art } from "./parts.js";

/** pane(body, cls): a floating glass capsule. lenses(c) cuts glass for every pane in a component */
export const pane = (body, cls = "") => html`<div class="lr-glass lr-pane ${cls}">${body}</div>`;
export const lenses = (c) => c.$$(".lr-glass").forEach((el) => { if (!el.__unglass) c.cleanup(glass(el)); });
export const shot = (i, o = {}) => media(i.src, o.alt ?? (i.title || i.caption || "Artwork"), { seed: i.title || i.caption || "print", kind: i.kind, ar: o.ar || "4/3" });
/** a broken <img> becomes artwork instead of a torn-page icon */
export const mend = (img) => { if (!img.matches("img.lr-art")) return; const t = document.createElement("template"); t.innerHTML = String(art(img.alt || "lrdl", { alt: img.alt })); const svg = t.content.firstElementChild; svg.style.cssText = img.style.cssText; svg.__lr = true; svg.__a = img.__a; svg.__h = ""; img.replaceWith(svg); };
/** across the room, arrows belong to focus. handOn(e) passes one over a control that would eat it */
export const far = () => document.documentElement.dataset.distance === "far";
export const handOn = (e) => { e.preventDefault(); e.stopPropagation(); document.dispatchEvent(new KeyboardEvent("keydown", { key: e.key, cancelable: true })); };

/** panzoom(box, {min(), max, origin(), limit(n), apply(s), onDrag, wheel(e), dbl}): one transform
    {x, y, k} driven by drag, wheel, pinch and double-tap */
export function panzoom(box, { min = () => 1, max = 5, origin, limit, apply, onDrag, wheel = () => true }) {
  const s = { x: 0, y: 0, k: 1 }; let halt = () => {}; let pinch = null; let from = null;
  const put = (n) => { Object.assign(s, limit({ ...s, ...n })); apply(s); };
  const around = (k, px, py, b = s) => { k = clamp(k, min(), max); const o = origin(); const vx = px - o.x; const vy = py - o.y; return { k, x: vx - ((vx - b.x) * k) / b.k, y: vy - ((vy - b.y) * k) / b.k }; };
  const to = (n, ms = 320) => { halt(); const a = { ...s }; const b = { ...limit({ ...s, ...n }) }; halt = tween(0, 1, (t) => put({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t, k: a.k + (b.k - a.k) * t }), { ms }); };
  const zoom = (f, at) => { const r = box.getBoundingClientRect(); to(around(s.k * f, at?.x ?? r.left + r.width / 2, at?.y ?? r.top + r.height / 2)); };
  const offs = [drag(box, {
    start: (e) => { if (pinch || e.target.closest("button,a,[role=slider]")) return false; halt(); from = { ...s }; },
    move: (i) => { if (!pinch && !onDrag?.move(i, s)) put({ x: from.x + i.dx, y: from.y + i.dy }); },
    end: (i) => { if (!pinch && !onDrag?.end(i, s) && Math.hypot(i.vx, i.vy) > .15) to({ x: s.x + i.vx * 180, y: s.y + i.vy * 180 }, 600); },
  })];
  const on = (type, fn, o) => { box.addEventListener(type, fn, o); offs.push(() => box.removeEventListener(type, fn, o)); };
  const two = (t) => ({ x: (t[0].clientX + t[1].clientX) / 2, y: (t[0].clientY + t[1].clientY) / 2, d: Math.hypot(t[0].clientX - t[1].clientX, t[0].clientY - t[1].clientY) });
  on("touchstart", (e) => { if (e.touches.length === 2) { halt(); pinch = { ...two(e.touches), s: { ...s } }; } }, { passive: true });
  on("touchmove", (e) => { if (!pinch || e.touches.length < 2) return; e.preventDefault(); const p = two(e.touches); const n = around((pinch.s.k * p.d) / pinch.d, pinch.x, pinch.y, pinch.s); put({ k: n.k, x: n.x + p.x - pinch.x, y: n.y + p.y - pinch.y }); }, { passive: false });
  on("touchend", (e) => { if (pinch && !e.touches.length) setTimeout(() => { pinch = null; }, 50); });
  on("wheel", (e) => { if (!e.ctrlKey && !wheel(e)) return; e.preventDefault(); halt(); put(around(s.k * Math.exp(-clamp(e.deltaY, -80, 80) * (e.ctrlKey ? .012 : .004)), e.clientX, e.clientY)); }, { passive: false });
  on("dblclick", (e) => { if (e.target.closest("button,a")) return; feel("select"); to(around(s.k > min() * 1.6 ? min() : min() * 2.5, e.clientX, e.clientY)); });
  return { s, put, to, zoom, stop: () => { halt(); offs.forEach((f) => f()); } };
}

/** openViewer(items, index, {from(i), onClose}): the full-screen photo viewer. The picture
    flies out of from(i) and back. Arrows, swipe, pinch, double-tap, wheel, drag down to close. */
export function openViewer(items, start = 0, { from = () => null, onClose } = {}) {
  const dlg = document.createElement("dialog"); const n = items.length; const many = n > 1; const cap = uid("cap");
  dlg.className = "lr-viewer"; dlg.setAttribute("aria-label", "Photo viewer");
  dlg.innerHTML = String(html`<div class="lr-vw-stage" tabindex="0" autofocus role="group" aria-label="Photo" aria-describedby="${cap}"><div class="lr-vw-track">${items.map((_, i) => html`<div class="lr-vw-slide" style="--n:${i}"></div>`)}</div></div>
    ${many && pane(html`<span class="lr-label lr-tab" data-count></span>`, "lr-vw-count")}
    ${pane(html`${ibtn("zoom-in", "Zoom in", { act: "zoom" })}${ibtn("x", "Close", { act: "close" })}`, "lr-vw-tools")}
    ${many && html`${pane(ibtn("chevron-left", "Previous photo", { act: "prev", size: "lg" }), "lr-vw-prev lr-turn")}${pane(ibtn("chevron-right", "Next photo", { act: "next", size: "lg" }), "lr-vw-next lr-turn")}`}
    <div class="lr-vw-foot"><div class="lr-glass lr-vw-cap" id="${cap}"></div>${many && html`<div class="lr-vw-strip lr-scroll" role="group" aria-label="All photos">${items.map((it, i) => html`<button type="button" class="lr-vw-thumb" data-i="${i}" aria-label="Photo ${i + 1}${it.title && `, ${it.title}`}">${shot(it, { alt: "", ar: "1" })}</button>`)}</div>`}</div>`);
  document.body.append(dlg);
  const $ = (q) => dlg.querySelector(q); const stage = $(".lr-vw-stage"); const track = $(".lr-vw-track"); const slides = [...track.children]; const thumbs = [...dlg.querySelectorAll(".lr-vw-thumb")]; const offs = []; const dir = rtl(document.body) ? -1 : 1;
  let at = clamp(start, 0, n - 1); let pos = at; let glide = () => {}; let gone = false; let rove = null;
  const frame = (i = at) => slides[i].firstElementChild;
  const fill = (i) => { const el = slides[i]; if (!el || el.firstElementChild) return; el.innerHTML = String(html`<div class="lr-vw-frame">${shot(items[i], { ar: "auto" })}</div>`); const f = el.firstElementChild; const img = f.querySelector("img"); if (!img) return; const size = () => { if (img.naturalWidth) f.style.setProperty("--a", img.naturalWidth / img.naturalHeight); }; img.loading = "eager"; img.draggable = false; img.onload = size; size(); img.onerror = () => mend(img); };
  const near = () => [0, -1, 1].forEach((d) => fill(at + d));
  const place = (p) => { pos = p; track.style.transform = `translateX(${-p * 100 * dir}%)`; };
  const pz = panzoom(stage, {
    max: 6, origin: () => { const r = stage.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; },
    limit: (q) => { const f = frame(); const w = Math.max(0, (f.offsetWidth * q.k - stage.clientWidth) / 2); const h = Math.max(0, (f.offsetHeight * q.k - stage.clientHeight) / 2); return q.k < 1.001 ? { x: 0, y: 0, k: 1 } : { k: q.k, x: clamp(q.x, -w, w), y: clamp(q.y, -h, h) }; },
    apply: (q) => { frame().style.transform = q.k === 1 ? "" : `translate(${q.x}px,${q.y}px) scale(${q.k})`; const z = q.k > 1; if (stage.hasAttribute("data-zoomed") === z) return; stage.toggleAttribute("data-zoomed", z); const b = $("[data-act=zoom]"); b.innerHTML = String(icon(z ? "zoom-out" : "zoom-in")); b.setAttribute("aria-label", z ? "Zoom out" : "Zoom in"); },
    onDrag: {
      move: ({ dx, dy }, q) => { if (q.k > 1) return false; if (Math.abs(dy) > Math.abs(dx) && pos === at) frame().style.transform = `translateY(${dy}px) scale(${1 - Math.min(.3, Math.abs(dy) / 1200)})`; else { const d = (-dx * dir) / stage.clientWidth; place(at + d * ((at === 0 && d < 0) || (at === n - 1 && d > 0) ? .25 : 1)); } return true; },
      end: ({ dx, dy, vx, vy }, q) => {
        if (q.k > 1) return false;
        if (pos !== at) { const d = (-dx * dir) / stage.clientWidth - vx * dir * .4; go(at + (d > .28 ? 1 : d < -.28 ? -1 : 0)); } else if (Math.abs(dy) > 90 * unit() || Math.abs(vy) > .6) shut(); else { const f = frame(); animate(f, [{ transform: f.style.transform || "none" }, { transform: "none" }], { ms: 300 }); f.style.transform = ""; }
        return true;
      },
    },
  });
  const label = () => {
    const it = items[at]; const box = $(".lr-vw-cap"); box.hidden = !it.title && !it.caption; box.innerHTML = String(html`${it.title && html`<strong class="lr-title" size="sm">${it.title}</strong>`}${it.caption && html`<span class="lr-sub">${it.caption}</span>`}`);
    if (!many) return; $("[data-count]").textContent = `${at + 1} / ${n}`; $("[data-act=prev]").disabled = at === 0; $("[data-act=next]").disabled = at === n - 1;
    thumbs.forEach((b, i) => (i === at ? b.setAttribute("aria-current", "true") : b.removeAttribute("aria-current"))); const b = thumbs[at]; b.parentElement.scrollTo({ left: b.offsetLeft - (b.parentElement.clientWidth - b.offsetWidth) / 2, behavior: still() ? "auto" : "smooth" }); rove?.sync(b);
  };
  const go = (i) => { i = clamp(i, 0, n - 1); if (i !== at) { pz.put({ x: 0, y: 0, k: 1 }); if (Math.abs(i - at) > 1) pos = i - Math.sign(i - at); at = i; near(); label(); feel("select"); announce(`Photo ${at + 1} of ${n}${items[at].title && `: ${items[at].title}`}`); } glide(); glide = tween(pos, at, place, { ms: 420 }); };
  const flight = () => { const src = from(at); const f = frame(); const a = src?.isConnected && src.getBoundingClientRect(); if (!a || !a.width || a.bottom < 0 || a.top > innerHeight) return null; const b = f.getBoundingClientRect(); const s = Math.max(a.width / b.width, a.height / b.height); const r = parseFloat(getComputedStyle(src).borderTopLeftRadius) || 0; return [{ transform: `translate(${a.left + a.width / 2 - b.left - b.width / 2}px,${a.top + a.height / 2 - b.top - b.height / 2}px) scale(${s})`, clipPath: `inset(${Math.max(0, (b.height - a.height / s) / 2)}px ${Math.max(0, (b.width - a.width / s) / 2)}px round ${r / s}px)` }, { transform: "none", clipPath: `inset(0px 0px round ${getComputedStyle(f).borderTopLeftRadius})` }]; };
  async function shut() {
    if (gone) return; gone = true; feel("close"); dlg.setAttribute("data-leaving", ""); const f = frame(); const t = f.style.transform || "none"; f.style.transform = ""; const fly = flight();
    if (!still()) await (fly ? animate(f, [{ transform: t, clipPath: fly[1].clipPath }, fly[0]], { bounce: 0, ms: 300, fill: "forwards" }) : animate(f, [{ opacity: 1, transform: t }, { opacity: 0, transform: "scale(.9)" }], { bounce: 0, ms: 200, fill: "forwards" })).finished.catch(() => {});
    dlg.close();
  }
  /* registered before openModal's own listener, so Escape flies home too */
  dlg.addEventListener("cancel", (e) => { e.preventDefault(); e.stopImmediatePropagation(); shut(); });
  dlg.addEventListener("click", (e) => { const b = e.target.closest("button"); if (!b) { if (!e.target.closest(".lr-vw-frame,.lr-glass.lr-pane,.lr-vw-cap,.lr-vw-strip")) shut(); return; } const act = { close: shut, prev: () => go(at - 1), next: () => go(at + 1), zoom: () => pz.zoom(pz.s.k > 1 ? 1 / pz.s.k : 2.5) }[b.dataset.act]; if (act) act(); else if (b.dataset.i) go(+b.dataset.i); });
  dlg.addEventListener("keydown", (e) => { if (e.defaultPrevented || (far() && e.target !== stage)) return; const k = { ArrowRight: () => go(at + dir), ArrowLeft: () => go(at - dir), Home: () => go(0), End: () => go(n - 1), "+": () => pz.zoom(1.6), "=": () => pz.zoom(1.6), "-": () => pz.zoom(1 / 1.6), 0: () => pz.zoom(1 / pz.s.k) }[e.key]; if (k) { e.preventDefault(); k(); } });
  near(); openModal(dlg, { onClose: () => { offs.forEach((f) => f()); pz.stop(); glide(); dlg.remove(); from(at)?.focus?.({ preventScroll: true }); onClose?.(at); } }); place(at);
  dlg.getAnimations().forEach((a) => a.cancel()); dlg.querySelectorAll(".lr-glass").forEach((el) => offs.push(glass(el)));
  if (many && !far()) offs.push(rove = roving($(".lr-vw-strip"), ".lr-vw-thumb", { axis: "x", loop: false, onMove: (el) => go(+el.dataset.i) }));
  label(); stage.focus({ preventScroll: true });
  if (!still()) { dlg.animate([{ backgroundColor: "transparent", backdropFilter: "blur(0px)" }, {}], { duration: 260, easing: "ease-out" }); animate(frame(), flight() || "pop", { bounce: .12, ms: 460 }); stagger(dlg.querySelectorAll(".lr-pane, .lr-vw-foot"), "pop", { step: 30 }); }
}
