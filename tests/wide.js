const { spawn } = require('child_process');
const PORT = 12072;
const chrome = spawn('google-chrome', ['--headless=new', '--disable-gpu', '--no-sandbox', '--disable-extensions', '--hide-scrollbars', '--remote-debugging-port=' + PORT, '--remote-allow-origins=*', '--user-data-dir=/tmp/wd-' + Date.now(), '--window-size=1600,1200', 'about:blank'], { stdio: 'ignore' });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let fails = 0; const P = (n, ok, x) => { console.log((ok ? 'PASS' : 'FAIL') + ' ' + n + (x ? '  ' + JSON.stringify(x) : '')); if (!ok) fails++; };
(async () => {
  await sleep(2500);
  const l = await (await fetch('http://127.0.0.1:' + PORT + '/json/list')).json();
  const p = l.find((t) => t.type === 'page');
  const ws = new WebSocket(p.webSocketDebuggerUrl); let id = 0; const pend = new Map();
  ws.onmessage = (e) => { const m = JSON.parse(e.data); if (m.id && pend.has(m.id)) { pend.get(m.id)(m); pend.delete(m.id); } };
  await new Promise((r, j) => { ws.onopen = r; ws.onerror = j; });
  const send = (m, pa = {}) => new Promise((r, j) => {
    const i = ++id; pend.set(i, (x) => (x.error ? j(new Error(JSON.stringify(x.error))) : r(x.result)));
    ws.send(JSON.stringify({ id: i, method: m, params: pa }));
    setTimeout(() => { if (pend.has(i)) { pend.delete(i); j(new Error('timeout ' + m)); } }, 16000);
  });
  const ev = async (x) => {
    const r = await send('Runtime.evaluate', { expression: x, returnByValue: true, awaitPromise: true });
    if (r.exceptionDetails) return 'ERR ' + ((r.exceptionDetails.exception && r.exceptionDetails.exception.description) || '');
    return r.result && r.result.value;
  };
  await send('Page.enable'); await send('Runtime.enable');
  await send('Page.navigate', { url: 'https://lordreset.duckdns.org/test/' });
  for (let i = 0; i < 150; i++) { if ((await ev("document.querySelectorAll('#app .section').length")) >= 7) break; await sleep(100); }
  await sleep(1200);

  const at = async (w) => {
    await send('Emulation.setDeviceMetricsOverride', { width: w, height: 1200, deviceScaleFactor: 1, mobile: false });
    // the rise spring overshoots for ~1s; measuring inside it reads a
    // scaled rect, so let the entrance settle before taking widths
    await sleep(1400);
    return JSON.parse(await ev(`(function(){
      var wrap=document.querySelector('#work .wrap').getBoundingClientRect();
      var head=document.querySelector('#work .section-head').getBoundingClientRect();
      var body=document.querySelector('#work .wrap > .stack').getBoundingClientRect();
      var wg=document.querySelector('#work .auto-grid'), wc=document.querySelector('#work .sticker').getBoundingClientRect();
      function g(k){var el=document.querySelector('#parts .group[data-kind="'+k+'"] .auto-grid');var c=el.querySelector(':scope > *').getBoundingClientRect();return {t:getComputedStyle(el).gridTemplateColumns.split(' ').filter(Boolean).length,w:Math.round(c.width)};}
      var d=document.querySelector('.v4-hero .display');
      var foot=document.querySelector('.v4-hero .hero-foot').getBoundingClientRect();
      var lead=document.querySelector('.v4-hero .lede').getBoundingClientRect();
      var docks=document.querySelector('.dock').getBoundingClientRect();
      var tops=[...new Set([...document.querySelectorAll('#work .sticker')].map(function(e){return Math.round(e.offsetTop)}))];
      return JSON.stringify({vw:innerWidth,wrap:[Math.round(wrap.left),Math.round(wrap.right),Math.round(wrap.width)],margins:[Math.round(wrap.left),Math.round(innerWidth-wrap.right)],
        head:Math.round(head.width),body:Math.round(body.width),h2:parseFloat(getComputedStyle(document.querySelector('#work .h2')).fontSize),
        workTracks:getComputedStyle(wg).gridTemplateColumns.split(' ').filter(Boolean).length,workCard:Math.round(wc.width),workRows:tops.length,
        surfaces:g('surfaces'),media:g('media'),controls:g('controls'),
        display:parseFloat(getComputedStyle(d).fontSize),lead:[Math.round(lead.left),Math.round(lead.width)],foot:[Math.round(foot.left),Math.round(foot.right)],
        dock:[Math.round(docks.left),Math.round(docks.right)],scrollW:document.documentElement.scrollWidth});
    })()`));
  };
  const centered = (r) => Math.abs(r.margins[0] - r.margins[1]) <= 1;
  const noOverflow = (r) => r.scrollW <= r.vw + 1;
  const heroSplit = (r) => r.lead[0] === r.wrap[0] && Math.abs(r.foot[1] - r.wrap[1]) <= 1;

  const w16 = await at(1600);
  P('1600: the column is 86vw and centred', Math.abs(w16.wrap[2] - 1376) <= 2 && centered(w16), w16);
  P('1600: the head stays a 288px column, work is three across', w16.head === 288 && w16.workTracks === 3 && w16.workRows === 2, w16);
  P('1600: no horizontal overflow', noOverflow(w16), { scrollW: w16.scrollW });
  P('1600: the hero lead and actions split the page edges', heroSplit(w16), { lead: w16.lead, foot: w16.foot, wrap: w16.wrap });

  const w19 = await at(1920);
  P('1920: the head grows to 340 and the column is 1651', w19.head === 340 && Math.abs(w19.wrap[2] - 1651) <= 2, w19);
  P('1920: the library opens to 4 surfaces / 5 media / 4 controls', w19.surfaces.t === 4 && w19.media.t === 5 && w19.controls.t === 4, w19);
  P('1920: work stays three across (403px cards)', w19.workTracks === 3 && w19.workRows === 2 && w19.workCard > 380 && w19.workCard < 430, w19);
  P('1920: no card is stretched past 520px', w19.surfaces.w <= 520 && w19.controls.w <= 520, w19);
  P('1920: no horizontal overflow', noOverflow(w19), { scrollW: w19.scrollW });
  P('1920: the hero actions meet the right edge', heroSplit(w19), { lead: w19.lead, foot: w19.foot, wrap: w19.wrap });

  const w25 = await at(2560);
  P('2560: the page tops out at a 1920 column, centred', Math.abs(w25.wrap[2] - 1920) <= 2 && centered(w25), w25);
  P('2560: the head is 380 and the demos get 1480', w25.head === 380 && w25.body >= 1450, w25);
  P('2560: six work cards are one shelf', w25.workTracks === 6 && w25.workRows === 1 && w25.workCard > 210 && w25.workCard < 250, w25);
  P('2560: surfaces 4 / media 5 / controls 4', w25.surfaces.t === 4 && w25.media.t === 5 && w25.controls.t === 4, w25);
  P('2560: the cards keep a natural width', w25.surfaces.w > 330 && w25.surfaces.w < 380 && w25.media.w > 260 && w25.media.w < 300, w25);
  P('2560: the title and no horizontal overflow', w25.h2 === 48 && noOverflow(w25), w25);

  const w34 = await at(3440);
  P('3440: the page grows to 2200 and stays centred', Math.abs(w34.wrap[2] - 2200) <= 2 && centered(w34), w34);
  P('3440: the head grows to 420', w34.head === 420 && w34.body >= 1680, w34);
  P('3440: the six work cards stay one shelf', w34.workTracks === 6 && w34.workRows === 1 && w34.workCard > 250 && w34.workCard < 290, w34);
  P('3440: surfaces 4 / media 5 / controls 4 with room', w34.surfaces.t === 4 && w34.media.t === 5 && w34.controls.t === 4 && w34.surfaces.w > 395 && w34.surfaces.w < 435, w34);
  P('3440: the display steps up without becoming a poster', w34.display >= 140 && w34.display <= 150, { display: w34.display });
  P('3440: no horizontal overflow', noOverflow(w34), { scrollW: w34.scrollW });
  P('3440: the hero is a left/right split, not a floating island', heroSplit(w34), { lead: w34.lead, foot: w34.foot, wrap: w34.wrap });

  const w38 = await at(3840);
  P('3840: the 2200 column is centred and does not overflow', Math.abs(w38.wrap[2] - 2200) <= 2 && centered(w38) && noOverflow(w38), w38);
  P('3840: the bar is entirely on screen', w38.dock[0] >= 0 && w38.dock[1] <= w38.vw, { dock: w38.dock, vw: w38.vw });

  console.log('FAILS', fails);
  ws.close(); chrome.kill(); process.exit(fails ? 1 : 0);
})().catch((e) => { console.error('ERR', e.message); try { chrome.kill(); } catch (_) {} process.exit(1); });
