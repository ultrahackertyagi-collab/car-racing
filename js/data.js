/* ══ Game data: 32 Cars · 250 Tracks · Shop parts · Paints · Kits ══ */
(function(global){

/* ─────────────── CARS (32) ───────────────
   cls: D/C/B/A/S/SS/HYPER · type: body shape
   spd/acc/hnd/nit/grp = 0-100 base stats (upgrades in-shop add karte hain)
   price: coins (kuch hyper cars gems me) */
const CARS_RAW = [
 // id, name, cls, type, engine, drive, price, gems, topSpeed, spd,acc,hnd,nit,grp, color
 ["c01","Vortex Hatch RS","D","hatch","1.6L Turbo I4","FWD",0,0,168,42,44,52,30,46,"#e8402a"],
 ["c02","Krait City Go","D","hatch","1.2L Petrol","FWD",4200,0,152,36,38,55,24,42,"#2e9be8"],
 ["c03","Nova Micra Sprint","D","hatch","1.4L NA","FWD",6800,0,160,39,41,54,27,45,"#ffb300"],
 ["c04","Pinto Pickup Street","D","pickup","2.0L Diesel","RWD",9500,0,155,38,36,40,25,52,"#3fbf72"],
 ["c05","Falcon Sedan LX","C","sedan","2.0L Turbo I4","FWD",13000,0,188,48,50,50,36,50,"#c8ccd6"],
 ["c06","Orion Coupe S","C","coupe","2.5L Turbo I5","RWD",18000,0,205,54,56,58,40,54,"#7c5cff"],
 ["c07","Baja Dune Runner","C","suv","3.0L V6","AWD",24000,0,198,50,48,40,38,66,"#ff7b1c"],
 ["c08","Stallion GT Muscle","C","muscle","5.0L V8","RWD",29000,0,212,56,54,44,42,48,"#ffb300"],
 ["c09","Driftline 240SX","C","coupe","2.0L Turbo","RWD",34000,0,208,55,60,66,44,52,"#2ee6a8"],
 ["c10","Tempest Roadster","B","convertible","2.0L Turbo","RWD",42000,0,224,60,62,64,46,55,"#ff2e63"],
 ["c11","Voyager Wagon GT","B","suv","2.5L Hybrid","AWD",48000,0,216,58,57,52,48,62,"#3f7fbf"],
 ["c12","Comet GT-S","B","coupe","3.0L TwinTurbo V6","RWD",56000,0,238,66,66,62,52,58,"#e8402a"],
 ["c13","Bronco Muscle X","B","muscle","6.2L V8","RWD",64000,0,232,64,62,48,56,56,"#ffd23f"],
 ["c14","Sakura Hatch Type-R","B","hatch","2.0L Turbo","FWD",72000,0,230,62,68,72,50,64,"#ffffff"],
 ["c15","Falcon Sedan Sport","B","sedan","3.0L Turbo AWD","AWD",80000,0,240,68,64,60,54,70,"#2e9be8"],
 ["c16","Viperine RS Coupe","A","coupe","4.0L V8 Biturbo","RWD",95000,0,262,74,72,70,62,66,"#00c6ff"],
 ["c17","Aurora EV Dual Motor","A","sedan","Dual Electric 510hp","AWD",110000,0,258,72,88,66,58,72,"#7c5cff"],
 ["c18","Talon GT400","A","muscle","5.5L Supercharged V8","RWD",125000,0,268,76,74,58,68,60,"#ff9f1c"],
 ["c19","Monsoon Rally AWD","A","hatch","2.3L Turbo AWD","AWD",140000,0,254,70,76,84,60,88,"#2ee6a8"],
 ["c20","Roadking Chopper-ute","A","pickup","6.0L V8","AWD",150000,0,250,70,68,54,64,74,"#8a5cff"],
 ["c21","Zephyr Spyder","A","convertible","4.2L V8","RWD",165000,0,272,78,78,76,66,68,"#ff2e63"],
 ["c22","Hyperion SUV-X","A","suv","4.0L Hybrid V8","AWD",180000,0,264,74,80,60,70,76,"#c8ccd6"],
 ["c23","Krait GT-R Special","S","coupe","3.8L TwinTurbo V6","AWD",0,220,298,84,86,80,74,80,"#e8402a"],
 ["c24","Vortex Venom S","S","supercar","5.2L V10","RWD",0,320,310,88,84,76,78,74,"#ffb300"],
 ["c25","Nova Phantom EV","S","supercar","Tri Electric 900hp","AWD",0,380,316,90,96,78,82,77,"#00e5ff"],
 ["c26","Stallion Cobra GT","S","muscle","7.0L Supercharged V8","RWD",0,290,305,86,82,66,86,72,"#2ee6a8"],
 ["c27","Aurora Concept One","S","supercar","Hybrid V8 980hp","AWD",0,450,322,92,90,84,84,80,"#ff2e63"],
 ["c28","Tempest F1 Road","S","supercar","4.0L Biturbo V8","RWD",0,520,328,94,92,88,86,82,"#ffffff"],
 ["c29","Hyperion Apex X","SS","hypercar","5.5L Hybrid TwinTurbo","AWD",0,750,348,97,94,88,90,84,"#7c5cff"],
 ["c30","Vortex Inferno R","SS","hypercar","6.5L NA V12","RWD",0,900,356,98,93,85,93,82,"#ff9f1c"],
 ["c31","Krait Nebula EV","SS","hypercar","Quad Electric 1400hp","AWD",0,1100,372,99,99,90,96,86,"#00e5ff"],
 ["c32","APEX ONE — Project Velocity","HYPER","hypercar","Hybrid V12 + Electric","AWD",0,1800,405,100,98,96,100,92,"#ffd23f"],
];
const CARS = CARS_RAW.map(a=>({id:a[0],name:a[1],cls:a[2],type:a[3],engine:a[4],drive:a[5],price:a[6],gems:a[7],
  topSpeed:a[8],spd:a[9],acc:a[10],hnd:a[11],nit:a[12],grp:a[13],color:a[14]}));

/* ─────────────── TRACKS (250, seeded generator) ─────────────── */
const BIOMES = [
 {id:"neon",  name:"Neon City",    icon:"🌃", sky:["#2a0a4a","#ff2e63"], road:"#232946", edge:"#00e5ff", ground:"#160b33", desc:"Raat ki neon galiyan"},
 {id:"desert",name:"Desert Dunes", icon:"🏜️", sky:["#ff9f1c","#ffd23f"], road:"#4a3a32", edge:"#ffd23f", ground:"#8a5a24", desc:"Tapta ret aur seedhi lambi sarak"},
 {id:"snow",  name:"Snow Ridge",   icon:"🏔️", sky:["#7db8ea","#dff2ff"], road:"#5b6b82", edge:"#ffffff", ground:"#e8f2fb", desc:"Barfili mod aur slippy grip"},
 {id:"coast", name:"Coastal Hwy",  icon:"🌴", sky:["#0a7d8c","#7ae6c3"], road:"#2e3d4d", edge:"#2ee6a8", ground:"#0d5c46", desc:"Samandar kinare cruise"},
 {id:"night", name:"Night Brook",  icon:"🌙", sky:["#050510","#31406e"], road:"#1b2038", edge:"#8f7bff", ground:"#0b0e24", desc:"Andheri raat, tez headlights"},
];
const CITIES = ["Agra","Delhi","Mumbai","Goa","Jaipur","Manali","Leh","Bangalore","Hyderabad","Chennai","Kolkata","Pune","Udaipur","Rishikesh","Shimla","Kashmir","Kerala","Dubai","Tokyo","Paris","New York","London","Sydney","Rio","Cape Town","Las Vegas"];
const SUFFIX = ["Grand Prix","Street Circuit","Highway Rush","Midnight Run","Canyon Chase","Harbor GP","Mountain Pass","Classic Sprint","Neon GP","Desert Storm","Coastal Cruise","Snowline GP"];
const LEAGUES = ["🏁 Rookie League","🥉 Bronze League","🥈 Silver League","🥇 Gold League","👑 Diamond League"];

function mulberry(seed){return function(){seed|=0;seed=seed+0x6D2B79F5|0;let t=Math.imul(seed^seed>>>15,1|seed);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296;}}
const _rng = mulberry(20241229);
const TRACKS = [];
for(let i=0;i<250;i++){
  const tier = Math.floor(i/50);                 // 0..4 leagues
  const biome = BIOMES[Math.floor(_rng()*BIOMES.length)];
  const city = CITIES[Math.floor(i/CITIES.length)%CITIES.length] + (i>=CITIES.length*2 ? " "+(Math.floor(i/(CITIES.length*2))+1):"");
  const name = city+" "+SUFFIX[Math.floor(_rng()*SUFFIX.length)];
  TRACKS.push({
    id:"t"+(i+1), idx:i, name, biome:biome.id, league:LEAGUES[tier], tier,
    lengthKm: +(2.4 + tier*1.5 + _rng()*3.2).toFixed(1),
    difficulty: Math.min(5, 1+Math.floor(_rng()*2)+tier),      // 1..5
    traffic: +(0.25 + tier*0.11 + _rng()*0.25).toFixed(2),     // density 0..1
    curves: +(0.3 + tier*0.14 + _rng()*0.4).toFixed(2),
    reward: 350 + i*55 + tier*500,
    reqLevel: 1 + Math.floor(i/10),                            // player level chahiye
    recClass: ["D","D","C","C","B","B","A","A","S","SS"][Math.min(9, Math.floor(i/25))],
    seed: 1000+i*7919
  });
}
/* unique track names guarantee (city+suffix combos repeat ho to number jodo) */
const _seen={}; TRACKS.forEach(t=>{ if(_seen[t.name]) t.name = t.name+" "+(++_seen[t.name]); else _seen[t.name]=1; });

const biomeOf = t => BIOMES.find(b=>b.id===t.biome) || BIOMES[0];

/* ─────────────── SHOP: performance parts (lvl 0..4) ─────────────── */
const PARTS = [
 {key:"engine", name:"Engine", icon:"🔧", desc:"+Top speed, acceleration & power", bonuses:{spd:[0,4,8,13,18], acc:[0,4,8,13,18], top:[0,8,16,26,38]},
  names:["Stock Engine","Turbo I — Street","Turbo III — Sport","Twin-Turbo Pro","Racing Hybrid Unit"]},
 {key:"tyres", name:"Tyres", icon:"🛞", desc:"+Grip & handling, kam slip corners me", bonuses:{hnd:[0,4,9,14,19], grp:[0,5,10,15,21]},
  names:["Stock Tyres","Grip Street","Sport Slicks","Drift Kings","Formula Race Rubber"]},
 {key:"suspension", name:"Suspension", icon:"🌀", desc:"+Handling stability & off-road control", bonuses:{hnd:[0,3,7,12,17], acc:[0,1,3,5,7]},
  names:["Stock Suspension","Lowered Springs","Sport Coilovers","Track Dampers","Adaptive Race Suspension"]},
 {key:"nitro", name:"Nitro System", icon:"🔥", desc:"+Nitro power & tank capacity", bonuses:{nit:[0,6,12,19,27]},
  names:["No Nitro","Mini N₂O Bottle","Nitro Express","Dual N₂O Tanks","Pro Racing Nitro"]},
 {key:"brake", name:"Brakes", icon:"🛑", desc:"+Braking & corner speed safety", bonuses:{grp:[0,3,6,10,14], hnd:[0,2,4,7,10]},
  names:["Stock Brakes","Sport Pads","Big Brake Kit","Carbon Ceramics","F1 Carbon Brakes"]},
];
const PART_COST = [0, 2500, 6500, 14000, 28000]; // per level (next level = index)

const PAINTS = [
 ["#e8402a","Racing Red",0],["#ff9f1c","Sunset Orange",0],["#ffd23f","Taxi Yellow",0],["#2ee6a8","Mint Rush",0],
 ["#00c6ff","Neon Cyan",2500],["#2e9be8","Sky Blue",3000],["#7c5cff","Violet Storm",4000],["#ff2e63","Hot Pink",4500],
 ["#ffffff","Pearl White",2000],["#111318","Midnight Black",3500],["#c8ccd6","Silver Chrome",5000],["#8a5cff","Royal Purple",6000],
 ["#00e5ff","Cyber Glow",0,25],["#ff00aa","Neon Magenta",0,40],["#39ff14","Toxic Lime",0,55],["#ffd700","24K Gold",0,120],
 ["#5b2ee5","Galaxy Shift",0,90],["#0affd1","Aqua Chrome",0,75],
].map(p=>({hex:p[0],name:p[1],coins:p[2]||0,gems:p[3]||0}));
const FINISHES = [
 {id:"gloss",name:"Gloss",mult:1,desc:"Classic shiny sheen"},
 {id:"matte",name:"Matte",mult:0.92,desc:"Stealth flat look"},
 {id:"metallic",name:"Metallic",mult:1.08,desc:"Sparkle paint flakes"},
 {id:"chrome",name:"Chrome",mult:1.15,desc:"Mirror finish · premium"},
];
const BODYKITS = [
 {id:"stock",name:"Stock Body",coins:0,gems:0,desc:"Factory clean look",spd:0,hnd:0},
 {id:"street",name:"Street Kit",coins:6000,gems:0,desc:"Side skirts + front lip",spd:1,hnd:2},
 {id:"wide",name:"Widebody GT",coins:16000,gems:0,desc:"Fender flares, zyada stance",spd:2,hnd:4},
 {id:"carbon",name:"Carbon Aero Pack",coins:38000,gems:0,desc:"Halka carbon, better downforce",spd:4,hnd:6},
 {id:"rocket",name:"Rocket Apex Kit",coins:0,gems:160,desc:"Full race aero + diffuser",spd:6,hnd:9},
];
const SPOILERS = [
 {id:"none",name:"No Spoiler",coins:0,gems:0,desc:"Clean rear"},
 {id:"duck",name:"Ducktail",coins:3500,gems:0,desc:"Subtle lip"},
 {id:"gt",name:"GT Wing",coins:9000,gems:0,desc:"Big wing, race look"},
 {id:"f1",name:"F1 Carbon Wing",coins:0,gems:90,desc:"Maximum downforce vibes"},
];
const RIMS = [
 {id:"std",name:"Stock Rims",coins:0,gems:0,desc:"5-spoke basic"},
 {id:"sport",name:"Sport Rims",coins:5000,gems:0,desc:"Lightweight 10-spoke"},
 {id:"gold",name:"Gold Forged",coins:15000,gems:0,desc:"Forged gold · bling"},
 {id:"neonrim",name:"Neon Glow Rims",coins:0,gems:70,desc:"Rim ring glow effect"},
];
const NEONS = [
 {id:"off",name:"No Neon",coins:0,gems:0,hex:null},
 {id:"cyan",name:"Cyan Glow",coins:4000,gems:0,hex:"#00e5ff"},
 {id:"pink",name:"Pink Glow",coins:4000,gems:0,hex:"#ff2e63"},
 {id:"lime",name:"Lime Glow",coins:6000,gems:0,hex:"#39ff14"},
 {id:"goldn",name:"Gold Glow",coins:0,gems:60,hex:"#ffd700"},
];
const COIN_PACKS = [
 {gems:50,coins:0,price:"₹49",tag:"Starter"},
 {gems:150,coins:0,price:"₹129",tag:"Value"},
 {gems:400,coins:0,price:"₹299",tag:"Popular ⭐"},
 {gems:1200,coins:0,price:"₹799",tag:"Mega"},
];
const AVATAR_COLORS = ["#ff2e63","#ff9f1c","#00c6ff","#7c5cff","#2ee6a8","#ffd23f","#e8402a","#2e9be8"];

global.AVR_DATA = { CARS, TRACKS, BIOMES, biomeOf, LEAGUES, PARTS, PART_COST, PAINTS, FINISHES, BODYKITS, SPOILERS, RIMS, NEONS, COIN_PACKS, AVATAR_COLORS };
})(window);
