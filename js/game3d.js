/* ══════════════════════════════════════════════════════════════════════════
   APEX VELOCITY RACING — REAL 3D ENGINE (Three.js WebGL)
   • 3D track ribbon Perlin-noise curves se, splat-mapped terrain, coast water
   • Poisson-scattered 3D roadside (instanced pines/palms/lamps/rocks/grass)
   • Wind shader (vertex displacement via onBeforeCompile + Perlin gusts)
   • PBR cars (MeshStandardMaterial metallic/roughness + RoomEnvironment IBL)
   • Chase camera + FOV kick, shadows, fog (atmospheric scattering)
   • Post: motion-blur + color-grading shader pass (EffectComposer)
   UI/HUD/coins/XP bilkul 2D mode jaisa hi — wahi save, wahi rewards.
   ══════════════════════════════════════════════════════════════════════════ */
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import * as BGU from 'three/addons/utils/BufferGeometryUtils.js';

const AVR = window.AVR, D = window.AVR_DATA, FX = window.AVR_FX;
const $ = s => document.querySelector(s);
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v)), lerp=(a,b,t)=>a+(b-a)*t;
const smoothstep=(a,b,x)=>{ const t=clamp((x-a)/(b-a),0,1); return t*t*(3-2*t); };
function mulberry(s){ return function(){ s|=0; s=s+0x6D2B79F5|0; let t=Math.imul(s^s>>>15,1|s); t=t+Math.imul(t^t>>>7,61|t)^t; return ((t^t>>>14)>>>0)/4294967296; }; }

const BIOME3D={
  neon:  { sun:'#ff9f6a', sunI:1.5, hemiSky:'#8a7aff', hemiGnd:'#1a1030', hemiI:0.6,  fog:'#6a4488', fogD:0.0016, exposure:1.05, wet:0.25 },
  desert:{ sun:'#fff1c4', sunI:2.6, hemiSky:'#ffe0b0', hemiGnd:'#8a5a24', hemiI:0.7,  fog:'#e8b96a', fogD:0.0022, exposure:1.1,  wet:0.85 },
  snow:  { sun:'#ffffff', sunI:2.3, hemiSky:'#bfe6ff', hemiGnd:'#5a6a7a', hemiI:0.85, fog:'#d9ecfa', fogD:0.0034, exposure:1.05, wet:0.55 },
  coast: { sun:'#fff3d0', sunI:2.5, hemiSky:'#9fd8e8', hemiGnd:'#1d5c46', hemiI:0.65, fog:'#9fd8d2', fogD:0.0017, exposure:1.08, wet:0.3 },
  night: { sun:'#9db8ff', sunI:0.75,hemiSky:'#5a6aa8', hemiGnd:'#0a0d1d', hemiI:0.55, fog:'#2a3462', fogD:0.0015, exposure:1.0,  wet:0.4 },
};
const SPLAT3D={
  neon:{a:'#2b1650',b:'#4a2070',c:'#150a30'}, desert:{a:'#b57f34',b:'#e8c476',c:'#8a5a24'},
  snow:{a:'#ffffff',b:'#d9ecfa',c:'#9db8cc'}, coast:{a:'#149e6b',b:'#c9a86a',c:'#0d6a4a'},
  night:{a:'#16264a',b:'#1d2f52',c:'#0a1122'},
};
const GRADE_MODES=['auto','cinematic','blockbuster','cyberpunk','noir','vintage'];
const GRADE3D={
  cinematic:{sat:1.12,con:1.12,bright:1.02,tint:'#0a5a6a',amt:0.16,vig:0.38},
  blockbuster:{sat:1.35,con:1.18,bright:1.05,tint:'#ff7b1c',amt:0.14,vig:0.30},
  cyberpunk:{sat:1.5,con:1.15,bright:1.06,tint:'#ff2e63',amt:0.18,vig:0.42},
  noir:{sat:0.08,con:1.35,bright:0.95,tint:'#5a6a8a',amt:0.10,vig:0.55},
  vintage:{sat:0.85,con:1.05,bright:1.04,tint:'#c98a3d',amt:0.18,vig:0.48},
};
const GradeShader={
  uniforms:{ tDiffuse:{value:null}, uBlur:{value:0}, uSat:{value:1.12}, uCon:{value:1.12}, uBright:{value:1.02},
             uTint:{value:new THREE.Color('#0a5a6a')}, uTintAmt:{value:0.16}, uVig:{value:0.38} },
  vertexShader:`varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }`,
  fragmentShader:`
    uniform sampler2D tDiffuse; uniform float uBlur,uSat,uCon,uBright,uTintAmt,uVig; uniform vec3 uTint;
    varying vec2 vUv;
    void main(){
      vec2 uv=vUv;
      vec4 col=texture2D(tDiffuse,uv);
      if(uBlur>0.003){
        vec2 dir=(uv-0.5)*uBlur*1.15 + vec2(uBlur*0.22,0.0);
        vec4 acc=col*0.28;
        for(int i=1;i<8;i++){ float f=float(i)/8.0; acc+=texture2D(tDiffuse,uv+dir*f)*0.09; }
        col=acc;
      }
      float lum=dot(col.rgb, vec3(0.299,0.587,0.114));
      col.rgb=mix(vec3(lum),col.rgb,uSat);
      col.rgb=(col.rgb-0.5)*uCon+0.5;
      col.rgb*=uBright;
      col.rgb=mix(col.rgb, col.rgb*uTint*2.0, uTintAmt);
      float vig=smoothstep(0.95,0.45,distance(uv,vec2(0.5)));
      col.rgb*=mix(1.0,vig,uVig);
      gl_FragColor=col;
    }`,
};

let renderer=null, scene=null, camera=null, composer=null, gradePass=null;
let raf=0, lastTs=0, active=false, state='idle', paused=false, finished=false, finishFired=false;
let track=null, carDef=null, custom=null, stats=null, biome=null, cfg=null;
let perlin=null, splat=null, trackLen=0;
let player=null, opps=[], traffic=[], coinsPool=[], nitroPool=[];
let playerCar=null, opponentCars=[], trafficCars=[];
let keys={left:false,right:false,gas:false,brake:false,nitro:false}, touch={};
let autoGas=true, gradeMode='auto', elapsed=0, countT=0, shakeT=0, msgT=0;
let spawnAt=0, coinAt=0, result=null, sunLight=null;
let windShaders=[], waterTex=null, resizeHandler=null;
let camPos=null;
const ROAD_HALF=7;

function centerX(s){ return perlin.noise1(s*0.0016)*track.curves*160 + perlin.noise1(s*0.009+40)*track.curves*22; }
function posAt(s,lane,y){ return new THREE.Vector3(centerX(s)+(lane||0), y||0, -s); }
const _v1=new THREE.Vector3(), _v2=new THREE.Vector3();
function orientOnTrack(obj,s,lane,y){
  const p=posAt(s,lane,y);
  const ahead=posAt(s+8,lane,y);
  obj.position.copy(p);
  obj.lookAt(ahead);
  return p;
}
function showMsg(t){ const m=$("#raceMsg"); if(m){ m.textContent=t; m.style.opacity=1; } msgT=2.2; }
function resolvedGradeName(){ return gradeMode==='auto'?((FX&&FX.BIOME_GRADES[biome.id])||'cinematic'):gradeMode; }
function applyGrade(){
  if(!gradePass) return;
  const g=GRADE3D[resolvedGradeName()]||GRADE3D.cinematic;
  const u=gradePass.uniforms;
  u.uSat.value=g.sat; u.uCon.value=g.con; u.uBright.value=g.bright;
  u.uTint.value=new THREE.Color(g.tint); u.uTintAmt.value=g.amt; u.uVig.value=g.vig;
}
function syncButtons(){
  const ab=document.getElementById('btnAutoGas');
  if(ab){ ab.classList.toggle('on',autoGas); ab.textContent=autoGas?'⛽ AUTO ON':'⛽ AUTO OFF'; }
  const gb=document.getElementById('btnGrade');
  if(gb) gb.textContent='🎨 '+gradeMode.toUpperCase();
}
function toggleAutoGas3D(){
  autoGas=!autoGas; syncButtons();
  showMsg(autoGas?'⛽ Auto-Gas ON — car khud chalegi, bas steer karo!':'🛑 Auto-Gas OFF — ab GAS (↑) dabakar rakho');
}
function cycleGrade3D(){
  const i=GRADE_MODES.indexOf(gradeMode);
  gradeMode=GRADE_MODES[(i+1)%GRADE_MODES.length];
  syncButtons(); applyGrade();
  showMsg('🎨 Color Grade: '+gradeMode.toUpperCase());
}

/* ───────────── canvas textures ───────────── */
function canvasTex(w,h,draw){
  const c=document.createElement('canvas'); c.width=w; c.height=h;
  draw(c.getContext('2d'),w,h);
  const tex=new THREE.CanvasTexture(c);
  tex.wrapS=tex.wrapT=THREE.RepeatWrapping; tex.colorSpace=THREE.SRGBColorSpace;
  tex.anisotropy=renderer?renderer.capabilities.getMaxAnisotropy():4;
  return tex;
}
function roadTexture(){
  return canvasTex(256,256,(ctx,w,h)=>{
    ctx.fillStyle='#2c2f36'; ctx.fillRect(0,0,w,h);
    const rnd=mulberry(42);
    for(let i=0;i<2600;i++){ ctx.fillStyle=`rgba(${200+rnd()*55|0},${200+rnd()*55|0},${200+rnd()*55|0},${0.05+rnd()*0.09})`; ctx.fillRect(rnd()*w,rnd()*h,2,2); }
    for(let i=0;i<700;i++){ ctx.fillStyle=`rgba(0,0,0,${0.08+rnd()*0.12})`; ctx.fillRect(rnd()*w,rnd()*h,3,3); }
    ctx.fillStyle='#e8edf5'; ctx.fillRect(8,0,6,h); ctx.fillRect(w-14,0,6,h);       /* edge lines (u) */
    ctx.fillStyle='rgba(255,255,255,0.92)';
    [82,168].forEach(x=>ctx.fillRect(x,18,6,118));                                  /* center dashes (v) */
  });
}
function shoulderTexture(){
  return canvasTex(32,128,(ctx,w,h)=>{
    ctx.fillStyle='#e8edf5'; ctx.fillRect(0,0,w,h/2);
    ctx.fillStyle='#d63a4d'; ctx.fillRect(0,h/2,w,h/2);
  });
}
function checkerTexture(repX,repY){
  const tex=canvasTex(128,128,(ctx,w,h)=>{
    const s=w/8;
    for(let y=0;y<8;y++)for(let x=0;x<8;x++){ ctx.fillStyle=((x+y)%2)?'#0c0e16':'#f2f4ff'; ctx.fillRect(x*s,y*s,s,s); }
  });
  tex.repeat.set(repX||1,repY||1); return tex;
}
function bannerTexture(){
  return canvasTex(1024,128,(ctx,w,h)=>{
    ctx.fillStyle='#10142e'; ctx.fillRect(0,0,w,h);
    const s=16;
    for(let x=0;x<w;x+=s)for(let y=0;y<2;y++){ ctx.fillStyle=(((x/s)+y)%2)?'#0c0e16':'#f2f4ff'; ctx.fillRect(x,y*s,s,s); ctx.fillRect(x,h-(y+1)*s,s,s); }
    ctx.fillStyle='#ff2e63'; ctx.fillRect(0,34,w,4); ctx.fillRect(0,h-38,w,4);
    ctx.fillStyle='#fff'; ctx.font='900 58px Orbitron, sans-serif'; ctx.textAlign='center'; ctx.textBaseline='middle';
    ctx.fillText('🏁 APEX VELOCITY RACING 🏁',w/2,h/2+2);
  });
}
function waterTexture(){
  return canvasTex(256,256,(ctx,w,h)=>{
    const g=ctx.createLinearGradient(0,0,0,h); g.addColorStop(0,'#2b8aa8'); g.addColorStop(1,'#0a5c74');
    ctx.fillStyle=g; ctx.fillRect(0,0,w,h);
    const rnd=mulberry(7);
    ctx.strokeStyle='rgba(255,255,255,0.5)';
    for(let i=0;i<90;i++){
      ctx.globalAlpha=0.12+rnd()*0.3; ctx.lineWidth=1+rnd()*2;
      const y=rnd()*h, x=rnd()*w, len=14+rnd()*44;
      ctx.beginPath(); ctx.moveTo(x,y);
      ctx.quadraticCurveTo(x+len/2,y-4+rnd()*8,x+len,y); ctx.stroke();
    }
    ctx.globalAlpha=1;
  });
}
function glowTexture(){
  const tex=canvasTex(128,128,(ctx,w,h)=>{
    const g=ctx.createRadialGradient(64,64,4,64,64,62);
    g.addColorStop(0,'rgba(255,255,255,0.9)'); g.addColorStop(0.4,'rgba(255,255,255,0.35)'); g.addColorStop(1,'rgba(255,255,255,0)');
    ctx.fillStyle=g; ctx.fillRect(0,0,w,h);
  });
  tex.wrapS=tex.wrapT=THREE.ClampToEdgeWrapping; return tex;
}
function skyTexture(){
  const tex=canvasTex(4,512,(ctx,w,h)=>{
    const g=ctx.createLinearGradient(0,0,0,h);
    g.addColorStop(0,biome.sky[0]); g.addColorStop(0.62,biome.sky[1]); g.addColorStop(1,cfg.fog);
    ctx.fillStyle=g; ctx.fillRect(0,0,w,h);
  });
  tex.wrapS=tex.wrapT=THREE.ClampToEdgeWrapping; return tex;
}

/* ───────────── geometry builders ───────────── */
function buildRibbon(lat0,lat1,segLen,y,mat,uvDenom,s0,s1){
  const rows=Math.max(2,Math.ceil(((s1||trackLen+300)-(s0||-80))/segLen)+1);
  const pos=[],uv=[],idx=[];
  for(let i=0;i<rows;i++){
    const s=(s0||-80)+i*segLen;
    pos.push(centerX(s)+lat0,y,-s, centerX(s)+lat1,y,-s);
    uv.push(0,s/uvDenom, 1,s/uvDenom);
    if(i<rows-1){ const a=i*2; idx.push(a,a+1,a+2, a+1,a+3,a+2); }
  }
  const geo=new THREE.BufferGeometry();
  geo.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));
  geo.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));
  geo.setIndex(idx); geo.computeVertexNormals();
  const mesh=new THREE.Mesh(geo,mat);
  mesh.receiveShadow=true;
  return mesh;
}
function buildTerrain(){
  const segLen=20, latStep=17, latMin=-170, latMax=170;
  const cols=Math.round((latMax-latMin)/latStep)+1;
  const rows=Math.floor((trackLen+380)/segLen)+1;
  const pos=[],col=[],idx=[];
  const pal=SPLAT3D[biome.id]||SPLAT3D.night;
  const tmpC=new THREE.Color();
  for(let i=0;i<rows;i++){
    const s=-80+i*segLen;
    for(let j=0;j<cols;j++){
      const lat=latMin+j*latStep;
      const ad=Math.abs(lat);
      let y=(perlin.fbm(s*0.008,lat*0.008,4)*2.4+1.1)*smoothstep(9,46,ad);
      const m=smoothstep(80,170,ad);
      y+=m*m*(9+perlin.fbm(s*0.004+99,lat*0.004,3)*13+7);
      if(biome.id==='coast'&&lat>22) y=lerp(y,-1.4,smoothstep(24,48,lat));
      pos.push(centerX(s)+lat,y,-s);
      const sm=splat&&FX?FX.sampleSplat(splat,(s*0.33+lat*1.7),(s*0.11-lat*0.8)):[0.4,0.3,0.3];
      const hex=FX?FX.blendSplat(sm,pal):'#2a3a2a';
      tmpC.set(hex); col.push(tmpC.r,tmpC.g,tmpC.b);
    }
  }
  for(let i=0;i<rows-1;i++)for(let j=0;j<cols-1;j++){
    const a=i*cols+j,b=a+1,c=a+cols,d=c+1;
    idx.push(a,b,c, b,d,c);
  }
  const geo=new THREE.BufferGeometry();
  geo.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));
  geo.setAttribute('color',new THREE.Float32BufferAttribute(col,3));
  geo.setIndex(idx); geo.computeVertexNormals();
  const mat=new THREE.MeshStandardMaterial({vertexColors:true,roughness:cfg.wet>0.5?0.55:0.95,metalness:0});
  const mesh=new THREE.Mesh(geo,mat);
  mesh.receiveShadow=true;
  return mesh;
}
function addWind(mat,strength){
  mat.onBeforeCompile=sh=>{
    sh.uniforms.uTime={value:0};
    windShaders.push(sh.uniforms.uTime);
    sh.vertexShader=('uniform float uTime;\n'+sh.vertexShader).replace('#include <begin_vertex>',
      '#include <begin_vertex>\n#ifdef USE_INSTANCING\n vec4 iWp = instanceMatrix * vec4(0.0,0.0,0.0,1.0);\n float wPh = iWp.x*0.32 + iWp.z*0.21;\n float wHgt = clamp(position.y*0.30, 0.0, 1.6);\n transformed.x += sin(uTime*2.3 + wPh)*'+strength.toFixed(3)+'*wHgt;\n transformed.z += cos(uTime*1.7 + wPh)*'+(strength*0.6).toFixed(3)+'*wHgt;\n#endif\n');
  };
  mat.customProgramCacheKey=()=>'avrwind'+strength;
  return mat;
}
function mergedConeTree(){
  const parts=[];
  const c1=new THREE.ConeGeometry(1.55,2.7,7); c1.translate(0,2.3,0); parts.push(c1);
  const c2=new THREE.ConeGeometry(1.18,2.3,7); c2.translate(0,3.7,0); parts.push(c2);
  const c3=new THREE.ConeGeometry(0.78,1.9,7); c3.translate(0,5.0,0); parts.push(c3);
  return BGU.mergeGeometries(parts);
}
function mergedFronds(){
  const parts=[];
  for(let i=0;i<6;i++){
    const cone=new THREE.ConeGeometry(0.34,3.4,5);
    cone.translate(0,1.7,0); cone.rotateZ(1.85); cone.rotateY(i*Math.PI/3+0.4); cone.translate(0,4.55,0);
    parts.push(cone);
  }
  return BGU.mergeGeometries(parts);
}
function scatterPlacements(){
  const len=trackLen+300;
  const raw=FX?FX.poissonScatter({w:len,h:76,minDist:26,seed:track.seed+77,maxPoints:650}):[];
  const rnd=mulberry(track.seed+99);
  const byType={pine:[],palm:[],rock:[],lamp:[],grass:[]};
  raw.forEach(pt=>{
    const left=pt.y<38, yy=left?pt.y:pt.y-38;
    const latMag=10.5+(yy/38)*42;
    const lane=left?-latMag:latMag;
    const s=pt.x-60;
    const r=rnd(); let type='pine';
    if(biome.id==='desert') type=r<0.5?'palm':(r<0.78?'rock':'grass');
    else if(biome.id==='coast') type=r<0.55?'palm':(r<0.82?'grass':'pine');
    else if(biome.id==='neon') type=r<0.6?'lamp':(r<0.82?'grass':'pine');
    else if(biome.id==='night') type=r<0.45?'lamp':(r<0.78?'pine':'grass');
    else if(biome.id==='snow') type=r<0.72?'pine':'rock';
    if(splat&&FX.sampleSplat){ const sm=FX.sampleSplat(splat,s*0.33,lane*2.9); if(sm[2]>0.72) type='rock'; }
    if(biome.id==='coast'&&lane>24) type='rock';
    byType[type].push({s,lane,rot:rnd()*6.28,scale:0.75+rnd()*0.7,tilt:(rnd()-0.5)*0.14});
  });
  return byType;
}
function buildScenery(){
  const grp=new THREE.Group();
  const byType=scatterPlacements();
  const m4=new THREE.Matrix4(), q=new THREE.Quaternion(), e=new THREE.Euler(), sc=new THREE.Vector3(), pv=new THREE.Vector3();
  function instanced(geo,mat,list,yOff,shadow){
    if(!list.length) return null;
    const im=new THREE.InstancedMesh(geo,mat,list.length);
    list.forEach((it,i)=>{
      e.set(it.tilt||0,it.rot,(it.tilt||0)*0.7); q.setFromEuler(e);
      pv.copy(posAt(it.s,it.lane,yOff||0)); sc.set(it.scale,it.scale*(0.85+((i*37)%10)/22),it.scale);
      m4.compose(pv,q,sc); im.setMatrixAt(i,m4);
    });
    im.castShadow=!!shadow; im.receiveShadow=true;
    im.instanceMatrix.needsUpdate=true;
    grp.add(im); return im;
  }
  /* pine: trunk + foliage(wind) */
  const trunkGeo=new THREE.CylinderGeometry(0.11,0.19,1.7,5); trunkGeo.translate(0,0.85,0);
  const trunkMat=new THREE.MeshStandardMaterial({color:'#5a3d1e',roughness:1});
  instanced(trunkGeo,trunkMat,byType.pine,0,false);
  const pineMat=addWind(new THREE.MeshStandardMaterial({color:biome.id==='snow'?'#2e5a44':'#24402e',roughness:0.95}),0.10);
  instanced(mergedConeTree(),pineMat,byType.pine,0.55,true);
  /* palm: trunk + fronds(wind) */
  const palmTrunkGeo=new THREE.CylinderGeometry(0.13,0.22,4.6,6); palmTrunkGeo.translate(0,2.3,0);
  instanced(palmTrunkGeo,trunkMat,byType.palm,0,false);
  const frondMat=addWind(new THREE.MeshStandardMaterial({color:'#1e9e55',roughness:0.9}),0.16);
  instanced(mergedFronds(),frondMat,byType.palm,0,true);
  /* rock */
  const rockMat=new THREE.MeshStandardMaterial({color:biome.id==='snow'?'#aebccb':'#6a7386',roughness:0.95,flatShading:true});
  instanced(new THREE.DodecahedronGeometry(1,0),rockMat,byType.rock,0.4,true);
  /* lamp: pole + head */
  const poleGeo=new THREE.CylinderGeometry(0.06,0.09,5.4,6); poleGeo.translate(0,2.7,0);
  const poleMat=new THREE.MeshStandardMaterial({color:'#39415a',roughness:0.6,metalness:0.6});
  instanced(poleGeo,poleMat,byType.lamp,0,false);
  const headGeo=new THREE.SphereGeometry(0.3,10,8); headGeo.translate(0,5.3,0);
  const headMat=new THREE.MeshStandardMaterial({color:biome.edge,emissive:biome.edge,emissiveIntensity:(biome.id==='night'||biome.id==='neon')?2.4:0.7,roughness:0.4});
  instanced(headGeo,headMat,byType.lamp,0,false);
  /* grass tufts (wind) */
  const grassGeo=new THREE.ConeGeometry(0.55,1.15,5); grassGeo.translate(0,0.55,0);
  const grassMat=addWind(new THREE.MeshStandardMaterial({color:biome.id==='desert'?'#b57f34':'#2e9e5b',roughness:1}),0.22);
  instanced(grassGeo,grassMat,byType.grass,0,false);
  /* mountains (instanced cones along track) */
  const mGeo=new THREE.ConeGeometry(30,58,7); mGeo.translate(0,22,0);
  const mMat=new THREE.MeshStandardMaterial({color:biome.id==='snow'?'#cdd9e6':biome.id==='desert'?'#b57f34':'#4a5570',roughness:1,flatShading:true});
  const mList=[]; const mrnd=mulberry(track.seed+31);
  for(let s=120;s<trackLen;s+=170+mrnd()*160){
    const side=mrnd()<0.5?-1:1;
    mList.push({s, lane:side*(135+mrnd()*90), rot:mrnd()*6.28, scale:0.8+mrnd()*1.1, tilt:0});
  }
  instanced(mGeo,mMat,mList,-4,false);
  /* start/finish gantries */
  function gantry(s,text){
    const g=new THREE.Group();
    const pillarMat=new THREE.MeshStandardMaterial({color:'#232946',roughness:0.7,metalness:0.3});
    [-8.6,8.6].forEach(lat=>{
      const pil=new THREE.Mesh(new THREE.BoxGeometry(0.9,7.4,0.9),pillarMat);
      pil.position.copy(posAt(s,lat,3.7)); pil.castShadow=true; g.add(pil);
    });
    const ban=new THREE.Mesh(new THREE.BoxGeometry(19,1.7,0.7),new THREE.MeshStandardMaterial({map:bannerTexture(),roughness:0.6}));
    ban.position.copy(posAt(s,0,6.6)); ban.castShadow=true; g.add(ban);
    /* banner/pillars ko track direction me ghumao (yaw from tangent) */
    const pa=posAt(s,0,0), pb=posAt(s+8,0,0);
    const yaw=Math.atan2(pb.x-pa.x, pb.z-pa.z);
    g.children.forEach(ch=>{ ch.rotation.y=yaw; });
    return g;
  }
  grp.add(gantry(0)); grp.add(gantry(trackLen));
  /* start/finish checker lines */
  [2,trackLen-2].forEach(s=>{
    const holder=new THREE.Group();
    holder.position.copy(posAt(s,0,0.06));
    const pa=posAt(s,0,0), pb=posAt(s+8,0,0);
    holder.rotation.y=Math.atan2(pb.x-pa.x, pb.z-pa.z);
    const line=new THREE.Mesh(new THREE.PlaneGeometry(14,2.2),new THREE.MeshStandardMaterial({map:checkerTexture(7,1),roughness:0.8}));
    line.rotation.x=-Math.PI/2;
    holder.add(line);
    grp.add(holder);
  });
  return grp;
}

/* ───────────── 3D cars (PBR) ───────────── */
function buildCar(def,cust,isPlayer){
  cust=cust||{};
  const finish=cust.finish||'gloss';
  const matDef=(FX&&FX.MATERIALS[finish])||{metallic:0.15,roughness:0.28};
  const paintMat=new THREE.MeshStandardMaterial({
    color:new THREE.Color(cust.color||def.color||'#e8402a'),
    metalness:matDef.metallic, roughness:matDef.roughness, envMapIntensity:0.9+matDef.metallic*0.7,
  });
  if(cust.bodykit==='carbon'){ paintMat.color.offsetHSL(0,0,-0.06); paintMat.metalness=0.6; paintMat.roughness=0.45; }
  const glassMat=new THREE.MeshStandardMaterial({color:'#101c30',metalness:0.9,roughness:0.16,envMapIntensity:1.4});
  const darkMat=new THREE.MeshStandardMaterial({color:'#141824',roughness:0.8,metalness:0.2});
  const g=new THREE.Group();
  const type=def.type||'coupe';
  const isSUV=type==='suv', isHyper=(type==='hypercar'||type==='supercar');
  const len=isHyper?4.5:type==='hatch'?3.9:type==='pickup'?4.6:4.3;
  const wide=(cust.bodykit==='wide'||cust.bodykit==='rocket')?1.13:1.0;
  const bodyY=isSUV?0.78:isHyper?0.52:0.6;
  const body=new THREE.Mesh(new THREE.BoxGeometry(1.84*wide,isSUV?0.85:0.62,len),paintMat);
  body.position.y=bodyY; g.add(body);
  const nose=new THREE.Mesh(new THREE.BoxGeometry(1.66*wide,isSUV?0.5:0.4,len*0.26),paintMat);
  nose.position.set(0,bodyY-0.06,len*0.42); nose.rotation.x=isHyper?-0.1:0.05; g.add(nose);
  const cabin=new THREE.Mesh(new THREE.BoxGeometry(1.52*wide,isSUV?0.72:0.55,len*0.44),glassMat);
  cabin.position.set(0,bodyY+(isSUV?0.72:0.52),type==='pickup'?len*0.14:-len*0.04); g.add(cabin);
  const roof=new THREE.Mesh(new THREE.BoxGeometry(1.46*wide,0.09,len*0.34),paintMat);
  roof.position.set(0,cabin.position.y+(isSUV?0.4:0.32),cabin.position.z); g.add(roof);
  if(isSUV){ /* roof rails */
    [-0.62,0.62].forEach(x=>{
      const rail=new THREE.Mesh(new THREE.BoxGeometry(0.08,0.08,len*0.4),darkMat);
      rail.position.set(x,roof.position.y+0.09,cabin.position.z); g.add(rail);
    });
  }
  /* fenders (widebody) */
  if(wide>1){
    [[-0.95,1.35],[0.95,1.35],[-0.95,-1.35],[0.95,-1.35]].forEach(p=>{
      const f=new THREE.Mesh(new THREE.BoxGeometry(0.22,0.3,1.05),paintMat);
      f.position.set(p[0],0.48,p[1]); g.add(f);
    });
  }
  /* spoiler variants */
  const spoiler=cust.spoiler||'none';
  if(spoiler!=='none'&&!isSUV){
    const big=spoiler==='f1';
    const wing=new THREE.Mesh(new THREE.BoxGeometry(big?2.1:spoiler==='duck'?1.5:1.9,0.07,big?0.42:0.3),
      spoiler==='f1'?new THREE.MeshStandardMaterial({color:'#0c0e16',metalness:0.6,roughness:0.45}):paintMat);
    wing.position.set(0,big?1.42:spoiler==='duck'?1.02:1.24,-len/2-0.12);
    wing.rotation.x=big?-0.16:-0.08; g.add(wing);
    if(big){ [-0.98,0.98].forEach(x=>{
      const ep=new THREE.Mesh(new THREE.BoxGeometry(0.06,0.34,0.5),wing.material);
      ep.position.set(x,1.42,-len/2-0.12); g.add(ep);
    });}
    if(spoiler!=='duck') [-0.62,0.62].forEach(x=>{
      const st=new THREE.Mesh(new THREE.BoxGeometry(0.09,0.34,0.09),darkMat);
      st.position.set(x,big?1.2:1.04,-len/2-0.1); g.add(st);
    });
  }
  /* aero: front lip / diffuser kits ke liye */
  if(cust.bodykit&&cust.bodykit!=='stock'){
    const lip=new THREE.Mesh(new THREE.BoxGeometry(1.8*wide,0.14,0.4),darkMat);
    lip.position.set(0,0.22,len/2-0.05); g.add(lip);
    const dif=new THREE.Mesh(new THREE.BoxGeometry(1.7*wide,0.22,0.45),darkMat);
    dif.position.set(0,0.3,-len/2-0.02); g.add(dif);
  }
  /* lights */
  const headMat=new THREE.MeshStandardMaterial({color:'#fff6c9',emissive:'#ffe98a',emissiveIntensity:2.6});
  const tailMat=new THREE.MeshStandardMaterial({color:'#5c0a18',emissive:'#ff2244',emissiveIntensity:2.2});
  [-0.58,0.58].forEach(x=>{
    const hl=new THREE.Mesh(new THREE.BoxGeometry(0.44,0.15,0.08),headMat);
    hl.position.set(x,bodyY+0.08,len/2+0.01); g.add(hl);
    const tl=new THREE.Mesh(new THREE.BoxGeometry(0.52,0.14,0.08),tailMat);
    tl.position.set(x,bodyY+0.1,-len/2-0.01); g.add(tl);
  });
  /* exhausts */
  const exhMat=new THREE.MeshStandardMaterial({color:'#c8ccd6',metalness:1,roughness:0.3});
  [-0.4,0.4].forEach(x=>{
    const ex=new THREE.Mesh(new THREE.CylinderGeometry(0.09,0.09,0.3,10),exhMat);
    ex.rotation.x=Math.PI/2; ex.position.set(x,0.34,-len/2-0.12); g.add(ex);
  });
  const plate=new THREE.Mesh(new THREE.BoxGeometry(0.62,0.18,0.04),new THREE.MeshStandardMaterial({color:'#eef1f8',roughness:0.5}));
  plate.position.set(0,0.62,-len/2-0.03); g.add(plate);
  /* wheels */
  const wheelGeo=new THREE.CylinderGeometry(0.37,0.37,0.3,18); wheelGeo.rotateZ(Math.PI/2);
  const tyreMat=new THREE.MeshStandardMaterial({color:'#0b0d14',roughness:0.95});
  const rimId=cust.rims||'std';
  const hubMat=new THREE.MeshStandardMaterial({
    color:rimId==='gold'?'#ffd23f':'#c8ccd6', metalness:1, roughness:0.28,
    emissive:rimId==='neonrim'?'#00e5ff':'#000000', emissiveIntensity:rimId==='neonrim'?1.6:0,
  });
  const hubGeo=new THREE.CylinderGeometry(0.2,0.2,0.32,12); hubGeo.rotateZ(Math.PI/2);
  const wheels=[], frontPivots=[];
  [[-0.9,len*0.33,1],[0.9,len*0.33,1],[-0.9,-len*0.33,0],[0.9,-len*0.33,0]].forEach(p=>{
    const pivot=new THREE.Group(); pivot.position.set(p[0],0.37,p[1]);
    const wm=new THREE.Mesh(wheelGeo,tyreMat); wm.castShadow=true;
    const hub=new THREE.Mesh(hubGeo,hubMat);
    pivot.add(wm); pivot.add(hub); g.add(pivot);
    wheels.push(wm); wheels.push(hub);
    if(p[2]) frontPivots.push(pivot);
  });
  /* neon underglow (player) */
  let neonLight=null;
  if(isPlayer&&cust.neon&&cust.neon!=='off'){
    const neonHex=(D.NEONS.find(n=>n.id===cust.neon)||{}).hex||'#00e5ff';
    const glowTex=glowTexture();
    const plane=new THREE.Mesh(new THREE.PlaneGeometry(3.6,5.6),
      new THREE.MeshBasicMaterial({map:glowTex,color:new THREE.Color(neonHex),transparent:true,opacity:0.85,blending:THREE.AdditiveBlending,depthWrite:false}));
    plane.rotation.x=-Math.PI/2; plane.position.y=0.07; g.add(plane);
    neonLight=new THREE.PointLight(new THREE.Color(neonHex),14,8,2);
    neonLight.position.y=0.6; g.add(neonLight);
  }
  g.traverse(o=>{ if(o.isMesh&&o.material!==glassMat){ o.castShadow=true; } });
  return { group:g, wheels, frontPivots, paintMat, neonLight };
}

/* ───────────── pickups (coins / nitro) ───────────── */
function makeCoinMesh(){
  const geo=new THREE.CylinderGeometry(0.45,0.45,0.12,20); geo.rotateX(Math.PI/2);
  const mat=new THREE.MeshStandardMaterial({color:'#ffd23f',metalness:1,roughness:0.25,emissive:'#7a5200',emissiveIntensity:0.5});
  const m=new THREE.Mesh(geo,mat); m.castShadow=false; m.visible=false;
  return m;
}
function makeNitroMesh(){
  const g=new THREE.Group();
  const can=new THREE.Mesh(new THREE.CylinderGeometry(0.34,0.34,0.85,14),
    new THREE.MeshStandardMaterial({color:'#00c6ff',metalness:0.4,roughness:0.3,emissive:'#0077aa',emissiveIntensity:0.9}));
  can.position.y=0.55; g.add(can);
  const cap=new THREE.Mesh(new THREE.CylinderGeometry(0.16,0.16,0.22,10),
    new THREE.MeshStandardMaterial({color:'#0c0e16',metalness:0.7,roughness:0.4}));
  cap.position.y=1.05; g.add(cap);
  g.visible=false;
  return g;
}

/* ───────────── race build / start ───────────── */
function start(trackObj,carId){
  try{ startInner(trackObj,carId); }
  catch(err){
    console.error('3D start failed, 2D fallback:',err);
    try{ AVR.toast && AVR.toast('⚠ 3D load nahi hua — 2D Classic race start ho gaya'); }catch(e){}
    if(window.RaceGame) window.RaceGame.start(trackObj,carId);
  }
}
function startInner(trackObj,carId){
  const wrap=document.getElementById('raceWrap');
  const raceCanvas=document.getElementById('raceCanvas');
  if(!renderer){
    renderer=new THREE.WebGLRenderer({antialias:true,powerPreference:'high-performance'});
    renderer.setPixelRatio(Math.min(window.devicePixelRatio||1,1.75));
    renderer.shadowMap.enabled=true; renderer.shadowMap.type=THREE.PCFSoftShadowMap;
    renderer.toneMapping=THREE.ACESFilmicToneMapping;
    renderer.domElement.style.cssText='position:absolute;inset:0;width:100%;height:100%;display:block;z-index:1;';
  }
  track=trackObj; carDef=AVR.carById(carId);
  custom=(AVR.state.carCustom[carId]||{});
  stats=AVR.effectiveStats(carId);
  biome=D.biomeOf(track); cfg=BIOME3D[biome.id]||BIOME3D.night;
  trackLen=track.lengthKm*1000;
  perlin=FX?FX.makePerlin(track.seed):null;
  splat=FX?FX.generateSplat(track.seed+3,128):null;
  keys={left:false,right:false,gas:false,brake:false,nitro:false}; touch={};
  /* scene */
  scene=new THREE.Scene();
  scene.background=skyTexture();
  scene.fog=new THREE.FogExp2(new THREE.Color(cfg.fog),cfg.fogD);
  renderer.toneMappingExposure=cfg.exposure;
  try{
    const pmrem=new THREE.PMREMGenerator(renderer);
    scene.environment=pmrem.fromScene(new RoomEnvironment(),0.04).texture;
  }catch(e){}
  camera=new THREE.PerspectiveCamera(62,16/9,0.1,2500);
  /* lights */
  scene.add(new THREE.HemisphereLight(new THREE.Color(cfg.hemiSky),new THREE.Color(cfg.hemiGnd),cfg.hemiI));
  sunLight=new THREE.DirectionalLight(new THREE.Color(cfg.sun),cfg.sunI);
  sunLight.castShadow=true;
  sunLight.shadow.mapSize.set(1024,1024);
  sunLight.shadow.camera.left=-32; sunLight.shadow.camera.right=32;
  sunLight.shadow.camera.top=32; sunLight.shadow.camera.bottom=-32;
  sunLight.shadow.camera.near=5; sunLight.shadow.camera.far=180;
  sunLight.shadow.bias=-0.0006;
  sunLight.shadow.camera.updateProjectionMatrix();
  scene.add(sunLight); scene.add(sunLight.target);
  /* world */
  windShaders=[]; 
  scene.add(buildTerrain());
  const roadMat=new THREE.MeshStandardMaterial({map:roadTexture(),roughness:cfg.wet,metalness:0.05,envMapIntensity:0.5});
  scene.add(buildRibbon(-ROAD_HALF,ROAD_HALF,10,0.02,roadMat,12));
  const shMat=new THREE.MeshStandardMaterial({map:shoulderTexture(),roughness:0.85});
  scene.add(buildRibbon(-8.6,-ROAD_HALF,10,0.015,shMat,10));
  scene.add(buildRibbon(ROAD_HALF,8.6,10,0.015,shMat,10));
  if(biome.id==='coast'){
    waterTex=waterTexture();
    const wMat=new THREE.MeshStandardMaterial({map:waterTex,color:'#7fd4e8',metalness:0.35,roughness:0.18,transparent:true,opacity:0.92,envMapIntensity:1.2});
    scene.add(buildRibbon(20,260,30,-0.35,wMat,20));
  }
  scene.add(buildScenery());
  /* player + rivals */
  playerCar=buildCar(carDef,custom,true);
  scene.add(playerCar.group);
  const rnd=mulberry(track.seed);
  const oppNames=['ShadowFox','AaravPro','TurboTina','KenjiDrift','NitroNinja'];
  const oppCols=['#00c6ff','#ffd23f','#2ee6a8','#7c5cff','#ffffff'];
  opps=oppNames.map((n,i)=>({
    name:n, s:16+i*15+rnd()*8, lane:[-4.2,-1.4,1.4,4.2,0][i]+(rnd()*1.4-0.7),
    targetLane:0, factor:0.70+rnd()*0.24, speed:36+rnd()*26,
    car:buildCar(D.CARS[Math.floor(rnd()*16)+8],{color:oppCols[i],finish:'gloss',spoiler:'gt',bodykit:'stock',rims:'sport'},false),
  }));
  opps.forEach(o=>{ o.targetLane=o.lane; scene.add(o.car.group); });
  /* traffic pool */
  traffic=[]; trafficCars=[];
  for(let i=0;i<10;i++){
    const def=D.CARS[Math.floor(rnd()*20)];
    const built=buildCar(def,{color:def.color,finish:'gloss',spoiler:'none'},false);
    const t={ s:160+i*90+rnd()*60, lane:[-4.4,-1.5,1.5,4.4][i%4], speed:50+rnd()*42, car:built, hitCd:0 };
    scene.add(built.group); traffic.push(t); trafficCars.push(built);
  }
  /* pickups pools */
  coinsPool=[]; nitroPool=[];
  for(let i=0;i<44;i++){ const m=makeCoinMesh(); scene.add(m); coinsPool.push({mesh:m,s:-999,lane:0,active:false}); }
  for(let i=0;i<10;i++){ const m=makeNitroMesh(); scene.add(m); nitroPool.push({mesh:m,s:-999,lane:0,active:false}); }
  /* composer */
  composer=new EffectComposer(renderer);
  composer.addPass(new RenderPass(scene,camera));
  gradePass=new ShaderPass(GradeShader);
  composer.addPass(gradePass);
  composer.addPass(new OutputPass());
  applyGrade();
  /* player state */
  player={s:0,lane:0,speed:0,nitro:55,coinsRun:0,crashes:0,nitroUsed:0,topSeen:0};
  elapsed=0; shakeT=0; finished=false; finishFired=false; result=null;
  spawnAt=140; coinAt=90; paused=false;
  state='countdown'; countT=3.6;
  /* DOM: show 3D canvas over (hidden) 2D canvas so wrap size stable */
  if(raceCanvas) raceCanvas.style.visibility='hidden';
  if(renderer.domElement.parentNode!==wrap) wrap.appendChild(renderer.domElement);
  const hud=document.getElementById('raceHUD'); if(hud) hud.style.zIndex='5';
  document.getElementById('view-main').classList.add('hidden');
  document.getElementById('view-auth').classList.add('hidden');
  document.getElementById('view-race').classList.remove('hidden');
  document.getElementById('topbar').classList.add('hidden');
  document.getElementById('pauseMenu').classList.add('hidden');
  document.getElementById('finishMenu').classList.add('hidden');
  try{ if(document.activeElement&&document.activeElement.blur) document.activeElement.blur(); }catch(e){}
  active=true;
  resize3D();
  /* snap camera + cars */
  updatePlayerCar(0,true);
  opps.forEach(o=>orientOnTrack(o.car.group,o.s,o.lane,0));
  traffic.forEach(t=>orientOnTrack(t.car.group,t.s,t.lane,0));
  camPos=camera.position.copy(posAt(-11.5,0,4.3));
  camera.lookAt(posAt(16,0,1.2));
  if(resizeHandler) window.removeEventListener('resize',resizeHandler);
  resizeHandler=()=>resize3D();
  window.addEventListener('resize',resizeHandler);
  syncButtons();
  const hint=document.getElementById('raceHint');
  if(hint) hint.textContent=autoGas?'🚗 3D Auto-Gas ON — ◀ ▶ steer · SPACE Nitro · 🎨 GRADE filter':'⌨️ 3D: ↑ GAS dabakar rakho · ◀ ▶ steer · SPACE Nitro';
  showMsg('🏁 '+track.name+' — '+track.lengthKm+' km (3D)');
  cancelAnimationFrame(raf); lastTs=performance.now();
  const loop=ts=>{
    const dt=Math.min(0.05,(ts-lastTs)/1000); lastTs=ts;
    if(!paused) update(dt);
    if(composer) composer.render(); else renderer.render(scene,camera);
    raf=requestAnimationFrame(loop);
  };
  raf=requestAnimationFrame(loop);
}
function resize3D(){
  const wrap=document.getElementById('raceWrap');
  if(!renderer||!wrap||!camera) return;
  const w=wrap.clientWidth||960, h=wrap.clientHeight||540;
  renderer.setSize(w,h,false);
  if(composer){ composer.setPixelRatio(renderer.getPixelRatio()); composer.setSize(w,h); }
  camera.aspect=w/h; camera.updateProjectionMatrix();
}
function destroy(){
  active=false; state='idle';
  cancelAnimationFrame(raf); raf=0;
  if(resizeHandler){ window.removeEventListener('resize',resizeHandler); resizeHandler=null; }
  if(scene){
    scene.traverse(o=>{
      if(o.geometry) o.geometry.dispose();
      if(o.material){ (Array.isArray(o.material)?o.material:[o.material]).forEach(m=>{ if(m.map)m.map.dispose(); m.dispose(); }); }
    });
    scene=null;
  }
  if(composer){ composer.renderTarget1 && composer.renderTarget1.dispose(); composer.renderTarget2 && composer.renderTarget2.dispose(); composer=null; }
  const rc=document.getElementById('raceCanvas');
  if(rc){ rc.style.visibility='visible'; }
  /* renderer DOM canvas hatao (showPage/quit se pehle bhi safe) */
  if(renderer&&renderer.domElement&&renderer.domElement.parentNode) renderer.domElement.parentNode.removeChild(renderer.domElement);
  playerCar=null; opps=[]; traffic=[]; coinsPool=[]; nitroPool=[];
}
function quitRace3D(){
  const wasActive=active;
  destroy();
  document.getElementById('view-race').classList.add('hidden');
  document.getElementById('view-main').classList.remove('hidden');
  document.getElementById('topbar').classList.remove('hidden');
  if(window.showPage) window.showPage('tracks');
  return wasActive;
}
function togglePause3D(force){
  if(!active||finished) { if(paused&&force===false){} else return; }
  if(state!=='racing'&&state!=='countdown'&&!paused) return;
  paused = force!==undefined?force:!paused;
  const pm=document.getElementById('pauseMenu');
  if(pm) pm.classList.toggle('hidden',!paused);
}
function restartRace3D(){ if(track&&carDef) startInner(track,carDef.id); }

/* ───────────── update ───────────── */
const allKeys=k=>keys[k]||touch[k];
function rankNow(){ return 1+opps.filter(o=>o.s>player.s).length; }
function showMsgCd(){}
function update(dt){
  const tNow=performance.now()/1000;
  if(msgT>0){ msgT-=dt; if(msgT<=0){ const m=document.getElementById('raceMsg'); if(m)m.style.opacity=0; } }
  /* wind + water animation (hamesha, countdown me bhi zinda lage) */
  windShaders.forEach(u=>{ if(u) u.value=tNow; });
  if(waterTex){ waterTex.offset.y-=dt*0.06; waterTex.offset.x=Math.sin(tNow*0.2)*0.02; }
  if(state==='countdown'){
    countT-=dt;
    const cd=document.getElementById('raceCountdown');
    if(cd){
      if(countT>0.6){ cd.textContent=''+Math.max(1,Math.ceil(countT-0.6)); cd.classList.remove('go'); }
      else if(countT>0){ cd.textContent='GO!'; cd.classList.add('go'); }
      else cd.textContent='';
    }
    if(countT<=0){ state='racing'; elapsed=0; if(cd)cd.textContent=''; }
    updateHUD(); updateCamera(dt,true); return;
  }
  if(state!=='racing'){ updateHUD(); return; }
  elapsed+=dt;
  const top=stats.topSpeed;
  /* steering (meters/sec lateral) */
  const steerRate=(3.2+stats.hnd*0.085)*(0.5+player.speed/Math.max(1,top)*0.85);
  if(allKeys('left')) player.lane-=steerRate*dt;
  if(allKeys('right')) player.lane+=steerRate*dt;
  player.lane=clamp(player.lane,-15,15);
  const offroad=Math.abs(player.lane)>ROAD_HALF+0.7;
  if(offroad&&player.speed>30&&Math.random()<0.05) showMsg('⚠ Off-road! Wapas road par aao');
  /* nitro */
  const usingNitro=allKeys('nitro')&&player.nitro>0&&player.speed>10;
  if(usingNitro){ player.nitro=Math.max(0,player.nitro-30*dt); player.nitroUsed+=dt; }
  else player.nitro=Math.min(100,player.nitro+1.6*dt);
  const curTop=top*(usingNitro?1.24:1);
  const accel=(16+stats.acc*0.85)*(usingNitro?1.7:1);
  const gasOn=allKeys('gas')||(autoGas&&!allKeys('brake'));
  if(gasOn) player.speed+=accel*dt*(1-Math.max(0,player.speed)/(curTop*1.15));
  else player.speed-=14*dt;
  if(allKeys('brake')) player.speed-=(38+stats.grp*0.4)*dt;
  if(offroad) player.speed-=26*dt;
  player.speed=clamp(player.speed,0,curTop);
  player.topSeen=Math.max(player.topSeen,player.speed);
  player.s+=player.speed/3.6*dt;
  updatePlayerCar(dt);
  updateOpponents(dt);
  updateTraffic(dt);
  updatePickups(dt);
  checkCollisions(dt);
  if(shakeT>0) shakeT-=dt;
  /* spawn pickups ahead */
  if(player.s>coinAt){ spawnCoinLine(); coinAt=player.s+320+Math.random()*380; }
  /* finish */
  if(player.s>=trackLen&&!finished){
    finished=true; state='finished';
    player.speed=Math.min(player.speed,60);
    const rank=rankNow();
    result={track,carId:carDef.id,rank,time:elapsed,coinsRun:player.coinsRun,crashes:player.crashes,
      topSpeed:Math.round(player.topSeen),distanceKm:track.lengthKm,nitroUsed:Math.round(player.nitroUsed)};
    if(!finishFired){ finishFired=true; setTimeout(()=>{ if(window.onRaceFinish) window.onRaceFinish(result); },700); }
  }
  updateCamera(dt);
  updateHUD();
}
function updatePlayerCar(dt,snap){
  if(!playerCar) return;
  const tNow=performance.now()/1000;
  const offroad=Math.abs(player.lane)>ROAD_HALF+0.7;
  const bob=offroad?Math.sin(tNow*26)*0.045:Math.sin(tNow*7)*0.012*clamp(player.speed/150,0,1);
  orientOnTrack(playerCar.group,player.s,player.lane,0.02+bob);
  /* body roll / pitch (sirf visual) */
  const steerVis=(allKeys('right')?1:0)-(allKeys('left')?1:0);
  playerCar.group.rotateZ(-steerVis*clamp(player.speed/220,0,1)*0.055);
  const pitch=((allKeys('gas')||autoGas)?-0.012:0.02)*clamp(player.speed/180,0.3,1);
  playerCar.group.rotateX(pitch);
  const spin=(player.speed/3.6)*dt/0.37;
  playerCar.wheels.forEach(w=>{ w.rotation.x+=spin; });
  const targetSteer=-steerVis*0.42; /* lookAt basis me local +X screen-left hai, isliye sign ulta */
  playerCar.frontPivots.forEach(p=>{
    p.rotation.y=lerp(p.rotation.y,targetSteer,Math.min(1,dt*10||1));
  });
  if(playerCar.neonLight) playerCar.neonLight.intensity=10+Math.sin(tNow*7)*3;
}
function updateOpponents(dt){
  opps.forEach(o=>{
    let target=stats.topSpeed*o.factor;
    const gap=o.s-player.s;
    if(gap<-260) target*=1.13; else if(gap>320) target*=0.9;
    o.speed+=(target-o.speed)*Math.min(1,dt*0.8);
    o.s+=o.speed/3.6*dt;
    if(Math.random()<dt*0.06) o.targetLane=clamp(o.lane+(Math.random()*6-3),-5.2,5.2);
    o.lane+=(o.targetLane-o.lane)*Math.min(1,dt*0.7);
    orientOnTrack(o.car.group,o.s,o.lane,0.02);
    const spin=(o.speed/3.6)*dt/0.37;
    o.car.wheels.forEach(w=>{ w.rotation.x+=spin; });
    if(Math.abs(o.lane)>0.1) o.car.group.rotateZ(-Math.sign(o.targetLane-o.lane)*0.03);
  });
}
function updateTraffic(dt){
  traffic.forEach(t=>{
    t.s+=t.speed/3.6*dt;
    if(t.hitCd>0)t.hitCd-=dt;
    if(t.s<player.s-60||t.s>player.s+560){
      t.s=player.s+430+Math.random()*130;
      t.lane=[-4.4,-1.5,1.5,4.4][Math.floor(Math.random()*4)];
      t.speed=50+Math.random()*42; t.hitCd=0;
    }
    orientOnTrack(t.car.group,t.s,t.lane,0.02);
    const spin=(t.speed/3.6)*dt/0.37;
    t.car.wheels.forEach(w=>{ w.rotation.x+=spin; });
  });
}
function spawnCoinLine(){
  const lane=[-4.4,-1.5,1.5,4.4][Math.floor(Math.random()*4)];
  const base=player.s+425;
  let placed=0;
  for(const c of coinsPool){
    if(placed>=5) break;
    if(!c.active){ c.active=true; c.s=base+placed*9; c.lane=lane; c.mesh.visible=true; placed++; }
  }
  if(Math.random()<0.6){
    const n=nitroPool.find(x=>!x.active);
    if(n){ n.active=true; n.s=base+58; n.lane=(Math.random()*9-4.5); n.mesh.visible=true; }
  }
}
function updatePickups(dt){
  const tNow=performance.now()/1000;
  for(const c of coinsPool){
    if(!c.active) continue;
    const rel=c.s-player.s;
    if(rel<-30||rel>560){ c.active=false; c.mesh.visible=false; continue; }
    c.mesh.position.copy(posAt(c.s,c.lane,1.05+Math.sin(tNow*3+c.s)*0.14));
    c.mesh.rotation.y+=dt*3.2;
    if(Math.abs(rel)<3&&Math.abs(c.lane-player.lane)<1.5){
      c.active=false; c.mesh.visible=false; player.coinsRun++; player.nitro=Math.min(100,player.nitro+3);
    }
  }
  for(const n of nitroPool){
    if(!n.active) continue;
    const rel=n.s-player.s;
    if(rel<-30||rel>560){ n.active=false; n.mesh.visible=false; continue; }
    n.mesh.position.copy(posAt(n.s,n.lane,0.15+Math.sin(tNow*2.4+n.s)*0.12));
    n.mesh.rotation.y+=dt*1.8;
    if(Math.abs(rel)<3.2&&Math.abs(n.lane-player.lane)<1.6){
      n.active=false; n.mesh.visible=false; player.nitro=Math.min(100,player.nitro+40); showMsg('🔥 Nitro +40');
    }
  }
}
function checkCollisions(dt){
  const hit=(objS,objLane,cooldownObj)=>{
    const ds=objS-player.s, dl=Math.abs(objLane-player.lane);
    if(Math.abs(ds)<4.4&&dl<1.75&&!(cooldownObj&&cooldownObj.hitCd>0)){
      player.crashes++; player.speed*=0.32; shakeT=0.45;
      showMsg('💥 Crash! Speed kam ho gayi');
      return true;
    }
    return false;
  };
  opps.forEach(o=>{ if(hit(o.s,o.lane,o)){ o.lane=clamp(o.lane+(o.lane>=player.lane?2.2:-2.2),-5.4,5.4); o.targetLane=o.lane; o.hitCd=1.5; } if(o.hitCd>0)o.hitCd-=dt; });
  traffic.forEach(t=>{ if(hit(t.s,t.lane,t)){ t.speed*=0.35; t.hitCd=1.6; t.lane=clamp(t.lane+(t.lane>=player.lane?1.6:-1.6),-5.6,5.6);} });
}
function updateCamera(dt,snap){
  if(!camera) return;
  const desired=_v1.copy(posAt(Math.max(-14,player.s-11.5),player.lane*0.55,4.25));
  if(snap||!camPos){ camera.position.copy(desired); }
  else camera.position.lerp(desired,1-Math.exp(-dt*5.5));
  if(shakeT>0){
    camera.position.x+=(Math.random()-0.5)*0.7;
    camera.position.y+=(Math.random()-0.5)*0.5;
  }
  _v2.copy(posAt(player.s+17,player.lane*0.82,1.15));
  if(shakeT>0){ _v2.x+=(Math.random()-0.5)*1.4; }
  camera.lookAt(_v2);
  const usingNitro=allKeys('nitro')&&player.nitro>0;
  const targetFov=usingNitro?74:62+clamp(player.speed/260,0,1)*5;
  if(Math.abs(camera.fov-targetFov)>0.05){ camera.fov=lerp(camera.fov,targetFov,Math.min(1,dt*4)); camera.updateProjectionMatrix(); }
  /* sun follows player (shadow camera) */
  if(sunLight){
    const pp=posAt(player.s,0,0);
    sunLight.position.set(pp.x+38,52,pp.z+26);
    sunLight.target.position.copy(pp);
    sunLight.target.updateMatrixWorld();
  }
  /* motion blur uniform (smooth) */
  if(gradePass){
    const targetBlur=FX?FX.motionBlurFactor(player.speed,usingNitro):0;
    const u=gradePass.uniforms.uBlur;
    u.value=lerp(u.value,targetBlur,Math.min(1,dt*6));
  }
}
function updateHUD(){
  if(!player) return;
  const set=(id,txt)=>{ const el=document.getElementById(id); if(el) el.textContent=txt; };
  const posEl=document.getElementById('hudPos'); if(posEl) posEl.innerHTML=rankNow()+'<span>/6</span>';
  set('hudTime',AVR.fmtTime(elapsed));
  const pct=clamp(player.s/trackLen*100,0,100);
  set('hudDist',pct.toFixed(0)+'%');
  set('hudCoins',player.coinsRun);
  const nb=document.getElementById('hudNitro'); if(nb) nb.style.width=player.nitro+'%';
  set('hudSpeed',Math.round(player.speed));
  const pf=document.getElementById('hudProgFill'); if(pf) pf.style.width=pct+'%';
  const pc=document.getElementById('hudProgCar'); if(pc) pc.style.left=pct+'%';
}

/* ───────────── controls ───────────── */
function touchKey3D(k,v){ touch[k]=!!v; }
function clearControls3D(){ keys={left:false,right:false,gas:false,brake:false,nitro:false}; touch={}; }
document.addEventListener('keydown',e=>{
  if(!active) return;
  const k=e.key;
  if(k==='ArrowLeft'||k==='a'||k==='A') keys.left=true;
  else if(k==='ArrowRight'||k==='d'||k==='D') keys.right=true;
  else if(k==='ArrowUp'||k==='w'||k==='W') keys.gas=true;
  else if(k==='ArrowDown'||k==='s'||k==='S') keys.brake=true;
  else if(k===' '){ keys.nitro=true; e.preventDefault(); try{ if(document.activeElement)document.activeElement.blur(); }catch(err){} }
  else if(k==='Escape') togglePause3D();
  if(['ArrowUp','ArrowDown','ArrowLeft','ArrowRight',' '].includes(k)) e.preventDefault();
});
document.addEventListener('keyup',e=>{
  if(!active) return;
  const k=e.key;
  if(k==='ArrowLeft'||k==='a'||k==='A') keys.left=false;
  else if(k==='ArrowRight'||k==='d'||k==='D') keys.right=false;
  else if(k==='ArrowUp'||k==='w'||k==='W') keys.gas=false;
  else if(k==='ArrowDown'||k==='s'||k==='S') keys.brake=false;
  else if(k===' ') keys.nitro=false;
});
window.addEventListener('mouseup',()=>{ if(active) clearControls3D(); });
window.addEventListener('pointerup',()=>{ if(active) clearControls3D(); });
window.addEventListener('pointercancel',()=>{ if(active) clearControls3D(); });
window.addEventListener('blur',()=>{ if(active){ clearControls3D(); if(state==='racing'&&!paused) togglePause3D(true); } });
function wireButtons(){
  const ab=document.getElementById('btnAutoGas');
  if(ab) ab.onclick=e=>{ if(active){ toggleAutoGas3D(); } e.currentTarget.blur(); };
  const gb=document.getElementById('btnGrade');
  if(gb) gb.onclick=e=>{ if(active){ cycleGrade3D(); } e.currentTarget.blur(); };
}
if(document.readyState==='loading') document.addEventListener('DOMContentLoaded',wireButtons);
else wireButtons();

/* ready check: WebGL2 available ho to hi ready */
let webglOk=false;
try{ webglOk=!!document.createElement('canvas').getContext('webgl2'); }catch(e){ webglOk=false; }
window.Race3D={
  ready:webglOk, start, destroy, togglePause:togglePause3D, restartRace:restartRace3D,
  quitRace:quitRace3D, touchKey:touchKey3D, toggleAutoGas:toggleAutoGas3D, cycleGrade:cycleGrade3D,
  isActive:()=>active,
  getState:()=>({active,state,paused,autoGas,gradeMode,track,car:carDef,player:player?{s:Math.round(player.s),speed:Math.round(player.speed),lane:+player.lane.toFixed(2)}:null}),
};
