/* ══════════════════════════════════════════════════════════════════
   APEX VELOCITY RACING — central config
   Package id : com.kptyagi.carracing
   1) Firebase : apne keys firebase-config.js me daalo (docs/FIREBASE_ADMOB_SETUP.md)
   2) AdMob    : apne ad unit IDs yahan daalo. Tab tak demo ads chalenge.
   ══════════════════════════════════════════════════════════════════ */
window.AVR_CONFIG = {
  appName: "Apex Velocity Racing",
  packageId: "com.kptyagi.carracing",
  version: "1.0.0",

  /* AdMob (Capacitor Android build me @capacitor-community/admob se real ads).
     Demo mode = true ho to simulated ads dikhenge (game fully testable rehta hai). */
  admob: {
    demoMode: true,
    bannerId:       "ca-app-pub-XXXXXXXXXXXXXXXX/1111111111", // ← apna banner unit ID
    interstitialId: "ca-app-pub-XXXXXXXXXXXXXXXX/2222222222", // ← race ke baad wala
    rewardedId:     "ca-app-pub-XXXXXXXXXXXXXXXX/3333333333", // ← reward wala
    bannerText: "🚀 Turbo Fuel X — Your ad here (AdMob banner placement)"
  }
};

/* Firebase web config — REPLACE_ME hata ke apne project ke keys daalo to
   real Email/Password + Google login aur Firestore leaderboard/sync ON ho jayega.
   Keys nahi hain to game local demo-backend (localStorage) se chalega — same features. */
window.FIREBASE_CONFIG = {
  apiKey: "REPLACE_ME",
  authDomain: "REPLACE_ME.firebaseapp.com",
  projectId: "REPLACE_ME",
  storageBucket: "REPLACE_ME.appspot.com",
  messagingSenderId: "000000000000",
  appId: "1:000000000000:web:REPLACE_ME"
};
