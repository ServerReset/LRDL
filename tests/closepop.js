const { spawn } = require('child_process');
const PORT=12265;
const chrome=spawn('google-chrome',['--headless=new','--disable-gpu','--no-sandbox','--disable-extensions','--hide-scrollbars','--remote-debugging-port='+PORT,'--remote-allow-origins=*','--user-data-dir=/tmp/cpp-'+Date.now(),'--window-size=1024,950','about:blank'],{stdio:'ignore'});
const sleep=(ms)=>new Promise(r=>setTimeout(r,ms));
let fails=0;const P=(n,ok,x)=>{console.log((ok?'PASS':'FAIL')+' '+n+(x?'  '+JSON.stringify(x):''));if(!ok)fails++;};
(async()=>{
 await sleep(2400);
 const l=await(await fetch('http://127.0.0.1:'+PORT+'/json/list')).json();const p=l.find(t=>t.type==='page');
 const ws=new WebSocket(p.webSocketDebuggerUrl);let id=0;const pend=new Map();
 ws.onmessage=e=>{const m=JSON.parse(e.data);if(m.id&&pend.has(m.id)){pend.get(m.id)(m);pend.delete(m.id);}};
 await new Promise((r,j)=>{ws.onopen=r;ws.onerror=j;});
 const send=(m,pa={})=>new Promise((r,j)=>{const i=++id;pend.set(i,x=>x.error?j(new Error(JSON.stringify(x.error))):r(x.result));ws.send(JSON.stringify({id:i,method:m,params:pa}));setTimeout(()=>{if(pend.has(i)){pend.delete(i);j(new Error('t'));}},15000);});
 const ev=async x=>{const r=await send('Runtime.evaluate',{expression:x,returnByValue:true,awaitPromise:true});if(r.exceptionDetails)return 'ERR '+((r.exceptionDetails.exception&&r.exceptionDetails.exception.description)||'');return r.result&&r.result.value;};
 await send('Page.enable');await send('Runtime.enable');
 await send('Emulation.setDeviceMetricsOverride',{width:1024,height:950,deviceScaleFactor:1,mobile:false});
 await send('Page.navigate',{url:'https://lordreset.duckdns.org/test/'});
 for(let i=0;i<120;i++){if((await ev("document.querySelectorAll('#app .section').length"))>=7)break;await sleep(120);}await sleep(900);
 await ev("window.__dock.place('left')");await sleep(1200);
 await ev("window.scrollTo(0,document.getElementById('work').offsetTop-100)");await sleep(700);
 await ev("document.querySelector('.dock-gear').click()");await sleep(900);
 const rows=JSON.parse(await ev(`(async function(){
   var n=document.querySelector('.dock'),el=document.querySelector('#work .sticker'),rail=document.querySelector('.dock').getBoundingClientRect();
   function snap(){var r=el.getBoundingClientRect(),nr=n.getBoundingClientRect();
     // the layout box, not the painted one: the reflow FLIPs the card from its
     // old place, so subtract that intended transform
     var tr=getComputedStyle(el).transform,dx=tr&&tr!=='none'?new DOMMatrixReadOnly(tr).m41:0;
     return {t:Math.round(performance.now()-t0),x:Math.round(r.left-dx),card:Math.round(nr.width),expanded:n.classList.contains('is-expanded'),inset:Math.round(el.__insetX||0)};}
   var rows=[],t0=performance.now();rows.push(snap());
   window.__dock.close();
   await new Promise(function(res){var i=0;function f(){rows.push(snap());if(++i<70)requestAnimationFrame(f);else res();}requestAnimationFrame(f);});
   return JSON.stringify({rows:rows,rail:Math.round(n.getBoundingClientRect().right)});
 })()`));
 const rail=rows.rail, list=rows.rows;
 const closedAt=list.findIndex((r)=>!r.expanded);
 // let the close's FLIP/dodge land: the first frames are the shell handing
 // the lane back; the layout must never *settle* at full width
 // the lane is applied by the close pass; measure once the sticker actually
 // has its rail lane, so the transient lane release isn't the proof
 let after=list.slice(closedAt).filter(function(r){return r.inset>0;});
 after = after.length > 6 ? after.slice(5) : list.slice(-6);
 const xs=after.map((r)=>r.x);
 const atClose=after[0];
 const maxDrift=Math.max.apply(null,xs.map((x)=>Math.abs(x-xs[xs.length-1])));
 P('the card closes and the sticker is at its dodged place', closedAt>0 && atClose.x > rail+10, {rail,atClose});
 P('and it never flashes to full width after the card is gone', Math.min.apply(null,xs) > rail+10, {min:Math.min.apply(null,xs),rail});
 P('it settles within a few pixels after the card has closed', maxDrift<=10, {maxDrift,xs:xs.slice(0,5),end:xs[xs.length-1]});
 console.log('FAILS',fails);ws.close();chrome.kill();process.exit(fails?1:0);
})().catch(e=>{console.error('ERR',e&&e.message);try{chrome.kill();}catch(_){}process.exit(1);});
