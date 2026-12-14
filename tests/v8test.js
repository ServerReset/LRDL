// v8test - the v8 layer: the one-line assembler and the dodging bar.
const { spawn } = require('child_process');
const PORT = Number(process.env.PORT) || 10148;
const URL = process.env.URL || 'https://lordreset.duckdns.org/test/v8/';
const chrome = spawn('google-chrome', ['--headless=new', '--disable-gpu', '--no-sandbox', '--disable-extensions', '--hide-scrollbars', '--remote-debugging-port=' + PORT, '--remote-allow-origins=*', '--user-data-dir=/tmp/v8t-' + Date.now(), '--window-size=1440,1000', 'about:blank'], { stdio: 'ignore' });
const sleep = (ms) => new Promise(r => setTimeout(r, ms));
let fails = 0; const P = (n, ok, x) => { console.log((ok ? 'PASS' : 'FAIL') + ' ' + n + (x !== undefined ? '  ' + JSON.stringify(x) : '')); if (!ok) fails++; };
(async () => {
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
  const send = (m, pa = {}) => new Promise((r, j) => { const i = ++id; pend.set(i, x => x.error ? j(new Error(JSON.stringify(x.error))) : r(x.result)); ws.send(JSON.stringify({ id: i, method: m, params: pa })); setTimeout(() => { if (pend.has(i)) { pend.delete(i); j(new Error('t')); } }, 60000); });
  await send('Page.enable'); await send('Runtime.enable');
  const ev = async x => { const r = await send('Runtime.evaluate', { expression: x, returnByValue: true, awaitPromise: true }); if (r.exceptionDetails) return 'ERR ' + ((r.exceptionDetails.exception && r.exceptionDetails.exception.description) || ''); return r.result && r.result.value; };
  const size = async (w, h) => { await send('Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor: 1, mobile: w < 760 }); await sleep(700); };
  await size(1440, 1000);
  await send('Page.navigate', { url: URL });
  await sleep(3500);

  // ── the assembler ────────────────────────────────────────────────────
  const asm = JSON.parse(await ev(`(function(){
    var stray = document.querySelectorAll('script[type="text/ldl"]').length;
    var hero = !!document.querySelector('.block-hero');
    var sections = document.querySelectorAll('main .section').length;
    var grids = document.querySelectorAll('main .grid').length;
    var panels = document.querySelectorAll('main .panel').length;
    var first = document.querySelector('main .section .grid');
    var nested = first ? first.querySelectorAll('.panel').length : null;
    var q = document.querySelector('main .quote');
    var code = !!document.querySelector('main .block-code'), lst = !!document.querySelector('main .block-list'), cta = !!document.querySelector('main .block-cta'), split = !!document.querySelector('main .block-split');
    var c = document.querySelector('main .callout');
    var parsed = window.LRDL8.parse('panel title="A"\\n  tag text="x"\\npanel title="B"');
    var rendered = window.LRDL8.render(parsed);
    return JSON.stringify({ stray: stray, hero: hero, sections: sections, grids: grids, panels: panels,
      nested: nested, quote: !!q, callout: !!c, code: code, list: lst, cta: cta, split: split, top: parsed.children.length, kids: parsed.children[0].children.length,
      renderedBlocks: (rendered.match(/class="panel"/g) || []).length, v: window.LRDL8 ? window.LRDL8.version : null });
  })()`));
  P('the page assembles from its lines', asm.stray === 0 && asm.hero === true && asm.v === '8.0.0', asm);
  P('each line becomes its block', asm.sections === 3 && asm.grids === 2 && asm.panels === 6 && asm.quote === true && asm.callout === true && asm.code === true && asm.list === true && asm.cta === true && asm.split === true, asm);
  P('indentation nests blocks', asm.nested === 3 && asm.top === 2 && asm.kids === 1 && asm.renderedBlocks === 2, { nested: asm.nested, top: asm.top, kids: asm.kids, rendered: asm.renderedBlocks });

  // ── the dodging bar ─────────────────────────────────────────────────
  const wide = JSON.parse(await ev(`(function(){
    var bar=document.querySelector('.bar');
    var menu=document.querySelector('.bar-menu');
    return JSON.stringify({ links: bar.querySelectorAll('.bar-links a').length,
      moreHidden: bar.querySelector('.bar-more').hidden, menu: menu.children.length })})()`));
  P('the bar holds every link when there is room', wide.links === 7 && wide.moreHidden === true && wide.menu === 0, wide);

  await size(320, 700);
  await sleep(600);
  const narrow = JSON.parse(await ev(`(async function(){var w=function(ms){return new Promise(function(r){setTimeout(r,ms)})};
    var bar=document.querySelector('.bar');
    var more=bar.querySelector('.bar-more');
    var menu=document.querySelector('.bar-menu');
    var r=bar.getBoundingClientRect();
    var out={ links: bar.querySelectorAll('.bar-links a').length,
      moreHidden: more.hidden, menu: menu.children.length,
      fits: r.left>=-1 && r.right<=innerWidth+2,
      labels: [].map.call(menu.querySelectorAll('a'),function(a){return a.textContent})};
    more.click(); await w(300);
    out.first=document.activeElement?document.activeElement.textContent:null;
    menu.dispatchEvent(new KeyboardEvent('keydown',{key:'ArrowDown',bubbles:true,cancelable:true}));
    await w(60);
    out.second=document.activeElement?document.activeElement.textContent:null;
    menu.dispatchEvent(new KeyboardEvent('keydown',{key:'Escape',bubbles:true,cancelable:true}));
    await w(300);
    out.closed=!menu.matches(':popover-open');
    out.back=document.activeElement===more;
    return JSON.stringify(out)})()`));
  P('the bar dodges what does not fit into the menu', narrow.links < 7 && narrow.moreHidden === false && narrow.menu === 7 - narrow.links && narrow.fits === true, narrow);
  P('the menu is reachable by keyboard', narrow.first === narrow.labels[0] && narrow.second === narrow.labels[1] && narrow.closed === true && narrow.back === true, { first: narrow.first, second: narrow.second, closed: narrow.closed, back: narrow.back });

  await size(1440, 1000);
  await sleep(600);
  const back = JSON.parse(await ev(`(function(){
    var bar=document.querySelector('.bar');
    return JSON.stringify({ links: bar.querySelectorAll('.bar-links a').length,
      moreHidden: bar.querySelector('.bar-more').hidden, menu: document.querySelector('.bar-menu').children.length })})()`));
  P('widening brings every link back', back.links === 7 && back.moreHidden === true && back.menu === 0, back);

  P('no page errors', errs.length === 0, errs);
  console.log('FAILS', fails);
  ws.close(); chrome.kill(); process.exit(fails ? 1 : 0);
})().catch(e => { console.error('ERR', e && e.message); try { chrome.kill(); } catch (_) { } process.exit(1); });
