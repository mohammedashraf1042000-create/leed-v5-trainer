/* Optional account sync (claude.ai artifact database). Without it, everything stays in this browser. */
(function(){
'use strict';
const st={state:'local',msg:'Saved in this browser',at:0};const subs=new Set();
const set=(state,msg)=>{st.state=state;st.msg=msg;subs.forEach(f=>f())};
let col=null,ready=false,busy=false,timer=0,wait=2500;const remote={},drop=new Set();
const wrap=k=>({j:JSON.stringify(E.doc(k)),upd:stamp(k)});
const stamp=k=>{const d=E.doc(k);if(!d)return 0;if(k==='cards')return Object.values(d).reduce((a,c)=>Math.max(a,c.t||0),0);return d.upd||0};
function newer(k){const r=remote[k];if(!E.doc(k))return false;if(k==='cards'&&r){const d=E.S.cards;return Object.keys(d).some(w=>!r.v[w]||(r.v[w].t||0)<(d[w].t||0))}if(!r)return stamp(k)>0;return stamp(k)>r.upd}
function schedule(ms){clearTimeout(timer);timer=setTimeout(flush,ms==null?wait:ms)}
async function flush(){
  if(!ready||busy)return;busy=true;
  try{while(true){const k=[...E.dirty].find(x=>E.doc(x));if(!k){E.dirty.clear();const del=[...drop][0];if(!del)break;await col.doc(del).delete();drop.delete(del);delete remote[del];continue}
      E.dirty.delete(k);if(!newer(k))continue;set('saving','Saving to your account');const w=wrap(k);
      try{await col.doc(k).set(w)}catch(e){E.dirty.add(k);throw e}
      remote[k]={upd:w.upd,v:k==='cards'?JSON.parse(w.j):null}}
    st.at=Date.now();wait=2500;set('synced','Synced with your account')
  }catch(e){const c=e&&e.code;if(c==='invalid_argument'||c==='quota_exceeded'||c==='revoked'||c==='not_granted'){ready=false;set('error','Account sync stopped. Your work is still saved in this browser.')}else{wait=Math.min(12e4,wait*3);set('error','Sync is waiting. Your work is saved in this browser.');schedule()}}
  finally{busy=false}}
function take(snap){let changed=false;snap.docs.forEach(d=>{const b=d.data();if(!b||typeof b.j!=='string')return;let v;try{v=JSON.parse(b.j)}catch(e){return}
    if(remote[d.id]&&remote[d.id].upd===b.upd&&d.id!=='cards')return;remote[d.id]={upd:b.upd||0,v:d.id==='cards'?v:null};
    if(E.merge(d.id,v))changed=true});
  if(!snap.metadata.fromCache){
    snap.docs.forEach(d=>{if(d.id.startsWith('s_')&&!E.doc(d.id)){const b=d.data();try{const v=JSON.parse(b.j);if(v.started<E.S.prefs.resetAt)drop.add(d.id)}catch(e){}}});
    E.allKeys().forEach(k=>{if(newer(k))E.dirty.add(k)});const first=!ready;ready=true;
    if(E.dirty.size||drop.size)schedule(first?200:wait);else set('synced','Synced with your account')}
  if(changed)subs.forEach(f=>f('data'))}
async function boot(){
  if(!window.claude||!window.claude.use)return;set('connecting','Connecting to your account');
  try{const[user,db]=await Promise.all([claude.use('user'),claude.use('db')]);const id=user&&await user.id();
    if(!db||!id){set('local','Saved in this browser only');return}
    col=db.collection('data/users/'+id);
    const t=setTimeout(()=>{if(!ready)set('error','Your account data cannot be reached yet. Work is saved in this browser.')},1e4);
    col.onSnapshot(s=>{if(!s.metadata.fromCache)clearTimeout(t);take(s)},()=>{clearTimeout(t);ready=false;set('error','Account sync stopped. Work is saved in this browser.')});
  }catch(e){set('local','Saved in this browser only')}}
E.listeners.add(()=>{if(ready)schedule()});
document.addEventListener('visibilitychange',()=>{if(document.hidden&&ready)flush()});
window.SYNC={st,subs,boot,flush};
})();
