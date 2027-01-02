/* LRDL v10 - the one import.

     <script src="/lrdl/v10/lrdl.js"></script>

   Put it in <head>. It applies saved preferences before first paint, loads the
   core, then loads only the component families whose tags are on the page (and
   any that appear later). Nothing else is needed: no stylesheet, no build. */
(() => {
  if (window.LR) return;
  const VERSION = "10.0.0-alpha.1";
  const self = document.currentScript || document.querySelector('script[src*="v10/lrdl.js"]');
  const base = new URL("./", self.src).href;
  const stamp = new URL(self.src).search; /* ?v=… is carried to every file */
  const root = document.documentElement;
  const head = document.head;

  const css = (path) => new Promise((done) => {
    const link = Object.assign(document.createElement("link"), { rel: "stylesheet", href: base + path + stamp });
    link.onload = link.onerror = done;
    head.append(link);
  });

  /* hide unstyled tags until the page is ready, but never for longer than 3s */
  const veil = Object.assign(document.createElement("style"), { textContent: "html.lr-boot body{visibility:hidden}@layer lr.tokens,lr.base,lr.core,lr.components,lr.a11y;" });
  head.prepend(veil);
  root.classList.add("lr-boot");
  const unveil = () => root.classList.remove("lr-boot");
  setTimeout(unveil, 3000);

  if (!document.querySelector('meta[name="viewport"]')) {
    head.append(Object.assign(document.createElement("meta"), { name: "viewport", content: "width=device-width,initial-scale=1,viewport-fit=cover" }));
  }

  /* preferences, applied before paint. core/prefs.js owns changing them. */
  let saved = {};
  try { saved = JSON.parse(localStorage.getItem("lr-prefs") || "{}"); } catch { /* storage blocked */ }
  const dark = matchMedia("(prefers-color-scheme: dark)").matches;
  const author = root.dataset.theme;
  for (const k of ["palette", "motion", "contrast", "distance", "text", "font", "links", "density", "haptics", "sound", "glass"]) if (saved[k]) root.dataset[k] = saved[k];
  root.dataset.theme = saved.theme || author || (dark ? "dark" : "light");
  root.dataset.themeAuthor = author || "";

  /* a television: nobody reads 16px from a sofa. core/tv.js adds D-pad focus */
  if (!root.dataset.distance && (/\b(TV|SmartTV|Tizen|Web0S|BRAVIA|AFT\w+|CrKey|HbbTV|Roku)\b/i.test(navigator.userAgent) || matchMedia("(pointer: none)").matches && screen.width >= 900)) root.dataset.distance = "far";

  window.LR = { version: VERSION, base, stamp, css, queue: [] };
  const sheets = [css("core/core.css")];
  const core = import(`${base}core/index.js${stamp}`);
  const parsed = new Promise((r) => (document.readyState === "loading" ? document.addEventListener("DOMContentLoaded", r, { once: true }) : r()));
  window.LR.ready = Promise.all([core, parsed, ...sheets])
    .then(([m]) => m.boot())
    .catch((err) => console.error("[LRDL] could not start", err))
    .finally(unveil);
})();
