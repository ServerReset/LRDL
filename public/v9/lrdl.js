/* LRDL v9 "Paperback" - one script import (scaffolding + backend engines + thin wrappers + floating bar).
   <script type="module" src="/lrdl/v9/lrdl.js"></script> */
import { DS } from "./runtime.js";
import { assemble } from "./blocks.js";
import "./engine.js";
import "./anim.js";
import "./resources.js";
import "./backend.js";
import "./scaffold.js";
import "./components.js";
import "./components-nav.js";
import "./components-forms.js";
import "./components-data.js";
import "./components-app.js";
import "./components-extra.js";
import "./components-patterns.js";
import "./components-workflow.js";
import "./components-flair.js";
import "./components-game.js";
import "./components-flows.js";
import "./components-heroes.js";
import "./components-catalog.js";
import "./contrast.js";
import "./bar.js";

DS.ready(() => {
  assemble(document);
  DS.wire(document);
  /* importing lrdl gives every page a minimal settings/accessibility floating bar out of the box */
  if (!document.querySelector("lrdl-bar") && document.body && !document.body.hasAttribute("data-no-bar")) {
    const bar = document.createElement("lrdl-bar");
    bar.setAttribute("no-brand", "");
    bar.setAttribute("no-sections", "");
    bar.setAttribute("no-index", "");
    document.body.appendChild(bar);
  }
  /* the bar reads the page, so it refreshes after assembly */
  document.querySelectorAll("lrdl-bar").forEach((bar) => bar.refresh?.());
  /* automatic base haptics across every button, link pill, tab, and disclosure summary */
  if (!window.__lrdlBaseHaptics) {
    window.__lrdlBaseHaptics = true;
    document.addEventListener("pointerdown", (e) => {
      const target = e.target?.closest?.("button, a.btn, a.pill, [role='tab'], summary, .kb-card, .cal-day");
      if (!target || target.disabled || target.closest("[data-no-haptic], [data-pin], [data-sb], .bar, .bar-panel")) return;
      DS.haptic?.("tap", target);
    }, { passive: true });
  }
});
