// Устойчивость к «битым» данным (старые версии, файл-копия, облако): приложение не должно падать.
// Запуск: python3 -m http.server 8123 & node tests/robust.js
const {chromium}=require('playwright');
const assert=(c,m)=>{if(!c){console.log('FAIL',m);process.exitCode=1}else console.log('ok  ',m)};
(async()=>{const b=await chromium.launch();
const bad=[
  ['unknown group',{group:'zzz'}],
  ['session of an unknown program',{session:{id:'x',dayId:'nope',start:1,ex:[]}}],
  ['session with wrong exercise count',{session:{id:'x',dayId:'u1',start:1,warm:[false],ex:[{exId:'bb_bench',sets:[{w:1,r:1,done:false}]}]}}],
  ['session with an unknown exercise',{session:{id:'x',dayId:'p3',start:1,warm:[],ex:[1,2,3,4,5].map(()=>({exId:'zzz',sets:[{}]}))}}],
  ['garbage custom programs',{customs:[1,null,{id:'x',title:'a'},{id:'c_ok1',title:''},{id:'c_ok2',title:'Нормальная'},{id:'p3',title:'x'}],plans:{c_ok2:[{g:'x',sets:3,reps:[8,10],opts:['bb_bench'],pool:'chest'}],c_gone:[]}}],
  ['garbage lists',{workouts:[1,null,{date:5},{date:'2026-01-01',exercises:'x'}],weights:[{d:1},{d:'2026-01-01',w:'abc'},null],meals:[],water:'x',choices:[]}],
  ['unknown exercise choice',{choices:{'u1.0':'zzz'}}],
  ['garbage custom programs',{plans:{p3:[1,null,{g:5}],pl3:'x',lg3:[{id:1,g:'x',sets:3,reps:[8,10],opts:['zzz']}],u1:[{g:'<b>',sets:3,reps:[8,10],opts:['bb_bench'],ss:'a'}],zz:[]}}],
  ['garbage theme',{theme:{x:1}}],
  ['plans not an object',{plans:[1,2]}],
  ['profile is a string',{profile:'zzz'}],
  ['profile with wrong types',{profile:{weight:'abc',goal:{},months:-5,age:'x',name:5,sex:'q',start:'вчера'}}],
  ['workout sets with garbage',{workouts:[{id:7,date:'2026-01-02',exercises:[{exId:'bb_bench',name:'<b>x</b>',sets:[null,1,{w:'<i>',r:'q'},{w:50,r:8}]}],start:'a',end:null}]}],
  ['meals and water as strings',{meals:{'2026-01-02':{lunch:'2',breakfast:'<b>'},'bad':{lunch:1}},water:{'2026-01-02':'500','x':1}}],
  ['session with garbage sets',{session:{id:'x',dayId:'p3',start:'q',warm:[false,false],ex:[1,2,3,4,5].map(()=>({exId:'bb_bench',sets:[null]}))}}],
];
for(const [name,patch] of bad){
  const ctx=await b.newContext({viewport:{width:390,height:844}});const p=await ctx.newPage();const errs=[];
  p.on('pageerror',e=>errs.push(e.message));await p.route('**/fonts.g*/**',r=>r.abort());await p.route('**/config.js',r=>r.fulfill({contentType:'application/javascript',body:'window.CLOUD_CONFIG={}'}));
  await p.addInitScript(([k,v])=>{try{localStorage.getItem(k)||localStorage.setItem(k,v)}catch(e){}},['masa_v1',JSON.stringify(Object.assign({v:1,profile:{weight:76,goal:80,months:8,start:'2026-01-01'},workouts:[]},patch))]);
  await p.goto('http://localhost:8123/');await p.waitForTimeout(300);
  const ok=await p.locator('.goal .xcard').count()>=5;
  for(const tab of ['body','prog','me','train']){await p.click(`[data-tab=${tab}]`);}
  if(name==='workout sets with garbage')assert((await p.evaluate(()=>document.body.innerHTML.includes('<i>')))===false,'garbage text is not injected into the page');
  assert(ok&&errs.length===0,'loads and navigates without errors: '+name+(errs.length?' ('+errs[0]+')':''));
  await ctx.close();
}
await b.close();})();
