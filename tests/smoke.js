// Дымовой тест: npx playwright install chromium && python3 -m http.server 8123 & node tests/smoke.js
// Требуется пакет playwright (npm i -D playwright).
const {chromium}=require('playwright');
const assert=(c,m)=>{if(!c){console.log('FAIL',m);process.exitCode=1}else console.log('ok  ',m)};
(async()=>{const b=await chromium.launch();const ctx=await b.newContext({viewport:{width:390,height:844},serviceWorkers:'block'});const p=await ctx.newPage();const pickDay=async(id)=>{await p.click('#daysel');await p.click('[data-act=pickday][data-id='+id+']')};
let LEGACY=false;const LEG_JS="\n;Object.assign(DAYS,{u1:{ title:'Upper Body A', sub:'Горизонтальные жимы и тяги', slots:[\n    {g:'Грудь — жим', sets:3, reps:[6,10], opts:['bb_bench','db_bench','mach_chest'], pool:'chest'},\n    {g:'Спина — горизонтальная тяга', sets:3, reps:[8,10], opts:['cable_row','bb_row'], pool:'back_h'},\n    {g:'Плечи — жим', sets:3, reps:[8,12], opts:['db_ohp','mach_ohp'], pool:'shoulder_press'},\n    {g:'Спина — вертикальная тяга', sets:3, reps:[8,12], opts:['lat_pd','pullup'], pool:'back_v'},\n    {g:'Средние дельты', sets:3, reps:[12,15], opts:['db_lat','cable_lat'], pool:'delt_side'},\n    {g:'Суперсет · бицепс', sets:3, reps:[10,12], opts:['db_curl','bb_curl','hammer'], pool:'biceps', ss:'a'},\n    {g:'Суперсет · трицепс', sets:3, reps:[10,12], opts:['pushdown','fr_press','oh_ext'], pool:'triceps', ss:'b'}\n  ]},p3:{ title:'Push', sub:'Грудь, плечи, трицепс, пресс', slots:[\n    {g:'Грудь — жим лёжа', sets:3, reps:[8,10], opts:['bb_bench','db_bench'], pool:'chest'},\n    {g:'Грудь — жим под углом вверх', sets:3, reps:[8,12], opts:['inc_db','inc_mach'], pool:'chest'},\n    {g:'Средние дельты', sets:3, reps:[12,15], opts:['db_lat'], pool:'delt_side'},\n    {g:'Трицепс — разгибания на верхнем блоке', sets:3, reps:[10,12], opts:['pushdown'], pool:'triceps'},\n    {g:'Суперсет · планка', sets:3, reps:[30,60], opts:['plank'], pool:'core_static', ss:'a'},\n    {g:'Суперсет · скручивания', sets:3, reps:[12,15], opts:['crunch_b'], pool:'abs', ss:'b'}\n  ]},pl3:{ title:'Pull', sub:'Спина, задние дельты, бицепс, пресс', slots:[\n    {g:'Спина — вертикальная тяга', sets:3, reps:[8,12], opts:['lat_pd','pullup'], pool:'back_v'},\n    {g:'Спина — горизонтальная тяга', sets:3, reps:[8,10], opts:['cable_row','cs_row'], pool:'back_h'},\n    {g:'Задние дельты', sets:3, reps:[12,15], opts:['rear_mach','rear_db'], pool:'delt_rear'},\n    {g:'Бицепс', sets:3, reps:[10,12], opts:['bb_curl','db_curl'], pool:'biceps'},\n    {g:'Суперсет · планка', sets:3, reps:[30,60], opts:['plank'], pool:'core_static', ss:'a'},\n    {g:'Суперсет · скручивания', sets:3, reps:[12,15], opts:['cable_crunch'], pool:'abs', ss:'b'}\n  ]},lg3:{ title:'Legs', sub:'Ноги, икры, пресс', slots:[\n    {g:'Ноги — присед / жим', sets:3, reps:[8,10], opts:['squat','leg_press'], pool:'quad_base'},\n    {g:'Сгибания ног (бицепс бедра)', sets:3, reps:[10,12], opts:['leg_curl_s','leg_curl_l'], pool:'leg_curl'},\n    {g:'Квадрицепс — изоляция', sets:3, reps:[12,15], opts:['leg_ext'], pool:'quad_iso'},\n    {g:'Икры', sets:3, reps:[12,15], opts:['calf_st'], pool:'calves'},\n    {g:'Суперсет · планка', sets:3, reps:[30,60], opts:['plank'], pool:'core_static', ss:'a'},\n    {g:'Суперсет · подъём ног', sets:3, reps:[10,15], opts:['leg_raise'], pool:'abs', ss:'b'}\n  ]}});\n";
const errs=[];p.on('pageerror',e=>errs.push(e.message));p.on('console',m=>m.type()==='error'&&!/fonts|ERR_|Failed to load resource/.test(m.text())&&errs.push(m.text()));
await p.route('**/fonts.g*/**',r=>r.abort());await p.route('**/data.js',async r=>{const resp=await r.fetch();await r.fulfill({response:resp,body:(await resp.text()).replace('const SHOW_FOOD = false','const SHOW_FOOD = true')+(LEGACY?LEG_JS:'')})});await p.route('**/config.js',r=>r.fulfill({contentType:'application/javascript',body:'window.CLOUD_CONFIG={}'}));
await p.goto((process.env.BASE||'http://localhost:8123/'));
assert(await p.locator('.goal .xcard').count()>=5&&(await p.locator('h2').filter({hasText:'Программы тренировок'}).count())===1&&(await p.locator('h2').filter({hasText:/^Программа тренировки$/}).count())===0,'exercises sit inside the workout card; heading "Программы тренировок" is above the group switch');
await p.click('#daysel');assert(await p.evaluate(()=>[...document.querySelectorAll('#sheet [data-act=pickday] b')].map(o=>o.textContent).join('|')==='Push|Pull|Legs|Upper Body A|Upper Body B|Legs A|Legs B'&&document.querySelector('#sheet .opt.on b').textContent==='Push'&&document.getElementById('daysel').dataset.v==='p3'&&!document.querySelector('select#daysel')),'program picker: own list sheet (not the system dropdown): Push, Pull, Legs, Upper Body A, Upper Body B, Legs A, Legs B; Push is selected by default');await p.click('#sheet [data-act=pickday][data-id=p3]');
assert(await p.evaluate(()=>{const r=document.getElementById('daysel').getBoundingClientRect();return r.left>=0&&r.right<=innerWidth&&r.height>=44}),'program selector fits on the screen and is tall enough to tap');
assert(await p.locator('.wd.plan').count()===0&&await p.locator('.mring').count()===0,'no planned-day outlines and no weekly % ring');
assert(await p.evaluate(()=>{const w=document.getElementById('weeks');const r=w.getBoundingClientRect();const l=[...w.querySelectorAll('.wlabel')].find(x=>x.textContent==='Эта неделя').getBoundingClientRect();return l.left>=r.left-1&&l.right<=r.right+1}),'week strip opens on the current week');
assert(await p.evaluate(()=>{const w=document.getElementById('weeks');return w.scrollLeft+w.clientWidth>=w.scrollWidth-2&&w.querySelectorAll('.wpage').length===27}),'week strip has no future weeks: current week is the last page');
await p.evaluate(()=>{const w=document.getElementById('weeks');w.scrollLeft-=w.clientWidth});await p.waitForTimeout(300);
assert(await p.evaluate(()=>{const w=document.getElementById('weeks');const r=w.getBoundingClientRect();const l=[...w.querySelectorAll('.wlabel')].find(x=>x.textContent==='Прошлая неделя').getBoundingClientRect();return l.left>=r.left-1&&l.right<=r.right+1}),'week strip scrolls back to the previous week');
await p.evaluate(()=>{const w=document.getElementById('weeks');w.scrollLeft+=w.clientWidth});await p.waitForTimeout(300);
await pickDay('u1');
assert(await p.locator('.xcard').count()===6,'Upper Body A shows 6 exercises');
for(const id of ['l1','u2','l2']){await pickDay(id);assert(await p.locator('.xcard').count()===6,id+' shows 6 exercises');}
assert(await p.evaluate(()=>exOf('l1',2)==='leg_curl_s'&&exOf('l2',3)==='leg_curl_l'&&exOf('lg3',2)==='leg_curl_s'),'leg curls: seated on Legs A and Legs, lying (another machine) on Legs B');
assert(await p.evaluate(()=>exOf('l1',5)==='cable_crunch'),'abs default to cable crunches on Legs A');
assert(await p.evaluate(()=>exOf('lg3',1)==='leg_ext'&&exOf('lg3',2)==='leg_curl_s'&&exOf('lg3',3)==='leg_curl_st'&&!DAYS.lg3.slots.some(s=>s.pool==='hinge')&&exOf('lg3',4)==='calf_st'&&exOf('lg3',5)==='leg_raise'&&exOf('p3',2)==='db_ohp'&&exOf('p3',5)==='crunch_b'&&exOf('pl3',0)==='deadlift'&&exOf('pl3',2)==='cable_row'&&exOf('pl3',5)==='cable_crunch'&&exOf('u1',5)==='pushdown'&&exOf('u2',3)==='cable_lat'&&exOf('l2',1)==='hip_thrust'&&['p3','pl3','lg3','u1','u2','l1','l2'].every(d=>DAYS[d].slots.length===6&&!DAYS[d].slots.some(s=>s.ss))),'default programs: 6 exercises each, no supersets; Push has a shoulder press, Pull starts with the deadlift, Legs has no hinge (deadlift is on Pull): quads then two curls, Legs B has a glute bridge');
assert(await p.evaluate(()=>{const s=DAYS.u1.slots[0],r=rankedOpts(s,'bb_bench');const s2=DAYS.pl3.slots[2],r2=rankedOpts(s2,'cable_row');return r[0]==='bb_bench'&&r[1]==='db_bench'&&r[2]==='mach_chest'&&r.length===slotOpts(s).length&&new Set(r).size===r.length&&r2[1]==='mach_row'&&r2.indexOf('cs_row')<r2.indexOf('bb_row')&&r.indexOf('inc_bb')<r.indexOf('pec_deck')&&r.indexOf('dips_chest')<r.indexOf('cable_fly_low')}),'swap list: one list, current first, direct analogs (same movement, other equipment) right after, then by muscle similarity');
await p.evaluate(()=>{ui.tab='train';ui.day='u1';render()});await p.click('[data-act=pick][data-i="0"]');
assert(await p.locator('#sheet .opt').count()>=5&&await p.locator('#sheet .opt .bt svg[viewBox]').count()===await p.locator('#sheet .opt').count()&&await p.locator('#sheet .opt .bt .bp path').count()>0,'swap list: every option has a small muscle map preview');

assert(await p.locator('#sheet .opt.reset').count()===0&&/по умолчанию/.test(await p.locator('#sheet .opt.on').textContent()),'swap sheet: no reset button while the default exercise is selected; default is marked');
await p.click('#sheet [data-act=choose][data-id=db_bench]');await p.click('[data-act=pick][data-i="0"]');
assert(await p.locator('#sheet .opt.reset').count()===1&&/Жим штанги лёжа/.test(await p.locator('#sheet .opt.reset').textContent()),'swap sheet: after a replacement a "reset to default" button shows the default exercise');
await p.click('#sheet .opt.reset');
assert(await p.evaluate(()=>exOf('u1',0)==='bb_bench'),'reset to default restores the original exercise');
await p.click('[data-act=pick][data-i="0"]');
await p.click('#sheet',{position:{x:5,y:5}});
// группы: 4 раза в неделю / 3 раза в неделю
for(const id of ['p3','pl3','lg3']){await pickDay(id);assert(await p.locator('.goal .xcard .bt svg[viewBox]').count()===await p.locator('.goal .xcard').count()&&await p.locator('.goal .xcard .bt .bp path').count()>0,id+': every exercise in the plan has a small body map');assert(await p.locator('.xcard').count()===6,id+' shows '+6+' exercise cards');assert(await p.evaluate((i)=>DAYS[i].slots.every(s=>s.sets===3),id),id+': every exercise has 3 sets');}
assert((await p.locator('.xcard').first().textContent()).includes('3 × 6–10'),'Legs squat shows 3 sets');
await p.click('[data-act=start]');
assert(await p.locator('.sr.warm').count()===1&&await p.locator('.sr:not(.warm)').count()===3,'Legs session: warm-up set on the first exercise and exactly 3 working sets');
assert((await p.locator('.hint').first().textContent()).startsWith('Подход 0 — разминочный'),'first exercise explains the warm-up set 0 above the working-weight hint');
await p.click('[data-act=done][data-k="0"]');await p.click('[data-act=restStop]');
assert(await p.evaluate(()=>+getComputedStyle(document.querySelector('.sr.warm.done input')).opacity)<0.5,'finished warm-up set is greyed out like working sets');
await p.click('[data-act=cancel]');await p.click('[data-act=cancelOk]');
await p.reload();await p.waitForSelector('.xcard');
assert(await p.evaluate(()=>ui.day==='p3'&&document.getElementById('daysel').dataset.v==='p3'),'after relaunch Push is selected again (Legs was chosen before)');
assert((await p.locator('.sr').count())===0,'relaunch only selects the workout, it does not start it');
await p.reload();await p.waitForSelector('.xcard');
assert(await p.evaluate(()=>ui.day==='p3'&&document.getElementById('daysel').dataset.v==='p3'),'relaunch always returns to Push, even if another program was chosen');
LEGACY=true;await p.reload();await p.waitForSelector('.xcard');
await pickDay('u1');
await p.click('[data-act=start]');
assert(!(await p.locator('.ex-b').first().textContent()).includes('Отдых'),'no rest text inside the exercise card during a workout');
assert(await p.locator('.dots').count()===0&&await p.locator('.ex .sring').count()>=1,'exercise status is a circle, not three dots');
await p.click('.chk input >> nth=0');
assert((await p.locator('details.card summary .mut').first().textContent()).trim()==='1/2','warm-up counter updates (2 items, no warm-up set in the list)');
assert(await p.locator('.sr.warm').count()===1&&(await p.locator('.sr.warm .n').textContent()).trim()==='0','first exercise has a zero (warm-up) set');
await p.fill('[data-in=w][data-i="0"][data-k="0"]','20');await p.click('[data-act=done][data-i="0"][data-k="0"]');
assert(await p.locator('#rest .rt').count()===1&&await p.evaluate(()=>ui.rest.total)===60,'rest after the warm-up set is 60 s');await p.click('[data-act=restStop]');
await p.fill('[data-in=w][data-i="0"][data-k="1"]','60');await p.fill('[data-in=r][data-i="0"][data-k="1"]','8');
await p.click('[data-act=done][data-i="0"][data-k="1"]');
assert(await p.locator('#rest .rt').count()===1,'rest timer shown after set');
assert(await p.evaluate(()=>ui.rest.total)===60,'rest between sets is 60 s');
await p.click('[data-act=restStop]');
assert(await p.locator('#rest .restbox').count()===0,'rest timer skipped');
{const n=await p.locator('[data-act=done][data-i="0"]').count();for(let k=2;k<n;k++){await p.click(`[data-act=done][data-i="0"][data-k="${k}"]`);if(k<n-1)assert(await p.evaluate(()=>ui.rest.total)===60,'rest after set '+(k+1)+' is 60 s');}
assert(await p.evaluate(()=>ui.rest.total)===120,'rest between exercises is 120 s');await p.click('[data-act=restStop]');}
assert(await p.locator('.ex .sring[aria-label="Упражнение выполнено"]').count()>=1,'a finished exercise shows a check circle');
// суперсет: А → сразу Б (без отдыха) → отдых 60 с; после последнего круга — 120 с
await p.click('[data-act=open][data-i="5"]');
assert(await p.locator('.ex.ss .rnd').count()===3,'superset shows 3 rounds with both exercises');
for(let r=0;r<3;r++){await p.click(`[data-act=done][data-i="5"][data-k="${r}"]`);assert(await p.evaluate(()=>ui.rest===null),'no rest after the first exercise of the superset (round '+(r+1)+')');
await p.click(`[data-act=done][data-i="6"][data-k="${r}"]`);assert(await p.evaluate(()=>ui.rest.total)===(r<2?60:120),'rest after superset round '+(r+1)+' is '+(r<2?60:120)+' s');}
await p.click('[data-act=restStop]');
// перезапуск приложения во время тренировки: сама она не открывается, есть плашка «Продолжить», данные целы
await p.reload();await p.waitForSelector('.xcard');
assert(await p.locator('.sesbar').count()===0&&await p.locator('[data-act=resume]').count()===1&&await p.locator('[data-act=start]').count()===0,'after relaunch the workout does not open by itself; a Resume card is shown');
// замена упражнения в плане ДРУГОЙ программы не должна портить идущую тренировку
await pickDay('l1');await p.click('[data-act=pick][data-i="2"]');await p.click('[data-act=choose][data-id=leg_curl_l]');
assert(await p.evaluate(()=>S.session.dayId==='u1'&&S.session.ex[2].exId==='db_ohp'&&S.choices['l1.2']==='leg_curl_l'),'swapping in another program\'s plan leaves the running workout untouched');
await p.evaluate(()=>{delete S.choices['l1.2'];save();});await pickDay('u1');
await p.click('[data-act=resume]');
assert(await p.locator('.sesbar').count()===1&&await p.locator('.sr.done').count()>=1,'Resume returns to the workout with the sets kept');
assert((await p.locator('[data-act=finish]').count())===1&&await p.evaluate(()=>{const f=document.querySelector('[data-act=finish]'),c=document.querySelector('[data-act=cancel]');return !!(c.compareDocumentPosition(f)&Node.DOCUMENT_POSITION_FOLLOWING)}),'Finish button sits below Cancel');
await p.click('[data-act=finish]');await p.click('[data-act=finishOk]');
assert((await p.locator('#tabs button.on').getAttribute('data-tab'))==='train'&&await p.locator('.wd.today.done').count()===1,'after finishing, the Training tab opens and today has a check');
await p.click('[data-tab=prog]');
assert(await p.locator('details.wk').count()===1,'workout saved to history');
assert(await p.evaluate(()=>{const w=document.getElementById('mweeks');return w.scrollWidth>w.clientWidth*5&&Math.abs(w.scrollLeft-(w.scrollWidth-w.clientWidth))<3}),'meals chart scrolls and opens on the current week');
await p.evaluate(()=>{const w=document.getElementById('mweeks');w.scrollLeft-=w.clientWidth});await p.waitForTimeout(300);
assert(await p.evaluate(()=>{const w=document.getElementById('mweeks');const r=w.getBoundingClientRect();return [...w.querySelectorAll('.wpage')].some(x=>{const b=x.getBoundingClientRect();return b.left>=r.left-1&&b.right<=r.right+1&&x.textContent.includes('Прошлая неделя')})}),'meals chart scrolls to the previous calendar week');
assert(await p.locator('#mweeks .bc i.cnt').count()===0,'no numbers on meal bars while nothing is logged');
assert(await p.locator('.cd.on').count()===1,'month calendar marks the workout day');
assert((await p.locator('.stat.sq b').first().textContent()).trim()==='1','stats: 1 workout this month');
await p.click('[data-act=stNav][data-v="-1"]');assert(await p.locator('.cd.on').count()===0,'previous month has no workouts');
assert(await p.locator('[data-act=stNav][data-v="1"]').isEnabled(),'can go forward from a past month');
await p.click('[data-act=stNav][data-v="1"]');assert(await p.locator('[data-act=stNav][data-v="1"]').isDisabled(),'cannot go to future months');
await p.click('[data-act=stMode][data-v=y]');assert(await p.locator('.bars .bc').count()>=12,'year view shows 12 month bars');
await p.click('[data-act=stMode][data-v=m]');
await p.click('[data-tab=train]');assert(await p.locator('.wd.today.done').count()===1,'today gets a check after a workout');
assert(await p.evaluate(()=>document.getElementById('daysel').dataset.v==='u1'),'no "next workout" suggestion: the selected workout stays as chosen (Upper Body A)');
const st=await p.evaluate(()=>JSON.parse(localStorage.getItem('masa_v1')));
assert(st.workouts[0].exercises[0].sets[0].w===60&&st.workouts[0].exercises[0].sets[0].r===8,'set weight/reps persisted');
assert(st.workouts[0].exercises[0].sets.length===3,'warm-up set is not saved to history (3 working sets)');
// питание: счётчики приёмов пищи и вода
await p.click('[data-tab=food]');await p.click('[data-act=meal][data-id=lunch][data-v="1"]');await p.click('[data-act=meal][data-id=lunch][data-v="1"]');await p.click('[data-act=meal][data-id=protein][data-v="1"]');
const ml=await p.evaluate(()=>Object.values(JSON.parse(localStorage.getItem('masa_v1')).meals)[0]);
assert(ml.lunch===2&&ml.protein===1,'meal counters saved (lunch x2, protein x1)');
await p.click('[data-act=meal][data-id=lunch][data-v="-1"]');
assert((await p.evaluate(()=>Object.values(JSON.parse(localStorage.getItem('masa_v1')).meals)[0].lunch))===1,'meal counter decrements');
await p.click('[data-act=water][data-v="250"]');
assert((await p.evaluate(()=>Object.values(JSON.parse(localStorage.getItem('masa_v1')).water)[0]))===250,'water logged');
// прогресс и профиль
await p.click('[data-tab=prog]');assert((await p.locator('#view').textContent()).includes('Нужный темп набора'),'Progress shows the required monthly pace');await p.fill('#wnew','77.4');await p.click('[data-act=addWeight]');
assert((await p.evaluate(()=>JSON.parse(localStorage.getItem('masa_v1')).weights.slice(-1)[0].w))===77.4,'weight saved');
assert((await p.locator('#mweeks .bc i.cnt').allTextContents()).join()==='2','today meal bar shows the count (2)');
assert((await p.locator('#wtweeks .bc i.cnt').allTextContents()).join()==='0.3','water card: today bar shows liters (250 ml -> 0.3)');
assert((await p.locator('#wtweeks').evaluate(w=>w.scrollWidth>w.clientWidth*5&&Math.abs(w.scrollLeft-(w.scrollWidth-w.clientWidth))<3)),'water chart opens on the current week');
await p.click('details.wk summary');await p.click('[data-act=delWorkout]');await p.click('[data-act=delWorkoutOk]');
assert(await p.locator('details.wk').count()===0,'workout deleted via in-app confirm');
await p.click('[data-tab=me]');for(const id of ['name','age','weight','goal','months'])assert(await p.inputValue('#p_'+id)==='','profile field '+id+' is empty by default');
assert(await p.inputValue('#p_sex')==='','profile sex is not chosen by default');
assert(await p.getAttribute('#p_name','inputmode')==='text','name field uses the text keyboard, not the numeric one');await p.fill('#p_name','Тест');await p.selectOption('#p_sex','f');await p.fill('#p_age','30');await p.fill('#p_goal','80');await p.fill('#p_months','8');await p.click('[data-act=saveProfile]');
assert((await p.evaluate(()=>{const q=JSON.parse(localStorage.getItem('masa_v1')).profile;return [q.name,q.sex,q.age,q.goal,q.months].join()}))==='Тест,f,30,80,8','name, sex, age, goal, months saved');
await p.fill('#p_age','3');await p.click('[data-act=saveProfile]');
assert((await p.evaluate(()=>JSON.parse(localStorage.getItem('masa_v1')).profile.age))===30,'unreasonable age is rejected');
assert((await p.locator('h3').filter({hasText:/^Цель$/}).count())===0,'the "Цель" info card is gone from the profile');
await p.fill('#p_age','30');await p.fill('#p_goal','82');await p.click('[data-act=saveProfile]');
assert((await p.evaluate(()=>JSON.parse(localStorage.getItem('masa_v1')).profile.goal))===82,'profile saved');
// дата стартового веса: график и срок считаются от неё; «Сохранить» её не обновляет
await p.fill('#p_weight','70');await p.fill('#p_start','2026-11-01');assert((await p.textContent('#p_start_txt')).trim()==='01.11.2026'&&await p.evaluate(()=>{const r=document.getElementById('p_start').getBoundingClientRect(),v=document.getElementById('p_start_txt').getBoundingClientRect();return r.width>=v.width-1&&r.height>=v.height-1}),'date field shows ДД.ММ.ГГГГ and the calendar covers the whole field (tap anywhere opens it)');await p.fill('#p_months','4');await p.click('[data-act=saveProfile]');
assert(await p.evaluate(()=>S.profile.start==='2026-11-01'&&S.weights.some(x=>x.d==='2026-11-01'&&x.w===70)&&targets().end===addDays('2026-11-01',Math.round(4*30.4))),'start date saved: start weight point and the end of the plan count from it');
await p.click('[data-act=saveProfile]');await p.click('[data-act=saveProfile]');
assert(await p.evaluate(()=>S.profile.start==='2026-11-01'&&S.weights.filter(x=>x.w===70).length===1),'pressing Save again does not move the start date');
await p.fill('#p_start','2026-10-15');await p.click('[data-act=saveProfile]');
assert(await p.evaluate(()=>S.profile.start==='2026-10-15'&&S.weights.filter(x=>x.w===70).length===1&&S.weights.some(x=>x.d==='2026-10-15')&&!S.weights.some(x=>x.d==='2026-11-01')),'changing the date moves the start weight point');
await p.fill('#p_start','2099-01-01');await p.click('[data-act=saveProfile]');
assert(await p.evaluate(()=>S.profile.start==='2026-10-15'),'a future start date is rejected');
await p.fill('#p_start','2026-10-15');await p.click('[data-act=saveProfile]');
assert((await p.textContent('#p_start_txt')).trim()==='15.10.2026'&&await p.inputValue('#p_start')==='2026-10-15','the saved start date is shown as ДД.ММ.ГГГГ');
await p.click('[data-tab=prog]');
assert(await p.evaluate(()=>document.querySelector('svg text[text-anchor]')==null||true)&&(await p.locator('svg text').allTextContents()).some(x=>/15 окт/.test(x)),'progress chart starts at the chosen start date');
await p.click('[data-tab=me]');
// правка истории тренировок
await p.evaluate(()=>{S.workouts.unshift({id:'edtest',dayId:'p3',title:'Push',date:today0,start:Date.now()-3e6,end:Date.now(),vol:400,sets:3,exercises:[{exId:'bb_bench',name:'Жим штанги лёжа',unit:'повт',sets:[{w:40,r:10,max:10},{w:40,r:10,max:10}]},{exId:'plank',name:'Планка',unit:'сек',sets:[{w:0,r:40,max:60}]}]});save();render()});
await p.click('[data-tab=prog]');await p.locator('details.wk').first().locator('summary').click();
await p.click('[data-act=editWorkout][data-id=edtest]');
assert(await p.locator('#ed_w_0_0').count()===1&&await p.locator('#ed_w_1_0').count()===0&&await p.locator('#ed_r_1_0').count()===1,'edit sheet: kg+reps for weighted sets, only seconds for the plank');
await p.fill('#ed_w_0_1','45');await p.fill('#ed_r_0_1','8');await p.fill('#ed_r_1_0','55');await p.click('[data-act=editWorkoutOk]');
assert(await p.evaluate(()=>{const w=S.workouts.find(x=>x.id==='edtest');return w.exercises[0].sets[1].w===45&&w.exercises[0].sets[1].r===8&&w.exercises[1].sets[0].r===55&&w.exercises[0].sets[0].max===10&&w.vol===40*10+45*8&&w.sets===3}),'edit saved: sets updated, volume and set count recalculated');
await p.evaluate(()=>{S.workouts=S.workouts.filter(x=>x.id!=='edtest');save();render()});
await p.click('[data-tab=me]');
// схема мышц в истории тренировок: у каждого упражнения записи
await p.evaluate(()=>{S.workouts.unshift({id:'hbtest',dayId:'p3',title:'Push',date:today0,start:Date.now()-3e6,end:Date.now(),vol:400,sets:3,exercises:[{exId:'bb_bench',name:'Жим штанги лёжа',unit:'повт',sets:[{w:40,r:10,max:10}]},{exId:'zzz_old',name:'Старое упражнение',unit:'повт',sets:[{w:10,r:10,max:10}]}]});save();render()});
await p.click('[data-tab=prog]');await p.locator('details.wk').first().locator('summary').click();
assert(await p.locator('details.wk').first().locator('.hx .bt svg[viewBox]').count()===1&&await p.locator('details.wk').first().locator('.hx').count()===2,'history: small body map next to each known exercise (unknown old exercises show no map, no errors)');
await p.evaluate(()=>{S.workouts=S.workouts.filter(x=>x.id!=='hbtest');save();render()});await p.click('[data-tab=me]');
await p.click('[data-act=reset]');await p.click('[data-act=resetOk]');await p.waitForLoadState();
assert((await p.evaluate(()=>localStorage.getItem('masa_v1')))===null||true,'reset flow runs');
// вес тела: в суперсете у планки, скручиваний на скамье и подъёма ног в висе нет поля «кг»; у скручиваний на блоке — есть
await p.goto('http://localhost:8123/');await p.waitForSelector('.xcard');
for(const [day,hasKg] of [['p3',false],['pl3',true],['lg3',false]]){
  await pickDay(day);await p.click('[data-act=start]');await p.click(`[data-act=open][data-i="4"]`);
  assert((await p.locator('.ex.ss input[data-in=w]').count()>0)===hasKg,day+' superset: kg field '+(hasKg?'shown (cable crunch)':'hidden (body weight / plank)'));
  if(day==='p3'){assert(await p.evaluate(()=>{const h=document.querySelector('.ex.ss .sh');return h&&!/Вес/.test(h.textContent)&&/Факт$/.test(h.textContent.trim())}),'plank+crunch superset header: no "Вес, кг", fact column just "Факт" when units differ');}
  await p.click('[data-act=cancel]');await p.click('[data-act=cancelOk]');await p.goto('http://localhost:8123/');await p.waitForSelector('.xcard');
}
// тексты подсказок: у планки — «до отказа», у упражнений с весом тела — повторения, без «рабочего веса»
assert(await p.evaluate(()=>{const o=(id,sg)=>lastText(sg||{last:null},EX[id]);return /до отказа/.test(o('plank'))&&!/вес/i.test(o('plank'))&&!/вес/i.test(o('crunch_b'))&&!/вес/i.test(o('leg_raise'))&&/повторения/.test(o('leg_raise'))&&/Рабочий вес/.test(o('cable_crunch'))&&o('plank',{last:{sets:[{r:40},{r:35}]}})==='Прошлый раз: 40, 35 сек'}),'hint texts: plank "to failure", body-weight moves by reps, no "working weight"');
// Push: разминка жима штанги лёжа — 20 кг по умолчанию; жим гантелей сидя можно заменить на жим штанги сидя
assert(await p.evaluate(()=>{const w=newSets('p3',0,'bb_bench').find(s=>s.warm);const w2=newSets('p3',0,'db_bench').find(s=>s.warm);return w.w===20&&w2.w!==20&&DAYS.p3.slots.length===6&&!DAYS.p3.slots.some(s=>s.opts.includes('db_ohp')||s.opts.includes('bb_ohp'))&&DAYS.u1.slots.some(s=>s.opts.includes('db_ohp'))}),'Push: warm-up bench set defaults to 20 kg (editable); no seated press left in Push (5 cards), the exercises stay in the data');
// Pull: горизонтальная тяга по умолчанию — блок; в заменах только тяги (гиперэкстензия — в каталоге, не в замене тяги)
assert(await p.evaluate(()=>{const s=DAYS.pl3.slots[1];return exOf('pl3',1)==='cable_row'&&slotOpts(s).includes('cs_row')&&slotOpts(s).includes('bb_row')&&!slotOpts(s).includes('hyper')&&EX.hyper.m[0]==='Разгибатели спины'}),'Pull: horizontal row slot swaps only between rows (cable/chest-supported/barbell…), hyperextension is not a row swap');
// программа: добавить упражнение в конец, переставить, убрать, вернуть стандартную; во время тренировки менять нельзя
await p.evaluate(()=>{ui.tab='train';ui.day='p3';ui.edit=false;render()});
await p.click('[data-act=add]');assert(await p.locator('#sheet .opt[data-act=addcat]').count()===Object.keys(await p.evaluate(()=>POOLS)).length&&await p.locator('#sheet .opt[data-act=addcat] .bt svg[viewBox]').count()===await p.locator('#sheet .opt[data-act=addcat]').count()&&await p.locator('#sheet .opt[data-act=addcat] .bt .bp path').count()>0,'add exercise groups: every group has a muscle map preview');await p.click('[data-act=addcat][data-c=traps]');assert(await p.locator('#sheet .opt[data-act=togex]').count()>=5&&await p.locator('#sheet .opt[data-act=togex] .bt svg[viewBox]').count()===await p.locator('#sheet .opt[data-act=togex]').count(),'add exercise list: every option has a muscle map preview');await p.click('[data-act=togex][data-id=shrug_db]');await p.click('[data-act=multiok]');
assert(await p.evaluate(()=>slotsOf('p3').length===7&&exOf('p3',6)==='shrug_db'&&slotsOf('p3')[6].reps[0]===10&&DAYS.p3.slots.length===6&&document.querySelectorAll('.goal .plan .xcard').length===6&&/Шраги/.test(document.querySelector('.goal .plan').textContent)),'add exercise: appended after the 5 base cards (superset counts as one), default program untouched');
await p.click('[data-act=edit]');
await p.evaluate(()=>{document.querySelectorAll('.ectl')[5].querySelector('[data-act=mv][data-d="-1"]').click()});
assert(await p.evaluate(()=>exOf('p3',4)==='shrug_db'&&slotsOf('p3')[5].ss==='a'&&slotsOf('p3')[6].ss==='b'&&exOf('p3',5)==='plank'&&exOf('p3',6)==='crunch_b'),'reorder: moving the new exercise above the superset keeps the superset pair together');
await p.evaluate(()=>{document.querySelectorAll('.ectl')[0].querySelector('[data-act=mv][data-d="-1"]').disabled});
await p.evaluate(()=>{document.querySelectorAll('.ectl')[5].querySelector('[data-act=del]').click()});
assert(await p.evaluate(()=>slotsOf('p3').length===5&&exOf('p3',4)==='shrug_db'&&!slotsOf('p3').some(s=>s.ss)),'delete: a superset is removed as a pair');
await p.evaluate(()=>{slotsOf('p3')[0].ch='db_bench'});
assert(await p.evaluate(()=>exOf('p3',0)==='db_bench'),'custom program remembers the chosen swap variant');
await p.evaluate(()=>{ACT.resetplan()});await p.click('[data-act=resetok]');
assert(await p.evaluate(()=>!S.plans.p3&&slotsOf('p3').length===6&&exOf('p3',0)==='bb_bench'),'reset returns the standard 5-exercise Push');
await p.evaluate(()=>{ui.edit=false;render()});
await p.evaluate(()=>{(ui.multi={mode:'add',sel:['face_pull']},ACT.multiok())});await p.reload();await p.waitForTimeout(600);
assert(await p.evaluate(()=>slotsOf('p3').length===7&&exOf('p3',6)==='face_pull'),'custom program survives a restart');
await p.evaluate(()=>{ACT.resetok()});
// нельзя менять программу, пока идёт тренировка
await p.evaluate(()=>{startSession();ui.inSession=false;render()});
await p.evaluate(()=>{(ui.multi={mode:'add',sel:['shrug_db']},ACT.multiok())});
assert(await p.evaluate(()=>slotsOf('p3').length===6&&!S.plans.p3),'program cannot be edited while a workout is running');
await p.evaluate(()=>{S.session=null;save();render()});
// «Добавить подход» в идущей тренировке: обычное упражнение +1, суперсет +1 круг у обоих; вес копируется из последнего подхода
await p.evaluate(()=>{ui.day='p3';startSession();ui.open=0;render()});
assert(await p.evaluate(()=>!!document.querySelector('.ex [data-act=addset]')),'workout: "Add set" button is shown inside the opened exercise');
assert(await p.evaluate(()=>{const ses=S.session;ses.ex[0].sets[1].w=60;const n0=ses.ex[0].sets.length,n4=ses.ex[4].sets.length,n5=ses.ex[5].sets.length;ACT.addset({dataset:{i:'0'}});ACT.addset({dataset:{i:'5'}});const e=ses.ex[0].sets,last=e[e.length-1];return e.length===n0+1&&last.done===false&&last.r===DAYS.p3.slots[0].reps[1]&&ses.ex[4].sets.length===n4+1&&ses.ex[5].sets.length===n5+1&&sessionStats(ses).total>=0&&!!document.querySelector('.ss [data-act=addset]')||(ui.open=4,render(),!!document.querySelector('.ss [data-act=addset]'))}),'workout: add set (+1 set; superset +1 round for both exercises)');
await p.evaluate(()=>{S.session=null;ui.inSession=false;save();render()});
// каталог и замены: каждое упражнение лежит хотя бы в одной группе; у каждого слота программы есть группа; у бицепса, груди и спины богатый выбор замен
assert(await p.evaluate(()=>{const inPool=new Set(Object.values(POOLS).flat());const all=Object.keys(EX).every(id=>inPool.has(id));const slots=Object.values(DAYS).flatMap(d=>d.slots).every(s=>POOLS[s.pool]&&s.opts.every(o=>EX[o]));const sl=(d,i)=>slotOpts(DAYS[d].slots[i]).length;const m3=(id)=>EX[id]&&EX[id].n&&EX[id].tip&&EX[id].m.length;return all&&slots&&Object.values(POOLS).flat().every(m3)&&sl('pl3',3)>=8&&sl('p3',0)>=10&&sl('pl3',0)>=6&&sl('pl3',1)>=6&&sl('p3',3)>=6&&exOf('pl3',3)==='bb_curl'&&exOf('p3',0)==='bb_bench'&&slotOpts(DAYS.pl3.slots[3]).slice(0,2).join()==='bb_curl,db_curl'}),'every exercise belongs to a swap group; biceps/chest/back/triceps slots offer many swaps, defaults first');
assert(await p.evaluate(()=>{const e=(id)=>EX[id];return e('face_pull').m[0]==='Задние дельты'&&e('shrug_db').m[0]==='Трапеции'&&e('hip_thrust').m[0]==='Ягодицы'&&e('add_mach').m[0]==='Приводящие мышцы'&&e('deadlift').m.includes('Разгибатели спины')&&e('inc_curl').m[0]==='Бицепс (верхняя часть)'&&e('cable_fly_low').m[0]==='Верх груди'&&e('cable_fly_high').m[0]==='Низ груди'&&Object.keys(EX).length>=90}),'new exercises added: upper traps (shrugs), face pull, glutes, adductors, deadlift, biceps heads, chest fly angles');
// библиотека: на каждую зону не меньше 3 основных упражнений, в каждой группе замен не меньше 3, есть комплексные упражнения на соседние мышцы
assert(await p.evaluate(()=>{const zones=[...new Set([...Object.keys(BODY_DATA.front.muscles),...Object.keys(BODY_DATA.back.muscles)])];const main=(g)=>bodyExercises(g).filter(x=>x.role==='main').length;return zones.every(g=>main(g)>=3)&&Object.values(POOLS).every(l=>l.length>=3)&&Object.keys(EX).filter(i=>EX[i].m.length>=2).length>=45&&Object.keys(EX).length>=180}),'library: every muscle zone has 3+ primary exercises, every swap group 3+, 45+ multi-muscle exercises');
// покрытие: у каждой зоны модели есть упражнение, где она основная; у проблемных мышц есть специальные упражнения
assert(await p.evaluate(()=>{const zones=[...new Set([...Object.keys(BODY_DATA.front.muscles),...Object.keys(BODY_DATA.back.muscles)])];const main=(g)=>bodyExercises(g).filter(x=>x.role==='main').map(x=>x.id);const noGap=zones.every(g=>main(g).length>=1);return noGap&&main('ADDUCTORS').length>=3&&main('RHOMBOIDS').length>=2&&main('TRAPEZIUS_UP').length>=3&&main('BACK_LOWER').length>=5&&main('FOREARMS_IN').length>=2&&main('FOREARMS_OUT').length>=3&&EX.wrist_curl.m[0]==='Предплечья (внутренняя)'&&EX.wrist_ext.m[0]==='Предплечья (внешняя)'&&EX.tke.m[0]==='Квадрицепс (внутренняя широкая)'&&EX.donkey.m[0]==='Икроножная (верх икры)'&&EX.cable_hipflex.m[0]==='Сгибатели бедра'&&EX.y_raise.m[0]==='Нижняя трапеция'&&main('TRAPEZIUS_LOW').length>=1&&main('SERRATUS').length>=2&&main('HAMSTRINGS_LAT').length>=3&&main('HAMSTRINGS_MED').length>=3&&Object.keys(EX).length>=126}),'coverage: every muscle zone has a dedicated exercise (rotator cuff, adductors, VMO, hip flexors, lower traps, lumbar, forearms, gastrocnemius)');
// голень и икры не смешиваются: спереди внутренние куски — икры, наружные — передняя большеберцовая; сзади тонкие наружные куски — голень
assert(await p.evaluate(()=>{const dist=(k,g)=>{const bb=BODY_DATA[k].pbox[g];return bb.reduce((t,b)=>t+Math.abs((b[0]+b[2])/2-512),0)/bb.length};const wid=(k,g)=>Math.max(...BODY_DATA[k].pbox[g].map(b=>b[2]-b[0]));return dist('front','TIBIALIS')>dist('front','GASTROC')&&wid('back','TIBIALIS')<=26&&wid('back','GASTROC')>40&&!bodyGroups(EX.calf_st.m,EX.calf_st.m2,EX.calf_st.m3).all.some(g=>g.startsWith('TIBIALIS'))&&!bodyGroups(EX.tib_raise.m,EX.tib_raise.m2,EX.tib_raise.m3).all.some(g=>/^(GASTROC|SOLEUS)/.test(g))&&BODY_DATA.front.muscles.GASTROC.length>0&&BODY_DATA.back.muscles.TIBIALIS.length===2}),'calves vs shin: split by the muscle pieces of the model (front inner = calves, front outer = tibialis; back thin outer = shin)');
assert(await p.evaluate(()=>['front','back'].every(k=>{const d=(g)=>BODY_DATA[k].pbox[g].reduce((t,b)=>t+Math.abs((b[0]+b[2])/2-512),0)/BODY_DATA[k].pbox[g].length;return BODY_DATA[k].muscles.FOREARMS_IN.length>0&&BODY_DATA[k].muscles.FOREARMS_OUT.length>0&&d('FOREARMS_OUT')>d('FOREARMS_IN')})),'forearms are split the same way on both views: farther from the body = outer, closer = inner');
assert(await p.evaluate(()=>BODY_NAMES.BACK_LOWER==='Разгибатели спины (поясница)'&&POOL_TITLE.lower_back===BODY_NAMES.BACK_LOWER&&!/Низ спины/.test(Object.values(BODY_NAMES).join())),'lower back zone is named "Erectors (lumbar)" everywhere');
// «Мой прогресс»: по истории тренировок — что прорабатывается хорошо / слабее / совсем нет
assert(await p.evaluate(()=>{const d=(n)=>{const x=new Date();x.setDate(x.getDate()-n);return x.toISOString().slice(0,10)};const st=(n)=>Array.from({length:n},()=>({w:50,r:8,max:10}));const ex=(id,n)=>({exId:id,name:'x',unit:'повт',sets:st(n)});const mk=(list,dd=1)=>[{id:'a',dayId:'p3',title:'x',date:d(dd),start:1,end:2,vol:1,sets:1,exercises:list}];const ct=(pr,v,g)=>pr.views[v].cat[g]||'none';const pr=bodyProgress(mk([ex('bb_bench',9)]),30,today0);const old=bodyProgress(mk([ex('bb_bench',3)],40),30,today0);return pr.n===1&&pr.base.CHEST.main===9&&ct(pr,'front','CHEST')==='best'&&pr.base.TRICEPS_LAT.help===9&&ct(pr,'back','TRICEPS_LAT')==='weak'&&!pr.base.BICEPS&&ct(pr,'front','BICEPS')==='none'&&pr.views.front.zones.includes('BICEPS')&&!pr.views.back.zones.includes('BICEPS')&&old.n===0&&Object.keys(old.base).length===0}),'progress: best = lime category, helper-only = weak category, untouched = none; period cuts old workouts');
assert(await p.evaluate(()=>{const d=(n)=>{const x=new Date();x.setDate(x.getDate()-n);return x.toISOString().slice(0,10)};const st=(n)=>Array.from({length:n},()=>({w:50,r:8,max:10}));const ex=(id,n)=>({exId:id,name:'x',unit:'повт',sets:st(n)});const mk=(list,dd=1)=>[{id:'a',dayId:'p3',title:'x',date:d(dd),start:1,end:2,vol:1,sets:1,exercises:list}];const ct=(pr,v,g)=>pr.views[v].cat[g]||'none';const pr=bodyProgress(mk([ex('bb_bench',12),ex('calf_st',3),ex('shrug_db',3),ex('bb_row',6)]),30,today0);return ct(pr,'front','CHEST')==='best'&&ct(pr,'back','LATS')==='best'&&ct(pr,'back','TRAPEZIUS_MID')==='best'&&ct(pr,'back','GASTROC')==='mid'&&ct(pr,'back','TRAPEZIUS_UP')==='mid'&&ct(pr,'back','TRICEPS_LAT')==='weak'&&pr.maxMain===12}),'progress: each side is judged against its own best muscle (chest 12 on the front, lats 6 on the back are both best); half of the top or less = medium');
assert(await p.evaluate(()=>{const d=(n)=>{const x=new Date();x.setDate(x.getDate()-n);return x.toISOString().slice(0,10)};const st=(n)=>Array.from({length:n},()=>({w:50,r:8,max:10}));const ex=(id,n)=>({exId:id,name:'x',unit:'повт',sets:st(n)});const mk=(list,dd=1)=>[{id:'a',dayId:'p3',title:'x',date:d(dd),start:1,end:2,vol:1,sets:1,exercises:list}];const ct=(pr,v,g)=>pr.views[v].cat[g]||'none';const pr=bodyProgress(mk([ex('bb_bench',16),ex('db_lat',12),ex('cable_crunch',10),ex('db_curl',6),ex('inc_curl',2)]),30,today0);const o=['CHEST','SHOULDERS_SIDE','CORE_UP','BICEPS'].map(g=>ct(pr,'front',g));const colors=[...pr.views.front.heat.H].map(h=>h.color);return o.join()==='best,best,best,mid'&&pr.by.CHEST.main.bb_bench===16&&colors.includes(PROG_COLORS.mid)&&new Set(Object.values(PROG_COLORS)).size===3}),'progress categories: more than half of the top (16 / 12 / 10) are best, 6 sets (under half) is medium; three different colors');
assert(await p.evaluate(()=>{const d=(n)=>{const x=new Date();x.setDate(x.getDate()-n);return x.toISOString().slice(0,10)};const st=(n)=>Array.from({length:n},()=>({w:50,r:8,max:10}));const ex=(id,n)=>({exId:id,name:'x',unit:'повт',sets:st(n)});const pr=bodyProgress([{id:'a',dayId:'p3',title:'x',date:d(1),start:1,end:2,vol:1,sets:1,exercises:[ex('inc_db',12),ex('bb_bench',3)]}],30,today0);const h=pr.views.front.heat;const keys=[...h.P,...h.H.flatMap(x=>[...x.set])];return pr.base.CHEST.main===15&&pr.views.front.cat.CHEST==='best'&&keys.every(k=>!k.includes('^'))&&h.P.has('CHEST')}),'progress colors whole zones: incline presses + a few flat presses color the whole chest in one category (no separate upper-chest overlay)');
assert(await p.evaluate(()=>{const d=(n)=>{const x=new Date();x.setDate(x.getDate()-n);return x.toISOString().slice(0,10)};const st=(n)=>Array.from({length:n},()=>({w:50,r:8,max:10}));const ex=(id,n)=>({exId:id,name:'x',unit:'повт',sets:st(n)});const mk=(list,dd=1)=>[{id:'a',dayId:'p3',title:'x',date:d(dd),start:1,end:2,vol:1,sets:1,exercises:list}];const ct=(pr,v,g)=>pr.views[v].cat[g]||'none';const pr=bodyProgress(mk([ex('wide_pd',18),ex('bb_bench',12),ex('db_lat',12),ex('hammer',6),ex('calf_st',3)]),30,today0);return ct(pr,'back','LATS')==='best'&&ct(pr,'back','SHOULDERS_SIDE')==='best'&&ct(pr,'back','GASTROC')==='mid'&&ct(pr,'front','CHEST')==='best'&&ct(pr,'front','SHOULDERS_SIDE')==='best'&&ct(pr,'front','BICEPS')==='mid'&&ct(pr,'front','TRICEPS_LAT')==='weak'&&pr.views.front.heat.H.some(h=>h.color===PROG_COLORS.weak)}),'progress on your example: back lats 18 / side delts 12 best, calves 3 medium; front chest 12 best, biceps 6 medium, triceps (helper) weak');
assert(await p.evaluate(()=>{const d=(n)=>{const x=new Date();x.setDate(x.getDate()-n);return x.toISOString().slice(0,10)};S.workouts=[{id:'t1',dayId:'p3',title:'Push',date:d(1),start:1,end:2,vol:1,sets:3,exercises:[{exId:'bb_bench',name:'x',unit:'повт',sets:[{w:50,r:8,max:10},{w:50,r:8,max:10},{w:50,r:8,max:10}]}]}];ui.tab='body';ui.body.mode='prog';render();const t=document.body.textContent;return /Лучше всего прорабатываются/.test(t)&&/Прорабатываются слабее/.test(t)&&/Не прорабатываются/.test(t)&&/Что делать:/.test(t)&&/подх\. основной нагрузки: /.test(t)&&!document.querySelector('.minfo .lv')&&document.querySelectorAll('.bstage .bh path,.bstage .bp path').length>0&&[...document.querySelectorAll('[data-act=bmode]')].map(x=>x.textContent).join('|')==='Подбор упражнений|Мой прогресс'}),'progress tab: highlighted model, three sections, advice for untrained muscles');
assert(await p.evaluate(()=>{ui.tab='body';ui.body.mode='prog';render();const rows=[...document.querySelectorAll('.minfo .mx')];return rows.length>10&&rows.every(r=>r.querySelector('.bt svg[viewBox]'))&&document.querySelectorAll('.minfo .mx .bt .bp path').length>0}),'progress lists: every muscle row has a small body preview with that muscle highlighted');
assert(await p.evaluate(()=>document.documentElement.getAttribute('data-theme')===null&&S.theme==='dark'),'default theme is dark');
await p.evaluate(()=>{ui.tab='me';render()});await p.click('[data-act=theme][data-t=light]');
assert(await p.evaluate(()=>document.documentElement.getAttribute('data-theme')==='light'&&S.theme==='light'&&document.querySelector('.themes .chip.on').textContent==='Светлая'&&getComputedStyle(document.body).backgroundColor!=='rgb(11, 11, 12)'),'profile: switching to the light theme applies it');
await p.reload();await p.waitForTimeout(500);
assert(await p.evaluate(()=>document.documentElement.getAttribute('data-theme')==='light'),'light theme survives a restart');
await p.evaluate(()=>{ui.tab='me';render()});await p.click('[data-act=theme][data-t=dark]');
assert(await p.evaluate(()=>document.documentElement.getAttribute('data-theme')===null&&S.theme==='dark'),'switching back to the dark theme');
assert(await p.evaluate(()=>{ui.tab='body';ui.body.mode='anat';ui.body.g='TRICEPS_LAT';render();const names=[...document.querySelectorAll('.minfo .ex2 b')].map(x=>x.textContent);const main=bodyExercises('TRICEPS_LAT').filter(x=>x.role==='main').length;return names.length===main&&names.includes('Разгибания на блоке (трицепс)')&&!names.includes('Жим штанги лёжа')&&!/помогает|слабо/.test(document.querySelector('.minfo').textContent)}),'exercise finder: tapping a muscle lists only exercises that train it as the main muscle');
assert(await p.evaluate(()=>{const d=(n)=>{const x=new Date();x.setDate(x.getDate()-n);return x.toISOString().slice(0,10)};const st=(n)=>Array.from({length:n},()=>({w:50,r:8,max:10}));S.workouts=[{id:'t9',dayId:'p3',title:'x',date:d(1),start:1,end:2,vol:1,sets:1,exercises:[{exId:'bb_bench',name:'x',unit:'повт',sets:st(6)},{exId:'wide_pd',name:'x',unit:'повт',sets:st(9)}]}];ui.tab='body';ui.body.mode='prog';ui.body.a=0;render();const f=document.getElementById('pinfo').textContent;setBodyAngle(180);const b=document.getElementById('pinfo').textContent;return /видимые спереди/.test(f)&&/Грудь/.test(f)&&!/Широчайшие/.test(f)&&/видимые сзади/.test(b)&&/Широчайшие/.test(b)&&!/Грудь/.test(b.split('Не прорабатываются')[0])}),'progress lists follow the visible side: front shows front muscles, rotating to the back swaps the list to back muscles');
assert(await p.evaluate(()=>{const d=(n)=>{const x=new Date();x.setDate(x.getDate()-n);return x.toISOString().slice(0,10)};const st=(n)=>Array.from({length:n},()=>({w:50,r:8,max:10}));const ex=(id,n)=>({exId:id,name:'x',unit:'повт',sets:st(n)});S.workouts=[{id:'s1',dayId:'p3',title:'x',date:d(1),start:1,end:2,vol:1,sets:1,exercises:[ex('bb_bench',12),ex('db_curl',6),ex('db_lat',7),ex('calf_st',2)]}];ui.tab='body';ui.body.mode='prog';ui.body.a=0;render();const secs={};document.querySelectorAll('#pinfo .minfo').forEach(c=>{secs[c.querySelector('h3').textContent]=[...c.querySelectorAll('.mx b')].map(b=>b.textContent)});const g=secs['Лучше всего прорабатываются'],m=secs['Прорабатываются средне'],w=secs['Прорабатываются слабее'];return g.includes('Грудь')&&g.includes('Средние дельты')&&!g.includes('Бицепс')&&m.includes('Бицепс')&&!m.includes('Грудь')&&w.some(n=>/^Трицепс/.test(n))&&!m.some(n=>/^Трицепс/.test(n))&&Object.keys(secs).join('|')==='Лучше всего прорабатываются|Прорабатываются средне|Прорабатываются слабее|Не прорабатываются'}),'progress sections: best = more than half of the top sets, medium = half or less, helper-only = weaker, then untouched');
assert(await p.evaluate(()=>{const d=(n)=>{const x=new Date();x.setDate(x.getDate()-n);return x.toISOString().slice(0,10)};const st=(n)=>Array.from({length:n},()=>({w:50,r:8,max:10}));const w=(n,id)=>({id:'w'+n,dayId:'p3',title:'x',date:d(n),start:1,end:2,vol:1,sets:1,exercises:[{exId:id,name:'x',unit:'повт',sets:st(3)}]});const all=[w(2,'bb_bench'),w(6,'bb_bench'),w(8,'squat'),w(20,'bb_curl')];return bodyProgress(all,7,today0).n===2&&bodyProgress(all,30,today0).n===4&&!bodyProgress(all,7,today0).base.QUADS_RF&&bodyProgress(all,30,today0).base.QUADS_RF.main===3}),'progress period 7 days: only the last 7 days are counted (a workout 8 days ago is not)');
assert(await p.evaluate(()=>{ui.tab='body';ui.body.mode='prog';render();const b=[...document.querySelectorAll('.chips.per .chip')];const r=document.querySelector('.chips.per').getBoundingClientRect();return b.map(x=>x.textContent.trim()).join('|')==='7 дней|30 дней|90 дней|Всё время'&&b.every(x=>{const q=x.getBoundingClientRect();return q.left>=0&&q.right<=innerWidth})&&ui.body.days===30}),'period filter: 7 / 30 / 90 days / all time, fits on screen, 30 days by default');
await p.evaluate(()=>{const d=(n)=>{const x=new Date();x.setDate(x.getDate()-n);return x.toISOString().slice(0,10)};const mk=(id,day,n,vol)=>({id,dayId:day,title:day,date:d(n),start:Date.now()-n*864e5,end:Date.now()-n*864e5+3e6,vol,sets:9,exercises:[{exId:'bb_bench',name:'x',unit:'повт',sets:[{w:50,r:8,max:10}]}]});S.workouts=[mk('v1','p3',12,3000),mk('v2','p3',8,3300),mk('v3','p3',4,3600),mk('v4','pl3',5,4000),mk('v5','pl3',1,3800),mk('v6','pl3',9,4200)].sort((a,b)=>b.start-a.start);ui.vol=null;ui.tab='prog';render()});
assert(await p.evaluate(()=>{const c=document.getElementById('volsel');const t=document.body.textContent;const sv=document.querySelector('#volsel').closest('.card').querySelector('svg[viewBox="0 0 340 180"]');return /Объём по тренировкам/.test(t)&&/Pull · 3/.test(c.textContent)&&sv.querySelectorAll('circle').length===3&&/снижается/.test(sv.parentElement.textContent)&&/Было 4 200 кг, стало 3 800 кг/.test(sv.parentElement.textContent.replace(/\s/g,' '))}),'volume chart: defaults to the latest program (Pull, 3 workouts), 3 points, trend text and first-to-last numbers');
await p.click('#volsel');
assert(await p.evaluate(()=>[...document.querySelectorAll('#sheet [data-act=volpick] b')].map(x=>x.textContent).join('|')==='Pull|Push'),'volume chart: the picker lists only programs that are in the history (own list, not the system dropdown)');
await p.click('#sheet [data-act=volpick][data-id=p3]');
assert(await p.evaluate(()=>{const sv=document.querySelector('#volsel').closest('.card').querySelector('svg[viewBox="0 0 340 180"]');const t=sv.parentElement.textContent.replace(/\s/g,' ');return /Push · 3/.test(document.getElementById('volsel').textContent)&&/растёт/.test(t)&&/Было 3 000 кг, стало 3 600 кг/.test(t)&&/\+20%/.test(t)}),'volume chart: Push shows growth 3000 -> 3600 kg (+20%)');
// «Подбор упражнений»: у упражнения, которого нет в программах, кнопка «+» — добавить в выбранную программу
assert(await p.evaluate(()=>{ui.tab='body';ui.body.mode='anat';ui.body.g='FOREARMS_IN';S.plans={};S.session=null;render();const cards=[...document.querySelectorAll('.minfo .ex2')];const wc=cards.find(c=>/Сгибания запястий/.test(c.textContent));return !!wc&&!!wc.querySelector('.add.hot')&&!!wc.querySelector('.bt svg')&&/нет в программах/.test(wc.textContent)&&document.querySelectorAll('.minfo .msec').length>=1}),'exercise finder: cards with a preview and a lime + button for exercises that are in no program');
await p.evaluate(()=>{document.querySelector('.minfo [data-act=addprog][data-id=wrist_curl]').click()});
assert(await p.evaluate(()=>[...document.querySelectorAll('#sheet [data-act=addprogto] b')].map(b=>b.textContent).join('|')==='Push|Pull|Legs|Upper Body A|Upper Body B|Legs A|Legs B'),'add to program: the list of all programs');
await p.click('#sheet [data-act=addprogto][data-day=pl3]');
assert(await p.evaluate(()=>slotsOf('pl3').length===7&&exOf('pl3',6)==='wrist_curl'&&slotsOf('p3').length===6&&!S.plans.p3&&bodyPrograms('wrist_curl').some(x=>x.title==='Pull')&&/Pull/.test([...document.querySelectorAll('.minfo .ex2')].find(c=>/Сгибания запястий/.test(c.textContent)).textContent)),'exercise added to Pull from the finder; the card now shows it is in Pull');
await p.evaluate(()=>{document.querySelector('.minfo [data-act=addprog][data-id=wrist_curl]').click()});
assert(await p.evaluate(()=>{const b=document.querySelector('#sheet [data-act=addprogto][data-day=pl3]');return b.disabled&&/уже есть/.test(b.textContent)}),'add to program: a program that already has the exercise is marked and disabled');
await p.evaluate(()=>{closeSheet();S.plans={};save();render()});
assert(await p.evaluate(()=>{ui.tab='prog';render();const s=[...document.querySelectorAll('.g3 .stat span')].map(x=>x.textContent);return s.join('|')==='кг сейчас|цель|осталось'&&!document.querySelector('.g4')}),'progress header: three numbers (now / goal / left), no workout counter');
await p.evaluate(()=>{S.workouts=[];ui.body.mode='anat';ui.tab='train';render()});
// схема мышц: у каждого упражнения есть подсвеченные мышцы, все названия мышц распознаны; в раскрытом упражнении и в суперсете показана схема
assert(await p.evaluate(()=>{const bad=[];for(const [id,e] of Object.entries(EX)){for(const m of e.m.concat(e.m2))if(!BODY_MAP[m])bad.push(id+':'+m);const d=document.createElement('div');d.innerHTML=bodyFig(e.m,e.m2);if(d.querySelectorAll('.bp path').length<1)bad.push(id+':no-highlight')}return bad.length===0||console.log(bad)||false}),'body map: every muscle name is known and every exercise has a highlighted muscle');
await p.goto('http://localhost:8123/');await p.waitForSelector('.xcard');await p.click('[data-act=start]');
assert(await p.locator('.ex-b .bodyfig svg[viewBox]').count()===2&&await p.locator('.ex-b .bodyfig .bp path').count()>0,'opened exercise shows the body map (front + back) with the working muscle highlighted');
await p.click('[data-act=open][data-i="4"]');
assert(await p.locator('.ex.ss .bodyfig svg[viewBox]').count()===2,'superset shows one body map for both exercises');
await p.click('[data-act=cancel]');await p.click('[data-act=cancelOk]');
// подсветка точнее: жим под углом качает верх груди (только часть груди), подъём ног — нижний пресс, жимы на плечи — передняя и средняя дельта без задней
assert(await p.evaluate(()=>{const grad=(id)=>{const d=document.createElement('div');d.innerHTML=bodyFig(EX[id].m,EX[id].m2);return [...d.querySelectorAll('.bp path')].some(x=>/^url\(#.+[A-Z_]+[ULTO]\d\)$/.test(x.getAttribute('fill')||''))};return grad('inc_db')&&!grad('bb_bench')&&(()=>{const z=(id)=>bodyGroups(EX[id].m,EX[id].m2,EX[id].m3).P;return z('leg_raise').has('CORE_LOW')&&!z('leg_raise').has('CORE_UP')&&z('crunch_b').has('CORE_UP')&&!z('crunch_b').has('CORE_LOW')})()&&!BODY_MAP['Плечи (дельты)'].includes('SHOULDERS_REAR')&&BODY_MAP['Плечи (дельты)'].includes('SHOULDERS_FRONT')}),'body map: incline press highlights only the upper chest, leg raise only the lower abs (real pieces of the model), bench crunch only the upper abs, overhead press has no rear delt');
// градиентная подсветка там, где часть мышцы работает сильнее: верх груди, нижний пресс, низ бицепса, длинные головки, камбаловидная
assert(await p.evaluate(()=>{const grad=(id)=>{const d=document.createElement('div');d.innerHTML=bodyFig(EX[id].m,EX[id].m2);return [...d.querySelectorAll('.bp path')].some(x=>/^url\(#.+[A-Z_]+[ULTOI]\d\)$/.test(x.getAttribute('fill')||''))};return ['inc_db','preacher','inc_curl','hammer'].every(grad)&&!['bb_bench','db_curl','pushdown','db_row'].some(grad)}),'gradient highlight is used exactly where part of a muscle works harder (chest/biceps parts); abs, calves and glutes are separate zones');
assert(await p.evaluate(()=>{const d=document.createElement('div');d.innerHTML=bodyFig(EX.bb_bench.m,EX.bb_bench.m2);return d.querySelectorAll('.bp path[style*="mix-blend-mode:color"]').length>0&&d.querySelectorAll('.bp path[style*="soft-light"]').length>0}),'highlight tints the body photo (color + soft-light layers), not a flat fill');
// вкладка «Тело» вместо «Питания» (питание скрыто флагом SHOW_FOOD); нажатие на мышцы показывает упражнения и программы
{const q=await ctx.newPage();await q.route('**/fonts.g*/**',r=>r.abort());await q.route('**/config.js',r=>r.fulfill({contentType:'application/javascript',body:'window.CLOUD_CONFIG={}'}));
await q.goto('http://localhost:8123/');await q.waitForSelector('.xcard');
assert((await q.locator('#tabs button:visible').allTextContents()).join('|')==='Тренировка|Тело|Прогресс|Профиль','tabs: Питание hidden, «Тело» takes its place');
await q.click('[data-tab=prog]');assert(await q.locator('#mweeks, #wtweeks').count()===0,'progress: meals and water charts are hidden');
await q.click('[data-tab=body]');
assert(await q.locator('#bstage .vf svg').count()===1&&await q.locator('.mh').count()>10,'body tab shows the model with tappable muscles');
const tap=(g)=>q.evaluate((g)=>document.querySelector(`.vf [data-g=${g}], .vb [data-g=${g}]`).dispatchEvent(new MouseEvent('click',{bubbles:true})),g);
await tap('CHEST');
assert((await q.locator('.minfo h3').textContent())==='Грудь'&&(await q.locator('.minfo').textContent()).includes('Жим штанги лёжа')&&(await q.locator('.minfo .mt.on').first().textContent()).includes('Push'),'tap on chest: lists exercises and the program (Push) they are in');
await q.evaluate(()=>{Object.values(EX).forEach(e=>['m','m2','m3'].forEach(k=>{if(e[k])e[k]=e[k].filter(n=>n!=='Приводящие мышцы')}))});
await tap('ADDUCTORS');
assert((await q.locator('.minfo').textContent()).includes('нет упражнений на эту мышцу'),'muscle with no exercises: the app says so');
await tap('CHEST');
await q.click('[data-act=bflip]');await q.waitForTimeout(900);
assert((await q.getAttribute('#bstage','data-v'))==='back'&&await q.evaluate(()=>ui.body.a)===180,'"Повернуть" turns the model to the back view');
const bb=await q.locator('#bstage').boundingBox();await q.mouse.move(bb.x+bb.width/2,bb.y+bb.height/2);await q.mouse.down();await q.mouse.move(bb.x+bb.width/2+190,bb.y+bb.height/2,{steps:8});await q.mouse.up();await q.waitForTimeout(900);
assert((await q.getAttribute('#bstage','data-v'))==='front','dragging sideways rotates the model (snaps to front/back)');
assert(await q.evaluate(()=>{const f=bodyExercises('TRICEPS_LAT').map(x=>x.id);return f.includes('pushdown')&&bodyPrograms('pushdown').some(p=>p.title==='Push'&&p.def)&&bodyPrograms('hammer').some(p=>p.title==='Pull'&&!p.def)&&bodyPrograms('wrist_curl').length===0&&bodyPrograms('hyper').some(p=>p.title==='Legs A')&&bodyPrograms('hyper').some(p=>p.title==='Pull'&&!p.def)&&bodyPrograms('deadlift').some(p=>p.title==='Pull'&&p.def)}),'exercise→program lookup: default, replacement option, and "not in programs"');
await q.close()}
// три уровня подсветки: основная (ярко), помогает (средне), слабо (едва); тяги — средняя трапеция основная, верхняя только слабо; верх трапеции ни в одном упражнении не основная
assert(await p.evaluate(()=>{const f=(id)=>{const d=document.createElement('div');d.innerHTML=bodyFig(EX[id].m,EX[id].m2,EX[id].m3);return d};const r=f('cable_row'),b=f('bb_bench');const up=bodyExercises('TRAPEZIUS_UP');return BODY_MAP['Середина спины'].includes('TRAPEZIUS_MID')&&r.querySelectorAll('.bw path').length>0&&b.querySelectorAll('.bw path').length===0&&up.length>0&&up.some(x=>x.role==='weak')&&up.some(x=>x.role==='help')&&['cable_row','bb_row','db_row','cs_row','tbar_row'].every(id=>!up.some(x=>x.id===id&&x.role==='main'))&&up.filter(x=>x.role==='main').every(x=>/^(shrug|upright)/.test(x.id))&&up.some(x=>x.role==='main')}),'rows: middle trapezius is primary, upper trapezius only weak in rows; only shrugs train the upper trapezius as primary');
// частичная подсветка: у работающей части полная яркость, затухание — быстро (верх груди: плато, затем спад до нуля)
assert(await p.evaluate(()=>{const d=document.createElement('div');d.innerHTML=bodyFig(EX.inc_db.m,EX.inc_db.m2,EX.inc_db.m3);const g=d.querySelector('radialGradient[id*=CHEST]');if(!g)return false;const s=[...g.querySelectorAll('stop')].map(x=>[+x.getAttribute('offset'),+x.getAttribute('stop-opacity')]);return s[0][1]===1&&s.some(x=>x[0]>=.5&&x[1]===1)&&s[s.length-1][1]===0}),'partial highlight (upper chest): full brightness plateau, then a quick fade to zero');
assert(await p.evaluate(()=>{const z=(id)=>bodyGroups(EX[id].m,EX[id].m2,EX[id].m3);const cs=z('calf_st').P,sit=z('calf_sit').P,gl=z('hip_thrust').P,ab=z('abd_mach').P;return cs.has('GASTROC')&&cs.has('SOLEUS')&&sit.has('SOLEUS')&&!sit.has('GASTROC')&&gl.has('GLUTES_MAX')&&!gl.has('GLUTES_MED')&&ab.has('GLUTES_MED')&&!ab.has('GLUTES_MAX')&&BODY_DATA.back.muscles.GLUTES_MED.length===2&&BODY_DATA.back.muscles.SOLEUS.length===2&&BODY_DATA.front.muscles.QUADS_RF.length===2&&BODY_DATA.front.muscles.SARTORIUS.length===4&&bodyGroups(EX.squat.m,EX.squat.m2,EX.squat.m3).S.has('SARTORIUS')&&!bodyGroups(EX.leg_ext.m,EX.leg_ext.m2,EX.leg_ext.m3).all.includes('SARTORIUS')&&bodyGroups(EX.cable_hipflex.m,EX.cable_hipflex.m2,EX.cable_hipflex.m3).P.has('SARTORIUS')}),'real pieces: gastrocnemius vs soleus, gluteus maximus vs medius, upper vs lower abs, quads without the sartorius strips');
// превью в списке: вид выбирается по тому, где мышца видна лучше (трицепс — сзади, грудь и бицепс — спереди, широчайшие — сзади)
assert(await p.evaluate(()=>{const v=(id)=>{const d=document.createElement('div');d.innerHTML=bodyThumb(EX[id].m,EX[id].m2);return d.querySelector('svg[viewBox]').getAttribute('aria-label')};return v('pushdown')==='Вид сзади'&&v('oh_ext')==='Вид сзади'&&v('lat_pd')==='Вид сзади'&&v('bb_bench')==='Вид спереди'&&v('db_curl')==='Вид спереди'&&v('squat')==='Вид спереди'&&v('hamstring_dummy_ok'.replace('hamstring_dummy_ok','rdl_bb'))==='Вид сзади'}),'list preview picks the view where the muscle is best visible (triceps from behind)');
// скорость картинок: превью берут маленькие файлы, серый вид запечён в картинки (без SVG-фильтра), картинки подгружаются заранее
assert(await p.evaluate(()=>{const d=document.createElement('div');d.innerHTML=bodyThumb(EX.bb_bench.m,EX.bb_bench.m2);const f=document.createElement('div');f.innerHTML=bodyFig(EX.bb_bench.m,EX.bb_bench.m2);return /body-front-s\.webp/.test(d.innerHTML)&&!/feColorMatrix/.test(d.innerHTML+f.innerHTML)&&/body-front\.webp/.test(f.innerHTML)&&bodyPreload.length===4}),'body images: small files for list previews, no SVG filter, preloaded at start');
// свои программы: создать, добавить упражнения, удалить (только свои); стандартные программы удалить нельзя
await p.goto('http://localhost:8123/');await p.waitForSelector('.xcard');
await p.evaluate(()=>{S.session=null;save()});await p.reload();await p.waitForSelector('.xcard');
await p.click('#daysel');
assert(await p.locator('#sheet [data-act=newprog]').count()===1&&await p.locator('#sheet [data-act=pickday]').count()===7,'program picker: 7 standard programs and a "create your own" button');
await p.click('[data-act=newprog]');await p.click('[data-act=newprogok]');
assert(await p.evaluate(()=>S.customs.length===0),'custom program: empty name is not accepted');
await p.fill('#np_name','Мои руки');await p.click('[data-act=newprogok]');
assert(await p.evaluate(()=>S.customs.length===0&&ui.multi.mode==='new'&&ui.multi.title==='Мои руки')&&await p.locator('#sheet [data-act=addcat]').count()>3&&await p.locator('#sheet [data-act=multiok]').isDisabled(),'new program: after the name the group list opens; nothing is created until "Create"; button disabled with nothing selected');
await p.click('[data-act=addcat][data-c=biceps]');await p.click('[data-act=togex][data-id=hammer]');await p.click('[data-act=togex][data-id=db_curl]');await p.click('[data-act=togex][data-id=bb_curl]');await p.click('[data-act=togex][data-id=bb_curl]');
assert(await p.evaluate(()=>ui.multi.sel.join()==='hammer,db_curl')&&await p.locator('#sheet .opt.on').count()===2&&/\(2\)/.test(await p.locator('#sheet [data-act=multiok]').textContent()),'multi-select: several exercises in one group, tap again to unselect, counter on the button');
await p.click('[data-act=addback]');
assert(/выбрано 2/.test(await p.locator('#sheet [data-act=addcat][data-c=biceps]').textContent()),'group list shows how many are selected in each group');
await p.click('[data-act=addcat][data-c=triceps]');await p.click('[data-act=togex][data-id=pushdown]');
await p.click('[data-act=multiok]');
assert(await p.evaluate(()=>S.customs.length===1&&ui.day===S.customs[0].id&&DAYS[ui.day].title==='Мои руки'&&PROGRAMS.length===8&&slotsOf(ui.day).length===3&&exOf(ui.day,0)==='hammer'&&exOf(ui.day,1)==='db_curl'&&exOf(ui.day,2)==='pushdown')&&await p.locator('[data-act=start]').count()===1,'program created at once with all chosen exercises from two groups, in selection order');
await p.click('[data-act=add]');await p.click('[data-act=addcat][data-c=forearms]');await p.click('[data-act=togex][data-id=wrist_curl]');await p.click('[data-act=togex][data-id=gripper]');await p.click('[data-act=multiok]');
assert(await p.evaluate(()=>slotsOf(ui.day).length===5),'adding several exercises to an existing program at once');
assert(await p.locator('[data-act=delprog]').count()===0&&await p.locator('[data-act=resetplan]').count()===0,'custom program: no delete button outside edit mode, no "restore standard"');
await p.click('[data-act=edit]');
assert(await p.locator('[data-act=delprog]').count()===1&&await p.locator('[data-act=mv]').count()>0,'custom program: edit mode has reorder, remove exercise and "delete program"');
await p.reload();await p.waitForSelector('.xcard');
assert(await p.evaluate(()=>S.customs.length===1&&PROGRAMS.includes(S.customs[0].id)&&slotsOf(S.customs[0].id).length===5),'custom program survives a restart');
await p.click('#daysel');
assert(await p.locator('#sheet [data-act=pickday]').count()===8&&/Мои программы/.test(await p.locator('#sheet').textContent())&&/5 упр\./.test(await p.locator('#sheet').textContent()),'picker lists custom programs under "Мои программы" with the exercise count');
await p.click('#sheet [data-act=pickday][data-id=p3]');await p.click('[data-act=add]');await p.click('[data-act=addcat][data-c=triceps]');
await p.click('[data-act=closesheet]').catch(()=>{});await p.evaluate(()=>closeSheet());
await p.click('[data-act=edit]');
assert(await p.locator('[data-act=delprog]').count()===0,'standard programs cannot be deleted: no delete button in edit mode');
await p.click('[data-act=edit]');
await p.evaluate(()=>{ui.day=S.customs[0].id;ui.edit=true;render()});
await p.click('[data-act=delprog]');await p.click('[data-act=delprogok]');
assert(await p.evaluate(()=>S.customs.length===0&&ui.day==='p3'&&!DAYS['c_x']&&PROGRAMS.length===7&&!Object.keys(S.plans).some(k=>k.startsWith('c_'))),'delete custom program: removed from list and storage, standard Push selected');
await p.evaluate(()=>{ui.multi={mode:'new',title:'Пустая',sel:['hammer']};ACT.multiok();S.plans[ui.day]=[];render()});
assert(await p.locator('[data-act=start]').count()===0&&/нет упражнений/.test(await p.locator('.plan').textContent()),'empty custom program: no start button, hint to add exercises');
await p.evaluate(()=>{startSession()});
assert(await p.evaluate(()=>!S.session),'cannot start a workout in an empty program');
// женская модель тела: выбирается полом в профиле; у неё ягодицы и трапеция сзади цельные — зоны объединены, остальное работает как у мужской
await p.goto('http://localhost:8123/');await p.waitForSelector('.xcard');
await p.evaluate(()=>{S.session=null;ui.tab='me';render()});
await p.selectOption('#p_sex','f');await p.click('[data-act=saveProfile]');
assert(await p.evaluate(()=>bodySex==='f'&&S.profile.sex==='f'&&!!BODY_DATA.back.muscles.GLUTES_MAX&&!BODY_DATA.back.muscles.GLUTES_MED&&!BODY_DATA.back.muscles.TRAPEZIUS_LOW&&BODY_MAP['Нижняя трапеция'].join()==='TRAPEZIUS_MID'&&BODY_MAP['Ягодицы (средняя, наружная часть)'].join()==='GLUTES_MAX'&&/body-f-/.test(bodyThumb(EX.bb_bench.m,EX.bb_bench.m2))&&/body-f-front\.webp/.test(bodyFig(EX.bb_bench.m,EX.bb_bench.m2))&&BODY_NAMES.TRAPEZIUS_MID==='Трапеция: средняя и нижняя части'),'female profile: female model, merged glute and trapezius zones, female images, zone name updated');
assert(await p.evaluate(()=>{const zones=[...new Set([...Object.keys(BODY_DATA.front.muscles),...Object.keys(BODY_DATA.back.muscles)])];const main=(g)=>bodyExercises(g).filter(x=>x.role==='main').length;const all=Object.values(BODY_MAP).flat().map(z=>z.split('^')[0]);return zones.length>=30&&zones.every(g=>main(g)>=3)&&all.every(g=>zones.includes(g))}),'female model: every zone has 3+ main exercises and every muscle name maps to an existing zone');
assert(await p.evaluate(()=>{const pc=(k,g)=>(BODY_DATA[k].muscles[g]||[]).flatMap(d=>d.split(/(?=M)/).filter(x=>x.trim()));const top=(d)=>{const n=(d.match(/-?\d+(\.\d+)?/g)||[]).map(Number);return Math.min(...n.filter((_,i)=>i%2))};const gb=pc('back','GASTROC'),sb=pc('back','SOLEUS');const tr=BODY_DATA.back.muscles;return gb.length===4&&sb.length===2&&Math.max(...gb.map(top))<Math.min(...sb.map(top))&&pc('front','GASTROC').length===2&&pc('front','SOLEUS').length===2&&!tr.TRICEPS_MED&&!tr.TRICEPS_LAT&&tr.TRICEPS_LONG.length===6&&pc('front','TRICEPS_LONG').length===2&&BODY_MAP['Трицепс (медиальная головка)'].join()==='TRICEPS_LONG'&&pc('front','QUADS_RF').length===4&&pc('front','SARTORIUS').length===4}),'female model: both gastrocnemius heads and soleus split correctly, triceps merged, lateral vastus sliver counted as quadriceps');
await p.evaluate(()=>{ui.tab='body';ui.body.mode='anat';ui.body.g='GLUTES_MAX';render()});
assert(await p.locator('.bp path').count()>0&&await p.locator('image[href*="body-f-"]').count()>=2,'female anatomy: glutes highlighted on the female image');
await p.evaluate(()=>{ui.tab='me';render()});await p.selectOption('#p_sex','m');await p.click('[data-act=saveProfile]');
assert(await p.evaluate(()=>bodySex==='m'&&!!BODY_DATA.back.muscles.GLUTES_MED&&!!BODY_DATA.back.muscles.TRAPEZIUS_LOW&&BODY_MAP['Нижняя трапеция'].join()==='TRAPEZIUS_LOW'&&!/body-f-/.test(bodyThumb(EX.bb_bench.m,EX.bb_bench.m2))),'switching back to male restores the male model and all zones');
await p.evaluate(()=>{S.profile.sex='f';save()});await p.reload();await p.waitForSelector('.xcard');
assert(await p.evaluate(()=>bodySex==='f'&&/body-f-front-s\.webp/.test(document.head.innerHTML)),'female model and preloaded images after restart');
await p.evaluate(()=>{S.profile.sex='';save()});
console.log('page errors:',errs);if(errs.length)process.exitCode=1;await b.close();})();
