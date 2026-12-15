// v6width - the clipping audit: every width, every element, light and dark.
// Reports (a) any page that scrolls sideways, (b) any visible element that
// sticks out past the viewport without a scrolling ancestor, (c) broken
// sections whose own content is wider than their box.
const { spawn } = require('child_process');
const PORT = Number(process.env.PORT) || 10142;
const WIDTHS = (process.env.WIDTHS || '320,360,390,414,480,600,768,900,1024,1280,1440,1728,1920,2560,3440').split(',').map(Number);
const PALETTES = (process.env.PALETTES || '').split(',').map((x) => x.trim()).filter(Boolean);
const chrome = spawn('google-chrome', ['--headless=new', '--disable-gpu', '--no-sandbox', '--disable-extensions', '--hide-scrollbars', '--remote-debugging-port=' + PORT, '--remote-allow-origins=*', '--user-data-dir=/tmp/v6w-' + Date.now(), '--window-size=1440,1000', 'about:blank'], { stdio: 'ignore' });
const sleep = (ms) => new Promise(r => setTimeout(r, ms));
let fails = 0; const P = (n, ok, x) => { console.log((ok ? 'PASS' : 'FAIL') + ' ' + n + (x !== undefined ? '  ' + JSON.stringify(x) : '')); if (!ok) fails++; };
(async () => {
  // the VM can be loaded: wait for the debug port instead of assuming 8s
  let l = null;
  for (let i = 0; i < 24 && !l; i++) {
    try { l = await (await fetch('http://127.0.0.1:' + PORT + '/json/list')).json(); } catch (_) { await sleep(1500); }
  }
  if (!l) throw new Error('chrome did not start');
  const p = l.find(t => t.type === 'page');
  const ws = new WebSocket(p.webSocketDebuggerUrl); let id = 0; const pend = new Map(); const errs = [];
  ws.onmessage = e => { const m = JSON.parse(e.data); if (m.id && pend.has(m.id)) { pend.get(m.id)(m); pend.delete(m.id); }
    if (m.method === 'Runtime.exceptionThrown') errs.push(((m.params.exceptionDetails.exception && m.params.exceptionDetails.exception.description) || m.params.exceptionDetails.text || '').slice(0, 200)); };
  await new Promise((r, j) => { ws.onopen = r; ws.onerror = j; });
  const send = (m, pa = {}) => new Promise((r, j) => { const i = ++id; pend.set(i, x => x.error ? j(new Error(JSON.stringify(x.error))) : r(x.result)); ws.send(JSON.stringify({ id: i, method: m, params: pa })); setTimeout(() => { if (pend.has(i)) { pend.delete(i); j(new Error('t')); } }, 240000); });
  await send('Page.enable'); await send('Runtime.enable');
  const ev = async x => { const r = await send('Runtime.evaluate', { expression: x, returnByValue: true, awaitPromise: true }); if (r.exceptionDetails) return 'ERR ' + ((r.exceptionDetails.exception && r.exceptionDetails.exception.description) || ''); return r.result && r.result.value; };
  const size = async (w, h) => { await send('Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor: 1, mobile: w < 760 }); await sleep(500); };
  await size(1440, 1000);
  await send('Page.navigate', { url: process.env.URL || 'https://lordreset.duckdns.org/test/v6/' });
  await sleep(3500);

  // the probe: page overflow, offenders, and sections whose content is cut
  const probe = `(function(){
    var vw = innerWidth;
    var name = function(e){
      var s = e.tagName.toLowerCase();
      if (e.id) s += '#' + e.id;
      var c = (e.className && typeof e.className === 'string') ? e.className.trim().split(/\\s+/).slice(0,2).join('.') : '';
      if (c) s += '.' + c;
      return s;
    };
    var scrolls = function(e){ for (var n=e; n && n!==document.documentElement; n=n.parentElement){ var o=getComputedStyle(n).overflowX; if(o==='auto'||o==='scroll'||o==='hidden'||o==='clip') return true; } return false; };
    var shown = function(e){ if(!e.getClientRects().length) return false; var cs=getComputedStyle(e); if(cs.visibility==='hidden'||cs.display==='none'||Number(cs.opacity)===0) return false; if(e.closest('dialog:not([open]),[popover]:not(:popover-open)')) return false; return true; };
    var offenders=[];
    var wide = [];
    var tall = [];
    [].forEach.call(document.querySelectorAll('body *'), function(e){
      if(!shown(e)) return;
      var r=e.getBoundingClientRect();
      if (r.width<1 || r.height<1) return;
      if ((r.right > vw + 1 || r.left < -1) && !scrolls(e)) offenders.push([name(e), Math.round(r.left), Math.round(r.right), Math.round(r.width)]);
      // a component whose own children are wider than itself and that hides the overflow
      var cs=getComputedStyle(e);
      // the marquee is a moving band: wider than its window on purpose
      if (!e.closest('.marquee, .mq, .parallax, .ribbon-wrap') && (cs.overflowX==='hidden'||cs.overflowX==='clip') && e.scrollWidth > e.clientWidth + 2 && e.clientWidth > 40) wide.push([name(e), e.clientWidth, e.scrollWidth]);
      // text cut off vertically inside a fixed-height box
      var oy=cs.overflowY;
      if ((oy==='hidden'||oy==='clip') && e.clientHeight > 24 && e.scrollHeight > e.clientHeight + 4 && !e.closest('.marquee, .mq, .parallax, .ribbon-wrap')) tall.push([name(e), e.clientHeight, e.scrollHeight]);
    });
    return JSON.stringify({ vw: vw, doc: document.documentElement.scrollWidth, body: document.body.scrollWidth,
      offenders: offenders.slice(0, 12), nOff: offenders.length, wide: wide.slice(0, 10), nWide: wide.length, tall: tall.slice(0, 10), nTall: tall.length });
  })()`;
  const theme = async (t) => { await ev(`document.documentElement.dataset.theme='${t}'`); await sleep(350); };
  for (const t of ['light', 'dark']) {
    await theme(t);
    for (const w of WIDTHS) {
      await size(w, w < 500 ? 720 : 1000);
      const plist = PALETTES.length ? PALETTES : [''];
      for (const pal of plist) {
        if (pal) { await ev(pal === 'default' ? `delete document.documentElement.dataset.palette` : `document.documentElement.dataset.palette='${pal}'`); await sleep(300); }
        const r = JSON.parse(await ev(probe));
        const tag = pal && pal !== 'default' ? ` [${pal}]` : '';
        const noScroll = r.doc <= r.vw + 1;
        P(`${t}${tag} ${w}px: no sideways scroll`, noScroll, { doc: r.doc, vw: r.vw });
        P(`${t}${tag} ${w}px: nothing sticks out`, r.nOff === 0, r.nOff ? r.offenders : 0);
        P(`${t}${tag} ${w}px: nothing cut inside its box`, r.nWide === 0, r.nWide ? r.wide : 0);
        P(`${t}${tag} ${w}px: nothing cut off vertically`, r.nTall === 0, r.nTall ? r.tall : 0);
      }
    }
  }
  P('no page errors', errs.length === 0, errs);
  console.log('FAILS', fails);
  ws.close(); chrome.kill(); process.exit(fails ? 1 : 0);
})().catch(e => { console.error('ERR', e && e.message); try { chrome.kill(); } catch (_) { } process.exit(1); });
