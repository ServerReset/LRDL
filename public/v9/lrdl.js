/* LRDL v9 "Paperback" - one script import.
   <script type="module" src="/lrdl/v9/lrdl.js"></script> */
import { DS } from "./runtime.js";
import { assemble } from "./blocks.js";
import "./blocks-design.js";
import "./blocks-3d.js";
import "./blocks-pdf.js";
import "./blocks-media.js";
import "./blocks-data.js";
import "./blocks-dev.js";
import "./blocks-workbench.js";
import "./blocks-play.js";
import "./blocks-hub.js";
import "./bar.js";

DS.ready(() => {
  assemble(document);
  DS.wire(document);
  /* the bar reads the page, so it refreshes after the blocks exist */
  document.querySelectorAll("lrdl-bar").forEach((bar) => bar.refresh?.());
});
