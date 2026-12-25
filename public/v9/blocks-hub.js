/* LRDL v9 — Unified Hub Switcher & Component Consolidator.
   Collapses fragmented Data, Dev/Geo, and Workbench/Lab viewers into three
   clean, tabbed, single-line super-components while keeping every legacy
   name working seamlessly:
     - data-viewer   (version="sheet|json|hex|archive")
     - dev-studio    (version="code|diagram|map|font")
     - design-lab    (version="workbench|palette|motion")
   Also adds smooth category filtering for the #playground tool deck. */

import { register, blocks } from "./blocks.js";
import { DS } from "./runtime.js";
import { esc, uid } from "./helpers.js";

function renderHub({ label, tabs, defaultTab = "", extraHtml = "" }) {
  const id = uid("hub");
  const firstId = tabs.find((t) => t.id === defaultTab)?.id || tabs[0]?.id || "";
  const tabBtns = tabs.map((t) => {
    const active = t.id === firstId;
    return `<button type="button" class="hub-tab" role="tab" id="${id}-t-${esc(t.id)}" data-hub-tab="${esc(t.id)}" aria-selected="${active}" aria-controls="${id}-p-${esc(t.id)}" tabindex="${active ? 0 : -1}">${esc(t.label)}</button>`;
  }).join("");
  const panes = tabs.map((t) => {
    const active = t.id === firstId;
    return `<div class="hub-pane" role="tabpanel" id="${id}-p-${esc(t.id)}" data-hub-pane="${esc(t.id)}" aria-labelledby="${id}-t-${esc(t.id)}"${active ? "" : " hidden"}>${t.html}</div>`;
  }).join("");
  return `<section class="hub" data-hub aria-label="${esc(label)}">`
    + `<div class="hub-bar">`
    + `<div class="hub-tabs" role="tablist" aria-label="${esc(label)} views">${tabBtns}</div>`
    + `<div class="hub-meta">${extraHtml}<span class="hub-kicker" data-hub-count>1 / ${tabs.length}</span></div>`
    + `</div>`
    + `<div class="hub-stage">${panes}</div>`
    + `</section>`;
}

const callBlock = (name, o = {}) => {
  const fn = blocks[name];
  return typeof fn === "function" ? fn(o, "", []) : "";
};

const hubBlocks = {
  "data-viewer": (o = {}) => {
    const v = String(o.version || o.variant || "sheet").toLowerCase();
    const tabs = [
      {
        id: "sheet",
        label: "Spreadsheet",
        html: callBlock("spreadsheet", {
          title: o["sheet-title"] || "Print Run Budget",
          csv: o.csv || "Item,Qty,Unit,Total\\nCream Paper,120,4.5,=B1*C1\\nSoy Ink,40,18,=B2*C2\\nThread Binding,60,9,=B3*C3",
        }),
      },
      {
        id: "json",
        label: "JSON Tree",
        html: callBlock("json-viewer", {
          title: o["json-title"] || "LRDL Manifest",
          data: o.data || '{"name":"LRDL","version":9,"codename":"Paperback","zeroCDN":true,"palettes":10,"unified":["media","data-viewer","dev-studio","design-lab"]}',
        }),
      },
      {
        id: "hex",
        label: "Hex / Binary",
        html: callBlock("hex-viewer", {
          title: o["hex-title"] || "Binary Payload Inspector",
          text: o.text || "LRDL v9 Paperback — click any byte to inspect uint8, uint16, uint32 & binary!",
        }),
      },
      {
        id: "archive",
        label: "ZIP Archive",
        html: callBlock("archive-viewer", {
          demo: o.demo || "lrdl",
          title: o["archive-title"] || "LRDL v9 Release Bundle (.zip)",
        }),
      },
    ];
    return renderHub({ label: o.title || "Data Viewer", tabs, defaultTab: v });
  },

  "dev-studio": (o = {}) => {
    const v = String(o.version || o.variant || "code").toLowerCase();
    const tabs = [
      {
        id: "code",
        label: "Code Studio",
        html: callBlock("code-studio", {
          title: o["code-title"] || "HTML Playground",
          lang: o.lang || "html",
          run: "true",
          code: o.code || `<style>\n  body {\n    font-family: system-ui;\n    padding: 24px;\n    display: grid;\n    place-items: center;\n  }\n  button {\n    padding: 12px 24px;\n    border-radius: 99px;\n    border: 2px solid #111;\n    background: #ffc83d;\n    font-weight: 800;\n    cursor: pointer;\n  }\n</style>\n<button onclick="this.textContent='Clicked!'">\n  Run interactive preview\n</button>`,
        }),
      },
      {
        id: "diagram",
        label: "Diagram",
        html: callBlock("diagram-viewer", {
          title: o["diagram-title"] || "LRDL Pipeline",
          edges: o.edges || "LDL Text->Parser,Parser->AST,AST->411 Blocks,411 Blocks->HTML,HTML->Runtime Wirers,Runtime Wirers->Floating Bar",
        }),
      },
      {
        id: "map",
        label: "GeoJSON Map",
        html: callBlock("geojson-map", {
          title: o["map-title"] || "Global Edge Nodes",
          points: o.points || "San Francisco|37.77|-122.42,New York|40.71|-74.01,London|51.51|-0.13,Tokyo|35.68|139.65,Sydney|-33.87|151.21",
        }),
      },
      {
        id: "font",
        label: "Font Studio",
        html: callBlock("font-studio", {
          title: o["font-title"] || "Typography Playground — Drop any .woff2 / .ttf / .otf",
          sample: o.sample || "Sphinx of black quartz, judge my vow.",
        }),
      },
    ];
    return renderHub({ label: o.title || "Developer & Design Studio", tabs, defaultTab: v });
  },

  "design-lab": (o = {}) => {
    const v = String(o.version || o.variant || "workbench").toLowerCase();
    const tabs = [
      {
        id: "workbench",
        label: "File Workbench",
        html: callBlock("file-workbench", {
          title: o["wb-title"] || "Universal File Workbench — Drop any file or launch a sample",
        }),
      },
      {
        id: "palette",
        label: "Palette Contrast",
        html: callBlock("palette-studio", {
          title: o["palette-title"] || "10-Palette Contrast Studio (Live WCAG Ratios)",
        }),
      },
      {
        id: "motion",
        label: "Motion Lab",
        html: callBlock("motion-studio", {
          title: o["motion-title"] || "Spring & Easing Lab",
        }),
      },
    ];
    const cmdHtml = callBlock("command-palette", { shortcut: o.shortcut || "k" });
    return renderHub({ label: o.title || "Workbench & Design Lab", tabs, defaultTab: v, extraHtml: cmdHtml });
  },
};

register(hubBlocks, { override: true });

DS.addWirer((root) => {
  if (!root?.querySelectorAll) return;

  /* Wire unified hub tab switchers with haptics and keyboard support */
  root.querySelectorAll("[data-hub]").forEach((hub) => {
    if (hub.__hub) return;
    hub.__hub = true;
    const tabs = [...hub.querySelectorAll("[data-hub-tab]")];
    const panes = [...hub.querySelectorAll("[data-hub-pane]")];
    const countEl = hub.querySelector("[data-hub-count]");
    const activate = (id, focusTab = false) => {
      let idx = 0;
      tabs.forEach((t, i) => {
        const on = t.dataset.hubTab === id;
        if (on) idx = i;
        t.setAttribute("aria-selected", String(on));
        t.tabIndex = on ? 0 : -1;
        if (on && focusTab) t.focus();
      });
      panes.forEach((p) => { p.hidden = p.dataset.hubPane !== id; });
      if (countEl) countEl.textContent = `${idx + 1} / ${tabs.length}`;
      if (focusTab) DS.haptic?.("select", tabs[idx]);
      requestAnimationFrame(() => dispatchEvent(new Event("resize")));
    };
    tabs.forEach((t, i) => {
      t.addEventListener("click", () => activate(t.dataset.hubTab));
      t.addEventListener("keydown", (e) => {
        if (e.key === "ArrowRight") { e.preventDefault(); activate(tabs[(i + 1) % tabs.length].dataset.hubTab, true); }
        else if (e.key === "ArrowLeft") { e.preventDefault(); activate(tabs[(i - 1 + tabs.length) % tabs.length].dataset.hubTab, true); }
        else if (e.key === "Home") { e.preventDefault(); activate(tabs[0].dataset.hubTab, true); }
        else if (e.key === "End") { e.preventDefault(); activate(tabs[tabs.length - 1].dataset.hubTab, true); }
      });
    });
  });

  /* Wire #playground category filter bar */
  root.querySelectorAll("[data-play-filter]").forEach((bar) => {
    if (bar.__pf) return;
    bar.__pf = true;
    const grid = bar.closest("section")?.querySelector(".play-grid");
    if (!grid) return;
    const btns = [...bar.querySelectorAll("[data-pf]")];
    const countEl = bar.querySelector("[data-pf-count]");
    if (countEl && !countEl.hasAttribute("aria-live")) countEl.setAttribute("aria-live", "polite");
    const CAT = {
      focus: new Set(["pomodoro", "habit", "soundboard", "quicktasks", "breathe"]),
      fun: new Set(["scratch", "dice", "celebrate", "mood"]),
      utils: new Set(["stopwatch", "ratio", "passgen"]),
    };
    let didInit = false;
    const apply = (cat, focusBtn = false) => {
      btns.forEach((b) => {
        const on = b.dataset.pf === cat;
        b.setAttribute("aria-selected", String(on));
        b.tabIndex = on ? 0 : -1;
        if (on && focusBtn) b.focus();
      });
      let shown = 0;
      [...grid.children].forEach((child) => {
        const card = child.matches("[data-play]") ? child : child.querySelector("[data-play]");
        const kind = card?.dataset.play || "";
        const ok = cat === "all" || (CAT[cat]?.has(kind) ?? false);
        const wasHidden = child.hidden;
        child.hidden = !ok;
        if (ok) {
          shown++;
          if (didInit && wasHidden) DS.motion?.pop?.(child);
        }
      });
      if (countEl) countEl.textContent = `${shown} tool${shown === 1 ? "" : "s"}`;
      didInit = true;
    };
    btns.forEach((b, i) => {
      b.addEventListener("click", () => apply(b.dataset.pf));
      b.addEventListener("keydown", (e) => {
        if (e.key === "ArrowRight") { e.preventDefault(); apply(btns[(i + 1) % btns.length].dataset.pf, true); DS.haptic?.("select", btns[(i + 1) % btns.length]); }
        else if (e.key === "ArrowLeft") { e.preventDefault(); apply(btns[(i - 1 + btns.length) % btns.length].dataset.pf, true); DS.haptic?.("select", btns[(i - 1 + btns.length) % btns.length]); }
        else if (e.key === "Home") { e.preventDefault(); apply(btns[0].dataset.pf, true); DS.haptic?.("select", btns[0]); }
        else if (e.key === "End") { e.preventDefault(); apply(btns[btns.length - 1].dataset.pf, true); DS.haptic?.("select", btns[btns.length - 1]); }
      });
    });
    apply("all");
  });
});
