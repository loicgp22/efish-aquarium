import {launch,dev,tick,vis,txt,check,summary,sleep} from './tlib.mjs';
const {browser,ctx}=await launch();
for(const [w,h] of [[360,740],[390,844],[768,1024]]){
const p=await dev(ctx,'code=PHN1&go=1&len=12',{w,h,name:'phone'+w});
await p.waitForFunction(()=>__tr.S.running,null,{timeout:90000,polling:200}); await tick(p,10);
const hudInfo=await p.evaluate(()=>{const ids=['tl','info','ctl','miniMap','legend','graph','feed'];const o={};for(const id of ids){const e=document.getElementById(id);if(!e)continue;const r=e.getBoundingClientRect();o[id]=[Math.round(r.left),Math.round(r.top),Math.round(r.width),Math.round(r.height),getComputedStyle(e).display]}return o});
console.log(w,'HUD',JSON.stringify(hudInfo));
await p.screenshot({path:`phone${w}_play.jpg`,type:'jpeg',quality:70});
await p.evaluate(()=>__tr.endSeason()); await tick(p,5);
const ov=await p.evaluate(()=>{const e=document.getElementById('endBody');const sc=document.getElementById('end');const wide=[...e.querySelectorAll('*')].filter(x=>x.getBoundingClientRect().right>innerWidth+2).slice(0,6).map(x=>x.tagName+'.'+x.className+' '+Math.round(x.getBoundingClientRect().width));return {iw:innerWidth,cardW:Math.round(e.getBoundingClientRect().width),scrollW:sc.scrollWidth,docW:document.documentElement.scrollWidth,wide}});
check(`phone ${w}px: season report fits the screen`, ov.scrollW<=ov.iw+2&&ov.cardW<=ov.iw, JSON.stringify(ov));
await p.screenshot({path:`phone${w}_end.jpg`,type:'jpeg',quality:70});
await p.close();}
summary(); await browser.close();
