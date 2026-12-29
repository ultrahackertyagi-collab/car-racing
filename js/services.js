/* ══ Services: account/auth (Firebase when configured, else local), save, ads, leaderboard ══ */
(function(global){
"use strict";
const D = global.AVR_DATA;
const $ = s => document.querySelector(s);

/* ───────────── helpers ───────────── */
const fmt = n => Math.round(n).toLocaleString("en-IN");
const fmtTime = sec => { if(!isFinite(sec)) return "--:--"; const m=Math.floor(sec/60), s=sec-m*60;
  return m+":"+(s<10?"0":"")+s.toFixed(3).replace(/0$/,""); };
const esc = s => String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
function toast(msg,ms=2600){ const t=$("#toast"); t.innerHTML=msg; t.classList.add("show"); clearTimeout(t._h); t._h=setTimeout(()=>t.classList.remove("show"),ms); }
function hash(p){let h=5381;for(let i=0;i<p.length;i++)h=(h*33)^p.charCodeAt(i);return "h"+(h>>>0).toString(36);}

/* ───────────── player level (XP curve) ───────────── */
function levelInfo(xp){
  let lvl=1, need, acc=0;
  while(true){ need = 200 + (lvl-1)*160; if(xp < acc+need) break; acc+=need; lvl++; if(lvl>=50) break; }
  const into = xp-acc, span = 200+(lvl-1)*160;
  const titles=["Rookie","Street Racer","City Cruiser","Drift Learner","Pro Driver","Track Hunter","Drift King","Apex Racer","Street Legend","Velocity Legend"];
  return {level:lvl, into, span, pct:Math.min(100,Math.round(into/span*100)), title:titles[Math.min(titles.length-1,Math.floor((lvl-1)/5))]};
}

/* ───────────── default save ───────────── */
function defaultSave(user){
  const upgrades={}, custom={};
  D.CARS.forEach(c=>{ upgrades[c.id]={engine:0,tyres:0,suspension:0,nitro:0,brake:0};
    custom[c.id]={color:c.color,finish:"gloss",bodykit:"stock",spoiler:"none",rims:"std",neon:"off"}; });
  return {
    user, coins:18000, gems:60, xp:0,
    ownedCars:["c01"], selectedCar:"c01",
    carUpgrades:upgrades, carCustom:custom,
    ownedPaints:["#e8402a"], ownedKits:["stock"], ownedSpoilers:["none"], ownedRims:["std"], ownedNeons:["off"],
    unlocked:1,                                  // tracks unlocked (count)
    trackBest:{},                                // trackId -> {time,stars,pos}
    recent:[],                                   // last race results
    stats:{races:0,wins:0,podiums:0,distanceKm:0,topSpeed:0,coinsEarned:0,crashes:0,nitroUsed:0,bestTime:null},
    settings:{banner:true}
  };
}

/* ───────────── local account store (demo backend) ───────────── */
const _mem={};
const storage={
  get(k){ try{ return localStorage.getItem(k); }catch(e){ return (k in _mem)?_mem[k]:null; } },
  set(k,v){ try{ localStorage.setItem(k,v); }catch(e){ _mem[k]=v; } },
  remove(k){ try{ localStorage.removeItem(k); }catch(e){} delete _mem[k]; }
};
const ACC_KEY="avr_accounts_v1", SES_KEY="avr_session_v1";
const loadAccs=()=>{ try{return JSON.parse(storage.get(ACC_KEY))||{}}catch(e){return{}} };
const saveAccs=a=>storage.set(ACC_KEY,JSON.stringify(a));
const saveKey=uid=>"avr_save_v2_"+uid;

let S = null;              // current save (state)
let firebaseReady=false, fbUser=null, fbDb=null, fbAuth=null;

function loadSave(uid){ try{ const raw=storage.get(saveKey(uid)); return raw?JSON.parse(raw):null; }catch(e){ return null; } }
function persist(){
  if(!S) return;
  storage.set(saveKey(S.user.uid), JSON.stringify(S));
  updateTopbar();
  if(firebaseReady && fbUser && fbDb){ // Firestore sync (best-effort)
    try{
      const ref = fbDb.collection("users").doc(fbUser.uid);
      ref.set({name:S.user.name,xp:S.xp,coins:S.coins,gems:S.gems,level:levelInfo(S.xp).level,
        score:playerScore(),updatedAt:Date.now()},{merge:true});
      fbDb.collection("leaderboard").doc(fbUser.uid).set({
        name:S.user.name,country:S.user.country||"India",score:playerScore(),xp:S.xp,
        level:levelInfo(S.xp).level,wins:S.stats.wins,updatedAt:Date.now()},{merge:true});
    }catch(e){}
  }
}
function playerScore(){ return Math.round((S?S.xp:0) + (S?S.stats.wins*1200:0) + (S?S.stats.races*40:0)); }

/* ───────────── Firebase (real keys mile to auto ON) ───────────── */
const cfg = global.FIREBASE_CONFIG||{};
const fbConfigured = cfg.apiKey && cfg.apiKey!=="REPLACE_ME";
async function initFirebase(){
  if(!fbConfigured) return;
  try{
    const appMod = await import("https://www.gstatic.com/firebasejs/10.12.5/firebase-app.js");
    const authMod = await import("https://www.gstatic.com/firebasejs/10.12.5/firebase-auth.js");
    const fsMod = await import("https://www.gstatic.com/firebasejs/10.12.5/firebase-firestore.js");
    const app = appMod.initializeApp(cfg);
    fbAuth = authMod.getAuth(app); fbDb = fsMod.getFirestore(app);
    global._fb = {authMod, fsMod};
    firebaseReady = true;
    console.log("[Apex Velocity] Firebase connected:", cfg.projectId);
  }catch(e){ console.warn("Firebase init failed, local mode chalega:", e); firebaseReady=false; }
}

/* ───────────── Auth API ───────────── */
async function authLogin(email,pass){
  email=email.trim().toLowerCase();
  if(firebaseReady){
    try{ const r=await global._fb.authMod.signInWithEmailAndPassword(fbAuth,email,pass);
      fbUser=r.user; return finishAuthLogin({uid:r.user.uid,name:r.user.displayName||email.split("@")[0],email,provider:"firebase",country:"India"}); }
    catch(e){ if(e.code!=="auth/user-not-found" && e.code!=="auth/invalid-credential") throw e; }
  }
  const accs=loadAccs(), a=accs[email];
  if(!a) throw new Error("Account nahi mila. Pehle Sign Up karo, ya demo button use karo.");
  if(a.pass!==hash(pass)) throw new Error("Galat password. Dobara try karo.");
  return finishAuthLogin(a.profile);
}
async function authRegister(name,email,pass){
  name=name.trim(); email=email.trim().toLowerCase();
  if(firebaseReady){
    try{ const r=await global._fb.authMod.createUserWithEmailAndPassword(fbAuth,email,pass); fbUser=r.user;
      return finishAuthLogin({uid:r.user.uid,name,email,provider:"firebase",country:"India"}); }
    catch(e){ if(e.code!=="auth/email-already-in-use") throw e; }
  }
  const accs=loadAccs();
  if(accs[email]) throw new Error("Ye email pehle se registered hai. Login karo.");
  const profile={uid:"u_"+Math.random().toString(36).slice(2,10),name,email,provider:"email",country:"India",avatarColor:D.AVATAR_COLORS[Math.floor(Math.random()*D.AVATAR_COLORS.length)]};
  accs[email]={pass:hash(pass),profile}; saveAccs(accs);
  return finishAuthLogin(profile);
}
async function authGoogle(profile){
  if(firebaseReady){
    try{ const prov=new global._fb.authMod.GoogleAuthProvider();
      const r=await global._fb.authMod.signInWithPopup(fbAuth,prov); fbUser=r.user;
      return finishAuthLogin({uid:r.user.uid,name:r.user.displayName||"Racer",email:r.user.email,provider:"google",country:"India"}); }
    catch(e){ console.warn("Google popup failed, demo picker chalega",e); }
  }
  return finishAuthLogin(profile); // demo account-picker se aaya user
}
function authGuest(){
  let uid=storage.get("avr_guest_uid");
  if(!uid){ uid="guest_"+Math.random().toString(36).slice(2,9); storage.set("avr_guest_uid",uid); }
  return finishAuthLogin({uid,name:"Guest Racer",email:"",provider:"guest",country:"India",avatarColor:"#7c5cff"});
}
function finishAuthLogin(profile){
  storage.set(SES_KEY, JSON.stringify(profile));
  S = loadSave(profile.uid) || defaultSave(profile);
  S.user = Object.assign({}, S.user, profile); // name/avatar fresh rakho
  if(!S.user.avatarColor) S.user.avatarColor = D.AVATAR_COLORS[0];
  persist();
  return S;
}
function restoreSession(){
  try{ const p=JSON.parse(storage.get(SES_KEY)); if(p && p.uid){ S=loadSave(p.uid); if(S) return true; } }catch(e){}
  return false;
}
function logout(){
  try{ if(firebaseReady && fbAuth) global._fb.authMod.signOut(fbAuth); }catch(e){}
  storage.remove(SES_KEY); S=null; fbUser=null;
  document.getElementById("view-main").classList.add("hidden");
  document.getElementById("view-race").classList.add("hidden");
  document.getElementById("view-auth").classList.remove("hidden");
  document.getElementById("topbar").classList.add("hidden");
  document.getElementById("adBanner").classList.add("hidden");
  window.scrollTo(0,0);
}

/* demo account seed (kabhi crash na kare) */
(function seedDemo(){
  try{
    const accs=loadAccs();
    if(!accs["demo@apexracing.gg"]){
      accs["demo@apexracing.gg"]={pass:hash("demo123"),profile:{uid:"demo_uid",name:"Velocity King",email:"demo@apexracing.gg",provider:"email",country:"India",avatarColor:"#ff2e63"}};
      saveAccs(accs);
    }
  }catch(e){ console.warn("demo seed failed",e); }
})();

/* ───────────── car performance (base + upgrades + kit) ───────────── */
function carById(id){ return D.CARS.find(c=>c.id===id) || D.CARS[0]; }
function effectiveStats(carId){
  const c=carById(carId), up=(S&&S.carUpgrades[carId])||{engine:0,tyres:0,suspension:0,nitro:0,brake:0};
  const cu=(S&&S.carCustom[carId])||{bodykit:"stock"};
  const kit=D.BODYKITS.find(k=>k.id===cu.bodykit)||D.BODYKITS[0];
  const st={spd:c.spd,acc:c.acc,hnd:c.hnd,nit:c.nit,grp:c.grp,topSpeed:c.topSpeed};
  D.PARTS.forEach(p=>{ const lvl=up[p.key]||0; Object.entries(p.bonuses).forEach(([k,arr])=>{
    if(k==="top") st.topSpeed+=arr[lvl]; else st[k]+=arr[lvl]; }); });
  st.spd+=kit.spd||0; st.hnd+=kit.hnd||0;
  ["spd","acc","hnd","nit","grp"].forEach(k=>st[k]=Math.min(100,st[k]));
  return st;
}
function performanceRating(carId){ const s=effectiveStats(carId);
  return Math.round((s.spd+s.acc+s.hnd+s.nit+s.grp)/5); }

/* ───────────── Ads (AdMob demo-mode) ───────────── */
const AdService = {
  banner(){ if(S && S.settings.banner){ $("#adBannerText").textContent=global.AVR_CONFIG.admob.bannerText;
    $("#adBanner").classList.remove("hidden"); } },
  /* rewarded: Promise<true> — user ad dekh ke reward lega */
  rewarded(rewardLabel){
    return new Promise(res=>{
      openModal(`<div class="ad-sim"><div class="ad-tag" style="display:inline-block;background:var(--gold);color:#221a00;font-size:10px;font-weight:900;padding:3px 8px;border-radius:5px">AD · AdMob Rewarded</div>
        <div class="ad-big">📺</div><h2>${esc(rewardLabel)}</h2>
        <p class="muted">Rewarded video ad chal raha hai… (demo mode)<br>Real AdMob ID lagane se yahan asal ad chalega.</p>
        <div class="bar gold" style="margin:16px 0"><i id="adProg" style="width:0%"></i></div>
        <button class="btn btn-ad btn-block" id="adClaim" disabled>⏳ Reward ke liye 3s ruko…</button></div>`);
      let t=0; const iv=setInterval(()=>{ t+=100; const el=document.getElementById("adProg"); if(el) el.style.width=Math.min(100,t/30)+"%";
        if(t>=3000){ clearInterval(iv); const b=document.getElementById("adClaim"); if(b){b.disabled=false;b.textContent="🎁 Claim Reward"; b.onclick=()=>{closeModal();res(true);};} } },100);
    });
  },
  interstitial(cb){
    openModal(`<div class="ad-sim"><div class="ad-tag" style="display:inline-block;background:var(--gold);color:#221a00;font-size:10px;font-weight:900;padding:3px 8px;border-radius:5px">AD · AdMob Interstitial</div>
      <div class="ad-big">🚀</div><h2>Turbo Fuel X</h2><p class="muted">Race khatam! Ad band karke aage badho.<br><small>Real build me: ca-app-pub-XXXX interstitial ID (config.js)</small></p>
      <button class="btn btn-ghost btn-block ad-skip" id="adSkip" disabled>✕ Band karo (3s)…</button></div>`);
    setTimeout(()=>{ const b=document.getElementById("adSkip"); if(b){b.disabled=false;b.textContent="✕ Ad band karo"; b.classList.add("btn-primary");} },3000);
    document.addEventListener("click",function h(e){ if(e.target.id==="adSkip"){ document.removeEventListener("click",h); closeModal(); cb&&cb(); } });
  }
};

/* ───────────── Worldwide leaderboard (seeded global field) ───────────── */
const LB_BOTS = (()=>{ 
  const names=[["ShadowFox","🇺🇸 United States"],["AaravPro","🇮🇳 India"],["TurboTina","🇬🇧 UK"],["KenjiDrift","🇯🇵 Japan"],["NitroNinja","🇩🇪 Germany"],["PriyaSpeeds","🇮🇳 India"],["GhostRider99","🇧🇷 Brazil"],["LeoMax","🇫🇷 France"],["ZoyaZoom","🇦🇪 UAE"],["BlazeItz","🇦🇺 Australia"],["RahulRacer","🇮🇳 India"],["SofiaGT","🇮🇹 Italy"],["OmarOctane","🇸🇦 Saudi Arabia"],["MiaMotion","🇰🇷 South Korea"],["ArjunApex","🇮🇳 India"],["VikramV8","🇮🇳 India"],["ElenaEdge","🇪🇸 Spain"],["KaitoKing","🇯🇵 Japan"],["DesiDriver","🇮🇳 India"],["LucasLMP","🇳🇱 Netherlands"],["AnanyaAce","🇮🇳 India"],["RexRally","🇨🇦 Canada"],["FatimaFast","🇵🇰 Pakistan"],["DiegoDrift","🇲🇽 Mexico"]];
  const rnd=mulberryLB(42);
  return names.map((n,i)=>({name:n[0],country:n[1],score:Math.round(92000 - i*1650 - rnd()*900),level:38-i%18,wins:Math.round(420-i*11-rnd()*30)}));
  function mulberryLB(s){return function(){s|=0;s=s+0x6D2B79F5|0;let t=Math.imul(s^s>>>15,1|s);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296;}}
})();
function leaderboard(tab){
  let rows = LB_BOTS.map(b=>({...b}));
  if(S) rows.push({name:S.user.name+" (You)", country:flagOf(S.user.country), score:playerScore(), level:levelInfo(S.xp).level, wins:S.stats.wins, me:true});
  if(tab==="india") rows=rows.filter(r=>r.country.includes("India"));
  if(tab==="friends") rows=rows.filter(r=>["India","United States","Japan"].some(c=>r.country.includes(c))||r.me);
  rows.sort((a,b)=>b.score-a.score);
  return rows;
}
function flagOf(c){ const m={"India":"🇮🇳 India","United States":"🇺🇸 United States","Japan":"🇯🇵 Japan","UK":"🇬🇧 UK"}; return m[c]||("🌍 "+(c||"India")); }

/* ───────────── modal / topbar ───────────── */
function openModal(html){ const m=$("#modal"); $("#modalCard").innerHTML=html; m.classList.remove("hidden"); }
function closeModal(){ $("#modal").classList.add("hidden"); }
function confirmModal(title,body,btnTxt,onYes){
  openModal(`<h2>${title}</h2><p class="muted" style="margin:8px 0 6px">${body}</p>
    <button class="btn btn-primary btn-block" id="cmYes">${btnTxt}</button>
    <button class="btn btn-ghost btn-block" onclick="closeModal()">Cancel</button>`);
  document.getElementById("cmYes").onclick=()=>{ closeModal(); onYes(); };
}
function updateTopbar(){
  if(!S) return;
  $("#uiCoins").textContent=fmt(S.coins); $("#uiGems").textContent=fmt(S.gems);
  $("#uiLevel").textContent="Lv "+levelInfo(S.xp).level;
  const av=$("#uiAvatar"); av.textContent=(S.user.name||"A")[0].toUpperCase();
  av.style.background=S.user.avatarColor||"#ff2e63";
}
function spend(coins,gems){
  if(coins && S.coins<coins) return false;
  if(gems && S.gems<gems) return false;
  if(coins) S.coins-=coins; if(gems) S.gems-=gems;
  return true;
}
function grantXP(n){
  const before=levelInfo(S.xp).level; S.xp+=n; const after=levelInfo(S.xp).level;
  if(after>before){ S.gems+=10*(after-before); toast(`🎉 LEVEL UP! Level ${after} — +${10*(after-before)} 💎 gems mile`); }
}

global.closeModal = closeModal; global.openModal = openModal; /* inline onclick="closeModal()" ke liye */
global.AVR = { $, fmt, fmtTime, esc, toast, hash, levelInfo, defaultSave, loadSave, persist,
  playerScore, initFirebase, authLogin, authRegister, authGoogle, authGuest, restoreSession, logout,
  carById, effectiveStats, performanceRating, AdService, leaderboard, openModal, closeModal,
  confirmModal, updateTopbar, spend, grantXP, storage, get state(){return S;}, set state(v){S=v;}, isFirebase:()=>firebaseReady };
})(window);
