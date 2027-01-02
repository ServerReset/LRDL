/* v9 bar test: morph (<1024) and left push sidebar (>=1024), TOC, settings.
   Real headless Chrome over raw CDP (Node 22, no dependencies).
   node tests/v9bar.js */
const fs = require("fs");
const path = require("path");
const http = require("http");
const { spawn } = require("child_process");

const PUBLIC_DIR = path.resolve(__dirname, "../public");
const MIME = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "application/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".woff2": "font/woff2",
};

function startServerIfNeeded() {
  if (process.env.URL) return Promise.resolve({ url: process.env.URL, server: null });
  return new Promise((resolve) => {
    const handler = (req, res) => {
      const urlPath = decodeURIComponent((req.url || "/").split("?")[0]);
      let filePath = path.join(PUBLIC_DIR, urlPath);
      if (fs.existsSync(filePath) && fs.statSync(filePath).isDirectory()) {
        filePath = path.join(filePath, "index.html");
      }
      if (!filePath.startsWith(PUBLIC_DIR) || !fs.existsSync(filePath)) {
        res.writeHead(404);
        res.end("Not found");
        return;
      }
      const ext = path.extname(filePath).toLowerCase();
      res.writeHead(200, { "Content-Type": MIME[ext] || "application/octet-stream" });
      fs.createReadStream(filePath).pipe(res);
    };
    const srv = http.createServer(handler);
    srv.listen(8765, "127.0.0.1", () => {
      resolve({ server: srv, url: "http://127.0.0.1:8765/v9/index.html" });
    });
    srv.on("error", (err) => {
      if (err.code === "EADDRINUSE") {
        resolve({ server: null, url: "http://127.0.0.1:8765/v9/index.html" });
      } else {
        const alt = http.createServer(handler);
        alt.listen(0, "127.0.0.1", () => {
          resolve({ server: alt, url: `http://127.0.0.1:${alt.address().port}/v9/index.html` });
        });
      }
    });
  });
}

const PORT = 9300 + Math.floor(Math.random() * 500);
const chrome = spawn("google-chrome", ["--headless=new", "--disable-gpu", "--no-sandbox", "--hide-scrollbars",
  `--remote-debugging-port=${PORT}`, "--remote-allow-origins=*", `--user-data-dir=/tmp/v9bar-${Date.now()}`, "about:blank"], { stdio: "ignore" });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let fails = 0;
const P = (n, ok, d) => { if (!ok) fails++; console.log(`${ok ? "PASS" : "FAIL"} ${n}${ok ? "" : "  " + JSON.stringify(d)}`); };

let serverInstance = null;

(async () => {
  const { server, url: URL_ } = await startServerIfNeeded();
  serverInstance = server;
  let list;
  for (let i = 0; i < 30; i++) { try { list = await (await fetch(`http://127.0.0.1:${PORT}/json/list`)).json(); if (list[0]) break; } catch { /* retry */ } await sleep(300); }
  const ws = new WebSocket(list.find((t) => t.type === "page").webSocketDebuggerUrl);
  await new Promise((r) => (ws.onopen = r));
  let id = 0; const pend = new Map(); const errs = [];
  ws.onmessage = (m) => { const d = JSON.parse(m.data); if (d.id && pend.has(d.id)) { pend.get(d.id)(d); pend.delete(d.id); } else if (d.method === "Runtime.exceptionThrown") errs.push(d.params.exceptionDetails.exception?.description || d.params.exceptionDetails.text); };
  const send = (method, params = {}) => new Promise((r) => { const i = ++id; pend.set(i, r); ws.send(JSON.stringify({ id: i, method, params })); });
  const ev = async (e) => { const r = await send("Runtime.evaluate", { expression: e, returnByValue: true, awaitPromise: true }); return r.result?.result?.value; };
  await send("Runtime.enable"); await send("Page.enable");
  const load = async (w, h) => {
    await send("Emulation.setDeviceMetricsOverride", { width: w, height: h, deviceScaleFactor: 1, mobile: w < 760 });
    await send("Page.navigate", { url: URL_ });
    await sleep(1500);
    await ev("localStorage.clear(); 1");
    await send("Page.reload"); await sleep(1500);
  };
  const R = (sel) => `(()=>{const r=document.querySelector(${JSON.stringify(sel)}).getBoundingClientRect();return {l:r.left,t:r.top,w:r.width,h:r.height,r:r.right,b:r.bottom}})()`;

  /* ── phone ── */
  await load(390, 780);
  P("assembled, no stray ldl script", await ev(`document.querySelectorAll('script[type="text/ldl"]').length===0`));
  P("bar on bottom at phone width", await ev(`document.querySelector('.bar').dataset.edge==='bottom'`));
  const pill = await ev(R(".bar"));
  const mid = await ev(`new Promise((resolve) => {
    const bar = document.querySelector('.bar');
    const pillH = bar.getBoundingClientRect().height;
    let best = null;
    const t0 = performance.now();
    document.querySelector('[data-bar-contents]').click();
    const tick = () => {
      const r = bar.getBoundingClientRect();
      const box = { l: r.left, t: r.top, w: r.width, h: r.height, r: r.right, b: r.bottom };
      if (!best && box.h > pillH + 4 && box.h < 679) best = box;
      if (best || performance.now() - t0 > 650) return resolve(best || box);
      requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  })`);
  await sleep(700);
  const open = await ev(R(".bar"));
  P("morph animates (mid-flight size between pill and panel)", mid.h > pill.h && mid.h < open.h && mid.w >= pill.w, { pill, mid, open });
  P("bar itself grew into the panel", open.h > pill.h + 100 && open.w >= pill.w, { pill, open });
  P("panel lives inside the bar", await ev(`!!document.querySelector('.bar .bar-panel')`));
  P("no second card", await ev(`document.querySelectorAll('.bar-card').length===0`));
  P("expanded bar stays on screen", open.l >= 0 && open.r <= 390 && open.b <= 780 && open.t >= 0, open);
  P("contents lists sections with read times", await ev(`document.querySelectorAll('.bar-list > li').length>=5 && !!document.querySelector('.bar-list .bar-m')`));
  P("nested headings listed", await ev(`document.querySelectorAll('.bar-list .bar-sub').length>=3`));
  await ev(`const i=document.querySelector('.bar-search-input'); i.value='motion'; i.dispatchEvent(new Event('input')); 1`);
  await sleep(100);
  const filtered = await ev(`({n:document.querySelectorAll('.bar-list > li').length, mark:!!document.querySelector('.bar-list mark')})`);
  P("filter narrows and highlights", filtered.n >= 1 && filtered.n < 6 && filtered.mark, filtered);
  await ev(`const i=document.querySelector('.bar-search-input'); i.value=''; i.dispatchEvent(new Event('input')); 1`);
  await ev(`document.querySelector('[data-pane-tab="settings"]').click(); 1`);
  await sleep(500);
  P("settings pane shown, same surface", await ev(`document.querySelector('[data-pane="settings"]').getAttribute('aria-hidden')==='false' && document.querySelector('[data-pane="contents"]').getAttribute('aria-hidden')==='true' && document.querySelector('.bar').classList.contains('is-expanded')`));
  P("accessibility merged into settings", await ev(`['textSize','leading','measure','contrast','invert','links','focus','motion','palette','grain'].every(s=>document.querySelector('[data-set="'+s+'"]'))`));
  await ev(`document.querySelector('[data-set="palette"] [data-chip="arcade"]').click(); document.querySelector('[data-set="textSize"] [data-chip="lg"]').click(); document.querySelector('[data-set="contrast"] [data-chip="more"]').click(); 1`);
  const st = await ev(`({p:document.documentElement.dataset.palette,t:document.documentElement.dataset.textSize,c:document.documentElement.dataset.contrast,fs:getComputedStyle(document.body).fontSize})`);
  P("settings apply to html", st.p === "arcade" && st.t === "lg" && st.c === "more" && parseFloat(st.fs) > 19.5, st);
  await ev(`document.querySelector('[data-bar-reset]').click(); 1`);
  const rs = await ev(`({p:document.documentElement.dataset.palette||null,t:document.documentElement.dataset.textSize||null,c:document.documentElement.dataset.contrast||null})`);
  P("reset clears every attribute", !rs.p && !rs.t && !rs.c, rs);
  await ev(`document.querySelector('[data-bar-close]').click(); 1`);
  await sleep(600);
  await ev(`document.querySelector('lrdl-bar')?.clearTray?.(); 1`);
  await sleep(360);
  const back = await ev(R(".bar"));
  P("shrinks back into the pill", Math.abs(back.h - pill.h) < 3 && Math.abs(back.w - pill.w) < 3, { pill, back });
  P("opener focus restored", await ev(`String(document.activeElement===document.querySelector('[data-bar-contents]')||document.activeElement.outerHTML.slice(0,80))`).then(v=>v==='true'));
  await ev(`document.querySelector('[data-bar-settings]').click(); 1`);
  await sleep(700);
  await ev(`document.dispatchEvent(new KeyboardEvent('keydown',{key:'Escape',bubbles:true})); 1`);
  await sleep(700);
  P("escape closes", await ev(`!document.querySelector('.bar').classList.contains('is-expanded')`));

  /* ── desktop ── */
  await load(1440, 900);
  P("bar on bottom by default at desktop width", await ev(`document.querySelector('.bar').dataset.edge==='bottom'`));
  P("curved rainbow progress bar present", await ev(`!!document.querySelector('.bar .bar-rainbow [data-bar-rainbow]')`));
  const x0 = await ev(R(".wrap"));
  const bar0 = await ev(R(".bar"));
  await ev(`document.querySelector('[data-bar-contents]').click(); 1`);
  await sleep(900);
  const side = await ev(R(".bar-sidebar"));
  const x1 = await ev(R(".wrap"));
  const bar1 = await ev(R(".bar"));
  P("sidebar is on the left, floating full height", side.l <= 16 && side.t <= 16 && side.h >= 860 && side.w > 300, side);
  P("page content shoved right", x1.l - x0.l > 100, { x0, x1 });
  P("content does not sit under the sidebar", x1.l >= side.r - 1, { x1, side });
  P("bar re-centred in the remaining space", Math.abs((bar1.l + bar1.w / 2) - (side.r + (1440 - side.r) / 2)) < 12, { bar1, side });
  P("no scrim on desktop", await ev(`getComputedStyle(document.querySelector('.bar-scrim')).display==='none'`));
  await ev(`document.body.click(); 1`);
  await sleep(300);
  P("stays open on outside click", await ev(`document.querySelector('.bar-sidebar').classList.contains('is-open')`));
  P("no horizontal overflow with sidebar", await ev(`document.documentElement.scrollWidth<=innerWidth+1`));
  await ev(`document.querySelector('[data-pane-tab="settings"]').click(); 1`);
  await sleep(300);
  P("settings in the sidebar", await ev(`!document.querySelector('.bar-sidebar [data-pane="settings"]').hidden`));
  await ev(`document.querySelector('[data-bar-settings]').click(); 1`);
  await sleep(900);
  const x2 = await ev(R(".wrap"));
  const bar2 = await ev(R(".bar"));
  P("closing hands the page back", Math.abs(x2.l - x0.l) < 2 && Math.abs(bar2.l - bar0.l) < 2, { x0, x2, bar0, bar2 });

  /* ── crossing the breakpoint with the panel open ── */
  await ev(`document.querySelector('[data-bar-contents]').click(); 1`);
  await sleep(800);
  await send("Emulation.setDeviceMetricsOverride", { width: 600, height: 800, deviceScaleFactor: 1, mobile: false });
  await sleep(800);
  P("rehomes into the bar when narrowed", await ev(`!!document.querySelector('.bar .bar-panel') && document.querySelector('.bar').classList.contains('is-expanded')`));

  /* ── palettes ── */
  await load(1440, 900);
  const contrast = await ev(`(()=>{
    const lum=(c)=>{const m=c.match(/[\\d.]+/g).map(Number);const f=v=>{v/=255;return v<=0.03928?v/12.92:Math.pow((v+0.055)/1.055,2.4)};return .2126*f(m[0])+.7152*f(m[1])+.0722*f(m[2])};
    const out={};
    for(const p of ['default','arcade','citrus','reef','candy']){
      const el=document.createElement('div');el.dataset.palette=p;document.body.appendChild(el);
      const cs=getComputedStyle(el);
      // resolve via probe elements
      const a=document.createElement('i');a.style.cssText='background:var(--rust);color:var(--on-accent)';el.appendChild(a);
      const ca=getComputedStyle(a);const l1=lum(ca.backgroundColor),l2=lum(ca.color);
      out[p]=+((Math.max(l1,l2)+.05)/(Math.min(l1,l2)+.05)).toFixed(2);el.remove();}
    return out;})()`);
  const low = Object.entries(contrast).filter(([, v]) => v < 4.5);
  /* ── zero continual refresh during scroll ── */
  await load(1440, 900);
  const muts = await ev(`(async () => {
    const links = document.querySelector('.bar-links');
    const nodes0 = [...links.querySelectorAll('.bar-link')];
    let count = 0;
    const obs = new MutationObserver(() => { count++; });
    obs.observe(links, { childList: true, subtree: true });
    for (const f of [0, 0.25, 0.5, 0.75, 1.0, 0]) {
      window.scrollTo({ top: Math.floor((document.documentElement.scrollHeight - innerHeight) * f), behavior: 'instant' });
      await new Promise(r => setTimeout(r, 240));
    }
    obs.disconnect();
    const nodes1 = [...links.querySelectorAll('.bar-link')];
    return { count, sameRefs: nodes0.length === nodes1.length && nodes0.every((n, i) => n === nodes1[i]) };
  })()`);
  P("zero continual refresh on scroll (same DOM refs)", muts.count === 0 && muts.sameRefs, muts);

  /* ── sliding indicator moves on tap ── */
  const indMove = await ev(`(async () => {
    const ind = document.querySelector('.bar-indicator');
    const t0 = ind?.style.transform || '';
    const target = document.querySelector('.bar-link[data-i="2"]');
    if (!target) return { ok: false, reason: 'no link' };
    target.click();
    await new Promise(r => setTimeout(r, 450));
    const t1 = ind?.style.transform || '';
    return { ok: t0 !== t1 && ind.style.opacity === '1', t0, t1 };
  })()`);
  P("sliding .bar-indicator moves on tap", indMove.ok, indMove);

  /* ── progressive collapse sweep & <=360px hides brand text ── */
  const sweep = [];
  for (const w of [320, 360, 390, 640, 800, 1024, 1440]) {
    await send("Emulation.setDeviceMetricsOverride", { width: w, height: 800, deviceScaleFactor: 1, mobile: w < 700 });
    await sleep(220);
    const info = await ev(`(() => {
      const bar = document.querySelector('.bar');
      const strip = document.querySelector('.bar-strip');
      const bt = document.querySelector('.bar-brand-text');
      const r = bar.getBoundingClientRect();
      return {
        w: innerWidth,
        ovf: document.documentElement.scrollWidth > innerWidth + 1,
        stripOvf: strip.scrollWidth > strip.clientWidth + 2,
        inside: r.left >= -1 && r.right <= innerWidth + 1,
        brandHidden: getComputedStyle(bt).display === 'none',
        cls: bar.className
      };
    })()`);
    sweep.push(info);
  }
  P("no bar or page overflow across 320..1440px", sweep.every(x => !x.ovf && !x.inside === false), sweep.filter(x => x.ovf || !x.inside));
  P("service name hidden at 320px", sweep.find(x => x.w === 320)?.brandHidden === true, sweep.find(x => x.w === 320));

  /* ── unified pop-up tray inside the floating bar ── */
  await load(1440, 900);
  await ev(`window.DS.toast({ text: "Saved to tray", tone: "ok", ms: 0 }); 1`);
  await sleep(150);
  P("toast expands inside floating bar", await ev(`!!document.querySelector('.bar.has-tray .bar-tray .bar-toast')`));
  await ev(`window.DS.notifyBar({ id: "cookie-test", title: "Cookies", text: "Local storage only.", accept: "Accept", reject: "Decline" }); 1`);
  await sleep(150);
  P("cookie/consent popup expands inside floating bar", await ev(`!!document.querySelector('.bar.has-tray .bar-tray .bar-notice')`));
  await ev(`document.querySelector('.bar-notice-btn.is-primary').click(); 1`);
  await sleep(350);
  P("accepting notice dismisses it from the bar", await ev(`!document.querySelector('.bar-tray .bar-notice')`));

  P("on-accent text passes AA on every palette", low.length === 0, low);
  P("no uncaught errors", errs.length === 0, errs);
  console.log("FAILS", fails);
  ws.close(); chrome.kill(); if (serverInstance) serverInstance.close(); process.exit(fails ? 1 : 0);
})().catch((e) => { console.log("ERR", e); chrome.kill(); if (serverInstance) serverInstance.close(); process.exit(1); });
