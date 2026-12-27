// node tests/ui.js [screenshot dir] : browser test of every page, mode, filter, timer and saved state
const {chromium}=require('playwright'),http=require('http'),fs=require('fs'),path=require('path');
const R=path.join(__dirname,'..'),shots=process.argv[2];let bad=0,n=0;
const ok=(c,m)=>{n++;if(!c){bad++;console.log('FAIL',m)}};
const types={'.js':'text/javascript','.css':'text/css','.html':'text/html'};
const srv=http.createServer((q,r)=>{const f=path.join(R,q.url.split('?')[0]==='/'?'index.html':q.url.split('?')[0]);fs.readFile(f,(e,d)=>{r.writeHead(e?404:200,{'content-type':types[path.extname(f)]||'text/plain'});r.end(d||'')})});
(async()=>{await new Promise(r=>srv.listen(0,r));const U='http://localhost:'+srv.address().port+'/';
const b=await chromium.launch();const errs=[];
const ctx=await b.newContext({reducedMotion:'reduce',viewport:{width:1280,height:860}});await ctx.route(/fonts\.g/,r=>r.abort());
const page=async(c=ctx)=>{const p=await c.newPage();p.setDefaultTimeout(6000);p.on('pageerror',e=>errs.push(e.message));p.on('console',m=>{if(m.type()==='error'&&!/ERR_FAILED/.test(m.text()))errs.push(m.text())});return p};
let p=await page();const act=(a,v)=>p.locator(`[data-act="${a}"]${v!=null?`[data-v="${v}"]`:''}`).filter({visible:true}).first().click();
const go=async h=>{await p.evaluate(h=>location.hash=h,h);await p.waitForTimeout(60)};
const text=()=>p.locator('main').innerText();const E=f=>p.evaluate(f);
const shot=async nme=>shots&&p.screenshot({path:`${shots}/${nme}.png`});
await p.goto(U);await p.waitForSelector('h1');ok(/Welcome/.test(await text()),'welcome');await shot('welcome');
const pages=['dashboard','dashboard-progress','dashboard-readiness','practice-custom','lectures','lectures-1','lectures-2','lectures-3','lectures-4','differences','practice','mocks','mocks-instant','simulation','comparison','mistakes','weak','vocabulary','vocabulary-phrases','vocabulary-similar','vocabulary-quiz','flashcards','plan','history','preferences'];
const sweep=async(tag)=>{for(const x of pages){await go(x);const t=await text();ok(t.length>60&&!/undefined|NaN|\[object/.test(t),`${tag} ${x} text: ${(t.match(/.{30}(undefined|NaN|\[object).{20}/)||[''])[0]}`);
  const o=await p.evaluate(()=>document.documentElement.scrollWidth-innerWidth);ok(o<=0,`${tag} ${x} overflow ${o}`);
  const un=await p.evaluate(()=>[...document.querySelectorAll('main button,main a.b')].filter(e=>e.offsetParent&&e.getBoundingClientRect().height<43&&!e.classList.contains('cell')).map(e=>e.outerHTML.slice(0,80)));ok(!un.length,`${tag} ${x} small target ${un[0]}`)}};
await sweep('empty');
// every nav link
for(const h of await p.locator('#nav .nl').evaluateAll(a=>a.map(x=>x.getAttribute('href')))){await p.click(`#nav a[href="${h}"]`);await p.waitForTimeout(30);ok(await p.locator(`#nav a[href="${h}"][aria-current]`).count()===1,'nav '+h)}
// A: lecture practice with filters
await go('practice-custom');await p.locator('.xd summary').click();const cnt=async()=>+(await p.locator('#poolc').innerText()).replace(/\D/g,'');ok(await cnt()===502,'pool all');
const chip=async(nm,v)=>{const l=p.locator(`input[name="${nm}"][value="${v}"]`);await l.evaluate(e=>e.scrollIntoView({block:'center'}));await l.click();await p.waitForTimeout(30)};
await chip('lect',2);ok(await cnt()===92,'lecture 2 pool');await chip('diff',2);const c2=await cnt();ok(c2>0&&c2<92,'difficulty');await chip('level','A');ok(await cnt()<c2,'level');await chip('state','wrong');ok(await cnt()===0&&await p.locator('[data-act=custom]').isDisabled(),'no wrong yet');
await act('clearf');ok(await cnt()===502,'clear');await chip('lect',3);await chip('n',5);await shot('practice');await act('custom');await p.waitForSelector('.stem');
ok(/^Lecture 3/.test(await p.locator('.qmeta').innerText()),'from lecture 3');
ok(await p.locator('[data-act=check]').isDisabled(),'check disabled first');
// answer with known correctness
const answer=async(right)=>{const j=await E(`(()=>{const s=E.S.sessions[location.hash.slice(5)];return s.perm[s.cur].indexOf(${right?0:2})})()`);await act('pick',j)};
await answer(false);await act('check');ok(await p.locator('.ex .xd[open]').count()===0,'short explanation first');for(const x of await p.locator('.ex .xd summary').all())await x.click();let t=await text();ok(/Not correct/.test(t)&&(t.match(/Why (your answer \([A-D]\)|[A-D]) is wrong/g)||[]).length===3&&/Why [A-D] is correct/.test(t)&&/The rule:/.test(t)&&/Common trap/.test(t)&&/Memory trick/.test(t)&&/Real example/.test(t)&&/Reference: Lecture 3/.test(t)&&/How to think/.test(t)&&/Keywords/.test(t),'explanation parts');
ok(await p.locator('.ex [dir=rtl]').count()>=8,'Arabic parts');await shot('explain');
await act('follow');ok(await p.locator('[data-act=fans]').count()===4,'follow-up');await act('fans',0);ok(await p.locator('.card .o em').count()>=1,'follow-up answered');
await E(()=>{const s=E.S.sessions[location.hash.slice(5)];s.qids[1]=BANK.questions.find(q=>/greenfield/.test(q.q)&&q.o.every(o=>/[a-z]{4,}.*[a-z]{4,}/i.test(o[0]))&&!s.qids.includes(q.id)).id});await act('next');await p.locator('.w.k').first().click();ok(await p.locator('#pop').isVisible(),'word popup');await shot('word');await act('star');ok(await E(()=>Object.values(E.S.cards).some(c=>c.star)),'star saved');
await act('wordmode');ok(await p.locator('.opts .w').count()>4,'word help in options');await act('wordmode');
await act('flag');ok(await p.locator('[data-act=flag][aria-pressed=true]').count()===1,'flag');
await answer(true);await act('check');ok(/Correct/.test(await p.locator('.verdict').innerText()),'correct verdict');
// resume after refresh
await p.reload();await p.waitForSelector('.stem');ok(await E(()=>Object.keys(E.S.sessions[location.hash.slice(5)].ans).length)===2,'resume after refresh');
await act('leave');await go('dashboard');ok(/Finish:/.test(await text()),'resume on dashboard');await act('task','resume');await p.waitForSelector('.stem');
// keyboard
await go(await E(()=>location.hash.slice(1)));await act('next');await p.keyboard.press('b');await p.keyboard.press('Enter');ok(await p.locator('.ex').count()===1,'keyboard');
await act('gridd');await act('askfinish');await act('finish');await p.waitForTimeout(80);ok(/of 5 correct/.test(await text()),'practice result');await shot('result');
// mistakes
await go('mistakes');ok(/Open \(\d/.test(await text()),'mistakes page');await p.locator('.con summary').first().click();ok(await p.locator('.con[open] .verdict').first().isVisible(),'mistake detail');await act('missnew');await p.waitForSelector('.stem');ok(await E(()=>{const s=E.S.sessions[location.hash.slice(5)];const h=E.hist().by;return s.qids.length===10&&!s.qids.some(q=>h[q])}),'new questions same concept');
await act('leave');
// F quick quizzes
for(const k of [5,10,15,20,30,50]){await go('practice');await chip('quickN',k);await chip('quickT',k%20?1:0);await act('quick');await p.waitForSelector('.stem');ok(await E(()=>{const s=E.S.sessions[location.hash.slice(5)];return[s.qids.length,s.limit,new Set(s.qids).size].join()})===[k,k%20?k*72:0,k].join(),'quick '+k);await act('leave')}
await go('practice');await chip('quickN',10);await chip('quickS','calc');await chip('quickA','end');await act('quick');await p.waitForSelector('.stem');ok(await p.locator('.w').count()===0,'exam has no word help');await act('leave');await go('practice');await chip('quickS','weak');await chip('quickA','after');await act('quick');await p.waitForSelector('.stem');await act('leave');
// C simulation
await go('simulation');await act('sim');await p.waitForSelector('.stem');ok(await E(()=>{const s=E.S.sessions[location.hash.slice(5)];return s.qids.length===100&&s.limit===7200&&s.exam}),'sim size');
ok(await p.locator('.w,.ex,.qmeta,[data-act=wordmode]').count()===0,'no help in sim');
const a0=await p.locator('#clock').innerText();await p.waitForTimeout(2300);ok(await p.locator('#clock').innerText()!==a0,'clock runs');await act('clock');ok(/Show/.test(await p.locator('#clock').innerText()),'clock hide');await act('clock');
await act('pick',1);ok(await p.locator('.o.sel').count()===1&&await p.locator('.o.ok,.o.no').count()===0,'answer hidden');await act('pick',2);ok(await E(()=>E.S.sessions[location.hash.slice(5)].ans[0])===2,'change answer');
await act('flag');await p.locator('details summary').click();await p.fill('#qnote','check <b>this</b>');await shot('sim');await act('goto',41);ok(/42 of 100/.test(await p.locator('.tt').innerText()),'jump');
await act('review');await chip('rf','fl');ok(await p.locator('.li').count()===1,'review flagged');await chip('rf','un');ok(await p.locator('.li').count()===99,'review unanswered');await shot('review');await act('unreview');
await p.reload();await p.waitForSelector('.stem');ok(await E(()=>{const s=E.S.sessions[location.hash.slice(5)];return s.ans[0]===2&&s.flag[0]===1&&s.note[0]==='check <b>this</b>'&&s.left<7200}),'sim resume');
ok(!/42 answered/.test(await text()),'x');
// auto submit
await E(()=>{E.S.sessions[location.hash.slice(5)].left=1.5});await p.waitForTimeout(3300);t=await text();ok(/time ended/.test(t)&&/of 100 correct/.test(t),'auto submit');await shot('simresult');
await act('rev','all');ok(await p.locator('.ex').count()===1,'review has explanations');await act('toresult');await act('rev','wrong');ok(await p.locator('.stem').count()===1,'review wrong');await act('leave');
for(const m of['full','share','half','open']){await go('mocks');await act('mock',m);await p.waitForSelector('.stem');await go('mocks')}
// instant-answer exams
for(const[m,n]of[['half',50],['share',38],['short',20],['full',100]]){await go('mocks-instant');await act('learn',m);await p.waitForSelector('.stem');ok(await E(()=>{const s=E.S.sessions[location.hash.slice(5)];return[s.qids.length,new Set(s.qids).size,s.limit,s.exam,s.now].join()})===[n,n,0,false,1].join(),'instant '+m)}
ok(await p.locator('.ex,[data-act=check],#clock').count()===0,'instant: nothing shown before the choice');
await act('pick',await E(()=>E.S.sessions[location.hash.slice(5)].perm[0].indexOf(1)));ok(await p.locator('.ex').count()===1&&await p.locator('.o.ok').count()===1&&await p.locator('.o.no').count()===1,'instant: one tap opens the explanation');await shot('instant');
await p.keyboard.press('ArrowRight');await p.keyboard.press('a');ok(await p.locator('.ex').count()===1&&/2 of 100/.test(await p.locator('.tt').innerText()),'instant: keyboard');
await act('next');await act('next');ok(await p.locator('.ex').count()===0&&/4 of 100/.test(await p.locator('.tt').innerText()),'instant: skip');
await p.reload();await p.waitForSelector('.stem');await E(()=>{const s=E.S.sessions[location.hash.slice(5)];s.cur=2;E.saveSession(s)});await act('pick',1);ok(await p.locator('.ex').count()===1,'instant: still instant after reload');
await act('leave');await p.waitForSelector('.seg');ok(/#mocks-instant/.test(p.url())&&/3 of 100 answered/.test(await text()),'instant: saved under its own tab');await go('mocks');ok(!/instant answers/.test(await text()),'instant not in the other tab');
await go('mocks-instant');await p.locator('.li',{hasText:'3 of 100 answered'}).locator('[data-act=open]').click();await p.waitForSelector('.stem');await act('gridd');await p.locator('#dlg [data-act=askfinish]').click();await act('finish');ok(/of 100 correct/.test(await text()),'instant: result at the end');ok(await E(()=>!E.finished().filter(s=>s.now).some(s=>s.exam)),'instant is not a mock');
await act('retake');await p.waitForSelector('.stem');ok(await E(()=>E.S.sessions[location.hash.slice(5)].now)===1,'instant: retake');
await go('mocks');
// delete unfinished
const u0=await E(()=>E.unfinished().length);await act('askdel');await act('del');ok(await E(()=>E.unfinished().length)===u0-1,'delete unfinished');
await E(()=>E.unfinished().forEach(s=>E.dropSession(s.id)));
// seed realistic history through the engine to exercise charts
await E(()=>{for(let d=12;d>=1;d--){if(d===5)continue;const s=E.create({kind:d%4?'lecture':'mock',exam:!(d%4),mode:d%4?'practice':'exam',limit:d%4?0:2760,title:d%4?'Practice':'Lecture-share mock',ids:d%4?E.mixed(18+d):E.mock(38)});const t=Date.now()-d*864e5;s.qids.forEach((q,i)=>{const r=Math.random()<(.5+(12-d)*.025+(E.getQ(q).l===3?-.2:.1));s.ans[i]=s.perm[i].indexOf(r?0:1);s.at[i]=t+i*4e4;s.time[i]=25+Math.random()*50});s.started=t;s.finished=t+36e5;E.saveSession(s)}E.openMistakes().slice(0,4).forEach(i=>{const s=E.create({kind:'rep',title:'Retake',ids:[i]});s.ans[0]=s.perm[0].indexOf(3);s.at[0]=Date.now()-2*864e5;E.finish(s)})});
await sweep('data');for(const x of['dashboard','dashboard-progress','dashboard-readiness','lectures','lectures-3','mocks','comparison','mistakes','weak','vocabulary','vocabulary-similar','flashcards','plan','history','preferences']){await go(x);if(shots)await p.screenshot({path:`${shots}/d_${x}.png`,fullPage:x!=='lectures-3'&&x!=='vocabulary'&&x!=='vocabulary-similar'})}
await go('dashboard-progress');await p.locator('[data-tip]').nth(4).hover();ok(await p.locator('#tip').isVisible(),'chart tooltip');await chip('chart','week');ok(await p.locator('.chart').first().locator('g').count()===8,'weekly chart');
for(const id of['rep','due','weak','new']){await go('plan');const l=p.locator(`main [data-act=task][data-v=${id}]`);if(await l.count()){await l.first().click();await p.waitForSelector('.stem',{timeout:3000}).catch(()=>ok(false,'task '+id));await act('leave');await E(()=>E.unfinished().forEach(s=>E.dropSession(s.id)))}else ok(id==='x','task missing '+id)}
await go('weak');await act('weakx',20);await p.waitForSelector('.stem');ok(await E(()=>E.S.sessions[location.hash.slice(5)].qids.length)===20,'weak exam');await go('weak');await act('concept');await p.waitForTimeout(150);ok(await p.locator('.con[open]').count()===1,'study concept opens');await act('pcon');await p.waitForSelector('.stem');
await go('history');await act('open');await p.waitForTimeout(80);ok(await p.locator('h1').count()>0,'history open');
// vocabulary
await go('vocabulary');await p.fill('#vq','runoff');ok(await p.locator('#vlist .li').count()>=1&&await p.locator('#vlist .li').count()<10,'vocab search');await p.fill('#vq','');await p.selectOption('#vg',{index:2});await chip('vf','star');await chip('vf','all');await p.selectOption('#vg','');await act('vmore');ok(await p.locator('#vlist .li').count()===100,'vocab more');
await go('vocabulary-quiz');await act('vqs');for(let i=0;i<10;i++){await act('vqa',i%4);await act('vqn')}ok(/of 10 correct/.test(await text()),'vocab quiz');
for(const d of['words','facts','pairs','hard']){await go('flashcards');await act('deck',d);let k=0;while(await p.locator('.flash').count()&&k++<30){await act('flip');if(k===1&&d==='words')await shot('card');await act('grade',k===1?0:2)}ok(/Finished/.test(await text()),'deck '+d);await go('dashboard')}
// custom word
await E(()=>{const s=E.create({kind:'x',title:'x',ids:[BANK.questions[3].id]});location.hash='run-'+s.id});await p.waitForSelector('.stem');await p.locator('.w:not(.k)').first().click();await p.fill('#ownw','معنى');await act('ownsave');await go('vocabulary');await p.fill('#vq','معنى');ok(await p.locator('#vlist .li').count()===1,'own word');await p.fill('#vq','');
// settings
await go('preferences');await p.fill('#goal','40');await p.locator('#goal').blur();await p.fill('#words','15');await p.locator('#words').blur();const ed=await E(()=>E.dayKey(E.addDays(Date.now(),30)));await p.fill('#examDate',ed);await p.locator('#examDate').blur();await chip('theme','dark');ok(await E(()=>getComputedStyle(document.body).backgroundColor)==='rgb(12, 18, 15)','dark');
await go('plan');ok(/30 days until/.test(await text())&&/of 40/.test(await text()),'exam date used');await go('dashboard');if(shots)await p.screenshot({path:`${shots}/dark.png`,fullPage:true});
await go('preferences');await chip('lang','en');await go('mistakes');await p.locator('.con summary').first().click();ok(!await p.locator('.con[open] .ex [dir=rtl]').first().isVisible(),'English only');await go('preferences');await chip('lang','both');await chip('theme','light');
// backup, reset, restore
await ctx.grantPermissions(['clipboard-read','clipboard-write']);const dl=p.waitForEvent('download');await act('bdl');const file=await(await dl).path();await act('bcp');const bk=await E(()=>navigator.clipboard.readText());ok(JSON.parse(bk).sessions.length>10,'copy backup');
const before=await E(()=>JSON.stringify(E.summary()));await act('askreset');await act('reset');ok(await E(()=>E.summary().n)===0,'reset');await p.reload();await p.waitForSelector('h1');ok(await E(()=>E.summary().n)===0,'reset survives refresh');
await go('preferences');await p.fill('#btext','bad');await act('brs');ok(/not a backup/i.test(await p.locator('#bmsg').innerText()),'bad backup');await p.setInputFiles('#bfile',{name:'b.json',mimeType:'application/json',buffer:fs.readFileSync(file)});await p.waitForTimeout(400);ok(await E(()=>JSON.stringify(E.summary()))===before,'restore equal');await p.reload();await p.waitForSelector('h1');ok(await E(()=>JSON.stringify(E.summary()))===before,'restore survives refresh');
// account sync with a stand-in for the artifact database, two devices
const fake=`(()=>{const docs={};window.__docs=docs;let cb;const snap=()=>({docs:Object.keys(docs).map(id=>({id,exists:true,data:()=>docs[id]})),metadata:{fromCache:false}});window.__push=(k,v)=>{docs[k]=v;cb(snap())};window.claude={use:async n=>n==='user'?{id:async()=>'u1'}:n==='db'?{collection:()=>({onSnapshot(f){cb=f;const i=sessionStorage.seed;if(i)Object.assign(docs,JSON.parse(i));setTimeout(()=>f(snap()),50)},doc:k=>({set:async v=>{if(JSON.stringify(v).length>262144)throw{code:'invalid_argument'};docs[k]=v;setTimeout(()=>cb(snap()),5)},delete:async()=>{delete docs[k]}})})}:null}})()`;
const c1=await b.newContext({reducedMotion:'reduce'});await c1.addInitScript(fake);await c1.route(/fonts\.g/,r=>r.abort());p=await page(c1);await p.goto(U);await p.waitForTimeout(400);
await E(()=>{const s=E.create({kind:'quick',title:'q',ids:E.mixed(10)});s.qids.forEach((q,i)=>{s.ans[i]=0;s.at[i]=Date.now()});E.finish(s);const m=E.create({kind:'sim',exam:true,mode:'exam',title:'m',ids:E.mock(100)});E.setCard('w:runoff',{star:1})});await p.waitForTimeout(3500);
ok(/Synced/.test(await p.locator('.sync').innerText()),'sync state');const remote=await E(()=>JSON.stringify(__docs));ok(Object.keys(JSON.parse(remote)).length===3,'three records synced '+Object.keys(JSON.parse(remote)));const sm=await E(()=>JSON.stringify(E.summary()));
const c3=await b.newContext({reducedMotion:'reduce',viewport:{width:390,height:844},hasTouch:true,isMobile:true});await c3.addInitScript(`sessionStorage.seed=${JSON.stringify(remote)};`+fake);await c3.route(/fonts\.g/,r=>r.abort());p=await page(c3);await p.goto(U);await p.waitForTimeout(500);ok(await E(()=>JSON.stringify(E.summary()))===sm&&await E(()=>E.unfinished().length)===1,'second device gets progress');
await E(()=>E.resetAll());await p.waitForTimeout(6500);ok(await E(()=>Object.keys(__docs).filter(k=>k.startsWith('s_')).length)===0,'reset clears account');
// mobile
const cm=await b.newContext({reducedMotion:'reduce',viewport:{width:390,height:844},hasTouch:true,isMobile:true,deviceScaleFactor:1});await cm.route(/fonts\.g/,r=>r.abort());p=await page(cm);await p.goto(U);await p.waitForSelector('h1');await E(t=>0);await p.evaluate(t=>E.restore(t),bk);for(const w of[360,390,700,820]){await p.setViewportSize({width:w,height:844});await sweep('w'+w)}p=await page(cm);await p.goto(U);await p.waitForSelector('h1'); // a fresh page: resizing an emulated phone leaves it zoomed
await go('dashboard');await act('more');await p.waitForTimeout(100);ok(await p.locator('#dlg .nl').count()===12,'mobile menu');await shot('m_menu');await p.locator(`#dlg a[href="#plan"]`).click();await p.waitForTimeout(100);ok(/Study Plan/.test(await text())&&!await p.locator('#dlg').isVisible(),'menu goes');
for(const x of['dashboard','practice','plan','vocabulary','history']){await go(x);await shot('m_'+x)}
await go('simulation');await act('sim');await p.waitForSelector('.stem');await act('gridd');await shot('m_grid');await act('goto',5);ok(/6 of 100/.test(await p.locator('.tt').innerText()),'mobile grid');await shot('m_sim');ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'mobile sim overflow');
await go('practice');await act('quick');await p.waitForSelector('.stem');await act('pick',0);await act('check');ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'mobile explain overflow');if(shots)await p.screenshot({path:`${shots}/m_explain.png`,fullPage:true});
// opened directly from disk
const cf=await b.newContext({reducedMotion:'reduce'});p=await page(cf);await cf.route(/fonts\.g/,r=>r.abort());await p.goto('file://'+R+'/index.html');await p.waitForSelector('h1');ok(/Welcome/.test(await text()),'file://');
ok(!errs.length,'console errors: '+[...new Set(errs)].slice(0,5).join(' | '));
console.log(`ui: ${n-bad} of ${n} checks passed`);await b.close();srv.close();process.exit(bad?1:0)})().catch(e=>{console.log('CRASH',e.message.slice(0,900));process.exit(2)});
