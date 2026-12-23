// Тест облачной синхронизации на поддельном Supabase (без сети). Запуск: python3 -m http.server 8123 & node tests/cloud.js
const {chromium}=require('playwright');
const assert=(c,m)=>{if(!c){console.log('FAIL',m);process.exitCode=1}else console.log('ok  ',m)};
const U='https://mock.supabase.co';let row=null;
async function mock(page){
  await page.route('**/data.js',async r=>{const resp=await r.fetch();await r.fulfill({response:resp,body:(await resp.text()).replace('const SHOW_FOOD = false','const SHOW_FOOD = true')})});
  await page.route('**/fonts.g*/**',r=>r.abort());
  await page.route('**/config.js',r=>r.fulfill({contentType:'application/javascript',body:`window.CLOUD_CONFIG={url:'${U}',key:'k'}`}));
  await page.route(U+'/auth/v1/token*',r=>{const b=JSON.parse(r.request().postData());
    if(b.password!=='good')return r.fulfill({status:400,contentType:'application/json',body:'{"error":"invalid"}'});
    r.fulfill({contentType:'application/json',body:JSON.stringify({access_token:'a',refresh_token:'r',expires_in:3600,user:{id:'u1',email:b.email}})});});
  await page.route(U+'/rest/v1/snapshots*',r=>{const q=r.request();
    if(q.method()==='POST'){row=JSON.parse(q.postData());return r.fulfill({status:201,body:''});}
    r.fulfill({contentType:'application/json',body:JSON.stringify(row?[{data:row.data}]:[])});});
}
const login=async(p,pw)=>{await p.fill('#c_email','me@x.com');await p.fill('#c_pass',pw);await p.click('[data-act=cloudLogin]');};
(async()=>{const b=await chromium.launch();
const c1=await b.newContext({viewport:{width:390,height:844},serviceWorkers:'block'});const p1=await c1.newPage();await mock(p1);await p1.goto('http://localhost:8123/');
assert(await p1.locator('#c_email').count()===1&&await p1.locator('#tabs').isHidden()&&await p1.locator('.xcard').count()===0,'login page shown first; app contents and tabs hidden');
assert(await p1.evaluate(()=>getComputedStyle(document.documentElement).overflowX==='hidden'&&getComputedStyle(document.body).overflowX==='hidden'&&getComputedStyle(document.querySelector('.login input')).touchAction==='pan-y'&&document.documentElement.scrollWidth===innerWidth&&document.documentElement.scrollHeight<=innerHeight),'login page fits the screen: no horizontal or vertical scroll');
await login(p1,'bad');await p1.waitForTimeout(400);assert(await p1.locator('#c_email').count()===1,'wrong password keeps login form');
await p1.fill('#c_pass','good');await p1.click('[data-act=cloudLogin]');await p1.waitForSelector('#tabs',{state:'visible'});assert(await p1.locator('#c_email').count()===0,'after login the app opens');await p1.click('[data-tab=me]');await p1.waitForSelector('[data-act=cloudLogout]');
assert(row!==null,'first sync uploaded local data');
await p1.click('[data-tab=food]');await p1.click('[data-act=water][data-v="500"]');await p1.click('[data-act=meal][data-id=lunch][data-v="1"]');await p1.waitForTimeout(2600);
const w=Object.values(row.data.water)[0];assert(w===500&&Object.values(row.data.meals)[0].lunch===1,'changes auto-uploaded within 2s');
// новое устройство
const c2=await b.newContext({viewport:{width:390,height:844},serviceWorkers:'block'});const p2=await c2.newPage();await mock(p2);await p2.goto('http://localhost:8123/');
await login(p2,'good');await p2.waitForFunction(()=>{const s=JSON.parse(localStorage.getItem('masa_v1')||'null');return s&&s.water&&Object.values(s.water)[0]===500},null,{timeout:5000});
assert(true,'new device pulled data from cloud');
await p2.waitForLoadState();await p2.click('[data-tab=food]');
assert((await p2.locator('.cnt').allTextContents()).join()==='0,1,0,0,0','new device shows lunch x1 after reload');
// новый телефон с парой записей уже ДО входа: облако нельзя молча затереть — спрашиваем
const c3=await b.newContext({viewport:{width:390,height:844},serviceWorkers:'block'});const p3=await c3.newPage();await mock(p3);await p3.addInitScript(()=>{try{if(!localStorage.getItem('masa_v1'))localStorage.setItem('masa_v1',JSON.stringify({v:1,savedAt:Date.now(),water:{[new Date().toISOString().slice(0,10)]:250}}))}catch(e){}});await p3.goto('http://localhost:8123/');
await login(p3,'good');await p3.waitForSelector('[data-act=cloudTake]');
assert(Object.values(row.data.water)[0]===500,'cloud is not overwritten by a fresh phone with a couple of records');
await p3.click('[data-act=cloudTake]');await p3.waitForLoadState();await p3.waitForTimeout(500);
assert((await p3.evaluate(()=>Object.values(JSON.parse(localStorage.getItem('masa_v1')).water)[0]))===500,'"take from cloud" replaces local data');
const c4=await b.newContext({viewport:{width:390,height:844},serviceWorkers:'block'});const p4=await c4.newPage();await mock(p4);await p4.addInitScript(()=>{try{if(!localStorage.getItem('masa_v1'))localStorage.setItem('masa_v1',JSON.stringify({v:1,savedAt:Date.now(),water:{[new Date().toISOString().slice(0,10)]:250}}))}catch(e){}});await p4.goto('http://localhost:8123/');
await login(p4,'good');await p4.waitForSelector('[data-act=cloudKeep]');await p4.click('[data-act=cloudKeep]');await p4.waitForTimeout(2600);
assert(Object.values(row.data.water)[0]===250,'"keep this phone" uploads local data to the cloud');
// сброс очищает и облако
await p2.click('[data-tab=me]');await p2.click('[data-act=reset]');await p2.click('[data-act=resetOk]');await p2.waitForLoadState();await p2.waitForTimeout(500);
assert(!row.data.water&&!row.data.meals,'reset also wipes cloud copy');
// выход возвращает страницу входа; вход по Enter; после перезапуска остаёмся внутри
const c5=await b.newContext({viewport:{width:390,height:844},serviceWorkers:'block'});const p5=await c5.newPage();await mock(p5);await p5.goto('http://localhost:8123/');await p5.waitForSelector('#c_email');
await p5.fill('#c_email','me@x.com');await p5.fill('#c_pass','good');await p5.press('#c_pass','Enter');await p5.waitForSelector('#tabs',{state:'visible'});
assert(true,'Enter in password field logs in');
await p5.reload();await p5.waitForSelector('#tabs',{state:'visible'});assert(await p5.locator('#c_email').count()===0,'stays logged in after restart');
await p5.click('[data-tab=me]');await p5.click('[data-act=cloudLogout]');await p5.waitForSelector('#c_email');
assert(await p5.locator('#tabs').isHidden()&&await p5.locator('.xcard').count()===0,'logout shows login page, contents hidden');
await b.close();})();
