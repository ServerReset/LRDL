// Layout audit: find components that clip, overflow, collapse or cramp at a
// given width. Prints one line per problem, grouped by class signature.
const { spawn } = require('child_process');
const PORT = 10125;
const W = Number(process.env.W) || 390;
const PATH = process.env.PATHNAME || '/test/v5/all/';
const chrome = spawn('google-chrome', ['--headless=new', '--disable-gpu', '--no-sandbox', '--disable-extensions', '--remote-debugging-port=' + PORT, '--remote-allow-origins=*', '--user-data-dir=/tmp/v5a-' + Date.now(), `--window-size=${W},1000`, 'about:blank'], { stdio: 'ignore' });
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
  await send('Page.navigate', { url: 'https://lordreset.duckdns.org' + PATH });
  await sleep(5000);
  const out = await ev(`(function(){
    var sig = function(el){ var c = (el.className && typeof el.className === 'string') ? el.className.split(/\\s+/).filter(Boolean).slice(0,3).join('.') : '';
      return el.tagName.toLowerCase() + (c ? '.' + c : ''); };
    var inScroller = function(el){ for (var p = el.parentElement; p && p !== document.body; p = p.parentElement) {
      var o = getComputedStyle(p).overflowX; if (o === 'auto' || o === 'scroll') return true; } return false; };
    var issues = {};
    var entryOf = function(el){
      var e = el.closest ? el.closest('.v5-entry') : null;
      if (!e) return '';
      var c = e.querySelector('.v5-entry-code');
      return ' [' + (c ? c.textContent.trim().slice(0, 60) : '?') + ']';
    };
    var add = function(kind, el, extra){ var k = kind + '  ' + sig(el); (issues[k] = issues[k] || []).push(extra); (issues[k].__e = issues[k].__e || entryOf(el)); };
    var vw = document.documentElement.clientWidth;
    var all = document.querySelectorAll('.v5-page *');
    for (var i = 0; i < all.length; i++) {
      var el = all[i], cs = getComputedStyle(el), r = el.getBoundingClientRect();
      if (cs.display === 'none' || cs.visibility === 'hidden' || r.width < 2) continue;
      // clipped content (a box whose children are wider than it)
      if (!inScroller(el) && el.scrollWidth > el.clientWidth + 2 && el.clientWidth > 0) add('clipped-x', el, [Math.round(el.clientWidth), Math.round(el.scrollWidth)]);
      // off the right edge
      if (r.right > vw + 2 && !inScroller(el)) add('off-right', el, [Math.round(r.left), Math.round(r.right), vw]);
      // content taller than its box, with the overflow hidden (a cut bottom)
      if (cs.overflowY === 'hidden' && el.scrollHeight > el.clientHeight + 3 && el.clientHeight > 8)
        add('clipped-y', el, [Math.round(el.clientHeight), Math.round(el.scrollHeight), cs.height, cs.minHeight, cs.alignContent, cs.gridTemplateRows.slice(0,24), el.firstElementChild ? Math.round(el.firstElementChild.getBoundingClientRect().height) : 0]);
      // a box with no rounding at all
      if (r.width > 24 && r.height > 14 && cs.borderRadius === '0px' && !el.closest('.marquee, .dock, svg') &&
          (cs.backgroundColor !== 'rgba(0, 0, 0, 0)' || parseFloat(cs.borderTopWidth) > 0)) add('sharp', el, [Math.round(r.width), Math.round(r.height), cs.backgroundColor]);
      // tiny type
      var fs = parseFloat(cs.fontSize);
      if (fs && fs < 10 && el.textContent.trim()) add('tiny-text', el, cs.fontSize);
      // collapsed interactive things
      if (/^(BUTTON|A|INPUT|SELECT|TEXTAREA)$/.test(el.tagName) && (r.height < 14 || r.width < 14)) add('tiny-target', el, [Math.round(r.width), Math.round(r.height)]);
    }
    var lines = Object.keys(issues).sort(function(a,b){return issues[b].length - issues[a].length}).slice(0, 40)
      .map(function(k){ return k + ' x' + issues[k].length + '  ' + JSON.stringify(issues[k].slice(0,2)) + (issues[k].__e || ''); });
    var fig = document.querySelector('.media'); var fdet = null;
    if (fig) {
      var fr = fig.getBoundingClientRect();
      fdet = { fig: [Math.round(fr.width), Math.round(fr.height), fig.clientHeight, fig.scrollHeight],
        kids: [].map.call(fig.querySelectorAll('*'), function(k){ var r = k.getBoundingClientRect();
          return [k.tagName + '.' + String(k.className).slice(0,14), Math.round(r.top - fr.top), Math.round(r.height), k.clientHeight, k.scrollHeight]; }).slice(0, 6) };
    }
    var first = document.querySelectorAll('.v5-entry-demo');
    var det = [];
    for (var q = 0; q < first.length && det.length < 2; q++) {
      var d = first[q]; if (d.scrollHeight <= d.clientHeight + 3) continue;
      det.push({ html: d.innerHTML.slice(0, 180),
        cell: [Math.round(d.clientHeight), Math.round(d.scrollHeight)],
        kids: [].map.call(d.querySelectorAll('*'), function(k){ var cs = getComputedStyle(k), r = k.getBoundingClientRect(); var dr = d.getBoundingClientRect();
          return [k.tagName + '.' + String(k.className).slice(0, 18), Math.round(r.top - dr.top), Math.round(r.height), cs.transform.slice(0,24), cs.opacity]; }).slice(0, 4) });
    }
    return JSON.stringify({ vw: vw, n: all.length, issues: lines, det: det, fig: fdet }, null, 1);
  })()`);
  console.log('W=' + W, PATH);
  console.log(out);
  ws.close(); chrome.kill(); process.exit(0);
})().catch(e => { console.error('ERR', e && e.message); try { chrome.kill(); } catch (_) { } process.exit(1); });
