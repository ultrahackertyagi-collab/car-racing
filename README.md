# 🏎️ Apex Velocity Racing
### Car Racing Game · Package: `com.kptyagi.carracing`

> **Name options jo maine shortlist kiye:** Apex Velocity Racing (final) · Turbo Legends GP ·
> Drift Apex · Velocity X Street Racing. *Apex Velocity Racing* final rakha hai — Play Store
> search-friendly, logo-friendly, aur package `com.kptyagi.carracing` ke saath perfect jachta hai.

**250 Tracks · 32 Cars · Shop (Engine/Suspension/Tyres/Colours/Body) · Firebase Login ·
Worldwide Leaderboard · Profile · Stats · Customization · Ads**

## ▶️ Kaise chalega? (bina install)
```bash
python3 -m http.server 8000 --bind 0.0.0.0
# ya koi bhi static server / VS Code Live Server
```
Browser me kholo → Guest / Demo (`demo@apexracing.gg` / `demo123`) / Sign Up / Google se login karo.

## 🎮 Kya-kya hai andar
| Feature | Detail |
|---|---|
| 🛣️ **250 Tracks** | 5 leagues × 50 (Rookie→Diamond), 5 biomes (Neon City, Desert, Snow, Coast, Night), search/filters, lock progression, stars + best time |
| 🚗 **32 Cars** | Class D→HYPER, 8 body types (Hatch→Hypercar), alag engines (V8/V10/Electric/Hybrid), FWD/RWD/AWD, coins/gems pricing, switch anytime |
| ⭐ **Player Levels** | XP curve Level 1–50, titles (Rookie→Velocity Legend), har level-up par 💎 gems |
| 🔧 **Shop + Upgrades** | Engine, Tyres, Suspension, Nitro, Brakes — har part 5 levels, per-car apply hota hai |
| 🎨 **Customization** | 18 paints · 4 finishes · 5 body kits · 4 spoilers · 4 rims · neon underglow — canvas preview live |
| 🔐 **Login** | Email/Password + Google (+ Guest), Firebase Auth ready — keys lagate hi cloud ON |
| 🏆 **Leaderboard** | Worldwide / India / Friends tabs, rank, score = XP + wins + races |
| 👤 **Profile & 📊 Stats** | Name/country/avatar edit, saari stats, 12 achievements, recent races |
| 📺 **Ads** | AdMob placements ready: banner, interstitial (race ke baad), rewarded (free coins/gems, 2× rewards) — abhi demo ads |
| 🏁 **Race Gameplay** | 🧊 **Real 3D engine (Three.js, default)** — 3D track/cars/world, PBR paint, dynamic chase camera, shadows, motion blur + grading; 🕹️ 2D Classic mode bhi hai. 5 AI rivals, traffic, coins, nitro pickups, crashes, countdown, touch controls |
| 🛠 **Advanced Graphics FX** | Perlin Noise · Inverse Kinematics (garage robot arm) · Splat Mapping · Water Shader · Poisson Scatter · Wind Shader · Atmospheric Scattering · PBR Materials · Motion Blur + Color Grading — live demos **FX Lab** page me (docs/GRAPHICS_FX.md) |

**Controls:** 🚗 **Auto-Gas ON by default** — car khud chalti hai, bas `← →` steer karo! · `↑` gas · `↓` brake · `SPACE` nitro · `ESC` pause · mobile touch buttons · race me `⛽ AUTO` button se Auto-Gas on/off

## 🗂️ Structure
```
index.html            ← app shell (login, race HUD, modals)
css/styles.css        ← Figma-spec design system (dark neon)
js/config.js          ← Firebase config + AdMob IDs yahan daalo
js/data.js            ← 32 cars, 250 tracks, shop parts/paints/kits
js/services.js        ← auth (Firebase/local), save, ads, leaderboard
js/car-render.js      ← canvas car art (side + rear views)
js/game.js            ← pseudo-3D race engine
js/app.js             ← saare pages: home/garage/shop/tracks/leaderboard/profile/stats/customize
capacitor.config.json ← appId com.kptyagi.carracing
firebase.json / firestore.rules
docs/FIREBASE_ADMOB_SETUP.md · figma/DESIGN.md
```

## ☁️ Firebase / 📺 AdMob / 🤖 Android
Poora step-by-step: **[docs/FIREBASE_ADMOB_SETUP.md](docs/FIREBASE_ADMOB_SETUP.md)**
- Firebase ke keys `js/config.js` me daalte hi real **Email + Google login**, Firestore cloud save aur **live worldwide leaderboard** ON ho jayega (tab tak local demo-backend par sab chalta hai).
- AdMob IDs `js/config.js` → `admob` me daalo; banner/interstitial/rewarded placements game me pehle se lage hain.
- Android: `npm install && npx cap add android && npx cap sync` → package `com.kptyagi.carracing`.

## 🎨 Figma
UI design spec: [figma/DESIGN.md](figma/DESIGN.md) + [figma/design-tokens.json](figma/design-tokens.json)
(12 screens). Figma connector is session me scope-error de raha tha — reconnect karke file link
bhejo, frames ko exact design se match kar denge.

---
Made for 🏎️ **Apex Velocity Racing** — *Jeeto. Upgrade karo. Legend bano.* 👑
