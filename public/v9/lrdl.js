/* LRDL v9 "Paperback" - one script import.
   <script type="module" src="/lrdl/v9/lrdl.js"></script> */
import { DS } from "./runtime.js";
import { assemble } from "./blocks.js";
import "./v9-media.js";
import "./v9-tools.js";
import "./bar.js";

DS.ready(() => {
  assemble(document);
  DS.wire(document);
  /* the bar reads the page, so it refreshes after the blocks exist */
  document.querySelectorAll("lrdl-bar").forEach((bar) => bar.refresh?.());
});
