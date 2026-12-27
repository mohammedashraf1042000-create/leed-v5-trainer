/* Pure logic: storage, statistics, question selection, spaced repetition, drills. No DOM. */
(function(){
'use strict';
const DAY=864e5, C={}, Q={}, T=[];
BANK.concepts.forEach(c=>{C[c.id]=c;if(!T.includes(c.top))T.push(c.top)});
BANK.questions.forEach(q=>Q[q.id]=q);
const LECT={1:'LEED Process',2:'Integrative Process',3:'Location and Transportation',4:'Sustainable Sites'};
const DIFF=['','Easy','Medium','Difficult','Very difficult'], LEVEL={R:'Recall',A:'Application',N:'Analysis'};
const dayKey=t=>{const d=new Date(t);return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0')};
const startOfDay=t=>{const d=new Date(t);d.setHours(0,0,0,0);return +d};
const addDays=(t,n)=>{const d=new Date(startOfDay(t));d.setDate(d.getDate()+n);return +d};
const shuffle=(a,r=Math.random)=>{a=a.slice();for(let i=a.length-1;i>0;i--){const j=Math.floor(r()*(i+1));[a[i],a[j]]=[a[j],a[i]]}return a};
const rng=s=>()=>{s|=0;s=s+0x6D2B79F5|0;let t=Math.imul(s^s>>>15,1|s);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296};

/* ---------- storage ---------- */
const K='leedga5:';let mem={},lsOK=true;
const ls={get(k){try{const v=localStorage.getItem(K+k);return v==null?mem[k]:v}catch(e){lsOK=false;return mem[k]}},
 set(k,v){mem[k]=v;try{localStorage.setItem(K+k,v)}catch(e){lsOK=false}},
 del(k){delete mem[k];try{localStorage.removeItem(K+k)}catch(e){}},
 keys(){const a=new Set(Object.keys(mem));try{for(let i=0;i<localStorage.length;i++){const k=localStorage.key(i);if(k.startsWith(K))a.add(k.slice(K.length))}}catch(e){lsOK=false}return[...a]}};
const PREF={goal:30,words:10,examDate:'',theme:'auto',lang:'both',resetAt:0,upd:0};
const S={sessions:{},cards:{},prefs:{...PREF},version:0};
const listeners=new Set(),dirty=new Set();
function parse(v){try{return JSON.parse(v)}catch(e){return null}}
function load(){
  ls.keys().forEach(k=>{const v=parse(ls.get(k));if(!v)return;
    if(k.startsWith('s_')){if(validSession(v))S.sessions[v.id]=v}
    else if(k==='cards')S.cards=v;else if(k==='prefs')S.prefs={...PREF,...v}});
  prune();S.version++}
function validSession(s){return s&&typeof s.id==='string'&&/^[\w-]+$/.test(s.id)&&Array.isArray(s.qids)&&s.qids.length&&s.qids.every(q=>typeof q==='string'&&getQ(q))&&Array.isArray(s.perm)&&s.perm.length===s.qids.length&&s.ans&&typeof s.ans==='object'}
function prune(){for(const id in S.sessions)if(S.sessions[id].started<S.prefs.resetAt){delete S.sessions[id];ls.del('s_'+id)}}
function touch(key){dirty.add(key);S.version++;listeners.forEach(f=>f(key))}
function saveSession(s,quiet){s.upd=Date.now();S.sessions[s.id]=s;ls.set('s_'+s.id,JSON.stringify(s));if(!quiet)touch('s_'+s.id)}
function savePrefs(p){Object.assign(S.prefs,p);S.prefs.upd=Date.now();ls.set('prefs',JSON.stringify(S.prefs));touch('prefs')}
function saveCards(){ls.set('cards',JSON.stringify(S.cards));touch('cards')}
function dropSession(id){const s=S.sessions[id];if(!s)return;s.gone=1;saveSession(s)}
/* merge remote or backup data: newest wins per record */
function merge(key,v){
  if(!v||typeof v!=='object')return false;
  if(key.startsWith('s_')){if(!validSession(v)||key!=='s_'+v.id||v.started<S.prefs.resetAt)return false;const o=S.sessions[v.id];if(o&&(o.upd||0)>=(v.upd||0))return false;S.sessions[v.id]=v;ls.set(key,JSON.stringify(v))}
  else if(key==='cards'){let ch=false;for(const k in v){const a=S.cards[k],b=v[k];if(b&&typeof b==='object'&&(!a||(a.t||0)<(b.t||0))){S.cards[k]=b;ch=true}}if(!ch)return false;ls.set('cards',JSON.stringify(S.cards))}
  else if(key==='prefs'){if((S.prefs.upd||0)>=(v.upd||0))return false;S.prefs={...PREF,...v};ls.set('prefs',JSON.stringify(S.prefs));prune()}
  else return false;
  S.version++;return true}
function doc(key){return key==='prefs'?S.prefs:key==='cards'?S.cards:S.sessions[key.slice(2)]}
function allKeys(){return['prefs','cards',...Object.keys(S.sessions).map(i=>'s_'+i)]}
function backup(){return JSON.stringify({app:'leed-ga-v5-trainer',v:1,exported:new Date().toISOString(),prefs:S.prefs,cards:S.cards,sessions:Object.values(S.sessions)})}
function restore(txt){const d=parse(txt);if(!d||d.app!=='leed-ga-v5-trainer'||!Array.isArray(d.sessions))throw new Error('This is not a backup file from this app.');
  let n=0;if(d.prefs){const p={...d.prefs,resetAt:0};delete p.upd;Object.assign(S.prefs,p);savePrefs({})}
  d.sessions.forEach(s=>{if(validSession(s)){s.upd=s.upd||1;if(merge('s_'+s.id,s)){dirty.add('s_'+s.id);n++}}});
  if(d.cards&&merge('cards',d.cards))touch('cards');touch('prefs');return n}
function resetAll(){const now=Date.now();Object.keys(S.sessions).forEach(i=>ls.del('s_'+i));S.sessions={};for(const k in S.cards)S.cards[k]={t:now};saveCards();savePrefs({resetAt:now})}

/* ---------- calculation drills (generated, never counted in the bank) ---------- */
const pick=(r,a)=>a[Math.floor(r()*a.length)], up=x=>Math.ceil(x-1e-9), num=n=>n.toLocaleString('en-US');
function mk(r,c,q,ans,wr,unit,en,ar){const seen=new Set([ans]),o=[[ans,en,ar,1]];
  wr.forEach(([v,e,a])=>{if(v>=0&&!seen.has(v)&&o.length<4){seen.add(v);o.push([v,e,a,0])}});
  let k=1;while(o.length<4){const v=ans+(k%2?1:-1)*Math.ceil(k/2)*Math.max(1,Math.round(ans*.15));k++;if(v>=0&&!seen.has(v)){seen.add(v);o.push([v,'This is not the result of the calculation.','ده مش ناتج الحسبة.',0])}}
  return{c,l:C[c].l,d:2,v:'A',q,o:o.map(x=>[num(x[0])+unit,x[1],x[2],x[3]]),gen:1}}
const GEN={
 levels(r){const p=41+Math.floor(r()*38),L=p<50?['Silver',50]:p<60?['Gold',60]:['Platinum (point total only)',80],n=L[1]-p;
  return mk(r,'levels',`A project has met all prerequisites and has ${p} points. How many MORE points does it need to reach the ${L[0]} point level?`,n,[[L[1],'This is the total for the level, not the extra points.','ده إجمالي المستوى مش الزيادة.'],[n+10,'This uses the wrong level.','مستوى غلط.'],[Math.max(0,n-1),'This is one point short.','ناقص نقطة.']],'',`${L[0]} starts at ${L[1]} points: ${L[1]} − ${p} = ${n}.`,`${L[1]} − ${p} = ${n}.`)},
 parking(r){const b=pick(r,[80,120,150,180,220,260,300,350,400,500]),t=pick(r,[30,60]),a=Math.floor(b*(1-t/100)+1e-9);
  return mk(r,'parking',`The base ratio for a project is ${b} parking spaces. What is the MAXIMUM number of spaces for a ${t}% parking reduction?`,a,[[b-a,'This is the number of spaces removed.','دي الأماكن اللي اتشالت.'],[Math.round(b*(t===30?.8:.5)),'This uses the wrong percentage.','نسبة غلط.'],[b-t,'This subtracts the percentage as if it were spaces.','طرح النسبة كأنها أماكن.']],' spaces',`${b} × (100% − ${t}%) = ${num(b*(1-t/100))}, so ${a} is the maximum.`,`${b} × ${100-t}% = ${a}.`)},
 ev(r){const res=r()<.5,n=pick(r,res?[20,30,40,60,80,120,150,200]:[12,20,30,50,80,100,140,200,300]),two=r()<.5,p=res?(two?15:10):(two?10:5),m=res?(two?10:5):(two?4:2),a=Math.max(m,up(n*p/100)),o=up(n*(res?(two?10:15):(two?5:10))/100);
  return mk(r,'ev',`A ${res?'residential':'commercial'} project has ${n} parking spaces. How many installed EVSE spaces does it need for ${two?'2 points':'1 point'}?`,a,[[up(n*p/100),'This uses the percentage and forgets the minimum number.','نسي الحد الأدنى.'],[m,'This uses the minimum number, but the percentage is greater.','النسبة أكبر من الحد الأدنى.'],[o,'This uses the percentage of the other point level.','نسبة مستوى تاني.']],' spaces',`${p}% of ${n} is ${num(n*p/100)}. The minimum is ${m}. Use the greater: ${a}.`,`${p}% من ${n} = ${num(n*p/100)}، والحد الأدنى ${m}، ناخد الأكبر = ${a}.`)},
 evready(r){const res=r()<.5,n=pick(r,[40,60,90,120,160,200,250,300]),p=res?20:10,m=res?20:10,a=Math.max(m,up(n*p/100));
  return mk(r,'ev',`A ${res?'residential':'commercial'} project has ${n} parking spaces. How many EV-ready spaces does it need for LTc5 Option 2?`,a,[[up(n*p/100),'This forgets the minimum number.','نسي الحد الأدنى.'],[m,'The percentage is greater than this minimum.','النسبة أكبر.'],[up(n*(res?10:20)/100),'This uses the percentage of the other building type.','نسبة نوع مبنى تاني.']],' spaces',`${p}% of ${n} is ${num(n*p/100)}. The minimum is ${m}. Use the greater: ${a}.`,`${p}% من ${n} = ${num(n*p/100)}، والحد ${m}، الأكبر ${a}.`)},
 outdoor(r){const s=pick(r,[10000,20000,24000,32000,50000,60000,80000]),veg=r()<.6,o=s*.3,a=veg?o*.25:o;
  return mk(r,'ssc2',veg?`A site is ${num(s)} sq ft. What is the MINIMUM vegetated area for SSc2, based on the required outdoor space?`:`A site is ${num(s)} sq ft. What is the MINIMUM accessible outdoor space for SSc2?`,a,[[veg?o:o*.25,veg?'This is the total outdoor space.':'This is only the vegetated part.',veg?'دي المساحة الخارجية كلها.':'ده الجزء المزروع بس.'],[s*.25,'This takes 25% of the whole site.','25% من الموقع كله غلط.'],[s*.4,'40% belongs to SSc1.','40% بتاعة SSc1.']],' sq ft',veg?`30% of ${num(s)} is ${num(o)}; 25% of that is ${num(a)}.`:`30% of ${num(s)} is ${num(o)}.`,veg?`${num(s)} × 30% × 25% = ${num(a)}.`:`${num(s)} × 30% = ${num(a)}.`)},
 green(r){const s=pick(r,[5000,8000,12000,15000,20000,45000]),g=r()<.5,a=s*(g?.4:.2);
  return mk(r,'ssc1',g?`A site has ${num(s)} m² of greenfield. How much must be preserved for SSc1 Path 1?`:`A normal site has ${num(s)} m² of disturbed land and no greenfield. What is the MINIMUM restored area for 1 point in SSc1?`,a,[[s*(g?.2:.4),g?'20% is a restoration value.':'40% gives 2 points.',g?'20% للإصلاح.':'40% لنقطتين.'],[s*.3,'30% belongs to outdoor space.','30% بتاعة SSc2.'],[s*.1,'10% is only for zero lot line restoration.','10% للـ zero lot line.']],' m²',`${g?40:20}% of ${num(s)} is ${num(a)}.`,`${num(s)} × ${g?40:20}% = ${num(a)}.`)},
 jobs(r){const n=pick(r,[60,80,120,160,200,260,300,400]),a=up(n*.15);
  return mk(r,'ltc2house',`A project creates ${n} construction jobs. How many must go to people who live in the district for LTc2 local economy?`,a,[[up(n*.3),'30% is a parking value.','30% للـ parking.'],[up(n*.1),'10% is below the requirement.','10% أقل من المطلوب.'],[15,'15 is a percentage here, not a number of people.','15 نسبة مش عدد.']],' jobs',`15% of ${n} is ${num(n*.15)}, so ${a} jobs.`,`${n} × 15% = ${num(n*.15)}.`)},
 walk(r){const u=4+Math.floor(r()*10),a=u<8?1:u<11?2:3;
  return mk(r,'walk',`A project has ${u} qualifying diverse uses within 800 meters. How many LTc3 points can this give?`,a,[[1,'1 point is for 4 to 7 uses.','نقطة لـ 4-7.'],[2,'2 points are for 8 to 10 uses.','نقطتين لـ 8-10.'],[3,'3 points need 11 or more uses.','3 نقط لـ 11+.'],[u,'Points are not equal to the number of uses.','النقط مش بعدد الخدمات.']],'',`${u} uses is in the range ${a===1?'4-7':a===2?'8-10':'11 or more'}.`,`${u} خدمات = ${a}.`)},
 ce(r){const ap=r()<.5,h=ap?30:15,d=3+Math.floor(r()*(h-5)),a=h-d;
  return mk(r,ap?'ap':'ga',`A ${ap?'LEED AP with specialty':'LEED Green Associate'} has ${d} CE hours in the current two-year period. How many more hours are needed?`,a,[[h,'This is the total requirement.','ده الإجمالي.'],[Math.abs((ap?15:30)-d),'This uses the requirement of the other credential.','متطلب الـ credential التاني.'],[a+2,'This is more than needed.','أكتر من المطلوب.']],' hours',`The requirement is ${h} hours: ${h} − ${d} = ${a}.`,`${h} − ${d} = ${a}.`)},
 payback(r){const s=pick(r,[200,400,500,800]),y=pick(r,[3,4,5,6,8,10]),p=pick(r,[5000,8000,12000]),e=s*y,base=pick(r,[600,900,1500]);
  return mk(r,'lca',`Unit A costs $${num(p)} and uses $${num(base+s)} of energy each year. Unit B costs $${num(p+e)} and uses $${num(base)} each year. Without interest, after how many years are the total costs equal?`,y,[[y*2,'This is double the correct time.','ضعف المدة.'],[up((p+e)/base),'This divides the full price by the yearly cost.','قسم السعر كله.'],[y+2,'The saving is larger at this time.','التوفير بيكون أكبر.']],' years',`Extra cost $${num(e)} ÷ yearly saving $${num(s)} = ${y} years.`,`${num(e)} ÷ ${num(s)} = ${y} سنين.`)},
 rain(r){const z=r()<.5,i=Math.floor(r()*3),p=(z?[70,75,80]:[80,85,90])[i];
  const w=[[1,'This is another percentile level.','مستوى تاني.'],[2,'This is another percentile level.','مستوى تاني.'],[3,'This is another percentile level.','مستوى تاني.'],[0,'The value meets a point level.','القيمة محققة مستوى.']];
  return mk(r,'rain',`A ${z?'zero lot line':'normal (not zero lot line)'} project retains runoff from the ${p}th percentile of rainfall events, with no water reuse. How many SSc3 points does it earn?`,i+1,w,'',`${z?'Zero lot line levels are 70 / 75 / 80':'Normal levels are 80 / 85 / 90'} for 1 / 2 / 3 points.`,`${z?'70 / 75 / 80':'80 / 85 / 90'} = 1 / 2 / 3.`)},
 minarea(r){const id=r()<.5,a=id?250:1000;
  return mk(r,'mpr',`What is the minimum gross floor area for a LEED ${id?'ID+C':pick(r,['BD+C','O+M'])} project?`,a,[[id?1000:250,id?'This is for BD+C and O+M.':'This is for ID+C.',id?'دي BD+C و O+M.':'دي ID+C.'],[500,'This value is not an MPR size.','مش من الأرقام.'],[1500,'1,500 is the maximum acres for a LEED ND project.','1500 فدان لـ ND.']],' sq ft',`The requirement is ${num(a)} square feet.`,`${num(a)} قدم مربع.`)}
};
const GENC={levels:'levels',parking:'parking',ev:'ev',evready:'ev',outdoor:'ssc2',green:'ssc1',jobs:'ltc2house',walk:'walk',ce:'ga',payback:'lca',rain:'rain',minarea:'mpr'};
const cache={};
function getQ(id){if(Q[id])return Q[id];const m=/^gen:(\w+):(\d+)$/.exec(id);if(!m||!Object.prototype.hasOwnProperty.call(GEN,m[1]))return null;if(!cache[id]){const q=GEN[m[1]](rng(+m[2]));q.id=id;cache[id]=q}return cache[id]}
function drill(types){const t=types[Math.floor(Math.random()*types.length)];return'gen:'+t+':'+Math.floor(Math.random()*1e9)}
function drillsFor(cids){return Object.keys(GENC).filter(g=>cids.includes(GENC[g])||(g==='ce'&&cids.includes('ap')))}

/* ---------- history + statistics (derived, never stored) ---------- */
let H=null,Hv=-1;
function hist(){if(Hv===S.version)return H;
  const a=[];Object.values(S.sessions).forEach(s=>{if(s.gone)return;const reveal=s.finished||s.mode==='practice';
    s.qids.forEach((id,i)=>{const o=s.ans[i],q=getQ(id);if(o==null)return; /* no answer is not evidence of a mistake; exam results still show it */
      if(!reveal)return;a.push({id,q,ok:s.perm[i][o]===0,t:(s.at&&s.at[i])||s.finished||s.started,ms:(s.time[i]||0)*1000,s})})});
  a.sort((x,y)=>x.t-y.t);
  const by={};a.forEach(r=>{const b=by[r.id]=by[r.id]||{n:0,wrong:0,streak:0,last:0,ever:false,log:[]};b.n++;if(r.ok)b.streak++;else{b.wrong++;b.streak=0;b.ever=true}b.last=r.t;b.log.push(r)});
  H={all:a,by};Hv=S.version;return H}
const answered=h=>h.all.filter(r=>!r.skip);
const pct=(a,b)=>b?Math.round(a/b*100):null;
const GAP=[1,2,5,10,21,45];
function due(b){return b.ever&&b.streak===0?addDays(b.last,1):addDays(b.last,GAP[Math.min(b.streak,GAP.length-1)])}
const openMistakes=()=>{const h=hist();return Object.keys(h.by).filter(i=>h.by[i].ever&&h.by[i].streak<2).sort((a,b)=>h.by[b].wrong-h.by[a].wrong||h.by[b].last-h.by[a].last)};
const fixedMistakes=()=>{const h=hist();return Object.keys(h.by).filter(i=>h.by[i].ever&&h.by[i].streak>=2)};
const dueNow=(t=Date.now())=>{const h=hist();return Object.keys(h.by).filter(i=>Q[i]&&due(h.by[i])<=t).sort((a,b)=>(h.by[a].streak-h.by[b].streak)||(h.by[a].last-h.by[b].last))};
/* group accuracy; recent answers weigh more: score = weighted mean with a prior of 50% from 2 virtual answers */
function group(keyOf){const g={};hist().all.forEach(r=>{const k=keyOf(r.q);const x=g[k]=g[k]||{n:0,ok:0,w:0,wo:0,rep:0};if(!r.skip)x.n++;x.ok+=r.ok?1:0;x.w=x.w*.93+1;x.wo=x.wo*.93+(r.ok?1:0)});
  for(const k in g){g[k].acc=pct(g[k].ok,g[k].n);g[k].score=(g[k].wo+1)/(g[k].w+2)}return g}
const byLecture=()=>group(q=>q.l),byTopic=()=>group(q=>C[q.c].top),byConcept=()=>group(q=>q.c);
function weakConcepts(){const g=byConcept(),h=hist(),rep={};Object.keys(h.by).forEach(i=>{const b=h.by[i],q=getQ(i);if(b.streak<2&&b.wrong>1)rep[q.c]=(rep[q.c]||0)+b.wrong-1});
  return Object.keys(g).filter(k=>g[k].n>=1).map(k=>({id:k,...g[k],rep:rep[k]||0,prio:(1-g[k].score)+Math.min(.4,(rep[k]||0)*.12)})).filter(x=>x.score<.72||x.rep).sort((a,b)=>b.prio-a.prio)}
function weakTopics(min=3){const g=byTopic();return Object.keys(g).filter(k=>g[k].n>=min).map(k=>({id:k,...g[k]})).sort((a,b)=>a.score-b.score)}
function daily(n){const m={};hist().all.forEach(r=>{if(r.skip)return;const k=dayKey(r.t);(m[k]=m[k]||{n:0,ok:0}).n++;if(r.ok)m[k].ok++});
  const out=[];for(let i=n-1;i>=0;i--){const t=addDays(Date.now(),-i),k=dayKey(t);out.push({t,k,n:0,ok:0,...m[k]})}return out}
function weekly(n){const d=daily(n*7),o=[];for(let i=0;i<n;i++){const w=d.slice(i*7,i*7+7);o.push({t:w[0].t,end:w[6].t,n:w.reduce((a,x)=>a+x.n,0),ok:w.reduce((a,x)=>a+x.ok,0)})}return o}
function streak(){const m=new Set(hist().all.map(r=>dayKey(r.t)));for(const k in S.cards)if(S.cards[k].last)m.add(dayKey(S.cards[k].last));let n=0,i=m.has(dayKey(Date.now()))?0:1;while(m.has(dayKey(addDays(Date.now(),-i)))){n++;i++}return n}
const finished=()=>Object.values(S.sessions).filter(s=>s.finished&&!s.gone).sort((a,b)=>a.finished-b.finished);
const unfinished=()=>Object.values(S.sessions).filter(s=>!s.finished&&!s.gone).sort((a,b)=>b.upd-a.upd);
function result(s){let ok=0,bad=0,skip=0;const dom={};s.qids.forEach((id,i)=>{const q=getQ(id),d=dom[q.l]=dom[q.l]||{n:0,ok:0};d.n++;const o=s.ans[i];if(o==null)skip++;else if(s.perm[i][o]===0){ok++;d.ok++}else bad++});
  const time=Object.values(s.time||{}).reduce((a,b)=>a+b,0);return{n:s.qids.length,ok,bad,skip,dom,pct:pct(ok,s.qids.length),time}}
function summary(){const h=hist(),a=answered(h),ok=a.filter(r=>r.ok).length,seen=Object.keys(h.by).filter(i=>Q[i]&&h.by[i].log.some(r=>!r.skip)).length;
  const timed=a.filter(r=>r.ms>0);return{n:a.length,ok,bad:a.length-ok,acc:pct(ok,a.length),seen,total:BANK.questions.length,unseen:BANK.questions.length-seen,cover:Math.round(seen/BANK.questions.length*100),avg:timed.length?timed.reduce((x,r)=>x+Math.min(r.ms,6e5),0)/timed.length/1000:null}}
/* Study readiness: own formula, explained in the UI. Not a pass probability. */
function readiness(){const s=summary(),h=answered(hist());const mocks=finished().filter(x=>x.exam&&x.limit&&x.qids.length>=38);
  const need=[];if(s.n<60)need.push(`${60-s.n} more answered questions`);if(!mocks.length)need.push('one timed mock exam');
  const recent=h.slice(-120);let w=0,o=0;recent.forEach(r=>{const k=[0,.8,1,1.25,1.5][r.q.d];w+=k;if(r.ok)o+=k});
  const acc=w?o/w*100:0;const lec=[1,2,3,4].map(l=>{const t=BANK.questions.filter(q=>q.l===l);const b=hist().by;return t.filter(q=>b[q.id]).length/t.length});
  const cov=Math.min(100,lec.reduce((a,b)=>a+Math.min(1,b/.7),0)/4*100);
  const days=daily(14).filter(d=>d.n).length;const parts=[];for(let i=0;i<4;i++){const x=recent.slice(i*30,i*30+30);if(x.length>=15)parts.push(x.filter(r=>r.ok).length/x.length*100)}
  const mean=parts.reduce((a,b)=>a+b,0)/(parts.length||1),sd=Math.sqrt(parts.reduce((a,b)=>a+(b-mean)**2,0)/(parts.length||1));
  const con=Math.max(0,Math.min(100,days/8*60+(parts.length>1?Math.max(0,40-sd*2):0)));
  const lm=mocks.slice(-3).map(m=>result(m).pct),mock=lm.length?lm.reduce((a,b)=>a+b,0)/lm.length:0;
  const rows=[['Accuracy, weighted by difficulty',acc,40,'Last 120 answers. Hard questions count more.'],['Timed mock exams',mock,30,lm.length?`Average of the last ${lm.length}.`:'No timed mock exam yet.'],['Coverage of the four lectures',cov,20,'Full marks when you have seen 70% of each lecture.'],['Consistency',con,10,'Study days in the last two weeks, and stable results.']];
  const lg=byLecture(),low=[1,2,3,4].filter(l=>!lg[l]||lg[l].score<.65);
  return{low,ready:!need.length,need,score:Math.round(rows.reduce((a,r)=>a+r[1]*r[2]/100,0)),rows}}

/* ---------- building sessions ---------- */
function order(ids,smart=true){const h=hist().by;const g=shuffle(ids);if(!smart)return g;return g.sort((a,b)=>{const x=h[a],y=h[b];if(!x&&!y)return 0;if(!x)return-1;if(!y)return 1;return x.last-y.last})}
function spread(ids,n){const cap={};let out=[],rest=[],m=1;let pool=ids;while(out.length<n&&pool.length){rest=[];pool.forEach(i=>{const c=getQ(i).c;if(out.length<n&&(cap[c]||0)<m){cap[c]=(cap[c]||0)+1;out.push(i)}else rest.push(i)});if(rest.length===pool.length)m++;else m++;pool=rest}return out}
function filter(f){const h=hist().by;return BANK.questions.filter(q=>(!f.lect||!f.lect.length||f.lect.includes(q.l))&&(!f.topics||!f.topics.length||f.topics.includes(C[q.c].top))&&(!f.concepts||!f.concepts.length||f.concepts.includes(q.c))&&(!f.diff||!f.diff.length||f.diff.includes(q.d))&&(!f.level||!f.level.length||f.level.includes(q.v))&&(!f.state||f.state==='all'||(f.state==='new'?!h[q.id]:f.state==='wrong'?h[q.id]&&h[q.id].ever&&h[q.id].streak<2:h[q.id]))).map(q=>q.id)}
const BP={1:15,2:6,3:9,4:8};
function blueprint(n){const tot=38,r=[1,2,3,4].map(l=>[l,n*BP[l]/tot]);const o={};r.forEach(([l,x])=>o[l]=Math.floor(x));let left=n-Object.values(o).reduce((a,b)=>a+b,0);r.sort((a,b)=>(b[1]%1)-(a[1]%1));for(let i=0;left>0;i=(i+1)%4,left--)o[r[i][0]]++;return o}
/* difficulty mix for simulations: more medium and difficult than easy (design choice) */
function mock(n){const o=blueprint(n);let ids=[];for(const l in o){const k=o[l],mix=[0,.12,.40,.38,.10];let got=[];[4,3,1].forEach(d=>{const p=order(filter({lect:[+l],diff:[d]}));got=got.concat(spread(p,Math.round(k*mix[d])))});const m=order(filter({lect:[+l],diff:[2]}));got=got.concat(spread(m,Math.max(0,k-got.length)));if(got.length<k)got=got.concat(order(filter({lect:[+l]}).filter(i=>!got.includes(i))).slice(0,k-got.length));ids=ids.concat(got.slice(0,k))}return shuffle(ids)}
function mixed(n,pool){const by={1:[],2:[],3:[],4:[]};order(pool||filter({})).forEach(i=>by[getQ(i).l].push(i));const o=blueprint(n);let out=[];for(const l in o)out=out.concat(spread(by[l],o[l]));if(out.length<n){const s=new Set(out);out=out.concat([].concat(...Object.values(by)).filter(i=>!s.has(i)).slice(0,n-out.length))}return shuffle(out)}
function sameConcept(cids,n){const h=hist().by;let p=[];cids.forEach(c=>p.push(...shuffle(filter({concepts:[c],state:'new'}))));p=spread(p,Math.ceil(n*.75));
  const g=drillsFor(cids);while(g.length&&p.length<n)p.push(drill(g));
  if(p.length<n){const s=new Set(p),tops=[...new Set(cids.map(c=>C[c].top))];p=p.concat(order(filter({topics:tops}).filter(i=>!s.has(i)&&!(h[i]&&h[i].streak===0&&h[i].last>Date.now()-DAY/4))).slice(0,n-p.length))}
  return p.slice(0,n)}
function weakSet(n){const w=weakConcepts().map(x=>x.id);if(!w.length)return mixed(n);const miss=openMistakes().slice(0,Math.floor(n*.4)),s=new Set(miss);const fresh=sameConcept(w.slice(0,10),n).filter(i=>!s.has(i));return shuffle(miss.concat(fresh).slice(0,n))}
function create(o){const now=Date.now(),id=now.toString(36)+Math.random().toString(36).slice(2,6);
  const s={id,mode:o.mode||'practice',kind:o.kind,title:o.title,exam:!!o.exam,now:o.now?1:0,started:now,finished:0,limit:o.limit||0,left:o.limit||0,qids:o.ids,perm:o.ids.map(()=>shuffle([0,1,2,3])),ans:{},at:{},time:{},flag:{},note:{},cur:0};saveSession(s);return s}
function finish(s,auto){s.finished=Date.now();if(auto)s.auto=1;saveSession(s)}

/* ---------- flashcards (Leitner style with ease steps) ---------- */
const STEP=[0,1,3,7,14,30,60];
function grade(key,g){const c={...(S.cards[key]||{})};const b=c.b||0;c.b=g===0?0:g===1?Math.max(1,b):g===2?b+1:b+2;c.b=Math.min(c.b,STEP.length-1);c.n=(c.n||0)+1;if(g===0)c.bad=(c.bad||0)+1;c.last=c.t=Date.now();c.due=g===0?Date.now()+6e5:addDays(Date.now(),STEP[c.b]);S.cards[key]=c;saveCards();return c}
function setCard(key,p){S.cards[key]={...(S.cards[key]||{}),...p,t:Date.now()};saveCards()}
const cardDue=k=>{const c=S.cards[k];return c&&c.due&&c.due<=Date.now()};
const myWords=()=>Object.keys(S.cards).filter(k=>k.startsWith('w:')&&S.cards[k].mine).map(k=>[k.slice(2),S.cards[k].ar||'',S.cards[k].en||'','','My words']);
const words=()=>VOCAB.concat(myWords());

/* ---------- plan ---------- */
function plan(){const t=dayKey(Date.now()),h=hist(),today=answered(h).filter(r=>dayKey(r.t)===t),s=summary(),g=S.prefs.goal;
  const L=byLecture(),cov={};[1,2,3,4].forEach(l=>{const q=BANK.questions.filter(x=>x.l===l);cov[l]=q.filter(x=>h.by[x.id]).length/q.length});
  const need=[1,2,3,4].map(l=>({l,v:(1-(L[l]?L[l].score:.45))*.7+(1-cov[l])*.3})).sort((a,b)=>b.v-a.v);const focus=need[0].l;
  const d=dueNow(),rep=openMistakes().filter(i=>h.by[i].wrong>1),wk=weakTopics(),cd=Object.keys(S.cards).filter(cardDue).length;
  const wToday=Object.values(S.cards).filter(c=>c.last&&dayKey(c.last)===t).length;
  const mocks=finished().filter(x=>x.exam&&x.qids.length>=38),lastM=mocks[mocks.length-1],since=lastM?(Date.now()-lastM.finished)/DAY:99;
  const gate=[];if(s.n<100)gate.push(`answer ${100-s.n} more questions`);if(lastM&&since<4)gate.push(`wait ${Math.ceil(4-since)} more day${Math.ceil(4-since)>1?'s':''} to learn from the last mock`);if(lastM&&openMistakes().length>40)gate.push('reduce open mistakes to 40 or fewer');
  const doneKind=k=>today.filter(r=>r.s.kind===k).length;
  const tasks=[];const live=unfinished()[0];
  if(live)tasks.push({id:'resume',t:'Finish: '+live.title,why:'You have saved work.',ar:'عندك امتحان محفوظ لسه ماخلصش.',s:live.id});
  if(rep.length)tasks.push({id:'rep',t:`Repeated mistakes: ${Math.min(10,rep.length)} questions`,why:'You missed these two or more times. They come first.',ar:'الأسئلة اللي غلطت فيها أكتر من مرة، أهم حاجة.',done:doneKind('rep')>=Math.min(10,rep.length)});
  if(d.length)tasks.push({id:'due',t:`Revision due today: ${Math.min(20,d.length)} questions`,why:`${d.length} question${d.length>1?'s are':' is'} ready for spaced revision.`,ar:'مراجعة في معادها عشان ماتنساش.'});
  else if(doneKind('due'))tasks.push({id:'due',t:'Revision due today',why:'All due questions are done.',ar:'خلصت مراجعة النهارده.',done:true});
  if(wk.length&&wk[0].score<.75)tasks.push({id:'weak',t:'Weak topic: '+wk[0].id,why:`Your accuracy there is ${wk[0].acc}%.`,ar:'أضعف موضوع عندك دلوقتي.',done:doneKind('weak')>=10});
  const left=Math.max(0,g-today.length);tasks.push({id:'new',t:`Lecture ${focus} practice: ${left?Math.max(5,Math.min(20,left)):10} questions`,why:`${LECT[focus]} needs the most attention now.`,ar:'المحاضرة دي محتاجة اهتمام أكتر.',l:focus,n:left?Math.max(5,Math.min(20,left)):10,done:today.length>=g});
  tasks.push({id:'words',t:`Words: ${S.prefs.words} cards`,why:cd?`${cd} card${cd>1?'s are':' is'} due.`:'Learn new words from the lectures.',ar:'الكلمات بتسهّل فهم السؤال.',done:wToday>=S.prefs.words});
  tasks.push(gate.length?{id:'mock',t:'Next mock exam: not yet',why:'First, '+gate.join(', and ')+'.',ar:'لسه بدري على الـ mock الجاي.',off:true}:{id:'mock',t:'You can take a mock exam',why:lastM?`Your last mock was ${Math.floor(since)} days ago.`:'You have enough practice for a first mock.',ar:'جاهز تجرّب mock exam.',ok:true});
  const week=[];for(let i=0;i<7;i++){const st=addDays(Date.now(),i),en=addDays(Date.now(),i+1);const n=Object.keys(h.by).filter(k=>{if(!Q[k])return false;const x=due(h.by[k]);return i===0?x<en:x>=st&&x<en}).length;const c=Object.values(S.cards).filter(x=>x.due&&(i===0?x.due<en:x.due>=st&&x.due<en)).length;
    week.push({t:st,rev:n,cards:c,focus:need[i%Math.max(2,Math.min(4,need.length))].l})}
  let days=null;if(/^\d{4}-\d\d-\d\d$/.test(S.prefs.examDate)){const[y,m,dd]=S.prefs.examDate.split('-').map(Number);days=Math.round((new Date(y,m-1,dd)-startOfDay(Date.now()))/DAY)}
  return{today:today.length,goal:g,focus,tasks,week,cov,gate,days,wToday,cd}}

window.E={C,Q,T,S,LECT,DIFF,LEVEL,DAY,BP,ls,dayKey,addDays,shuffle,load,saveSession,savePrefs,dropSession,merge,doc,allKeys,backup,restore,resetAll,listeners,dirty,getQ,GEN,GENC,drill,drillsFor,hist,due,openMistakes,fixedMistakes,dueNow,byLecture,byTopic,byConcept,weakConcepts,weakTopics,daily,weekly,streak,finished,unfinished,result,summary,readiness,order,spread,filter,blueprint,mock,mixed,sameConcept,weakSet,create,finish,grade,setCard,cardDue,words,plan,pct,storageOK:()=>lsOK,saveCards};
})();
