// Probe specific components in the catalog: why are they narrow?
const { spawn } = require('child_process');
const PORT = 10126;
const W = Number(process.env.W) || 390;
const chrome = spawn('google-chrome', ['--headless=new', '--disable-gpu', '--no-sandbox', '--disable-extensions', '--remote-debugging-port=' + PORT, '--remote-allow-origins=*', '--user-data-dir=/tmp/v5p-' + Date.now(), `--window-size=${W},1000`, 'about:blank'], { stdio: 'ignore' });
const sleep = (ms) => new Promise(r => setTimeout(r, ms));
(async () => {
  await sleep(4500);
  const l = await (await fetch('http://127.0.0.1:' + PORT + '/json/list')).json();
  const p = l.find(t => t.type === 'page');
  const ws = new WebSocket(p.webSocketDebuggerUrl); let id = 0; const pend = new Map();
  ws.onmessage = e => { const m = JSON.parse(e.data); if (m.id && pend.has(m.id)) { pend.get(m.id)(m); pend.delete(m.id); } };
  await new Promise((r, j) => { ws.onopen = r; ws.onerror = j; });
  const send = (m, pa = {}) => new Promise((r, j) => { const i = ++id; pend.set(i, x => x.error ? j(new Error(JSON.stringify(x.error))) : r(x.result)); ws.send(JSON.stringify({ id: i, method: m, params: pa })); setTimeout(() => { if (pend.has(i)) { pend.delete(i); j(new Error('t')); } }, 9000); });
  await send('Page.enable'); await send('Runtime.enable');
  const ev = async x => { const r = await send('Runtime.evaluate', { expression: x, returnByValue: true, awaitPromise: true }); if (r.exceptionDetails) return 'ERR ' + ((r.exceptionDetails.exception && r.exceptionDetails.exception.description) || r.exceptionDetails.text || ''); return r.result && r.result.value; };
  await send('Emulation.setDeviceMetricsOverride', { width: W, height: 1000, deviceScaleFactor: 1, mobile: W < 760 });
  await send('Page.navigate', { url: 'https://lordreset.duckdns.org/test/v5/all/' });
  await sleep(5000);
  console.log(await ev(`(function(){
    var out = [];
    var findEntry = function(sub){ var es = document.querySelectorAll('.v5-entry');
      for (var i = 0; i < es.length; i++) { var c = es[i].querySelector('.v5-entry-code');
        if (c && c.textContent.indexOf(sub) >= 0) return es[i]; } return null; };
    var box = findEntry('lrdl-box'); var demo = box && box.querySelector('.v5-entry-demo');
    var panel = demo && demo.querySelector('.panel');
    var chain = function(el){ var o = []; for (var i = 0; el && i < 5; i++, el = el.parentElement) {
      var cs = getComputedStyle(el), r = el.getBoundingClientRect();
      o.push({ tag: el.tagName + '.' + String(el.className).split(' ').slice(0,2).join('.'), w: Math.round(r.width),
        display: cs.display, justify: cs.justifyItems, justifySelf: cs.justifySelf, contain: cs.contain, ct: cs.containerType,
        maxw: cs.maxWidth, width: cs.width, cols: cs.gridTemplateColumns.slice(0,60) }); }
      return o; };
    out.push({ probe: 'panel', chain: panel ? chain(panel) : 'none' });
    if (panel) {
      var kids = [].map.call(panel.children, function(k){ return [k.tagName, String(k.className).slice(0,30), Math.round(k.getBoundingClientRect().width)]; });
      var cs = getComputedStyle(panel);
      out.push({ probe: 'panel-inner', html: panel.innerHTML.slice(0,240), kids: kids, ws: cs.whiteSpace, ff: cs.fontFamily.slice(0,30) });
      demo.style.justifyItems = 'stretch';
      out.push({ probe: 'panel-stretched', w: Math.round(panel.getBoundingClientRect().width) });
      demo.style.justifyItems = '';
    }
    var st = document.querySelector('.slider-track');
    out.push({ probe: 'slider-track', chain: st ? chain(st) : 'none' });
    var chat = findEntry('lrdl-chat'); var cb = chat && chat.querySelector('.chat-msg b');
    out.push({ probe: 'chat b', chain: cb ? chain(cb) : 'none' });
    return JSON.stringify(out, null, 1);
  })()`));
  ws.close(); chrome.kill(); process.exit(0);
})().catch(e => { console.error('ERR', e && e.message); try { chrome.kill(); } catch (_) { } process.exit(1); });
