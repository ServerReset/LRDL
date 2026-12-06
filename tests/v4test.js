const { spawn } = require('child_process');
const PORT=10099;
const chrome=spawn('google-chrome',['--headless=new','--disable-gpu','--no-sandbox','--disable-extensions','--remote-debugging-port='+PORT,'--remote-allow-origins=*','--user-data-dir=/tmp/v4t-'+Date.now(),'--window-size=1440,1000','about:blank'],{stdio:'ignore'});
const sleep=(ms)=>new Promise(r=>setTimeout(r,ms));
let fails=0; const P=(n,ok,x)=>{console.log((ok?'PASS':'FAIL')+' '+n+(x?'  '+JSON.stringify(x):'')); if(!ok)fails++;};
(async()=>{
 await sleep(4500);
 const l=await(await fetch('http://127.0.0.1:'+PORT+'/json/list')).json();
 const p=l.find(t=>t.type==='page');
 const ws=new WebSocket(p.webSocketDebuggerUrl);let id=0;const pend=new Map();const errs=[];
 ws.onmessage=e=>{const m=JSON.parse(e.data);if(m.id&&pend.has(m.id)){pend.get(m.id)(m);pend.delete(m.id);}
  if(m.method==='Runtime.exceptionThrown')errs.push(((m.params.exceptionDetails.exception&&m.params.exceptionDetails.exception.description)||'').slice(0,200));};
 await new Promise((r,j)=>{ws.onopen=r;ws.onerror=j;});
 const send=(m,pa={})=>new Promise((r,j)=>{const i=++id;pend.set(i,x=>x.error?j(new Error(JSON.stringify(x.error))):r(x.result));ws.send(JSON.stringify({id:i,method:m,params:pa}));setTimeout(()=>{if(pend.has(i)){pend.delete(i);j(new Error('t'));}},9000);});
 await send('Page.enable');await send('Runtime.enable');
 const ev=async x=>{const r=await send('Runtime.evaluate',{expression:x,returnByValue:true,awaitPromise:true});if(r.exceptionDetails)return 'ERR '+((r.exceptionDetails.exception&&r.exceptionDetails.exception.description)||'');return r.result&&r.result.value;};
 const size=async(w,h,m)=>{await send('Emulation.setDeviceMetricsOverride',{width:w,height:h,deviceScaleFactor:1,mobile:!!m});await sleep(600);};
 await size(1440,1000,false);
 await send('Page.navigate',{url:'https://lordreset.duckdns.org/test/'});
 for(let i=0;i<60;i++){if(await ev("document.querySelectorAll('.section').length>=6"))break;await sleep(200);}await sleep(900);
 const st=JSON.parse(await ev(`(function(){var a=document.getElementById('app');return JSON.stringify({
   sections:a.querySelectorAll('.section').length, h1:a.querySelectorAll('h1').length, h2:a.querySelectorAll('h2').length,
   stickers:a.querySelectorAll('.sticker').length, panels:a.querySelectorAll('.panel').length,
   fields:a.querySelectorAll('.field').length, selects:a.querySelectorAll('.select').length,
   switches:a.querySelectorAll('.switch').length, checks:a.querySelectorAll('.check').length,
   tabs:a.querySelectorAll('.tab').length, carousel:a.querySelectorAll('.carousel').length,
   table:a.querySelectorAll('.table').length, steps:a.querySelectorAll('.step').length,
   dock:!!window.__dock, links:document.querySelectorAll('.dock-link').length,
   unknown:[].slice.call(a.querySelectorAll('.callout b')).filter(function(b){return /Unknown|compile/.test(b.textContent)}).length,
   counter:a.querySelectorAll('.counter').length, eq:a.querySelectorAll('.eq').length, like:a.querySelectorAll('.like').length
 })})()`));
 P('the DSL builds the full page', st.sections===9 && st.h1===1 && st.h2>=6 && st.stickers===6 && st.panels>=6, st);
 P('the playful parts are wired in', st.counter===1 && st.eq===1 && st.like===1, st);
 P('every family is present', st.fields>=3 && st.selects===1 && st.switches===4 && st.checks>=2 && st.tabs===2 && st.carousel===1 && st.table===1 && st.steps===3 && st.unknown===0, st);
 P('the shared dock reads the sections', st.dock && st.links>=7, {dock:st.dock, links:st.links});

 // select is the real component
 const sel=JSON.parse(await ev(`(async function(){var w=ms=>new Promise(r=>setTimeout(r,ms));
   var s=document.querySelector('.select');var b=s.querySelector('[data-select-btn]');b.click();await w(250);
   var open=s.classList.contains("is-open")||!s.querySelector('[data-select-menu]').hidden;
   var opt=s.querySelectorAll('[data-select-opt]')[1];opt.click();await w(300);
   return JSON.stringify({open:open,label:s.querySelector('[data-select-label]').textContent,value:s.querySelector('input').value,selected:opt.getAttribute('aria-selected')});})()`));
 P('the select opens and picks', sel.label.length>0 && sel.selected==='true', sel);

 // tabs switch
 const tab=JSON.parse(await ev(`(async function(){var w=ms=>new Promise(r=>setTimeout(r,ms));
   var tabs=[].slice.call(document.querySelectorAll('.tab'));tabs[1].click();await w(300);
   return JSON.stringify({sel:tabs.map(function(t){return t.getAttribute('aria-selected')}),shown:[].slice.call(document.querySelectorAll('.tabpanel')).filter(function(p){return p.classList.contains('on')}).length});})()`));
 P('tabs select one panel', tab.sel.join()==='false,true' && tab.shown===1, tab);

 // fold opens
 const fold=JSON.parse(await ev(`(async function(){var w=ms=>new Promise(r=>setTimeout(r,ms));
   var d=document.querySelector('.disc');var head=d.querySelector('[data-disc-head]');head.click();await w(350);
   return JSON.stringify({open:d.classList.contains('open'),expanded:head.getAttribute('aria-expanded')});})()`));
 P('the fold opens', fold.open && fold.expanded==='true', fold);

 // responsive
 let bad=[];
 for (const w of [320,390,600,768,900,1024,1280,1440]) {
   await size(w,900,w<760);
   const o=JSON.parse(await ev("(function(){window.scrollTo(9999,0);var x=window.scrollX;window.scrollTo(0,0);return JSON.stringify({x:x,sw:document.documentElement.scrollWidth,cw:document.documentElement.clientWidth})})()"));
   if (o.x>0) bad.push({w,...o});
 }
 P('no sideways scroll from 320 to 1440', bad.length===0, bad);

 // rail dodge (the shared bar)
 await size(1440,1000,false);
 await ev("window.__dock.place('left')"); await sleep(900);
 await ev("document.getElementById('work').scrollIntoView()"); await sleep(700);
 const rail=JSON.parse(await ev(`(function(){var n=document.querySelector('.dock').getBoundingClientRect();
   var under=[].slice.call(document.querySelectorAll('.sticker,.panel')).filter(function(e){var r=e.getBoundingClientRect();return r.bottom>n.top&&r.top<n.bottom&&r.left<n.right-2;}).length;
   return JSON.stringify({under:under,beside:document.querySelectorAll('.beside-left').length,nav:[Math.round(n.left),Math.round(n.right)]});})()`));
 P('the left rail clears the cards', rail.under===0, rail);
 await ev("window.__dock.place('bottom')"); await sleep(700);

 P('no page errors', errs.length===0, errs.slice(0,3));
 console.log('FAILS',fails);
 ws.close();chrome.kill();process.exit(fails?1:0);
})().catch(e=>{console.error('ERR',e&&e.message);try{chrome.kill();}catch(_){}process.exit(1);});
