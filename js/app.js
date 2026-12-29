/* ══ Apex Velocity Racing — app: auth, pages, shop, garage, tracks, leaderboard ══ */
(function(global){
"use strict";
const AVR=global.AVR, D=global.AVR_DATA;
const $=s=>document.querySelector(s);
/* services ke helpers ke aliases — templates me esc()/toast() bare use hote hain.
   (Inke bina login ke baad Home render crash ho jata tha — smoke test me pakda gaya.) */
const esc=AVR.esc, toast=AVR.toast, fmt=AVR.fmt, fmtTime=AVR.fmtTime;
const S=()=>AVR.state;
let activeEngine='2d';
function destroyActiveRace(){ if(activeEngine==='3d'&&window.Race3D) Race3D.destroy(); else if(window.RaceGame) RaceGame.destroy(); }
let ui={garageFilter:"ALL",garageOwned:"all",garageQ:"",shopTab:"upgrades",custTab:"paint",custCar:null,lbTab:"world",
        trackQ:"",trackBiome:"all",trackLeague:"all",trackStatus:"all",preCar:null,lastResult:null,doubled:false,detailCar:null,gDetailTab:"upgrades",ikArm:true,raceMode:"3d",fxGrade:"cinematic",fxWind:1,fxFog:0.002,fxBlur:0.35,fxPoissonSeed:42};

/* ───────────── small renders ───────────── */
const clsRank={D:0,C:1,B:2,A:3,S:4,SS:5,HYPER:6};
function bar(label,val,max,cls,suffix){
  const pct=Math.min(100,Math.round(val/max*100));
  return `<div class="sbar"><div class="lab"><span>${label}</span><b>${val}${suffix||""}</b></div><div class="bar ${cls||""}"><i style="width:${pct}%"></i></div></div>`;
}
function diffDots(n){ let s='<span class="diff">'; for(let i=0;i<5;i++) s+=`<i class="${i<n?"on":""}"></i>`; return s+"</span>"; }
function priceHTML(car){
  if(car.gems) return `<span class="price-tag">💎 ${AVR.fmt(car.gems)}</span>`;
  if(car.price) return `<span class="price-tag">🪙 ${AVR.fmt(car.price)}</span>`;
  return `<span style="color:var(--green);font-weight:900">FREE 🏁</span>`;
}
function drawCarCanvases(scope){
  (scope||document).querySelectorAll("canvas[data-car]").forEach(cv=>{
    const car=AVR.carById(cv.dataset.car);
    const owned=S()&&S().ownedCars.includes(car.id);
    const cust=owned?S().carCustom[car.id]:{color:car.color,finish:"gloss",bodykit:"stock",spoiler:"none",rims:"std",neon:"off"};
    AVR_CARRENDER.drawCarSide(cv,car,cust);
  });
}
function carCardHTML(car,opts){
  opts=opts||{};
  const owned=S().ownedCars.includes(car.id), selected=S().selectedCar===car.id;
  const st=AVR.effectiveStats(car.id), rating=AVR.performanceRating(car.id);
  const price=owned?`<span class="pill" style="border-color:rgba(46,230,107,.4);background:rgba(46,230,107,.12);color:#7dffab">OWNED ✓</span>`:
    car.gems?`<span class="price-tag">💎 ${AVR.fmt(car.gems)}</span>`:`<span class="price-tag">🪙 ${AVR.fmt(car.price)}</span>`;
  return `<div class="card car-card ${selected?"selected":""}">
    ${owned?'<span class="owned-tag">OWNED ✓</span>':`<span class="lock-tag">🔒 ${car.cls} CLASS</span>`}
    <canvas data-car="${car.id}" width="520" height="172" onclick="openGarageDetail('${car.id}')"></canvas>
    <div class="car-body">
      <div style="display:flex;justify-content:space-between;align-items:center;gap:8px">
        <span class="car-name">${esc(car.name)}</span><span class="cls cls-${car.cls}">${car.cls}</span>
      </div>
      <div class="car-meta"><span class="pill">${car.type.toUpperCase()}</span><span class="pill gold">⭐ ${rating}</span>${price}</div>
      <div class="spec-line"><span>Top speed</span><b>${st.topSpeed} km/h</b></div>
      <div class="spec-line"><span>Engine</span><b>${esc(car.engine)}</b></div>
      <div class="spec-line"><span>Drivetrain</span><b>${car.drive}</b></div>
      ${bar("Speed",st.spd,100,"")}${bar("Handling",st.hnd,100,"green")}
      <div style="display:flex;gap:8px;margin-top:11px">
        ${owned?`<button class="btn ${selected?"btn-ghost":"btn-cyan"} btn-sm" style="flex:1" onclick="event.stopPropagation();selectCar('${car.id}')">${selected?"✓ Selected":"Select Car"}</button>`
               :`<button class="btn btn-primary btn-sm" style="flex:1" onclick="event.stopPropagation();buyCar('${car.id}')">🛒 Buy ${car.gems?"💎":"🪙"}</button>`}
        <button class="btn btn-ghost btn-sm" onclick="openGarageDetail('${car.id}')">Details</button>
      </div>
    </div></div>`;
}

/* ───────────── routing ───────────── */
let currentPage="home";
function showPage(page,param){
  if(!S()) return;
  stopPreviewAnims();
  currentPage=page;
  const navMap={home:"home",tracks:"tracks",trackDetail:"tracks",garage:"garage",garageDetail:"garage",customize:"garage",shop:"shop",leaderboard:"leaderboard",profile:"leaderboard",stats:"leaderboard",fxlab:"home"};
  document.querySelectorAll("#bottomNav button").forEach(b=>b.classList.toggle("active",b.dataset.nav===navMap[page]));
  const pg=$("#page");
  const renderers={home:renderHome,garage:renderGarage,garageDetail:()=>renderGarageDetail(param||S().selectedCar),
    customize:()=>renderCustomize(param),shop:renderShop,tracks:renderTracks,trackDetail:()=>renderTrackDetail(param),
    leaderboard:renderLeaderboard,profile:renderProfile,stats:renderStats,fxlab:renderFxLab};
  pg.innerHTML=(renderers[page]||renderHome)();
  window.scrollTo({top:0});
  drawCarCanvases(pg);
  const post={tracks:updateTrackGrid,home:postHome,trackDetail:()=>drawTrackMap(param),customize:postCustomize,garageDetail:postGarageDetail,leaderboard:()=>{},fxlab:startFxLab}[page];
  if(post) post();
}

/* ═══════════════ HOME ═══════════════ */
function nextTrackIdx(){
  const done=id=>!!S().trackBest[id];
  for(let i=0;i<Math.min(S().unlocked,250);i++) if(!done(D.TRACKS[i].id)) return i;
  return Math.min(S().unlocked-1,249);
}
function renderHome(){
  const s=S(), L=AVR.levelInfo(s.xp), car=AVR.carById(s.selectedCar), st=AVR.effectiveStats(car.id);
  const nt=D.TRACKS[nextTrackIdx()], nb=D.biomeOf(nt), done=Object.keys(s.trackBest).length;
  const owned=s.ownedCars.map(id=>AVR.carById(id));
  return `
  <div class="hero-race">
    <canvas id="heroCar" class="hero-car" width="640" height="210"></canvas>
    <div class="pill gold" style="position:relative;z-index:1">🏁 ${esc(nt.league)} · NEXT RACE</div>
    <h2 style="position:relative;z-index:1;margin-top:10px">${esc(nt.name)}<br><span>${nb.icon} ${nb.name} · ${nt.lengthKm} km</span></h2>
    <p>Reward 🪙 ${AVR.fmt(nt.reward)} · Traffic zyada, mod tez — apni ${esc(car.name)} taiyaar hai? Nitro dabao aur pehle finish karo! 🏆</p>
    <button class="btn btn-primary btn-big" onclick="showPage('trackDetail',${nt.idx})">▶ RACE NOW</button>
    <button class="btn btn-ghost btn-big" onclick="showPage('tracks')">🛣️ All 250 Tracks</button>
  </div>

  <div class="grid2 mt">
    <div class="card xp-card">
      <div class="lvl-ring" style="--p:${L.pct}"><div><div>Lv ${L.level}<small>LEVEL</small></div></div></div>
      <div style="flex:1;min-width:180px">
        <b style="font-size:17px">${esc(s.user.name)}</b> <span class="pill">${L.title}</span>
        <div class="bar" style="margin-top:9px"><i style="width:${L.pct}%"></i></div>
        <p class="small muted" style="margin-top:5px">XP ${AVR.fmt(L.into)} / ${AVR.fmt(L.span)} · Agla level: ${AVR.fmt(L.span-L.into)} XP</p>
        <p class="small muted">🛣️ Tracks complete: <b style="color:var(--txt)">${done}/250</b> · 🚗 Cars owned: <b style="color:var(--txt)">${s.ownedCars.length}/32</b></p>
      </div>
    </div>
    <div class="card">
      <div style="display:flex;justify-content:space-between;align-items:center">
        <b>🚗 Current Car — ${esc(car.name)}</b><span class="cls cls-${car.cls}">${car.cls}</span>
      </div>
      <canvas data-car="${car.id}" width="520" height="150" style="width:100%;border-radius:12px;margin:8px 0"></canvas>
      ${bar("Speed",st.spd,100,"")}${bar("Accel",st.acc,100,"gold")}${bar("Handling",st.hnd,100,"green")}
      <div class="btn-row">
        <button class="btn btn-cyan btn-sm" onclick="showPage('garageDetail','${car.id}')">🔧 Upgrade</button>
        <button class="btn btn-ghost btn-sm" onclick="showPage('customize','${car.id}')">🎨 Customize</button>
        <button class="btn btn-ghost btn-sm" onclick="showPage('garage')">🚗 Switch Car</button>
      </div>
    </div>
  </div>

  <div class="stat-tiles mt">
    ${[["🏁","Races",s.stats.races],["🏆","Wins",s.stats.wins],["⚡","Top Speed",s.stats.topSpeed+" km/h"],["🛣️","Distance",s.stats.distanceKm.toFixed(1)+" km"],["🪙","Coins Earned",AVR.fmt(s.stats.coinsEarned)]]
      .map(t=>`<div class="card tile"><span class="ico">${t[0]}</span><b>${t[2]}</b><small>${t[1]}</small></div>`).join("")}
  </div>

  <h3 class="shop-sec-title">🎮 Game Menu</h3>
  <div class="quick-grid">
    ${[["🛣️","Tracks (250)","showPage('tracks')"],["🚗","Garage","showPage('garage')"],["🎨","Customize","showPage('customize')"],["🛒","Shop","showPage('shop')"],
       ["🏆","Leaderboard","showPage('leaderboard')"],["📊","My Stats","showPage('stats')"],["👤","Profile","showPage('profile')"],["🛠","FX Lab","showPage('fxlab')"]]
      .map(q=>`<button class="quick" onclick="${q[2]}"><span>${q[0]}</span>${q[1]}</button>`).join("")}
  </div>

  <h3 class="shop-sec-title">🚗 My Cars (${owned.length}) — tap karke switch karo</h3>
  <div class="grid3">${owned.map(c=>carCardHTML(c)).join("")}
    <button class="quick" style="min-height:180px" onclick="showPage('shop')"><span>➕</span><b style="font-size:17px">New Car Lo</b><small class="muted">Shop me ${32-owned.length} cars bachi hain</small></button>
  </div>

  <div class="rewarded-card mt"><span style="font-size:36px">🎁</span>
    <div style="flex:1"><b>Daily Reward — Free me kamai!</b><p class="small muted">Rewarded ad dekho aur turant coins pao. Coins se upgrades, nayi cars aur paints unlock karo.</p></div>
    <button class="btn btn-ad" onclick="rewardedCoins()">📺 +1,500 🪙</button>
  </div>`;
}
function postHome(){
  const cv=$("#heroCar"); if(cv) AVR_CARRENDER.drawCarSide(cv,AVR.carById(S().selectedCar),S().carCustom[S().selectedCar]);
}

/* ═══════════════ GARAGE ═══════════════ */
function renderGarage(){
  const classes=["ALL","D","C","B","A","S","SS","HYPER"];
  return `<div class="page-head"><div><h2>🚗 Garage</h2><p>${S().ownedCars.length} owned · ${32-S().ownedCars.length} locked · Car select karo, upgrade karo, race karo</p></div>
    <button class="btn btn-ghost" onclick="showPage('customize')">🎨 Customize Current</button></div>
  <div class="toolbar"><input class="search-inp" placeholder="🔍 Car dhoondho… (e.g. Muscle, EV, GT)" value="${esc(ui.garageQ)}" oninput="ui.garageQ=this.value;document.getElementById('garageGrid').innerHTML=garageGridHTML();drawCarCanvases(document.getElementById('garageGrid'))">
    <select class="inp" style="width:auto;margin:0" onchange="ui.garageOwned=this.value;document.getElementById('garageGrid').innerHTML=garageGridHTML();drawCarCanvases(document.getElementById('garageGrid'))">
      <option value="all" ${ui.garageOwned==="all"?"selected":""}>All Cars (32)</option>
      <option value="owned" ${ui.garageOwned==="owned"?"selected":""}>My Cars</option>
      <option value="locked" ${ui.garageOwned==="locked"?"selected":""}>Locked</option></select></div>
  <div class="class-filter">${classes.map(c=>`<button class="${ui.garageFilter===c?"active":""}" onclick="ui.garageFilter='${c}';showPage('garage')">${c==="ALL"?"All Classes":c}</button>`).join("")}</div>
  <div class="grid3" id="garageGrid">${garageGridHTML()}</div>`;
}
function garageGridHTML(){
  const q=ui.garageQ.toLowerCase();
  const list=D.CARS.filter(c=>{
    if(ui.garageFilter!=="ALL"&&c.cls!==ui.garageFilter) return false;
    if(ui.garageOwned==="owned"&&!S().ownedCars.includes(c.id)) return false;
    if(ui.garageOwned==="locked"&&S().ownedCars.includes(c.id)) return false;
    if(q&&!(c.name+" "+c.type+" "+c.engine+" "+c.cls).toLowerCase().includes(q)) return false;
    return true;
  });
  return list.length?list.map(c=>carCardHTML(c)).join(""):`<div class="empty" style="grid-column:1/-1"><span class="big">🔍</span>Is filter me koi car nahi mili</div>`;
}
function selectCar(id){
  S().selectedCar=id; AVR.persist(); toast(`🚗 ${esc(AVR.carById(id).name)} selected! Ab race iska number hai 🏁`);
  if(["garage","home"].includes(currentPage)) showPage(currentPage);
}
function buyCar(id){
  const car=AVR.carById(id); if(S().ownedCars.includes(id)) return;
  const cost=car.gems?`💎 ${AVR.fmt(car.gems)} gems`:`🪙 ${AVR.fmt(car.price)} coins`;
  AVR.confirmModal(`🛒 ${esc(car.name)} khareedein?`,`<span class="cls cls-${car.cls}">${car.cls}</span> ${esc(car.engine)} · ${car.drive} · ${car.topSpeed} km/h<br>Price: <b style="color:var(--gold)">${cost}</b><br><span class="small">Balance: 🪙 ${AVR.fmt(S().coins)} · 💎 ${AVR.fmt(S().gems)}</span>`,
    car.gems?"💎 Buy with Gems":"🪙 Buy Now",()=>{
      if(!AVR.spend(car.price,car.gems)){ toast(car.gems?"💎 Gems kam hain! Shop se gems lo ya rewarded ad dekho":"🪙 Coins kam hain! Race jeeto ya rewarded ad dekho 📺"); return; }
      S().ownedCars.push(id); S().selectedCar=id;
      if(!S().ownedPaints.includes(car.color)) S().ownedPaints.push(car.color);
      AVR.persist(); toast(`🎉 ${esc(car.name)} tumhari ho gayi! Garage me selected hai 🚗💨`);
      if(currentPage.startsWith("garage")) showPage(currentPage==="garageDetail"?"garage":"garageDetail",id); else showPage("garage");
    });
}
function openGarageDetail(id){ ui.detailCar=id; showPage("garageDetail",id); }
function renderGarageDetail(id){
  if(!S().ownedCars.includes(id)&&!AVR.carById(id)) id=S().selectedCar;
  const car=AVR.carById(id), owned=S().ownedCars.includes(id), st=AVR.effectiveStats(id);
  const up=S().carUpgrades[id]||{}; const cust=S().carCustom[id]||{};
  return `<button class="btn btn-ghost btn-sm mb" onclick="showPage('garage')">← Garage</button>
  <div class="page-head"><div><h2>${esc(car.name)}</h2><p><span class="cls cls-${car.cls}">${car.cls} CLASS</span> · ${esc(car.type.toUpperCase())} · ${esc(car.engine)} · ${car.drive}</p></div>
    <span class="pill gold">⭐ Rating ${AVR.performanceRating(id)}/100</span></div>
  <div class="garage-layout">
    <div>
      <div class="big-car-wrap"><canvas data-car="${car.id}" width="760" height="240" data-bigcar="1"></canvas></div>
      ${bar("🚀 Speed",st.spd,100,"")}${bar("⚡ Acceleration",st.acc,100,"gold")}${bar("🎯 Handling",st.hnd,100,"green")}${bar("🔥 Nitro",st.nit,100,"")}${bar("🛞 Grip",st.grp,100,"")}
      <div class="card mt"><div class="kv"><span>Top Speed</span><b>${st.topSpeed} km/h</b></div>
        <div class="kv"><span>Base top speed</span><b>${car.topSpeed} km/h</b></div>
        <div class="kv"><span>Paint</span><b>${esc((D.PAINTS.find(p=>p.hex===cust.color)||{}).name||cust.color||"—")} · ${cust.finish||"gloss"}</b></div>
        <div class="kv"><span>Body kit</span><b>${esc((D.BODYKITS.find(k=>k.id===cust.bodykit)||{}).name||"Stock")}</b></div></div>
      <div class="btn-row">
        ${owned?`<button class="btn btn-primary" onclick="pickTrackForCar('${car.id}')">🏁 Is Car Se Race Karo</button>`:`<button class="btn btn-primary" onclick="buyCar('${car.id}')">🛒 Buy — ${car.gems?"💎 "+AVR.fmt(car.gems):"🪙 "+AVR.fmt(car.price)}</button>`}
        ${owned&&S().selectedCar!==car.id?`<button class="btn btn-cyan" onclick="selectCar('${car.id}');showPage('garageDetail','${car.id}')">✓ Select Car</button>`:""}
        ${owned?`<button class="btn btn-ghost" onclick="showPage('customize','${car.id}')">🎨 Customize</button>`:""}
        ${owned?`<button class="btn btn-ghost" onclick="toggleIkArm()">🤖 IK Arm ${ui.ikArm===false?"OFF":"ON"}</button>`:""}
      </div>
    </div>
    <div class="card"><h3 style="font-family:Orbitron;margin-bottom:6px">🔧 Upgrades</h3>
      <p class="small muted">Har part ke 5 levels (0–4). Upgrade = zyada speed, grip, nitro!</p>
      ${D.PARTS.map(p=>upgradeRowHTML(car.id,p)).join("")}
      ${owned?`<button class="btn btn-ghost btn-block" onclick="showPage('shop')">🛒 Shop me saare parts dekho</button>`:`<p class="small muted" style="margin-top:10px">🔒 Pehle car khareedo, phir upgrades unlock honge.</p>`}
    </div>
  </div>`;
}
function upgradeRowHTML(carId,p){
  const up=S().carUpgrades[carId]||{}, lvl=up[p.key]||0, maxed=lvl>=4;
  const cost=maxed?0:D.PART_COST[lvl+1];
  const pips=[0,1,2,3,4].map(i=>`<i class="${i<lvl?"on "+(i>=2?"hot":""):""}"></i>`).join("");
  const owned=S().ownedCars.includes(carId);
  return `<div class="upg-row"><div class="upg-ico">${p.icon}</div><div class="mid">
    <b>${p.name}</b> <span class="small muted">Lv ${lvl} · ${esc(p.names[lvl])}</span>
    <div class="pips">${pips}</div><p class="small muted" style="margin-top:3px">${p.desc}</p></div>
    ${maxed?`<span class="pill gold">MAX ★</span>`:`<button class="btn btn-cyan btn-sm" ${owned?"":"disabled"} onclick="buyUpgrade('${carId}','${p.key}')">🪙 ${AVR.fmt(cost)}</button>`}
  </div>`;
}
function postGarageDetail(){ startIkPreview(document.querySelector('[data-bigcar]')); }
function buyUpgrade(carId,key){
  const up=S().carUpgrades[carId], lvl=up[key]||0; if(lvl>=4) return;
  const cost=D.PART_COST[lvl+1], part=D.PARTS.find(p=>p.key===key);
  if(!AVR.spend(cost,0)){ toast(`🪙 Coins kam hain! Upgrade cost 🪙 ${AVR.fmt(cost)} — race jeeto ya 📺 ad se coins lo`); return; }
  up[key]=lvl+1; AVR.persist();
  toast(`${part.icon} ${part.name} → Lv ${lvl+1}: ${esc(part.names[lvl+1])}!`);
  showPage("garageDetail",carId);
}
function pickTrackForCar(carId){
  S().selectedCar=carId; AVR.persist();
  showPage("trackDetail",nextTrackIdx());
}

/* ═══════════════ CUSTOMIZE ═══════════════ */
function renderCustomize(param){
  const carId=(param&&S().ownedCars.includes(param))?param:(ui.custCar&&S().ownedCars.includes(ui.custCar))?ui.custCar:S().selectedCar;
  ui.custCar=carId;
  const car=AVR.carById(carId), cust=S().carCustom[carId];
  const tabs=[["paint","🎨 Paint"],["finish","✨ Finish"],["body","🚗 Body Kit"],["spoiler","🪽 Spoiler"],["rims","🛞 Rims"],["neon","💡 Neon"]];
  return `<div class="page-head"><div><h2>🎨 Customization</h2><p>${esc(car.name)} ko apne style me badlo — paint, kit, spoiler, rims, neon glow</p></div>
   <select class="inp" style="width:auto;margin:0" onchange="showPage('customize',this.value)">${S().ownedCars.map(id=>`<option value="${id}" ${id===carId?"selected":""}>${esc(AVR.carById(id).name)}</option>`).join("")}</select></div>
  <div class="garage-layout">
    <div class="cust-preview"><div class="big-car-wrap"><canvas id="custCanvas" data-car="${car.id}" width="760" height="240"></canvas></div>
      <div class="card mt"><div class="kv"><span>Rating</span><b>⭐ ${AVR.performanceRating(carId)}/100</b></div>
      <div class="kv"><span>Paint</span><b>${esc((D.PAINTS.find(p=>p.hex===cust.color)||{}).name||cust.color)}</b></div>
      <div class="kv"><span>Kit / Spoiler</span><b>${esc((D.BODYKITS.find(k=>k.id===cust.bodykit)||{}).name||"Stock")} · ${esc((D.SPOILERS.find(k=>k.id===cust.spoiler)||{}).name||"—")}</b></div>
      <button class="btn btn-primary btn-block" onclick="showPage('trackDetail',${nextTrackIdx()})">🏁 Race With This Look</button>
      <button class="btn btn-ghost btn-block" onclick="toggleIkArm()">🤖 IK Mechanic Arm ${ui.ikArm===false?"OFF":"ON"}</button></div></div>
    <div class="card">
      <div class="tabs" style="margin-bottom:6px">${tabs.map(t=>`<button class="${ui.custTab===t[0]?"active":""}" onclick="ui.custTab='${t[0]}';showPage('customize','${carId}')">${t[1]}</button>`).join("")}</div>
      <div id="custBody">${custBodyHTML(carId,cust)}</div>
    </div>
  </div>`;
}
function postCustomize(){ drawCarCanvases($("#page")); startIkPreview(document.getElementById("custCanvas")); }
function ownedStyle(kind,idOrHex){
  const s=S();
  if(kind==="paint") return s.ownedPaints.includes(idOrHex);
  if(kind==="body") return s.ownedKits.includes(idOrHex);
  if(kind==="spoiler") return s.ownedSpoilers.includes(idOrHex);
  if(kind==="rims") return s.ownedRims.includes(idOrHex);
  if(kind==="neon") return s.ownedNeons.includes(idOrHex);
  return false;
}
function costOf(item){ return item.gems?{gems:item.gems,label:"💎 "+item.gems}:{coins:item.coins||0,label:"🪙 "+AVR.fmt(item.coins||0)}; }
function buyStyle(kind,key){
  const s=S(), carId=ui.custCar, cust=s.carCustom[carId];
  let item;
  if(kind==="paint"){ item=D.PAINTS.find(p=>p.hex===key);
    if(!AVR.spend(item.coins,item.gems)){ toast(item.gems?"💎 Gems kam hain! Shop se lo":"🪙 Coins kam hain! Race/ad se kamao"); return; }
    if(!s.ownedPaints.includes(key)) s.ownedPaints.push(key); cust.color=key;
  } else if(kind==="body"){ item=D.BODYKITS.find(k=>k.id===key);
    if(!AVR.spend(item.coins,item.gems)){ toast(item.gems?"💎 Gems kam hain!":"🪙 Coins kam hain!"); return; }
    if(!s.ownedKits.includes(key)) s.ownedKits.push(key); cust.bodykit=key;
  } else if(kind==="spoiler"){ item=D.SPOILERS.find(k=>k.id===key);
    if(!AVR.spend(item.coins,item.gems)){ toast(item.gems?"💎 Gems kam hain!":"🪙 Coins kam hain!"); return; }
    if(!s.ownedSpoilers.includes(key)) s.ownedSpoilers.push(key); cust.spoiler=key;
  } else if(kind==="rims"){ item=D.RIMS.find(k=>k.id===key);
    if(!AVR.spend(item.coins,item.gems)){ toast(item.gems?"💎 Gems kam hain!":"🪙 Coins kam hain!"); return; }
    if(!s.ownedRims.includes(key)) s.ownedRims.push(key); cust.rims=key;
  } else if(kind==="neon"){ item=D.NEONS.find(k=>k.id===key);
    if(!AVR.spend(item.coins,item.gems)){ toast(item.gems?"💎 Gems kam hain!":"🪙 Coins kam hain!"); return; }
    if(!s.ownedNeons.includes(key)) s.ownedNeons.push(key); cust.neon=key;
  }
  AVR.persist(); toast("✨ Style apply ho gaya! Preview dekho 🎨");
  showPage("customize",carId);
}
function applyStyle(kind,key){
  const s=S(), cust=s.carCustom[ui.custCar];
  if(kind==="paint") cust.color=key; else if(kind==="finish") cust.finish=key;
  else if(kind==="body") cust.bodykit=key; else if(kind==="spoiler") cust.spoiler=key;
  else if(kind==="rims") cust.rims=key; else if(kind==="neon") cust.neon=key;
  AVR.persist(); showPage("customize",ui.custCar);
}
function custBodyHTML(carId,cust){
  const t=ui.custTab;
  if(t==="paint") return `<div class="cust-sec"><h4>🎨 Paint Colour (${D.PAINTS.length} colours)</h4>
    <p class="small muted">🔒 wala colour khareedne se hamesha ke liye unlock hota hai.</p>
    <div class="swatch-grid paint-row">${D.PAINTS.map(p=>{ const own=ownedStyle("paint",p.hex)||cust.color===p.hex; const sel=cust.color===p.hex;
      return `<button class="color-swatch ${sel?"sel":""}" title="${esc(p.name)}" style="background:${p.hex}" onclick="${own?`applyStyle('paint','${p.hex}')`:`buyStyle('paint','${p.hex}')`}">${own?"":`<span class="lock">${p.gems?"💎":"🔒"}</span>`}</button>`;}).join("")}</div>
    <p class="small muted" style="margin-top:8px">Selected: <b style="color:var(--txt)">${esc((D.PAINTS.find(p=>p.hex===cust.color)||{}).name||cust.color)}</b> · Keemat colour ke neeche tooltip me · khareedne ke liye 🔒 colour tap karo</p>
    ${D.PAINTS.filter(p=>cust.color===p.hex).map(p=>`<p class="small">💰 ${p.gems?"Gems: 💎 "+p.gems:"Coins: 🪙 "+AVR.fmt(p.coins)}</p>`).join("")}</div>`;
  if(t==="finish") return `<div class="cust-sec"><h4>✨ Paint Finish</h4><div class="opt-grid">${D.FINISHES.map(f=>`<button class="opt-btn ${cust.finish===f.id?"sel":""}" onclick="applyStyle('finish','${f.id}')">${f.name}<small>${f.desc} · ${f.mult}× style</small></button>`).join("")}</div></div>`;
  const listMap={body:[D.BODYKITS,"bodykit"],spoiler:[D.SPOILERS,"spoiler"],rims:[D.RIMS,"rims"],neon:[D.NEONS,"neon"]};
  const [list,field]=listMap[t];
  const icons={body:"🚗",spoiler:"🪽",rims:"🛞",neon:"💡"};
  return `<div class="cust-sec"><h4>${icons[t]} ${t==="body"?"Body Kit":t==="spoiler"?"Spoiler":t==="rims"?"Rims":"Neon Underglow"}</h4>
   <div class="opt-grid">${list.map(it=>{ const own=ownedStyle(t,it.id); const sel=cust[field]===it.id; const c=costOf(it);
    return `<button class="opt-btn ${sel?"sel":""}" onclick="${own?`applyStyle('${t}','${it.id}')`:`buyStyle('${t}','${it.id}')`}">${esc(it.name)} ${own?"":"🔒"}
      <small>${esc(it.desc||"")}${it.spd?` · +${it.spd} SPD +${it.hnd} HND`:""} · ${own?(sel?"EQUIPPED ✓":"owned — tap to apply"):c.label}</small></button>`;}).join("")}</div></div>`;
}

/* ═══════════════ SHOP ═══════════════ */
function renderShop(){
  const tabs=[["upgrades","🔧 Upgrades"],["cars","🚗 Cars"],["style","🎨 Style & Parts"],["gems","💎 Gems"]];
  return `<div class="page-head"><div><h2>🛒 Shop</h2><p>Upgrades · Cars · Paints · Body kits · Gems — sab yahan</p></div>
   <span class="pill gold">🪙 ${AVR.fmt(S().coins)}</span><span class="pill">💎 ${AVR.fmt(S().gems)}</span></div>
  <div class="rewarded-card"><span style="font-size:36px">📺</span>
    <div style="flex:1"><b>Free Coins — Rewarded Ad</b><p class="small muted">Ad dekho, 🪙 1,500 coins aur 💎 15 gems bilkul free (demo AdMob rewarded).</p></div>
    <button class="btn btn-ad" onclick="rewardedCoins()">Watch Ad</button></div>
  <div class="tabs mt">${tabs.map(t=>`<button class="${ui.shopTab===t[0]?"active":""}" onclick="ui.shopTab='${t[0]}';showPage('shop')">${t[1]}</button>`).join("")}</div>
  <div id="shopBody">${shopBodyHTML()}</div>`;
}
function shopBodyHTML(){
  const s=S();
  if(ui.shopTab==="upgrades"){
    const carId=s.selectedCar, car=AVR.carById(carId);
    return `<p class="muted mb">Abhi selected car: <b style="color:var(--txt)">${esc(car.name)}</b> (${s.ownedCars.length} owned cars me se) · <button style="color:var(--cyan);font-weight:800" onclick="showPage('garage')">car switch karo →</button></p>
    <div class="grid2">${D.PARTS.map(p=>`<div class="card shop-item">${upgradeRowHTML(carId,p)}</div>`).join("")}</div>`;
  }
  if(ui.shopTab==="cars") return `<p class="muted mb">${32-s.ownedCars.length} cars locked hain — coins/gems se khareedo, garage me switch karo.</p><div class="grid3">${D.CARS.filter(c=>!s.ownedCars.includes(c.id)).slice(0,9).map(c=>carCardHTML(c)).join("")}</div>
    <button class="btn btn-ghost btn-block" onclick="showPage('garage')">🚗 Saari 32 cars garage me dekho</button>`;
  if(ui.shopTab==="style"){
    const sec=(title,items,kind)=>`<h3 class="shop-sec-title">${title}</h3><div class="grid3">${items.map(it=>{
      const own=ownedStyle(kind,it.hex||it.id);
      const c=kind==="paint"?{coins:it.coins,gems:it.gems,label:it.gems?"💎 "+it.gems:"🪙 "+AVR.fmt(it.coins)}:costOf(it);
      const sub=it.desc||"";
      return `<div class="card shop-item">${kind==="paint"?`<div class="color-swatch" style="background:${it.hex};margin-bottom:10px"></div>`:`<div class="ico-big">${kind==="body"?"🚗":kind==="spoiler"?"🪽":kind==="rims"?"🛞":"💡"}</div>`}
        <h4>${esc(it.name)}</h4><p>${esc(sub)}</p>
        ${own?`<span class="pill" style="border-color:rgba(46,230,107,.4);color:#7dffab;background:rgba(46,230,107,.1)">OWNED ✓</span>`:`<button class="btn btn-primary btn-sm" onclick="buyStyleShop('${kind}','${it.hex||it.id}')">${c.label} · Buy</button>`}</div>`;}).join("")}</div>`;
    return sec("🎨 Paint Colours",D.PAINTS,"paint")+sec("🚗 Body Kits",D.BODYKITS,"body")+sec("🪽 Spoilers",D.SPOILERS,"spoiler")+sec("🛞 Rims",D.RIMS,"rims")+sec("💡 Neon Underglow",D.NEONS,"neon");
  }
  /* gems */
  return `<p class="muted mb">Gems = premium cars, paints aur kits. Demo checkout — real build me Google Play Billing lagega.</p>
   <div class="pack-grid">${D.COIN_PACKS.map((p,i)=>`<div class="card pack"><div class="big">💎</div><b>${p.gems} Gems</b><span class="pill gold">${p.tag}</span>
     <p class="small muted" style="margin:8px 0">${p.price} · one-time</p><button class="btn btn-primary btn-block" onclick="buyGemPack(${i})">Buy ${p.price}</button></div>`).join("")}</div>
   <div class="rewarded-card mt"><span style="font-size:32px">📺</span><div style="flex:1"><b>Free gems chahiye?</b><p class="small muted">Rewarded ad dekho → 💎 15 gems free.</p></div><button class="btn btn-ad" onclick="rewardedGems()">Watch Ad</button></div>`;
}
function buyStyleShop(kind,id){
  ui.custCar=S().selectedCar; buyStyle(kind,id);
  if(ui.shopTab!=="style") showPage("shop"); else showPage("customize",S().selectedCar);
}
function buyGemPack(i){
  const p=D.COIN_PACKS[i];
  AVR.confirmModal(`💎 ${p.gems} Gems — ${p.price}`,`Demo checkout: payment gateway yahan lagega (Google Play Billing / Razorpay).<br>Confirm karne se <b>💎 ${p.gems} gems</b> turant milenge.`,`Pay ${p.price} (Demo)`,()=>{
    S().gems+=p.gems; AVR.persist(); toast(`💎 +${p.gems} Gems mil gaye! Balance: ${S().gems}`); showPage("shop");
  });
}
function rewardedCoins(){
  AVR.AdService.rewarded("🪙 +1,500 Coins bilkul FREE!").then(ok=>{ if(ok){ S().coins+=1500; AVR.persist(); toast("🎁 🪙 +1,500 coins mil gaye!"); if(currentPage==="shop"||currentPage==="home") showPage(currentPage); } });
}
function rewardedGems(){
  AVR.AdService.rewarded("💎 +15 Gems bilkul FREE!").then(ok=>{ if(ok){ S().gems+=15; AVR.persist(); toast("🎁 💎 +15 gems mil gaye!"); showPage("shop"); } });
}

/* ═══════════════ TRACKS (250) ═══════════════ */
function renderTracks(){
  const biomeBtns=[["all","🌍 All"],["neon","🌃 Neon"],["desert","🏜️ Desert"],["snow","🏔️ Snow"],["coast","🌴 Coast"],["night","🌙 Night"]];
  return `<div class="page-head"><div><h2>🛣️ Tracks — 250</h2><p>${Object.keys(S().trackBest).length} complete · ${S().unlocked} unlocked · Jeeto aur agla track unlock karo 🔓</p></div>
   <span class="pill gold">👑 ${D.LEAGUES[4]}</span></div>
  <div class="toolbar"><input class="search-inp" id="trackSearch" placeholder="🔍 Track dhoondho… (Agra, Desert, GP)" value="${esc(ui.trackQ)}" oninput="ui.trackQ=this.value;updateTrackGrid()">
   <select class="inp" style="width:auto;margin:0" onchange="ui.trackLeague=this.value;updateTrackGrid()"><option value="all">All Leagues</option>${D.LEAGUES.map((l,i)=>`<option value="${i}" ${ui.trackLeague==String(i)?"selected":""}>${l}</option>`).join("")}</select>
   <select class="inp" style="width:auto;margin:0" onchange="ui.trackStatus=this.value;updateTrackGrid()"><option value="all" ${ui.trackStatus==="all"?"selected":""}>All</option><option value="unlocked" ${ui.trackStatus==="unlocked"?"selected":""}>🔓 Unlocked</option><option value="done" ${ui.trackStatus==="done"?"selected":""}>✅ Completed</option><option value="locked" ${ui.trackStatus==="locked"?"selected":""}>🔒 Locked</option></select></div>
  <div class="tabs">${biomeBtns.map(b=>`<button class="${ui.trackBiome===b[0]?"active":""}" onclick="ui.trackBiome='${b[0]}';showPage('tracks')">${b[1]}</button>`).join("")}</div>
  <div id="trackCount" class="small muted mb"></div>
  <div class="grid3" id="trackGrid"></div>`;
}
function trackLocked(t){ return t.idx>=S().unlocked || AVR.levelInfo(S().xp).level<t.reqLevel; }
function updateTrackGrid(){
  const grid=document.getElementById("trackGrid"); if(!grid) return;
  const L=AVR.levelInfo(S().xp).level, q=ui.trackQ.toLowerCase();
  const list=D.TRACKS.filter(t=>{
    if(ui.trackBiome!=="all"&&t.biome!==ui.trackBiome) return false;
    if(ui.trackLeague!=="all"&&t.tier!==Number(ui.trackLeague)) return false;
    const best=S().trackBest[t.id], locked=trackLocked(t);
    if(ui.trackStatus==="locked"&&!locked) return false;
    if(ui.trackStatus==="unlocked"&&locked) return false;
    if(ui.trackStatus==="done"&&!best) return false;
    if(q&&!(t.name+" "+t.league+" "+D.biomeOf(t).name).toLowerCase().includes(q)) return false;
    return true;
  });
  document.getElementById("trackCount").textContent=`${list.length} tracks dikh rahe hain`;
  grid.innerHTML=list.length?list.map(t=>{
    const b=D.biomeOf(t), best=S().trackBest[t.id], locked=trackLocked(t);
    const stars=best?"★".repeat(best.stars)+"☆".repeat(3-best.stars):"";
    return `<div class="card track-card ${locked?"track-locked":""}" onclick="${locked?`trackLockedMsg(${t.idx})`:`showPage('trackDetail',${t.idx})`}">
      <div class="track-head tl-${t.biome}"><span class="num">#${t.idx+1}</span>${best?`<span class="stars">${stars}</span>`:""}
        ${locked?`<span class="num" style="top:38px">🔒 Lv ${t.reqLevel} / pehle wala jeeto</span>`:""}
        <h3>${b.icon} ${esc(t.name)}</h3></div>
      <div class="track-body">
        <div style="display:flex;justify-content:space-between;align-items:center"><span class="pill">${esc(t.league.split(" ").slice(1).join(" "))}</span>${diffDots(t.difficulty)}</div>
        <p class="small muted" style="margin-top:7px">🛣️ ${t.lengthKm} km · 🚗 ${b.name} · Class ${t.recClass}+</p>
        <p class="small muted">🎁 🪙 ${AVR.fmt(t.reward)} · ⭐ Level ${t.reqLevel} chahiye</p>
        ${best?`<div class="progress-line"><i style="width:100%"></i></div><p class="small" style="margin-top:5px">⏱ Best: <b>${AVR.fmtTime(best.time)}</b> · ${best.pos===1?"🏆 Jeeta!":"Pos #"+best.pos}</p>`
               :locked?`<p class="small" style="margin-top:7px;color:var(--mut)">🔒 Pehle pichhla track jeeto / level badhao</p>`
                      :`<p class="small" style="margin-top:7px;color:var(--green);font-weight:800">▶ Race karne ke liye tap karo</p>`}
      </div></div>`;
  }).join(""):`<div class="empty" style="grid-column:1/-1"><span class="big">🛣️</span>Koi track nahi mila — filter badlo</div>`;
}
function trackLockedMsg(idx){
  const t=D.TRACKS[idx], L=AVR.levelInfo(S().xp).level;
  const reason=t.idx>=S().unlocked?`Pehle Track #${t.idx} ( ${esc(D.TRACKS[t.idx-1].name)} ) jeeto.`:`Level ${t.reqLevel} chahiye — tum abhi Level ${L} ho. Race jeet ke XP badhao!`;
  AVR.openModal(`<div style="font-size:44px">🔒</div><h2>Track Locked</h2><p class="muted" style="margin:8px 0">${esc(t.name)}<br>${reason}</p>
   <button class="btn btn-primary btn-block" onclick="closeModalSafe();showPage('tracks')">🛣️ Tracks Dekho</button>
   <button class="btn btn-ghost btn-block" onclick="closeModalSafe();showPage('trackDetail',${nextTrackIdx()})">▶ Agla Available Race</button>`);
}
function closeModalSafe(){ AVR.closeModal(); }

/* ═══════════════ TRACK DETAIL / PRE-RACE ═══════════════ */
function renderTrackDetail(idx){
  const t=D.TRACKS[idx]||D.TRACKS[0], b=D.biomeOf(t);
  if(!ui.preCar||!S().ownedCars.includes(ui.preCar)) ui.preCar=S().selectedCar;
  const car=AVR.carById(ui.preCar), st=AVR.effectiveStats(car.id);
  const locked=trackLocked(t), best=S().trackBest[t.id];
  const match=clsRank[car.cls]>=clsRank[t.recClass];
  return `<button class="btn btn-ghost btn-sm mb" onclick="showPage('tracks')">← Saare Tracks</button>
  <div class="hero-race" style="padding:22px">
    <span class="pill gold">🏁 TRACK #${t.idx+1} · ${esc(t.league)}</span>
    <h2 style="margin-top:9px">${b.icon} ${esc(t.name)}</h2>
    <p>${b.desc} · ${b.name} biome · Recommended class: <b>${t.recClass}+</b> ${locked?"· 🔒 Locked":""}</p>
    <div style="display:flex;gap:8px;flex-wrap:wrap;position:relative;z-index:1">
      <span class="pill">🛣️ ${t.lengthKm} km</span><span class="pill">🎚️ Difficulty ${diffDots(t.difficulty)}</span>
      <span class="pill gold">🎁 🪙 ${AVR.fmt(t.reward)}</span><span class="pill">⭐ Level ${t.reqLevel}+</span>
      ${best?`<span class="pill" style="color:#7dffab;border-color:rgba(46,230,107,.4)">✅ Best ${AVR.fmtTime(best.time)} · ${"★".repeat(best.stars)}</span>`:""}
    </div>
  </div>
  <div class="grid2 mt">
    <div class="card"><h3 style="font-family:Orbitron;margin-bottom:8px">🗺️ Track Map</h3><canvas id="trackMap" width="560" height="200" style="width:100%;border-radius:12px;background:#0a0d22"></canvas>
      ${bar("🚗 Traffic density",Math.round(t.traffic*100),100,"hot")} ${bar("🌀 Curves / mod",Math.round(t.curves*100),100,"")}${bar("🏁 Length",t.lengthKm,14,"green"," km")}</div>
    <div class="card"><h3 style="font-family:Orbitron;margin-bottom:8px">🚗 Race Car Chuno</h3>
      <p class="small muted">Tumhari ${S().ownedCars.length} cars — tap karke switch karo. ${match?`<span style="color:var(--green);font-weight:800">${esc(car.name)} class match karti hai ✓</span>`:`<span style="color:var(--gold);font-weight:800">⚠ ${esc(car.name)} (${car.cls}) recommended ${t.recClass} se kam hai — jeet mushkil hogi!</span>`}</p>
      <div style="display:flex;gap:8px;overflow-x:auto;padding:8px 2px">${S().ownedCars.map(id=>{const c=AVR.carById(id);return `<button onclick="ui.preCar='${id}';showPage('trackDetail',${t.idx})" style="flex:none;text-align:center;background:${id===ui.preCar?"rgba(0,229,255,.14)":"rgba(255,255,255,.05)"};border:1px solid ${id===ui.preCar?"var(--cyan)":"var(--line)"};border-radius:13px;padding:7px" ><canvas data-car="${id}" width="200" height="66" style="width:150px;border-radius:8px"></canvas><br><b style="font-size:12px">${esc(c.name)}</b><br><span class="cls cls-${c.cls}" style="font-size:9px">${c.cls}</span> <span class="small muted">⭐${AVR.performanceRating(id)}</span></button>`;}).join("")}
        <button class="quick" style="flex:none;width:150px" onclick="showPage('shop')"><span>➕</span>New Car</button></div>
      ${bar("Speed",st.spd,100,"")} ${bar("Acceleration",st.acc,100,"gold")} ${bar("Handling",st.hnd,100,"green")} ${bar("Nitro",st.nit,100,"")}
      <p class="small muted">Top speed ${st.topSpeed} km/h · ${esc(car.engine)} · ${car.drive}</p>
    </div>
  </div>
  <div class="card mt"><h3 style="font-family:Orbitron;margin-bottom:8px">🏎️ Race Mode Chuno</h3>
    <div class="btn-row" style="margin-top:0">
      <button class="btn ${ui.raceMode==='3d'?'btn-primary':'btn-ghost'}" onclick="ui.raceMode='3d';showPage('trackDetail',${t.idx})">🧊 3D Ultra</button>
      <button class="btn ${ui.raceMode==='2d'?'btn-primary':'btn-ghost'}" onclick="ui.raceMode='2d';showPage('trackDetail',${t.idx})">🕹️ 2D Classic</button>
    </div>
    <p class="small muted" style="margin-top:8px">${ui.raceMode==='3d'?'🧊 <b>3D Ultra:</b> real 3D duniya, PBR sports cars, dynamic camera, samundar/pahad, motion blur + color grading. Wahi cars/upgrades/customization yahan lagte hain!':'🕹️ <b>2D Classic:</b> halka canvas mode — purana turbo-2D racing (kamzor device ke liye best).'}</p></div>
  <button class="btn btn-primary btn-big btn-block" ${locked?"disabled":""} onclick="startRace(${t.idx})">${locked?"🔒 Locked — pehle pichhla track jeeto":(ui.raceMode==='3d'?"🏁 START 3D RACE":"🏁 START RACE")}</button>
  <p class="fine-print">🚗 Auto-Gas ON hai — car khud chalegi, bas steer karo! Controls: ← → steer · ↑ gas · ↓ brake · SPACE nitro · ESC pause (mobile par ◀ ▶ GAS buttons) · Race me ⛽ AUTO button se Auto-Gas band/on hota hai</p>`;
}
function drawTrackMap(idx){
  const cv=$("#trackMap"); if(!cv) return; const t=D.TRACKS[idx], ctx=cv.getContext("2d");
  const rnd=(function(s){return function(){s|=0;s=s+0x6D2B79F5|0;let x=Math.imul(s^s>>>15,1|s);x=x+Math.imul(x^x>>>7,61|x)^x;return((x^x>>>14)>>>0)/4294967296;};})(t.seed);
  ctx.clearRect(0,0,cv.width,cv.height);
  const pts=[]; let x=40,y=160;
  for(let i=0;i<=10;i++){ pts.push([x,y]); x+=44+rnd()*8; y=60+rnd()*100; }
  ctx.beginPath(); pts.forEach((p,i)=>i?ctx.lineTo(p[0],p[1]):ctx.moveTo(p[0],p[1]));
  ctx.strokeStyle="#00e5ff"; ctx.lineWidth=7; ctx.lineJoin="round"; ctx.shadowColor="#00e5ff"; ctx.shadowBlur=12; ctx.stroke(); ctx.shadowBlur=0;
  ctx.strokeStyle="rgba(255,255,255,.7)"; ctx.lineWidth=2; ctx.setLineDash([10,8]); ctx.stroke(); ctx.setLineDash([]);
  const dot=(p,c,l)=>{ctx.beginPath();ctx.arc(p[0],p[1],9,0,7);ctx.fillStyle=c;ctx.fill();ctx.fillStyle="#fff";ctx.font="900 12px Inter";ctx.textAlign="center";ctx.fillText(l,p[0],p[1]+4);};
  dot(pts[0],"#2ee66b","S"); dot(pts[pts.length-1],"#ff2e63","F");
  ctx.fillStyle="rgba(255,255,255,.75)"; ctx.font="800 14px Inter"; ctx.textAlign="left";
  ctx.fillText(`#${t.idx+1} ${t.name} · ${t.lengthKm} km`,14,24);
}
function startRace(idx){
  const t=D.TRACKS[idx];
  if(trackLocked(t)){ trackLockedMsg(idx); return; }
  const carId=ui.preCar||S().selectedCar;
  if(ui.raceMode==='3d'){
    if(window.Race3D&&window.Race3D.ready){
      activeEngine='3d';
      window.Race3D.start(t,carId);
      return;
    }
    toast('🧊 3D engine load ho raha hai ya available nahi — 2D Classic race start ho gaya (thodi der baad 3D ready hoga, dobara try karo)');
  }
  activeEngine='2d';
  RaceGame.start(t,carId);
}

/* ═══════════════ RACE FINISH ═══════════════ */
global.onRaceFinish=function(res){
  const s=S(), t=res.track;
  const mult=[1.5,1.15,1,0.75,0.65,0.55][res.rank-1]||0.6;
  const base=Math.round(t.reward*mult), coinBonus=res.coinsRun*15, total=base+coinBonus;
  const xpGain=70+t.idx*2+(res.rank===1?90:res.rank<=3?45:15);
  const par=(t.lengthKm*1000)/(((AVR.carById(res.carId).topSpeed*0.62)/3.6));
  let stars=res.time<=par?3:res.time<=par*1.3?2:1; if(res.rank===1&&stars<2)stars=2;
  /* save */
  s.coins+=total; s.stats.coinsEarned+=total; s.stats.races++; s.stats.topSpeed=Math.max(s.stats.topSpeed,res.topSpeed);
  s.stats.distanceKm=+(s.stats.distanceKm+res.distanceKm).toFixed(1); s.stats.nitroUsed+=res.nitroUsed;
  s.stats.crashes+=res.crashes;
  if(res.rank===1)s.stats.wins++; if(res.rank<=3)s.stats.podiums++;
  if(!s.stats.bestTime||res.time<s.stats.bestTime)s.stats.bestTime=res.time;
  const prevBest=s.trackBest[t.id];
  if(!prevBest||res.time<prevBest.time) s.trackBest[t.id]={time:res.time,stars:Math.max(stars,prevBest?prevBest.stars:0),pos:res.rank};
  else s.trackBest[t.id].stars=Math.max(s.trackBest[t.id].stars,stars);
  if(t.idx===s.unlocked-1&&s.unlocked<250)s.unlocked+=1;
  s.recent.unshift({track:t.name,idx:t.idx,pos:res.rank,time:res.time,coins:total,car:AVR.carById(res.carId).name,at:Date.now()});
  s.recent=s.recent.slice(0,12);
  AVR.grantXP(xpGain);
  ui.lastResult={...res,total,xpGain,stars,base,coinBonus,doubled:false};
  AVR.persist();
  /* fill modal */
  const posTxt=["1st 🥇","2nd 🥈","3rd 🥉","4th","5th","6th"][res.rank-1];
  $("#finishPos").textContent=posTxt;
  $("#finishTitle").textContent=res.rank===1?"Race Jeet Gaye! 🏆":res.rank<=3?"Podium Finish! 🎉":"Finish! 🏁";
  $("#finishSub").textContent=`${t.name} · ${AVR.carById(res.carId).name}`;
  $("#finishRows").innerHTML=`
    <div class="kv"><span>⏱ Time</span><b>${AVR.fmtTime(res.time)}</b></div>
    <div class="kv"><span>🏁 Position</span><b>${res.rank}/6</b></div>
    <div class="kv"><span>🪙 Base reward (×${mult})</span><b>${AVR.fmt(base)}</b></div>
    <div class="kv"><span>🪙 Coins collected (${res.coinsRun})</span><b>+${AVR.fmt(coinBonus)}</b></div>
    <div class="kv"><span>⚡ Top speed</span><b>${res.topSpeed} km/h</b></div>
    <div class="kv"><span>⭐ XP earned</span><b>+${xpGain}</b></div>
    <div class="kv"><span>💥 Crashes</span><b>${res.crashes}</b></div>
    <div class="kv"><span>🔓 Next track</span><b>${t.idx+1<250?"Track #"+(t.idx+2)+" unlocked!":"Saare tracks complete! 👑"}</b></div>`;
  $("#finishStars").innerHTML=[1,2,3].map(i=>`<span class="${i<=stars?"on":""}">★</span>`).join("");
  $("#btnNextTrack").style.display=t.idx+1<250?"":"none";
  const dbl=$("#btnDoubleReward"); dbl.disabled=false; dbl.textContent="📺 Watch Ad — Double Rewards 2×";
  $("#finishMenu").classList.remove("hidden");
};
function doubleRewardAd(){
  if(!ui.lastResult||ui.lastResult.doubled) return;
  AVR.AdService.rewarded("🎁 Rewards DOUBLE!").then(ok=>{
    if(!ok)return;
    S().coins+=ui.lastResult.total; AVR.grantXP(Math.round(ui.lastResult.xpGain/2)); AVR.persist();
    ui.lastResult.doubled=true;
    const b=$("#btnDoubleReward"); b.disabled=true; b.textContent="✅ Rewards Doubled!";
    toast(`🎉 Double reward! +🪙 ${AVR.fmt(ui.lastResult.total)} extra coins`);
    $("#finishRows").insertAdjacentHTML("beforeend",`<div class="kv"><span>📺 Ad bonus</span><b style="color:var(--gold)">+${AVR.fmt(ui.lastResult.total)} 🪙</b></div>`);
  });
}
function closeFinish(page){
  const res=ui.lastResult;
  destroyActiveRace();
  $("#finishMenu").classList.add("hidden");
  $("#view-race").classList.add("hidden");
  $("#view-main").classList.remove("hidden"); $("#topbar").classList.remove("hidden");
  AVR.AdService.banner();
  showPage(page==="garage"?"garageDetail":page==="tracks"?"tracks":"home",page==="garage"&&res?res.carId:undefined);
}
function finishNext(){
  const res=ui.lastResult; if(!res) return;
  $("#finishMenu").classList.add("hidden");
  /* interstitial ad race ke baad (demo me 3s skip) */
  AVR.AdService.interstitial(()=>{
    destroyActiveRace();
    $("#view-race").classList.add("hidden"); $("#view-main").classList.remove("hidden"); $("#topbar").classList.remove("hidden");
    const nxt=Math.min(res.track.idx+1,249);
    ui.preCar=S().selectedCar;
    showPage("trackDetail",nxt);
    setTimeout(()=>startRace(nxt),350);
  });
}

/* ═══════════════ LEADERBOARD ═══════════════ */
function renderLeaderboard(){
  const tabs=[["world","🌍 Worldwide"],["india","🇮🇳 India"],["friends","👥 Friends"]];
  const rows=AVR.leaderboard(ui.lbTab);
  const myIdx=rows.findIndex(r=>r.me);
  const avaColor=n=>{let h=0;for(let c of n)h=(h*31+c.charCodeAt(0))%997;return D.AVATAR_COLORS[h%D.AVATAR_COLORS.length];};
  return `<div class="page-head"><div><h2>🏆 Worldwide Leaderboard</h2><p>Poori duniya ke top racers${AVR.isFirebase()?" · ☁️ Live Firebase":" · Demo global field (Firebase keys lagane se live ho jayega)"}</p></div>
   <span class="pill gold">#${myIdx>=0?myIdx+1:"—"} · Tumhara Rank</span></div>
  <div class="tabs">${tabs.map(t=>`<button class="${ui.lbTab===t[0]?"active":""}" onclick="ui.lbTab='${t[0]}';showPage('leaderboard')">${t[1]}</button>`).join("")}</div>
  <div class="card" style="padding:6px 10px">
   ${rows.slice(0,50).map((r,i)=>`<div class="lb-row ${r.me?"me":""}">
     <span class="lb-rank ${i===0?"r1":i===1?"r2":i===2?"r3":""}">${i===0?"🥇":i===1?"🥈":i===2?"🥉":"#"+(i+1)}</span>
     <span class="lb-ava" style="background:${avaColor(r.name)}">${esc(r.name[0]||"?")}</span>
     <span><span class="lb-name">${esc(r.name)}</span><br><span class="lb-sub">${esc(r.country)} · Lv ${r.level} · 🏆 ${r.wins} wins</span></span>
     <span class="lb-score"><b>${AVR.fmt(r.score)}</b><br><span class="lb-sub">points</span></span></div>`).join("")}
  </div>
  <p class="fine-print" style="margin-top:12px">Score = XP + wins×1200 + races×40 · Race jeetke rank up karo! 🚀<br>Firestore collection <code>leaderboard</code> se live data aayega jab Firebase configure hoga.</p>`;
}

/* ═══════════════ PROFILE ═══════════════ */
function renderProfile(){
  const s=S(), L=AVR.levelInfo(s.xp);
  const countries=["India","United States","United Kingdom","Japan","Germany","UAE","Australia","Canada","Brazil"," France"];
  return `<div class="page-head"><div><h2>👤 Profile</h2><p>Tumhari racing identity — naam, level, country</p></div>
   <span class="pill">${s.user.provider==="google"?"🔵 Google Login":s.user.provider==="guest"?"👤 Guest":s.user.provider==="firebase"?"☁️ Firebase":"📧 Email Login"}</span></div>
  <div class="grid2">
   <div class="card"><div class="profile-head">
     <div class="avatar-big" style="background:${s.user.avatarColor||"#ff2e63"}">${esc((s.user.name||"A")[0].toUpperCase())}</div>
     <div style="flex:1;min-width:200px"><h3 style="font-family:Orbitron;font-size:21px">${esc(s.user.name)}</h3>
     <p class="muted small">${esc(s.user.email||"Guest account")} · UID: <code>${esc(s.user.uid)}</code></p>
     <span class="pill gold" style="margin-top:6px">⭐ Level ${L.level} · ${L.title}</span> <span class="pill">${esc(flagCountry(s.user.country))}</span></div></div>
     <div class="bar" style="margin-top:16px"><i style="width:${L.pct}%"></i></div>
     <p class="small muted" style="margin-top:5px">XP ${AVR.fmt(s.xp)} · Agla level ${AVR.fmt(Math.max(0,L.span-L.into))} XP door</p>
     <div class="cust-sec" style="margin-top:16px"><h4>Driver Name</h4>
       <div style="display:flex;gap:8px"><input class="inp" id="profName" style="margin:0" value="${esc(s.user.name)}" maxlength="24">
       <button class="btn btn-cyan" onclick="saveProfileName()">Save</button></div></div>
     <div class="cust-sec"><h4>Country (leaderboard flag)</h4>
       <select class="inp" onchange="saveProfileCountry(this.value)">${countries.map(c=>{const v=c.trim();return `<option ${s.user.country===v?"selected":""}>${v}</option>`;}).join("")}</select></div>
     <div class="cust-sec" style="margin-bottom:0"><h4>Avatar Colour</h4>
       <div class="ava-picker">${D.AVATAR_COLORS.map(c=>`<button class="${s.user.avatarColor===c?"sel":""}" style="background:${c}" onclick="saveAvatarColor('${c}')"></button>`).join("")}</div></div>
   </div>
   <div>
     <div class="card"><h3 style="font-family:Orbitron;margin-bottom:6px">📊 Quick Stats</h3>
       <div class="kv"><span>🏁 Races</span><b>${s.stats.races}</b></div>
       <div class="kv"><span>🏆 Wins / Podiums</span><b>${s.stats.wins} / ${s.stats.podiums}</b></div>
       <div class="kv"><span>⚡ Top Speed</span><b>${s.stats.topSpeed} km/h</b></div>
       <div class="kv"><span>🛣️ Distance</span><b>${s.stats.distanceKm.toFixed(1)} km</b></div>
       <div class="kv"><span>🛣️ Tracks complete</span><b>${Object.keys(s.trackBest).length}/250</b></div>
       <div class="kv"><span>🚗 Cars owned</span><b>${s.ownedCars.length}/32</b></div>
       <div class="kv"><span>⭐ Score</span><b>${AVR.fmt(AVR.playerScore())}</b></div>
       <button class="btn btn-primary btn-block" onclick="showPage('stats')">📊 Poori Stats Dekho</button></div>
     <div class="card mt">
       <button class="btn btn-ghost btn-block" onclick="toggleBannerAds()">${s.settings.banner?"🚫 Banner Ad Chhupao":"📺 Banner Ad Dikhao"} <small class="muted">(AdMob banner)</small></button>
       <button class="btn btn-ghost btn-block" onclick="showPage('leaderboard')">🏆 Worldwide Leaderboard</button>
       <button class="btn btn-danger btn-block" onclick="resetSave()">🗑️ Save Reset (Demo Data)</button>
       <button class="btn btn-danger btn-block" onclick="AVR.logout()">🚪 Logout</button>
       <p class="fine-print">Package: <code>com.kptyagi.carracing</code> · ${AVR.isFirebase()?"☁️ Firebase cloud save ON":"Local save (Firebase keys lagane se cloud sync ON hoga)"}</p>
     </div>
   </div></div>`;
}
function flagCountry(c){const m={"India":"🇮🇳 India","United States":"🇺🇸 USA","Japan":"🇯🇵 Japan","United Kingdom":"🇬🇧 UK","Germany":"🇩🇪 Germany","UAE":"🇦🇪 UAE","Australia":"🇦🇺 Australia","Canada":"🇨🇦 Canada","Brazil":"🇧🇷 Brazil","France":"🇫🇷 France"};return m[(c||"India").trim()]||"🌍 "+c;}
function saveProfileName(){ const v=document.getElementById("profName").value.trim(); if(v.length<2){toast("Naam kam se kam 2 akshar ka rakho");return;}
  S().user.name=v; AVR.persist(); toast("✅ Naam update ho gaya: "+esc(v)); showPage("profile"); }
function saveProfileCountry(v){ S().user.country=v; AVR.persist(); toast("🌍 Country update: "+v); showPage("profile"); }
function saveAvatarColor(c){ S().user.avatarColor=c; AVR.persist(); showPage("profile"); }
function toggleBannerAds(){ S().settings.banner=!S().settings.banner; AVR.persist();
  document.getElementById("adBanner").classList.toggle("hidden",!S().settings.banner); showPage("profile"); }
function resetSave(){
  AVR.confirmModal("🗑️ Save Reset?","Saara progress, coins, cars, upgrades delete ho jayega (wahi account, fresh start).","Haan, Reset Karo",()=>{
    const u=S().user; AVR.storage.remove("avr_save_v2_"+u.uid);
    AVR.state=AVR.defaultSave(u); AVR.persist(); toast("↻ Fresh start! 🪙 18,000 coins mile"); showPage("home");
  });
}

/* ═══════════════ STATS ═══════════════ */
function renderStats(){
  const s=S(), st=s.stats, L=AVR.levelInfo(s.xp);
  const winRate=st.races?Math.round(st.wins/st.races*100):0;
  const done=Object.keys(s.trackBest).length;
  const upgradesTotal=Object.values(s.carUpgrades).reduce((a,u)=>a+Object.values(u).reduce((x,y)=>x+y,0),0);
  const ach=[
    ["🏁","Pehli Race","Ek race complete karo",st.races>=1],
    ["🏆","Winner!","Ek race jeeto",st.wins>=1],
    ["🔥","Speed Demon","200 km/h cross karo",st.topSpeed>=200],
    ["🚀","Turbo King","300 km/h cross karo",st.topSpeed>=300],
    ["🛣️","Road Warrior","100 km chalao",st.distanceKm>=100],
    ["🗺️","Track Hunter","10 tracks complete karo",done>=10],
    ["👑","Track Legend","50 tracks complete karo",done>=50],
    ["🚗","Car Collector","5 cars own karo",s.ownedCars.length>=5],
    ["🏎️","Garage Full","15 cars own karo",s.ownedCars.length>=15],
    ["🔧","Master Mechanic","25 upgrade levels lagao",upgradesTotal>=25],
    ["⭐","Level 10","Player level 10 tak pahuncho",L.level>=10],
    ["💰","Coin Tycoon","1,00,000 coins kamao",st.coinsEarned>=100000],
  ];
  return `<div class="page-head"><div><h2>📊 Stats</h2><p>${esc(s.user.name)} · Level ${L.level} ${L.title} · Score ${AVR.fmt(AVR.playerScore())}</p></div>
   <button class="btn btn-ghost" onclick="showPage('leaderboard')">🏆 Rank Dekho</button></div>
  <div class="stat-tiles" style="grid-template-columns:repeat(3,1fr)">
    ${[["🏁 Races",st.races],["🏆 Wins",st.wins],["🥉 Podiums",st.podiums],["⚡ Top Speed",st.topSpeed+" km/h"],["🛣️ Distance",st.distanceKm.toFixed(1)+" km"],["🪙 Coins Earned",AVR.fmt(st.coinsEarned)],["💥 Crashes",st.crashes],["🔥 Nitro Time",st.nitroUsed+"s"],["⏱ Best Time",st.bestTime?AVR.fmtTime(st.bestTime):"—"]]
      .map(t=>`<div class="card tile"><b>${t[1]}</b><small>${t[0]}</small></div>`).join("")}
  </div>
  <div class="grid2 mt">
    <div class="card"><h3 style="font-family:Orbitron;margin-bottom:8px">📈 Performance</h3>
      ${bar("Win Rate",winRate,100,"gold","%")}${bar("Tracks Complete",done,250,"green","/250")}${bar("Cars Owned",s.ownedCars.length,32,"","/32")}${bar("Player Level",L.level,50,"","/50")}
      <div class="kv" style="margin-top:6px"><span>Total XP</span><b>${AVR.fmt(s.xp)}</b></div>
      <div class="kv"><span>Upgrade levels (saari cars)</span><b>${upgradesTotal}</b></div>
      <div class="kv"><span>Balance</span><b>🪙 ${AVR.fmt(s.coins)} · 💎 ${AVR.fmt(s.gems)}</b></div></div>
    <div class="card"><h3 style="font-family:Orbitron;margin-bottom:6px">🏅 Achievements (${ach.filter(a=>a[3]).length}/${ach.length})</h3>
      ${ach.map(a=>`<div class="recent-row" style="opacity:${a[3]?1:.45}"><span>${a[3]?"✅":"🔒"} <b>${a[0]} ${a[1]}</b><br><small class="muted">${a[2]}</small></span><span>${a[3]?'<span class="pill gold">UNLOCKED</span>':'<span class="pill lock">LOCKED</span>'}</span></div>`).join("")}</div>
  </div>
  <div class="card mt"><h3 style="font-family:Orbitron;margin-bottom:6px">🕐 Recent Races</h3>
    ${s.recent.length?s.recent.map(r=>`<div class="recent-row"><span>${r.pos===1?"🥇":r.pos===2?"🥈":r.pos===3?"🥉":"🏁"} <b>#${r.idx+1} ${esc(r.track)}</b><br><small class="muted">${esc(r.car)} · ${new Date(r.at).toLocaleDateString("en-IN")}</small></span>
      <span style="text-align:right"><b>${AVR.fmtTime(r.time)}</b><br><small style="color:var(--gold);font-weight:800">+🪙 ${AVR.fmt(r.coins)}</small></span></div>`).join("")
      :`<div class="empty"><span class="big">🏁</span>Abhi koi race nahi ki. Pehli race karo!<br><button class="btn btn-primary" style="margin-top:12px" onclick="showPage('trackDetail',${nextTrackIdx()})">▶ Race Karo</button></div>`}
  </div>`;
}

/* ═══════════════ AUTH ═══════════════ */
let authMode="login";
global.setAuthMode=function(mode,btn){
  authMode=mode;
  document.querySelectorAll("#authSeg button").forEach(b=>b.classList.toggle("active",b.dataset.authmode===mode));
  $("#nameField").classList.toggle("hidden",mode!=="register");
  $("#authSubmit").textContent=mode==="register"?"🏁 SIGN UP & RACE":"🏁 LOGIN & RACE";
  $("#authErr").textContent="";
};
global.fillDemo=function(){ $("#authEmail").value="demo@apexracing.gg"; $("#authPass").value="demo123"; setAuthMode("login"); toast("🧪 Demo details bhar gayi — Login dabao!"); };
global.googleLogin=async function(){
  if(AVR.isFirebase()){ try{ await AVR.authGoogle(null); enterApp(); }catch(e){ showAuthErr(e.message); } return; }
  const accounts=[
    {name:"Kunal Tyagi",email:"kptyagi@gmail.com",provider:"google",country:"India",avatarColor:"#ff2e63",uid:"g_kptyagi"},
    {name:"Aarav Sharma",email:"aarav.sharma@gmail.com",provider:"google",country:"India",avatarColor:"#00c6ff",uid:"g_aarav"},
    {name:"Priya Singh",email:"priya.singh@gmail.com",provider:"google",country:"India",avatarColor:"#2ee66b",uid:"g_priya"},
  ];
  AVR.openModal(`<h2>🔵 Google Account Chuno</h2><p class="muted small mb">Demo picker — real Firebase keys lagane par asli Google popup khulega.</p>
    ${accounts.map((a,i)=>`<button class="btn btn-ghost btn-block" style="justify-content:flex-start;gap:12px" onclick="pickGoogle(${i})"><span class="lb-ava" style="background:${a.avatarColor};width:34px;height:34px">${a.name[0]}</span><span style="text-align:left"><b>${a.name}</b><br><small class="muted">${a.email}</small></span></button>`).join("")}
    <button class="btn btn-ghost btn-block" onclick="AVR.closeModal()">Cancel</button>`);
  global.pickGoogle=async i=>{ AVR.closeModal(); await AVR.authGoogle({...accounts[i]}); enterApp(); toast("🔵 Google se login ho gaya! Welcome "+esc(accounts[i].name)+" 🏎️"); };
};
global.guestLogin=async function(){ await AVR.authGuest(); enterApp(); toast("👤 Guest mode ON — baad me account bana lena! 🏁"); };
function showAuthErr(m){ $("#authErr").textContent=m; }
function enterApp(){
  $("#view-auth").classList.add("hidden");
  $("#view-main").classList.remove("hidden");
  $("#topbar").classList.remove("hidden");
  AVR.updateTopbar(); AVR.AdService.banner();
  showPage("home");
}
$("#authForm").addEventListener("submit",async e=>{
  e.preventDefault(); showAuthErr("");
  const email=$("#authEmail").value, pass=$("#authPass").value, name=$("#authName").value;
  try{
    if(authMode==="register"){ if(!name.trim()) throw new Error("Driver name daalo (Sign Up ke liye)."); await AVR.authRegister(name,email,pass); toast("🎉 Account ban gaya! Welcome "+esc(name.trim())+" 🏎️"); }
    else { await AVR.authLogin(email,pass); toast("🏁 Welcome back, "+esc(S().user.name)+"!"); }
    enterApp();
  }catch(err){ showAuthErr("⚠ "+err.message); }
});

/* ═══════════ ADVANCED FX: IK mechanic arm (garage) + FX Lab demos ═══════════ */
const FLX = global.AVR_FX || null;
let ikAnim=0, fxLabAnim=0;
let fxIkPointer={x:340,y:100,active:false};
let fxSplatCanvas=null, fxSplatData=null, fxPoissonPts=null, fxPoissonSeedUsed=-1, fxWindPerlin=null, fxPostOff=null;

function stopPreviewAnims(){
  if(ikAnim) cancelAnimationFrame(ikAnim);
  if(fxLabAnim) cancelAnimationFrame(fxLabAnim);
  ikAnim=0; fxLabAnim=0;
}
function toggleIkArm(){
  ui.ikArm = (ui.ikArm===false) ? true : false;
  if(currentPage==="customize") showPage("customize", ui.custCar);
  else showPage("garageDetail", ui.detailCar || S().selectedCar);
  toast(ui.ikArm ? "🤖 IK Mechanic Arm ON — ride ko scan kar raha hai!" : "🤖 IK Arm OFF");
}
function startIkPreview(cv){
  if(!cv || ui.ikArm===false || !FLX) return;
  const car=AVR.carById(cv.dataset.car);
  const cust=(S() && S().carCustom[car.id]) || {color:car.color,finish:"gloss",bodykit:"stock",spoiler:"none",rims:"std",neon:"off"};
  const ctx=cv.getContext("2d"); if(!ctx) return;
  cancelAnimationFrame(ikAnim);
  const t0=performance.now();
  const loop=()=>{
    const t=(performance.now()-t0)/1000;
    global.AVR_CARRENDER.drawCarSide(cv,car,cust);
    const Wd=cv.width, Hd=cv.height;
    const scan=0.5-0.5*Math.cos(t*0.55);
    const tx=Wd*(0.16+0.60*scan);
    const ty=Hd*(0.60+0.09*Math.sin(t*1.15));
    FLX.drawRobotArm(ctx, Wd*0.93, Hd*0.03, tx, ty, Wd*0.40, Wd*0.40, {time:t, bend:-1});
    try{
      ctx.fillStyle="rgba(255,255,255,.88)"; ctx.font="800 14px Inter"; ctx.textAlign="left";
      ctx.fillText("🤖 MECHANIC ARM · INVERSE KINEMATICS (2-BONE SOLVER)", 12, 22);
    }catch(e){}
    ikAnim=requestAnimationFrame(loop);
  };
  ikAnim=requestAnimationFrame(loop);
}
function setFxGrade(g){ ui.fxGrade=g; toast("🎨 Demo color grade: "+g); }
function regenPoisson(){ ui.fxPoissonSeed+=17; toast("🎲 Poisson scatter regenerate — seed "+ui.fxPoissonSeed); }

/* ── FX Lab page ── */
function renderFxLab(){
  const card=(title,desc,canvasId,extra,controls)=>`
    <div class="card fx-card"><h3>${title}</h3><p>${desc}</p>
    <canvas id="${canvasId}" class="fx-canvas" width="560" height="200"></canvas>${controls||""}</div>`;
  return `<div class="page-head"><div><h2>🛠 Graphics FX Lab</h2>
    <p>Perlin · IK · Splat · Water · Poisson · Wind · Atmosphere · PBR · Motion Blur + Grading — saari techniques game engine me live chalti hain, neeche har ek ka demo dekho!</p></div>
    <button class="btn btn-ghost" onclick="showPage('home')">🏠 Home</button></div>
  <div class="rewarded-card mb"><span style="font-size:34px">🎬</span>
    <div style="flex:1"><b>Race me try karo:</b><p class="small muted">Coastal track par samundar (Water Shader) · Snow/Desert par haze (Atmospheric Scattering) · tez speed par motion blur · race HUD me <b>🎨 GRADE</b> button dabao aur color grade badlo!</p></div></div>
  <div class="grid2">
    ${card("〰️ Perlin Noise","Seeded gradient noise + fBm. Race me: road ke curves, pahadon ki ridge-line aur terrain patches isi se bante hain — har track ka seed alag, isliye har track unique.","fxPerlin")}
    ${card("🤖 Inverse Kinematics","2-bone analytic IK solver (law of cosines). Robot arm ka elbow har frame target ke hisaab se solve hota hai. 👉 Mouse/touch ghumao — haath pointer ko follow karega! Garage me yehi arm car ko scan karta hai.","fxIK")}
    ${card("🌍 Splat Mapping","RGB splat mask: <b>R = moisture → ghaas</b>, <b>G = low land → ret</b>, <b>B = slope → patthar</b>. Race ke roadside terrain patches isi mask se blend hote hain.","fxSplat",null,'<div class="fx-legend"><span><i style="background:#e8402a"></i>R Grass</span><span><i style="background:#2ee66b"></i>G Sand</span><span><i style="background:#2e9be8"></i>B Rock</span></div>')}
    ${card("💧 Water Shader","Animated waves + sun glitter path + horizon foam. Coastal Highway tracks par samundar ke roop me, aur baaki tracks par wet-road sheen ke roop me dikhega.","fxWater")}
    ${card("🎲 Poisson Scatter","Bridson Poisson-disk sampling: har point apne padosiyon se minimum distance par — pedon/pahadon ki natural, bina overlap wali placement race me isi se hoti hai.","fxPoisson",null,'<div class="fx-controls"><button class="btn btn-cyan btn-sm" onclick="regenPoisson()">↻ Naye Points Banao</button><span class="small muted">min distance = 36px · cyan ghare = exclusion zone</span></div>')}
    ${card("🌬️ Wind Shader","Perlin gusts se badalti hawa: ped-paudhe aur jhande hawa ke saath leherate hain. Slider se hawa tez/kam karo.","fxWind",null,'<div class="fx-controls"><label>🌬️ Wind</label><input type="range" min="0" max="2.2" step="0.1" value="1" oninput="ui.fxWind=parseFloat(this.value)"></div>')}
    ${card("🌫️ Atmospheric Scattering","Distance ke saath exponential haze: door ki cheezein aasman ke rang me ghul jati hain. Slider = fog density (Snow sabse zyada, phir Desert).","fxAtmo",null,'<div class="fx-controls"><label>🌫️ Fog</label><input type="range" min="0" max="6" step="0.1" value="2" oninput="ui.fxFog=parseFloat(this.value)*0.001"></div>')}
    ${card("✨ PBR Materials","Physically-based paint: albedo + metallic/roughness → environment reflection, roughness-width specular band aur fresnel rim. Car ke 4 finishes (Gloss/Matte/Metallic/Chrome) isi model se render hote hain.","fxPBR")}
    ${card("🎞️ Motion Blur + Color Grading","Post-process: tez speed par feedback motion blur, aur LUT-style color grades (filter + tint overlay + vignette). Race me speed 115 km/h+ par blur auto-on hota hai.","fxPost",null,'<div class="fx-controls"><label>🎞️ Blur</label><input type="range" min="0" max="0.8" step="0.05" value="0.35" oninput="ui.fxBlur=parseFloat(this.value)">'
      + ["cinematic","blockbuster","cyberpunk","noir","vintage"].map(g=>`<button class="btn btn-ghost btn-sm" onclick="setFxGrade('${g}')">${g}</button>`).join("")+"</div>")}
  </div>`;
}
function drawFxPerlin(t,perlin){
  const cv=document.getElementById("fxPerlin"); if(!cv) return;
  const ctx=cv.getContext("2d"), W=cv.width, H=cv.height;
  const g=ctx.createLinearGradient(0,0,0,H); g.addColorStop(0,"#131a3d"); g.addColorStop(1,"#0a0d22");
  ctx.fillStyle=g; ctx.fillRect(0,0,W,H);
  const cols=["#1d2a5e","#2b4a7a","#3f76a8"];
  for(let L=0;L<3;L++){
    ctx.fillStyle=cols[L]; ctx.beginPath(); ctx.moveTo(0,H);
    for(let x=0;x<=W;x+=7){
      const y=158-L*26-Math.abs(perlin.fbm(x*0.008+L*13.7,t*0.10+L*2.1,4))*52;
      ctx.lineTo(x,y);
    }
    ctx.lineTo(W,H); ctx.closePath(); ctx.fill();
  }
  ctx.fillStyle="#7dff9a";
  for(let i=0;i<110;i++){
    const x=FLX.hashRand(i*7.13)*W, y=152+FLX.hashRand(i*3.71)*42;
    if(perlin.noise2(x*0.05,y*0.05+t*0.06)>0.32){ ctx.globalAlpha=0.5; ctx.fillRect(x,y,3,3); }
  }
  ctx.globalAlpha=1; ctx.fillStyle="#fff"; ctx.font="800 13px Inter"; ctx.textAlign="left";
  ctx.fillText("Perlin fBm · octaves=4 · seed 777",10,20);
}
function drawFxIK(t){
  const cv=document.getElementById("fxIK"); if(!cv) return;
  const ctx=cv.getContext("2d"), W=cv.width, H=cv.height;
  ctx.fillStyle="#0a0d22"; ctx.fillRect(0,0,W,H);
  ctx.strokeStyle="rgba(255,255,255,.06)"; ctx.lineWidth=1;
  for(let x=0;x<W;x+=28){ ctx.beginPath(); ctx.moveTo(x,0); ctx.lineTo(x,H); ctx.stroke(); }
  for(let y=0;y<H;y+=28){ ctx.beginPath(); ctx.moveTo(0,y); ctx.lineTo(W,y); ctx.stroke(); }
  ctx.strokeStyle="#39415a"; ctx.lineWidth=3; ctx.beginPath(); ctx.moveTo(0,H-14); ctx.lineTo(W,H-14); ctx.stroke();
  let tx,ty;
  if(fxIkPointer.active){ tx=FLX.clamp(fxIkPointer.x,30,W-20); ty=FLX.clamp(fxIkPointer.y,20,H-30); }
  else { tx=310+Math.cos(t*0.7)*160; ty=105+Math.sin(t*1.25)*48; }
  const sol=FLX.drawRobotArm(ctx,84,34,tx,ty,165,155,{time:t,bend:-1});
  const d1=Math.round(sol.a1*180/Math.PI), d2=Math.round(sol.a2*180/Math.PI);
  ctx.fillStyle="#cfe6ff"; ctx.font="800 13px Inter"; ctx.textAlign="left";
  ctx.fillText("a1="+d1+"°  a2="+d2+"°  "+(sol.reached?"MAX REACH":"IK SOLVED ✓"),10,H-24);
}
function drawFxSplat(t){
  const cv=document.getElementById("fxSplat"); if(!cv) return;
  const ctx=cv.getContext("2d"), W=cv.width, H=cv.height;
  ctx.fillStyle="#0a0d22"; ctx.fillRect(0,0,W,H);
  ctx.fillStyle="#fff"; ctx.font="800 12px Inter"; ctx.textAlign="left";
  ctx.fillText("SPLAT MASK",10,20); ctx.fillText("BLENDED TERRAIN",156,20);
  try{ ctx.imageSmoothingEnabled=false; }catch(e){}
  if(fxSplatCanvas) ctx.drawImage(fxSplatCanvas,10,28,128,128);
  try{ ctx.imageSmoothingEnabled=true; }catch(e){}
  if(fxSplatData){
    const pal={a:"#1e9e55",b:"#e8c476",c:"#5a6a7a"}; const cell=14;
    for(let gy=0;gy<9;gy++) for(let gx=0;gx<29;gx++){
      const sm=FLX.sampleSplat(fxSplatData,gx*4,gy*4);
      ctx.fillStyle=FLX.blendSplat(sm,pal);
      ctx.fillRect(156+gx*cell,28+gy*cell,cell-1,cell-1);
    }
  }
  ctx.fillStyle="#9aa3c7"; ctx.font="700 12px Inter";
  ctx.fillText("R=Moisture→Grass · G=Low→Sand · B=Slope→Rock",10,182);
  ctx.strokeStyle="rgba(255,255,255,.25)"; ctx.strokeRect(156.5,28.5,29*14-1,9*14-1);
}
function drawFxWater(t){
  const cv=document.getElementById("fxWater"); if(!cv) return;
  const ctx=cv.getContext("2d"), W=cv.width, H=cv.height;
  FLX.drawWater(ctx,0,18,W,H-18,t,{sunX:W*0.72,deep:"#0a5c74",light:"#7ae6c3"});
  ctx.fillStyle="#081826";
  ctx.beginPath(); ctx.moveTo(0,H); ctx.lineTo(0,H-16);
  for(let x=0;x<=W;x+=36) ctx.lineTo(x,H-16-Math.abs(Math.sin(x*0.02))*8);
  ctx.lineTo(W,H); ctx.closePath(); ctx.fill();
  ctx.fillStyle="#fff"; ctx.font="800 13px Inter"; ctx.textAlign="left";
  ctx.fillText("WATER SHADER · waves + sun glitter + foam",10,16);
}
function drawFxPoisson(t){
  const cv=document.getElementById("fxPoisson"); if(!cv) return;
  const ctx=cv.getContext("2d"), W=cv.width, H=cv.height;
  ctx.fillStyle="#0a0d22"; ctx.fillRect(0,0,W,H);
  if(!fxPoissonPts || fxPoissonSeedUsed!==ui.fxPoissonSeed){
    fxPoissonPts=FLX.poissonScatter({w:W,h:H-26,minDist:36,seed:ui.fxPoissonSeed,maxPoints:240});
    fxPoissonSeedUsed=ui.fxPoissonSeed;
  }
  const hi=fxPoissonPts.length?Math.floor(t*1.6)%fxPoissonPts.length:-1;
  fxPoissonPts.forEach((p,i)=>{
    ctx.beginPath(); ctx.arc(p.x,p.y,18,0,7);
    ctx.strokeStyle=i===hi?"rgba(255,210,63,.85)":"rgba(0,229,255,.20)"; ctx.lineWidth=1.4; ctx.stroke();
    ctx.beginPath(); ctx.arc(p.x,p.y,i===hi?5:3,0,7);
    ctx.fillStyle=i===hi?"#ffd23f":"#cfe6ff"; ctx.fill();
  });
  ctx.fillStyle="#fff"; ctx.font="800 13px Inter"; ctx.textAlign="left";
  ctx.fillText("Poisson points: "+fxPoissonPts.length+" · min-dist 36px · seed "+ui.fxPoissonSeed,10,H-8);
}
function drawFxWind(t,perlin){
  const cv=document.getElementById("fxWind"); if(!cv) return;
  const ctx=cv.getContext("2d"), W=cv.width, H=cv.height;
  const g=ctx.createLinearGradient(0,0,0,H); g.addColorStop(0,"#3a2a5e"); g.addColorStop(0.65,"#c95a7a"); g.addColorStop(1,"#ff9f1c");
  ctx.fillStyle=g; ctx.fillRect(0,0,W,H);
  ctx.beginPath(); ctx.arc(W*0.82,44,24,0,7); ctx.fillStyle="#ffe9a8"; ctx.fill();
  ctx.fillStyle="#243016"; ctx.fillRect(0,H-38,W,38);
  const gust=FLX.windGust(perlin,t)*ui.fxWind;
  /* banner pole + jhanda (wind shader) */
  ctx.strokeStyle="#141824"; ctx.lineWidth=4; ctx.beginPath(); ctx.moveTo(206,H-34); ctx.lineTo(206,42); ctx.stroke();
  const fl=Math.sin(t*5)*5*gust+Math.sin(t*9.3)*2*gust;
  ctx.fillStyle="#ff2e63"; ctx.beginPath();
  ctx.moveTo(206,46); ctx.quadraticCurveTo(232,50+fl,262,54+fl); ctx.quadraticCurveTo(232,62+fl,206,66); ctx.closePath(); ctx.fill();
  FLX.drawWindPalm(ctx,96,H-30,1.35,t,0,gust,1);
  FLX.drawWindPalm(ctx,330,H-30,1.7,t,2.1,gust,-1);
  FLX.drawWindPalm(ctx,478,H-30,1.15,t,4.2,gust,1);
  for(let x=18;x<W;x+=44) FLX.drawWindGrass(ctx,x+FLX.hashRand(x)*20,H-34,0.9,t,x*0.1,gust);
  ctx.fillStyle="#fff"; ctx.font="800 13px Inter"; ctx.textAlign="left";
  ctx.fillText("Wind gust ×"+gust.toFixed(2)+" (Perlin-driven)",10,20);
}
function drawFxAtmo(t){
  const cv=document.getElementById("fxAtmo"); if(!cv) return;
  const ctx=cv.getContext("2d"), W=cv.width, H=cv.height;
  const dens=ui.fxFog;
  const g=ctx.createLinearGradient(0,0,0,120); g.addColorStop(0,"#7db8ea"); g.addColorStop(1,"#dff2ff");
  ctx.fillStyle=g; ctx.fillRect(0,0,W,120);
  ctx.fillStyle="#7a9cc4";
  ctx.beginPath(); ctx.moveTo(0,118); ctx.lineTo(120,52); ctx.lineTo(250,118); ctx.lineTo(390,64); ctx.lineTo(W,118); ctx.closePath(); ctx.fill();
  ctx.fillStyle="#2c3a26"; ctx.fillRect(0,118,W,H-118);
  ctx.fillStyle="#3a4658";
  ctx.beginPath(); ctx.moveTo(262,118); ctx.lineTo(298,118); ctx.lineTo(420,H); ctx.lineTo(140,H); ctx.closePath(); ctx.fill();
  const haze="#cfe4f2";
  [0,140,260,360].forEach((d,i)=>{
    const s=1-i*0.18, cw=64*s, ch=34*s;
    ctx.fillStyle=FLX.applyFog(["#c0392b","#2e9be8","#f1c40f","#27ae60"][i],haze,d+40,dens);
    ctx.fillRect(280+cw*0.4,168-i*22-ch,cw,ch);
  });
  const og=ctx.createLinearGradient(0,66,0,150);
  og.addColorStop(0,"rgba(207,228,242,0)"); og.addColorStop(1,"rgba(207,228,242,"+FLX.clamp(dens*190,0,0.92).toFixed(2)+")");
  ctx.fillStyle=og; ctx.fillRect(0,66,W,84);
  ctx.fillStyle="#123"; ctx.font="800 13px Inter"; ctx.textAlign="left";
  ctx.fillText("Fog density "+(dens*1000).toFixed(1)+"×10⁻³ · exponential haze",10,20);
}
function drawFxPBR(t){
  const cv=document.getElementById("fxPBR"); if(!cv) return;
  const ctx=cv.getContext("2d"), W=cv.width, H=cv.height;
  const g=ctx.createLinearGradient(0,0,0,H); g.addColorStop(0,"#141936"); g.addColorStop(1,"#0a0d22");
  ctx.fillStyle=g; ctx.fillRect(0,0,W,H);
  const items=[["gloss","#e8402a"],["matte","#2e9be8"],["metallic","#ffb300"],["chrome","#c8ccd6"]];
  items.forEach((it,i)=>{
    const cx=72+i*140, cy=80, r=42;
    ctx.beginPath(); ctx.ellipse(cx,cy+r+14,r*0.9,10,0,0,7); ctx.fillStyle="rgba(0,0,0,.45)"; ctx.fill();
    FLX.drawPbrSphere(ctx,cx,cy,r,it[1],it[0]);
    const m=FLX.MATERIALS[it[0]];
    ctx.fillStyle="#fff"; ctx.font="900 14px Orbitron"; ctx.textAlign="center";
    ctx.fillText(m.label.toUpperCase(),cx,cy+r+34);
    ctx.fillStyle="#9aa3c7"; ctx.font="700 11.5px Inter";
    ctx.fillText("metallic "+m.metallic+" · roughness "+m.roughness,cx,cy+r+50);
  });
  ctx.fillStyle="#cfe6ff"; ctx.font="800 13px Inter"; ctx.textAlign="left";
  ctx.fillText("PBR · albedo + metallic/roughness + env reflection + fresnel rim",10,20);
}
function drawFxPost(t){
  const cv=document.getElementById("fxPost"); if(!cv) return;
  const ctx=cv.getContext("2d"), W=cv.width, H=cv.height;
  if(!fxPostOff){ fxPostOff=document.createElement("canvas"); fxPostOff.width=W; fxPostOff.height=H; }
  const oc=fxPostOff.getContext("2d");
  if(oc){
    const g=oc.createLinearGradient(0,0,0,H); g.addColorStop(0,"#2a0a4a"); g.addColorStop(0.6,"#ff2e63"); g.addColorStop(1,"#ff9f1c");
    oc.fillStyle=g; oc.fillRect(0,0,W,H);
    oc.beginPath(); oc.arc(W*0.8,44,22,0,7); oc.fillStyle="#ffe9a8"; oc.fill();
    oc.fillStyle="#232946";
    oc.beginPath(); oc.moveTo(0,128); oc.lineTo(W*0.38,128); oc.lineTo(W*0.62,H); oc.lineTo(0,H); oc.closePath(); oc.fill();
    oc.beginPath(); oc.moveTo(W,128); oc.lineTo(W*0.62,128); oc.lineTo(W*0.62,H); oc.lineTo(W,H); oc.closePath(); oc.fill();
    oc.strokeStyle="#00e5ff"; oc.lineWidth=3;
    oc.beginPath(); oc.moveTo(W*0.4,128); oc.lineTo(W*0.3,H); oc.moveTo(W*0.6,128); oc.lineTo(W*0.7,H); oc.stroke();
    const carX=((t*170)%(W+240))-120;
    global.AVR_CARRENDER.drawRearCar(oc,carX,138,132,82,{color:"#ff2e63"},{spoiler:"gt",finish:"gloss"},{});
  }
  const blur=ui.fxBlur||0;
  ctx.save();
  if(blur>0.02){ ctx.fillStyle="rgba(6,7,18,"+(0.25+blur*0.55).toFixed(3)+")"; ctx.fillRect(0,0,W,H); ctx.globalAlpha=1-blur*0.5; }
  else { try{ ctx.clearRect(0,0,W,H); }catch(e){} ctx.globalAlpha=1; }
  try{ ctx.filter=FLX.gradeFilter(ui.fxGrade); }catch(e){}
  if(fxPostOff) ctx.drawImage(fxPostOff,0,0);
  try{ ctx.filter="none"; }catch(e){}
  ctx.globalAlpha=1;
  FLX.drawGradeOverlay(ctx,W,H,ui.fxGrade);
  ctx.fillStyle="#fff"; ctx.font="800 13px Inter"; ctx.textAlign="left";
  ctx.fillText("Motion Blur "+blur.toFixed(2)+" · Grade: "+ui.fxGrade,10,20);
  ctx.restore();
}
function startFxLab(){
  if(!FLX) return;
  cancelAnimationFrame(fxLabAnim);
  const perlin=FLX.makePerlin(777);
  fxWindPerlin=FLX.makePerlin(555);
  try{
    fxSplatData=FLX.generateSplat(1234,128);
    fxSplatCanvas=document.createElement("canvas"); fxSplatCanvas.width=128; fxSplatCanvas.height=128;
    const sctx=fxSplatCanvas.getContext("2d");
    if(sctx && sctx.createImageData){ const img=sctx.createImageData(128,128); img.data.set(fxSplatData.data); sctx.putImageData(img,0,0); }
  }catch(e){ console.warn("splat thumb failed",e); }
  const ikc=document.getElementById("fxIK");
  if(ikc){
    const move=e=>{
      try{
        const r=ikc.getBoundingClientRect(); const src=e.touches&&e.touches[0]?e.touches[0]:e;
        fxIkPointer.x=(src.clientX-r.left)*ikc.width/Math.max(1,r.width);
        fxIkPointer.y=(src.clientY-r.top)*ikc.height/Math.max(1,r.height);
        fxIkPointer.active=true;
      }catch(err){}
    };
    ikc.addEventListener("pointermove",move);
    ikc.addEventListener("touchmove",move,{passive:true});
  }
  const t0=performance.now();
  const loop=()=>{
    const t=(performance.now()-t0)/1000;
    try{ drawFxPerlin(t,perlin); }catch(e){}
    try{ drawFxIK(t); }catch(e){}
    try{ drawFxSplat(t); }catch(e){}
    try{ drawFxWater(t); }catch(e){}
    try{ drawFxPoisson(t); }catch(e){}
    try{ drawFxWind(t,fxWindPerlin); }catch(e){}
    try{ drawFxAtmo(t); }catch(e){}
    try{ drawFxPBR(t); }catch(e){}
    try{ drawFxPost(t); }catch(e){}
    fxLabAnim=requestAnimationFrame(loop);
  };
  fxLabAnim=requestAnimationFrame(loop);
}


/* pause button */
document.addEventListener("click",e=>{ if(e.target.id==="btnPause") window.togglePause(); });

/* ───────────── boot ───────────── */
function drawAuthCar(){
  try{ const cv=$("#authCarCanvas"); if(!cv) return;
  AVR_CARRENDER.drawCarSide(cv,AVR.carById("c24"),{color:"#ff2e63",finish:"gloss",bodykit:"carbon",spoiler:"f1",rims:"neonrim",neon:"cyan"}); }catch(e){ console.warn("auth car draw failed",e); }
}
drawAuthCar();
global.showPage=showPage; global.UI=ui; global.ui=ui; /* inline handlers me ui.xxx use hota hai */
global.selectCar=selectCar; global.buyCar=buyCar; global.openGarageDetail=openGarageDetail;
global.buyUpgrade=buyUpgrade; global.pickTrackForCar=pickTrackForCar;
global.applyStyle=applyStyle; global.buyStyle=buyStyle; global.buyStyleShop=buyStyleShop;
global.garageGridHTML=garageGridHTML; global.drawCarCanvases=drawCarCanvases;
global.updateTrackGrid=updateTrackGrid; global.trackLockedMsg=trackLockedMsg; global.closeModalSafe=closeModalSafe;
global.startRace=startRace; global.closeFinish=closeFinish; global.finishNext=finishNext; global.doubleRewardAd=doubleRewardAd;
global.rewardedCoins=rewardedCoins; global.rewardedGems=rewardedGems; global.buyGemPack=buyGemPack;
global.saveProfileName=saveProfileName; global.saveProfileCountry=saveProfileCountry; global.saveAvatarColor=saveAvatarColor;
global.toggleBannerAds=toggleBannerAds; global.resetSave=resetSave;
global.toggleIkArm=toggleIkArm; global.setFxGrade=setFxGrade; global.regenPoisson=regenPoisson;
global.togglePause=(f)=>{ if(activeEngine==='3d'&&window.Race3D) Race3D.togglePause(f); else RaceGame.togglePause(f); };
global.restartRace=()=>{ if(activeEngine==='3d'&&window.Race3D) Race3D.restartRace(); else RaceGame.restartRace(); };
global.quitRace=()=>{ if(activeEngine==='3d'&&window.Race3D) Race3D.quitRace(); else RaceGame.quitRace(); };
global.touchKey=(k,v)=>{ if(activeEngine==='3d'&&window.Race3D) Race3D.touchKey(k,v); else RaceGame.touchKey(k,v); };
global.getActiveEngine=()=>activeEngine;

(async function boot(){
  await AVR.initFirebase();
  if(AVR.restoreSession()){ enterApp(); }
  else { drawAuthCar(); }
})();
})(window);
