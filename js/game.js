/* ══ Race engine (canvas pseudo-3D) ══
   Controls: ←/→ steer · ↑ gas · ↓ brake · SPACE nitro · ESC pause · touch buttons */
(function(global){
"use strict";
const AVR=global.AVR, D=global.AVR_DATA;
const W=960,H=540,HORIZON=205,VIEW=430;
let cv,ctx,raf=null,lastTs=0;
let track=null,car=null,custom=null,stats=null,biome=null;
let state="idle",paused=false,finished=false,finishFired=false;
let keys={left:false,right:false,gas:false,brake:false,nitro:false};
let touch={};
let player,opps=[],entities=[],shakeT=0,shakeAmt=0,countT=0,elapsed=0,msgT=0;
let spawnAt=0,coinAt=0,result=null;
let autoGas=true; /* default ON: car khud chalti hai, player sirf steer/nitro kare */
function syncAutoBtn(){ const b=document.getElementById("btnAutoGas"); if(b){ b.classList.toggle("on",autoGas); b.textContent=autoGas?"⛽ AUTO ON":"⛽ AUTO OFF"; } }
function toggleAutoGas(){ autoGas=!autoGas; syncAutoBtn(); showMsg(autoGas?"⛽ Auto-Gas ON — car khud chalegi, bas steer karo!":"🛑 Auto-Gas OFF — ab GAS (↑) dabakar rakho"); }
function ensureCtx(){ if(!ctx){ cv=document.getElementById("raceCanvas"); if(cv) ctx=cv.getContext("2d"); } return ctx; }
const $=s=>document.querySelector(s);

function mulberry(s){return function(){s|=0;s=s+0x6D2B79F5|0;let t=Math.imul(s^s>>>15,1|s);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296;};}
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const lerp=(a,b,t)=>a+(b-a)*t;
const FX=global.AVR_FX||null;
const BIOME_ATMO={ neon:{density:0.0013,haze:'#8a5aa8',strength:0.5}, desert:{density:0.0028,haze:'#e8b96a',strength:0.6}, snow:{density:0.0042,haze:'#d9ecfa',strength:0.75}, coast:{density:0.0019,haze:'#9fd8d2',strength:0.5}, night:{density:0.0016,haze:'#5a6aa8',strength:0.55} };
const BIOME_WET={coast:0.9,neon:0.8,night:0.75,snow:0.45,desert:0.12};
const SPLAT_PALETTES={ neon:{a:'#2b1650',b:'#4a2070',c:'#12082e'}, desert:{a:'#b57f34',b:'#e8c476',c:'#8a5a24'}, snow:{a:'#ffffff',b:'#d9ecfa',c:'#9db8cc'}, coast:{a:'#149e6b',b:'#c9a86a',c:'#0d6a4a'}, night:{a:'#16264a',b:'#1d2f52',c:'#0a1122'} };
let perlin=null, splat=null, scatterPts=[], stars=[], off=null, offCtx=null, currentWind=1, lastUsingNitro=false, gradeMode='auto';
const GRADE_CYCLE=['auto','cinematic','blockbuster','cyberpunk','noir','vintage'];
function resolvedGrade(){ const b=biome?biome.id:'night'; return gradeMode==='auto'?((FX&&FX.BIOME_GRADES[b])||'cinematic'):gradeMode; }
function cycleGrade(){ const i=GRADE_CYCLE.indexOf(gradeMode); gradeMode=GRADE_CYCLE[(i+1)%GRADE_CYCLE.length]; const b=document.getElementById('btnGrade'); if(b) b.textContent='🎨 '+gradeMode.toUpperCase(); showMsg('🎨 Color Grade: '+gradeMode.toUpperCase()); }

function effTop(){ return stats.topSpeed; }

function start(trackObj,carId){
  ensureCtx();
  try{ if(document.activeElement && document.activeElement.blur) document.activeElement.blur(); }catch(e){}
  keys={left:false,right:false,gas:false,brake:false,nitro:false}; touch={};
  track=trackObj; car=AVR.carById(carId);
  custom=(AVR.state.carCustom[carId]||{});
  stats=AVR.effectiveStats(carId);
  biome=D.biomeOf(track);
  perlin=FX?FX.makePerlin(track.seed):null;
  splat=FX?FX.generateSplat(track.seed+3,128):null;
  scatterPts=makeRoadsideScatter();
  stars=makeStars();
  const rnd=mulberry(track.seed);
  player={dist:0,lane:0,speed:0,nitro:55,coinsRun:0,crashes:0,nitroUsed:0,topSeen:0};
  const oppNames=["ShadowFox","AaravPro","TurboTina","KenjiDrift","NitroNinja","BlazeItz"];
  opps=oppNames.slice(0,5).map((n,i)=>({
    name:n, dist:20+i*28+rnd()*30, lane:(rnd()*1.3-0.65),
    factor:0.70+rnd()*0.24, speed:40+rnd()*30,
    color:["#00c6ff","#ffd23f","#2ee6a8","#7c5cff","#ffffff"][i], isOpp:true
  }));
  entities=[]; spawnAt=140; coinAt=90; elapsed=0; shakeT=0; result=null; finishFired=false; finished=false; paused=false;
  state="countdown"; countT=3.6;
  $("#pauseMenu").classList.add("hidden"); $("#finishMenu").classList.add("hidden");
  $("#view-main").classList.add("hidden"); $("#view-auth").classList.add("hidden");
  $("#view-race").classList.remove("hidden"); $("#topbar").classList.add("hidden");
  window.scrollTo(0,0);
  cancelAnimationFrame(raf); lastTs=performance.now();
  const loop=ts=>{ const dt=Math.min(0.05,(ts-lastTs)/1000); lastTs=ts; if(!paused) update(dt); draw(); raf=requestAnimationFrame(loop); };
  raf=requestAnimationFrame(loop);
  syncAutoBtn();
  showMsg(`🏁 ${track.name} — ${track.lengthKm} km`);
  const hint=document.getElementById("raceHint");
  if(hint) hint.textContent=autoGas?"🚗 Auto-Gas ON — ◀ ▶ steer · SPACE Nitro · 🎨 GRADE dabao filter badlo":"⌨️ ↑ GAS dabakar rakho · ◀ ▶ steer · SPACE Nitro · 🎨 GRADE filter";
}
function destroy(){ cancelAnimationFrame(raf); raf=null; state="idle"; }

function showMsg(t){ const m=$("#raceMsg"); m.textContent=t; m.style.opacity=1; msgT=2.2; }

/* ── spawning ── */
function spawnAhead(rndDist){
  const ahead=player.dist+VIEW-20;
  const lane=(Math.random()*1.5-0.75);
  const carCols=["#c8ccd6","#2e9be8","#3fbf72","#ffb300","#8a5cff","#ffffff","#ff7b1c"];
  entities.push({type:"traffic",dist:ahead,lane,speed:55+Math.random()*45,
    color:carCols[Math.floor(Math.random()*carCols.length)],spin:0,hit:false,wob:Math.random()*6});
}
function spawnCoinLine(){
  const lane=(Math.random()*1.3-0.65), base=player.dist+VIEW-30;
  for(let i=0;i<5;i++) entities.push({type:"coin",dist:base+i*9,lane});
  if(Math.random()<0.6) entities.push({type:"nitro",dist:base+55,lane:(Math.random()*1.3-0.65)});
}

/* ── update ── */
function update(dt){
  const allKeys=k=>keys[k]||touch[k];
  if(msgT>0){ msgT-=dt; if(msgT<=0) $("#raceMsg").style.opacity=0; }

  if(state==="countdown"){
    countT-=dt;
    const cd=$("#raceCountdown");
    const n=Math.ceil(countT-0.6);
    if(countT>0.6){ cd.textContent=n>0?n:""; cd.classList.remove("go"); }
    else if(finished===false && countT>0){ cd.textContent="GO!"; cd.classList.add("go"); }
    if(countT<=0){ state="racing"; cd.textContent=""; elapsed=0; }
    updateOpponents(dt,true); drawHUD(); return;
  }
  if(state!=="racing"){ drawHUD(); return; }

  elapsed+=dt;
  const top=effTop();
  /* steering */
  const steerRate=(1.5 + stats.hnd*0.022) * (0.55 + player.speed/top*0.75);
  if(allKeys("left")) player.lane-=steerRate*dt;
  if(allKeys("right")) player.lane+=steerRate*dt;
  player.lane=clamp(player.lane,-1.25,1.25);
  const offroad=Math.abs(player.lane)>0.93;
  if(offroad && player.speed>30 && Math.random()<0.06) showMsg("⚠ Off-road! Wapas road par aao");

  /* nitro */
  const usingNitro=allKeys("nitro") && player.nitro>0 && player.speed>10;
  if(usingNitro){ player.nitro=Math.max(0,player.nitro-30*dt); player.nitroUsed+=dt; }
  else player.nitro=Math.min(100,player.nitro+1.6*dt);
  const curTop = top*(usingNitro?1.24:1);

  /* speed physics */
  const accel=(16+stats.acc*0.85)*(usingNitro?1.7:1);
  const gasOn=allKeys("gas") || (autoGas && !allKeys("brake"));
  if(gasOn) player.speed += accel*dt*(1-Math.max(0,player.speed)/(curTop*1.15));
  else player.speed -= 14*dt;
  if(allKeys("brake")) player.speed -= (38+stats.grp*0.4)*dt;
  if(offroad) player.speed -= 26*dt;
  player.speed=clamp(player.speed,0,curTop);
  player.topSeen=Math.max(player.topSeen,player.speed);

  player.dist += player.speed/3.6*dt;
  updateOpponents(dt,false);

  /* traffic */
  const density=track.traffic;
  if(player.dist>spawnAt){ spawnAhead(); spawnAt=player.dist + lerp(260,90,density) + Math.random()*120; }
  if(player.dist>coinAt){ spawnCoinLine(); coinAt=player.dist + 320+Math.random()*380; }

  /* move traffic + collisions + pickups */
  entities.forEach(e=>{
    if(e.type==="traffic") e.dist += e.speed/3.6*dt;
    if(e.hit) e.spin+=dt*6;
    const rel=e.dist-player.dist;
    const laneDiff=Math.abs(e.lane-player.lane);
    if(e.type==="coin" && rel>-8 && rel<10 && laneDiff<0.34 && !e.taken){
      e.taken=true; player.coinsRun++; player.nitro=Math.min(100,player.nitro+3);
    }
    if(e.type==="nitro" && rel>-8 && rel<10 && laneDiff<0.36 && !e.taken){
      e.taken=true; player.nitro=Math.min(100,player.nitro+40); showMsg("🔥 Nitro +40");
    }
    if((e.type==="traffic"||e.type==="opp") && rel>-7 && rel<11 && laneDiff<0.36 && !e.hitCrash){
      e.hitCrash=true; player.crashes++; player.speed*=0.32; shakeT=0.45; shakeAmt=13;
      if(e.type==="traffic"){ e.hit=true; e.speed*=0.3; }
      showMsg("💥 Crash! Speed kam ho gayi");
    }
  });
  entities=entities.filter(e=>!e.taken && e.dist-player.dist>-60 && e.dist-player.dist<VIEW+80);
  /* opponents as entities (synced each frame) */
  opps.forEach(o=>{ let e=entities.find(x=>x.ref===o); if(!e){e={type:"opp",ref:o,color:o.color,lane:o.lane,dist:o.dist,hitCrash:false};entities.push(e);} e.dist=o.dist; e.lane=o.lane; });

  if(shakeT>0) shakeT-=dt;

  /* finish */
  const lenM=track.lengthKm*1000;
  if(player.dist>=lenM && !finished){
    finished=true; state="finished";
    const rank=1+opps.filter(o=>o.dist>player.dist).length;
    player.speed=Math.min(player.speed,60);
    result={track,carId:car.id,rank,time:elapsed,coinsRun:player.coinsRun,crashes:player.crashes,
      topSpeed:Math.round(player.topSeen),distanceKm:track.lengthKm,nitroUsed:Math.round(player.nitroUsed)};
    if(!finishFired){ finishFired=true; setTimeout(()=>{ if(global.onRaceFinish) global.onRaceFinish(result); },700); }
  }
  drawHUD();
}
function updateOpponents(dt,idle){
  const base=effTop();
  opps.forEach(o=>{
    if(idle){ o.dist+=0; return; }
    let target=base*o.factor;
    const gap=o.dist-player.dist;
    if(gap<-260) target*=1.13; else if(gap>320) target*=0.9;      // rubber-band
    o.speed += (target-o.speed)*Math.min(1,dt*0.8);
    o.dist += o.speed/3.6*dt;
    if(Math.random()<dt*0.1) o.lane=clamp(o.lane+(Math.random()*0.5-0.25),-0.72,0.72);
  });
}
/* rank from distances */
function rankNow(){ return 1+opps.filter(o=>o.dist>player.dist).length; }

function drawHUD(){
  if(!player) return;
  $("#hudPos").innerHTML=rankNow()+"<span>/6</span>";
  $("#hudTime").textContent=AVR.fmtTime(elapsed);
  const pct=clamp(player.dist/(track.lengthKm*1000)*100,0,100);
  $("#hudDist").textContent=pct.toFixed(0)+"%";
  $("#hudCoins").textContent=player.coinsRun;
  $("#hudNitro").style.width=player.nitro+"%";
  $("#hudSpeed").textContent=Math.round(player.speed);
  $("#hudProgFill").style.width=pct+"%";
  $("#hudProgCar").style.left=pct+"%";
}

/* ── draw ── */
function roadGeom(t){ // t 0=horizon .. 1=bottom
  const curveShift = (perlin?(perlin.noise1((player?player.dist:0)*0.0016)+perlin.noise1((player?player.dist:0)*0.009)*0.35):Math.sin((player?player.dist:0)*0.0016))*track.curves*150;
  const cx = W/2 + curveShift*Math.pow(1-t,1.6);
  const half = lerp(66,385,Math.pow(t,1.35));
  const y = HORIZON + Math.pow(t,1.5)*(H-HORIZON);
  return {cx,half,y};
}
function proj(dist,lane){
  const rel=dist-player.dist;
  const t=clamp(1-rel/VIEW,0,1);
  const g=roadGeom(Math.pow(t,0.72));
  return {x:g.cx+lane*g.half, y:g.y, t, half:g.half};
}
function draw(){
  if(!ensureCtx()||!track) return;
  if(!off){ try{ off=document.createElement('canvas'); off.width=W; off.height=H; offCtx=off.getContext('2d'); }catch(e){ off=null; offCtx=null; } }
  const main=ctx;
  const rctx=offCtx||main;
  ctx=rctx; ctx.save();
  if(shakeT>0) ctx.translate((Math.random()-0.5)*shakeAmt,(Math.random()-0.5)*shakeAmt);
  drawSky(); drawRoad(); drawEntities(); drawAtmosphere(); drawPlayer();
  if(player && player.speed>165) drawSpeedLines();
  ctx.restore(); ctx=main;
  /* 🎞️ MOTION BLUR (feedback buffer) + 🎨 COLOR GRADING (post-process) */
  if(offCtx && offCtx!==main){
    const blur=FX?FX.motionBlurFactor(player?player.speed:0,lastUsingNitro):0;
    main.save();
    try{ main.filter=FX?FX.gradeFilter(resolvedGrade()):''; }catch(e){}
    if(blur>0.03){
      main.fillStyle='rgba(5,6,18,'+(blur*0.6).toFixed(3)+')'; main.fillRect(0,0,W,H);
      main.globalAlpha=1-blur*0.52;
    }
    if(typeof main.drawImage==='function') main.drawImage(off,0,0);
    try{ main.filter='none'; }catch(e){}
    main.globalAlpha=1;
    if(FX) FX.drawGradeOverlay(main,W,H,resolvedGrade());
    main.restore();
  }
}
function makeRoadsideScatter(){
  if(!FX||!FX.poissonScatter) return [];
  const lenM=track.lengthKm*1000+VIEW+120;
  const raw=FX.poissonScatter({w:lenM,h:44,minDist:15,seed:track.seed+77,maxPoints:1400});
  const rnd=mulberry(track.seed+99);
  const pts=raw.map(pt=>{
    const left=pt.y<22; const yy=left?pt.y:pt.y-22;
    const laneMag=1.22+(yy/22)*2.0;
    const r=rnd(); let type='pine';
    if(biome.id==='desert') type=r<0.5?'palm':(r<0.78?'rock':'grass');
    else if(biome.id==='coast') type=r<0.55?'palm':(r<0.82?'grass':'pine');
    else if(biome.id==='neon') type=r<0.6?'lamp':(r<0.82?'grass':'pine');
    else if(biome.id==='night') type=r<0.45?'lamp':(r<0.78?'pine':'grass');
    else if(biome.id==='snow') type=r<0.72?'pine':'rock';
    if(splat&&FX.sampleSplat){ const sm=FX.sampleSplat(splat,pt.x*0.33,pt.y*2.9); if(sm[2]>0.72) type='rock'; else if(sm[0]>0.78&&type==='pine') type='grass'; }
    return {dist:pt.x, lane:left?-laneMag:laneMag, side:left?-1:1, type, phase:rnd()*6.283, scale:0.75+rnd()*0.65};
  });
  pts.sort((a,b)=>a.dist-b.dist);
  return pts;
}
function makeStars(){
  if(!FX||(biome.id!=='night'&&biome.id!=='neon')) return [];
  return FX.poissonScatter({w:W,h:150,minDist:22,seed:track.seed+5,maxPoints:120}).map(pt=>({x:pt.x,y:8+pt.y,r:0.8+(((pt.x*7+pt.y*13)%10)/10)*1.7,phase:(pt.x+pt.y)%6.28}));
}
function drawSky(){
  const g=ctx.createLinearGradient(0,0,0,HORIZON+40);
  g.addColorStop(0,biome.sky[0]); g.addColorStop(1,biome.sky[1]);
  ctx.fillStyle=g; ctx.fillRect(0,0,W,HORIZON+40);
  /* atmospheric scattering: sun/moon glow halo */
  { const hg=ctx.createRadialGradient(W*0.78,62,10,W*0.78,62,160);
    hg.addColorStop(0, biome.id==='night'?'rgba(180,200,255,0.20)':'rgba(255,224,150,0.34)');
    hg.addColorStop(1,'rgba(255,224,150,0)');
    ctx.fillStyle=hg; ctx.fillRect(W*0.78-160,0,320,230); }
  /* sun/moon */
  ctx.beginPath(); ctx.arc(W*0.78,62,34,0,7); ctx.fillStyle=biome.id==="night"?"#e8ecff":"rgba(255,244,190,.95)"; ctx.fill();
  ctx.shadowColor="rgba(255,220,120,.8)"; ctx.shadowBlur=30; ctx.fill(); ctx.shadowBlur=0;
  if(stars.length){ const stT=performance.now()/1000; ctx.fillStyle='#eaf4ff'; stars.forEach(s=>{ ctx.globalAlpha=0.3+0.65*Math.abs(Math.sin(stT*1.4+s.phase)); ctx.beginPath(); ctx.arc(s.x,s.y,s.r,0,7); ctx.fill(); }); ctx.globalAlpha=1; }
  /* skyline: coast par WATER SHADER samundar, baaki jagah Perlin-noise pahad */
  if(biome.id==='coast' && FX){
    FX.drawWater(ctx,0,HORIZON-54,W,60,performance.now()/1000,{sunX:W*0.78,deep:'#0a6a86',light:biome.sky[1]});
    ctx.fillStyle=biome.ground;
    ctx.beginPath(); ctx.moveTo(0,HORIZON+6); ctx.lineTo(0,HORIZON-16); ctx.lineTo(W*0.22,HORIZON-27); ctx.lineTo(W*0.3,HORIZON+6); ctx.closePath(); ctx.fill();
    ctx.beginPath(); ctx.moveTo(W,HORIZON+6); ctx.lineTo(W,HORIZON-10); ctx.lineTo(W*0.84,HORIZON-21); ctx.lineTo(W*0.78,HORIZON+6); ctx.closePath(); ctx.fill();
  } else {
    ctx.fillStyle=biome.ground;
    ctx.beginPath(); ctx.moveTo(0,HORIZON+6);
    const par=player.dist*0.35;
    const peakBase=biome.id==='snow'?86:biome.id==='desert'?30:60;
    for(let x=-40;x<=W+40;x+=36){
      const n=perlin?Math.abs(perlin.fbm((x+par)*0.006, biome.id.length*7.3, 4)):0.5;
      ctx.lineTo(x, HORIZON-peakBase*(0.35+n*0.95));
    }
    ctx.lineTo(W,HORIZON+6); ctx.closePath(); ctx.globalAlpha=.9; ctx.fill(); ctx.globalAlpha=1;
  }
  /* ground */
  ctx.fillStyle=biome.ground; ctx.fillRect(0,HORIZON+4,W,H-HORIZON);
}
function drawRoad(){
  const atmo=BIOME_ATMO[biome.id]||BIOME_ATMO.night;
  currentWind=FX?FX.windGust(perlin,performance.now()/1000,(biome.id==='coast'||biome.id==='desert')?1.35:biome.id==='snow'?1.15:0.85):0.8;
  const slices=26, segLen=14;
  for(let i=slices;i>=0;i--){
    const t0=i/slices, t1=(i-1)/slices;
    const g0=roadGeom(t0), g1=roadGeom(Math.max(0,t1));
    const worldSeg=Math.floor(player.dist/segLen)+i;
    ctx.beginPath();
    ctx.moveTo(g0.cx-g0.half,g0.y); ctx.lineTo(g0.cx+g0.half,g0.y);
    ctx.lineTo(g1.cx+g1.half,g1.y); ctx.lineTo(g1.cx-g1.half,g1.y); ctx.closePath();
    const baseRoad=(worldSeg%2===0)?biome.road:shadeHex(biome.road,10);
    const fogF=FX?FX.fogFactor((1-i/slices)*VIEW,atmo.density):0;
    ctx.fillStyle=FX?FX.mixHex(baseRoad,atmo.haze,fogF*0.82):baseRoad; ctx.fill();
    /* rumble edges */
    ctx.fillStyle=(worldSeg%2===0)?"#dfe6f2":"#e83a4d";
    const ew0=g0.half*0.07+2;
    ctx.fillRect(g0.cx-g0.half-ew0,g1.y,ew0*1.4,g0.y-g1.y+1);
    ctx.fillRect(g0.cx+g0.half,g1.y,ew0*1.4,g0.y-g1.y+1);
    /* lane dashes */
    if(worldSeg%2===0){
      ctx.fillStyle="rgba(255,255,255,.85)";
      [-0.33,0.33].forEach(L=>{
        const x0=g0.cx+L*g0.half, x1=g1.cx+L*g1.half;
        ctx.beginPath();
        ctx.moveTo(x0-2,g0.y); ctx.lineTo(x0+2,g0.y); ctx.lineTo(x1+1,g1.y); ctx.lineTo(x1-1,g1.y); ctx.closePath(); ctx.fill();
      });
    }
  }
  /* 🌍 SPLAT MAPPING: R=grass(moisture) G=sand B=rock masks se terrain patches */
  if(FX && splat){
    const pal=SPLAT_PALETTES[biome.id]||SPLAT_PALETTES.night;
    const sd=Math.floor(player.dist/16)*16;
    for(let d=sd;d<player.dist+VIEW;d+=16){
      [-1,1].forEach(side=>{
        const sm=FX.sampleSplat(splat,(d*0.33+side*57)%128,(d*0.11+side*31)%128);
        const p=proj(d,side*1.62); if(p.t<=0.03) return;
        ctx.fillStyle=FX.blendSplat(sm,pal); ctx.globalAlpha=0.32+p.t*0.3;
        ctx.beginPath(); ctx.ellipse(p.x,p.y+4,p.half*0.42,p.half*0.10,side*0.2,0,7); ctx.fill(); ctx.globalAlpha=1;
      });
    }
  }
  /* 💧 WATER SHADER on asphalt: wet-road sheen + sun glitter sparkles */
  const wet=BIOME_WET[biome.id]||0.2;
  if(FX && wet>0.05){
    const wt=performance.now()/1000;
    for(let i=0;i<22;i++){
      const cell=Math.floor(player.dist/18)+i;
      const d=cell*18+FX.hashRand(cell*3.7)*14;
      const rel=d-player.dist; if(rel<0||rel>VIEW) continue;
      const lane=-0.8+FX.hashRand(cell*9.1+4)*1.6;
      const p=proj(d,lane);
      const tw=0.5+0.5*Math.sin(wt*3+i*1.7);
      ctx.save(); ctx.globalAlpha=wet*0.20*tw*Math.max(0.15,p.t); ctx.fillStyle='#cfeaff';
      ctx.beginPath(); ctx.ellipse(p.x,p.y,p.half*0.09,p.half*0.028,0,0,7); ctx.fill(); ctx.restore();
    }
  }
  /* 🌴 POISSON SCATTER roadside objects (Bridson min-distance) + wind sway */
  if(scatterPts && scatterPts.length){
    for(const pt of scatterPts){
      const rel=pt.dist-player.dist;
      if(rel<-20) continue;
      if(rel>VIEW) break;
      const p=proj(pt.dist,pt.lane); if(p.t<=0.02) continue;
      const s=(0.25+p.t*1.5)*pt.scale;
      if(pt.type==='palm') drawPalm(p.x,p.y,s,pt.side,pt.phase);
      else if(pt.type==='pine') drawPine(p.x,p.y,s,pt.phase);
      else if(pt.type==='lamp') drawLamp(p.x,p.y,s,pt.side,pt.phase);
      else if(pt.type==='grass') drawGrass(p.x,p.y,s,pt.phase);
      else drawRock(p.x,p.y,s,pt.phase);
    }
  } else {
    const startD=Math.floor(player.dist/55)*55;
    for(let d=startD;d<player.dist+VIEW;d+=55){
      [-1,1].forEach(side=>{
        const p=proj(d,side*1.35); if(p.t<=0.02) return;
        const s=0.25+p.t*1.5;
        if(biome.id==="desert"||biome.id==="coast") drawPalm(p.x,p.y,s,side,d*0.1);
        else if(biome.id==="neon") drawLamp(p.x,p.y,s,side,d*0.1);
        else drawPine(p.x,p.y,s,d*0.1);
      });
    }
  }
}
function shadeHex(hex,amt){ const n=parseInt(hex.slice(1),16);
  const r=clamp((n>>16)+amt,0,255),g=clamp(((n>>8)&255)+amt,0,255),b=clamp((n&255)+amt,0,255);
  return "#"+((r<<16)|(g<<8)|b).toString(16).padStart(6,"0"); }
function drawPalm(x,y,s,side,phase){
  if(FX){ FX.drawWindPalm(ctx,x,y,s,performance.now()/1000,phase||0,currentWind,side); return; }
  ctx.save(); ctx.translate(x,y); ctx.scale(s*side,s);
  ctx.strokeStyle="#5a3d1e"; ctx.lineWidth=5; ctx.beginPath(); ctx.moveTo(0,0); ctx.quadraticCurveTo(4,-26,10,-44); ctx.stroke();
  ctx.strokeStyle="#1e9e55"; ctx.lineWidth=4;
  for(let i=0;i<5;i++){ const a=-0.4-i*0.5; ctx.beginPath(); ctx.moveTo(10,-44); ctx.quadraticCurveTo(10+Math.cos(a)*18,-44+Math.sin(a)*12-6,10+Math.cos(a)*26,-44+Math.sin(a)*16+8); ctx.stroke(); }
  ctx.restore(); }
function drawPine(x,y,s,phase){
  if(FX){ FX.drawWindPine(ctx,x,y,s,performance.now()/1000,phase||0,currentWind); return; }
  ctx.save(); ctx.translate(x,y); ctx.scale(s,s);
  ctx.fillStyle="#24402e"; ctx.beginPath(); ctx.moveTo(0,-52); ctx.lineTo(15,-24); ctx.lineTo(7,-24); ctx.lineTo(19,-4); ctx.lineTo(-19,-4); ctx.lineTo(-7,-24); ctx.lineTo(-15,-24); ctx.closePath(); ctx.fill();
  ctx.fillStyle="#5a3d1e"; ctx.fillRect(-3,-4,6,8); ctx.restore(); }
function drawGrass(x,y,s,phase){
  if(FX){ FX.drawWindGrass(ctx,x,y,s,performance.now()/1000,phase||0,currentWind); return; }
  ctx.save(); ctx.translate(x,y); ctx.scale(s,s); ctx.strokeStyle="#2e9e5b"; ctx.lineWidth=2.4;
  for(let i=-2;i<=2;i++){ ctx.beginPath(); ctx.moveTo(i*4,0); ctx.lineTo(i*5,-14); ctx.stroke(); } ctx.restore(); }
function drawRock(x,y,s,phase){
  ctx.save(); ctx.translate(x,y); ctx.scale(s,s);
  ctx.fillStyle="#6a7386"; ctx.beginPath(); ctx.moveTo(-16,0); ctx.lineTo(-8,-13); ctx.lineTo(3,-17); ctx.lineTo(15,-7); ctx.lineTo(17,0); ctx.closePath(); ctx.fill();
  ctx.fillStyle="rgba(255,255,255,.22)"; ctx.beginPath(); ctx.moveTo(-8,-13); ctx.lineTo(3,-17); ctx.lineTo(8,-8); ctx.lineTo(-4,-6); ctx.closePath(); ctx.fill();
  if(biome.id==='snow'){ ctx.fillStyle="#fff"; ctx.beginPath(); ctx.moveTo(-8,-13); ctx.lineTo(3,-17); ctx.lineTo(10,-11); ctx.lineTo(-2,-10); ctx.closePath(); ctx.fill(); }
  ctx.restore(); }
function drawLamp(x,y,s,side,phase){ ctx.save(); ctx.translate(x,y); ctx.scale(s,s);
  ctx.strokeStyle="#39415a"; ctx.lineWidth=3.4; ctx.beginPath(); ctx.moveTo(0,0); ctx.lineTo(0,-46); ctx.lineTo(-14*side,-50); ctx.stroke();
  ctx.beginPath(); ctx.arc(-14*side,-48,4.5,0,7); ctx.fillStyle=biome.edge; ctx.shadowColor=biome.edge; ctx.shadowBlur=12; ctx.fill(); ctx.shadowBlur=0;
  /* 🟣 wind me lehrata hua jhanda (wind shader) */
  if(FX){ const wt=performance.now()/1000; const fl=Math.sin(wt*6+(phase||0))*3*currentWind;
    ctx.fillStyle=biome.id==='neon'?'#ff2e63':'#ffd23f';
    ctx.beginPath(); ctx.moveTo(-14*side,-50); ctx.lineTo(-14*side-17*side,-47+fl*0.4); ctx.lineTo(-14*side,-43); ctx.closePath(); ctx.fill(); }
  ctx.restore(); }

function drawEntities(){
  const vis=entities.map(e=>({e,rel:e.dist-player.dist})).filter(o=>o.rel>-25&&o.rel<VIEW).sort((a,b)=>b.rel-a.rel);
  vis.forEach(({e})=>{
    const p=proj(e.dist,e.lane);
    if(e.type==="coin"){
      const r=6+p.t*16, bob=Math.sin(performance.now()/180+e.dist)*3;
      ctx.save(); ctx.globalAlpha=FX?1-FX.fogFactor(Math.max(0,e.dist-player.dist),(BIOME_ATMO[biome.id]||BIOME_ATMO.night).density)*0.7:1; ctx.translate(p.x,p.y-r-bob);
      ctx.beginPath(); ctx.arc(0,0,r,0,7);
      const g=ctx.createRadialGradient(-r*0.3,-r*0.3,1,0,0,r); g.addColorStop(0,"#ffe98a"); g.addColorStop(1,"#e8a200");
      ctx.fillStyle=g; ctx.shadowColor="#ffd23f"; ctx.shadowBlur=10; ctx.fill(); ctx.shadowBlur=0;
      ctx.fillStyle="#8a6100"; ctx.font=`900 ${r*1.1}px Orbitron`; ctx.textAlign="center"; ctx.textBaseline="middle"; ctx.fillText("₹",0,1);
      ctx.restore();
    } else if(e.type==="nitro"){
      const r=8+p.t*20;
      ctx.save(); ctx.globalAlpha=FX?1-FX.fogFactor(Math.max(0,e.dist-player.dist),(BIOME_ATMO[biome.id]||BIOME_ATMO.night).density)*0.7:1; ctx.translate(p.x,p.y-r); ctx.font=`${r*2.2}px serif`; ctx.textAlign="center"; ctx.textBaseline="middle";
      ctx.shadowColor="#00e5ff"; ctx.shadowBlur=16; ctx.fillText("🔥",0,0); ctx.restore();
    } else {
      const w=26+Math.pow(p.t,1.5)*175, h=w*0.6;
      ctx.save();
      if(e.spin){ ctx.translate(p.x,p.y-h/2); ctx.rotate(Math.min(1.4,e.spin)*1); ctx.translate(-p.x,-(p.y-h/2)); }
      const atmoE=BIOME_ATMO[biome.id]||BIOME_ATMO.night;
      const fogF=FX?FX.fogFactor(Math.max(0,e.dist-player.dist),atmoE.density):0;
      const foggedCol=FX?FX.mixHex(e.color,atmoE.haze,fogF*0.85):e.color;
      global.AVR_CARRENDER.drawRearCar(ctx,p.x,p.y-h/2,w,h,{color:foggedCol},{spoiler:e.type==="traffic"?"none":"gt"},{});
      /* opp name tag */
      if(e.type==="opp"&&e.ref&&p.t>0.4){ ctx.fillStyle="rgba(0,0,0,.55)"; const label=e.ref.name;
        ctx.font=`800 ${Math.max(11,w*0.11)}px Inter`; const tw=ctx.measureText(label).width+14;
        ctx.fillRect(p.x-tw/2,p.y-h-24,tw,18); ctx.fillStyle="#fff"; ctx.textAlign="center"; ctx.fillText(label,p.x,p.y-h-11); }
      ctx.restore();
    }
  });
}
function drawAtmosphere(){
  const atmo=BIOME_ATMO[biome.id]||BIOME_ATMO.night;
  const g=ctx.createLinearGradient(0,HORIZON-16,0,HORIZON+150);
  g.addColorStop(0,atmo.haze);
  try{ g.addColorStop(1,atmo.haze+'00'); }catch(e){ g.addColorStop(1,'rgba(0,0,0,0)'); }
  ctx.save(); ctx.globalAlpha=atmo.strength; ctx.fillStyle=g; ctx.fillRect(0,HORIZON-16,W,166); ctx.restore();
}
function drawPlayer(){
  const usingNitro=(keys.nitro||touch.nitro)&&player.nitro>0&&state==="racing";
  lastUsingNitro=usingNitro;
  const laneX=W/2+player.lane*300;
  const tilt=clamp((keys.left||touch.left?-0.06:0)+(keys.right||touch.right?0.06:0)+player.lane*0.01,-0.09,0.09);
  const neonHex=custom.neon&&custom.neon!=="off"?((D.NEONS.find(n=>n.id===custom.neon)||{}).hex):null;
  global.AVR_CARRENDER.drawRearCar(ctx,laneX,452,196,122,{color:car.color},custom,{nitro:usingNitro,tilt,neonHex});
  if(usingNitro){ ctx.fillStyle="rgba(0,229,255,.10)"; ctx.fillRect(0,0,W,H); }
}
function drawSpeedLines(){
  ctx.strokeStyle="rgba(255,255,255,.28)"; ctx.lineWidth=2;
  for(let i=0;i<9;i++){ const x=Math.random()*W,y=Math.random()*H,len=30+Math.random()*70;
    ctx.beginPath(); ctx.moveTo(x,y); ctx.lineTo(x+(x<W/2?-len:len),y); ctx.stroke(); }
}

/* ── public controls (buttons + keys call these) ── */
function togglePause(force){
  if(state!=="racing"&&!paused) return;
  paused = force!==undefined?force:!paused;
  $("#pauseMenu").classList.toggle("hidden",!paused);
}
function restartRace(){ if(track&&car) start(track,car.id); }
function quitRace(){
  destroy();
  $("#view-race").classList.add("hidden");
  $("#view-main").classList.remove("hidden");
  $("#topbar").classList.remove("hidden");
  if(global.showPage) global.showPage("tracks");
}
function touchKey(k,v){ touch[k]=!!v; }

document.addEventListener("keydown",e=>{
  const k=e.key;
  if(k==="ArrowLeft"||k==="a"||k==="A") keys.left=true;
  else if(k==="ArrowRight"||k==="d"||k==="D") keys.right=true;
  else if(k==="ArrowUp"||k==="w"||k==="W") keys.gas=true;
  else if(k==="ArrowDown"||k==="s"||k==="S") keys.brake=true;
  else if(k===" "){ keys.nitro=true; if(state!=="idle") e.preventDefault(); }
  else if(k==="Escape"&&state==="racing") togglePause();
  if(["ArrowUp","ArrowDown","ArrowLeft","ArrowRight"," "].includes(k)&&state==="racing") e.preventDefault();
});
document.addEventListener("keyup",e=>{
  const k=e.key;
  if(k==="ArrowLeft"||k==="a"||k==="A") keys.left=false;
  else if(k==="ArrowRight"||k==="d"||k==="D") keys.right=false;
  else if(k==="ArrowUp"||k==="w"||k==="W") keys.gas=false;
  else if(k==="ArrowDown"||k==="s"||k==="S") keys.brake=false;
  else if(k===" ") keys.nitro=false;
});
window.addEventListener("resize",()=>{});
function clearControls(){ keys={left:false,right:false,gas:false,brake:false,nitro:false}; touch={}; }
window.addEventListener("mouseup",clearControls);
window.addEventListener("pointerup",clearControls);
window.addEventListener("pointercancel",clearControls);
window.addEventListener("blur",()=>{ clearControls(); if(state==="racing"&&!paused) togglePause(true); });
document.addEventListener("DOMContentLoaded",()=>{ ensureCtx();
  const ab=document.getElementById("btnAutoGas"); if(ab) ab.onclick=e=>{ if(window.Race3D&&Race3D.isActive&&Race3D.isActive()) Race3D.toggleAutoGas(); else toggleAutoGas(); e.currentTarget.blur(); };
  const gb=document.getElementById("btnGrade"); if(gb) gb.onclick=e=>{ if(window.Race3D&&Race3D.isActive&&Race3D.isActive()) Race3D.cycleGrade(); else cycleGrade(); e.currentTarget.blur(); };
  syncAutoBtn();
  document.querySelectorAll("#touchControls button").forEach(b=>{ b.addEventListener("mousedown",e=>e.preventDefault()); b.addEventListener("touchstart",e=>e.preventDefault(),{passive:false}); });
});
/* canvas may already exist if script loaded after DOMContentLoaded */
if(document.readyState!=="loading"){ cv=document.getElementById("raceCanvas"); if(cv) ctx=cv.getContext("2d"); }

global.RaceGame={start,destroy,togglePause,restartRace,quitRace,touchKey,toggleAutoGas,getState:()=>({state,paused,track,car,autoGas,player:player?{dist:Math.round(player.dist),speed:Math.round(player.speed),lane:+player.lane.toFixed(2)}:null})};
if(document.readyState!=="loading"){ const ab=document.getElementById("btnAutoGas"); if(ab) ab.onclick=e=>{ if(window.Race3D&&Race3D.isActive&&Race3D.isActive()) Race3D.toggleAutoGas(); else toggleAutoGas(); e.currentTarget.blur(); }; const gb=document.getElementById("btnGrade"); if(gb) gb.onclick=e=>{ if(window.Race3D&&Race3D.isActive&&Race3D.isActive()) Race3D.cycleGrade(); else cycleGrade(); e.currentTarget.blur(); }; syncAutoBtn(); }
})(window);
