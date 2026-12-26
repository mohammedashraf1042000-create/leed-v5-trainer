// node tools/test_engine.js : logic checks without a browser
const fs=require('fs'),vm=require('vm'),p=require('path'),R=p.join(__dirname,'..');
const store={};const ctx={window:{},console,Date,Math,JSON,localStorage:{getItem:k=>k in store?store[k]:null,setItem:(k,v)=>store[k]=String(v),removeItem:k=>delete store[k],key:i=>Object.keys(store)[i],get length(){return Object.keys(store).length}}};
vm.createContext(ctx);['data/bank.js','data/reference.js','js/engine.js'].forEach(f=>{vm.runInContext(fs.readFileSync(p.join(R,f),'utf8'),ctx);vm.runInContext('for(const k in window)globalThis[k]=window[k]',ctx)});
const E=ctx.window.E;let bad=0;const ok=(c,m)=>{if(!c){bad++;console.log('FAIL',m)}};
E.load();
for(let i=0;i<30;i++){const m=E.mock(100);ok(m.length===100&&new Set(m).size===100,'mock 100');const c={};m.forEach(x=>{const l=E.getQ(x).l;c[l]=(c[l]||0)+1});ok(c[1]===39&&c[2]===16&&c[3]===24&&c[4]===21,'blueprint '+JSON.stringify(c));const n=E.mock(38);ok(n.length===38&&new Set(n).size===38,'mini')}
for(const n of[5,10,15,20,30,50]){const q=E.mixed(n);ok(q.length===n&&new Set(q).size===n,'mixed '+n)}
// drills: independent arithmetic check
for(const g in E.GEN)for(let i=0;i<800;i++){const q=E.getQ('gen:'+g+':'+i);ok(q.o.length===4&&q.o.filter(o=>o[3]).length===1&&new Set(q.o.map(o=>o[0])).size===4,'drill '+g+i+JSON.stringify(q.o));
  const N=(q.q.match(/[\d,]+(\.\d+)?/g)||[]).map(x=>+x.replace(/,/g,'')),a=parseFloat(q.o[0][0].replace(/,/g,''));
  if(g==='levels'){const L=/Silver/.test(q.q)?50:/Gold/.test(q.q)?60:80;ok(a===L-N[0]&&(N[0]<50?L===50:N[0]<60?L===60:L===80),'levels')}
  if(g==='parking'){const t=/60%/.test(q.q)?.6:.3;ok((N[0]-a)/N[0]>=t-1e-9&&(N[0]-a-1)/N[0]<t,'parking '+q.q+a)}
  if(g==='ev'){const r=/residential/.test(q.q),two=/2 points/.test(q.q),p=r?(two?.15:.1):(two?.1:.05),m=r?(two?10:5):(two?4:2);ok(a>=m&&a/N[0]>=p-1e-9&&(a===m||(a-1)/N[0]<p),'ev '+q.q+a)}
  if(g==='jobs')ok(a/N[0]>=.15-1e-9&&(a-1)/N[0]<.15,'jobs');
  if(g==='payback')ok(Math.abs(N[0]+a*N[1]-N[2]-a*N[3])<1e-6,'payback '+q.q+a)}
// history, mistakes, due, backup
const s=E.create({kind:'quick',title:'t',ids:E.mixed(10)});s.qids.forEach((_,i)=>{s.ans[i]=s.perm[i].indexOf(i<4?1:0);s.at[i]=Date.now();s.time[i]=20});E.finish(s);
ok(E.result(s).ok===6&&E.result(s).bad===4,'result');ok(E.openMistakes().length===4,'mistakes');ok(E.summary().acc===60,'acc');
const r=n=>{const x=E.create({kind:'mistakes',title:'r',ids:[s.qids[0]]});x.ans[0]=x.perm[0].indexOf(n);x.at[0]=Date.now()+1000;E.finish(x)};
r(1);ok(E.hist().by[s.qids[0]].wrong===2,'repeat');r(0);ok(E.openMistakes().length===4,'one right is not fixed');r(0);ok(E.openMistakes().length===3&&E.fixedMistakes().length===1,'fixed after two');
const b=E.backup();E.resetAll();ok(E.summary().n===0,'reset');ok(E.restore(b)===4,'restore count');ok(E.summary().n===13,'restore data');
let threw=0;try{E.restore('{"x":1}')}catch(e){threw=1}ok(threw,'bad backup');
const v=E.create({kind:'x',mode:'exam',exam:true,limit:60,title:'u',ids:E.mock(38)});v.ans[0]=0;ok(E.summary().n===13,'unfinished exam hidden from stats');
E.finish(v);ok(E.result(v).skip===37,'skip');E.plan();E.readiness();E.weakSet(20);ok(E.sameConcept(['walk','ev'],10).length===10,'same concept');
const c0=E.grade('w:x',0);ok(c0.due<Date.now()+7e5,'again');const c1=E.grade('w:x',2);ok(c1.b===1&&c1.due>Date.now(),'good');
console.log(bad?bad+' FAILED':'engine: all checks passed');process.exit(bad?1:0);
