{
/* ================= SETTINGS (edit here) ================= */
const CONFIG = {
  appName: "Ottawa Foosball Master",
  // Paste your Firebase web config here to switch from TEST MODE to the live shared app:
  firebase: { apiKey:"AIzaSyD0aBzrmX4jWfklO651867VHtvkZYmNc0w", authDomain:"ottawa-foosball.firebaseapp.com", projectId:"ottawa-foosball", storageBucket:"ottawa-foosball.firebasestorage.app", messagingSenderId:"338791876212", appId:"1:338791876212:web:5d711e1c69e516dca8f321" },
  firebaseVersion: "12.0.0",
  aiModel: "gemini-2.5-flash",
  demoLeague: "Winter League 26/27"
};
/* ======================================================== */

const $ = s => document.querySelector(s);
// tables for the night: name, colour class
const TABLES=[...[1,2,3,4,5,6,7,8].map(n=>["Tornado "+n,"tY","🟡"]),["Bonzini","tR","🔴"],["Leonhart","tG","🟢"]];
const tblCls=t=>(TABLES.find(x=>x[0]===t)||[])[1]||"";
document.head.insertAdjacentHTML("beforeend",`<style>
.tsel{width:auto;min-height:36px;padding:2px 8px;font:600 14px Barlow,sans-serif;border-radius:8px}
.tY{background:#f2b51c!important;color:#111!important;border-color:#c99200!important}.tR{background:#c62828!important;color:#fff!important;border-color:#c62828!important}.tG{background:#2e7d32!important;color:#fff!important;border-color:#2e7d32!important}
.chip.tY,.chip.tR,.chip.tG{font-weight:600}
.sg-row{grid-template-columns:minmax(0,1fr) 50px 10px 50px 20px 40px!important}.sg-row .gi{padding:6px 0}
.dsave{width:40px;height:40px;border:1px solid var(--line);border-radius:10px;background:var(--card);font-size:17px;cursor:pointer;padding:0}.dsave.ok{background:#2e7d32;border-color:#2e7d32;color:#fff}
.orgbar{display:flex;align-items:center;gap:8px;flex-wrap:wrap;margin-top:6px}.btn.on{background:var(--ink);color:var(--bg)}
#shF.view .pen,#shF.view .dsave,#shF.view .row .btn.pri,#shF.view .vhide{display:none}
.psel{display:flex;gap:6px;align-items:center}.psel select{flex:1}.pen{flex:none;width:44px;min-height:44px;border:1px solid var(--line);border-radius:10px;background:var(--card);font-size:18px;cursor:pointer}
</style>`);
const esc = v => String(v ?? "").replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const rid = (n=20) => Array.from(crypto.getRandomValues(new Uint8Array(n)), b => "abcdefghijkmnpqrstuvwxyz23456789"[b%32]).join("");
const mkCode = () => Array.from(crypto.getRandomValues(new Uint8Array(6)), b => "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"[b%32]).join("");
const toast = m => { const t=$("#toast"); t.textContent=m; t.classList.add("on"); clearTimeout(toast.h); toast.h=setTimeout(()=>t.classList.remove("on"),2600); };
const fmtTime = ms => { if(!ms) return ""; const d=new Date(ms); return d.toLocaleDateString("en-CA",{month:"short",day:"numeric"})+" "+d.toLocaleTimeString("en-CA",{hour:"numeric",minute:"2-digit"}); };
const fmtDate = s => s ? new Date(s+"T12:00").toLocaleDateString("en-CA",{weekday:"short",month:"short",day:"numeric"}) : "";
const nextWed = () => { const d=new Date(); d.setDate(d.getDate()+((3-d.getDay()+7)%7||7)); return d.toISOString().slice(0,10); };

/* ---------- TEST MODE store (this device only) ---------- */
const NOW="__now__";
const CODE_TTL=10*60e3;
function demoStore(){
  const KEY="ofm.demo.v2", subs=new Set();
  let ch; try{ ch=new BroadcastChannel("ofm"); ch.onmessage=()=>fire(); }catch{}
  const load=()=>{ try{ return JSON.parse(localStorage.getItem(KEY))||null; }catch{ return null; } };
  let S=load()||{users:{},session:null,leagues:{},codes:{},photos:{},appName:null};
  const save=()=>{ try{ localStorage.setItem(KEY,JSON.stringify(S)); }catch(e){ toast("Phone storage full: photo not kept"); } try{ch?.postMessage(1)}catch{} fire(); };
  const fire=()=>{ S=load()||S; subs.forEach(f=>f()); };
  const sub=f=>{ subs.add(f); setTimeout(f); return ()=>subs.delete(f); };
  const me=()=>S.session&&S.users[S.session]?{uid:S.session,emailVerified:true,...S.users[S.session]}:null;
  const L=id=>S.leagues[id];
  const nickTaken=n=>Object.values(S.users).some(u=>u.nickname.toLowerCase()===n.toLowerCase());
  const fill=o=>{ const r={}; for(const k in o) r[k]=o[k]===NOW?Date.now():o[k]; return r; };
  const strip=l=>{ const {teams,matches,history,requests,...r}=l; return r; };
  const api={
    mode:"test",
    onAuth(cb){ return sub(()=>cb(me())); },
    async register(email,pw,nick){
      if(Object.values(S.users).some(u=>u.email===email)) throw Error("That email is already registered.");
      if(nickTaken(nick)) throw Error("That nickname is taken.");
      const uid=rid(); S.users[uid]={email,pw,nickname:nick,pending:{}}; S.session=uid;
      if(!Object.keys(S.leagues).length) seed(uid);
      save();
    },
    async login(email,pw){ const e=Object.entries(S.users).find(([k,u])=>u.email===email&&u.pw===pw); if(!e) throw Error("Wrong email or password."); S.session=e[0]; save(); },
    async logout(){ S.session=null; save(); },
    async resetPassword(){ throw Error("Password reset works in the live version (sends an email)."); },
    async resendVerify(){},
    async testUsers(){ return Object.entries(S.users).map(([uid,u])=>({uid,nickname:u.nickname,email:u.email})); },
    async switchTo(uid){ S.session=uid; save(); },
    watchAppName(cb){ return sub(()=>cb(S.appName)); },
    async setAppName(n){ S.appName=n; save(); },
    watchMyLeagues(cb){ return sub(()=>{ const u=me(); cb(u?Object.values(S.leagues).filter(l=>l.members.includes(u.uid)).map(strip):[]); }); },
    watchPending(cb){ return sub(()=>{ const u=me(); cb(u?{...(S.users[u.uid].pending||{})}:{}); }); },
    async clearPending(lid){ const u=me(); if(u&&S.users[u.uid].pending) { delete S.users[u.uid].pending[lid]; save(); } },
    async createLeague(name){ const u=me(); const id=rid(); const code=mkCode();
      S.leagues[id]={id,name,code,codeExpiresAt:Date.now()+CODE_TTL,ownerUid:u.uid,admins:[u.uid],members:[u.uid],teamOf:{},ptsWin:2,ptsDraw:1,ptsLoss:0,createdAt:Date.now(),teams:{},matches:{},history:{},requests:{}}; S.codes[code]=id; save(); return id; },
    async joinLeague(code){ const id=S.codes[code.toUpperCase().trim()]; if(!id) throw Error("No league with that code."); const l=L(id), u=me();
      if(l.members.includes(u.uid)) return {id,member:true};
      if(l.code!==code.toUpperCase().trim()||!(l.codeExpiresAt>Date.now())) throw Error("That code has expired. Ask the organizer for a new one.");
      (l.requests=l.requests||{})[u.uid]={uid:u.uid,email:u.email,verified:true,at:Date.now()};
      (S.users[u.uid].pending=S.users[u.uid].pending||{})[id]=l.name; save(); return {id,member:false}; },
    watchLeague(id,cb){ return sub(()=>cb(L(id)?strip(L(id)):null)); },
    watchTeams(id,cb){ return sub(()=>cb(L(id)?Object.values(L(id).teams):[])); },
    watchMatches(id,cb){ return sub(()=>cb(L(id)?Object.values(L(id).matches):[])); },
    watchRequests(id,cb){ return sub(()=>cb(L(id)?Object.values(L(id).requests||{}):[])); },
    async approve(id,uid,team){ const l=L(id); if(!l.members.includes(uid)) l.members.push(uid); l.teamOf=l.teamOf||{}; if(team) l.teamOf[uid]=team; delete l.requests[uid]; save(); },
    async decline(id,uid){ delete L(id).requests[uid]; const p=S.users[uid]?.pending; if(p) delete p[id]; save(); },
    async setTeamOf(id,uid,team){ const l=L(id); l.teamOf=l.teamOf||{}; if(team) l.teamOf[uid]=team; else delete l.teamOf[uid]; save(); },
    async removeMember(id,uid){ const l=L(id); l.members=l.members.filter(x=>x!==uid); l.admins=(l.admins||[]).filter(x=>x!==uid); if(l.teamOf) delete l.teamOf[uid]; save(); },
    async profiles(uids){ const o={}; uids.forEach(u=>o[u]={nickname:S.users[u]?.nickname||"Someone"}); return o; },
    async updateLeague(id,p){ const l=L(id); if(p.code){ delete S.codes[l.code]; S.codes[p.code]=id; p={...p,codeExpiresAt:Date.now()+CODE_TTL}; } Object.assign(l,p); save(); },
    async saveTeam(id,t){ const tid=t.id||rid(); L(id).teams[tid]={...t,keys:teamKeys(t.players),id:tid}; save(); },
    async deleteTeam(id,tid){ delete L(id).teams[tid]; save(); },
    async createMatches(id,list){ list.forEach(m=>{ const mid=rid(); L(id).matches[mid]={...m,id:mid,status:"scheduled"}; }); save(); },
    async deleteMatch(id,mid){ delete L(id).matches[mid]; save(); },
    async saveDraft(id,mid,sh){ const m=L(id).matches[mid], u=me(); m.draft=sh; m.draftBy=u.uid; m.draftAt=Date.now(); m.updatedBy=u.uid; m.updatedAt=Date.now(); save(); },
    async setTable(id,mid,t){ const m=L(id).matches[mid], u=me(); if(t) m.table=t; else delete m.table; m.tableBy=u.uid; m.updatedBy=u.uid; m.updatedAt=Date.now(); save(); },
    async writeMatch(id,mid,patch,source){ const u=me(), l=L(id); mid=mid||rid(); const before=l.matches[mid]||null;
      const after={...(before||{}),...fill(patch),id:mid,updatedBy:u.uid,updatedAt:Date.now()}; l.matches[mid]=after;
      (l.history[mid]=l.history[mid]||[]).push({by:u.uid,at:Date.now(),source,note:patch.disputeNote||null,before:before?pick(before):null,after:pick(after)}); save(); return mid; },
    async history(id,mid){ return [...(L(id).history[mid]||[])].reverse(); },
    async savePhoto(id,dataUrl){ const pid=rid(); S.photos[pid]={data:dataUrl,by:me().uid,at:Date.now()}; save(); return pid; },
    async getPhoto(id,pid){ return S.photos[pid]||null; },
    async importSetup(id,imp){ doImport(L(id),imp); save(); },
  };
  function doImport(l,imp){ const map={};
    imp.teams.forEach(t=>{ const tid=rid(); map[t.key]=tid; const {key,...r}=t; l.teams[tid]={...r,keys:teamKeys(r.players),id:tid}; });
    imp.matches.forEach(m=>{ const mid=rid(); l.matches[mid]={week:m.week,date:m.date,rotation:m.rotation,home:map[m.homeKey],away:map[m.awayKey],id:mid,status:"scheduled"}; });
    l.calendar=imp.calendar; }
  function seed(uid){
    const id=rid(), code=mkCode();
    S.leagues[id]={id,name:CONFIG.demoLeague,code,codeExpiresAt:Date.now()+CODE_TTL,ownerUid:uid,admins:[uid],members:[uid],teamOf:{},ptsWin:2,ptsDraw:1,ptsLoss:0,createdAt:Date.now(),teams:{},matches:{},history:{},requests:{},calendar:[]};
    S.codes[code]=id; doImport(S.leagues[id],winterImport());
  }
  return api;
}
// lower-case names (full and first word) so the app and the security rules can match a nickname to a team
const teamKeys=pl=>[...new Set((pl||[]).flatMap(p=>{ const k=String(p||"").toLowerCase().trim().replace(/\s+/g," "); return k?[k,k.split(" ")[0]]:[]; }))];
const pick=m=>({home:m.home,away:m.away,hs:m.hs??null,as:m.as??null,hg:m.hg??null,ag:m.ag??null,status:m.status||"scheduled"});

/* ---------- LIVE store (Firebase) ---------- */
async function firebaseStore(cfg){
  const V=CONFIG.firebaseVersion, base=`https://www.gstatic.com/firebasejs/${V}/`;
  const [{initializeApp},A,F]=await Promise.all([import(base+"firebase-app.js"),import(base+"firebase-auth.js"),import(base+"firebase-firestore.js")]);
  const app=initializeApp(cfg), auth=A.getAuth(app), db=F.getFirestore(app);
  const {doc,collection,getDoc,setDoc,updateDoc,deleteDoc,onSnapshot,query,where,orderBy,getDocs,writeBatch,arrayUnion,arrayRemove,serverTimestamp,deleteField,Timestamp}=F;
  let cur=null, authCb=null;
  const plain=o=>{ const r={}; for(const k in o){ const v=o[k]; r[k]=v instanceof Timestamp?v.toMillis():v; } return r; };
  const list=s=>s.docs.map(d=>({...plain(d.data()),id:d.id}));
  const fill=o=>{ const r={}; for(const k in o) r[k]=o[k]===NOW?serverTimestamp():o[k]; return r; };
  const api={
    mode:"live", app,
    onAuth(cb){ authCb=cb; return A.onAuthStateChanged(auth,async u=>{ if(!u){cur=null;return cb(null);} const p=await getDoc(doc(db,"users",u.uid)); cur={uid:u.uid,email:u.email,emailVerified:u.emailVerified,nickname:p.data()?.nickname||u.displayName||"Player"}; cb(cur); }); },
    async register(email,pw,nick){
      const key=nick.toLowerCase();
      const c=await A.createUserWithEmailAndPassword(auth,email,pw);
      try{ if((await getDoc(doc(db,"nicknames",key))).exists()) throw Error("taken");
        const b=writeBatch(db); b.set(doc(db,"nicknames",key),{uid:c.user.uid}); b.set(doc(db,"users",c.user.uid),{nickname:nick}); await b.commit(); }
      catch(e){ try{ await c.user.delete(); }catch{} throw Error(e.message==="taken"?"That nickname is taken. Pick another one.":"Couldn't finish registering ("+(e.code||e.message)+"). Try again."); }
      await A.updateProfile(c.user,{displayName:nick}); cur={uid:c.user.uid,email,emailVerified:false,nickname:nick}; authCb?.(cur);
      try{ await A.sendEmailVerification(c.user); }catch{}
    },
    async login(email,pw){ await A.signInWithEmailAndPassword(auth,email,pw); },
    async logout(){ await A.signOut(auth); },
    async resetPassword(email){ await A.sendPasswordResetEmail(auth,email); },
    async resendVerify(){ await A.sendEmailVerification(auth.currentUser); },
    watchAppName(cb){ return onSnapshot(doc(db,"config","app"),s=>cb(s.data()?.name||null),()=>cb(null)); },
    async setAppName(n){ await setDoc(doc(db,"config","app"),{name:n,ownerUid:cur.uid},{merge:true}); },
    watchMyLeagues(cb){ return onSnapshot(query(collection(db,"leagues"),where("members","array-contains",cur.uid)),s=>cb(list(s)),e=>{console.error(e);cb([]);}); },
    watchPending(cb){ return onSnapshot(doc(db,"users",cur.uid),s=>cb({...(s.data()?.pending||{})}),()=>cb({})); },
    async clearPending(lid){ await updateDoc(doc(db,"users",cur.uid),{[`pending.${lid}`]:deleteField()}); },
    async createLeague(name){ const ref=doc(collection(db,"leagues")); const code=mkCode(); const b=writeBatch(db);
      const exp=Timestamp.fromMillis(Date.now()+CODE_TTL);
      b.set(ref,{name,code,codeExpiresAt:exp,ownerUid:cur.uid,admins:[cur.uid],members:[cur.uid],teamOf:{},ptsWin:2,ptsDraw:1,ptsLoss:0,createdAt:Date.now()});
      b.set(doc(db,"codes",code),{leagueId:ref.id,leagueName:name,ownerUid:cur.uid,expiresAt:exp}); await b.commit(); return ref.id; },
    async joinLeague(code){ code=code.toUpperCase().trim(); const c=await getDoc(doc(db,"codes",code)); if(!c.exists()) throw Error("No league with that code.");
      const id=c.data().leagueId; const ex=c.data().expiresAt;
      if(!ex||ex.toMillis()<Date.now()) throw Error("That code has expired. Ask the organizer for a new one.");
      try{ await auth.currentUser.reload(); await auth.currentUser.getIdToken(true); }catch{}
      await setDoc(doc(db,"leagues",id,"requests",cur.uid),{uid:cur.uid,code,email:auth.currentUser.email,verified:auth.currentUser.emailVerified,at:Date.now()});
      await updateDoc(doc(db,"users",cur.uid),{[`pending.${id}`]:c.data().leagueName||"League"});
      return {id,member:false}; },
    watchLeague(id,cb){ return onSnapshot(doc(db,"leagues",id),s=>cb(s.exists()?{...plain(s.data()),id}:null),()=>cb(null)); },
    watchTeams(id,cb){ return onSnapshot(collection(db,"leagues",id,"teams"),s=>cb(list(s)),()=>cb([])); },
    watchMatches(id,cb){ return onSnapshot(collection(db,"leagues",id,"matches"),s=>cb(list(s)),()=>cb([])); },
    watchRequests(id,cb){ return onSnapshot(collection(db,"leagues",id,"requests"),s=>cb(list(s)),()=>cb([])); },
    async approve(id,uid,team){ const b=writeBatch(db); b.update(doc(db,"leagues",id),{members:arrayUnion(uid),[`teamOf.${uid}`]:team||deleteField()}); b.delete(doc(db,"leagues",id,"requests",uid)); await b.commit(); },
    async decline(id,uid){ await deleteDoc(doc(db,"leagues",id,"requests",uid)); },
    async setTeamOf(id,uid,team){ await updateDoc(doc(db,"leagues",id),{[`teamOf.${uid}`]:team||deleteField()}); },
    async removeMember(id,uid){ await updateDoc(doc(db,"leagues",id),{members:arrayRemove(uid),admins:arrayRemove(uid),[`teamOf.${uid}`]:deleteField()}); },
    async profiles(uids){ const o={}; await Promise.all(uids.map(async u=>{ const s=await getDoc(doc(db,"users",u)); o[u]={nickname:s.data()?.nickname||"Someone"}; })); return o; },
    async updateLeague(id,p){ if(p.code){ const old=(await getDoc(doc(db,"leagues",id))).data(); const exp=Timestamp.fromMillis(Date.now()+CODE_TTL); const b=writeBatch(db); b.update(doc(db,"leagues",id),{...p,codeExpiresAt:exp}); b.set(doc(db,"codes",p.code),{leagueId:id,leagueName:old.name,ownerUid:cur.uid,expiresAt:exp}); if(old.code&&old.code!==p.code) b.delete(doc(db,"codes",old.code)); return b.commit(); }
      return updateDoc(doc(db,"leagues",id),p); },
    async saveTeam(id,t){ const ref=t.id?doc(db,"leagues",id,"teams",t.id):doc(collection(db,"leagues",id,"teams")); const {id:_,...body}=t; await setDoc(ref,{...body,keys:teamKeys(body.players)}); },
    async deleteTeam(id,tid){ await deleteDoc(doc(db,"leagues",id,"teams",tid)); },
    async createMatches(id,arr){ for(let i=0;i<arr.length;i+=400){ const b=writeBatch(db); arr.slice(i,i+400).forEach(m=>b.set(doc(collection(db,"leagues",id,"matches")),{...m,status:"scheduled"})); await b.commit(); } },
    async deleteMatch(id,mid){ await deleteDoc(doc(db,"leagues",id,"matches",mid)); },
    async saveDraft(id,mid,sh){ await updateDoc(doc(db,"leagues",id,"matches",mid),{draft:sh,draftBy:cur.uid,draftAt:serverTimestamp(),updatedBy:cur.uid,updatedAt:serverTimestamp()}); },
    async setTable(id,mid,t){ await updateDoc(doc(db,"leagues",id,"matches",mid),{table:t||deleteField(),tableBy:cur.uid,updatedBy:cur.uid,updatedAt:serverTimestamp()}); },
    async writeMatch(id,mid,patch,source){ const ref=mid?doc(db,"leagues",id,"matches",mid):doc(collection(db,"leagues",id,"matches"));
      const prev=mid?(await getDoc(ref)).data():null;
      const after={...(prev||{}),...fill(patch),updatedBy:cur.uid,updatedAt:serverTimestamp()};
      const b=writeBatch(db); b.set(ref,after);
      b.set(doc(collection(db,"leagues",id,"matches",ref.id,"history")),{by:cur.uid,at:Date.now(),source,note:patch.disputeNote||null,before:prev?pick(prev):null,after:pick({...(prev||{}),...patch})});
      await b.commit(); return ref.id; },
    async history(id,mid){ const s=await getDocs(query(collection(db,"leagues",id,"matches",mid,"history"),orderBy("at","desc"))); return s.docs.map(d=>d.data()); },
    async savePhoto(id,dataUrl){ const ref=doc(collection(db,"leagues",id,"photos")); await setDoc(ref,{data:dataUrl,by:cur.uid,at:Date.now()}); return ref.id; },
    async getPhoto(id,pid){ const s=await getDoc(doc(db,"leagues",id,"photos",pid)); return s.data()||null; },
    async importSetup(id,imp){ const map={}, b=writeBatch(db);
      imp.teams.forEach(t=>{ const ref=doc(collection(db,"leagues",id,"teams")); map[t.key]=ref.id; const {key,...r}=t; b.set(ref,{...r,keys:teamKeys(r.players)}); });
      imp.matches.forEach(m=>b.set(doc(collection(db,"leagues",id,"matches")),{week:m.week,date:m.date,rotation:m.rotation,home:map[m.homeKey],away:map[m.awayKey],status:"scheduled"}));
      b.update(doc(db,"leagues",id),{calendar:imp.calendar}); await b.commit(); },
  };
  return api;
}

/* ---------- schedule ---------- */
function roundRobin(ids,start){
  const t=[...ids]; if(t.length%2) t.push(null); const n=t.length, out=[];
  for(let r=0;r<n-1;r++){ const d=new Date(start+"T12:00"); d.setDate(d.getDate()+7*r);
    for(let i=0;i<n/2;i++){ const a=t[i],b=t[n-1-i]; if(a&&b) out.push({week:r+1,date:d.toISOString().slice(0,10),home:r%2?b:a,away:r%2?a:b}); }
    t.splice(1,0,t.pop()); }
  return out;
}

/* ---------- calendar text -> entries ---------- */
const MONTHS={jan:0,feb:1,mar:2,apr:3,may:4,jun:5,jul:6,aug:7,sep:8,oct:9,nov:10,dec:11};
function parseCalendar(text,startYear){
  const out=[]; let rot=0;
  for(const raw of String(text).split("\n")){
    const line=raw.trim(); if(!line||line.startsWith("~~")) continue;
    let m=line.match(/^(\d{4}-\d{2}-\d{2})\s*[-|–]\s*(.+)$/), date, label;
    if(m){ date=m[1]; label=m[2]; }
    else { m=line.match(/^([A-Za-z]{3})[a-z]*\.?\s+(\d{1,2})\s*[-|–]\s*(.+)$/); if(!m||MONTHS[m[1].toLowerCase()]==null) continue;
      const mo=MONTHS[m[1].toLowerCase()], y=mo>=6?startYear:startYear+1; date=`${y}-${String(mo+1).padStart(2,"0")}-${m[2].padStart(2,"0")}`; label=m[3]; }
    const w=label.match(/week\s*(\d+)/i), r=label.match(/rotation\s*(\d+)/i);
    if(r) rot=+r[1]; else if(w&&!rot) rot=1;
    out.push({date,label:label.trim(),week:w?+w[1]:null,rotation:w?rot:null,playoff:/playoff/i.test(label)});
  }
  return out;
}
const calToText=cal=>(cal||[]).map(c=>`${c.date} - ${c.label}`).join("\n");

/* ---------- Winter League 26/27 starting data (from the league sheets) ---------- */
const WINTER={
  calendar:`Oct 7 - Kick off DYP - Warm up night
Oct 14 - Week 1
Oct 21 - Week 2
Oct 28 - Week 3
Nov 4 - Week 4 Rotation 2 starts
Nov 11 - Week 5
Nov 18 - Week 6
Nov 25 - Week 7 Rotation 3 starts
Dec 2 - Week 8
Dec 9 - Week 9
Dec 16 - TG closed for private party
Dec 23 - Christmas Party
Dec 30 - Break
Jan 6 - Week 10 Rotation 4 starts
Jan 13 - Week 11
Jan 20 - Week 12
Jan 27 - Week 13 Rotation 5 starts
Feb 3 - Week 14
Feb 10 - Week 15
Feb 17 - Playoff - Sorting Round
Feb 24 - Playoff - Elimination Round 1
Mar 3 - Playoff Finals`,
  // key: [name, players, tier R2, tier R3, season wk1-6 [W,T,L,PF,PA,GF,GA], rotation 2 [W,T,L,PF,PA,GF,GA]]
  teams:{
    thorn:["Thorn in Your Side","JP, Brian, Katrina",3,2,[5,0,1,58,17,473,307],[3,0,0,30,7,234,145]],
    iyg:["I'm Your Goalie","Khalid, Merv, Jordan",1,1,[5,0,1,45,31,430,384],[2,0,1,22,16,213,184]],
    wat:["We're All That","Jon, Chris A, Casti",1,1,[4,0,2,40,35,407,409],[3,0,0,23,14,206,199]],
    mlf:["Mid Life Fantasy","Taha, Marc, Ivan",2,1,[3,2,1,51,26,441,378],[3,0,0,34,5,246,168]],
    sub:["Do We Have a Sub","Roni, Aribi, Najeh",3,null,[3,0,3,46,27,437,382],[1,0,2,25,12,218,177]],
    icy:["I'll Carry You","Steve, Mario, Imad",2,2,[3,0,3,43,34,423,382],[1,0,2,19,19,212,195]],
    tk:["Table Kickers","Jesse, Dan, Chris T",1,1,[3,0,3,39,36,419,403],[1,0,2,20,17,211,202]],
    jm:["Journeymen","Roland, Manny, Hernan",2,2,[3,0,3,38,38,402,401],[2,0,1,20,17,200,198]],
    ttt:["Tier Two Trouble","Darryl, Vanh, Oliver",3,3,[3,0,3,35,38,399,358],[2,0,1,20,16,207,138]],
    yog:["You're Our Goalie","Frank, Mekdad, Moy",1,2,[3,0,3,33,41,386,409],[0,0,3,9,27,175,220]],
    tri:["Trifocals","Antonio, Uri, Ken",2,3,[3,0,3,28,48,361,433],[0,0,3,3,35,146,243]],
    hd:["Hope and Dreams","Mary, Vern, Phil",3,3,[2,1,3,31,52,386,439],[2,0,1,19,24,205,213]],
    wcd:["We Can do This","Israa, Cheryl",3,3,[1,1,4,21,59,319,450],[0,1,2,12,29,149,221]],
    alr:["Alrighty Then","Brad, Asad, Bini",3,null,[1,0,5,19,45,297,445],[1,0,2,4,22,106,225]],
  },
  // rotation 3 schedule (weeks 7-9)
  r3:{7:[["iyg","wat"],["mlf","tk"],["jm","icy"],["thorn","yog"],["hd","tri"],["wcd","ttt"]],
      8:[["mlf","wat"],["tk","iyg"],["yog","jm"],["icy","thorn"],["hd","ttt"],["tri","wcd"]],
      9:[["mlf","iyg"],["wat","tk"],["jm","thorn"],["yog","icy"],["tri","ttt"],["hd","wcd"]]}
};
function winterImport(){
  const calendar=parseCalendar(WINTER.calendar,2026), dateOf=w=>calendar.find(c=>c.week===w)?.date||null;
  const arr=a=>({w:a[0],t:a[1],l:a[2],pf:a[3],pa:a[4],gf:a[5],ga:a[6]});
  const teams=Object.entries(WINTER.teams).map(([key,[name,pl,t2,t3,season,r2]])=>{
    const S=arr(season),R2=arr(r2), R1={}; for(const k in S) R1[k]=S[k]-R2[k];
    const tiers={}; if(t2) tiers[2]=t2; if(t3) tiers[3]=t3;
    return {key,name,players:pl.split(",").map(s=>s.trim()),tiers,bonus:0,carry:{1:R1,2:R2}};
  });
  const matches=[]; for(const [w,list] of Object.entries(WINTER.r3)) list.forEach(([h,a])=>matches.push({week:+w,date:dateOf(+w),rotation:3,homeKey:h,awayKey:a}));
  return {calendar,teams,matches};
}

/* ---------- photo reading ---------- */
function shrink(file,max,q){ return new Promise((res,rej)=>{ const img=new Image(); img.onload=()=>{ const k=Math.min(1,max/Math.max(img.width,img.height)); const c=document.createElement("canvas"); c.width=Math.round(img.width*k); c.height=Math.round(img.height*k); c.getContext("2d").drawImage(img,0,0,c.width,c.height); URL.revokeObjectURL(img.src); c.toBlob(b=>res({blob:b,url:c.toDataURL("image/jpeg",q)}),"image/jpeg",q); }; img.onerror=()=>rej(Error("Could not open that picture.")); img.src=URL.createObjectURL(file); }); }
const blobB64=b=>new Promise(r=>{ const f=new FileReader(); f.onload=()=>r(f.result.split(",")[1]); f.readAsDataURL(b); });
async function readSheet(blob,teamNames){
  const N='{"g1":number|null,"g2":number|null}';
  const prompt=`This is a photo of an Ottawa foosball league score sheet (one match between Team 1 on the LEFT and Team 2 on the RIGHT).
Known teams and their players: ${JSON.stringify(teamNames)}. The "Team 1"/"Team 2" line holds the captain's first name; Player 1-3 lines hold first names (crossed-out names are replaced by the name written next to them).
Sections, top to bottom. Each game has a Goals box for each team (ignore the Points boxes; they are worked out later):
1. "Specialty: 5-Bar Wars, FSO or GW": 3 rows. Left rows are Team 1 Player 1,2,3; right rows are Team 2 Player 2,3,1. Row i left plays row i right. The game type is handwritten in the middle column: GW = Goalie War, 5B/5-Bar = 5-Bar Pass (answer "5BW"), FSO = Forward Shootout.
2. "Roto Doubles": 1 game.
3. "Singles": 3 rows, Player 1 v Player 1, 2 v 2, 3 v 3.
4. "Roto 2 Ball Rollerball": 1 game.
5. "Doubles": 2 lines per team, each with 3 small goal boxes. Line A (upper) and line B (lower); box k of Team 1's line plays box k of Team 2's same line. Read the 3 boxes left to right.
6. Bottom: total Goals and total Points for each team.
Numbers in the page margins are running totals; ignore them. If a value is unreadable use null.
Reply with JSON only:
{"week":number|null,"team1":{"captain":"","players":["","",""]},"team2":{"captain":"","players":["","",""]},
"specialty":[{"type":"GW|FSO|5BW","g1":number|null,"g2":number|null},x3],"rotoDoubles":${N},"singles":[${N} x3],"rollerball":${N},
"doublesA":[${N} x3],"doublesB":[${N} x3],"totalGoals":[number|null,number|null],"totalPoints":[number|null,number|null],"notes":"anything unclear"}`;
  let text;
  if(store.mode==="live"){
    const {getAI,getGenerativeModel,GoogleAIBackend}=await import(`https://www.gstatic.com/firebasejs/${CONFIG.firebaseVersion}/firebase-ai.js`);
    const model=getGenerativeModel(getAI(store.app,{backend:new GoogleAIBackend()}),{model:CONFIG.aiModel,generationConfig:{responseMimeType:"application/json"}});
    const r=await model.generateContent([prompt,{inlineData:{mimeType:"image/jpeg",data:await blobB64(blob)}}]); text=r.response.text();
  } else {
    const sample=window.claude?.use?await window.claude.use("sample"):null;
    if(!sample) throw Error("Photo reading turns on once the app is connected to Firebase.");
    const lim=await sample.limits?.(); if(lim&&!lim.images) throw Error("Photo reading isn't available here.");
    text=(await sample(prompt,{images:[blob],modelTier:"default"})).text;
  }
  return JSON.parse(text.slice(text.indexOf("{"),text.lastIndexOf("}")+1));
}
function teamFromNames(names){
  const ns=names.map(norm).filter(Boolean); let best=null,score=0;
  for(const t of st.teams){ const ps=(t.players||[]).map(norm).filter(Boolean); let sc=0;
    ns.forEach(n=>{ if(ps.some(p=>p===n||p.startsWith(n)||n.startsWith(p))) sc+=2; if(norm(t.name).includes(n)&&n.length>3) sc+=1; });
    if(sc>score){ score=sc; best=t.id; } }
  return best;
}
function sheetFromScan(j){
  const num=v=>v!=null&&v!==""&&Number.isFinite(+v)?+v:null, g=x=>({g1:num(x?.g1),g2:num(x?.g2)}), arr=(a,f)=>[0,1,2].map(i=>f((a||[])[i]));
  const s=emptySheet(); const T1=j.team1||{}, T2=j.team2||{};
  s.t1=teamFromNames([T1.captain,...(T1.players||[])]); s.t2=teamFromNames([T2.captain,...(T2.players||[])]);
  s.l1=arr(T1.players,x=>String(x||"").trim()); s.l2=arr(T2.players,x=>String(x||"").trim());
  s.spec=arr(j.specialty,x=>{ const t=String(x?.type||"GW").toUpperCase().replace(/[^A-Z0-9]/g,""); return {type:t.startsWith("5")?"5BW":t.startsWith("F")?"FSO":"GW",...g(x)}; });
  s.rd=g(j.rotoDoubles); s.sg=arr(j.singles,g); s.rb=g(j.rollerball); s.da=arr(j.doublesA,g); s.db=arr(j.doublesB,g);
  return s;
}

/* ---------- app state ---------- */
let store, me=null;
const st={view:"home",lid:null,tab:"standings",rot:null,rrot:null,prot:null,league:null,teams:[],matches:[],requests:[],leagues:[],pending:{},profiles:{},unsubs:[]};
const realAdmin=()=>!!(st.league&&me&&(st.league.ownerUid===me.uid||(st.league.admins||[]).includes(me.uid)));
// organizer powers only while "Organizer mode" is on; otherwise the organizer acts like a player of their own team
let orgMode=(()=>{ try{ return localStorage.getItem("ofm.org")==="1"; }catch{ return false; } })();
const isAdmin=()=>realAdmin()&&orgMode;
const tname=id=>st.teams.find(t=>t.id===id)?.name||(id==="organizer"?"Organizer":"Unknown team");
const nick=uid=>uid?(st.profiles[uid]?.nickname||"…"):"";
const H48=48*3600e3;
const myTeam=()=>st.league?.teamOf?.[me?.uid]||null;
function eff(m){ const s=m.status||"scheduled"; if(s==="played"||s==="final") return "official"; if(s==="pending"&&m.enteredAt&&Date.now()-m.enteredAt>H48) return "auto"; return s; }
const counted=m=>m.hs!=null&&m.as!=null&&(eff(m)==="official"||eff(m)==="auto");
const inMatch=m=>{ const t=myTeam(); return !!t&&(m.home===t||m.away===t); };
const canEnter=m=>{ if(isAdmin()) return true; if(!inMatch(m)) return false; const e=eff(m); return e==="scheduled"||e==="disputed"||(e==="pending"&&m.enteredTeam===myTeam()); };
// teams whose roster has this name: full name first, else first name (two matches = ask)
function teamsFor(name){ const k=String(name||"").toLowerCase().trim().replace(/\s+/g," "); if(!k) return [];
  const has=x=>st.teams.filter(t=>(t.keys||teamKeys(t.players)).includes(x)).map(t=>t.id);
  const a=has(k); return a.length?a:has(k.split(" ")[0]); }
function autoTeam(){
  if(!me||!st.league||!st.teams.length||myTeam()||!(st.league.members||[]).includes(me.uid)||st.autoTried===st.lid+me.uid) return;
  const ids=teamsFor(me.nickname); if(!ids.length) return;
  if(ids.length>1){ if(st.teamAsk?.join()!==ids.join()){ st.teamAsk=ids; render(); } return; }
  st.autoTried=st.lid+me.uid; store.setTeamOf(st.lid,me.uid,ids[0]).then(()=>toast(`Welcome! We found you on ${tname(ids[0])}.`)).catch(e=>console.warn("auto team",e));
}
function fixKeys(){ if(!realAdmin()||!st.teams.length||st.keysFixed===st.lid) return; st.keysFixed=st.lid;
  st.teams.filter(t=>!t.keys||t.keys.join()!==teamKeys(t.players).join()).forEach(t=>store.saveTeam(st.lid,t).catch(()=>{})); }
const canAnswer=m=>eff(m)==="pending"&&inMatch(m)&&m.enteredTeam!==myTeam();
async function ensureProfiles(uids){ const miss=[...new Set(uids.filter(u=>u&&!st.profiles[u]))]; if(!miss.length) return; Object.assign(st.profiles,await store.profiles(miss)); render(); }
const matchUids=()=>st.matches.flatMap(m=>[m.enteredBy,m.confirmedBy,m.disputedBy,m.updatedBy,m.draftBy]);

/* ---------- render ---------- */
function render(){
  const A=$("#app");
  $("#who").innerHTML=me?`<b>${esc(me.nickname)}</b>${store.mode==="test"?"Test mode":esc(me.email)}`:"";
  if(!me) return A.innerHTML=authView();
  if(st.view==="league"&&st.league) return A.innerHTML=testBanner()+leagueView();
  A.innerHTML=testBanner()+verifyBanner()+homeView();
}
const testBanner=()=>store.mode==="test"?`<div class="banner"><b>Test mode:</b> data stays on this phone. Use “Switch test player” to try being different players.</div>`:"";
const verifyBanner=()=>store.mode==="live"&&me&&!me.emailVerified?`<div class="banner">We sent a confirmation link to <b>${esc(me.email)}</b>. Tap it so the organizer knows your email is real. <a data-act="resend" style="cursor:pointer;text-decoration:underline">Send again</a></div>`:"";

function authView(){ return `<div class="card" style="max-width:440px;margin:auto">
 <h2 id="authT">Sign in</h2>
 <form id="authF" data-mode="login">
  <label for="em">Email</label><input id="em" type="email" autocomplete="email" required>
  <label for="pw">Password</label><input id="pw" type="password" autocomplete="current-password" minlength="6" required>
  <div id="nickW" hidden><label for="nk">Nickname (shown on every result you enter, can't be changed later)</label><input id="nk" maxlength="24" autocomplete="nickname"></div>
  <div class="err" id="aerr"></div>
  <button class="btn pri" style="width:100%" id="asub">Sign in</button>
 </form>
 <p class="row" style="justify-content:space-between;margin:14px 0 0"><button class="btn sm" data-act="toggleAuth" id="tgl">New here? Register</button><button class="btn sm" data-act="reset">Forgot password</button></p>
</div>`; }

function homeView(){
  const ls=st.leagues.sort((a,b)=>(b.createdAt||0)-(a.createdAt||0));
  const pend=Object.entries(st.pending).filter(([id])=>!ls.some(l=>l.id===id));
  return `<div class="card"><h2>Your leagues</h2>${ls.map(l=>`<div class="lg" data-act="open" data-id="${esc(l.id)}" role="button" tabindex="0"><div><b>${esc(l.name)}</b><br><small style="color:var(--mute)">${l.ownerUid===me.uid?"Organizer":(l.admins||[]).includes(me.uid)?"Co-organizer":"Player"} · ${(l.members||[]).length} members</small></div><span class="btn sm">Open</span></div>`).join("")}
  ${pend.map(([id,n])=>`<div class="lg" style="cursor:default"><div><b>${esc(n)}</b><br><small style="color:var(--mute)">Waiting for the organizer to approve you</small></div><span class="chip live">Pending</span></div>`).join("")}
  ${!ls.length&&!pend.length?`<div class="empty">No leagues yet. Join one with the code from your organizer.</div>`:""}</div>
  <div class="two">
   <form class="card" id="joinF"><h3>Join a league</h3><label for="jc">League code</label><input id="jc" maxlength="6" autocapitalize="characters" placeholder="e.g. K7Q2MX" required><div class="err" id="jerr"></div><button class="btn pri">Ask to join</button></form>
   <form class="card" id="createF"><h3>Create a league</h3><label for="ln">League name</label><input id="ln" maxlength="60" value="${esc(ls.length?"":CONFIG.demoLeague)}" required><div class="err" id="cerr"></div><button class="btn">Create</button></form>
  </div>
  <div class="row">${store.mode==="test"?`<button class="btn sm" data-act="switch">Switch test player</button>`:""}<button class="btn sm" data-act="rename">Rename app</button><button class="btn sm" data-act="logout">Sign out</button></div>`;
}

const cal=()=>st.league?.calendar||[];
const rotOfWeek=w=>w?(cal().find(c=>c.week===+w)?.rotation||Math.ceil(w/3)):null;
const rotOf=m=>m.rotation||rotOfWeek(m.week);
const rotations=()=>{ const r=[...new Set(cal().map(c=>c.rotation).filter(Boolean))]; st.teams.forEach(t=>Object.keys(t.tiers||{}).forEach(k=>r.includes(+k)||r.push(+k))); return r.sort((a,b)=>a-b); };
function curRot(){ const today=new Date().toISOString().slice(0,10); const past=cal().filter(c=>c.week&&c.date<=today); if(past.length) return past[past.length-1].rotation; const r=rotations(); return r[0]||1; }
const tierOf=(t,r)=>t.tiers?.[r]??null;
const Z=()=>({w:0,t:0,l:0,pf:0,pa:0,gf:0,ga:0});

function standings(rot){
  const L=st.league, rows={};
  st.teams.forEach(t=>{ const r={id:t.id,name:t.name,players:t.players||[],tier:tierOf(t,rot||curRot()),bonus:rot?0:(+t.bonus||0),...Z()};
    const c=t.carry||{}; for(const k in c) if(!rot||+k===+rot) for(const f in Z()) r[f]+=+c[k][f]||0;
    rows[t.id]=r; });
  st.matches.filter(m=>counted(m)&&(!rot||rotOf(m)===+rot)).forEach(m=>{
    const h=rows[m.home],a=rows[m.away]; if(!h||!a) return;
    h.pf+=+m.hs;h.pa+=+m.as;a.pf+=+m.as;a.pa+=+m.hs; h.gf+=+(m.hg||0);h.ga+=+(m.ag||0);a.gf+=+(m.ag||0);a.ga+=+(m.hg||0);
    if(+m.hs>+m.as){h.w++;a.l++;} else if(+m.hs<+m.as){a.w++;h.l++;} else {h.t++;a.t++;}
  });
  let out=Object.values(rows).map(r=>({...r,mp:r.w+r.t+r.l,pts:r.w*L.ptsWin+r.t*L.ptsDraw+r.l*L.ptsLoss+r.bonus}));
  if(rot) out=out.filter(r=>r.tier!=null||r.mp);
  return out.sort((x,y)=>y.pts-x.pts||y.w-x.w||y.pf-x.pf||x.name.localeCompare(y.name));
}

function leagueView(){
  const L=st.league, adm=isAdmin(), t=myTeam();
  const tabs=[["standings","Standings"],["results","Results"],["players","Players"],["teams","Teams"],["league","League"]];
  const att=adm?st.requests.length+st.matches.filter(m=>eff(m)==="disputed").length:0;
  let body="";
  if(st.tab==="standings") body=standingsView();
  if(st.tab==="results") body=resultsView(adm);
  if(st.tab==="players") body=playersView();
  if(st.tab==="teams") body=teamsView(adm);
  if(st.tab==="league") body=settingsView(adm);
  return `<div class="row"><button class="btn sm" data-act="home">‹ Leagues</button><div class="grow"></div><span class="chip live">● Live</span></div>
  <h2 style="margin-top:12px;margin-bottom:2px">${esc(L.name)}</h2>
  ${realAdmin()?`<div class="orgbar"><button class="btn sm ${orgMode?"on":""}" data-act="orgMode">Organizer mode: ${orgMode?"ON":"OFF"}</button><small style="color:var(--mute)">${orgMode?"You can edit every game and the league.":"You act as a player: only your team's games."}</small></div>`:""}
  ${realAdmin()?`<div class="orgbar"><label for="myTeamSel" style="margin:0;font-size:14px">Your team:</label>${teamSelect("myTeamSel",me.uid,t||"").replace('<select ','<select id="myTeamSel" style="width:auto;min-height:36px" ')}</div>`:""}
  <p style="margin:0;font-size:14px;color:var(--mute)">${realAdmin()?"You're the organizer"+(t?"":" · pick your team above to enter your own games"):"Player"}${!realAdmin()&&t?` · Your team: <b>${esc(tname(t))}</b>`:!realAdmin()?" · Not linked to a team yet":""}</p>
  ${st.teamAsk&&!t?`<div class="card att" style="margin-top:10px"><h3>Which one is your team?</h3><p style="margin:0 0 8px;font-size:14px">The name <b>${esc(me.nickname)}</b> is on more than one team.</p><div class="row">${st.teamAsk.map(id=>`<button class="btn pri" data-act="pickMyTeam" data-id="${esc(id)}">${esc(tname(id))}</button>`).join("")}<button class="btn sm" data-act="pickMyTeam" data-id="">None of these</button></div></div>`:""}
  <div class="tabs" role="tablist">${tabs.map(([k,v])=>`<button class="tab" role="tab" aria-selected="${st.tab===k}" data-act="tab" data-id="${k}">${v}${k==="results"&&att?` <span class="chip live">${att}</span>`:""}</button>`).join("")}</div>${body}`;
}
const pills=(cur,items,act="rot")=>`<div class="pills">${items.map(([v,l])=>`<button class="pill" aria-pressed="${String(cur)===String(v)}" data-act="${act}" data-id="${esc(v)}">${esc(l)}</button>`).join("")}</div>`;

function standingsView(){
  if(!st.teams.length) return `<div class="card empty">No teams yet. The organizer adds them under Teams${isAdmin()?", or loads the Winter League data under League":""}.</div>`;
  const L=st.league, rot=st.rot==null?"":st.rot, r=standings(rot?+rot:0), cr=curRot();
  const waiting=st.matches.filter(m=>m.hs!=null&&(eff(m)==="pending"||eff(m)==="disputed")).length;
  const head=`<thead><tr><th>#</th><th>Team</th><th>Pts</th>${rot?"":`<th class="hm">Bonus</th>`}<th>Tier</th><th>W</th><th>T</th><th>L</th><th>PF</th><th>PA</th><th class="hm">GF</th><th class="hm">GA</th><th>+/-</th></tr></thead>`;
  const tr=(x,i)=>`<tr class="${i===0&&x.mp?"lead":""}"><td class="num">${i+1}</td><td><b>${esc(x.name)}</b><br><small style="color:var(--mute)">${esc(x.players.filter(Boolean).join(", "))}</small></td><td class="num pts">${x.pts}</td>${rot?"":`<td class="num hm">${x.bonus||""}</td>`}<td class="num">${x.tier??""}</td><td class="num">${x.w}</td><td class="num">${x.t}</td><td class="num">${x.l}</td><td class="num">${x.pf}</td><td class="num">${x.pa}</td><td class="num hm">${x.gf}</td><td class="num hm">${x.ga}</td><td class="num">${x.gf-x.ga>0?"+":""}${x.gf-x.ga}</td></tr>`;
  let tbl;
  if(rot){ const tiers=[...new Set(r.map(x=>x.tier))].sort((a,b)=>(a??9)-(b??9));
    tbl=tiers.map(t=>{ const g=r.filter(x=>x.tier===t); return `<div class="wk">${t!=null?"Tier "+esc(t):"No tier"}</div><div class="scroll"><table>${head}<tbody>${g.map(tr).join("")}</tbody></table></div>`; }).join(""); }
  else tbl=`<div class="scroll"><table>${head}<tbody>${r.map(tr).join("")}</tbody></table></div>`;
  return pills(rot,[["","Season"],...rotations().map(n=>[n,"Rotation "+n+(n===cr?" (now)":"")])])+
  `<div class="card">${waiting?`<p style="margin:0 0 8px;font-size:14px"><span class="chip live">${waiting}</span> result${waiting>1?"s":""} waiting for confirmation, not counted yet.</p>`:""}${tbl}<p style="font-size:13px;color:var(--mute);margin:10px 0 0">Only official results count. League points: ${L.ptsWin}-win, ${L.ptsDraw}-tie, ${L.ptsLoss}-loss${rot?"":" + tier bonus"}. PF/PA = points for/against, GF/GA = goals, +/- = goal difference. Ties broken by wins, then points for.</p></div>`;
}

function statusLine(m){
  const e=eff(m), who=`<b>${esc(nick(m.enteredBy))}</b>${m.enteredTeam&&m.enteredTeam!=="organizer"?` (${esc(tname(m.enteredTeam))})`:""}`;
  if(e==="pending"){ const left=Math.max(1,Math.ceil((H48-(Date.now()-(m.enteredAt||Date.now())))/3600e3)); const other=m.enteredTeam===m.home?m.away:m.home;
    return `<span class="chip live">Waiting for confirmation</span><span>Entered by ${who}. ${esc(tname(other))} must confirm (auto in ${left}h)</span>`; }
  if(e==="disputed") return `<span class="chip bad">Disputed</span><span>by <b>${esc(nick(m.disputedBy))}</b>${m.disputeNote?`: “${esc(m.disputeNote)}”`:""}</span>`;
  if(e==="auto") return `<span class="chip final">Official ✓</span><span>Entered by ${who}, auto-confirmed after 48h</span>`;
  if(e==="official") return `<span class="chip final">Official ✓</span><span>${m.enteredBy?`Entered by ${who}`:""}${m.confirmedBy&&m.confirmedBy!==m.enteredBy?` · confirmed by <b>${esc(nick(m.confirmedBy))}</b>`:""}</span>`;
  if(m.draft) return `<span class="chip live">In progress</span><span>being filled in by <b>${esc(nick(m.draftBy))}</b></span>`;
  return "";
}
function matchHtml(m,adm){
  const e=eff(m), done=m.hs!=null&&m.as!=null&&e!=="scheduled";
  const acts=[];
  const canTbl=adm||(inMatch(m)&&e!=="official"&&e!=="auto");
  if(canTbl) acts.push(`<select class="tsel ${tblCls(m.table)}" data-id="${esc(m.id)}" aria-label="Table"><option value="">Pick table</option>${TABLES.map(([n,c,d])=>`<option value="${esc(n)}" class="${c}" ${m.table===n?"selected":""}>${d} ${esc(n)}</option>`).join("")}</select>`);
  if(canAnswer(m)){ acts.push(`<button class="btn sm pri" data-act="confirm" data-id="${esc(m.id)}">✓ Confirm</button>`); acts.push(`<button class="btn sm dng" data-act="dispute" data-id="${esc(m.id)}">Dispute</button>`); }
  if(canEnter(m)) acts.push(`<a data-act="edit" data-id="${esc(m.id)}">${e==="scheduled"?(m.draft?"Continue result":"Enter result"):e==="disputed"?"Enter corrected score":"Edit"}</a>`);
  if(adm&&(e==="pending"||e==="disputed")) acts.push(`<a data-act="official" data-id="${esc(m.id)}">Make official</a>`);
  if(adm&&(e==="official"||e==="auto")) acts.push(`<a data-act="reopen" data-id="${esc(m.id)}">Reopen</a>`);
  if(!canEnter(m)) acts.push(`<a data-act="check" data-id="${esc(m.id)}">Check result</a>`);
  if(m.updatedBy) acts.push(`<a data-act="hist" data-id="${esc(m.id)}">History</a>`);
  if(m.photoId) acts.push(`<a data-act="photo" data-id="${esc(m.photoId)}">Sheet photo</a>`);
  if(adm) acts.push(`<a data-act="delMatch" data-id="${esc(m.id)}">Delete</a>`);
  return `<div class="match ${e}"><div class="t">${esc(tname(m.home))}</div><div class="score ${done?"":"pend"}">${done?`${esc(m.hs)} – ${esc(m.as)}`:"vs"}</div><div class="t r">${esc(tname(m.away))}</div>
    <div class="meta">${m.table&&!canTbl?`<span class="chip ${tblCls(m.table)}">${esc(m.table)}</span>`:""}${done&&(m.hg!=null||m.ag!=null)?`<span>Goals ${esc(m.hg??"–")}–${esc(m.ag??"–")}</span>`:""}${statusLine(m)}</div>
    ${acts.length?`<div class="meta acts">${acts.join("")}</div>`:""}</div>`;
}
function attention(){
  const disp=st.matches.filter(m=>eff(m)==="disputed"), pend=st.matches.filter(m=>eff(m)==="pending");
  if(!st.requests.length&&!disp.length&&!pend.length) return "";
  return `<div class="card att"><h3>Needs your attention</h3>
   ${st.requests.length?`<p style="margin:4px 0"><b>${st.requests.length}</b> player${st.requests.length>1?"s":""} asking to join. <a data-act="tab" data-id="league" style="cursor:pointer;text-decoration:underline">Review</a></p>`:""}
   ${disp.length?`<p style="margin:8px 0 0"><b>${disp.length}</b> disputed:</p>${disp.map(m=>matchHtml(m,true)).join("")}`:""}
   ${pend.length?`<p style="margin:8px 0 0;font-size:14px;color:var(--mute)">${pend.length} result${pend.length>1?"s":""} waiting for the other team to confirm.</p>`:""}</div>`;
}
function resultsView(adm){
  const cr=curRot(), sel=st.rrot==null?String(cr):st.rrot;
  const top=`<div class="row" style="margin-bottom:12px"><button class="btn pri" data-act="scan">📷 Scan paper sheet</button>${adm||myTeam()?`<button class="btn" data-act="newMatch">+ Add result</button>`:""}${adm?`<button class="btn sm" data-act="schedule">Make schedule</button>`:""}</div>
   ${!adm&&!myTeam()?`<div class="banner">You can watch results, but the organizer needs to link you to your team before you can enter or confirm scores.</div>`:""}`;
  const tierSort=(a,b)=>{ const t=x=>tierOf(st.teams.find(y=>y.id===x.home)||{},rotOf(x))??9; return t(a)-t(b)||String(a.id).localeCompare(String(b.id)); };
  const byWeek={}; st.matches.forEach(m=>{ const k=m.week||"x"; (byWeek[k]=byWeek[k]||[]).push(m); });
  const today=new Date().toISOString().slice(0,10);
  let out="", shown=new Set();
  const entries=cal().length?cal():[...new Set(st.matches.map(m=>m.week).filter(Boolean))].sort((a,b)=>a-b).map(w=>({week:w,rotation:rotOfWeek(w),label:"Week "+w}));
  entries.forEach(c=>{
    if(sel!=="all"&&(!c.week||String(c.rotation)!==sel)) return;
    if(c.week){ shown.add(c.week); const ms=(byWeek[c.week]||[]).sort(tierSort);
      out+=`<div class="wk ${c.date===today?"now":""}" style="display:flex;justify-content:space-between;align-items:center;gap:8px"><span>${esc(c.label)}${c.date?" · "+esc(fmtDate(c.date)):""}</span>${ms.length?`<button class="btn sm" style="min-height:32px;padding:2px 10px;flex:none" data-act="xlsxWeek" data-id="${esc(c.week)}" aria-label="Export week ${esc(c.week)} to Excel">⬇ Excel</button>`:""}</div>${ms.map(m=>matchHtml(m,adm)).join("")||`<div class="empty" style="padding:10px">No matches scheduled.</div>`}`; }
    else out+=`<div class="night ${c.date<today?"past":""}"><b>${esc(fmtDate(c.date))}</b> · ${esc(c.label)}</div>`;
  });
  const extra=st.matches.filter(m=>!m.week||(sel==="all"&&!cal().some(c=>c.week===m.week)));
  if(sel==="all"&&extra.length) out+=`<div class="wk">Other matches</div>${extra.map(m=>matchHtml(m,adm)).join("")}`;
  return top+(adm?attention():"")+pills(sel,[...rotations().map(n=>[String(n),"Rotation "+n+(n===cr?" (now)":"")]),["all","Full calendar"]],"rrot")+`<div class="card">${out||`<div class="empty">Nothing here yet.</div>`}</div>`;
}

function teamsView(adm){
  const cr=curRot(), ts=[...st.teams].sort((a,b)=>(tierOf(a,cr)??9)-(tierOf(b,cr)??9)||a.name.localeCompare(b.name));
  const linked=tid=>Object.entries(st.league.teamOf||{}).filter(([,t])=>t===tid).map(([u])=>nick(u));
  return `${adm?`<div class="row" style="margin-bottom:12px"><button class="btn pri" data-act="team">+ Add team</button></div>`:""}
  <div class="card">${ts.length?ts.map(t=>{ const ln=linked(t.id); return `<div class="lg" ${adm?`data-act="team" data-id="${esc(t.id)}" role="button" tabindex="0"`:""}><div><b>${esc(t.name)}</b> <small class="chip">${tierOf(t,cr)!=null?"Tier "+esc(tierOf(t,cr)):"Not in rotation "+cr}</small><br><small style="color:var(--mute)">${esc((t.players||[]).filter(Boolean).join(" · ")||"Players not set")}</small>${ln.length?`<br><small>App accounts: ${esc(ln.join(", "))}</small>`:""}</div>${adm?`<span class="btn sm">Edit</span>`:""}</div>`; }).join(""):`<div class="empty">No teams yet.</div>`}</div>`;
}

const left=t=>{ const s=Math.max(0,Math.round((t-Date.now())/1000)); return `${Math.floor(s/60)}:${String(s%60).padStart(2,"0")}`; };
const teamSelect=(cls,uid,sel)=>`<select class="${cls}" data-id="${esc(uid)}" aria-label="Team"><option value="">No team</option>${[...st.teams].sort((a,b)=>a.name.localeCompare(b.name)).map(t=>`<option value="${esc(t.id)}" ${t.id===sel?"selected":""}>${esc(t.name)}</option>`).join("")}</select>`;
function settingsView(adm){
  const L=st.league, mem=L.members||[];
  const live=L.codeExpiresAt>Date.now();
  return `<div class="card"><h3>Invite players</h3>${adm?`<p style="margin:0 0 6px">Each code works for <b>10 minutes</b>. Players register, tap <b>Join a league</b> and enter it. You then approve each one and link them to their team. Old or shared codes stop working.</p>
   ${live?`<div class="code">${esc(L.code)}</div><p style="margin:2px 0 0;font-size:14px">Expires in <b id="codeLeft">${esc(left(L.codeExpiresAt))}</b></p>`:`<p style="margin:6px 0;font-size:15px"><b>No active code.</b> Tap New code when someone is ready to join.</p>`}
   <div class="row" style="margin-top:8px"><button class="btn sm pri" data-act="newCode">New code (10 min)</button>${live?`<button class="btn sm" data-act="copyCode">Copy invite</button>`:""}</div>`:`<p style="margin:0">To invite someone, ask the organizer for a code. Codes work for 10 minutes.</p>`}</div>
  ${adm?`<div class="card"><h3>Join requests (${st.requests.length})</h3>${st.requests.length?st.requests.map(r=>`<div class="req"><div><b>${esc(nick(r.uid))}</b> ${r.verified?`<span class="chip final">Email verified</span>`:`<span class="chip">Email not verified</span>`}<br><small style="color:var(--mute)">${esc(r.email||"")} · ${esc(fmtTime(r.at))}</small></div>
     ${(()=>{ const g=teamsFor(nick(r.uid)); return g.length>1?`<small style="color:var(--bad)">This name is on ${g.length} teams: ${esc(g.map(tname).join(", "))}. Pick the right one.</small>`:g.length?`<small class="okm">Found on ${esc(tname(g[0]))}</small>`:""; })()}
     <div class="row" style="margin-top:6px">${teamSelect("reqTeam",r.uid,teamsFor(nick(r.uid)).length===1?teamsFor(nick(r.uid))[0]:"")}<button class="btn sm pri" data-act="approve" data-id="${esc(r.uid)}">Approve</button><button class="btn sm dng" data-act="decline" data-id="${esc(r.uid)}">Decline</button></div></div>`).join(""):`<div class="empty" style="padding:10px">No one waiting.</div>`}</div>`:""}
  ${adm&&!st.teams.length?`<div class="card"><h3>Load Winter League 26/27</h3><p style="font-size:14px;margin-top:0">Adds the 14 teams and players, the season calendar, the totals from weeks 1–6 (rotations 1 and 2), the tiers, and the rotation 3 schedule (weeks 7–9).</p><button class="btn pri" data-act="importWinter">Load the data</button></div>`:""}
  ${adm?`<form class="card" id="specF"><h3>Specialty game rules</h3><p style="font-size:14px;margin-top:0">Write or paste the rules for each specialty game. Players see them here and inside the score sheet. You can change them any time.</p>
   ${SPEC_TYPES.map(([c,n],k)=>`<label for="sr_${c}">${k+1}. ${esc(n)}</label><textarea id="sr_${c}" class="rta" data-c="${c}" rows="4" maxlength="4000" placeholder="Rules for ${esc(n)}…">${esc(L.specRules?.[c]||"")}</textarea>`).join("")}
   <p><button class="btn pri">Save rules</button></p></form>`:`<div class="card"><h3>Specialty game rules</h3>${specRulesHtml()||`<div class="empty" style="padding:10px">The organizer hasn't added rules yet.</div>`}</div>`}
  <div class="card"><h3>Members (${mem.length})</h3>${mem.map(u=>`<div class="req"><div><b>${esc(nick(u))}</b> <small style="color:var(--mute)">${u===L.ownerUid?"Organizer":(L.admins||[]).includes(u)?"Co-organizer":"Player"}</small>${!adm?`<br><small>${L.teamOf?.[u]?esc(tname(L.teamOf[u])):"No team"}</small>`:""}</div>
   ${adm?`<div class="row" style="margin-top:6px">${teamSelect("memTeam",u,L.teamOf?.[u]||"")}${u!==L.ownerUid&&u!==me.uid?`<button class="btn sm" data-act="admin" data-id="${esc(u)}">${(L.admins||[]).includes(u)?"Remove co-org":"Make co-org"}</button><button class="btn sm dng" data-act="kick" data-id="${esc(u)}">Remove</button>`:""}</div>`:""}</div>`).join("")}</div>
  ${adm?`<form class="card" id="setF"><h3>League settings</h3><label for="sn">League name</label><input id="sn" value="${esc(L.name)}" maxlength="60" required>
   <div class="row"><div class="grow"><label for="pw1">Win pts</label><input id="pw1" type="number" min="0" max="10" value="${L.ptsWin}"></div><div class="grow"><label for="pd1">Tie pts</label><input id="pd1" type="number" min="0" max="10" value="${L.ptsDraw}"></div><div class="grow"><label for="pl1">Loss pts</label><input id="pl1" type="number" min="0" max="10" value="${L.ptsLoss}"></div></div>
   <p><button class="btn pri">Save settings</button></p></form>
   <form class="card" id="calF"><h3>Calendar</h3><p style="font-size:14px;margin-top:0">One night per line: <b>date - description</b>. Write “Week 8” for league nights and “Rotation 4 starts” where a rotation begins. Lines starting with ~~ are skipped.</p>
   <textarea id="calT" rows="12" style="width:100%;font:15px/1.4 Barlow,sans-serif;padding:10px;border:1px solid var(--line);border-radius:10px;background:var(--bg);color:var(--ink)">${esc(calToText(L.calendar))}</textarea>
   <p><button class="btn pri">Save calendar</button></p></form>`:`<div class="card"><h3>Calendar</h3>${cal().map(c=>`<div class="night"><b>${esc(fmtDate(c.date))}</b> · ${esc(c.label)}</div>`).join("")||`<div class="empty">No calendar yet.</div>`}</div>`}`;
}

/* ---------- dialogs ---------- */
const dlg=$("#dlg"); const open=h=>{ $("#dlgBody").innerHTML=h; if(!dlg.open) dlg.showModal(); }; const close=()=>dlg.close();
const teamOpts=(sel,only)=>[...st.teams].filter(t=>!only||only.includes(t.id)).sort((a,b)=>a.name.localeCompare(b.name)).map(t=>`<option value="${esc(t.id)}" ${t.id===sel?"selected":""}>${esc(t.name)}</option>`).join("");

function editMatch(m){
  const adm=isAdmin(), t=myTeam();
  if(st.teams.length<2) return toast("Add at least two teams first.");
  if(!adm&&!t) return toast("The organizer needs to link you to your team first.");
  const isNew=!m; m=m||{home:adm?st.teams[0]?.id:t,away:st.teams.find(x=>x.id!==(adm?st.teams[0]?.id:t))?.id};
  const fixed=!isNew&&!adm;
  open(`<form id="mF" data-id="${esc(m.id||"")}"><h3>${isNew?"Add result":"Enter result"}</h3>
   ${m.week?`<p style="margin:0;color:var(--mute)">Week ${esc(m.week)}${m.date?" · "+esc(fmtDate(m.date)):""}</p>`:`<label for="mw">Week (optional)</label><input id="mw" type="number" min="1" max="99" inputmode="numeric">`}
   <div class="two"><div><label for="mh">Team 1</label><select id="mh" ${fixed||(!adm&&isNew)?"disabled":""}>${teamOpts(m.home)}</select></div><div><label for="ma">Team 2</label><select id="ma" ${fixed?"disabled":""}>${teamOpts(m.away)}</select></div></div>
   <div class="two"><div><label for="ms1">Team 1 points</label><input id="ms1" type="number" inputmode="numeric" min="0" max="99" value="${esc(m.hs??"")}" required></div><div><label for="ms2">Team 2 points</label><input id="ms2" type="number" inputmode="numeric" min="0" max="99" value="${esc(m.as??"")}" required></div></div>
   <div class="two"><div><label for="mg1">Team 1 goals</label><input id="mg1" type="number" inputmode="numeric" min="0" max="999" value="${esc(m.hg??"")}"></div><div><label for="mg2">Team 2 goals</label><input id="mg2" type="number" inputmode="numeric" min="0" max="999" value="${esc(m.ag??"")}"></div></div>
   <p style="font-size:14px;color:var(--mute)">${adm?"As organizer, your result is official right away.":"The other team must confirm this score before it counts (or it confirms itself after 48 hours)."} Saved under <b>${esc(me.nickname)}</b>.</p>
   <div class="err" id="merr"></div><div class="row"><button class="btn pri">Save result</button><button type="button" class="btn" data-act="close">Cancel</button></div></form>`);
}
const enterPatch=(hs,as,hg,ag)=>{ const adm=isAdmin(); const p={hs,as,hg,ag,enteredBy:me.uid,enteredTeam:myTeam()||"organizer",enteredAt:NOW,disputedBy:null,disputeNote:null};
  return adm?{...p,status:"official",confirmedBy:me.uid,confirmedAt:NOW}:{...p,status:"pending",confirmedBy:null,confirmedAt:null}; };
async function showHist(mid){
  open(`<h3>Change history</h3><div id="hl" class="empty">Loading…</div><p><button class="btn" data-act="close">Close</button></p>`);
  const h=await store.history(st.lid,mid); await ensureProfiles(h.map(x=>x.by));
  const lbl={confirm:"confirmed",dispute:"disputed",official:"made official",reopen:"reopened",scan:"entered from sheet photo",manual:"entered"};
  $("#hl").outerHTML=h.length?h.map(x=>`<div class="hist"><b>${esc(nick(x.by))}</b> ${esc(lbl[x.source]||x.source)} · ${esc(fmtTime(x.at))}${x.note?`<br>“${esc(x.note)}”`:""}<br>${x.before&&x.before.hs!=null&&(x.before.hs!==x.after.hs||x.before.as!==x.after.as)?`${esc(x.before.hs)}–${esc(x.before.as)} → `:""}<b>${esc(x.after.hs??"")}–${esc(x.after.as??"")}</b>${x.after.hg!=null?` (goals ${esc(x.after.hg)}–${esc(x.after.ag)})`:""} · ${esc(x.after.status)}</div>`).join(""):`<div class="empty">No changes yet.</div>`;
}
function editTeam(t){
  t=t||{name:"",players:["","",""],tiers:{},bonus:0}; const p=[...(t.players||[]),"","",""].slice(0,Math.max(3,(t.players||[]).length));
  const rs=rotations().length?rotations():[1];
  open(`<form id="tF" data-id="${esc(t.id||"")}"><h3>${t.id?"Edit team":"Add team"}</h3><label for="tn">Team name</label><input id="tn" maxlength="40" value="${esc(t.name)}" required>
   ${p.map((x,i)=>`<label for="tp${i}">Player ${i+1}</label><input class="tpl" id="tp${i}" maxlength="40" value="${esc(x)}">`).join("")}
   <label>Tier in each rotation</label><div class="row">${rs.map(r=>`<div style="width:84px"><small>Rot. ${r}</small><select class="trt" data-r="${r}"><option value="">–</option>${[1,2,3,4].map(n=>`<option ${tierOf(t,r)===n?"selected":""}>${n}</option>`).join("")}</select></div>`).join("")}</div>
   <label for="tb">Tier bonus (league points)</label><input id="tb" type="number" min="-20" max="20" value="${esc(t.bonus||0)}">
   <div class="row" style="margin-top:14px"><button class="btn pri">Save</button><button type="button" class="btn" data-act="close">Cancel</button>${t.id?`<button type="button" class="btn dng" data-act="delTeam" data-id="${esc(t.id)}">Delete</button>`:""}</div></form>`);
}
function scheduleDlg(){
  const rs=rotations(), cr=curRot();
  open(`<form id="schF"><h3>Make rotation schedule</h3><p style="font-size:14px;margin-top:0">Every team plays each team in its tier once, spread over that rotation's weeks from the calendar. Set each team's tier first (Teams tab).</p>
   <label for="sr">Rotation</label><select id="sr">${rs.map(r=>`<option ${r===cr+1?"selected":""}>${r}</option>`).join("")}</select>
   <div class="err" id="scherr"></div><div class="row" style="margin-top:12px"><button class="btn pri">Create schedule</button><button type="button" class="btn" data-act="close">Cancel</button></div></form>`);
}
function rotationSchedule(r){
  const weeks=cal().filter(c=>c.week&&c.rotation===r);
  if(!weeks.length) throw Error("That rotation has no weeks in the calendar.");
  const tiers={}; st.teams.forEach(t=>{ const x=tierOf(t,r); if(x!=null) (tiers[x]=tiers[x]||[]).push(t.id); });
  if(!Object.keys(tiers).length) throw Error(`No team has a tier for rotation ${r} yet (Teams tab).`);
  const out=[]; Object.values(tiers).forEach(ids=>roundRobin(ids,weeks[0].date).forEach(m=>{ const wk=weeks[(m.week-1)%weeks.length]; out.push({home:m.home,away:m.away,week:wk.week,date:wk.date,rotation:r}); }));
  return out;
}
/* ---------- league-night score sheet ---------- */
// Layout follows the paper sheet. Pairings: specialty T1 P1-P2-P3 vs T2 P2-P3-P1; singles P1-P1 etc.
const SPEC_OPP=[1,2,0];
// specialty games: code stored in results -> name shown
const SPEC_TYPES=[["GW","Goalie War"],["5BW","5-Bar Pass"],["FSO","Forward Shootout"]];
const specName=c=>(SPEC_TYPES.find(x=>x[0]===c)||[c,c])[1];
const specRulesHtml=()=>{ const R=st.league?.specRules||{}; const any=SPEC_TYPES.some(([c])=>R[c]);
  return any?SPEC_TYPES.filter(([c])=>R[c]).map(([c,n])=>`<div class="rule"><b>${esc(n)}</b><div class="rtxt">${esc(R[c])}</div></div>`).join(""):""; };
const DBL={a:{t1:[[0,2],[0,1],[1,2]],t2:[[0,1],[0,2],[1,2]]}, b:{t1:[[0,1],[1,2],[0,2]],t2:[[1,2],[0,1],[0,2]]}};
// which side starts with the ball (the darker boxes on the paper): 1 = Team 1, 2 = Team 2
const SERVE={rd:2, sg:[1,2,1], da:1, db:2};
const BALL=`<svg class="ball" viewBox="0 0 20 20" aria-label="starts with the ball" role="img"><circle cx="10" cy="10" r="8.5" fill="#fff" stroke="#111" stroke-width="1.4"/><circle cx="7" cy="7" r="2.2" fill="#f2b51c"/><path d="M4 13 Q10 17 16 12" fill="none" stroke="#111" stroke-width="1"/></svg>`;
const emptySheet=()=>({t1:null,t2:null,l1:["","",""],l2:["","",""],spec:[0,1,2].map(()=>({type:"GW",g1:null,g2:null})),rd:{g1:null,g2:null},sg:[0,1,2].map(()=>({g1:null,g2:null})),rb:{g1:null,g2:null},da:[0,1,2].map(()=>({g1:null,g2:null})),db:[0,1,2].map(()=>({g1:null,g2:null}))});
const has=v=>v!==null&&v!==undefined&&v!=="";
function calcSheet(s){
  const r={p1:0,p2:0,g1:0,g2:0,missing:0};
  const game=(x,pts=true)=>{ if(!has(x.g1)||!has(x.g2)){ r.missing++; return 0; } r.g1+=+x.g1; r.g2+=+x.g2; if(!pts) return +x.g1>+x.g2?1:+x.g1<+x.g2?2:0; if(+x.g1>+x.g2) r.p1++; else if(+x.g2>+x.g1) r.p2++; return 0; };
  s.spec.forEach(x=>game(x)); game(s.rd); s.sg.forEach(x=>game(x)); game(s.rb);
  for(const row of [s.da,s.db]){ let w1=0,w2=0; row.forEach(x=>{ const w=game(x,false); if(w===1) w1++; if(w===2) w2++; }); const dp=w=>w>=2?w:0; r.p1+=dp(w1); r.p2+=dp(w2); }
  return r;
}
function sheetForm(m,pre){
  const adm=isAdmin(), t=myTeam(), view=!!pre?.view;
  const useDraft=m?.draft&&(!m.sheet||(m.draftAt||0)>(m.enteredAt||0)||eff(m)==="disputed");
  const local=!view&&!pre?.sheet?localDraft(m):null;
  const s=JSON.parse(JSON.stringify(pre?.sheet||(useDraft?m.draft:null)||local||m?.sheet||emptySheet()));
  if(!s.t1){ s.t1=m?.home||(adm?st.teams[0]?.id:t); s.t2=m?.away||st.teams.find(x=>x.id!==s.t1)?.id; }
  const roster=id=>(st.teams.find(x=>x.id===id)?.players||[]);
  const fit=(id,a)=>a.map(n=>{ const k=norm(n); if(!k) return n; return roster(id).find(p=>norm(p)===k)||roster(id).find(p=>norm(p).startsWith(k)||k.startsWith(norm(p)))||n; });
  s.l1=fit(s.t1,s.l1); s.l2=fit(s.t2,s.l2);
  if(!pre?.keep&&!s.l1.some(Boolean)) s.l1=[0,1,2].map(i=>roster(s.t1)[i]||""); if(!pre?.keep&&!s.l2.some(Boolean)) s.l2=[0,1,2].map(i=>roster(s.t2)[i]||"");
  const v=x=>esc(has(x)?x:""), lock=(!!m&&!adm)||view;
  const gi=(k,val,serve)=>`<input class="gi${serve?" srv":""}" data-k="${k}" type="number" inputmode="numeric" min="0" max="20" value="${v(val)}" aria-label="goals">`;
  const nm=(side,i)=>`<span class="pn" data-p="${side}.${i}"></span>`;
  const pair=(side,pr)=>`<span class="pn" data-p="${side}.${pr[0]}"></span> &amp; <span class="pn" data-p="${side}.${pr[1]}"></span>`;
  const ds=`<button type="button" class="dsave" data-act="saveDraft" aria-label="Save this game">💾</button>`;
  const row=(label,k,x,srv)=>`<div class="sg-row"><div class="sg-l">${srv===1?BALL:""}${label}</div>${gi(k+".g1",x.g1,srv===1)}<span class="sg-vs">–</span>${gi(k+".g2",x.g2,srv===2)}<div class="sg-r">${srv===2?BALL:""}</div>${ds}</div>`;
  open(`<form id="shF" class="${view?"view":""}" data-id="${esc(m?.id||"")}" data-pre="${pre?.written?1:""}"><h3>${view?`Check result: ${esc(tname(s.t1))} vs ${esc(tname(s.t2))}`:pre?.written?"Check the scanned sheet":"Score sheet"}</h3>
   ${view&&!m?.sheet&&!m?.draft?`<div class="banner">${m?.hs!=null?`Only the totals were entered: ${esc(m.hs)}–${esc(m.as)} points${m.hg!=null?`, ${esc(m.hg)}–${esc(m.ag)} goals`:""}.`:"No result entered yet."}</div>`:view&&useDraft?`<div class="banner">Still being filled in. This is what's saved so far.</div>`:""}
   ${!view?`<p style="font-size:13px;color:var(--mute);margin:0 0 6px">Tap 💾 after each game to save it so far. Nothing counts until you tap <b>Save result</b> at the bottom.</p>`:""}
   ${pre?.warn?`<div class="banner">${esc(pre.warn)}</div>`:""}
   ${m?.week?`<p style="margin:0;color:var(--mute)">Week ${esc(m.week)}${m.date?" · "+esc(fmtDate(m.date)):""}</p>`:`<label for="shw">Week (optional)</label><input id="shw" type="number" min="1" max="99" inputmode="numeric" value="${v(pre?.week)}">`}
   <div class="two" style="margin-top:8px"><div><label>Team 1</label><select id="sht1" ${lock?"disabled":""}>${teamOpts(s.t1)}</select></div><div><label>Team 2</label><select id="sht2" ${lock?"disabled":""}>${teamOpts(s.t2)}</select></div></div>
   ${!lock?`<p style="margin:4px 0 0"><a class="lnk" data-act="swapSides">Swap Team 1 / Team 2</a> if the paper has them the other way round.</p>`:""}
   <div class="two">${[1,2].map(sd=>`<div>${[0,1,2].map(i=>`<label for="l${sd}${i}">Player ${i+1}</label><div class="psel"><select id="l${sd}${i}" class="lp" data-k="l${sd}.${i}" data-prev="${v(s["l"+sd][i])}">${playerOpts(roster(s["t"+sd]),s["l"+sd][i])}</select><button type="button" class="pen" data-act="subName" data-id="l${sd}${i}" aria-label="Write a different name (sub)">✏️</button></div>`).join("")}</div>`).join("")}</div>
   <p style="font-size:13px;color:var(--mute);margin:8px 0 0">Type the goals of each game; points are worked out for you. ${BALL} and the darker box = team that starts with the ball.</p>
   <div class="sg-h">Specialty: Goalie War, 5-Bar Pass or Forward Shootout <small>coin flip decides game, loser serves</small></div>
   ${specRulesHtml()?`<details class="rules"><summary>Specialty game rules</summary>${specRulesHtml()}</details>`:adm?`<p style="font-size:13px;color:var(--mute);margin:2px 0">Tip: add the specialty game rules in the League tab.</p>`:""}
   ${s.spec.map((x,i)=>`<div class="sg-row"><div class="sg-l">${nm(1,i)} v ${nm(2,SPEC_OPP[i])} <select class="spsel" data-k="spec.${i}.type" aria-label="Specialty game">${SPEC_TYPES.map(([c,n],k)=>`<option value="${c}" ${x.type===c?"selected":""}>${k+1}. ${n}</option>`).join("")}</select></div>${gi(`spec.${i}.g1`,x.g1)}<span class="sg-vs">–</span>${gi(`spec.${i}.g2`,x.g2)}<div class="sg-r"></div>${ds}</div>`).join("")}
   <div class="sg-h">Roto Doubles</div>${row("Team game","rd",s.rd,SERVE.rd)}
   <div class="sg-h">Singles</div>${s.sg.map((x,i)=>row(`${nm(1,i)} v ${nm(2,i)}`,`sg.${i}`,x,SERVE.sg[i])).join("")}
   <div class="sg-h">Roto 2 Ball Rollerball <small>win by 2 up to 9, in/out goals don't count</small></div>${row("Team game","rb",s.rb,0)}
   <div class="sg-h">Doubles <small>3 wins = 3 pts, 2 = 2, 1 or 0 = 0</small></div>
   ${["a","b"].map(k=>`<div class="sg-sub">Set ${k.toUpperCase()}</div>${s["d"+k].map((x,i)=>row(`${pair(1,DBL[k].t1[i])} v ${pair(2,DBL[k].t2[i])}`,`d${k}.${i}`,x,SERVE["d"+k])).join("")}`).join("")}
   <div class="sg-tot" id="shTot"></div>
   ${pre?.written?`<p id="shCheck" style="font-size:14px"></p>`:""}
   <p class="vhide" style="font-size:14px;color:var(--mute)">${adm?"As organizer, your result is official right away.":"The other team must confirm before it counts (or it confirms itself after 48 hours)."} Saved under <b>${esc(me.nickname)}</b>. <a class="lnk" data-act="quickEntry" data-id="${esc(m?.id||"")}">Enter totals only instead</a></p>
   <div class="err" id="sherr"></div><div class="row"><button class="btn pri">Save result</button><button type="button" class="btn" data-act="close">Cancel</button></div>
   <div class="row" style="margin-top:10px"><button type="button" class="btn sm" data-act="xlsx">⬇ Export to Excel</button><button type="button" class="btn sm dng vhide" data-act="resetSheet">Reset all scores</button></div></form>`);
  shState={sheet:s,written:pre?.written||null,photo:pre?.photo||null,m,pre,view};
  if(view) document.querySelectorAll("#shF input,#shF select").forEach(x=>x.disabled=true);
  sheetLive();
}
let shState=null;
const dKey=m=>`ofm.draft.${st.lid}.${m?.id||"new"}`;
const localDraft=m=>{ try{ const x=JSON.parse(localStorage.getItem(dKey(m))); return x&&x.sheet&&(!m?.enteredAt||x.at>m.enteredAt)?x.sheet:null; }catch{ return null; } };
const keepLocal=sh=>{ try{ localStorage.setItem(dKey(shState.m),JSON.stringify({at:Date.now(),sheet:sh})); }catch{} };
const playerOpts=(ro,cur)=>{ const names=[...ro.filter(Boolean)]; if(cur&&!names.includes(cur)) names.push(cur);
  return `<option value="">– Player –</option><option value="__sub__">➕ Sub (type a name for tonight)</option>`+names.map(n=>`<option value="${esc(n)}" ${n===cur?"selected":""}>${esc(n)}${ro.includes(n)?"":" (sub)"}</option>`).join(""); };
function readSheetForm(){
  const s=JSON.parse(JSON.stringify(shState.sheet));
  document.querySelectorAll("#shF [data-k]").forEach(el=>{ const p=el.dataset.k.split("."); let o=s; for(let i=0;i<p.length-1;i++) o=o[p[i]]; const k=p[p.length-1]; o[k]=el.classList.contains("gi")?(el.value===""?null:+el.value):el.value.trim(); });
  s.t1=$("#sht1").value; s.t2=$("#sht2").value; return s;
}
function sheetLive(){
  if(!$("#shF")) return; const s=readSheetForm(), r=calcSheet(s); if(!shState.view) keepLocal(s);
  document.querySelectorAll("#shF .pn").forEach(el=>{ const [sd,i]=el.dataset.p.split("."); el.textContent=s["l"+sd][+i]||("P"+(+i+1)); });
  $("#shTot").innerHTML=`<div><b>${esc(tname(s.t1))}</b><span class="num">${r.p1}</span><small>points · ${r.g1} goals</small></div><div><b>${esc(tname(s.t2))}</b><span class="num">${r.p2}</span><small>points · ${r.g2} goals</small></div>${r.missing?`<p>${r.missing} game${r.missing>1?"s":""} still empty</p>`:""}`;
  const w=shState.written, c=$("#shCheck");
  if(c&&w){ const ok=(w.points?.[0]==null||w.points[0]===r.p1)&&(w.points?.[1]==null||w.points[1]===r.p2)&&(w.goals?.[0]==null||w.goals[0]===r.g1)&&(w.goals?.[1]==null||w.goals[1]===r.g2);
    c.innerHTML=ok?`<span class="okm">✓ Matches the totals written on the sheet (${esc(w.points?.[0]??"?")}–${esc(w.points?.[1]??"?")} points).</span>`:`<span class="err">The sheet's own totals say ${esc(w.points?.[0]??"?")}–${esc(w.points?.[1]??"?")} points, ${esc(w.goals?.[0]??"?")}–${esc(w.goals?.[1]??"?")} goals. Check the games above.</span>`; }
}

/* ---------- Excel export (small built-in .xlsx writer, no download needed) ---------- */
const CRC=(()=>{ const t=new Uint32Array(256); for(let n=0;n<256;n++){ let c=n; for(let k=0;k<8;k++) c=c&1?0xEDB88320^(c>>>1):c>>>1; t[n]=c>>>0; } return t; })();
const crc32=b=>{ let c=0xFFFFFFFF; for(let i=0;i<b.length;i++) c=CRC[(c^b[i])&255]^(c>>>8); return (c^0xFFFFFFFF)>>>0; };
function zip(files){ const enc=new TextEncoder(), parts=[], cen=[]; let off=0;
  for(const [name,txt] of files){ const n=enc.encode(name), d=enc.encode(txt), c=crc32(d);
    const h=new DataView(new ArrayBuffer(30)); h.setUint32(0,0x04034b50,true); h.setUint16(4,20,true); h.setUint32(14,c,true); h.setUint32(18,d.length,true); h.setUint32(22,d.length,true); h.setUint16(26,n.length,true);
    parts.push(new Uint8Array(h.buffer),n,d);
    const e=new DataView(new ArrayBuffer(46)); e.setUint32(0,0x02014b50,true); e.setUint16(4,20,true); e.setUint16(6,20,true); e.setUint32(16,c,true); e.setUint32(20,d.length,true); e.setUint32(24,d.length,true); e.setUint16(28,n.length,true); e.setUint32(42,off,true);
    cen.push(new Uint8Array(e.buffer),n); off+=30+n.length+d.length; }
  const cs=cen.reduce((a,x)=>a+x.length,0), end=new DataView(new ArrayBuffer(22)); end.setUint32(0,0x06054b50,true); end.setUint16(8,files.length,true); end.setUint16(10,files.length,true); end.setUint32(12,cs,true); end.setUint32(16,off,true);
  return new Blob([...parts,...cen,new Uint8Array(end.buffer)],{type:"application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"}); }
function xlsxBlob(rows,sheetName){
  const x=v=>String(v).replace(/[&<>"]/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c])), col=i=>String.fromCharCode(65+i);
  const data=rows.map((r,ri)=>`<row r="${ri+1}">${r.map((v,ci)=>v==null||v===""?"":typeof v==="number"?`<c r="${col(ci)}${ri+1}"><v>${v}</v></c>`:`<c r="${col(ci)}${ri+1}" t="inlineStr"${ri===0||String(v).startsWith("TOTAL")?' s="1"':""}><is><t>${x(v)}</t></is></c>`).join("")}</row>`).join("");
  return zip([["[Content_Types].xml",`<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/></Types>`],
    ["_rels/.rels",`<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>`],
    ["xl/workbook.xml",`<?xml version="1.0" encoding="UTF-8" standalone="yes"?><workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets><sheet name="${x(sheetName.slice(0,31))}" sheetId="1" r:id="rId1"/></sheets></workbook>`],
    ["xl/_rels/workbook.xml.rels",`<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/><Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>`],
    ["xl/styles.xml",`<?xml version="1.0" encoding="UTF-8" standalone="yes"?><styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><fonts count="2"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="11"/><name val="Calibri"/></font></fonts><fills count="2"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill></fills><borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="2"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/><xf numFmtId="0" fontId="1" fillId="0" borderId="0" xfId="0" applyFont="1"/></cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>`],
    ["xl/worksheets/sheet1.xml",`<?xml version="1.0" encoding="UTF-8" standalone="yes"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><cols><col min="1" max="1" width="30" customWidth="1"/><col min="2" max="2" width="22" customWidth="1"/><col min="3" max="4" width="10" customWidth="1"/><col min="5" max="6" width="22" customWidth="1"/></cols><sheetData>${data}</sheetData></worksheet>`]]); }
// rows for one score sheet (header, every game, totals)
function gameRows(s){
  const r=calcSheet(s), n1=tname(s.t1), n2=tname(s.t2);
  const P=(sd,i)=>s["l"+sd][i]||"P"+(i+1), win=x=>!has(x.g1)||!has(x.g2)?"":+x.g1>+x.g2?n1:+x.g2>+x.g1?n2:"Tie";
  const g=x=>[has(x.g1)?+x.g1:"",has(x.g2)?+x.g2:""];
  const rows=[["Game",n1,"Goals","Goals",n2,"Won by"]];
  s.spec.forEach((x,i)=>rows.push([`Specialty ${i+1}: ${specName(x.type)}`,P(1,i),...g(x),P(2,SPEC_OPP[i]),win(x)]));
  rows.push(["Roto Doubles","Team",...g(s.rd),"Team",win(s.rd)]);
  s.sg.forEach((x,i)=>rows.push([`Singles ${i+1}`,P(1,i),...g(x),P(2,i),win(x)]));
  rows.push(["Roto 2 Ball Rollerball","Team",...g(s.rb),"Team",win(s.rb)]);
  ["a","b"].forEach(k=>s["d"+k].forEach((x,i)=>rows.push([`Doubles set ${k.toUpperCase()} game ${i+1}`,DBL[k].t1[i].map(j=>P(1,j)).join(" & "),...g(x),DBL[k].t2[i].map(j=>P(2,j)).join(" & "),win(x)])));
  rows.push(["TOTAL points",n1,r.p1,r.p2,n2,r.p1>r.p2?n1:r.p2>r.p1?n2:"Tie"],["TOTAL goals",n1,r.g1,r.g2,n2,""]);
  return rows;
}
const statusTxt=m=>eff(m)==="scheduled"&&m.draft?"In progress":({scheduled:"Not played",pending:"Waiting for confirmation",disputed:"Disputed",official:"Official",auto:"Official (auto)"}[eff(m)]||eff(m));
function saveXlsx(rows,name){ name=name.replace(/[^\w-]+/g,"_");
  const a=document.createElement("a"); a.href=URL.createObjectURL(xlsxBlob(rows,name)); a.download=name+".xlsx"; document.body.appendChild(a); a.click(); setTimeout(()=>{ URL.revokeObjectURL(a.href); a.remove(); },1000);
  toast("Excel file saved to Downloads"); }
function exportSheet(){
  const s=readSheetForm(), m=shState.m;
  const rows=[...gameRows(s),[],["League",st.league?.name||""],["Week",m?.week??""],["Date",m?.date?fmtDate(m.date):""],["Table",m?.table||""],["Status",m?statusTxt(m):"New"],["Exported",fmtTime(Date.now())]];
  saveXlsx(rows,`${m?.week?"Week"+m.week+"_":""}${tname(s.t1)}_vs_${tname(s.t2)}`);
}
function exportWeek(w){
  const c=cal().find(x=>x.week===+w), ms=st.matches.filter(m=>m.week===+w);
  if(!ms.length) return toast("No games this week.");
  const rows=[[`${st.league?.name||""} · Week ${w}${c?.date?" · "+fmtDate(c.date):""}`],["Team 1","Points","Points","Team 2","Goals","Status","Table"]];
  ms.forEach(m=>rows.push([tname(m.home),m.hs??"",m.as??"",tname(m.away),m.hg!=null?`${m.hg}-${m.ag}`:"",statusTxt(m),m.table||""]));
  ms.forEach(m=>{ const sh=m.sheet||m.draft; if(!sh) return; rows.push([],[`${tname(m.home)} vs ${tname(m.away)}${m.sheet?"":" (in progress)"}`],...gameRows(sh)); });
  rows.push([],["Exported",fmtTime(Date.now())]);
  saveXlsx(rows,`Week${w}_${st.league?.name||"league"}`);
}

/* ---------- individual stats ---------- */
function playerStats(rot){
  const P={}, key=n=>String(n||"").trim().toLowerCase();
  const get=(n,team)=>{ const k=key(n); if(!k) return null; return P[k]=P[k]||{name:n.trim(),teams:new Set(),sw:0,sl:0,pw:0,pl:0,dw:0,dl:0,gf:0,ga:0,types:{}}; };
  const rec=(p,cat,won,gf,ga,team,type)=>{ if(!p) return; p.teams.add(team); p[cat+(won?"w":"l")]++; p.gf+=gf; p.ga+=ga; if(type){ const t=p.types[type]=p.types[type]||{w:0,l:0}; t[won?"w":"l"]++; } };
  st.matches.filter(m=>m.sheet&&counted(m)&&(!rot||rotOf(m)===+rot)).forEach(m=>{ const s=m.sheet, n1=tname(s.t1), n2=tname(s.t2);
    const g=(x,f)=>{ if(!has(x.g1)||!has(x.g2)||+x.g1===+x.g2) return; f(+x.g1>+x.g2,+x.g1,+x.g2); };
    s.sg.forEach((x,i)=>g(x,(w,a,b)=>{ rec(get(s.l1[i]),"s",w,a,b,n1); rec(get(s.l2[i]),"s",!w,b,a,n2); }));
    s.spec.forEach((x,i)=>g(x,(w,a,b)=>{ rec(get(s.l1[i]),"p",w,a,b,n1,x.type); rec(get(s.l2[SPEC_OPP[i]]),"p",!w,b,a,n2,x.type); }));
    for(const k of ["a","b"]) s["d"+k].forEach((x,i)=>g(x,(w,a,b)=>{ DBL[k].t1[i].forEach(j=>rec(get(s.l1[j]),"d",w,a,b,n1)); DBL[k].t2[i].forEach(j=>rec(get(s.l2[j]),"d",!w,b,a,n2)); }));
  });
  return Object.values(P).map(p=>{ const w=p.sw+p.pw+p.dw, l=p.sl+p.pl+p.dl; return {...p,teams:[...p.teams].join(", "),w,l,pct:w+l?w/(w+l):0}; }).sort((a,b)=>b.pct-a.pct||b.w-a.w||(b.gf-b.ga)-(a.gf-a.ga)||a.name.localeCompare(b.name));
}
function playersView(){
  const rot=st.prot==null?"":st.prot, cr=curRot(), r=playerStats(rot?+rot:0);
  const wl=(w,l)=>w+l?`${w}–${l}`:"–";
  return pills(rot,[["","Season"],...rotations().map(n=>[n,"Rotation "+n+(n===cr?" (now)":"")])],"prot")+
  `<div class="card scroll">${r.length?`<table class="ptab"><thead><tr><th>#</th><th>Player</th><th>Win %</th><th>Singles</th><th>Specialty</th><th>Doubles</th><th class="hm">Goals</th><th>+/-</th></tr></thead><tbody>
   ${r.map((p,i)=>`<tr class="${i===0?"lead":""}"><td class="num">${i+1}</td><td><b>${esc(p.name)}</b><br><small style="color:var(--mute)">${esc(p.teams)}${Object.keys(p.types).length?" · "+esc(Object.entries(p.types).map(([t,x])=>`${specName(t)} ${x.w}–${x.l}`).join(", ")):""}</small></td><td class="num pts">${Math.round(p.pct*100)}%</td><td class="num">${wl(p.sw,p.sl)}</td><td class="num">${wl(p.pw,p.pl)}</td><td class="num">${wl(p.dw,p.dl)}</td><td class="num hm">${p.gf}–${p.ga}</td><td class="num">${p.gf-p.ga>0?"+":""}${p.gf-p.ga}</td></tr>`).join("")}</tbody></table>
   <p style="font-size:13px;color:var(--mute);margin:10px 0 0">Wins–losses per game, from official results entered with the full score sheet. Roto doubles and rollerball are team games and count only for the team. Subs show under their own name.</p>`:`<div class="empty">No player stats yet. They appear when results are entered (or scanned) with the full score sheet.</div>`}</div>`;
}

let scan=null;
function scanDlg(){
  scan={photo:null,rows:[]};
  open(`<h3>Scan paper score sheet</h3><p style="font-size:14px;margin-top:0">Take a photo of the sheet (or pick one from your gallery). One photo per sheet. The app fills in the score sheet for you, you check it, then save.${isAdmin()?"":" You can only save your own team's games; the other team confirms them."}</p>
  <label for="sf">Photo</label><input id="sf" type="file" accept="image/*">
  <div id="sOut"></div><div class="err" id="serr"></div>
  <div class="row" style="margin-top:12px"><button class="btn pri" id="sRead" data-act="readScan" disabled>Read sheet</button><button class="btn" data-act="close">Cancel</button></div>`);
}
function scanRows(notes){
  const n=v=>esc(v??"");
  $("#sOut").innerHTML=`${notes?`<p style="font-size:14px;color:var(--mute)">Note: ${esc(notes)}</p>`:""}<p style="font-size:14px"><b>Check every line</b>, then save. Fix any misread number.</p>
  ${scan.rows.map((r,i)=>`<div class="srow" data-i="${i}"><div class="two"><select aria-label="Team 1">${teamOpts(r.home)}</select><select aria-label="Team 2">${teamOpts(r.away)}</select></div>
   <div class="sn"><span>Pts</span><input aria-label="Team 1 points" type="number" inputmode="numeric" value="${n(r.hs)}"><input aria-label="Team 2 points" type="number" inputmode="numeric" value="${n(r.as)}"><span>Goals</span><input aria-label="Team 1 goals" type="number" inputmode="numeric" value="${n(r.hg)}"><input aria-label="Team 2 goals" type="number" inputmode="numeric" value="${n(r.ag)}"><button class="btn sm dng" data-act="dropRow" data-id="${i}" aria-label="Remove line">✕</button></div></div>`).join("")||`<div class="empty">No results found. Try a clearer, straight-on photo.</div>`}
  ${scan.rows.length?`<button class="btn pri" data-act="saveScan">Save results</button>`:""}`;
  $("#sRead").hidden=true;
}
const norm=s=>String(s||"").toLowerCase().replace(/[^a-z0-9]/g,"");
function matchTeam(n){ const k=norm(n); return st.teams.find(t=>norm(t.name)===k)?.id||st.teams.find(t=>k&&(norm(t.name).includes(k)||k.includes(norm(t.name))))?.id||st.teams.find(t=>(t.players||[]).some(p=>p&&k.includes(norm(p))))?.id||st.teams[0]?.id; }

/* ---------- league subscriptions ---------- */
function openLeague(id){
  st.unsubs.forEach(u=>u()); st.unsubs=[]; st.lid=id; st.view="league"; st.tab=location.hash.slice(1)||"standings"; if(!["standings","results","players","teams","league"].includes(st.tab)) st.tab="standings";
  st.league=null; st.teams=[]; st.matches=[]; st.requests=[]; st.teamAsk=null;
  let reqOn=false;
  st.unsubs.push(store.watchLeague(id,l=>{ if(!l){ st.view="home"; return render(); } st.league=l; render(); ensureProfiles(l.members||[]); autoTeam(); fixKeys();
    if(realAdmin()&&!reqOn){ reqOn=true; st.unsubs.push(store.watchRequests(id,r=>{ st.requests=r; render(); ensureProfiles(r.map(x=>x.uid)); })); } }));
  st.unsubs.push(store.watchTeams(id,t=>{ st.teams=t; render(); autoTeam(); fixKeys(); }));
  st.unsubs.push(store.watchMatches(id,m=>{ st.matches=m; render(); ensureProfiles(matchUids()); }));
  if(st.pending[id]) store.clearPending(id).catch(()=>{});
  try{ localStorage.setItem("ofm.last",id); }catch{}
}

/* ---------- events ---------- */
const busy=async(btn,fn,errEl)=>{ if(btn) btn.disabled=true; if(errEl) errEl.textContent=""; try{ await fn(); }catch(e){ console.error(e); const msg=friendly(e); errEl?errEl.textContent=msg:toast(msg); } finally{ if(btn&&btn.isConnected) btn.disabled=false; } };
const friendly=e=>{ const c=e?.code||""; if(c.includes("invalid-credential")||c.includes("wrong-password")||c.includes("user-not-found")) return "Wrong email or password."; if(c.includes("email-already")) return "That email is already registered."; if(c.includes("weak-password")) return "Password needs at least 6 characters."; if(c.includes("too-many")) return "Too many tries. Wait a minute and try again."; if(c.includes("operation-not-allowed")) return "Email/password sign-in isn't turned on in Firebase yet."; if(c.includes("invalid-email")) return "That email address doesn't look right."; if(c.includes("permission")&&!me) return "Couldn't save your account. Try again in a minute."; if(c.includes("permission")) return "Not allowed: only the two teams playing (or the organizer) can change this, and confirmed results are locked."; return e?.message||"Something went wrong."; };

document.addEventListener("submit",async e=>{
  e.preventDefault(); const f=e.target, b=f.querySelector("button:not([type=button])");
  if(f.id==="authF") return busy(b,async()=>{ const reg=f.dataset.mode==="reg", em=$("#em").value.trim(), pw=$("#pw").value;
    if(reg){ const nk=$("#nk").value.trim(); if(nk.length<2) throw Error("Pick a nickname (2+ letters)."); if(!/^[\p{L}\p{N} ._'-]+$/u.test(nk)) throw Error("Use letters, numbers and spaces only."); await store.register(em,pw,nk); } else await store.login(em,pw); },$("#aerr"));
  if(f.id==="joinF") return busy(b,async()=>{ const r=await store.joinLeague($("#jc").value); if(r.member) openLeague(r.id); else { toast("Request sent. The organizer will approve you."); render(); } },$("#jerr"));
  if(f.id==="createF") return busy(b,async()=>{ openLeague(await store.createLeague($("#ln").value.trim())); st.tab="league"; toast("League created. Share the code!"); },$("#cerr"));
  if(f.id==="setF") return busy(b,async()=>{ await store.updateLeague(st.lid,{name:$("#sn").value.trim(),ptsWin:+$("#pw1").value||0,ptsDraw:+$("#pd1").value||0,ptsLoss:+$("#pl1").value||0}); toast("Saved"); });
  if(f.id==="mF") return busy(b,async()=>{ const h=$("#mh").value,a=$("#ma").value; if(h===a) throw Error("Pick two different teams.");
    if(!isAdmin()&&h!==myTeam()&&a!==myTeam()) throw Error("You can only enter results for your own team.");
    const hs=$("#ms1").value, as=$("#ms2").value; if(hs===""||as==="") throw Error("Enter both scores.");
    const g=id=>$(id).value===""?null:+$(id).value, wk=$("#mw")?+$("#mw").value||null:null;
    const base=f.dataset.id?{}:{home:h,away:a,week:wk,rotation:wk?rotOfWeek(wk):null,date:(wk&&cal().find(c=>c.week===wk)?.date)||new Date().toISOString().slice(0,10)};
    await store.writeMatch(st.lid,f.dataset.id||null,{...base,...enterPatch(+hs,+as,g("#mg1"),g("#mg2"))},"manual"); close(); toast(isAdmin()?"Official result saved":"Saved. Waiting for the other team to confirm."); },$("#merr"));
  if(f.id==="tF") return busy(b,async()=>{ const old=st.teams.find(t=>t.id===f.dataset.id)||{}; const tiers={}; document.querySelectorAll(".trt").forEach(x=>{ if(x.value) tiers[x.dataset.r]=+x.value; });
    const {id:_i,...rest}=old; await store.saveTeam(st.lid,{...rest,id:f.dataset.id||undefined,name:$("#tn").value.trim(),players:[...document.querySelectorAll(".tpl")].map(x=>x.value.trim()).filter(Boolean),tiers,bonus:+$("#tb").value||0}); close(); });
  if(f.id==="schF") return busy(b,async()=>{ const ms=rotationSchedule(+$("#sr").value); await store.createMatches(st.lid,ms); close(); toast(`${ms.length} matches scheduled`); },$("#scherr"));
  if(f.id==="calF") return busy(b,async()=>{ const yr=+(cal()[0]?.date||new Date().toISOString()).slice(0,4); const c=parseCalendar($("#calT").value,yr); if(!c.length) throw Error("No dates found."); await store.updateLeague(st.lid,{calendar:c}); toast("Calendar saved"); });
  if(f.id==="dspF") return busy(b,async()=>{ const note=$("#dn").value.trim(); if(!note) throw Error("Say what's wrong (e.g. the right score)."); await store.writeMatch(st.lid,f.dataset.id,{status:"disputed",disputedBy:me.uid,disputeNote:note.slice(0,200)},"dispute"); close(); toast("Dispute sent to the organizer"); },$("#derr"));
  if(f.id==="shF") return busy(b,async()=>{ const sh=readSheetForm(), r=calcSheet(sh), adm=isAdmin(), t=myTeam(), m=shState.m;
    if(sh.t1===sh.t2) throw Error("Pick two different teams.");
    if(!adm&&sh.t1!==t&&sh.t2!==t) throw Error("You can only enter results for your own team.");
    if(r.missing) throw Error(`${r.missing} game${r.missing>1?"s are":" is"} still empty. Fill them in, or use “Enter totals only”.`);
    if(m&&![m.home,m.away].includes(sh.t1)) throw Error("These teams don't match this game.");
    if(m&&!canEnter(m)) throw Error("This result is already confirmed. Only the organizer can change it.");
    const t1home=!m||m.home===sh.t1, hs=t1home?r.p1:r.p2, as=t1home?r.p2:r.p1, hg=t1home?r.g1:r.g2, ag=t1home?r.g2:r.g1;
    const wk=$("#shw")?+$("#shw").value||null:null;
    const base=m?{}:{home:sh.t1,away:sh.t2,week:wk,rotation:wk?rotOfWeek(wk):null,date:(wk&&cal().find(c=>c.week===wk)?.date)||new Date().toISOString().slice(0,10)};
    const extra={}; if(shState.photo) extra.photoId=await store.savePhoto(st.lid,shState.photo);
    await store.writeMatch(st.lid,m?.id||null,{...base,...enterPatch(hs,as,hg,ag),sheet:sh,draft:null,draftBy:null,draftAt:null,...extra},shState.photo?"scan":"manual"); close();
    try{ localStorage.removeItem(dKey(m)); }catch{}
    toast(adm?"Official result saved":"Saved. Waiting for the other team to confirm."); },$("#sherr"));
  if(f.id==="specF") return busy(b,async()=>{ const R={}; document.querySelectorAll("#specF .rta").forEach(x=>{ R[x.dataset.c]=x.value.trim(); }); await store.updateLeague(st.lid,{specRules:R}); toast("Rules saved"); });
  if(f.id==="rnF") return busy(b,async()=>{ await store.setAppName($("#an").value.trim()); close(); toast("App renamed"); },$("#rerr"));
});

document.addEventListener("input",e=>{ if(e.target.closest("#shF")){ e.target.closest(".sg-row")?.querySelector(".dsave.ok")?.classList.remove("ok"); sheetLive(); } });
document.addEventListener("change",async e=>{
  if(e.target.id==="sht1"||e.target.id==="sht2"){ const x=readSheetForm(); const ro=id=>(st.teams.find(t=>t.id===id)?.players||[]); if(e.target.id==="sht1") x.l1=[0,1,2].map(i=>ro(x.t1)[i]||""); else x.l2=[0,1,2].map(i=>ro(x.t2)[i]||""); sheetForm(shState.m,{...(shState.pre||{}),sheet:x,keep:1}); return; }
  if(e.target.id==="sf"&&e.target.files[0]) await busy(null,async()=>{ const f=e.target.files[0]; scan.read=await shrink(f,1600,.8); scan.photo=await shrink(f,1000,.6);
    $("#sOut").innerHTML=`<img class="photo" src="${scan.photo.url}" alt="Score sheet photo">`; $("#sRead").disabled=false; },$("#serr"));
  if(e.target.classList.contains("lp")){ const sel=e.target;
    if(sel.value==="__sub__"){ const n=(prompt("Sub's name for tonight:","")||"").trim().slice(0,30);
      if(n){ if(![...sel.options].some(o=>o.value===n)) sel.add(new Option(n+" (sub)",n)); sel.value=n; } else sel.value=sel.dataset.prev||""; }
    sel.dataset.prev=sel.value; sheetLive(); }
  if(e.target.classList.contains("tsel")){ const sel=e.target; sel.className="tsel "+tblCls(sel.value); busy(null,async()=>{ await store.setTable(st.lid,sel.dataset.id,sel.value); toast(sel.value?"Table: "+sel.value:"Table cleared"); }); }
  if(e.target.id==="myTeamSel") busy(null,async()=>{ await store.setTeamOf(st.lid,me.uid,e.target.value); toast(e.target.value?"Your team: "+tname(e.target.value):"No team"); });
  if(e.target.classList.contains("memTeam")) busy(null,async()=>{ await store.setTeamOf(st.lid,e.target.dataset.id,e.target.value); toast("Team updated"); });
});

document.addEventListener("click",async e=>{
  const el=e.target.closest("[data-act]"); if(!el) return; const act=el.dataset.act, id=el.dataset.id;
  if(act==="toggleAuth"){ const f=$("#authF"), reg=f.dataset.mode!=="reg"; f.dataset.mode=reg?"reg":"login"; $("#nickW").hidden=!reg; $("#nk").required=reg; $("#authT").textContent=reg?"Register":"Sign in"; $("#asub").textContent=reg?"Create account":"Sign in"; el.textContent=reg?"Have an account? Sign in":"New here? Register"; $("#pw").autocomplete=reg?"new-password":"current-password"; }
  if(act==="reset") busy(el,async()=>{ const em=$("#em").value.trim(); if(!em) throw Error("Type your email above first."); await store.resetPassword(em); $("#aerr").textContent=""; toast("Reset email sent"); },$("#aerr"));
  if(act==="resend") busy(null,async()=>{ await store.resendVerify(); toast("Email sent. Check spam too."); });
  if(act==="logout"){ st.unsubs.forEach(u=>u()); st.view="home"; await store.logout(); }
  if(act==="open") openLeague(id);
  if(act==="home"){ st.unsubs.forEach(u=>u()); st.unsubs=[]; st.view="home"; st.league=null; history.replaceState(null,"",location.pathname); try{localStorage.removeItem("ofm.last")}catch{} render(); }
  if(act==="tab"){ st.tab=id; history.replaceState(null,"","#"+id); render(); }
  if(act==="close") close();
  if(act==="rot"){ st.rot=id; render(); }
  if(act==="rrot"){ st.rrot=id; render(); }
  if(act==="importWinter") busy(el,async()=>{ el.textContent="Loading…"; await store.importSetup(st.lid,winterImport()); st.tab="standings"; render(); toast("Winter League 26/27 loaded"); });
  if(act==="edit"){ const m=st.matches.find(x=>x.id===id); if(!isAdmin()&&!myTeam()) return toast("The organizer needs to link you to your team first."); sheetForm(m); }
  if(act==="newMatch"){ if(st.teams.length<2) return toast("Add at least two teams first."); if(!isAdmin()&&!myTeam()) return toast("The organizer needs to link you to your team first."); sheetForm(null); }
  if(act==="quickEntry"){ editMatch(st.matches.find(m=>m.id===id)); }
  if(act==="prot"){ st.prot=id; render(); }
  if(act==="swapSides"){ const x=readSheetForm(); [x.t1,x.t2]=[x.t2,x.t1]; [x.l1,x.l2]=[x.l2,x.l1]; sheetForm(shState.m,{...(shState.pre||{}),sheet:x,keep:1}); }
  if(act==="hist") showHist(id);
  if(act==="xlsx") exportSheet();
  if(act==="xlsxWeek") exportWeek(id);
  if(act==="resetSheet"){ if(el.dataset.sure){ document.querySelectorAll("#shF input.gi").forEach(x=>x.value=""); document.querySelectorAll("#shF .dsave.ok").forEach(x=>x.classList.remove("ok")); delete el.dataset.sure; el.textContent="Reset all scores"; sheetLive(); toast("All scores cleared. Tap 💾 or Save result to keep it."); }
    else { el.dataset.sure=1; el.textContent="Tap again to clear every score"; setTimeout(()=>{ if(el.isConnected&&el.dataset.sure){ delete el.dataset.sure; el.textContent="Reset all scores"; } },4000); } }
  if(act==="pickMyTeam"){ st.autoTried=st.lid+me.uid; st.teamAsk=null; if(!id){ render(); toast("The organizer will link you to your team."); return; }
    busy(el,async()=>{ await store.setTeamOf(st.lid,me.uid,id); render(); toast("Your team: "+tname(id)); }); }
  if(act==="check"){ const m=st.matches.find(x=>x.id===id); if(m) sheetForm(m,{view:1}); }
  if(act==="orgMode"){ orgMode=!orgMode; try{ localStorage.setItem("ofm.org",orgMode?"1":"0"); }catch{} render(); toast(orgMode?"Organizer mode ON":"Organizer mode OFF: you act as a player"); }
  if(act==="saveDraft"){ const sh=readSheetForm(); keepLocal(sh); const m=shState.m; const mark=()=>{ el.classList.add("ok"); el.textContent="✓"; setTimeout(()=>{ if(el.isConnected){ el.textContent="💾"; } },1500); };
    if(m?.id&&canEnter(m)) busy(null,async()=>{ await store.saveDraft(st.lid,m.id,sh); mark(); toast("Game saved. Tap Save result at the end to send it."); });
    else { mark(); toast("Saved on this phone. Tap Save result at the end to send it."); } }
  if(act==="subName"){ const sel=$("#"+id); const n=(prompt("Player name (for a sub or a fix):",sel.value)||"").trim().slice(0,30); if(n){ if(![...sel.options].some(o=>o.value===n)) sel.add(new Option(n+" (sub)",n)); sel.value=n; sheetLive(); } }
  if(act==="confirm") busy(el,async()=>{ await store.writeMatch(st.lid,id,{status:"official",confirmedBy:me.uid,confirmedAt:NOW},"confirm"); toast("Confirmed. It's official."); });
  if(act==="dispute") open(`<form id="dspF" data-id="${esc(id)}"><h3>Dispute this score</h3><p style="font-size:14px;margin-top:0">The organizer gets it and decides. Your team can also enter the correct score.</p><label for="dn">What's wrong?</label><input id="dn" maxlength="200" placeholder="e.g. It was 7–5 for us"><div class="err" id="derr"></div><div class="row" style="margin-top:12px"><button class="btn dng">Send dispute</button><button type="button" class="btn" data-act="close">Cancel</button></div></form>`);
  if(act==="official") busy(el,async()=>{ await store.writeMatch(st.lid,id,{status:"official",confirmedBy:me.uid,confirmedAt:NOW},"official"); toast("Made official"); });
  if(act==="reopen"){ if(el.dataset.sure){ busy(el,()=>store.writeMatch(st.lid,id,{status:"disputed",disputedBy:me.uid,disputeNote:"Reopened by the organizer"},"reopen")); } else { el.dataset.sure=1; el.textContent="Tap again to reopen"; } }
  if(act==="photo"){ open(`<h3>Score sheet photo</h3><div id="ph" class="empty">Loading…</div><p><button class="btn" data-act="close">Close</button></p>`); const p=await store.getPhoto(st.lid,id); if(p) await ensureProfiles([p.by]);
    $("#ph").outerHTML=p&&String(p.data).startsWith("data:image/")?`<p style="font-size:14px">Uploaded by <b>${esc(nick(p.by))}</b> · ${esc(fmtTime(p.at))}</p><img class="photo" alt="Score sheet" src="${esc(p.data)}">`:`<div class="empty">Photo not found.</div>`; }
  if(act==="delMatch"){ if(el.dataset.sure){ busy(el,()=>store.deleteMatch(st.lid,id)); } else { el.dataset.sure=1; el.textContent="Tap again to delete"; } }
  if(act==="team") editTeam(st.teams.find(t=>t.id===id));
  if(act==="delTeam"){ if(el.dataset.sure){ await store.deleteTeam(st.lid,id); close(); } else { el.dataset.sure=1; el.textContent="Tap again to delete"; } }
  if(act==="schedule"){ if(st.teams.length<2) return toast("Add at least two teams first."); scheduleDlg(); }
  if(act==="copyCode"){ const t=`Join "${st.league.name}" on ${$("#appName").textContent}: open ${location.href.split("#")[0]} , register, tap Join a league and enter code ${st.league.code} (works for the next ${left(st.league.codeExpiresAt)} minutes)`; try{ await navigator.clipboard.writeText(t); toast("Invite copied"); }catch{ toast("Code: "+st.league.code); } }
  if(act==="newCode") busy(el,async()=>{ await store.updateLeague(st.lid,{code:mkCode()}); toast("New code ready for 10 minutes. The old one no longer works."); });
  if(act==="approve"){ const sel=document.querySelector(`.reqTeam[data-id="${CSS.escape(id)}"]`); busy(el,async()=>{ await store.approve(st.lid,id,sel?.value||""); toast("Approved"); }); }
  if(act==="decline"){ if(el.dataset.sure){ busy(el,()=>store.decline(st.lid,id)); } else { el.dataset.sure=1; el.textContent="Tap again to decline"; } }
  if(act==="admin"){ const a=new Set(st.league.admins||[]); a.has(id)?a.delete(id):a.add(id); busy(el,()=>store.updateLeague(st.lid,{admins:[...a]})); }
  if(act==="kick"){ if(el.dataset.sure){ busy(el,()=>store.removeMember(st.lid,id)); } else { el.dataset.sure=1; el.textContent="Tap again to remove"; } }
  if(act==="scan"){ if(st.teams.length<2) return toast("Add at least two teams first."); if(!isAdmin()&&!myTeam()) return toast("The organizer needs to link you to your team first."); scanDlg(); }
  if(act==="readScan") busy(el,async()=>{ el.textContent="Reading…"; try{
      const j=await readSheet(scan.read.blob,st.teams.map(t=>({team:t.name,players:(t.players||[]).filter(Boolean)}))); const sh=sheetFromScan(j);
      if(!sh.t1||!sh.t2||sh.t1===sh.t2){ sh.t1=sh.t1||myTeam()||st.teams[0].id; sh.t2=sh.t2&&sh.t2!==sh.t1?sh.t2:st.teams.find(t=>t.id!==sh.t1).id; }
      const wk=+j.week||null;
      const cands=st.matches.filter(m=>eff(m)!=="official"&&eff(m)!=="auto"&&[m.home,m.away].includes(sh.t1)&&[m.home,m.away].includes(sh.t2));
      const ex=cands.find(m=>wk&&m.week===wk)||cands.sort((a,b)=>String(a.date).localeCompare(String(b.date)))[0]||null;
      const warn=[j.notes?`Reader's note: ${j.notes}`:"", !ex?"No open game between these teams was found, so a new result will be added.":""].filter(Boolean).join(" ");
      sheetForm(ex,{sheet:sh,written:{points:(j.totalPoints||[]).map(v=>v==null?null:+v),goals:(j.totalGoals||[]).map(v=>v==null?null:+v)},photo:scan.photo.url,week:wk,warn,keep:1});
    } finally{ if(el.isConnected) el.textContent="Read sheet"; } },$("#serr"));
  if(act==="switch"){ const us=await store.testUsers(); open(`<h3>Switch test player</h3><p style="font-size:14px">Pretend to be another player on this phone, to test approvals and confirmations.</p>${us.map(u=>`<div class="lg" data-act="swTo" data-id="${esc(u.uid)}" role="button" tabindex="0"><b>${esc(u.nickname)}</b><span class="btn sm">${u.uid===me.uid?"Current":"Use"}</span></div>`).join("")}<p class="row"><button class="btn" data-act="newTest">+ Register another test player</button><button class="btn" data-act="close">Close</button></p>`); }
  if(act==="swTo"){ close(); await store.switchTo(id); }
  if(act==="newTest"){ close(); st.unsubs.forEach(u=>u()); st.view="home"; await store.logout(); setTimeout(()=>$("[data-act=toggleAuth]")?.click(),50); }
  if(act==="rename"){ open(`<form id="rnF"><h3>Rename the app</h3><label for="an">App name</label><input id="an" maxlength="40" value="${esc($("#appName").textContent)}" required><div class="err" id="rerr"></div><div class="row" style="margin-top:12px"><button class="btn pri">Save</button><button type="button" class="btn" data-act="close">Cancel</button></div></form>`); }
});
document.addEventListener("keydown",e=>{ if(e.key==="Enter"&&e.target.matches(".lg[role=button]")) e.target.click(); });
function syncRows(){ document.querySelectorAll(".srow").forEach(r=>{ const i=+r.dataset.i, s=r.querySelectorAll("select"), n=r.querySelectorAll("input"); Object.assign(scan.rows[i],{home:s[0].value,away:s[1].value,hs:n[0].value,as:n[1].value,hg:n[2].value,ag:n[3].value}); }); }

/* ---------- start ---------- */
(async()=>{
  try{ store=CONFIG.firebase&&!/[?&]test\b/.test(location.search)?await firebaseStore(CONFIG.firebase):demoStore(); }
  catch(e){ console.error(e); $("#app").innerHTML=`<div class="card err">Could not connect to Firebase. Check the config. Starting in test mode.</div>`; store=demoStore(); }
  store.watchAppName(n=>{ const name=n||CONFIG.appName; $("#appName").textContent=name; document.title=name; });
  let leaguesUnsub=null, pendUnsub=null;
  store.onAuth(u=>{
    const changed=(u?.uid)!==(me?.uid); me=u;
    if(changed){ leaguesUnsub?.(); pendUnsub?.(); leaguesUnsub=pendUnsub=null; st.leagues=[]; st.pending={}; st.unsubs.forEach(x=>x()); st.unsubs=[]; st.view="home";
      if(u){ leaguesUnsub=store.watchMyLeagues(ls=>{ st.leagues=ls; if(st.view==="home") render(); });
        pendUnsub=store.watchPending(p=>{ st.pending=p; if(st.view==="home") render(); });
        let last=null; try{last=localStorage.getItem("ofm.last")}catch{} if(last) openLeague(last); } }
    render();
  });
  setInterval(()=>{ const c=$("#codeLeft"); if(c&&st.league){ if(st.league.codeExpiresAt>Date.now()) c.textContent=left(st.league.codeExpiresAt); else if(!dlg.open&&!document.activeElement?.matches("input,select,textarea")) render(); } },1000);
  setInterval(()=>{ if(st.view==="league"&&!dlg.open&&!document.activeElement?.matches("input,select,textarea")) render(); },60000);
})();
}
