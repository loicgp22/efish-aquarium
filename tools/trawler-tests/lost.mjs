import {launch,dev,tick,vis,txt,check,summary,sleep} from './tlib.mjs';
const {browser,ctx}=await launch();
const H=await dev(ctx,'mode=host&code=LOST&net=bc&len=12',{w:800,h:500,name:'t'});
await H.waitForFunction(()=>!document.getElementById('lobby').hidden,null,{timeout:90000,polling:200});
const s=await dev(ctx,'mode=join&code=LOST&net=bc&name=Awa',{w:390,h:700,name:'s'});
const pump=async(n)=>{for(let k=0;k<n;k++){await tick(H,2);await tick(s,1);await sleep(5)}};
await pump(15); await H.click('#lStart'); await pump(40);
check('season running on the student', await s.evaluate(()=>__tr.S.running&&document.getElementById('joinScr').hidden));
for(let k=0;k<130;k++){await tick(s,1,40);await sleep(2)}   // teacher screen stops (closed / background tab)
const m=await s.evaluate(()=>({scr:!document.getElementById('joinScr').hidden,msg:document.getElementById('joinMsg').innerText,role:document.getElementById('jRole').hidden}));
check('student is told when the teacher screen stops', m.scr&&/Lost touch/.test(m.msg)&&m.role, m.msg.replace(/\n/g,' '));
await s.screenshot({path:'lost.jpg',type:'jpeg',quality:70});
await pump(30);
check('message clears by itself when the teacher screen is back', await s.evaluate(()=>document.getElementById('joinScr').hidden&&__tr.S.running));
check('no script errors', !H.errs.length&&!s.errs.length, [...H.errs,...s.errs].join(' | '));
summary(); await browser.close();
