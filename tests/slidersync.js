const { spawn } = require('child_process');
const PORT=11550;
const chrome=spawn('google-chrome',['--headless=new','--disable-gpu','--no-sandbox','--disable-extensions','--hide-scrollbars','--remote-debugging-port='+PORT,'--remote-allow-origins=*','--user-data-dir=/tmp/ss2-'+Date.now(),'--window-size=1440,900','about:blank'],{stdio:'ignore'});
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
 const mouse=async(type,x,y,buttons=0)=>{await send('Input.dispatchMouseEvent',{type,x,y,button:'left',buttons,clickCount:type==='mousePressed'?1:0});};
 await send('Emulation.setDeviceMetricsOverride',{width:1440,height:900,deviceScaleFactor:1,mobile:false});
 await send('Page.navigate',{url:'https://lordreset.duckdns.org/test/'});
 for(let i=0;i<120;i++){if((await ev("document.querySelectorAll('#app .section').length"))>=6)break;await sleep(120);}await sleep(900);
 await ev("document.documentElement.style.scrollBehavior='auto';(function(){var f=document.querySelector('#parts .slider-field.dynamic');f.scrollIntoView({block:'center'})})()");await sleep(800);
 const r=JSON.parse(await ev("(function(){var t=document.querySelector('#parts .slider-field.dynamic .slider-track').getBoundingClientRect();return JSON.stringify([Math.round(t.left),Math.round(t.top),Math.round(t.width),Math.round(t.height)])})()"));
 const read=()=>ev(`(function(){var f=document.querySelector('#parts .slider-field.dynamic');var t=f.querySelector('.slider-track').getBoundingClientRect();var th=f.querySelector('.slider-thumb').getBoundingClientRect();var fl=f.querySelector('.slider-fill').getBoundingClientRect();
   return JSON.stringify({thumb:+(th.left+th.width/2-t.left).toFixed(1),fill:+(fl.left+fl.width-t.left).toFixed(1),pn:+(parseFloat(f.querySelector('.slider-track').style.getPropertyValue('--pn'))*100).toFixed(1),cls:f.className})})()`);
 await mouse('mousePressed', r[0]+r[2]*0.2, r[1]+r[3]/2, 1); await sleep(60);
 let worst=0, samples=[];
 for(let i=1;i<=10;i++){
   const x=r[0]+r[2]*(0.2+i*0.06);
   await mouse('mouseMoved', x, r[1]+r[3]/2, 1);
   await sleep(16); // one frame: simulate a live drag
   const s=JSON.parse(await read());
   const d=Math.abs(s.thumb-s.fill);
   worst=Math.max(worst,d); samples.push(s);
 }
 await mouse('mouseReleased', r[0]+r[2]*0.8, r[1]+r[3]/2, 0); await sleep(400);
 P('the thumb and the fill move in sync during a drag', worst<=1.5, {worst, first:samples[0], last:samples[samples.length-1]});
 P('the thumb has no settle transition while in hand', samples[0].cls.indexOf('is-dragging')>=0, samples[0].cls);
 const rel=JSON.parse(await read());
 P('it settles at the release value with the transition back on', rel.cls.indexOf('is-dragging')<0, rel);
 console.log('FAILS',fails);
 ws.close();chrome.kill();process.exit(fails?1:0);
})().catch(e=>{console.error('ERR',e&&e.message);try{chrome.kill();}catch(_){}process.exit(1);});
