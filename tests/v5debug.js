const { spawn } = require('child_process');
const fs = require('fs');
const PORT = 10137;
const W = Number(process.env.W) || 1440;
const DARK = process.env.DARK === '1';
const SCROLL = process.env.SCROLL || '';
const OUT = process.env.OUT || '/tmp/v5dbg.png';
const chrome = spawn('google-chrome', ['--headless=new', '--disable-gpu', '--no-sandbox', '--disable-extensions', '--hide-scrollbars', '--remote-debugging-port=' + PORT, '--remote-allow-origins=*', '--user-data-dir=/tmp/v5d-' + Date.now(), `--window-size=${W},1000`, 'about:blank'], { stdio: 'ignore' });
const sleep = (ms) => new Promise(r => setTimeout(r, ms));
(async () => {
  await sleep(9000);
  const l = await (await fetch('http://127.0.0.1:' + PORT + '/json/list')).json();
  const p = l.find(t => t.type === 'page');
  const ws = new WebSocket(p.webSocketDebuggerUrl); let id = 0; const pend = new Map(); const errs = [];
  ws.onmessage = e => { const m = JSON.parse(e.data); if (m.id && pend.has(m.id)) { pend.get(m.id)(m); pend.delete(m.id); } if (m.method === 'Runtime.exceptionThrown') errs.push(((m.params.exceptionDetails.exception && m.params.exceptionDetails.exception.description) || m.params.exceptionDetails.text || '').slice(0, 300)); };
  await new Promise((r, j) => { ws.onopen = r; ws.onerror = j; });
  const send = (m, pa = {}) => new Promise((r, j) => { const i = ++id; pend.set(i, x => x.error ? j(new Error(JSON.stringify(x.error))) : r(x.result)); ws.send(JSON.stringify({ id: i, method: m, params: pa })); setTimeout(() => { if (pend.has(i)) { pend.delete(i); j(new Error('timeout ' + m)); } }, 15000); });
  await send('Page.enable'); await send('Runtime.enable');
  await send('Page.addScriptToEvaluateOnNewDocument', { source: fs.readFileSync('/tmp/axe.min.js', 'utf8') });
  if (DARK) await send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-color-scheme', value: 'dark' }] });
  if (process.env.LIGHT) await send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-color-scheme', value: 'light' }] });
  if (process.env.REDUCE) await send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'reduce' }] });
  const ev = async x => { const r = await send('Runtime.evaluate', { expression: x, returnByValue: true, awaitPromise: true }); if (r.exceptionDetails) return 'ERR ' + ((r.exceptionDetails.exception && r.exceptionDetails.exception.description) || r.exceptionDetails.text || ''); return r.result && r.result.value; };
  await send('Emulation.setDeviceMetricsOverride', { width: W, height: 1000, deviceScaleFactor: 1, mobile: W < 760 });
  await send('Page.navigate', { url: 'https://lordreset.duckdns.org/test/v5/?dbg=1' });
  await sleep(5000);
  console.log('url', await ev('location.href'));
  console.log('text', (await ev('document.body.innerText')).slice(0, 400).replace(/\n/g, ' | '));
  console.log('hero', await ev(`(function(){var h=document.querySelector('.hero-title');if(!h)return 'none';var c=getComputedStyle(h);var r=h.getBoundingClientRect();return JSON.stringify({display:c.display,opacity:c.opacity,color:c.color,font:c.fontSize,rect:[r.x,r.y,r.width,r.height]})})()`));
  console.log('section rects', await ev(`JSON.stringify([].slice.call(document.querySelectorAll('.section')).map(function(s){var r=s.getBoundingClientRect();return [Math.round(r.y),Math.round(r.height),getComputedStyle(s).opacity]}))`));
  console.log('rises', await ev(`JSON.stringify({all:document.querySelectorAll('.rise').length, inn:document.querySelectorAll('.rise.in').length})`));
  if (DARK) console.log('dark', await ev(`(function(){var c=document.querySelector('.callout');var b=c&&c.querySelector('b');if(!c)return 'none';
    var g=function(e){var x=getComputedStyle(e);return {color:x.color,bg:x.backgroundColor,op:x.opacity,filter:x.backdropFilter}};
    return JSON.stringify({callout:g(c),b:g(b),html:g(document.documentElement)})})()`));
  console.log('stat', await ev(`(function(){var sp=document.querySelector('.stat-mint span');if(!sp)return 'none';var out=[];var e=sp;while(e&&e!==document.documentElement){var x=getComputedStyle(e);out.push({tag:e.tagName,cls:String(e.className).slice(0,40),color:x.color,bg:x.backgroundColor,img:x.backgroundImage.slice(0,30),op:x.opacity,filter:x.backdropFilter});e=e.parentElement;}return JSON.stringify(out)})()`));
  console.log('scroll', await ev('document.documentElement.scrollHeight'));
  await ev('document.querySelectorAll(".rise").forEach(function(e){e.classList.add("in");e.style.transition="none";e.style.opacity="1";e.style.transform="none"}); if(document.getAnimations){document.getAnimations().forEach(function(a){try{a.finish()}catch(_){}})}');
  await sleep(500);
  await sleep(6000);
  console.log('bottom', await ev(`(function(){var m=document.querySelector('main');var last=m.lastElementChild;var kids=[].slice.call(m.children).map(function(e){var r=e.getBoundingClientRect();return [e.tagName+'.'+String(e.className).split(' ')[0],Math.round(r.top+scrollY),Math.round(r.height)]});
    var pr=m.getBoundingClientRect();var cs=getComputedStyle(m);
    var dr=document.querySelector('.dock').getBoundingClientRect();return JSON.stringify({docH:document.documentElement.scrollHeight,mainH:Math.round(pr.height),padB:cs.paddingBottom,edge:document.body.dataset.edge,clearB:getComputedStyle(document.body).getPropertyValue('--dock-clear-bottom'),dock:[Math.round(dr.top),Math.round(dr.height)],kids:kids.slice(-6)})})()`));
  console.log('islands', await ev(`JSON.stringify([].slice.call(document.querySelectorAll('[data-palette]')).slice(0,6).map(function(p){var e=p.querySelector('.panel');if(!e)return null;var c=getComputedStyle(e);return [p.getAttribute('data-palette'),c.backgroundColor,c.color,getComputedStyle(p).getPropertyValue('--paper').trim(),getComputedStyle(p).getPropertyValue('--ink').trim()]}))`));
  console.log('pal', await ev(`(async function(){var w=ms=>new Promise(r=>setTimeout(r,ms));
    var paper=function(){return getComputedStyle(document.documentElement).getPropertyValue('--paper').trim()};
    var before=paper();
    var b=document.querySelector('[data-palette-id="sunset"]');
    if(!b) return 'NO BUTTON';
    b.click(); await w(250);
    var after=paper();
    var d=document.querySelector('[data-palette-id="default"]');
    if(d) d.click();
    return JSON.stringify({before:before,after:after,attr:document.documentElement.getAttribute('data-palette')})})()`));
  console.log('paldom', await ev(`(function(){var p=document.querySelector('[data-palette]');if(!p)return 'none';
    var nested=document.querySelectorAll('.panel .panel').length;
    var d=0,e=p.querySelector('.panel');while(e){d++;e=e.querySelector('.panel')}
    return JSON.stringify({nested:nested,depth:d,html:p.innerHTML.slice(0,260)})})()`));
  console.log('dockstate', await ev(`(function(){var d=document.querySelector('.dock');if(!d)return 'none';var r=d.getBoundingClientRect();
    return JSON.stringify({cls:d.className,w:Math.round(r.width),h:Math.round(r.height),vw:innerWidth,
      links:d.querySelectorAll('.dock-link').length,subs:d.querySelectorAll('.dock-sub').length,
      brand:Math.round((d.querySelector('.dock-brand')||{getBoundingClientRect:function(){return{width:-1}}}).getBoundingClientRect().width)})})()`));
  console.log('brandalign', await ev(`(async function(){var w=ms=>new Promise(r=>setTimeout(r,ms));
    window.__dock.place('left'); await w(1300);
    var mid=function(el){var r=el.getBoundingClientRect();return [Math.round(r.left+r.width/2),Math.round(r.width)]};
    var mark=document.querySelector('.dock-brand-mark'), brand=document.querySelector('.dock-brand');
    var link=document.querySelector('.dock-link'), gear=document.querySelector('.dock-gear');
    var txt=document.querySelector('.dock-brand-text');
    return JSON.stringify({mark:mark?mid(mark):null,brand:brand?mid(brand):null,link:link?mid(link):null,gear:gear?mid(gear):null,
      txt:txt?getComputedStyle(txt).maxWidth:null,gap:brand?getComputedStyle(brand).gap:null,
      markBorder:mark?getComputedStyle(mark).borderTopWidth:null,markBg:mark?getComputedStyle(mark).backgroundColor:null,
      img:mark&&mark.querySelector('img')?[Math.round(mark.querySelector('img').getBoundingClientRect().width),mark.querySelector('img').getAttribute('src')]:null})})()`));
  console.log('edges', await ev(`(async function(){var w=ms=>new Promise(r=>setTimeout(r,ms));
    window.__dock.place('left'); await w(1300);
    var h=document.querySelector('.section-head'); var hs=getComputedStyle(h); var b=getComputedStyle(h,'::before');
    var rail=document.querySelector('.dock').getBoundingClientRect();
    var slide=document.querySelector('.carousel.is-bleed .carousel-slide'); var sr=slide?slide.getBoundingClientRect():null;
    var cap=slide?slide.querySelector('figcaption'):null;
    return JSON.stringify({head:[Math.round(h.getBoundingClientRect().left),Math.round(h.getBoundingClientRect().right)],
      ruleL:hs.getPropertyValue('--rule-l'),ruleR:hs.getPropertyValue('--rule-r'),before:[b.left,b.right,b.width],
      rail:[Math.round(rail.left),Math.round(rail.right)],slide:sr?[Math.round(sr.left),Math.round(sr.right)]:null,
      capPad:cap?getComputedStyle(cap).paddingLeft+'/'+getComputedStyle(cap).paddingRight:null})})()`));
  console.log('palmeasure', await ev(`(function(){var o=[];
    document.querySelectorAll('#palettes .v5-pal, #palettes .v5-pal *').forEach(function(el){
      if(!/^(SPAN|I|SMALL|B)$/.test(el.tagName))return; var r=el.getBoundingClientRect();
      if(el.scrollWidth>el.clientWidth+1||el.scrollHeight>el.clientHeight+1) o.push([el.tagName+'.'+String(el.className).split(' ')[0],Math.round(r.width),el.clientWidth,el.scrollWidth,el.clientHeight,el.scrollHeight,(el.textContent||'').trim().slice(0,22)]);
    });
    var t=document.querySelector('#palettes .v5-pal-tile'); var tr=t?t.getBoundingClientRect():null;
    return JSON.stringify({tile:tr?[Math.round(tr.width),Math.round(tr.height)]:null,cut:o.slice(0,14)})})()`));
  console.log('reduce', await ev(`(async function(){var w=ms=>new Promise(r=>setTimeout(r,ms));
    var off = window.DS && DS.motionOff ? DS.motionOff() : null;
    scrollTo({top:Math.round(document.documentElement.scrollHeight/2),behavior:'instant'}); await w(600);
    var anims=document.getAnimations().length;
    var boxes=[].slice.call(document.querySelectorAll('[data-lottie]'));
    var paused=boxes.filter(function(b){return b.__anim && b.__anim.isPaused}).length;
    return JSON.stringify({motionOff:off,anims:anims,boxes:boxes.length,paused:paused})})()`));
  console.log('pdfstate', await ev(`(async function(){var w=ms=>new Promise(r=>setTimeout(r,ms));
    var box=document.querySelector('[data-pdf]'); box.scrollIntoView({block:'center',behavior:'instant'}); await w(3000);
    var n=box.querySelector('[data-pdf-note]');
    return JSON.stringify({started:!!box.__pdf, err:box.getAttribute('data-pdf-error'), note:n&&n.textContent, c:[box.querySelector('canvas').width,box.querySelector('canvas').height]})})()`));
  console.log('axe', await ev(`axe.run(document, { runOnly: { type: 'rule', values: ['color-contrast'] } }).then(function(r){ return JSON.stringify(r.violations.map(function(v){ return v.nodes.map(function(n){ return { t: n.target, d: n.any[0] && n.any[0].data }; }); })); })`));
  if (SCROLL) { await ev(`document.querySelector('${SCROLL}').scrollIntoView({behavior:'instant',block:'start'})`); await sleep(800); }
  var shotParams = { format: 'png' };
  if (process.env.CLIP) {
    var clip = JSON.parse(await ev(`(function(){var d=document.querySelector('${process.env.CLIP_SEL || ".dock"}');if(!d)return 'null';var r=d.getBoundingClientRect();
      return JSON.stringify({x:Math.max(0,r.left+scrollX-8),y:Math.max(0,r.top+scrollY-8),width:Math.min(innerWidth,r.width+16),height:Math.min(innerHeight-140,r.height+16),scale:${Number(process.env.SCALE)||2}})})()`));
    if (clip) shotParams.clip = clip;
  }
  const shot = await send('Page.captureScreenshot', shotParams);
  fs.writeFileSync(OUT, Buffer.from(shot.data, 'base64'));
  console.log('errs', errs);
  ws.close(); chrome.kill(); process.exit(0);
})().catch(e => { console.error('ERR', e && e.message); try { chrome.kill(); } catch (_) { } process.exit(1); });
