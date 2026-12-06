const { spawn } = require('child_process');
const PORT = 11910;
const chrome = spawn('google-chrome', ['--headless=new', '--disable-gpu', '--no-sandbox', '--disable-extensions', '--hide-scrollbars', '--remote-debugging-port=' + PORT, '--remote-allow-origins=*', '--user-data-dir=/tmp/pl-' + Date.now(), '--window-size=1440,1000', 'about:blank'], { stdio: 'ignore' });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let fails = 0;
const P = (n, ok, x) => { console.log((ok ? 'PASS' : 'FAIL') + ' ' + n + (x ? '  ' + JSON.stringify(x) : '')); if (!ok) fails++; };

(async () => {
  await sleep(2400);
  const list = await (await fetch('http://127.0.0.1:' + PORT + '/json/list')).json();
  const page = list.find((t) => t.type === 'page');
  const ws = new WebSocket(page.webSocketDebuggerUrl);
  let id = 0; const pend = new Map();
  ws.onmessage = (e) => { const m = JSON.parse(e.data); if (m.id && pend.has(m.id)) { pend.get(m.id)(m); pend.delete(m.id); } };
  await new Promise((res, rej) => { ws.onopen = res; ws.onerror = rej; });
  const send = (m, p = {}) => new Promise((res, rej) => {
    const i = ++id; pend.set(i, (x) => (x.error ? rej(new Error(JSON.stringify(x.error))) : res(x.result)));
    ws.send(JSON.stringify({ id: i, method: m, params: p }));
    setTimeout(() => { if (pend.has(i)) { pend.delete(i); rej(new Error('timeout ' + m)); } }, 12000);
  });
  const ev = async (x) => {
    const r = await send('Runtime.evaluate', { expression: x, returnByValue: true, awaitPromise: true });
    if (r.exceptionDetails) return 'ERR ' + ((r.exceptionDetails.exception && r.exceptionDetails.exception.description) || '');
    return r.result && r.result.value;
  };
  await send('Page.enable'); await send('Runtime.enable');
  await send('Page.addScriptToEvaluateOnNewDocument', { source: "(function(){window.__buzz=[];try{Object.defineProperty(navigator,'vibrate',{value:function(p){window.__buzz.push(p);return true},configurable:true});}catch(e){}})()" });
  await send('Emulation.setDeviceMetricsOverride', { width: 1440, height: 1000, deviceScaleFactor: 1, mobile: false });

  const load = async () => {
    await send('Page.navigate', { url: 'https://lordreset.duckdns.org/test/' });
    for (let i = 0; i < 120; i++) { if ((await ev("document.querySelectorAll('#app .section').length")) >= 6) break; await sleep(120); }
    await sleep(900);
  };
  const toPlay = async () => {
    await ev("document.documentElement.style.scrollBehavior='auto';(function(){var p=document.querySelector('#play');window.scrollTo(0,p.getBoundingClientRect().top+scrollY-120)})()");
    await sleep(900);
  };

  await load();
  // before it is seen, the counter reads its zero state
  P('the counter starts at zero off screen', (await ev("document.querySelector('#play .counter-num').textContent")) === '0', { text: await ev("document.querySelector('#play .counter-num').textContent") });
  P('the playful parts are on the page', (await ev("document.querySelectorAll('#play .counter, #play .eq, #play .like').length")) === 3);
  P('each is a dodge target (the tile is a carrier; a panel carries its own)', await ev("['counter','eq','like'].every(function(k){var e=document.querySelector('#play .'+k);return e&&e.hasAttribute('data-lrdl')})"));
  P('the counter is an outermost carrier', await ev("document.querySelector('#play .counter').classList.contains('lrdl-lane-target')"));

  await toPlay();
  await sleep(1150);
  P('it counts itself up to the number when revealed', (await ev("document.querySelector('#play .counter-num').textContent")) === '1,240', { text: await ev("document.querySelector('#play .counter-num').textContent") });
  P('the label and note are there', await ev("document.querySelector('#play .counter-label').textContent.trim()==='hearts tapped' && document.querySelector('#play .counter-note').textContent.length>10"));

  // the equaliser moves, and stops under Reduce motion
  P('the level meter moves', await ev("getComputedStyle(document.querySelector('#play .eq i')).animationName") !== 'none');
  await ev("DS.prefs.set('motion','1')"); await sleep(120);
  P('Reduce motion holds the meter still', await ev("getComputedStyle(document.querySelector('#play .eq i')).animationName") === 'none');
  await ev("DS.prefs.set('motion','0')"); await sleep(120);

  // the heart: a pressed state, a count, a burst and a haptic
  await ev("window.__buzz=[];document.querySelector('#play .like').click()");
  await sleep(260);
  const liked = JSON.parse(await ev("JSON.stringify((function(){var b=document.querySelector('#play .like');return {pressed:b.getAttribute('aria-pressed'),liked:b.classList.contains('is-liked'),count:b.querySelector('.like-count').textContent,burst:b.classList.contains('is-bursting'),stored:localStorage.getItem('lrdl-like:play-like')};})())"));
  P('a tap fills the heart and adds one', liked.pressed === 'true' && liked.liked && liked.count === '129', liked);
  P('it throws the burst', liked.burst === true, liked);
  P('it remembers the tap', liked.stored === '1', liked);
  P('it ticks the device', (await ev("window.__buzz.length")) >= 1, { calls: await ev("JSON.stringify(window.__buzz)") });

  // reload: the heart comes back filled on its own
  await load();
  await toPlay();
  const again = JSON.parse(await ev("JSON.stringify((function(){var b=document.querySelector('#play .like');return {pressed:b.getAttribute('aria-pressed'),count:b.querySelector('.like-count').textContent};})())"));
  P('the heart is still filled after a reload', again.pressed === 'true' && again.count === '129', again);
  // a second tap takes it back
  await ev("document.querySelector('#play .like').click()"); await sleep(220);
  const undone = JSON.parse(await ev("JSON.stringify((function(){var b=document.querySelector('#play .like');return {pressed:b.getAttribute('aria-pressed'),count:b.querySelector('.like-count').textContent,stored:localStorage.getItem('lrdl-like:play-like')};})())"));
  P('a second tap empties it and forgets the tap', undone.pressed === 'false' && undone.count === '128' && undone.stored === null, undone);
  P('the count is tabular so it does not wobble', await ev("getComputedStyle(document.querySelector('#play .like-count')).fontVariantNumeric.indexOf('tabular-nums')>=0"));

  console.log('FAILS', fails);
  ws.close(); chrome.kill(); process.exit(fails ? 1 : 0);
})().catch((e) => { console.error('ERR', e.message); try { chrome.kill(); } catch (_) {} process.exit(1); });
