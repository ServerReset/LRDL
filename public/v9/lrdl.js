/* LRDL v9 "Paperback" - single-line Layer 3 JS import.
   <script type="module" src="/lrdl/v9/lrdl.js"></script> */

/* Layer 1: Shared service engines */
import { DS } from "./runtime.js";
import { assemble } from "./blocks.js";
import "./engine.js";
import "./anim.js";
import "./resources.js";
import "./backend.js";
import "./scaffold.js";
import "./standards.js";

/* Layer 2: Thin component wrappers */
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

/* Layer 3: Contrast guard, floating bar & single-line public API */
import "./contrast.js";
import "./bar.js";
import "./layers.js";

DS.ready(() => {
  assemble(document);
  DS.wire(document);
  /* Populate section heading icons from the same single-source glyph map as the floating bar */
  if (typeof DS.glyphFor === "function") {
    document.querySelectorAll("[data-sec-ico]").forEach((el) => {
      if (!el.firstChild) el.innerHTML = DS.glyphFor(el.dataset.secIco || "");
    });
  }
  /* Layer 3 default: importing lrdl gives every page a minimal settings/accessibility floating bar out of the box */
  if (!document.querySelector("lrdl-bar") && document.body && !document.body.hasAttribute("data-no-bar")) {
    const bar = document.createElement("lrdl-bar");
    bar.setAttribute("no-brand", "");
    bar.setAttribute("no-sections", "");
    bar.setAttribute("no-index", "");
    document.body.appendChild(bar);
  }
  /* the bar reads the page, so it refreshes after assembly */
  document.querySelectorAll("lrdl-bar").forEach((bar) => bar.refresh?.());
});
