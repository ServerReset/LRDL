const { spawn } = require('child_process');
const PORT=11510;
const chrome=spawn('google-chrome',['--headless=new','--disable-gpu','--no-sandbox','--disable-extensions','--hide-scrollbars','--remote-debugging-port='+PORT,'--remote-allow-origins=*','--user-data-dir=/tmp/an-'+Date.now(),'--window-size=1024,1000','about:blank'],{stdio:'ignore'});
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
 for(let i=0;i<120;i++){if((await ev("document.querySelectorAll('#app .section').length"))>=6)break;await sleep(120);}await sleep(900);
 await ev("window.__dock.place('left')");await sleep(1100);
 // put the work grid just below the rail's band (approaching) and check it already dodges
 const r=JSON.parse(await ev(`(function(){var n=document.querySelector('.dock').getBoundingClientRect();var g=document.querySelector('#work .auto-grid > *');window.scrollTo(0, g.getBoundingClientRect().top+scrollY-n.bottom-30);return JSON.stringify({railBottom:Math.round(n.bottom)})})()`));
 await sleep(120); await ev("window.__dock.refresh()"); await sleep(400);
 console.log(await ev(`(function(){var n=document.querySelector('.dock').getBoundingClientRect();var c=document.querySelector('#work .auto-grid > *');var r=c.getBoundingClientRect();return JSON.stringify({gap:Math.round(r.top-n.bottom),lane:c.__insetX||0,x:Math.round(r.left)})})()`));
 const st=JSON.parse(await ev(`(function(){var n=document.querySelector('.dock').getBoundingClientRect();var c=document.querySelector('#work .auto-grid > *');var r=c.getBoundingClientRect();return JSON.stringify({gap:Math.round(r.top-n.bottom),lane:c.__insetX||0,x:Math.round(r.left)})})()`));
 P('it starts dodging before it reaches the bar', st.gap>0 && st.gap<70 && st.lane>20, st);
 console.log('FAILS',fails);
 ws.close();chrome.kill();process.exit(fails?1:0);
})().catch(e=>{console.error('ERR',e&&e.message);try{chrome.kill();}catch(_){}process.exit(1);});
