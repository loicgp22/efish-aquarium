import {launch,dev,tick,vis,txt,check,summary,sleep} from './tlib.mjs';
const {browser,ctx}=await launch();
// 1. student joins a code with no teacher screen open
const s=await dev(ctx,'mode=join&code=NOBODY&net=bc&name=Awa',{w:390,h:700,name:'alone'});
await tick(s,5); await sleep(4500); await tick(s,2);
const m=await txt(s,'#joinMsg'); check('student with no teacher screen open gets a clear message', /No class found/.test(m||''), m);
// 2. student uses the start screen to join (types a name and code)
const s2=await dev(ctx,'code=SEA1',{w:390,h:700,name:'startjoin'});
await s2.waitForFunction(()=>!document.getElementById('start').hidden,null,{timeout:60000,polling:200});
await s2.click('#sMode [data-v="join"]'); await s2.click('#bStart'); await tick(s2,2);
const stay=await s2.evaluate(()=>({mode:__tr.MODE,ph:document.getElementById('sName').placeholder}));
check('join from the start screen without a name asks for one', stay.mode==='solo'&&/name/i.test(stay.ph), JSON.stringify(stay));
await s2.fill('#sName','Fatou'); await s2.fill('#sCode','sea 9!');
const [nav]=await Promise.all([s2.waitForNavigation({timeout:60000}),s2.click('#bStart')]);
check('start-screen join goes to the class code typed (cleaned up)', /mode=join/.test(s2.url())&&/code=SEA9/.test(s2.url())&&/name=Fatou/.test(s2.url()), s2.url().split('?')[1]);
// 3. teacher screen with nobody joined, default settings, starts anyway
const H=await dev(ctx,'mode=host&code=EMPTY&net=bc',{w:1280,h:800,name:'emptyhost'});
await H.waitForFunction(()=>!document.getElementById('lobby').hidden,null,{timeout:90000,polling:200}); await tick(H,5);
const enf0=await H.evaluate(()=>__tr.CFG.enf);
await H.click('#lStart'); await tick(H,10);
check('teacher starts with nobody joined: asks first, then runs', /No students/.test(H.lastDialog||'')&&await H.evaluate(()=>__tr.S.running), H.lastDialog);
check('no class vote: patrol level stays at the default', await H.evaluate(()=>__tr.CFG.enf)===enf0, 'enf '+enf0);
await H.click('#cSpeed'); await H.click('#cSpeed'); await H.setViewportSize({width:400,height:260});
for(let k=0;k<4000;k++){await tick(H,8,50); if(k%15===0&&!(await H.evaluate(()=>__tr.S.running)))break}
await H.setViewportSize({width:1280,height:800}); await tick(H,3);
check('empty class still reaches a report', await vis(H,'end'), ((await txt(H,'#end'))||'').slice(0,50).replace(/\n/g,' '));
// 4. student arrives after the season ended on the teacher screen
const late=await dev(ctx,'mode=join&code=EMPTY&net=bc&name=Late',{w:390,h:700,name:'afterend'}); 
for(let i=0;i<15;i++){await tick(H,2);await tick(late,1);await sleep(10)}
const lt=await late.evaluate(()=>({msg:document.getElementById('joinMsg').textContent,run:__tr.S.running,end:!document.getElementById('end').hidden,hud:!document.getElementById('hud').hidden}));
check('student who joins after the season ended is not dropped into a dead game', !lt.hud||lt.end, JSON.stringify(lt));
const errs=[s,s2,H,late].flatMap(p=>p.errs.map(e=>p.tag+': '+e)); check('no script errors', !errs.length, errs.slice(0,4).join(' | '));
summary(); await browser.close();
