# Firebase + AdMob + Android Setup — Apex Velocity Racing

Package ID: `com.kptyagi.carracing` · App naam: **Apex Velocity Racing**

Game abhi **local demo-backend** (browser `localStorage`) par fully chalta hai —
Email/Password, Google (demo picker), Guest, saara save/leaderboard same features ke saath.
Real Firebase keys lagate hi wahi code **asli cloud** par switch ho jata hai (koi code change nahi).

---

## 1) Firebase (Login + Data Store + Worldwide Leaderboard)

1. [console.firebase.google.com](https://console.firebase.google.com) → **Add project** → naam `apex-velocity-racing`.
2. Project → **Authentication** → Sign-in method:
   - **Email/Password** → Enable
   - **Google** → Enable (support email chuno)
3. **Firestore Database** → Create database (production mode) .
4. Project Settings → **Your apps → Web (</>)** → app register karo, `com.kptyagi.carracing` naam se nahi —
   web app ke liye naam bebas hai; Android app ke liye step 3 dekho.
5. Jo `firebaseConfig` milega use `js/config.js` me `window.FIREBASE_CONFIG` me paste karo
   (`REPLACE_ME` hata ke). Bas — auto-detect ho jayega:
   - Email/Password login/sign-up → `authLogin/authRegister` Firebase use karega, local fallback rahega.
   - Google button → asli Google popup (`signInWithPopup`).
   - Har save par Firestore `users/{uid}` + `leaderboard/{uid}` sync hoga.
6. Rules deploy karo: repo root me `firestore.rules` diya hai:
   ```bash
   npm i -g firebase-tools
   firebase login
   firebase deploy --only firestore:rules
   ```
   Rules: user sirf apna doc likh sakta hai; leaderboard sab padh sakte hain, entry sirf owner likhta hai.

### Leaderboard data model (`leaderboard/{uid}`)
```json
{ "name": "Kunal Tyagi", "country": "India", "score": 15240, "xp": 8200, "level": 14, "wins": 37, "updatedAt": 1735... }
```
Score = XP + wins×1200 + races×40 (game me already calculate hota hai).

---

## 2) AdMob (Ads Integration)

`js/config.js` → `AVR_CONFIG.admob`:
```js
admob: {
  demoMode: true,                       // ← real IDs lagane par false-default demo chalega hi nahi; IDs daalo
  bannerId: "ca-app-pub-XXXX/1111111111",
  interstitialId: "ca-app-pub-XXXX/2222222222",
  rewardedId: "ca-app-pub-XXXX/3333333333",
}
```
- **Demo mode me** interstitial (race ke baad, 3s skip), rewarded (free coins/gems, race rewards double) aur banner — teeno simulated dikhte hain, game testable rehta hai.
- **Android (real ads)** ke liye Capacitor build me `@capacitor-community/admob` plugin lagao aur `AdService` (`js/services.js`) ke 3 methods ko plugin calls se jodo — UI/placements already ready hain:
  - Banner → bottom par (`#adBanner`)
  - Interstitial → race finish → Next Track
  - Rewarded → Shop "Free Coins", race finish "Double Rewards 2×"

---

## 3) Android App (package: com.kptyagi.carracing)

```bash
npm install
npx cap add android        # capacitor.config.json me appId pehle se set hai
npx cap sync
npx cap open android       # Android Studio me build/sign → AAB Play Store ke liye
```
- Firebase Android app: Firebase console → Add app → Android → package `com.kptyagi.carracing` → `google-services.json` ko `android/app/` me rakho, fir `cap sync`.
- Web hosting chahiye to: `firebase deploy --only hosting` (firebase.json ready hai).

---

## 4) Figma

Figma connector is session me team scope permission (`Invalid scope`) de raha tha, isliye
UI ka poora design spec `figma/DESIGN.md` + `figma/design-tokens.json` me diya hai aur game
usik spec ke hisaab se build hai (dark neon theme, Orbitron headings, bottom-nav app shell).
Figma reconnect karke file share karo to frames ko exact design se match/extract kar denge.
