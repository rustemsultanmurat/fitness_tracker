// Проверка service worker: картинки из кэша без сети; при медленной сети страница открывается из кэша (не ждёт сеть)
const {chromium}=require('playwright');const http=require('http'),fs=require('fs'),path=require('path');let fails=0;const assert=(c,m)=>{if(c)console.log('ok  ',m);else{fails++;console.log('FAIL',m)}};
// свой маленький сервер: отдаёт файлы приложения, а config.js подменяет пустым (без облака и входа), чтобы service worker видел ту же картину
const types={'.html':'text/html','.js':'application/javascript','.css':'text/css','.json':'application/json','.webp':'image/webp','.svg':'image/svg+xml','.png':'image/png'};
let slowJs=false;const imgHdr=[];
const srv=http.createServer((q,r)=>{let u=decodeURIComponent(q.url.split('?')[0]);if(u==='/')u='/index.html';if(u.includes('/img/'))imgHdr.push([u,q.headers['cache-control']||'']);if(slowJs&&u==='/app.js')return setTimeout(()=>{r.statusCode=200;r.end('/*slow*/')},8000);if(u==='/config.js'){r.setHeader('content-type','application/javascript');return r.end('window.CLOUD_CONFIG={}')}
 const f=path.join(__dirname,'..',u);fs.readFile(f,(e,d)=>{if(e){r.statusCode=404;return r.end()}r.setHeader('content-type',types[path.extname(f)]||'application/octet-stream');r.end(d)})}).listen(8125);
(async()=>{const b=await chromium.launch();const c=await b.newContext({viewport:{width:390,height:844}});const p=await c.newPage();
await p.goto('http://localhost:8125/');await p.waitForFunction(()=>navigator.serviceWorker&&navigator.serviceWorker.controller||navigator.serviceWorker.ready.then(()=>true),null,{timeout:15000});await p.waitForTimeout(1500);await p.reload();await p.waitForSelector('.xcard');
assert(await p.evaluate(()=>document.querySelectorAll('link[rel=preload][as=image]').length>=2),'small body images are preloaded from <head>');
assert(await p.evaluate(async()=>{const k=await caches.keys();const c=await caches.open(k[0]);return !!(await c.match('img/body-front-s.webp'))&&!!(await c.match('img/body-front.webp'))}),'images are in the cache');
assert(imgHdr.filter(([u])=>u==='/img/body-f-back.webp').length>0&&imgHdr.filter(([u])=>u==='/img/body-f-back.webp').every(([,h])=>/no-cache/.test(h)),'a new version downloads images bypassing the browser HTTP cache (no stale picture next to new code)');
// сеть для картинок «сломана»: страница всё равно показывает схемы (из кэша)
let imgReq=0;await p.route('**/img/**',r=>{imgReq++;r.abort()});
await p.reload();await p.waitForSelector('.xcard');await p.waitForTimeout(800);
assert(imgReq===0&&await p.evaluate(()=>[...document.querySelectorAll('.bt image')].length>0),'images come from the cache without touching the network');
// медленная сеть для кода: ждём не дольше ~2.5 с и открываем из кэша
await p.unroute('**/img/**');
slowJs=true;
const t=Date.now();await p.reload({waitUntil:'commit'});await p.waitForSelector('.xcard',{timeout:20000});const dt=Date.now()-t;
assert(dt<5000,'slow network: the app opens from cache in '+dt+' ms (not waiting 8 s for the network)');
await b.close();srv.close();console.log(fails?'FAILED '+fails:'all ok');process.exit(fails?1:0)})();
