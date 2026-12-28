import {open} from './lib.mjs';
import fs from 'fs';
const FILM=process.argv[2]==='film';
const {browser,page}=await open(1080,1350,'code=COPO&temp=19&warm=0&gear=trawl%2Cgillnet%2Ctroll&len=12&enf=2&ind=1&closed=1&quota=600&go=1');
const tick=async(n)=>{await page.evaluate(n=>{for(let i=0;i<n;i++)window.__tick(33.333)},n)};
const pick=()=>page.evaluate(()=>{const T=window.__tr,b=T.B;const m=T.FISH.filter(f=>!f.caught&&f.kind==='mackerel').map(f=>f.holder.position);let best=null,bs=-1;
 for(const a of m){if(Math.abs(a.x)>60||a.z<-40||a.z>32)continue;let n=0,cx=0,cz=0;for(const c of m)if(Math.hypot(a.x-c.x,a.z-c.z)<7){n++;cx+=c.x;cz+=c.z}
  let clear=true;for(const r of T.REEFS)if(Math.hypot(r.x-cx/n,r.z-cz/n)<r.r*0.5+5)clear=false; if(!clear)continue;
  const d=Math.hypot(a.x-b.pos.x,a.z-b.pos.z); if(window.__c&&Math.hypot(cx/n-window.__c.x,cz/n-window.__c.z)>10)continue;
  if(n>bs){bs=n;best={x:cx/n,z:cz/n,n}}}
 if(best)window.__c=best;return window.__c});
await page.evaluate(()=>{const T=window.__tr;window.__go=(x,z)=>{T.B.target={x,z}};window.__d=(x,z)=>Math.hypot(T.B.pos.x-x,T.B.pos.z-z)});
let c=await pick(); console.log('cluster',c);
for(let s=0;s<200;s++){c=await pick();await page.evaluate(c=>__go(c.x,c.z),c);await tick(5);if(await page.evaluate(c=>__d(c.x,c.z)<30,c))break}
console.log(await page.evaluate(()=>JSON.stringify({p:[__tr.B.pos.x|0,__tr.B.pos.z|0],day:__tr.S.day,t:__tr.S.t|0})),c);
fs.rmSync('fr',{recursive:true,force:true});fs.mkdirSync('fr');
let f=0; const every=FILM?1:15;
const roll=async(n)=>{for(let i=0;i<n;i++){await tick(1);if(f%every===0)await page.screenshot({path:`fr/${String(Math.floor(f/every)).padStart(4,'0')}.jpg`,type:'jpeg',quality:FILM?93:75});f++}};
await roll(55);                    // cruising in
await page.click('#bMain'); await roll(1);
let past=null;
for(let s=0;s<420;s++){ if(!past&&s%10===0){c=await pick();const st=await page.evaluate(c=>{const b=__tr.B;const dx=c.x-b.pos.x,dz=c.z-b.pos.z,l=Math.hypot(dx,dz);if(l<5){const h=b.heading;const t={x:b.pos.x+Math.sin(h)*17,z:b.pos.z+Math.cos(h)*17};__go(t.x,t.z);return t}__go(c.x,c.z);return null},c);if(st)past=st}
  await roll(1); if(past&&await page.evaluate(p=>__d(p.x,p.z)<2.5,past)){console.log('end tow f',f);break}}
await page.evaluate(()=>{window.__plan={h:__tr.B.heading}});
// swing to starboard with the net trailing
await page.evaluate(()=>{const p=window.__plan,h=p.h-1.25;__go(__tr.B.pos.x+Math.sin(h)*40,__tr.B.pos.z+Math.cos(h)*40)});
await roll(120);
await page.click('#bMain'); await roll(75);
console.log('frames',f,await page.evaluate(()=>JSON.stringify({hold:__tr.S.holdKg|0,act:__tr.S.active})));
await browser.close();
