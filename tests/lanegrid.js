const { spawn } = require('child_process');
const PORT=10870;
const chrome=spawn('google-chrome',['--headless=new','--disable-gpu','--no-sandbox','--disable-extensions','--remote-debugging-port='+PORT,'--remote-allow-origins=*','--user-data-dir=/tmp/lg-'+Date.now(),'--window-size=1920,1000','about:blank'],{stdio:'ignore'});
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
 const size=async w=>{await send('Emulation.setDeviceMetricsOverride',{width:w,height:1000,deviceScaleFactor:1,mobile:false});await sleep(400);};
 await send('Page.navigate',{url:'https://lordreset.duckdns.org/test/'});
 for(let i=0;i<120;i++){if((await ev("document.querySelectorAll('#app .section').length"))>=6)break;await sleep(120);}await sleep(800);
 const head=()=>ev("Math.round(document.getElementById('work').querySelector('.section-head').getBoundingClientRect().left)");
 for (const w of [1920,1440,1366,1280,1024,900]) {
   await size(w);
   await ev("window.__dock.place('top')");await sleep(900);
   const before=await head();
   await ev("window.__dock.place('left')");await sleep(1000);
   const after=await head();
   const rail=JSON.parse(await ev("(function(){var n=document.querySelector('.dock').getBoundingClientRect();return JSON.stringify([Math.round(n.left),Math.round(n.right)])})()"));
   P(w+': docking left moves the whole column', after - before >= 30 && after >= rail[1] + 16, {before, after, moved: after-before, rail});
 }
 await size(1440);
 await ev("window.__dock.place('left')");await sleep(900);
 const on=await head();
 await ev("window.__dock.dodge(false)");await sleep(900);
 const off=await head();
 await ev("window.__dock.dodge(true)");await sleep(900);
 const back=await head();
 P('1440: the switch turns the lane off and on', on>off+20 && Math.abs(back-on)<=2, {on,off,back});
 console.log('FAILS',fails);
 ws.close();chrome.kill();process.exit(fails?1:0);
})().catch(e=>{console.error('ERR',e&&e.message);try{chrome.kill();}catch(_){}process.exit(1);});
