// Тест облачной синхронизации на поддельном Supabase (без сети). Запуск: python3 -m http.server 8123 & node tests/cloud.js
const {chromium}=require('playwright');
const assert=(c,m)=>{if(!c){console.log('FAIL',m);process.exitCode=1}else console.log('ok  ',m)};
const U='https://mock.supabase.co';let row=null;
async function mock(page){
  await page.route('**/fonts.g*/**',r=>r.abort());
  await page.route('**/config.js',r=>r.fulfill({contentType:'application/javascript',body:`window.CLOUD_CONFIG={url:'${U}',key:'k'}`}));
  await page.route(U+'/auth/v1/token*',r=>{const b=JSON.parse(r.request().postData());
    if(b.password!=='good')return r.fulfill({status:400,contentType:'application/json',body:'{"error":"invalid"}'});
    r.fulfill({contentType:'application/json',body:JSON.stringify({access_token:'a',refresh_token:'r',expires_in:3600,user:{id:'u1',email:b.email}})});});
  await page.route(U+'/rest/v1/snapshots*',r=>{const q=r.request();
    if(q.method()==='POST'){row=JSON.parse(q.postData());return r.fulfill({status:201,body:''});}
    r.fulfill({contentType:'application/json',body:JSON.stringify(row?[{data:row.data}]:[])});});
}
const login=async(p,pw)=>{await p.click('[data-tab=me]');await p.fill('#c_email','me@x.com');await p.fill('#c_pass',pw);await p.click('[data-act=cloudLogin]');};
(async()=>{const b=await chromium.launch();
const c1=await b.newContext({viewport:{width:390,height:844},serviceWorkers:'block'});const p1=await c1.newPage();await mock(p1);await p1.goto('http://localhost:8123/');
await p1.click('[data-tab=me]');assert(await p1.locator('#c_email').count()===1,'login form shown when cloud configured');
await login(p1,'bad');await p1.waitForTimeout(400);assert(await p1.locator('#c_email').count()===1,'wrong password keeps login form');
await p1.fill('#c_pass','good');await p1.click('[data-act=cloudLogin]');await p1.waitForSelector('[data-act=cloudLogout]');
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
const c3=await b.newContext({viewport:{width:390,height:844},serviceWorkers:'block'});const p3=await c3.newPage();await mock(p3);await p3.goto('http://localhost:8123/');
await p3.click('[data-tab=food]');await p3.click('[data-act=water][data-v="250"]');
await login(p3,'good');await p3.waitForSelector('[data-act=cloudTake]');
assert(Object.values(row.data.water)[0]===500,'cloud is not overwritten by a fresh phone with a couple of records');
await p3.click('[data-act=cloudTake]');await p3.waitForLoadState();await p3.waitForTimeout(500);
assert((await p3.evaluate(()=>Object.values(JSON.parse(localStorage.getItem('masa_v1')).water)[0]))===500,'"take from cloud" replaces local data');
const c4=await b.newContext({viewport:{width:390,height:844},serviceWorkers:'block'});const p4=await c4.newPage();await mock(p4);await p4.goto('http://localhost:8123/');
await p4.click('[data-tab=food]');await p4.click('[data-act=water][data-v="250"]');
await login(p4,'good');await p4.waitForSelector('[data-act=cloudKeep]');await p4.click('[data-act=cloudKeep]');await p4.waitForTimeout(2600);
assert(Object.values(row.data.water)[0]===250,'"keep this phone" uploads local data to the cloud');
// сброс очищает и облако
await p2.click('[data-tab=me]');await p2.click('[data-act=reset]');await p2.click('[data-act=resetOk]');await p2.waitForLoadState();await p2.waitForTimeout(500);
assert(!row.data.water&&!row.data.meals,'reset also wipes cloud copy');
await b.close();})();
