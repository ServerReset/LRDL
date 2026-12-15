// v6axe - axe-core over the v6 page at two widths, light and dark.
// Needs axe.min.js beside it on the VM (AXE=/path/to/axe.min.js).
const { spawn } = require('child_process'); const fs = require('fs');
const PORT = Number(process.env.PORT) || 10144;
const AXE = process.env.AXE || '/tmp/axe.min.js';
const WIDTHS = (process.env.WIDTHS || '1440,320').split(',').map(Number);
const PALETTES = (process.env.PALETTES || '').split(',').map((x) => x.trim()).filter(Boolean);
const chrome = spawn('google-chrome', ['--headless=new', '--disable-gpu', '--no-sandbox', '--disable-extensions', '--hide-scrollbars', '--remote-debugging-port=' + PORT, '--remote-allow-origins=*', '--user-data-dir=/tmp/v6a-' + Date.now(), '--window-size=1440,1000', 'about:blank'], { stdio: 'ignore' });
const sleep = (ms) => new Promise(r => setTimeout(r, ms));
let fails = 0; const P = (n, ok, x) => { console.log((ok ? 'PASS' : 'FAIL') + ' ' + n + (x ? '  ' + JSON.stringify(x) : '')); if (!ok) fails++; };
(async () => {
  // the VM can be loaded: wait for the debug port instead of assuming 8s
  let l = null;
  for (let i = 0; i < 24 && !l; i++) {
    try { l = await (await fetch('http://127.0.0.1:' + PORT + '/json/list')).json(); } catch (_) { await sleep(1500); }
  }
  if (!l) throw new Error('chrome did not start');
  const p = l.find(t => t.type === 'page');
  const ws = new WebSocket(p.webSocketDebuggerUrl); let id = 0; const pend = new Map();
  ws.onmessage = e => { const m = JSON.parse(e.data); if (m.id && pend.has(m.id)) { pend.get(m.id)(m); pend.delete(m.id); } };
  await new Promise((r, j) => { ws.onopen = r; ws.onerror = j; });
  const send = (m, pa = {}) => new Promise((r, j) => { const i = ++id; pend.set(i, x => x.error ? j(new Error(JSON.stringify(x.error))) : r(x.result)); ws.send(JSON.stringify({ id: i, method: m, params: pa })); setTimeout(() => { if (pend.has(i)) { pend.delete(i); j(new Error('t')); } }, 480000); });
  await send('Page.enable'); await send('Runtime.enable');
  await send('Page.addScriptToEvaluateOnNewDocument', { source: fs.readFileSync(AXE, 'utf8') });
  const ev = async x => { const r = await send('Runtime.evaluate', { expression: x, returnByValue: true, awaitPromise: true }); if (r.exceptionDetails) return 'ERR ' + ((r.exceptionDetails.exception && r.exceptionDetails.exception.description) || ''); return r.result && r.result.value; };
  const run = async (w, theme, palette) => {
    await send('Emulation.setDeviceMetricsOverride', { width: w, height: 1000, deviceScaleFactor: 1, mobile: w < 760 });
    await send('Page.navigate', { url: process.env.URL || 'https://lordreset.duckdns.org/test/v6/' });
    for (let i = 0; i < 40; i++) { if (await ev('!!window.LRDLv6 && !!document.querySelector(".bar")')) break; await sleep(250); }
    await ev(`document.documentElement.dataset.theme='${theme}'; ${palette && palette !== 'default' ? `document.documentElement.dataset.palette='${palette}';` : `delete document.documentElement.dataset.palette;`} document.getAnimations && document.getAnimations().forEach(function(a){ try { a.finish() } catch (_) {} })`);
    await sleep(900);
    const res = await ev(`(async function(){
      var r = await axe.run({ exclude: [['iframe']] }, { runOnly: { type: 'tag', values: ['wcag2a','wcag2aa','wcag21a','wcag21aa','best-practice'] } });
      return JSON.stringify({ violations: r.violations.map(function(v){ return { id: v.id, impact: v.impact, n: v.nodes.length, help: v.help, targets: v.nodes.map(function(n){return n.target}), html: (v.nodes[0] && v.nodes[0].html || '').slice(0, 140) } }), passes: r.passes.length });
    })()`);
    return JSON.parse(res);
  };
  for (const theme of ['light', 'dark']) {
    for (const w of WIDTHS) {
      const plist = PALETTES.length ? PALETTES : [''];
      for (const pal of plist) {
        const r = await run(w, theme, pal);
        const tag = pal && pal !== 'default' ? ` [${pal}]` : '';
        P(`axe${tag} ${theme} ${w}px: no serious or critical`, r.violations.filter(v => v.impact === 'serious' || v.impact === 'critical').length === 0, r.violations);
        P(`axe${tag} ${theme} ${w}px: no violations at all`, r.violations.length === 0, r.violations.map(v => v.id));
      }
    }
  }
  console.log('FAILS', fails);
  ws.close(); chrome.kill(); process.exit(fails ? 1 : 0);
})().catch(e => { console.error('ERR', e && e.message); try { chrome.kill(); } catch (_) { } process.exit(1); });
