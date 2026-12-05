/* Live data for the public site: the chart cards and the integration cards.
   Reads /test/data/live.json (written by tools/site-data.py: real HA history +
   the phone's media session) and /api/now (the household summary). No keys,
   no personal names, no addresses in the page. */
(function () {
  const $ = (s, r) => (r || document).querySelector(s);
  const set = (el, sel, txt) => { const n = $(sel, el); if (n && txt != null && txt !== "") n.textContent = txt; };
  const num = (v) => { const n = Number(v); return Number.isFinite(n) ? n : 0; };

  function fmt(v, unit) {
    if (unit === "kW") return (v / 1000).toFixed(1) + " kW";
    if (unit === "%") return Math.round(v) + "%";
    if (unit === "W") return Math.round(v) + " W";
    return Math.round(v) + (unit ? " " + unit : "");
  }

  function chart(el, series, unit, label) {
    const vals = (series || []).map(num).filter((n) => Number.isFinite(n));
    if (!vals.length) return;
    const body = $("[data-chart-body]", el);
    if (!body) return;
    const kind = el.dataset.kind || "bars";
    // measure the slot, not the page: the line is redrawn at this width, so a
    // resize changes its resolution instead of stretching one drawing
    const w = Math.max(140, Math.round(body.clientWidth || 0));
    if (kind === "line") body.innerHTML = UI.spark({ values: vals, label, width: w, height: 64 });
    else if (kind === "donut") body.innerHTML = UI.donut({ value: vals[vals.length - 1], max: 100, label, unit: "%" });
    else body.innerHTML = UI.bars({ values: vals, label });
    set(el, "[data-chart-value]", fmt(vals[vals.length - 1], unit));
    el.__series = vals;
    el.__unit = unit;
    el.__label = label;
    el.classList.add("is-live");
    watchChart(el, body);
  }

  // redraw when the card changes width (the grid reflows, the dock dodges)
  function watchChart(el, body) {
    if (body.__ro || !("ResizeObserver" in window)) return;
    let t = 0, last = Math.round(body.clientWidth || 0);
    const ro = new ResizeObserver(() => {
      const w = Math.round(body.clientWidth || 0);
      if (Math.abs(w - last) < 3) return;
      last = w;
      clearTimeout(t);
      t = setTimeout(() => { if (el.__series) chart(el, el.__series, el.__unit, el.__label); }, 90);
    });
    ro.observe(body);
    body.__ro = ro;
  }

  function state(el, text, live) {
    set(el, "[data-int-state]", text);
    el.classList.toggle("is-live", !!live);
    el.classList.toggle("is-idle", !live);
  }

  function musicCard(el, m) {
    if (!el) return;
    if (m && m.title) {
      set(el, ".int-service", m.service || "Now playing");
      set(el, "[data-int-value]", m.playing ? "Playing" : "Paused");
      set(el, "[data-int-title]", m.title);
      set(el, "[data-int-detail]", [m.artist, m.service].filter(Boolean).join(" · "));
      state(el, m.playing ? "live" : "paused", m.playing);
    } else {
      set(el, "[data-int-value]", "—");
      set(el, "[data-int-title]", "Nothing playing");
      set(el, "[data-int-detail]", "Open YouTube Music");
      state(el, "idle", false);
    }
  }

  function rowCard(el, row, fallbackTitle) {
    if (!el) return;
    if (!row) { state(el, "offline", false); set(el, "[data-int-value]", "—"); return; }
    set(el, "[data-int-value]", row.value || "—");
    set(el, "[data-int-title]", fallbackTitle || row.state || "");
    set(el, "[data-int-detail]", row.detail || "");
    state(el, row.state || "live", true);
  }

  async function load() {
    let live = null, now = null;
    try { live = await (await fetch("/test/data/live.json?t=" + Date.now(), { cache: "no-store" })).json(); } catch (_) {}
    try { now = await (await fetch("/api/now?t=" + Date.now(), { cache: "no-store" })).json(); } catch (_) {}

    const charts = (live && live.charts) || {};
    document.querySelectorAll("[data-chart]").forEach((el) => {
      const key = el.dataset.chart;
      chart(el, charts[key], el.dataset.unit || "", el.dataset.label || "");
    });

    musicCard($('[data-int="music"]'), live && live.music);
    const rows = (now && now.rows) || [];
    const by = (kind) => rows.find((r) => r.kind === kind);
    rowCard($('[data-int="car"]'), by("car"));
    rowCard($('[data-int="power"]'), by("power"), "Home now");
    rowCard($('[data-int="battery"]'), by("battery"));
    rowCard($('[data-int="printer"]'), by("printer"));
  }

  let t = 0;
  function start() {
    clearInterval(t);
    load();
    t = setInterval(load, 60000);
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", start);
  else start();
  document.addEventListener("visibilitychange", () => { if (!document.hidden) load(); });
})();
