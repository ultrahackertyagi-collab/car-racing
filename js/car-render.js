/* ══ Car rendering: side-profile (garage/shop/custom) + rear view (race) ══
   Pure canvas vector art — har body type ki alag silhouette, paint/kit/spoiler/rims/neon apply hote hain. */
(function(global){
function shade(hex,amt){ // amt -100..100
  const n=parseInt(hex.slice(1),16); let r=(n>>16)+amt,g=((n>>8)&255)+amt,b=(n&255)+amt;
  r=Math.max(0,Math.min(255,r));g=Math.max(0,Math.min(255,g));b=Math.max(0,Math.min(255,b));
  return "#"+((r<<16)|(g<<8)|b).toString(16).padStart(6,"0");
}
const PROFILES = {
  hatch:      {hoodY:.54, roofY:.33, roofX1:.66, roofX2:.34, wr:.115, base:.66},
  sedan:      {hoodY:.55, roofY:.34, roofX1:.64, roofX2:.36, wr:.11,  base:.66},
  coupe:      {hoodY:.56, roofY:.36, roofX1:.62, roofX2:.38, wr:.115, base:.64},
  muscle:     {hoodY:.50, roofY:.35, roofX1:.60, roofX2:.38, wr:.125, base:.64},
  suv:        {hoodY:.47, roofY:.26, roofX1:.70, roofX2:.24, wr:.135, base:.60},
  pickup:     {hoodY:.46, roofY:.30, roofX1:.62, roofX2:.44, wr:.13,  base:.60},
  convertible:{hoodY:.56, roofY:.48, roofX1:.60, roofX2:.40, wr:.115, base:.64, open:true},
  supercar:   {hoodY:.60, roofY:.38, roofX1:.58, roofX2:.38, wr:.115, base:.62},
  hypercar:   {hoodY:.62, roofY:.40, roofX1:.56, roofX2:.40, wr:.12,  base:.63},
};
function drawCarSide(cv, car, custom){
  if(!cv) return;
  const ctx=cv.getContext("2d"), W=cv.width, H=cv.height;
  ctx.clearRect(0,0,W,H);
  const P=PROFILES[car.type]||PROFILES.coupe;
  const col=(custom&&custom.color)||car.color||"#e8402a";
  const finish=(custom&&custom.finish)||"gloss";
  const kitId=(custom&&custom.bodykit)||"stock";
  const spoilerId=(custom&&custom.spoiler)||"none";
  const rimId=(custom&&custom.rims)||"std";
  const neonId=(custom&&custom.neon)||"off";
  const neonHex = neonId!=="off" ? (global.AVR_DATA.NEONS.find(n=>n.id===neonId)||{}).hex : null;
  const ground=H*0.82, wr=H*P.wr*1.9, wy=ground-wr*0.92;
  const x0=W*0.05,x1=W*0.95, baseY=H*P.base+ (P.base?0:0);
  const hoodY=H*P.hoodY, roofY=H*P.roofY;

  /* ground shadow + neon underglow */
  ctx.save();
  ctx.beginPath(); ctx.ellipse(W/2,ground+H*0.035,W*0.47,H*0.045,0,0,7); ctx.fillStyle="rgba(0,0,0,.45)"; ctx.fill();
  if(neonHex){ const g=ctx.createRadialGradient(W/2,ground,10,W/2,ground,W*0.48);
    g.addColorStop(0,neonHex+"cc"); g.addColorStop(1,neonHex+"00");
    ctx.beginPath(); ctx.ellipse(W/2,ground+H*0.02,W*0.48,H*0.07,0,0,7); ctx.fillStyle=g; ctx.globalAlpha=.75; ctx.fill(); }
  ctx.restore();

  /* paint gradient by finish */
  const paint=ctx.createLinearGradient(0,roofY,0,ground);
  if(finish==="matte"){ paint.addColorStop(0,shade(col,18)); paint.addColorStop(.55,col); paint.addColorStop(1,shade(col,-24)); }
  else if(finish==="chrome"){ paint.addColorStop(0,"#ffffff"); paint.addColorStop(.3,shade(col,80)); paint.addColorStop(.55,col); paint.addColorStop(.8,shade(col,60)); paint.addColorStop(1,shade(col,-10)); }
  else { paint.addColorStop(0,shade(col,52)); paint.addColorStop(.38,shade(col,14)); paint.addColorStop(.72,col); paint.addColorStop(1,shade(col,-38)); }

  /* ── body silhouette ── */
  ctx.beginPath();
  ctx.moveTo(x0, baseY+H*0.10);                                        // rear bumper low
  ctx.lineTo(x0, H*P.hoodY-H*0.02);                                    // rear deck edge
  if(car.type==="pickup"){
    ctx.lineTo(W*0.40, H*P.hoodY-H*0.02);                              // bed rail
    ctx.lineTo(W*0.44, roofY);
  } else if(P.open){
    ctx.quadraticCurveTo(W*0.30,H*0.44,W*0.38,H*0.46);                 // folded top area
  } else {
    ctx.quadraticCurveTo(W*P.roofX2, roofY+H*0.10, W*(P.roofX2+0.04), roofY); // rear window slope
  }
  ctx.lineTo(W*P.roofX1, roofY);                                       // roof
  ctx.quadraticCurveTo(W*(P.roofX1+0.07), hoodY+H*0.04, W*0.86, hoodY); // windshield→hood
  ctx.quadraticCurveTo(x1, hoodY+H*0.03, x1, baseY);                   // nose
  ctx.lineTo(x1, ground-wr*0.55);
  /* bottom line with wheel-arch cutouts (reverse arcs) */
  const wf=W*0.80, wrx=W*0.20;
  ctx.lineTo(wf+wr, ground-wr*0.55);
  ctx.arc(wf, ground-wr*0.35, wr*1.22, 0, Math.PI, true);
  ctx.lineTo(wrx+wr, ground-wr*0.55);
  ctx.arc(wrx, ground-wr*0.35, wr*1.22, 0, Math.PI, true);
  ctx.lineTo(x0, ground-wr*0.55);
  ctx.closePath();
  ctx.fillStyle=paint; ctx.fill();
  ctx.strokeStyle="rgba(0,0,0,.35)"; ctx.lineWidth=Math.max(1.5,H*0.006); ctx.stroke();

  /* gloss highlight band */
  if(finish!=="matte"){
    ctx.save(); ctx.beginPath();
    ctx.moveTo(x0+4,H*0.52); ctx.quadraticCurveTo(W*0.5,H*0.40,x1-6,H*0.54);
    ctx.lineTo(x1-6,H*0.60); ctx.quadraticCurveTo(W*0.5,H*0.47,x0+4,H*0.58); ctx.closePath();
    ctx.fillStyle="rgba(255,255,255,.20)"; ctx.fill(); ctx.restore();
  }
  /* metallic flake sparkle */
  if(finish==="metallic"){ ctx.fillStyle="rgba(255,255,255,.5)";
    [[.3,.55],[.48,.5],[.62,.54],[.75,.5],[.4,.62]].forEach(p=>{ctx.beginPath();ctx.arc(W*p[0],H*p[1],H*0.008,0,7);ctx.fill();}); }

  /* windows */
  if(!P.open){
    ctx.beginPath();
    const wx1=W*(P.roofX1-0.015), wx2=W*(P.roofX2+0.02);
    ctx.moveTo(wx2, roofY+H*0.045);
    ctx.lineTo(wx1-H*0.02, roofY+H*0.045);
    ctx.quadraticCurveTo(wx1+H*0.05, hoodY-H*0.02, W*0.70, hoodY+H*0.005);
    ctx.lineTo(W*0.40, hoodY+H*0.005);
    ctx.quadraticCurveTo(W*(P.roofX2-0.01), roofY+H*0.14, wx2, roofY+H*0.045);
    ctx.closePath();
    const wg=ctx.createLinearGradient(0,roofY,0,hoodY);
    wg.addColorStop(0,"#bfe9ff"); wg.addColorStop(.5,"#3d6d94"); wg.addColorStop(1,"#16283f");
    ctx.fillStyle=wg; ctx.fill();
    ctx.strokeStyle="rgba(0,0,0,.4)"; ctx.stroke();
    /* B-pillar */
    ctx.beginPath(); ctx.moveTo(W*0.545,roofY+H*0.05); ctx.lineTo(W*0.535,hoodY); ctx.strokeStyle=shade(col,-30); ctx.lineWidth=H*0.014; ctx.stroke();
  } else {
    /* open-top cockpit */
    ctx.beginPath(); ctx.ellipse(W*0.50,H*0.475,W*0.13,H*0.035,0,0,7);
    ctx.fillStyle="#141824"; ctx.fill();
    ctx.beginPath(); ctx.arc(W*0.50,H*0.46,H*0.032,0,7); ctx.fillStyle="#2a3048"; ctx.fill(); // seat headrest
  }

  /* door line + handle + side skirt */
  ctx.strokeStyle="rgba(0,0,0,.28)"; ctx.lineWidth=H*0.007;
  ctx.beginPath(); ctx.moveTo(W*0.60,H*0.52); ctx.lineTo(W*0.60,ground-wr*0.7); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(W*0.63,H*0.55); ctx.lineTo(W*0.68,H*0.55); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(W*0.14,ground-wr*0.62); ctx.lineTo(W*0.86,ground-wr*0.62);
  if(kitId!=="stock"){ ctx.strokeStyle=kitId==="carbon"?"#0c0e16":shade(col,-45); ctx.lineWidth=H*0.03; }
  ctx.stroke();

  /* widebody flares */
  if(kitId==="wide"||kitId==="rocket"){
    ctx.strokeStyle=shade(col,-18); ctx.lineWidth=H*0.022;
    [wrx,wf].forEach(cx=>{ ctx.beginPath(); ctx.arc(cx,ground-wr*0.35,wr*1.26,Math.PI*1.02,Math.PI*1.98); ctx.stroke(); });
  }
  /* front lip / diffuser for kits */
  if(kitId!=="stock"){
    ctx.fillStyle=kitId==="carbon"?"#0c0e16":shade(col,-50);
    ctx.fillRect(x1-W*0.045, ground-wr*0.62, W*0.045, H*0.05);
    ctx.fillRect(x0, ground-wr*0.62, W*0.04, H*0.045);
  }

  /* spoiler */
  if(spoilerId!=="none"){
    const sy=car.type==="pickup"? H*0.40 : H*P.hoodY-H*0.10;
    ctx.strokeStyle="#141824"; ctx.lineWidth=H*0.018;
    ctx.beginPath(); ctx.moveTo(W*0.10,sy+H*0.07); ctx.lineTo(W*0.085,sy); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(W*0.16,sy+H*0.07); ctx.lineTo(W*0.145,sy); ctx.stroke();
    ctx.fillStyle=spoilerId==="f1"?"#10121e":shade(col,-35);
    const sw=spoilerId==="duck"? W*0.10 : W*0.20, sh=spoilerId==="duck"? H*0.022 : H*0.035;
    ctx.save(); ctx.translate(W*0.13,sy); ctx.rotate(spoilerId==="duck"?-0.18:-0.10);
    ctx.fillRect(-sw/2,-sh/2,sw,sh); ctx.restore();
    if(spoilerId==="f1"){ ctx.fillRect(W*0.125-H*0.008,sy-H*0.035,H*0.016,H*0.04); }
  }

  /* lights */
  ctx.fillStyle="#fff6c9"; ctx.shadowColor="#ffe98a"; ctx.shadowBlur=H*0.03;
  ctx.beginPath(); ctx.moveTo(x1-H*0.01,H*0.55); ctx.lineTo(x1-W*0.055,H*0.545); ctx.lineTo(x1-W*0.05,H*0.585); ctx.lineTo(x1-H*0.01,H*0.59); ctx.closePath(); ctx.fill();
  ctx.shadowBlur=0;
  ctx.fillStyle="#ff2244"; ctx.shadowColor="#ff2244"; ctx.shadowBlur=H*0.025;
  ctx.fillRect(x0, H*0.53, W*0.035, H*0.045); ctx.shadowBlur=0;

  /* wheels */
  function wheel(cx){
    const cy=ground-wr*0.42;
    ctx.beginPath(); ctx.arc(cx,cy,wr,0,7); ctx.fillStyle="#0b0d14"; ctx.fill();
    ctx.beginPath(); ctx.arc(cx,cy,wr*0.98,0,7); ctx.strokeStyle="rgba(255,255,255,.16)"; ctx.lineWidth=H*0.008; ctx.stroke();
    const rimR=wr*(rimId==="std"?0.52:0.58);
    ctx.beginPath(); ctx.arc(cx,cy,rimR,0,7);
    ctx.fillStyle=rimId==="gold"?"#ffd23f":rimId==="std"?"#9aa3b5":"#d7dce8"; ctx.fill();
    if(rimId==="neonrim"){ ctx.beginPath(); ctx.arc(cx,cy,rimR*1.12,0,7); ctx.strokeStyle="#00e5ff"; ctx.shadowColor="#00e5ff"; ctx.shadowBlur=H*0.04; ctx.lineWidth=H*0.014; ctx.stroke(); ctx.shadowBlur=0; }
    ctx.strokeStyle=rimId==="gold"?"#8a6d00":"#39415a"; ctx.lineWidth=H*0.016;
    const spokes=rimId==="std"?5:10;
    for(let i=0;i<spokes;i++){ const a=i/spokes*Math.PI*2; ctx.beginPath(); ctx.moveTo(cx,cy); ctx.lineTo(cx+Math.cos(a)*rimR*0.9,cy+Math.sin(a)*rimR*0.9); ctx.stroke(); }
    ctx.beginPath(); ctx.arc(cx,cy,rimR*0.22,0,7); ctx.fillStyle="#22263a"; ctx.fill();
  }
  wheel(wrx); wheel(wf);

  /* exhaust flame hint for rocket/carbon */
  if(kitId==="rocket"||kitId==="carbon"){
    ctx.fillStyle="rgba(0,198,255,.85)";
    ctx.beginPath(); ctx.moveTo(x0-2,ground-wr*0.5); ctx.lineTo(x0-W*0.035,ground-wr*0.42); ctx.lineTo(x0-2,ground-wr*0.34); ctx.closePath(); ctx.fill();
  }
  return cv;
}

/* ── Rear-view car for race canvas ── */
function drawRearCar(ctx,x,y,w,h,carLike,custom,opts){
  opts=opts||{};
  const col=(custom&&custom.color)||carLike.color||"#e8402a";
  const spoiler=(custom&&custom.spoiler)||"none";
  ctx.save(); ctx.translate(x,y);
  if(opts.tilt) ctx.rotate(opts.tilt);
  /* shadow */
  ctx.beginPath(); ctx.ellipse(0,h*0.52,w*0.55,h*0.16,0,0,7); ctx.fillStyle="rgba(0,0,0,.4)"; ctx.fill();
  /* neon underglow */
  const neonHex=opts.neonHex;
  if(neonHex){ const g=ctx.createRadialGradient(0,h*0.4,2,0,h*0.4,w*0.62);
    g.addColorStop(0,neonHex); g.addColorStop(1,"transparent"); ctx.globalAlpha=.55;
    ctx.beginPath(); ctx.ellipse(0,h*0.42,w*0.62,h*0.2,0,0,7); ctx.fillStyle=g; ctx.fill(); ctx.globalAlpha=1; }
  /* tyres */
  ctx.fillStyle="#0a0c12";
  ctx.fillRect(-w*0.52,-h*0.08,w*0.16,h*0.52); ctx.fillRect(w*0.36,-h*0.08,w*0.16,h*0.52);
  /* body */
  const bg=ctx.createLinearGradient(0,-h*0.5,0,h*0.5);
  bg.addColorStop(0,shade(col,55)); bg.addColorStop(.45,col); bg.addColorStop(1,shade(col,-42));
  ctx.beginPath();
  ctx.moveTo(-w*0.5,h*0.42);
  ctx.lineTo(-w*0.52,-h*0.05); ctx.quadraticCurveTo(-w*0.5,-h*0.18,-w*0.36,-h*0.2);
  ctx.lineTo(-w*0.3,-h*0.5); ctx.quadraticCurveTo(0,-h*0.58,w*0.3,-h*0.5);
  ctx.lineTo(w*0.36,-h*0.2); ctx.quadraticCurveTo(w*0.5,-h*0.18,w*0.52,-h*0.05);
  ctx.lineTo(w*0.5,h*0.42); ctx.quadraticCurveTo(0,h*0.5,-w*0.5,h*0.42);
  ctx.closePath(); ctx.fillStyle=bg; ctx.fill();
  ctx.strokeStyle="rgba(0,0,0,.4)"; ctx.lineWidth=Math.max(1,w*0.02); ctx.stroke();
  /* rear window */
  const wg=ctx.createLinearGradient(0,-h*0.52,0,-h*0.18);
  wg.addColorStop(0,"#9fd4ff"); wg.addColorStop(1,"#1c2c44");
  ctx.beginPath();
  ctx.moveTo(-w*0.28,-h*0.22); ctx.lineTo(-w*0.24,-h*0.47); ctx.quadraticCurveTo(0,-h*0.54,w*0.24,-h*0.47);
  ctx.lineTo(w*0.28,-h*0.22); ctx.closePath(); ctx.fillStyle=wg; ctx.fill();
  /* spoiler */
  if(spoiler!=="none"){
    ctx.fillStyle=spoiler==="f1"?"#0e101c":shade(col,-35);
    const sw=spoiler==="duck"?w*0.7:w*1.12;
    ctx.fillRect(-sw/2,-h*0.60,sw,h*0.07);
    ctx.fillRect(-w*0.3,-h*0.60,w*0.05,h*0.13); ctx.fillRect(w*0.25,-h*0.60,w*0.05,h*0.13);
  }
  /* taillights */
  ctx.fillStyle="#ff2244"; ctx.shadowColor="#ff2244"; ctx.shadowBlur=opts.nitro?0:w*0.12;
  ctx.fillRect(-w*0.47,-h*0.02,w*0.26,h*0.11); ctx.fillRect(w*0.21,-h*0.02,w*0.26,h*0.11);
  ctx.shadowBlur=0;
  /* exhausts + plate */
  ctx.fillStyle="#c8ccd6"; ctx.fillRect(-w*0.16,h*0.36,w*0.32,h*0.1);
  ctx.fillStyle="#141824"; ctx.beginPath(); ctx.arc(-w*0.09,h*0.41,w*0.045,0,7); ctx.arc(w*0.09,h*0.41,w*0.045,0,7); ctx.fill();
  /* nitro flames */
  if(opts.nitro){
    [-0.09,0.09].forEach(fx=>{
      const fg=ctx.createLinearGradient(0,h*0.4,0,h*1.05);
      fg.addColorStop(0,"#fff"); fg.addColorStop(.3,"#00e5ff"); fg.addColorStop(1,"rgba(124,92,255,0)");
      ctx.fillStyle=fg; ctx.beginPath();
      ctx.moveTo(fx*w-w*0.04,h*0.42); ctx.lineTo(fx*w+w*0.04,h*0.42); ctx.lineTo(fx*w,h*1.05); ctx.closePath(); ctx.fill();
    });
  }
  ctx.restore();
}
global.AVR_CARRENDER = { drawCarSide, drawRearCar, shade };
})(window);
