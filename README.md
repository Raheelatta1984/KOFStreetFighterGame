# HARBOUR KINGS XIV — Sydney Street Brawl

Street Fighter × King of Fighters XIV inspired browser fighting game set in Sydney. Built with React 19, TypeScript, Vite, Tailwind CSS 4, HTML5 Canvas 2D, and Web Audio.

## Features
- Five Sydney stages: Bondi Beach, Chinatown Haymarket, Darling Harbour, Circular Quay, Barangaroo Apex — with endless harder loops.
- Five fighters: Jax, Maya, Tao, Kane, Shogun Syd.
- Arcade 1v1, KOF-style Team 3v3 relay with striker assists, local 2P Versus.
- Light/heavy normals, crouching and air attacks, specials, EX moves, Climax Supers, MAX Mode, dodge rolls, parries, combo cancels, projectiles, hitstop, screen shake, KO slow motion, wet-floor reflections.
- Escalating CPU AI, score bonuses, combo counters, round timers, persistent high score, stage-clear breakdowns.
- Keyboard + automatic multi-touch controls. Procedural Web Audio music/SFX — no audio files.

## Run
```bash
npm install
npm run dev
```

## Build
```bash
npx tsc --noEmit
npm run build
npm run preview
```

## Controls
| Action | Solo / Arcade / Team |
| --- | --- |
| Move, jump, crouch | WASD or Arrow keys |
| Light / Heavy | J or Z / K or X |
| Special (combine with direction) | L or C |
| Climax Super | U, V, or Space |
| MAX Mode burst | Down + Super |
| Dodge roll | Shift |
| Guard / parry | Hold back or I |
| Striker assist / tag | E or O |
| Pause / Mute | Esc or P / M |

**2P Versus:** P1 WASD + F/G/H/R, Left-Shift roll, Q guard, T assist. P2 Arrows + 1/2/3/0, Right-Shift roll, / guard, Enter assist.

Touch controls appear automatically on touch devices; toggle with the 🎮 button.

## Deploy
Vercel (`vercel.json`) and Render (`render.yaml`) are preconfigured. No env vars needed.

## Artwork
Stage/portrait JPGs live in `public/images/stages/` and `public/images/portraits/`. The renderer falls back to a gradient + landmark silhouette while images load.
