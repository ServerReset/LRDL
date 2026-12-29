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
import "./bar.js";

DS.ready(() => {
  assemble(document);
  DS.wire(document);
  /* the bar reads the page, so it refreshes after assembly */
  document.querySelectorAll("lrdl-bar").forEach((bar) => bar.refresh?.());
});
