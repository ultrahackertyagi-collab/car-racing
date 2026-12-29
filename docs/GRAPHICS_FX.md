# Advanced Graphics Systems — Apex Velocity Racing (`js/fx-systems.js`)

Ye game 2D canvas (pseudo-3D) engine hai, isliye har technique ko uske **asal algorithm**
ke saath 2D me adapt kiya gaya hai. Live demos: game ke andar **🛠 FX Lab** page
(Home → FX Lab) me har system ka interactive demo hai.

| Technique | Implementation | Kahan dikhta hai |
|---|---|---|
| **Perlin Noise** | Seeded improved gradient noise + fBm (4 octaves) | Road curves (1D noise over distance), pahadon ki ridge, splat mask, wind gusts |
| **Inverse Kinematics** | Analytic 2-bone solver (law of cosines, reach clamp) | Garage/Customize me 🤖 mechanic arm jo car ko scan karta hai; FX Lab me pointer-follow arm |
| **Splat Mapping** | 128×128 RGB mask (R=moisture/grass, G=low/sand, B=slope/rock) → weighted terrain blend | Race me roadside terrain patches har biome ki palette se |
| **Water Shader** | Layered sine/noise waves + sun-glitter path + foam line; wet-road sheen = moving specular sparkles | Coastal tracks ka samundar; baaki tracks par geeli sadak ki chamak |
| **Poisson Scatter** | Bridson Poisson-disk sampling (min-distance rejection) | Roadside ped/palm/lamp ki placement, night sky ke taare, FX Lab demo |
| **Wind Shader** | Perlin gust function × per-object phase sway; palm/pine/grass bend + lamp flags | Har race me vegetation leherati hai (Coast/Desert me tez hawa) |
| **Atmospheric Scattering** | Exponential fog `1-exp(-density·d)` + horizon haze band + sun halo | Doori par road/gaadiyon ka haze me ghulna (Snow > Desert > Coast > Night/Neon) |
| **PBR Materials** | metallic/roughness material model: env-reflection gradient, roughness-controlled specular band (GGX-style), fresnel rim | Car paints — Gloss / Matte / Metallic / Chrome / Carbon (side + race rear views) |
| **Motion Blur** | Feedback-buffer post-process: offscreen scene + fade composite, amount = speed/nitro se | 115 km/h+ par, nitro par sabse zyada |
| **Color Grading** | Presets (Cinematic/Blockbuster/Cyberpunk/Noir/Vintage): CSS-filter LUT + tint overlay + vignette; biome ke hisaab se auto | Race HUD me **🎨 GRADE** button dabao; FX Lab me sliders ke saath try karo |

## Code map
- `js/fx-systems.js` — saare systems (`window.AVR_FX`): `makePerlin`, `poissonScatter`,
  `generateSplat/sampleSplat/blendSplat`, `solve2Bone/drawRobotArm`,
  `windGust/drawWindPalm/drawWindPine/drawWindGrass`, `drawWater`,
  `fogFactor/applyFog`, `MATERIALS/pbrGradient/drawPbrSphere`, `motionBlurFactor/GRADES/drawGradeOverlay`
- `js/game.js` — race integration (curves, coast water, splat terrain, wet sheen,
  poisson roadside, wind sway, atmosphere overlay, motion-blur + grading post-process)
- `js/car-render.js` — PBR paint gradients (side profile + rear view)
- `js/app.js` — 🤖 IK arm preview (Garage/Customize) + 🛠 FX Lab page (`renderFxLab/startFxLab`)
