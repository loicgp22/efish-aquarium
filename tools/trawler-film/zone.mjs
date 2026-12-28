import {open} from './lib.mjs';
const {browser,page}=await open(1280,800,'code=COPO&temp=19&warm=0&gear=trawl%2Cgillnet%2Ctroll&len=12&enf=2&ind=1&closed=1&go=1');
const tick=async(n)=>{await page.evaluate(n=>{for(let i=0;i<n;i++)window.__tick(33.333)},n)};
console.log(await page.evaluate(()=>JSON.stringify(__tr.REEFS.map(r=>[r.x|0,r.z|0,+r.r.toFixed(1)]))));
const go=async(x,z,stop)=>{await page.evaluate(([x,z])=>{__tr.B.target={x,z}},[x,z]);for(let s=0;s<150;s++){await tick(8);if(await page.evaluate(([x,z,stop])=>Math.hypot(__tr.B.pos.x-x,__tr.B.pos.z-z)<stop,[x,z,stop]))break}};
const R=await page.evaluate(()=>__tr.REEFS);
// nearest pair of reefs
await go(R[7].x-16,R[7].z-10,2); await tick(20); await page.screenshot({path:'z0.jpg',type:'jpeg',quality:85});
await go(R[0].x-12,R[0].z+4,2); await tick(20); await page.screenshot({path:'z1.jpg',type:'jpeg',quality:85});
await browser.close();
