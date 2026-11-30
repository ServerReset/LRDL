/* LRDL — toast.
 *
 * Messages belong at the bottom of the screen, floating over the page, not
 * inline as a block that pushes the form around. One API:
 *
 *   DS.toast("Saved");                         // info
 *   DS.toast({ msg: "Wrong code", kind: "bad" });
 *   DS.toast({ msg: "Printer connected", kind: "good", ms: 5000 });
 *
 * Behaviour: bottom-centre, ink card with the sticker shadow, slides up from
 * off-screen, stacks upward, auto-dismisses, tap to dismiss, pauses its timer
 * while the pointer is over it, and respects prefers-reduced-motion.
 */
(function () {
  const DS = (window.DS = window.DS || {});
  const CSS = `
  #lrdl-toasts{position:fixed;left:50%;bottom:calc(18px + env(safe-area-inset-bottom,0px));
    transform:translateX(-50%);display:flex;flex-direction:column;gap:8px;z-index:9999;
    width:max-content;max-width:min(92vw,30rem);pointer-events:none}
  .lrdl-toast{pointer-events:auto;display:flex;align-items:center;gap:10px;
    font:600 14px/1.35 var(--sans,"Roboto Flex",system-ui,sans-serif);
    background:var(--ink,#15130f);color:var(--paper,#fbf6ec);
    border:2px solid var(--ink,#15130f);border-radius:999px;padding:12px 18px;
    box-shadow:5px 5px 0 rgba(21,19,15,.25);
    transform:translateY(140%);opacity:0;
    transition:transform .42s var(--spring,cubic-bezier(.34,1.56,.64,1)),opacity .25s}
  .lrdl-toast.in{transform:translateY(0);opacity:1}
  .lrdl-toast.good{background:var(--mint,#8fe3b1);color:#15130f;border-color:#15130f}
  .lrdl-toast.bad{background:var(--rust,#e2552b);color:#fff;border-color:#15130f}
  .lrdl-toast .glyph{font-size:15px;line-height:1}
  @media (prefers-reduced-motion: reduce){
    .lrdl-toast{transition:opacity .2s;transform:none}
  }`;

  function ensure() {
    let host = document.getElementById("lrdl-toasts");
    if (!host) {
      if (!document.getElementById("lrdl-toast-css")) {
        const s = document.createElement("style");
        s.id = "lrdl-toast-css";
        s.textContent = CSS;
        document.head.appendChild(s);
      }
      host = document.createElement("div");
      host.id = "lrdl-toasts";
      host.setAttribute("role", "status");
      host.setAttribute("aria-live", "polite");
      document.body.appendChild(host);
    }
    return host;
  }

  DS.toast = function toast(input) {
    const opts = typeof input === "string" ? { msg: input } : (input || {});
    const kind = opts.kind || "info";
    const ms = opts.ms == null ? (kind === "bad" ? 7000 : 4500) : opts.ms;
    const host = ensure();

    const el = document.createElement("div");
    el.className = "lrdl-toast " + kind;
    const glyph = kind === "good" ? "\u2713" : kind === "bad" ? "\u26A0" : "\u2022";
    el.innerHTML = '<span class="glyph">' + glyph + "</span>";
    el.appendChild(document.createTextNode(opts.msg || ""));

    host.appendChild(el);
    requestAnimationFrame(() => el.classList.add("in"));

    let timer = null;
    let left = ms;
    let startedAt = Date.now();

    function dismiss() {
      el.classList.remove("in");
      setTimeout(() => el.remove(), 420);
    }
    function start() {
      startedAt = Date.now();
      timer = setTimeout(dismiss, left);
    }
    function pause() {
      if (!timer) return;
      clearTimeout(timer);
      timer = null;
      left -= Date.now() - startedAt;
    }

    el.addEventListener("click", dismiss);
    el.addEventListener("pointerenter", pause);
    el.addEventListener("pointerleave", () => { if (!timer && left > 0) start(); });
    if (ms > 0) start();
    return { dismiss };
  };
})();
