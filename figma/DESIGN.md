# Figma UI Spec — Apex Velocity Racing

> Is session me Figma connector ne team access par `Invalid scope` error diya, isliye
> actual Figma file edit nahi ho payi. Ye spec usi design system ka hai jis par game UI
> build hua hai. Figma reconnect + file link mile to in frames ko 1:1 match kar denge.

## Design Tokens (`figma/design-tokens.json` me bhi)
- **Background:** `#070812` → `#0d1024` gradient, neon glows (pink top-left, cyan top-right)
- **Primary gradient (buttons/accents):** `#ff2e63 → #ff9f1c`
- **Secondary (cyan):** `#00c6ff → #7c5cff`
- **Gold (rewards):** `#ffd23f` · **Green (owned/success):** `#2ee66b`
- **Cards:** `#12162e → #171c3d`, border `rgba(255,255,255,.09)`, radius 18–24px
- **Fonts:** Orbitron (headings/numbers) + Inter (body)
- **Shell:** mobile-first app — top currency bar (🪙 coins · 💎 gems · Lv), bottom pill nav

## Frames (screens)
1. **01 Login** — hero car canvas, logo, badges (250 Tracks / 32 Cars), Email+Password form, Google button, Guest, demo box
2. **02 Home** — next-race hero card, XP level ring card, current-car card, 5 stat tiles, 8-item quick menu, my-cars grid, rewarded-ad card
3. **03 Garage** — class filter chips (D/C/B/A/S/SS/HYPER), search, owned/locked filter, car cards (canvas side-profile, stats, price, Select/Buy)
4. **04 Garage Detail** — big car preview, 5 stat bars, 🔧 upgrades list (Engine/Tyres/Suspension/Nitro/Brakes ×5 levels), spec table
5. **05 Customize** — sticky preview + tabs: Paint (18 swatches) · Finish · Body Kit · Spoiler · Rims · Neon
6. **06 Shop** — tabs Upgrades / Cars / Style & Parts / Gems packs + Rewarded Ad card; banner ad placement bottom
7. **07 Tracks** — search + league/status filters + biome tabs, 250 track cards (gradient biome header, stars, lock state)
8. **08 Pre-Race** — track hero, mini-map canvas, car picker strip, Start Race CTA
9. **09 Race HUD** — pseudo-3D canvas, position/time/distance chips, nitro bar, progress bar, speedometer, countdown, touch controls, pause & finish modals
10. **10 Leaderboard** — Worldwide/India/Friends tabs, podium ranks, player highlight row
11. **11 Profile** — avatar (color picker), name/country edit, level Xp bar, quick stats, logout/reset
12. **12 Stats** — stat tiles, performance bars, 12 achievements, recent races list

## Components
`PrimaryButton` (pink-orange gradient) · `CyanButton` · `GhostButton` · `AdButton` (amber) ·
`CurrencyChip` · `StatBar` · `CarCard` · `TrackCard` · `UpgradeRow` (pips 0–4) · `Pill` · `ModalCard`
