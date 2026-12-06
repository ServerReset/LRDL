const { spawn } = require('child_process');
const PORT=10910;
const chrome=spawn('google-chrome',['--headless=new','--disable-gpu','--no-sandbox','--disable-extensions','--remote-debugging-port='+PORT,'--remote-allow-origins=*','--user-data-dir=/tmp/ro-'+Date.now(),'--window-size=1440,1000','about:blank'],{stdio:'ignore'});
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
 await send('Page.navigate',{url:'https://lordreset.duckdns.org/test/'});
 for(let i=0;i<120;i++){if((await ev("document.querySelectorAll('#app .section').length"))>=6)break;await sleep(120);}await sleep(800);
 for (const edge of ['left','right']) {
   for (const w of [320,390,768,1024,1280,1440,1920]) {
     await send('Emulation.setDeviceMetricsOverride',{width:w,height:900,deviceScaleFactor:1,mobile:w<700});
     await sleep(400);
     await ev("window.__dock.place('"+edge+"')");await sleep(900);
     const r=JSON.parse(await ev(`(function(){var d=document.documentElement;var over=[];
       function clipped(e){for(var p=e.parentElement;p&&p!==document.body;p=p.parentElement){var cs=getComputedStyle(p);if(cs.overflowX==='hidden'||cs.overflowX==='clip')return true}return false}
       document.querySelectorAll('#app *').forEach(function(e){if(e.closest('.marquee')||e.closest('.is-bleed')||e.hasAttribute('data-bleed')||e.closest('.code')||e.closest('pre'))return;var b=e.getBoundingClientRect();if(b.width&&b.right>innerWidth+1&&!clipped(e))over.push((e.className||e.tagName).toString().slice(0,24)+':'+Math.round(b.right))});
       return JSON.stringify({sw:d.scrollWidth,cw:d.clientWidth,x:scrollX,over:over.slice(0,3)});})()`));
     P(edge+' '+w+': no sideways overflow', r.sw<=r.cw+1 && r.x===0 && r.over.length===0, r);
   }
 }
 console.log('FAILS',fails);
 ws.close();chrome.kill();process.exit(fails?1:0);
})().catch(e=>{console.error('ERR',e&&e.message);try{chrome.kill();}catch(_){}process.exit(1);});
