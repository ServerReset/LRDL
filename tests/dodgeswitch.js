const { spawn } = require('child_process');
const PORT=10610;
const chrome=spawn('google-chrome',['--headless=new','--disable-gpu','--no-sandbox','--disable-extensions','--hide-scrollbars','--remote-debugging-port='+PORT,'--remote-allow-origins=*','--user-data-dir=/tmp/ds-'+Date.now(),'--window-size=1024,1000','about:blank'],{stdio:'ignore'});
const sleep=(ms)=>new Promise(r=>setTimeout(r,ms));
let fails=0;const P=(n,ok,x)=>{console.log((ok?'PASS':'FAIL')+' '+n+(x?'  '+JSON.stringify(x):''));if(!ok)fails++;};
(async()=>{
 await sleep(2500);
 const l=await(await fetch('http://127.0.0.1:'+PORT+'/json/list')).json();
 const p=l.find(t=>t.type==='page');
 const ws=new WebSocket(p.webSocketDebuggerUrl);let id=0;const pend=new Map();
 ws.onmessage=e=>{const m=JSON.parse(e.data);if(m.id&&pend.has(m.id)){pend.get(m.id)(m);pend.delete(m.id);}};
 await new Promise((r,j)=>{ws.onopen=r;ws.onerror=j;});
 const send=(m,pa={})=>new Promise((r,j)=>{const i=++id;pend.set(i,x=>x.error?j(new Error(JSON.stringify(x.error))):r(x.result));ws.send(JSON.stringify({id:i,method:m,params:pa}));setTimeout(()=>{if(pend.has(i)){pend.delete(i);j(new Error('t'));}},12000);});
 await send('Page.enable');await send('Runtime.enable');
 const ev=async x=>{const r=await send('Runtime.evaluate',{expression:x,returnByValue:true,awaitPromise:true});if(r.exceptionDetails)return 'ERR '+((r.exceptionDetails.exception&&r.exceptionDetails.exception.description)||'');return r.result&&r.result.value;};
 await send('Emulation.setDeviceMetricsOverride',{width:1024,height:1000,deviceScaleFactor:1,mobile:false});
 await send('Page.navigate',{url:'https://lordreset.duckdns.org/test/'});
 for(let i=0;i<120;i++){if((await ev("document.querySelectorAll('#app .section').length"))>=6)break;await sleep(120);}await sleep(800);
 await ev("document.documentElement.style.scrollBehavior='auto';document.querySelector('#work').scrollIntoView({block:'start'})");await sleep(600);
 await ev("window.__dock.place('left')");await sleep(1100);await ev("window.__dock.refresh()");await sleep(400);
 const head=()=>ev("Math.round(document.getElementById('work').querySelector('.section-no').getBoundingClientRect().left)");
 const moved=await head();
 P('dodge starts on', moved > 60, {head:moved});
 // open the gear (settings) and toggle the real checkbox, then close the
 // panel: an open card takes its own lane, so measure with it closed
 const toggle = async (want) => JSON.parse(await ev(`(async function(){var w=ms=>new Promise(r=>setTimeout(r,ms));
   var g=document.querySelector('.dock-gear');g.click();await w(700);
   var c=document.querySelector('#lrdl-dodge');var before=c.checked;
   if(before!=!!${want}){c.click();await w(500);}
   var after=c.checked;
   document.dispatchEvent(new KeyboardEvent('keydown',{key:'Escape',bubbles:true}));
   await w(1200);
   window.scrollTo(0, document.querySelector('#work .section-no').getBoundingClientRect().top + window.scrollY - 400);
   await w(900);
   var s=document.getElementById('work').querySelector('.section-no').getBoundingClientRect();
   return JSON.stringify({before:before,after:after,head:Math.round(s.left)});})()`));
 const off = await toggle(false);
 P('the settings switch turns dodge off and the page returns', off.before===true && off.after===false && off.head < 40, off);
 const on = await toggle(true);
 P('and back on moves it out again', on.after===true && on.head > 60, on);
 // reduced motion: same final geometry, no animation
 const rm = JSON.parse(await ev(`(async function(){var w=ms=>new Promise(r=>setTimeout(r,ms));
   var g=document.querySelector('.dock-gear');g.click();await w(700);
   var c=document.querySelector('#lrdl-motion');if(c&&!c.checked){c.click();await w(500);}
   var reduced=c?c.checked:null;
   document.dispatchEvent(new KeyboardEvent('keydown',{key:'Escape',bubbles:true}));await w(1200);
   window.scrollTo(0, document.querySelector('#work .section-no').getBoundingClientRect().top + window.scrollY - 400);
   await w(900);
   var s=document.getElementById('work').querySelector('.section-no').getBoundingClientRect();
   return JSON.stringify({reduced:reduced,head:Math.round(s.left)});})()`));
 console.log('rmdbg', await ev("(function(){var e=document.querySelector('#work .section-no'),r=document.querySelector('.dock').getBoundingClientRect(),b=e.getBoundingClientRect();return JSON.stringify({need:e.__need,inset:e.__insetX,cls:document.querySelector('.dock').className,edge:document.querySelector('.dock').dataset.edge,scroll:Math.round(scrollY),el:[Math.round(b.top),Math.round(b.bottom)],rail:[Math.round(r.top),Math.round(r.bottom)],lane:document.body.dataset.lrdlLane||null,side:document.body.dataset.lrdlSide||null,nomotion:document.documentElement.classList.contains('no-motion')})})()"));
 P('reduced motion: the dodge still lands at the rail', rm.reduced===true && rm.head > 60, rm);
 console.log('FAILS',fails);
 ws.close();chrome.kill();process.exit(fails?1:0);
})().catch(e=>{console.error('ERR',e&&e.message);try{chrome.kill();}catch(_){}process.exit(1);});
