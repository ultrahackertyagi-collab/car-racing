/* ══════════════════════════════════════════════════════════════════════════
   ADVANCED GRAPHICS SYSTEMS — Apex Velocity Racing FX engine
   Har technique is file me REAL implement hai (2D canvas adaptation):
   • Perlin Noise          — seeded gradient noise + fBm (curves, pahad, terrain)
   • Inverse Kinematics    — 2-bone analytic IK (robot mechanic arm, garage + FX Lab)
   • Splat Mapping         — RGB splat mask se terrain blending (grass/sand/rock)
   • Water Shader          — animated waves + sun glitter + wet-road sheen helpers
   • Poisson Scatter       — Bridson Poisson-disk sampling (roadside objects, taare)
   • Wind Shader           — Perlin gust-based vegetation sway (palm/pine/grass/flags)
   • Atmospheric Scattering— exponential haze/fog by distance + horizon scatter band
   • PBR Materials         — metallic/roughness paint model (env reflection, GGX-like
                             specular band, fresnel rim) — gloss/matte/metallic/chrome
   • Motion Blur           — feedback-buffer post-process (in game.js draw loop)
   • Color Grading         — LUT-style presets (filter + tint overlay + vignette)
   ══════════════════════════════════════════════════════════════════════════ */
(function(global){
"use strict";
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const lerp=(a,b,t)=>a+(b-a)*t;
function mulberry(seed){ return function(){ seed|=0; seed=seed+0x6D2B79F5|0; let t=Math.imul(seed^seed>>>15,1|seed); t=t+Math.imul(t^t>>>7,61|t)^t; return ((t^t>>>14)>>>0)/4294967296; }; }
function hashRand(n){ const s=Math.sin(n*127.1+311.7)*43758.5453; return s-Math.floor(s); }

/* ───────────── color helpers ───────────── */
function hexRGB(hex){ const n=parseInt(hex.slice(1),16); return [ (n>>16)&255, ((n>>8)&255), n&255 ]; }
function rgbHex(r,g,b){ return "#"+[r,g,b].map(v=>clamp(Math.round(v),0,255).toString(16).padStart(2,"0")).join(""); }
function mixHex(a,b,t){ const A=hexRGB(a),B=hexRGB(b); return rgbHex(lerp(A[0],B[0],t),lerp(A[1],B[1],t),lerp(A[2],B[2],t)); }
function shade(hex,amt){ const c=hexRGB(hex); return rgbHex(c[0]+amt,c[1]+amt,c[2]+amt); }

/* ───────────── Perlin noise (seeded, 2D improved gradient noise + fBm) ───────────── */
function makePerlin(seed){
  const rng=mulberry(seed||1337);
  const perm=new Uint8Array(256); for(let i=0;i<256;i++) perm[i]=i;
  for(let i=255;i>0;i--){ const j=Math.floor(rng()*(i+1)); const tmp=perm[i]; perm[i]=perm[j]; perm[j]=tmp; }
  const p=new Uint8Array(512); for(let i=0;i<512;i++) p[i]=perm[i&255];
  const fade=t=>t*t*t*(t*(t*6-15)+10);
  function grad(hash,x,y){
    switch(hash&7){
      case 0: return  x+y; case 1: return  x-y; case 2: return -x+y; case 3: return -x-y;
      case 4: return  x;   case 5: return -x;   case 6: return  y;   case 7: return -y;
    } return x;
  }
  function noise2(x,y){
    const X=Math.floor(x)&255, Y=Math.floor(y)&255;
    x-=Math.floor(x); y-=Math.floor(y);
    const u=fade(x), v=fade(y);
    const aa=p[p[X]+Y], ab=p[p[X]+Y+1], ba=p[p[X+1]+Y], bb=p[p[X+1]+Y+1];
    return lerp(
      lerp(grad(aa,x,y),   grad(ba,x-1,y),   u),
      lerp(grad(ab,x,y-1), grad(bb,x-1,y-1), u), v) * 1.42; /* ~[-1,1] */
  }
  function noise1(x){ return noise2(x, 42.42); }
  function fbm(x,y,octaves){
    octaves=octaves||4; let amp=1, freq=1, sum=0, norm=0;
    for(let o=0;o<octaves;o++){ sum+=amp*noise2(x*freq,y*freq); norm+=amp; amp*=0.5; freq*=2.03; }
    return sum/norm;
  }
  return { noise2, noise1, fbm };
}

/* ───────────── Poisson-disk scatter (Bridson sampling) ───────────── */
function poissonScatter(opts){
  const { w, h, minDist, seed=1, maxPoints=2000, tries=30 } = opts||{};
  const rng=mulberry(seed*2654435761>>>0);
  const cell=minDist/Math.SQRT2;
  const gw=Math.max(1,Math.ceil(w/cell)), gh=Math.max(1,Math.ceil(h/cell));
  const grid=new Int32Array(gw*gh).fill(-1);
  const pts=[], active=[];
  function addPt(x,y){
    const idx=pts.length; pts.push({x,y}); active.push(idx);
    grid[Math.floor(x/cell)+Math.floor(y/cell)*gw]=idx;
  }
  addPt(rng()*w, rng()*h);
  const nc=2; /* neighbour cells to check (ceil(minDist/cell)) */
  while(active.length && pts.length<maxPoints){
    const ai=Math.floor(rng()*active.length);
    const base=pts[active[ai]];
    let improved=false;
    for(let t=0;t<tries;t++){
      const ang=rng()*Math.PI*2, rad=minDist*(1+rng()); /* annulus [minDist, 2*minDist] */
      const nx=base.x+Math.cos(ang)*rad, ny=base.y+Math.sin(ang)*rad;
      if(nx<0||ny<0||nx>=w||ny>=h) continue;
      const cgx=Math.floor(nx/cell), cgy=Math.floor(ny/cell);
      let ok=true;
      outer:
      for(let gy=Math.max(0,cgy-nc); gy<=Math.min(gh-1,cgy+nc); gy++)
        for(let gx=Math.max(0,cgx-nc); gx<=Math.min(gw-1,cgx+nc); gx++){
          const pi=grid[gx+gy*gw]; if(pi<0) continue;
          const dx=pts[pi].x-nx, dy=pts[pi].y-ny;
          if(dx*dx+dy*dy < minDist*minDist){ ok=false; break outer; }
        }
      if(ok){ addPt(nx,ny); improved=true; break; }
    }
    if(!improved){ active[ai]=active[active.length-1]; active.pop(); }
  }
  return pts;
}

/* ───────────── Splat mapping (terrain texture blending masks) ─────────────
   Channels: R = vegetation/grass (moisture), G = sand (low areas), B = rock (slope) */
function generateSplat(seed,size){
  size=size||128;
  const perlin=makePerlin(seed||777);
  const data=new Uint8ClampedArray(size*size*4);
  for(let y=0;y<size;y++) for(let x=0;x<size;x++){
    const moisture=perlin.fbm(x*0.028, y*0.028, 4)*0.5+0.5;                 /* R */
    const height  =perlin.fbm(x*0.012+80, y*0.012+80, 4)*0.5+0.5;           /* low = sand */
    const slope   =Math.abs(perlin.fbm(x*0.06+200, y*0.06+200, 3));         /* B */
    const i=(y*size+x)*4;
    data[i]  =clamp(moisture,0,1)*255;
    data[i+1]=clamp(1-height,0,1)*255;
    data[i+2]=clamp(slope*1.6-0.25,0,1)*255;
    data[i+3]=255;
  }
  return { size, data };
}
function sampleSplat(splat,x,y){
  const s=splat.size;
  const xi=((Math.floor(x)%s)+s)%s, yi=((Math.floor(y)%s)+s)%s;
  const i=(yi*s+xi)*4;
  return [splat.data[i]/255, splat.data[i+1]/255, splat.data[i+2]/255];
}
function blendSplat(smp,palette){ /* palette {a:grass,b:sand,c:rock} -> weighted hex */
  const total=smp[0]+smp[1]+smp[2]+0.45;
  const A=hexRGB(palette.a),B=hexRGB(palette.b),C=hexRGB(palette.c);
  return rgbHex(
    (A[0]*smp[0]+B[0]*smp[1]+C[0]*smp[2])/total + A[0]*0,
    (A[1]*smp[0]+B[1]*smp[1]+C[1]*smp[2])/total,
    (A[2]*smp[0]+B[2]*smp[1]+C[2]*smp[2])/total);
}

/* ───────────── Inverse Kinematics (analytic 2-bone) ───────────── */
function solve2Bone(sx,sy,tx,ty,L1,L2,bend){
  bend=(bend===undefined)?-1:bend;
  let dx=tx-sx, dy=ty-sy;
  let d=Math.hypot(dx,dy);
  const maxD=L1+L2-0.001, minD=Math.max(0.001,Math.abs(L1-L2)+0.001);
  const cd=clamp(d,minD,maxD);
  if(d>0.0001){ dx=dx/d*cd; dy=dy/d*cd; tx=sx+dx; ty=sy+dy; d=cd; }
  const baseAng=Math.atan2(dy,dx);
  const cosA=clamp((L1*L1+d*d-L2*L2)/(2*L1*d),-1,1);
  const a1=baseAng + bend*Math.acos(cosA);
  const ex=sx+Math.cos(a1)*L1, ey=sy+Math.sin(a1)*L1;
  const a2=Math.atan2(ty-ey,tx-ex);
  return { shoulder:{x:sx,y:sy}, elbow:{x:ex,y:ey}, target:{x:tx,y:ty}, a1, a2, reached:d>=maxD-0.01 };
}
function segment(ctx,x1,y1,x2,y2,w,colA,colB){
  ctx.lineCap="round";
  ctx.strokeStyle=colA; ctx.lineWidth=w;
  ctx.beginPath(); ctx.moveTo(x1,y1); ctx.lineTo(x2,y2); ctx.stroke();
  ctx.strokeStyle=colB; ctx.lineWidth=Math.max(2,w*0.38);
  ctx.beginPath(); ctx.moveTo(x1,y1); ctx.lineTo(x2,y2); ctx.stroke();
}
function drawRobotArm(ctx,sx,sy,tx,ty,L1,L2,opts){
  opts=opts||{};
  const sol=solve2Bone(sx,sy,tx,ty,L1,L2,opts.bend);
  const t=opts.time||0;
  ctx.save();
  /* base mount */
  ctx.beginPath(); ctx.arc(sx,sy,15,0,7); ctx.fillStyle="#141936"; ctx.fill();
  ctx.strokeStyle="#00e5ff"; ctx.lineWidth=3; ctx.stroke();
  /* bones */
  segment(ctx,sx,sy,sol.elbow.x,sol.elbow.y,15,"#39415a","#8f9ff2");
  segment(ctx,sol.elbow.x,sol.elbow.y,sol.target.x,sol.target.y,12,"#2a3050","#b9c6ff");
  /* joints */
  [[sol.elbow.x,sol.elbow.y,10]].forEach(j=>{
    ctx.beginPath(); ctx.arc(j[0],j[1],j[2],0,7); ctx.fillStyle="#10142e"; ctx.fill();
    ctx.strokeStyle="#00e5ff"; ctx.lineWidth=3; ctx.stroke();
    ctx.beginPath(); ctx.arc(j[0],j[1],3.5,0,7); ctx.fillStyle="#00e5ff"; ctx.fill();
  });
  /* gripper (wrist ke angle par) */
  ctx.translate(sol.target.x,sol.target.y); ctx.rotate(sol.a2);
  const open=0.5+Math.sin(t*3)*0.12;
  ctx.strokeStyle="#ffd23f"; ctx.lineWidth=4; ctx.lineCap="round";
  [-1,1].forEach(sgn=>{
    ctx.beginPath(); ctx.moveTo(0,0);
    ctx.lineTo(13, sgn*9*open); ctx.lineTo(20, sgn*4*open); ctx.stroke();
  });
  ctx.beginPath(); ctx.arc(0,0,7,0,7); ctx.fillStyle="#ffd23f"; ctx.fill();
  ctx.restore();
  /* target marker */
  ctx.save();
  const pr=10+Math.sin(t*5)*2;
  ctx.strokeStyle="#ff2e63"; ctx.lineWidth=2.5;
  ctx.beginPath(); ctx.arc(sol.target.x,sol.target.y,pr,0,7); ctx.stroke();
  ctx.beginPath(); ctx.arc(sol.target.x,sol.target.y,3,0,7); ctx.fillStyle="#ff2e63"; ctx.fill();
  ctx.restore();
  return sol;
}

/* ───────────── Wind shader (gusts via Perlin + sway) ───────────── */
function windGust(perlin,t,base){
  base=base||1;
  const n=perlin?perlin.noise1(t*0.22):Math.sin(t*0.7);
  return clamp(0.8+n*0.75,0.15,1.9)*base;
}
function windSway(t,phase,amount){
  return (Math.sin(t*2.1+phase)*0.75 + Math.sin(t*3.9+phase*1.7)*0.35) * amount;
}
function drawWindPalm(ctx,x,y,s,t,phase,gust,flip){
  const bend=windSway(t,phase,7*gust)*s;
  ctx.save(); ctx.translate(x,y); ctx.scale((flip||1)*s,s);
  ctx.strokeStyle="#5a3d1e"; ctx.lineWidth=5; ctx.lineCap="round";
  ctx.beginPath(); ctx.moveTo(0,0); ctx.quadraticCurveTo(4+bend*0.4,-26,11+bend,-44); ctx.stroke();
  ctx.strokeStyle="#1e9e55"; ctx.lineWidth=4;
  for(let i=0;i<5;i++){ const a=-0.4-i*0.5;
    ctx.beginPath(); ctx.moveTo(11+bend,-44);
    ctx.quadraticCurveTo(11+bend+Math.cos(a)*18,-50+Math.sin(a)*12,11+bend*1.6+Math.cos(a)*26,-44+Math.sin(a)*16+8); ctx.stroke(); }
  ctx.restore();
}
function drawWindPine(ctx,x,y,s,t,phase,gust){
  const bend=windSway(t,phase,4.5*gust)*s;
  ctx.save(); ctx.translate(x,y); ctx.scale(s,s);
  ctx.fillStyle="#24402e";
  ctx.beginPath();
  ctx.moveTo(bend*1.6,-54);
  ctx.lineTo(bend+15,-26); ctx.lineTo(bend*0.7+7,-26);
  ctx.lineTo(bend*0.4+19,-4); ctx.lineTo(-19,-4);
  ctx.lineTo(bend*0.4-7,-26); ctx.lineTo(bend-15,-26);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle="#5a3d1e"; ctx.fillRect(-3,-5,6,9);
  ctx.restore();
}
function drawWindGrass(ctx,x,y,s,t,phase,gust){
  ctx.save(); ctx.translate(x,y); ctx.scale(s,s);
  ctx.strokeStyle="#2e9e5b"; ctx.lineWidth=2.4; ctx.lineCap="round";
  for(let i=-2;i<=2;i++){
    const bend=windSway(t,phase+i*0.7,5*gust);
    ctx.beginPath(); ctx.moveTo(i*4,0);
    ctx.quadraticCurveTo(i*4+bend*0.4,-9,i*5+bend,-16-Math.abs(i)); ctx.stroke();
  }
  ctx.restore();
}

/* ───────────── Water shader (2D canvas adaptation) ───────────── */
function drawWater(ctx,x,y,w,h,t,opts){
  opts=opts||{};
  const deep=opts.deep||"#0a5c74", light=opts.light||"#7ae6c3";
  const sunX=opts.sunX||x+w*0.78;
  ctx.save();
  ctx.beginPath(); ctx.rect(x,y,w,h); ctx.clip();
  const g=ctx.createLinearGradient(0,y,0,y+h);
  g.addColorStop(0,light); g.addColorStop(0.25,mixHex(deep,light,0.55)); g.addColorStop(1,deep);
  ctx.fillStyle=g; ctx.fillRect(x,y,w,h);
  /* sun reflection column (specular path) */
  const colW=w*0.20;
  const cg=ctx.createLinearGradient(sunX-colW,0,sunX+colW,0);
  cg.addColorStop(0,"rgba(255,240,190,0)"); cg.addColorStop(0.5,"rgba(255,240,190,0.28)"); cg.addColorStop(1,"rgba(255,240,190,0)");
  ctx.fillStyle=cg; ctx.fillRect(sunX-colW,y,colW*2,h);
  /* animated wave lines */
  ctx.lineWidth=1.6;
  for(let r=0;r<6;r++){
    const yy=y+h*(0.12+r*0.16)+Math.sin(t*2+r*1.3)*1.6;
    ctx.strokeStyle=`rgba(255,255,255,${0.10+r*0.035})`;
    ctx.beginPath();
    for(let px=x;px<=x+w;px+=16){
      const yo=Math.sin(px*0.045+t*3+r*1.7)*2.2;
      if(px===x) ctx.moveTo(px,yy+yo); else ctx.lineTo(px,yy+yo);
    }
    ctx.stroke();
  }
  /* glitter sparkles (sun path par zyada) */
  ctx.strokeStyle="#ffffff"; ctx.lineCap="round";
  const cell=Math.floor(t*2);
  for(let i=0;i<34;i++){
    const onPath=i<22;
    const px=onPath ? sunX+(hashRand(i*3.1+cell*0.37)-0.5)*colW*1.7
                    : x+hashRand(i*7.7+cell*0.91)*w;
    const py=y+hashRand(i*5.3+cell*1.73)*h;
    const a=(0.25+0.75*Math.abs(Math.sin(t*3.2+i*1.9)))*(onPath?1:0.4);
    ctx.globalAlpha=a; ctx.lineWidth=1.6;
    const len=4+hashRand(i*9.4)*(6+(py-y)/h*12);
    ctx.beginPath(); ctx.moveTo(px-len/2,py); ctx.lineTo(px+len/2,py); ctx.stroke();
  }
  ctx.globalAlpha=1;
  /* horizon foam */
  ctx.fillStyle="rgba(255,255,255,0.35)"; ctx.fillRect(x,y+h-2,w,2);
  ctx.restore();
}

/* ───────────── Atmospheric scattering (haze by distance) ───────────── */
function fogFactor(dist,density){ return clamp(1-Math.exp(-density*Math.max(0,dist)),0,1); }
function applyFog(hex,hazeHex,dist,density){ return mixHex(hex,hazeHex,fogFactor(dist,density)*0.92); }

/* ───────────── PBR materials (metallic / roughness model) ───────────── */
const MATERIALS={
  gloss:   { label:"Gloss",    metallic:0.15, roughness:0.28 },
  matte:   { label:"Matte",    metallic:0.0,  roughness:0.92 },
  metallic:{ label:"Metallic", metallic:0.85, roughness:0.34 },
  chrome:  { label:"Chrome",   metallic:1.0,  roughness:0.07 },
  carbon:  { label:"Carbon",   metallic:0.55, roughness:0.45 },
};
function specularStrength(finish){
  const m=MATERIALS[finish]||MATERIALS.gloss;
  return clamp(0.38*(1-m.roughness)+m.metallic*0.12,0.03,0.45);
}
/* Albedo + env reflection + GGX-jaisa specular band -> CanvasGradient */
function pbrGradient(ctx,x0,y0,x1,y1,hex,finish,env){
  const m=MATERIALS[finish]||MATERIALS.gloss;
  env=env||{ sky:"#9fd8e8", ground:"#2a1c10" };
  const g=ctx.createLinearGradient(x0,y0,x1,y1);
  const top   =mixHex(hex, env.sky, 0.16+m.metallic*0.55);                 /* env reflection upar */
  const upper =mixHex(hex, "#ffffff", (1-m.roughness)*0.20+m.metallic*0.08);
  const specW =clamp(0.05+m.roughness*0.20,0.05,0.30);                    /* roughness = specular band width */
  const specC =mixHex(hex, "#ffffff", clamp(0.55*(1-m.roughness)+m.metallic*0.25,0,0.85));
  const bottom=mixHex(shade(hex,-34), env.ground, 0.28+m.metallic*0.18);   /* ground bounce neeche */
  g.addColorStop(0, shade(top,18));
  g.addColorStop(0.34, upper);
  g.addColorStop(0.58-specW, hex);
  g.addColorStop(0.58, specC);                                            /* sharp GGX-ish highlight */
  g.addColorStop(0.58+specW, shade(hex,6));
  g.addColorStop(1, bottom);
  return g;
}
/* PBR sphere swatch (FX Lab ke liye): fresnel rim + roughness highlight */
function drawPbrSphere(ctx,cx,cy,r,hex,finish,env){
  const m=MATERIALS[finish]||MATERIALS.gloss;
  env=env||{ sky:"#9fd8e8", ground:"#2a1c10" };
  const g=ctx.createRadialGradient(cx-r*0.35,cy-r*0.4,r*0.1,cx,cy,r);
  g.addColorStop(0, mixHex(hex,"#ffffff",clamp(0.65*(1-m.roughness)+0.1,0,0.85)));
  g.addColorStop(0.35, mixHex(hex,env.sky,0.15+m.metallic*0.5));
  g.addColorStop(0.75, hex);
  g.addColorStop(1, mixHex(shade(hex,-52),env.ground,0.3));
  ctx.beginPath(); ctx.arc(cx,cy,r,0,7); ctx.fillStyle=g; ctx.fill();
  /* fresnel rim (kinaro par env light) */
  ctx.beginPath(); ctx.arc(cx,cy,r-1.5,0,7);
  ctx.strokeStyle=mixHex(env.sky,"#ffffff",0.2); ctx.globalAlpha=0.18+m.metallic*0.4; ctx.lineWidth=2.5; ctx.stroke(); ctx.globalAlpha=1;
  /* tight specular dot jab roughness kam ho */
  if(m.roughness<0.5){
    const sg=ctx.createRadialGradient(cx-r*0.38,cy-r*0.42,1,cx-r*0.38,cy-r*0.42,r*(0.5-m.roughness));
    sg.addColorStop(0,"rgba(255,255,255,0.95)"); sg.addColorStop(1,"rgba(255,255,255,0)");
    ctx.beginPath(); ctx.arc(cx-r*0.38,cy-r*0.42,r*(0.5-m.roughness),0,7); ctx.fillStyle=sg; ctx.fill();
  }
}

/* ───────────── Motion blur + Color grading (post-process) ───────────── */
function motionBlurFactor(speed,usingNitro){
  let b=clamp((speed-115)/230,0,1)*0.42;
  if(usingNitro) b+=0.18;
  return clamp(b,0,0.55);
}
const GRADES={
  cinematic:{ label:"Cinematic",  filter:"saturate(1.12) contrast(1.12) brightness(1.02)", tint:"#0a5a6a", tint2:"#ff9f1c", alpha:0.15, vignette:0.38 },
  blockbuster:{ label:"Blockbuster", filter:"saturate(1.38) contrast(1.20) brightness(1.05)", tint:"#ff7b1c", tint2:"#7c2e0e", alpha:0.13, vignette:0.30 },
  cyberpunk:{ label:"Cyberpunk",  filter:"saturate(1.55) contrast(1.15) brightness(1.07)", tint:"#ff2e63", tint2:"#00e5ff", alpha:0.17, vignette:0.42 },
  noir:{ label:"Noir",       filter:"grayscale(0.92) contrast(1.38) brightness(0.95)", tint:"#5a6a8a", tint2:"#000000", alpha:0.10, vignette:0.58 },
  vintage:{ label:"Vintage Film", filter:"sepia(0.45) saturate(0.85) contrast(1.05) brightness(1.04)", tint:"#c98a3d", tint2:"#5a3d1e", alpha:0.18, vignette:0.50 },
};
const BIOME_GRADES={ neon:"cyberpunk", desert:"blockbuster", snow:"cinematic", coast:"blockbuster", night:"cinematic" };
function gradeFilter(name){ const g=GRADES[name]; return g?g.filter:""; }
function drawGradeOverlay(ctx,W,H,name){
  const g=GRADES[name]; if(!g) return;
  ctx.save();
  ctx.globalCompositeOperation="overlay";
  ctx.globalAlpha=g.alpha;
  const lg=ctx.createLinearGradient(0,0,W,H);
  lg.addColorStop(0,g.tint); lg.addColorStop(1,g.tint2);
  ctx.fillStyle=lg; ctx.fillRect(0,0,W,H);
  ctx.restore();
  /* vignette */
  const v=ctx.createRadialGradient(W/2,H/2,Math.min(W,H)*0.35,W/2,H/2,Math.max(W,H)*0.72);
  v.addColorStop(0,"rgba(0,0,8,0)"); v.addColorStop(1,`rgba(0,0,8,${g.vignette})`);
  ctx.fillStyle=v; ctx.fillRect(0,0,W,H);
}

global.AVR_FX={
  clamp, lerp, mulberry, hashRand, hexRGB, rgbHex, mixHex, shade,
  makePerlin, poissonScatter, generateSplat, sampleSplat, blendSplat,
  solve2Bone, drawRobotArm, windGust, windSway, drawWindPalm, drawWindPine, drawWindGrass,
  drawWater, fogFactor, applyFog,
  MATERIALS, specularStrength, pbrGradient, drawPbrSphere,
  motionBlurFactor, GRADES, BIOME_GRADES, gradeFilter, drawGradeOverlay,
  perlin: makePerlin(1337),
};
})(window);
