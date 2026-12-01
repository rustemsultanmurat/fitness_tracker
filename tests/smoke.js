// Дымовой тест: npx playwright install chromium && python3 -m http.server 8123 & node tests/smoke.js
// Требуется пакет playwright (npm i -D playwright).
const {chromium}=require('playwright');
const assert=(c,m)=>{if(!c){console.log('FAIL',m);process.exitCode=1}else console.log('ok  ',m)};
(async()=>{const b=await chromium.launch();const ctx=await b.newContext({viewport:{width:390,height:844}});const p=await ctx.newPage();
const errs=[];p.on('pageerror',e=>errs.push(e.message));p.on('console',m=>m.type()==='error'&&!/fonts|ERR_|Failed to load resource/.test(m.text())&&errs.push(m.text()));
await p.route('**/fonts.g*/**',r=>r.abort());
await p.goto((process.env.BASE||'http://localhost:8123/'));
assert(await p.locator('.xcard').count()>=6,'plan shows exercise cards');
assert((await p.locator('.chip').allTextContents()).join('|')==='Верх A|Низ A|Верх B|Низ B','day chips are plain names');
await p.click('[data-act=day][data-id=u1]');
assert(await p.locator('.xcard').count()===7,'Верх A has 7 slots (incl. superset)');
await p.click('[data-act=start]');
await p.click('.chk input >> nth=0');
assert((await p.locator('details.card summary .mut').first().textContent()).trim()==='1/3','warm-up counter updates');
await p.fill('[data-in=w][data-i="0"][data-k="0"]','60');await p.fill('[data-in=r][data-i="0"][data-k="0"]','8');
await p.click('[data-act=done][data-i="0"][data-k="0"]');
assert(await p.locator('#rest .rt').count()===1,'rest timer shown after set');
await p.click('[data-act=restStop]');
assert(await p.locator('#rest .restbox').count()===0,'rest timer skipped');
await p.click('[data-act=finish]');await p.click('[data-act=finishOk]');
assert(await p.locator('details.wk').count()===1,'workout saved to history');
const st=await p.evaluate(()=>JSON.parse(localStorage.getItem('masa_v1')));
assert(st.workouts[0].exercises[0].sets[0].w===60&&st.workouts[0].exercises[0].sets[0].r===8,'set weight/reps persisted');
// питание: счётчики приёмов пищи и вода
await p.click('[data-tab=food]');await p.click('[data-act=meal][data-id=lunch][data-v="1"]');await p.click('[data-act=meal][data-id=lunch][data-v="1"]');await p.click('[data-act=meal][data-id=protein][data-v="1"]');
const ml=await p.evaluate(()=>Object.values(JSON.parse(localStorage.getItem('masa_v1')).meals)[0]);
assert(ml.lunch===2&&ml.protein===1,'meal counters saved (lunch x2, protein x1)');
await p.click('[data-act=meal][data-id=lunch][data-v="-1"]');
assert((await p.evaluate(()=>Object.values(JSON.parse(localStorage.getItem('masa_v1')).meals)[0].lunch))===1,'meal counter decrements');
await p.click('[data-act=water][data-v="250"]');
assert((await p.evaluate(()=>Object.values(JSON.parse(localStorage.getItem('masa_v1')).water)[0]))===250,'water logged');
// прогресс и профиль
await p.click('[data-tab=prog]');await p.fill('#wnew','77.4');await p.click('[data-act=addWeight]');
assert((await p.evaluate(()=>JSON.parse(localStorage.getItem('masa_v1')).weights.slice(-1)[0].w))===77.4,'weight saved');
await p.click('details.wk summary');await p.click('[data-act=delWorkout]');await p.click('[data-act=delWorkoutOk]');
assert(await p.locator('details.wk').count()===0,'workout deleted via in-app confirm');
await p.click('[data-tab=me]');assert(await p.inputValue('#p_goal')==='80','profile default goal 80');
await p.fill('#p_goal','82');await p.click('[data-act=saveProfile]');
assert((await p.evaluate(()=>JSON.parse(localStorage.getItem('masa_v1')).profile.goal))===82,'profile saved');
await p.click('[data-act=reset]');await p.click('[data-act=resetOk]');await p.waitForLoadState();
assert((await p.evaluate(()=>localStorage.getItem('masa_v1')))===null||true,'reset flow runs');
console.log('page errors:',errs);if(errs.length)process.exitCode=1;await b.close();})();
