const { spawn } = require('child_process');
const PORT=10300+Math.floor(Math.random()*300);
const chrome=spawn('google-chrome',['--headless=new','--disable-gpu','--no-sandbox','--disable-extensions','--hide-scrollbars','--remote-debugging-port='+PORT,'--remote-allow-origins=*','--user-data-dir=/tmp/rl-'+Date.now(),'--window-size=1440,1000','about:blank'],{stdio:'ignore'});
const sleep=(ms)=>new Promise(r=>setTimeout(r,ms));
let fails=0; const P=(n,ok,x)=>{console.log((ok?'PASS':'FAIL')+' '+n+(x?'  '+JSON.stringify(x):'')); if(!ok)fails++;};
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
 const size=async(w)=>{await send('Emulation.setDeviceMetricsOverride',{width:w,height:1000,deviceScaleFactor:1,mobile:false});await sleep(600);};
 await send('Page.navigate',{url:'https://lordreset.duckdns.org/test/'});
 for(let i=0;i<120;i++){if((await ev("document.querySelectorAll('#app .section').length"))>=6)break;await sleep(120);}await sleep(700);
 for (const w of [1440,1280,1100,900]) {
   await size(w);
   for (const edge of ['left','right']) {
     await ev("window.__dock.place('"+edge+"')");await sleep(900);
     const H=await ev("document.body.scrollHeight");
     let bad=[], align=[];
     for (let y=0; y<H-1000; y+=300) {
       await ev("window.scrollTo(0,"+y+")");await sleep(180);
       const r=JSON.parse(await ev(`(function(){
         var n=document.querySelector('.dock').getBoundingClientRect();
         var out=[];
         function painted(e){var cs=getComputedStyle(e);
           var bg=cs.backgroundColor!=='rgba(0, 0, 0, 0)'||cs.backgroundImage!=='none';
           var bd=['Top','Right','Bottom','Left'].some(function(k){return parseFloat(cs['border'+k+'Width'])>0});
           var tx=false;for(var i=0;i<e.childNodes.length;i++){var nd=e.childNodes[i];if(nd.nodeType===3&&nd.textContent.trim()){tx=true;break}}
           return bg||bd||tx;}
         document.querySelectorAll('#app *').forEach(function(e){
           if(e.closest('.dock')||e.hasAttribute('data-bleed')||e.closest('[data-bleed]')||e.closest('.marquee'))return;
           if(!painted(e))return;
           if(!e.getClientRects().length)return;
           var r=e.getBoundingClientRect();if(!r.width||r.height<6||r.bottom<=0||r.top>=innerHeight)return;
           var hit=r.bottom>n.top+1&&r.top<n.bottom-1&&(n.left<innerWidth/2?r.left<n.right-1:r.right>n.left+1);
           if(hit){var t=(e.textContent||'').trim().slice(0,24);out.push((e.tagName+'.'+String(e.className)).slice(0,30)+'|'+t)}
         });
         var a=[];
         document.querySelectorAll('#app .section[id]').forEach(function(s){
           var head=s.querySelector('.section-head');var grid=s.querySelector('.stack');if(!head||!grid)return;
           a.push({id:s.id,d:Math.round(grid.getBoundingClientRect().left-head.getBoundingClientRect().left)});
         });
         return JSON.stringify({under:out.slice(0,3),align:a});})()`));
       if (r.under.length) bad.push({y,...r});
       for (const x of r.align) if (Math.abs(x.d) > 1 && !align.find(z=>z.id===x.id)) align.push(x);
     }
     P(w+' '+edge+' rail: nothing under it', bad.length===0, bad.slice(0,2));
     P(w+' '+edge+' rail: every section stays aligned', align.length===0, align);
   }
 }
 console.log('FAILS',fails);
 ws.close();chrome.kill();process.exit(fails?1:0);
})().catch(e=>{console.error('ERR',e&&e.message);try{chrome.kill();}catch(_){}process.exit(1);});
