/* LRDL — handoff.
 *
 * A one-time setup page (credential drop, device setup, OAuth notice) is a dead
 * end once it has done its job: the person should not have to know to press
 * refresh. This helper watches a small status endpoint and reacts:
 *
 *   DS.handoff({
 *     status: "/bambu/status?t=…",   // GET → {state: "form"|"step"|"done", fp: "…"}
 *     done:   "/household/",         // where to go when state becomes "done"
 *     every:  2000,                  // poll interval (ms)
 *   });
 *
 * Rules:
 *   • reload when the server's state fingerprint changes (a step was answered,
 *     a form became available, …)
 *   • navigate to `done` when the flow completes
 *   • stop polling while the tab is hidden, resume on focus — no background spam
 *   • never reload while the person is typing in a field on the same step
 */
(function () {
  const DS = (window.DS = window.DS || {});

  DS.handoff = function handoff(opts) {
    const status = (opts && opts.status) || null;
    if (!status) return null;
    const every = (opts && opts.every) || 2000;
    const doneUrl = (opts && opts.done) || null;
    let fp = null;
    let timer = null;
    let stopped = false;

    const typing = () => {
      const el = document.activeElement;
      return !!el && /^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName) &&
        (el.type === "password" || el.type === "text" || el.type === "email" ||
         el.type === "number" || el.tagName === "TEXTAREA" || el.tagName === "SELECT") &&
        (el.value || "").length > 0;
    };

    async function tick() {
      if (stopped || document.hidden) return;
      try {
        const r = await fetch(status, { cache: "no-store", credentials: "same-origin" });
        if (!r.ok) return;
        const d = await r.json();
        if (d.state === "done") {
          stopped = true;
          if (doneUrl) window.location.assign(doneUrl);
          else window.location.reload();
          return;
        }
        if (fp === null) { fp = d.fp; return; }
        if (d.fp && d.fp !== fp && !typing()) window.location.reload();
      } catch (_) { /* offline or page moved on — keep quiet, keep polling */ }
    }

    function start() {
      if (timer || stopped) return;
      timer = setInterval(tick, every);
      tick();
    }
    function pause() {
      if (timer) { clearInterval(timer); timer = null; }
    }

    document.addEventListener("visibilitychange", () => (document.hidden ? pause() : start()));
    start();
    return { stop() { stopped = true; pause(); }, tick };
  };
})();
