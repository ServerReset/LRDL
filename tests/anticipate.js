const { spawn } = require('child_process');
const PORT=12125;
const chrome=spawn('google-chrome',['--headless=new','--disable-gpu','--no-sandbox','--disable-extensions','--hide-scrollbars','--remote-debugging-port='+PORT,'--remote-allow-origins=*','--user-data-dir=/tmp/an-'+Date.now(),'--window-size=1024,900','about:blank'],{stdio:'ignore'});
const sleep=(ms)=>new Promise(r=>setTimeout(r,ms));
let fails=0;const P=(n,ok,x)=>{console.log((ok?'PASS':'FAIL')+' '+n+(x?'  '+JSON.stringify(x):''));if(!ok)fails++;};
(async()=>{
 await sleep(2400);
 const l=await(await fetch('http://127.0.0.1:'+PORT+'/json/list')).json();const p=l.find(t=>t.type==='page');
 const ws=new WebSocket(p.webSocketDebuggerUrl);let id=0;const pend=new Map();
 ws.onmessage=e=>{const m=JSON.parse(e.data);if(m.id&&pend.has(m.id)){pend.get(m.id)(m);pend.delete(m.id);}};
 await new Promise((r,j)=>{ws.onopen=r;ws.onerror=j;});
 const send=(m,pa={})=>new Promise((r,j)=>{const i=++id;pend.set(i,x=>x.error?j(new Error(JSON.stringify(x.error))):r(x.result));ws.send(JSON.stringify({id:i,method:m,params:pa}));setTimeout(()=>{if(pend.has(i)){pend.delete(i);j(new Error('t'));}},12000);});
 const ev=async x=>{const r=await send('Runtime.evaluate',{expression:x,returnByValue:true,awaitPromise:true});if(r.exceptionDetails)return 'ERR '+((r.exceptionDetails.exception&&r.exceptionDetails.exception.description)||'');return r.result&&r.result.value;};
 await send('Page.enable');await send('Runtime.enable');
 await send('Emulation.setDeviceMetricsOverride',{width:1024,height:900,deviceScaleFactor:1,mobile:false});
 await send('Page.navigate',{url:'https://lordreset.duckdns.org/test/'});
 for(let i=0;i<120;i++){if((await ev("document.querySelectorAll('#app .section').length"))>=7)break;await sleep(120);}await sleep(900);
 await ev("window.__dock.place('right')");await sleep(1200);
 await ev("window.scrollTo(0,document.getElementById('parts').offsetTop+500)");await sleep(900);
 // a card whose top is just below the rail: it must not have moved yet
 const r=JSON.parse(await ev(`(function(){var rail=document.querySelector('.dock').getBoundingClientRect();var out=[];document.querySelectorAll('#parts .panel').forEach(function(c){var b=c.getBoundingClientRect();if(b.top>rail.bottom+2&&b.top<rail.bottom+70)out.push({lane:Math.round(c.__insetX||0),gap:Math.round(b.top-rail.bottom)})});return JSON.stringify(out)})()`));
 P('a card below the rail has not been pre-shifted', r.every((c)=>c.lane===0), r);
 // and nothing below the rail anywhere on the page is pre-shifted
 const r2=JSON.parse(await ev(`(function(){var rail=document.querySelector('.dock').getBoundingClientRect();var bad=0,total=0;document.querySelectorAll('#app [data-lrdl]').forEach(function(c){var b=c.getBoundingClientRect();if(!b.width||b.top<=rail.bottom+2)return;total++;if((c.__insetX||0)>1)bad++});return JSON.stringify({below:total,moved:bad})})()`));
 P('nothing below the rail is pre-shifted anywhere', r2.moved===0, r2);
 console.log('FAILS',fails);ws.close();chrome.kill();process.exit(fails?1:0);
})().catch(e=>{console.error('ERR',e&&e.message);try{chrome.kill();}catch(_){}process.exit(1);});
