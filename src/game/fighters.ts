import type { FighterDef, FighterId } from './types';

const fd = (startup: number, active: number, recovery: number, damage: number, range: number, height: number, pushback: number, hitstun: number, blockstun: number, chip: number, meterGain: number, knockdown = false, projectile = false) => ({
  startup, active, recovery, damage, range, height, pushback, hitstun, blockstun, chip, meterGain, knockdown, projectile,
});

export const FIGHTERS: Record<FighterId, FighterDef> = {
  jax: {
    id: 'jax',
    name: 'JAX',
    title: 'The Bondi Brawler',
    portrait: '/images/portraits/jax.jpg',
    palette: { skin: '#c98a5e', hair: '#1a1a1a', top: '#e63b2e', bottom: '#16213e', accent: '#ffd166', glow: '#ff6b35' },
    speed: 4.6, jumpPower: 15.5, weight: 1.0,
    light: fd(6, 4, 10, 45, 78, 40, 6, 14, 10, 5, 8),
    heavy: fd(12, 5, 18, 90, 92, 46, 12, 22, 16, 10, 14),
    crouchLight: fd(7, 4, 12, 40, 72, 26, 5, 13, 9, 4, 7),
    airAttack: fd(8, 8, 14, 70, 80, 44, 8, 18, 13, 8, 10),
    specials: [
      { id: 'jax-fireball', name: 'Harbour Flame', input: '→→ + Special', description: 'Hurls a burning flame projectile.', cost: 25, kind: 'projectile', data: fd(14, 6, 22, 80, 520, 44, 10, 20, 14, 8, 12, false, true) },
      { id: 'jax-upper', name: 'Bondi Rising', input: '↑ + Special', description: 'Rising uppercut with invincibility.', cost: 25, kind: 'uppercut', data: fd(5, 8, 24, 110, 84, 70, 14, 26, 18, 12, 16) },
      { id: 'jax-dash', name: 'Surf Dash', input: '←← + Special', description: 'Low rushing shoulder tackle.', cost: 25, kind: 'dash', data: fd(8, 10, 20, 85, 110, 40, 16, 20, 14, 8, 12) },
    ],
    super: { name: 'TIDAL CRUSH', cost: 100, kind: 'cinematic', data: fd(10, 14, 30, 220, 130, 60, 20, 40, 24, 20, 20) },
    maxMode: { name: 'Tidal Fury', bonus: 1.35 },
    bio: 'Surf lifesaver turned street king. Jax rides the Bondi break with every punch.',
    style: 'Rushdown / Shoto',
  },
  maya: {
    id: 'maya',
    name: 'MAYA',
    title: 'Haymarket Hurricane',
    portrait: '/images/portraits/maya.jpg',
    palette: { skin: '#8d5a3b', hair: '#0f0f0f', top: '#7b2ff7', bottom: '#1b1b2f', accent: '#f72f9e', glow: '#c77dff' },
    speed: 5.4, jumpPower: 16.5, weight: 0.9,
    light: fd(5, 3, 8, 40, 74, 38, 5, 12, 9, 4, 8),
    heavy: fd(10, 5, 16, 85, 88, 44, 11, 20, 15, 9, 13),
    crouchLight: fd(6, 3, 10, 38, 70, 24, 4, 12, 8, 4, 7),
    airAttack: fd(6, 10, 12, 65, 76, 42, 7, 16, 12, 7, 10),
    specials: [
      { id: 'maya-fireball', name: 'Neon Bolt', input: '→→ + Special', description: 'Fast neon energy bolt.', cost: 25, kind: 'projectile', data: fd(11, 6, 18, 70, 520, 42, 8, 18, 12, 7, 11, false, true) },
      { id: 'maya-upper', name: 'Lantern Rise', input: '↑ + Special', description: 'Spinning rising kick.', cost: 25, kind: 'uppercut', data: fd(4, 7, 20, 100, 80, 66, 12, 24, 16, 10, 15) },
      { id: 'maya-dash', name: 'Market Slip', input: '←← + Special', description: 'Sliding low kick.', cost: 25, kind: 'dash', data: fd(7, 9, 18, 75, 104, 36, 14, 18, 13, 7, 11) },
    ],
    super: { name: 'NEON TEMPEST', cost: 100, kind: 'projectile', data: fd(12, 8, 26, 200, 560, 48, 16, 38, 22, 18, 20, false, true) },
    maxMode: { name: 'Neon Overdrive', bonus: 1.3 },
    bio: 'Chinatown courier who fights at full sprint. Maya leaves neon trails in her wake.',
    style: 'Speed / Zoner',
  },
  tao: {
    id: 'tao',
    name: 'TAO',
    title: 'Darling Dock Master',
    portrait: '/images/portraits/tao.jpg',
    palette: { skin: '#e8b08a', hair: '#2b2b2b', top: '#0ea5a4', bottom: '#0b2a4a', accent: '#ffd166', glow: '#2dd4bf' },
    speed: 4.2, jumpPower: 14.5, weight: 1.1,
    light: fd(7, 4, 11, 50, 80, 40, 7, 15, 10, 5, 9),
    heavy: fd(13, 5, 20, 100, 96, 48, 14, 24, 17, 11, 15),
    crouchLight: fd(8, 4, 13, 45, 74, 26, 6, 14, 10, 5, 8),
    airAttack: fd(9, 8, 15, 75, 82, 44, 9, 19, 13, 8, 11),
    specials: [
      { id: 'tao-fireball', name: 'Dock Wave', input: '→→ + Special', description: 'Slow harbour wave projectile.', cost: 25, kind: 'projectile', data: fd(16, 6, 24, 90, 520, 46, 12, 22, 15, 9, 13, false, true) },
      { id: 'tao-upper', name: 'Crane Palm', input: '↑ + Special', description: 'Palm strike rising uppercut.', cost: 25, kind: 'uppercut', data: fd(6, 8, 26, 115, 86, 68, 15, 27, 19, 12, 17) },
      { id: 'tao-dash', name: 'Tide Rush', input: '←← + Special', description: 'Charging shoulder rush.', cost: 25, kind: 'dash', data: fd(9, 11, 22, 95, 114, 42, 18, 22, 15, 9, 13) },
    ],
    super: { name: 'DRAGON OF THE DOCKS', cost: 100, kind: 'cinematic', data: fd(11, 14, 32, 230, 134, 62, 22, 42, 25, 22, 22) },
    maxMode: { name: 'Dragon Flow', bonus: 1.4 },
    bio: 'Harbour master who channels the tide. Tao moves like water and hits like a wave.',
    style: 'Grappler / Power',
  },
  kane: {
    id: 'kane',
    name: 'KANE',
    title: 'Quay Shadow',
    portrait: '/images/portraits/kane.jpg',
    palette: { skin: '#d9a066', hair: '#f5f5f5', top: '#1e293b', bottom: '#0f172a', accent: '#38bdf8', glow: '#7dd3fc' },
    speed: 5.0, jumpPower: 16.0, weight: 0.95,
    light: fd(5, 4, 9, 42, 76, 38, 5, 13, 9, 4, 8),
    heavy: fd(11, 5, 17, 88, 90, 44, 12, 21, 15, 9, 13),
    crouchLight: fd(6, 4, 11, 40, 72, 24, 5, 13, 9, 4, 7),
    airAttack: fd(7, 9, 13, 68, 78, 42, 8, 17, 12, 7, 10),
    specials: [
      { id: 'kane-fireball', name: 'Bridge Bolt', input: '→→ + Special', description: 'Piercing bridge-energy shot.', cost: 25, kind: 'projectile', data: fd(12, 6, 20, 75, 520, 42, 9, 19, 13, 7, 11, false, true) },
      { id: 'kane-upper', name: 'Opera Flash', input: '↑ + Special', description: 'Flash uppercut strike.', cost: 25, kind: 'uppercut', data: fd(4, 8, 22, 105, 82, 66, 13, 25, 17, 11, 16) },
      { id: 'kane-dash', name: 'Quay Sprint', input: '←← + Special', description: 'Blinding sprint strike.', cost: 25, kind: 'dash', data: fd(6, 10, 19, 80, 108, 38, 15, 19, 13, 7, 12) },
    ],
    super: { name: 'BRIDGE OF LIGHT', cost: 100, kind: 'cinematic', data: fd(9, 14, 30, 215, 128, 58, 20, 40, 24, 20, 20) },
    maxMode: { name: 'Shadow Surge', bonus: 1.32 },
    bio: 'Ex-navy scout of Circular Quay. Kane strikes from the shadows under the Bridge.',
    style: 'Trickster / All-round',
  },
  shogun: {
    id: 'shogun',
    name: 'SHOGUN SYD',
    title: 'Barangaroo Apex',
    portrait: '/images/portraits/shogun.jpg',
    palette: { skin: '#b07a4f', hair: '#e11d48', top: '#7f1d1d', bottom: '#111827', accent: '#fbbf24', glow: '#f59e0b' },
    speed: 4.8, jumpPower: 15.0, weight: 1.05,
    light: fd(6, 4, 10, 48, 80, 42, 6, 15, 10, 5, 9),
    heavy: fd(12, 5, 19, 95, 94, 48, 13, 23, 16, 10, 14),
    crouchLight: fd(7, 4, 12, 42, 74, 26, 5, 14, 10, 5, 8),
    airAttack: fd(8, 9, 14, 72, 82, 44, 9, 19, 13, 8, 11),
    specials: [
      { id: 'shogun-fireball', name: 'Apex Orb', input: '→→ + Special', description: 'Massive apex energy orb.', cost: 25, kind: 'projectile', data: fd(15, 6, 24, 95, 520, 48, 12, 23, 16, 10, 14, false, true) },
      { id: 'shogun-upper', name: 'Rooftop Rise', input: '↑ + Special', description: 'Devastating rising slash.', cost: 25, kind: 'uppercut', data: fd(5, 9, 26, 120, 88, 72, 16, 28, 20, 13, 18) },
      { id: 'shogun-dash', name: 'Apex Charge', input: '←← + Special', description: 'Armoured charging tackle.', cost: 25, kind: 'dash', data: fd(8, 12, 24, 100, 118, 44, 20, 24, 16, 10, 14) },
    ],
    super: { name: 'APEX DOMINION', cost: 100, kind: 'cinematic', data: fd(10, 16, 34, 250, 140, 66, 24, 45, 26, 24, 24) },
    maxMode: { name: 'Dominion', bonus: 1.45 },
    bio: 'Rooftop warlord of Barangaroo. Shogun Syd rules the skyline with iron discipline.',
    style: 'Boss / Power',
  },
};

export const FIGHTER_LIST: FighterDef[] = [FIGHTERS.jax, FIGHTERS.maya, FIGHTERS.tao, FIGHTERS.kane, FIGHTERS.shogun];

export function getFighter(id: FighterId): FighterDef {
  return FIGHTERS[id];
}
