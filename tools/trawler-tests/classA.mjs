import {launch,dev,tick,vis,txt,check,summary,sleep,waterPoint,BASE,ROOT} from './tlib.mjs';
const {browser,ctx}=await launch();
const CODE='CLSA';
// --- teacher: start screen → Whole class → Rules experiment → Open the class
const H=await dev(ctx,`code=${CODE}&net=bc`,{w:1280,h:800,name:'teacher'});
await H.waitForFunction(()=>!document.getElementById('start').hidden,null,{timeout:60000,polling:200});
await H.click('#sMode [data-v="host"]'); await H.evaluate(()=>{document.getElementById('teacher').open=true}); await H.click('.presets [data-p="rules"]');
await Promise.all([H.waitForNavigation({timeout:60000}),H.click('#bStart')]);
await H.waitForFunction(()=>window.__tr&&!document.getElementById('lobby').hidden,null,{timeout:90000,polling:200}); await tick(H,5);
const lob=await H.evaluate(()=>({code:document.getElementById('lCode').textContent,link:document.getElementById('lLink').href,status:document.getElementById('lStatus').textContent,set:document.getElementById('lSettings').textContent,mode:__tr.MODE}));
check('teacher: start screen → class lobby with code, link and settings', lob.mode==='host'&&lob.code===CODE&&/quota/.test(lob.set), JSON.stringify(lob).slice(0,220));
const link=lob.link;
// --- students
const stu=[]; const names=['Awa','Moussa','Fatou','Ibrahima'];
const pump=async(n=1)=>{for(let k=0;k<n;k++){await tick(H,2);for(const s of stu)await tick(s,1);await sleep(5)}};
for(let i=0;i<2;i++){const s=await dev(ctx,link.replace(BASE,'')+'&name='+names[i],{w:390,h:700,name:names[i]}); stu.push(s);}
await pump(15);
const j0=await Promise.all(stu.map(s=>txt(s,'#joinMsg')));
check('students: join from the class link and are told to wait', j0.every(t=>/Waiting for your teacher/.test(t||'')), j0.map(t=>(t||'').slice(0,45)).join(' / '));
let ll=await txt(H,'#lList'); check('teacher lobby lists both students', names.slice(0,2).every(n=>ll.includes(n)), ll.replace(/\n/g,' '));
// student 2 chooses patrol; both vote
await stu[1].click('#jRole [data-r="patrol"]'); await stu[0].click('#jRole [data-v="3"]'); await stu[1].click('#jRole [data-v="3"]'); await pump(10);
ll=await txt(H,'#lList'); const lv=await txt(H,'#lVotes');
check('roles and votes reach the teacher', /patrol/i.test(ll)&&/2 votes/.test(lv), ll.replace(/\n/g,' ')+' | '+lv.replace(/\n/g,' ').slice(0,80));
// student with no name in the link
const anon=await dev(ctx,link.replace(BASE,''),{w:390,h:700,name:'noname'}); stu.push(anon); await pump(12);
const an=await txt(anon,'#joinScr'); ll=await txt(H,'#lList');
check('student without a name still gets a boat', /Waiting/.test(an||''), (an||'').slice(0,80).replace(/\n/g,' ')+' | lobby: '+ll.replace(/\n/g,' '));
await H.screenshot({path:'A_lobby.jpg',type:'jpeg',quality:70}); await stu[0].screenshot({path:'A_join.jpg',type:'jpeg',quality:70});
// --- start
await H.click('#lStart'); await pump(20);
const run=await Promise.all(stu.map(s=>s.evaluate(()=>({run:__tr.S.running,hud:!document.getElementById('hud').hidden,join:document.getElementById('joinScr').hidden}))));
check('teacher starts: every student device switches to the game', run.every(r=>r.run&&r.hud&&r.join), JSON.stringify(run));
const enf=await H.evaluate(()=>__tr.CFG.enf); check('class vote sets the patrol level (Strict)', enf===3, 'enf '+enf);
await stu[0].screenshot({path:'A_student_play.jpg',type:'jpeg',quality:70}); await H.screenshot({path:'A_teacher_play.jpg',type:'jpeg',quality:70});
// --- student steers by tapping the water
const pidx=n=>H.evaluate(n=>__tr.PLAYERS.findIndex(p=>p.name===n),n);
const i0=await pidx('Awa'); const before=await H.evaluate(i=>[__tr.PLAYERS[i].B.pos.x,__tr.PLAYERS[i].B.pos.z],i0);
const wp=await waterPoint(stu[0]); await stu[0].mouse.click(wp[0],wp[1]); await pump(40);
const after=await H.evaluate(i=>[__tr.PLAYERS[i].B.pos.x,__tr.PLAYERS[i].B.pos.z],i0);
check('student taps the water: their boat moves on the teacher screen', Math.hypot(after[0]-before[0],after[1]-before[1])>2, before.map(v=>v.toFixed(1))+' → '+after.map(v=>v.toFixed(1)));
// keyboard on the student device
const h0=await H.evaluate(i=>__tr.PLAYERS[i].B.heading,i0); await stu[0].keyboard.down('d'); await stu[0].keyboard.down('w'); await pump(25); await stu[0].keyboard.up('d'); await stu[0].keyboard.up('w'); await pump(5);
const h1=await H.evaluate(i=>__tr.PLAYERS[i].B.heading,i0); check('student keyboard steering reaches the teacher screen', Math.abs(h1-h0)>0.2, (h1-h0).toFixed(2));
// lower the trawl from the student's button
await stu[0].click('#bMain'); await pump(10);
const act=await H.evaluate(i=>__tr.PLAYERS[i].st.active,i0); const sAct=await stu[0].evaluate(()=>__tr.S.active);
const btn=await txt(stu[0],'#bMain');
check('student lowers the trawl; teacher and student agree', act&&sAct&&/Haul/.test(btn), 'host '+act+' / student '+sAct+' / button "'+btn+'"');
// the boat position the student sees matches the teacher
await pump(30);
const sv=await stu[0].evaluate(()=>{const p=__tr.PLAYERS[__tr.JOIN().idx];return [p.B.pos.x,p.B.pos.z]}); const hv=await H.evaluate(i=>[__tr.PLAYERS[i].B.pos.x,__tr.PLAYERS[i].B.pos.z],i0);
check('student screen shows the same boat position as the teacher', Math.hypot(sv[0]-hv[0],sv[1]-hv[1])<2, sv.map(v=>v.toFixed(1))+' vs '+hv.map(v=>v.toFixed(1)));
await stu[0].click('#bMain'); await pump(10);
const hold=await H.evaluate(i=>__tr.PLAYERS[i].st.holdKg,i0); const shud=await txt(stu[0],'#hud');
check('catch shows on the student HUD', hold>=0 && /kg/.test(shud||''), 'hold '+hold.toFixed(1)+' kg');
// patrol student: inspect
const i1=await pidx('Moussa'); const r1=await H.evaluate(i=>__tr.PLAYERS[i].role,i1);
const pb=await txt(stu[1],'#bMain'); await stu[1].click('#bMain'); await pump(8);
const toastP=await stu[1].evaluate(()=>document.getElementById('toast').textContent);
check('patrol student gets the patrol button and an answer', r1==='patrol'&&/Inspect/.test(pb)&&toastP.length>0, pb+' → "'+toastP.slice(0,70)+'"');
// teacher pause
await H.click('#cPause'); await pump(6);
const pz=await Promise.all(stu.map(s=>s.evaluate(()=>({p:__tr.S.paused,v:!document.getElementById('pause').hidden,t:document.querySelector('#pause h2').textContent}))));
check('teacher pause pauses every student', pz.every(x=>x.p&&x.v), pz[0].t);
await H.click('#bResume'); await pump(6);
check('teacher resume', (await Promise.all(stu.map(s=>s.evaluate(()=>!__tr.S.paused)))).every(Boolean));
// late joiner
const late=await dev(ctx,link.replace(BASE,'')+'&name=Fatou',{w:390,h:700,name:'Fatou'}); stu.push(late); await pump(20);
const lr=await late.evaluate(()=>({run:__tr.S.running,hud:!document.getElementById('hud').hidden,day:__tr.S.day}));
const nh=await H.evaluate(()=>__tr.PLAYERS.length);
check('late joiner goes straight into the running season', lr.run&&lr.hud, JSON.stringify(lr)+' · teacher has '+nh+' boats (incl. placeholder)');
// reload a student (lost wifi / refresh) → same boat, no duplicate
const n0=await H.evaluate(()=>__tr.PLAYERS.filter(p=>p.name.startsWith('Awa')).length);
await Promise.all([stu[0].waitForNavigation(),stu[0].reload()]); await stu[0].waitForFunction(()=>window.__tr,null,{timeout:90000,polling:200}); await pump(20);
const n1=await H.evaluate(()=>__tr.PLAYERS.filter(p=>p.name.startsWith('Awa')).map(p=>p.name+(p.gone?'(gone)':'')));
const rr=await stu[0].evaluate(()=>({run:__tr.S.running,idx:__tr.JOIN().idx}));
check('student refreshes the page: gets their own boat back', n1.length===1&&rr.run, JSON.stringify(n1)+' '+JSON.stringify(rr));
// --- run the season to the end
await H.click('#cSpeed'); await H.click('#cSpeed'); await H.setViewportSize({width:480,height:300}); for(const s of stu) await s.setViewportSize({width:200,height:200});
for(let k=0;k<5000;k++){await tick(H,6,50); if(k%3===0)for(const s of stu)await tick(s,1); await sleep(2); if(k%15===0&&!(await H.evaluate(()=>__tr.S.running)))break}
await pump(15); await H.setViewportSize({width:1280,height:800}); for(const s of stu) await s.setViewportSize({width:390,height:700}); await pump(4);
const he=await vis(H,'end'); const htxt=await txt(H,'#end')||'';
check('teacher gets the class report', he&&/Class season report/.test(htxt), (htxt.match(/Awa|Moussa|Fatou|Boat \d/g)||[]).join(','));
const se=await Promise.all(stu.map(async s=>({v:await vis(s,'end'),t:((await txt(s,'#end'))||'').slice(0,40).replace(/\n/g,' ')})));
check('every student gets their own report', se.every(x=>x.v), JSON.stringify(se));
await H.screenshot({path:'A_teacher_end.jpg',type:'jpeg',quality:70}); await stu[0].screenshot({path:'A_student_end.jpg',type:'jpeg',quality:70,fullPage:true});
const errs=[H,...stu].flatMap(p=>p.errs.map(e=>p.tag+': '+e));
check('no script errors on any device', !errs.length, errs.slice(0,4).join(' | '));
summary(); await browser.close();
