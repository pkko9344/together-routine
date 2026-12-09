/* 함께 루틴 · Firebase 연결
   앱 본문은 Claude 아티팩트와 같은 코드를 쓰고, 여기서 window.claude.use('db'|'user') 를 Firebase 로 흉내 내요. */
import {initializeApp} from 'https://www.gstatic.com/firebasejs/12.17.1/firebase-app.js';
import {initializeAuth,browserLocalPersistence,indexedDBLocalPersistence,browserPopupRedirectResolver,onAuthStateChanged,GoogleAuthProvider,signInWithPopup,signInWithRedirect,getRedirectResult,signOut} from 'https://www.gstatic.com/firebasejs/12.17.1/firebase-auth.js';
import {initializeFirestore,persistentLocalCache,persistentMultipleTabManager,collection,doc,query,where,orderBy,limit,onSnapshot,getDoc,getDocs,setDoc,deleteDoc} from 'https://www.gstatic.com/firebasejs/12.17.1/firebase-firestore.js';

const cfg={
  apiKey:"AIzaSyAhbF0YhGmPwTLrGoxysRyMrp3-0tbQxG8",
  authDomain:"together-routine-a5a2e.firebaseapp.com",
  projectId:"together-routine-a5a2e",
  storageBucket:"together-routine-a5a2e.firebasestorage.app",
  messagingSenderId:"287805069003",
  appId:"1:287805069003:web:0a6f5421bb429a4f386d4e"
};
const R=window.__fbResolve;
R('sample',null);R('assets',null);
const app=initializeApp(cfg);
/* 휴대폰에서는 구글 로그인 창이 새 탭으로 열려 이 화면이 '숨김' 상태가 되는데,
   그때 IndexedDB 저장이 실패하는 경우가 있어 로그인 정보는 localStorage 에 먼저 저장해요. */
const auth=initializeAuth(app,{persistence:[browserLocalPersistence,indexedDBLocalPersistence],popupRedirectResolver:browserPopupRedirectResolver});
let fs;
try{fs=initializeFirestore(app,{localCache:persistentLocalCache({tabManager:persistentMultipleTabManager()}),ignoreUndefinedProperties:true})}
catch(e){fs=initializeFirestore(app,{ignoreUndefinedProperties:true})}

/* ---------- 데이터: 아티팩트 db 와 같은 모양 ---------- */
/* 나만 보기 일기(data/users/<id>/...)는 Firebase 에서 users/<로그인 uid>/j/... 에 저장 */
const mapPath=p=>{if(p.startsWith('data/users/')){const r=p.slice(11).split('/');r.shift();return['users',auth.currentUser.uid,'j',...r].join('/')}return p};
const dsnap=s=>({id:s.id,exists:s.exists(),data:()=>s.data()});
const qsnap=s=>({docs:s.docs.map(d=>({id:d.id,exists:true,data:()=>d.data()})),metadata:{fromCache:s.metadata.fromCache},docChanges:()=>s.docChanges().map(c=>({type:c.type,doc:{id:c.doc.id,data:()=>c.doc.data()}}))});
function Q(path,cons){
  const q=()=>query(collection(fs,mapPath(path)),...cons);
  return{
    where:(f,op,v)=>Q(path,[...cons,where(f,op,v)]),
    orderBy:(f,d)=>Q(path,[...cons,orderBy(f,d||'asc')]),
    limit:n=>Q(path,[...cons,limit(n)]),
    doc:id=>D(path+'/'+id),
    get:async()=>qsnap(await getDocs(q())),
    onSnapshot:(next,err)=>onSnapshot(q(),{includeMetadataChanges:true},s=>next(qsnap(s)),e=>{if(err)err(e)})
  };
}
function D(path){
  const r=()=>doc(fs,mapPath(path));
  return{
    get:async()=>dsnap(await getDoc(r())),
    set:b=>setDoc(r(),b),
    delete:()=>deleteDoc(r()),
    onSnapshot:(next,err)=>onSnapshot(r(),s=>next(dsnap(s)),e=>{if(err)err(e)})
  };
}
const DB={collection:p=>Q(p,[]),doc:D};

/* ---------- 로그인 화면 ---------- */
const gate=document.createElement('div');gate.id='fbgate';
gate.innerHTML='<div class="fbg"><div class="fbl"><svg viewBox="0 0 64 64" aria-hidden="true"><circle cx="22" cy="18" r="7"/><path d="M22 25v17M22 30l-8 6M22 30l8 6M22 42l-6 12M22 42l6 12"/><circle cx="42" cy="18" r="7"/><path d="M42 25v17M42 30l-8 6M42 30l8 6M42 42l-6 12M42 42l6 12"/></svg></div><h1>함께 루틴</h1><p class="fbs">친구와 둘이 매일의 약속을 지키는 수첩</p><button type="button" id="fbin"><svg viewBox="0 0 24 24" aria-hidden="true"><path fill="#4285F4" d="M22.5 12.3c0-.8-.1-1.5-.2-2.3H12v4.3h5.9a5 5 0 0 1-2.2 3.3v2.7h3.6c2-1.9 3.2-4.7 3.2-8z"/><path fill="#34A853" d="M12 23c3 0 5.5-1 7.3-2.7l-3.6-2.7c-1 .7-2.2 1.1-3.7 1.1-2.9 0-5.3-1.9-6.2-4.5H2.1v2.8A11 11 0 0 0 12 23z"/><path fill="#FBBC05" d="M5.8 14.2a6.6 6.6 0 0 1 0-4.3V7.1H2.1a11 11 0 0 0 0 9.9l3.7-2.8z"/><path fill="#EA4335" d="M12 5.4c1.6 0 3.1.6 4.2 1.7l3.2-3.2A11 11 0 0 0 2.1 7.1l3.7 2.8C6.7 7.3 9.1 5.4 12 5.4z"/></svg><span>Google로 로그인</span></button><p class="fbm" id="fbmsg"></p></div>';
const showGate=(mode,email)=>{
  if(!gate.isConnected)document.body.appendChild(gate);
  gate.hidden=false;const b=gate.querySelector('#fbin'),m=gate.querySelector('#fbmsg');
  if(mode==='denied'){b.querySelector('span').textContent='다른 계정으로 로그인';m.textContent=`${email||'이 계정'}은(는) 이 앱에 초대되지 않았어요. 초대된 구글 계정으로 다시 로그인해 주세요.`;b.onclick=async()=>{await signOut(auth);login()}}
  else{b.querySelector('span').textContent='Google로 로그인';b.onclick=login;m.textContent=mode==='wait'?'확인하는 중…':''}
};
const hideGate=()=>{gate.hidden=true};
const msg=t=>{const m=document.getElementById('fbmsg');if(m)m.textContent=t};
const errText=e=>{const c=e&&e.code||'';
  if(c==='auth/unauthorized-domain')return'이 앱 주소가 Firebase에 등록되지 않았어요. Authentication → 설정 → 승인된 도메인을 확인해 주세요.';
  if(c==='auth/network-request-failed')return'인터넷 연결을 확인해 주세요.';
  if(c==='auth/popup-closed-by-user'||c==='auth/cancelled-popup-request')return'';
  const m=String(e&&(e.message||e.name)||e||'').replace(/^Firebase:\s*/,'').slice(0,200);
  return'로그인하지 못했어요. 이 화면을 캡처해서 보내 주세요.\n['+(c||m||'알 수 없는 오류')+']'};
/* 로그인 화면에 있는 동안 생긴 오류는 화면에 보여 줘요 (원인 확인용) */
const gateUp=()=>gate.isConnected&&!gate.hidden;
addEventListener('unhandledrejection',ev=>{if(gateUp()){const r=ev.reason;msg('오류: '+String(r&&(r.code||r.message)||r).slice(0,200))}});
addEventListener('error',ev=>{if(gateUp()&&ev.message)msg('오류: '+String(ev.message).slice(0,200))});
async function login(){
  msg('로그인 창을 여는 중…');const p=new GoogleAuthProvider();p.setCustomParameters({prompt:'select_account'});
  try{await signInWithPopup(auth,p)}
  catch(e){if(auth.currentUser){msg('');return}const c=e&&e.code;if(c==='auth/popup-blocked'||c==='auth/operation-not-supported-in-this-environment'){try{await signInWithRedirect(auth,p)}catch(e2){msg(errText(e2))}}else msg(errText(e))}
}
getRedirectResult(auth).catch(e=>{const t=errText(e);if(t)msg('(이전 로그인) '+t)});

/* ---------- 로그인 상태 → 앱 시작 ---------- */
let started=false;
const LSG=k=>{try{return localStorage.getItem(k)}catch(e){return null}},LSS=(k,v)=>{try{localStorage.setItem(k,v)}catch(e){}};
onAuthStateChanged(auth,async u=>{
  if(!u){if(started){location.reload();return}showGate('login');return}
  if(started)return;
  showGate('wait');
  const email=String(u.email||'').toLowerCase();let id=LSG('fb.id.'+u.uid)||u.uid;
  try{const s=await getDoc(doc(fs,'config/ids'));const ids=s.exists()?s.data()||{}:{};id=typeof ids[email]==='string'&&ids[email]?ids[email]:u.uid;LSS('fb.id.'+u.uid,id)}
  catch(e){if(e&&e.code==='permission-denied'){showGate('denied',email);return}}
  started=true;hideGate();
  window.__fbUser={uid:u.uid,email,id};
  R('user',{id:async()=>id,can:async()=>true,name:async()=>u.displayName||''});
  R('db',DB);
});

/* ---------- 설정: 계정·설치·예전 기록 가져오기 ---------- */
let bip=null;
addEventListener('beforeinstallprompt',e=>{e.preventDefault();bip=e});
const standalone=()=>matchMedia('(display-mode: standalone)').matches||navigator.standalone===true;
window.__fbSettings=first=>{
  const u=window.__fbUser||{},imp='<button type="button" class="btn sm" data-act="fbImport">예전 기록 가져오기</button>';
  if(first)return`<div class="setg"><p class="mu sm2">예전 Claude 버전에서 쓰던 기록이 있다면, 이름을 정하기 전에 먼저 백업 파일을 가져오세요.</p><div class="acts">${imp}<button type="button" class="btn sm" data-act="fbLogout">로그아웃</button></div></div>`;
  return`<div class="setg"><p class="setgh">앱 · 계정</p><p class="mu sm2">로그인한 구글 계정: ${String(u.email||'').replace(/[<>&"]/g,'')}</p><div class="acts">${!standalone()&&bip?'<button type="button" class="btn sm" data-act="fbInstall">홈 화면에 설치</button>':''}${imp}<button type="button" class="btn sm" data-act="fbLogout">로그아웃</button></div>${standalone()?'':'<p class="mu sm2">설치: 안드로이드는 크롬 ⋮ → 홈 화면에 추가, 아이폰은 사파리 공유 → 홈 화면에 추가.</p>'}</div>`;
};
const COLS=['members','routines','goals','events','days','comments','quotes','weeks','nudges','visits','journal','photos'];
async function importBackup(file){
  const A=window.__app||{},toast=A.toast||alert;
  let j;try{j=JSON.parse(await file.text())}catch(e){return toast('파일을 읽을 수 없어요.')}
  if(!j||j.app!=='together-routine'||!j.data||typeof j.data!=='object')return toast('함께 루틴 백업 파일이 아니에요.');
  toast('가져오는 중…');const ops=[];let n=0;
  for(const col of COLS){const docs=j.data[col];if(!docs||typeof docs!=='object')continue;
    for(const[id,body]of Object.entries(docs)){if(!/^[\w.\-]{1,200}$/.test(id)||!body||typeof body!=='object')continue;ops.push(setDoc(doc(fs,col+'/'+id),body));n++}}
  if(j.ids&&typeof j.ids==='object'){let old={};try{const s=await getDoc(doc(fs,'config/ids'));if(s.exists())old=s.data()||{}}catch(e){}ops.push(setDoc(doc(fs,'config/ids'),{...old,...j.ids}))}
  try{await Promise.all(ops)}catch(e){return toast('가져오지 못했어요. ('+(e&&e.code||'오류')+')')}
  if(A.closeSheet)A.closeSheet();toast(`기록 ${n}개를 가져왔어요. 다시 불러올게요.`);setTimeout(()=>location.reload(),1200);
}
window.__fbAct=(a,el)=>{
  if(a==='fbLogout'){signOut(auth).then(()=>location.reload());return}
  if(a==='fbInstall'){if(bip){bip.prompt();bip.userChoice.finally(()=>{bip=null})}return}
  if(a==='fbImport'){const f=document.createElement('input');f.type='file';f.accept='.json,application/json';f.onchange=()=>{const x=f.files&&f.files[0];if(x)importBackup(x)};f.click()}
};
