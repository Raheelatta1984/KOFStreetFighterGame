# HARBOUR KINGS XIV — Sydney Street Brawl

A Street Fighter × King of Fighters XIV inspired browser fighting game set across five iconic Sydney landmarks. Built with **React 19**, **TypeScript**, **Vite 7**, **Tailwind CSS 4**, **HTML5 Canvas 2D**, and procedural **Web Audio**.

## Features
- **Five Sydney stages** with escalating difficulty and dynamic weather/wet-floor reflections:
  1. Bondi Beach (Golden Hour Promenade)
  2. Chinatown Haymarket (Dixon Street Neon Gate)
  3. Darling Harbour (Twilight Boardwalk)
  4. Circular Quay (Sydney Opera House & Harbour Bridge)
  5. Barangaroo Apex (Final Boss Sky-Helipad)
- **Endless harder loops** after defeating Shogun Syd on Barangaroo Apex.
- **Five fighters**: Jax, Maya, Tao, Kane, and Shogun Syd — each with unique silhouettes, stats, normals, crouching/air attacks, directional specials, EX moves, Climax Supers, MAX Mode bursts, and striker assists.
- **Game modes**: Arcade 1v1, KOF-style Team 3v3 relay with striker assists & tag swaps, and Local 2P Versus.
- **Combat depth**: Combo cancel chains, EX cancels, MAX Mode aura, dodge rolls, perfect parries, guard crush, projectile clashes, hitstop, screen shake, KO slow motion, and dynamic camera zoom.
- **Procedural Web Audio**: Stage-unique synth tracks and punchy impact/parry/super/KO sound effects with zero external audio files required.
- **Responsive controls**: Full keyboard bindings for solo & local 2P plus automatic multi-touch arcade controls for phones and tablets.

## Controls

### Solo / Arcade / Team 3v3
| Action | Keyboard |
| --- | --- |
| Move, jump, crouch | `WASD` or Arrow keys |
| Light attack | `J` or `Z` |
| Heavy attack | `K` or `X` |
| Special art | `L` or `C` (combine with `↓` or `→`) |
| EX Special | `Heavy + Special` (25% meter, or auto in MAX Mode) |
| Climax Super | `U`, `V`, or `Space` |
| Quick power recharge | Hold `Y` (fills meter rapidly while grounded) |
| One-button Power Combo | `N` (Climax Super at 100% meter, or MAX Super while MAX is active) |
| MAX button | Tap `B` (or tap touch MAX) for the previous Super action; hold for 0.6 seconds to charge to 100%, then release to activate MAX Mode (50% meter) |
| Dodge roll | `Shift` |
| Guard / parry | Hold Back or `I` |
| Striker assist / tag | `E` or `O` (`↓ + Assist` to tag) |
| Pause | `Esc` or `P` |
| Mute | `M` |

On touch, use separate **CHARGE** (hold to refill meter) and **POWER** (one-button Super) buttons. Pause (`Esc`/`P`) to open **Fight Modifiers**: half rival health, co-op second player (arrows + numpad), infinite MAX, three-shot power volleys, and directional power throws (use movement directions while firing).

### Local 2P Versus
- **P1:** `WASD`, `F` light, `G` heavy, `H` special, `R` super, `Left Shift` roll, `Q` guard, `T` assist.
- **P2:** Arrow keys, `1` light, `2` heavy, `3` special, `0` super, `Right Shift` roll, `/` guard, `Enter` assist.

## Development & Build
```bash
npm install
npm run dev
```

Production verification:
```bash
npx tsc --noEmit
npm run build
npm run preview
```

The Vite single-file build writes `dist/index.html` with inlined JS/CSS and copies `public/images/` into `dist/images/`.

## Deployment
- **Vercel**: Pre-configured via `vercel.json` (SPA rewrites, security headers, immutable caching for `/images/*`).
- **Render**: Pre-configured via `render.yaml` static blueprint.
- **CI**: GitHub Actions workflow in `.github/workflows/ci.yml` verifies TypeScript, production build, and all ten required JPG assets.
