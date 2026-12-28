import {open} from './lib.mjs';
const {browser,page}=await open();
const tick=async(n)=>{await page.evaluate(async n=>{for(let i=0;i<n;i++)window.__tick(33.333)},n)};
const info=()=>page.evaluate(()=>{const T=window.__tr,b=T.B;return JSON.stringify({p:[b.pos.x.toFixed(0),b.pos.z.toFixed(0)],h:b.heading.toFixed(2),sp:b.speed.toFixed(1),act:T.S.active,hold:T.S.holdKg|0,day:T.S.day,t:T.S.t|0,npc:T.NPCS.map(n=>[n.type,n.pos.x|0,n.pos.z|0])})});
// densest sardinella cluster
const tgt=await page.evaluate(()=>{const T=window.__tr;const m=T.FISH.filter(f=>!f.caught&&f.kind==='mackerel').map(f=>f.holder.position);let best=null,bn=-1;for(const a of m){let n=0;for(const c of m)if(Math.hypot(a.x-c.x,a.z-c.z)<12)n++;if(n>bn){bn=n;best=a}}window.__tgt={x:best.x,z:best.z};return [best.x,best.z,bn]});
console.log('tgt',tgt, await info());
await page.evaluate(()=>{window.__tr.B.target={...window.__tgt}});
await tick(60); console.log(await info());
let i=0; const shot=async()=>{await page.screenshot({path:`r${i++}.jpg`,quality:70,type:'jpeg'})};
await shot();
for(let s=0;s<40;s++){await tick(30); const d=await page.evaluate(()=>{const b=window.__tr.B,t=window.__tgt;return Math.hypot(b.pos.x-t.x,b.pos.z-t.z)}); if(d<28)break;}
console.log('near',await info()); await shot();
await page.click('#bMain'); await tick(45); await shot(); console.log(await info());
await page.evaluate(()=>{const b=window.__tr.B,t=window.__tgt;const dx=t.x-b.pos.x,dz=t.z-b.pos.z,l=Math.hypot(dx,dz);b.target={x:t.x+dx/l*14,z:t.z+dz/l*14}});
for(let s=0;s<5;s++){await tick(40); await shot(); console.log(await info());}
await browser.close();
