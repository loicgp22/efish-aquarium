import {open} from './lib.mjs';
const {browser,page}=await open();
console.log(await page.evaluate(()=>{const T=window.__tr,b=T.B;const k={};T.FISH.forEach(f=>{k[f.kind]=(k[f.kind]||0)+1});
 return JSON.stringify({pos:[b.pos.x|0,b.pos.z|0],k,S:Object.keys(T.S),B:Object.keys(b),npc:T.NPCS.map(n=>Object.keys(n)).slice(0,1),npcs:T.NPCS.length,vil:JSON.stringify(T.VIL).slice(0,300),reefs:JSON.stringify(T.REEFS).slice(0,300)})}));
await page.screenshot({path:'s0.jpg',quality:85,type:'jpeg'});
await browser.close();
