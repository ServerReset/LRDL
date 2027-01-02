/* Builds the gallery from demo/<family>.js, one family at a time as you reach it. */
import { GALLERY } from "./manifest.js";
import { longer } from "./torture.js";
const LR = await window.LR.ready.then(() => window.LR);
const { html, icon, glass, copy, toast, make } = LR;
const host = document.getElementById("gallery");
const root = document.documentElement;
const fams = await Promise.all(GALLERY.map(async (id) => ({ id, ...(await import(`./${id}.js${LR.stamp}`).catch(() => ({}))).default })));
const ready = fams.filter((f) => f.demos);

const bench = Object.assign(document.createElement("div"), { id: "bench" });
bench.innerHTML = String(html`<div class="g-bench"><label>Width <input type="range" min="240" max="1180" step="10" value="1180"><output>full</output></label><button class="lr-chip" data-k="long" aria-pressed="false">Long text</button><button class="lr-chip" data-k="rtl" aria-pressed="false">Right to left</button><button class="lr-chip" data-k="big" aria-pressed="false">Big type</button><button class="lr-chip" data-k="dark" aria-pressed="${root.dataset.theme === "dark"}">Dark</button></div>`);
host.append(bench); glass(bench.firstChild);
let long = false;
bench.addEventListener("input", (e) => { const v = +e.target.value; const full = v >= 1180; root.toggleAttribute("data-squeeze", !full); root.style.setProperty("--squeeze", `${v}px`); bench.querySelector("output").textContent = full ? "full" : `${v}px`; });
bench.addEventListener("click", (e) => {
  const b = e.target.closest("[data-k]"); if (!b) return; const on = b.getAttribute("aria-pressed") !== "true"; b.setAttribute("aria-pressed", on);
  if (b.dataset.k === "rtl") root.dir = on ? "rtl" : "ltr";
  if (b.dataset.k === "big") LR.prefs.set("text", on ? "xl" : "md");
  if (b.dataset.k === "dark") LR.prefs.set("theme", on ? "dark" : "light");
  if (b.dataset.k === "long") { long = on; document.querySelectorAll(".g-family[data-built]").forEach((s) => fill(s)); }
});

const fill = (section) => {
  const fam = ready.find((f) => f.id === section.id); section.dataset.built = "";
  section.querySelectorAll(".g-stage").forEach((stage, i) => { const t = document.createElement("template"); t.innerHTML = fam.demos[i].html; if (long) longer(t.content); stage.replaceChildren(t.content); });
};
for (const fam of ready) {
  const s = make("section", { title: fam.title, lead: fam.lead, icon: fam.icon, nav: fam.title });
  s.id = fam.id; s.className = "g-family";
  const grid = document.createElement("div"); grid.className = "g-demos";
  grid.innerHTML = fam.demos.map((d) => String(html`<article class="g-demo" ${d.wide ? html`data-wide` : ""}><h3 class="lr-label">${d.title}</h3><div class="g-stage"></div><button type="button" class="g-code" title="Copy" data-feel="none">${d.html.trim()}${icon("copy")}</button></article>`)).join("");
  s.append(grid); host.append(s);
}
document.addEventListener("click", async (e) => { const b = e.target.closest(".g-code"); if (!b) return; b.toggleAttribute("data-open"); if (b.hasAttribute("data-open") && await copy(b.textContent)) toast({ text: "Copied", tone: "mint", ms: 1400 }); });
const io = new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) { io.unobserve(e.target); fill(e.target); } }), { rootMargin: "1200px" });
host.querySelectorAll(".g-family").forEach((s) => io.observe(s));
root.dataset.gallery = "";
if (location.hash) document.querySelector(location.hash)?.scrollIntoView();
