import {launch,dev,tick,sleep,BASE,ROOT} from './tlib.mjs';
const {browser,ctx}=await launch();
const H=await dev(ctx,`mode=host&code=COMP&net=bc&len=12`,{w:640,h:400,name:'t'});
await H.waitForFunction(()=>!document.getElementById('lobby').hidden,null,{timeout:90000,polling:200});
const F=await ctx.newPage(); await F.goto(ROOT+'README.md');
await F.evaluate(()=>{const bc=new BroadcastChannel('trawler-COMP');window.L=[];bc.onmessage=e=>{if(e.data.to==='f0'&&e.data.m.t==='snap')window.L.push(e.data.m)};bc.postMessage({to:'host',from:'f0',m:{t:'hello',name:'A',key:'x'}})});
for(let i=0;i<10;i++){await tick(H,2);await sleep(20)}
await H.click('#lStart'); for(let i=0;i<60;i++){await tick(H,2);await sleep(10)}
console.log(await F.evaluate(()=>{const m=L[L.length-1];const o={total:JSON.stringify(m).length};for(const k in m)o[k]=JSON.stringify(m[k]).length;o.nf=m.f.length;o.n=L.length;o.hasHist=L.filter(x=>x.hist).length;o.histLen=Math.max(...L.filter(x=>x.hist).map(x=>JSON.stringify(x.hist).length),0);return JSON.stringify(o)}));
await browser.close();
