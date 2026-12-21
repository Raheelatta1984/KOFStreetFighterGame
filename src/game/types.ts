// Shared types, world constants, HUD contracts for HARBOUR KINGS XIV

export const WORLD_W = 1280;
export const WORLD_H = 720;
export const GROUND_Y = 600;
export const MIN_X = 80;
export const MAX_X = 1200;

export type FighterId = 'jax' | 'maya' | 'tao' | 'kane' | 'shogun';
export type GameMode = 'arcade' | 'team' | 'versus';
export type Difficulty = 'easy' | 'normal' | 'hard' | 'insane';

export interface Palette {
  skin: string;
  hair: string;
  top: string;
  bottom: string;
  accent: string;
  glow: string;
}

export interface FrameData {
  startup: number;
  active: number;
  recovery: number;
  damage: number;
  range: number;
  height: number;
  pushback: number;
  hitstun: number;
  blockstun: number;
  chip: number;
  meterGain: number;
  knockdown?: boolean;
  projectile?: boolean;
}

export interface SpecialDef {
  id: string;
  name: string;
  input: string;
  description: string;
  cost: number;
  data: FrameData;
  kind: 'strike' | 'projectile' | 'dash' | 'uppercut' | 'grab';
}

export interface FighterDef {
  id: FighterId;
  name: string;
  title: string;
  portrait: string;
  palette: Palette;
  speed: number;
  jumpPower: number;
  weight: number;
  light: FrameData;
  heavy: FrameData;
  crouchLight: FrameData;
  airAttack: FrameData;
  specials: SpecialDef[];
  super: { name: string; cost: number; data: FrameData; kind: 'strike' | 'projectile' | 'cinematic' };
  maxMode: { name: string; bonus: number };
  bio: string;
  style: string;
}

export interface StageDef {
  id: string;
  name: string;
  subtitle: string;
  image: string;
  skyTop: string;
  skyMid: string;
  skyBot: string;
  ground: string;
  groundDark: string;
  accent: string;
  weather: 'clear' | 'rain' | 'dusk' | 'night' | 'storm';
  wetFloor: boolean;
  music: number; // scale root index
  difficulty: number; // 1..5
  landmark: string;
}

export interface InputState {
  left: boolean;
  right: boolean;
  up: boolean;
  down: boolean;
  light: boolean;
  heavy: boolean;
  special: boolean;
  super: boolean;
  roll: boolean;
  guard: boolean;
  assist: boolean;
  pause: boolean;
}

export const emptyInput = (): InputState => ({
  left: false, right: false, up: false, down: false,
  light: false, heavy: false, special: false, super: false,
  roll: false, guard: false, assist: false, pause: false,
});

export interface HudFighter {
  name: string;
  title: string;
  hp: number;
  maxHp: number;
  meter: number;
  maxMode: boolean;
  guard: number;
  portrait: string;
  palette: Palette;
  isTeam: boolean;
  teamHp: number[];
  activeIndex: number;
}

export interface HudState {
  p1: HudFighter;
  p2: HudFighter;
  timer: number;
  round: number;
  score: number;
  combo: number;
  comboSide: 1 | 2 | 0;
  message: string;
  messageSub: string;
  phase: string;
  stageName: string;
  loop: number;
}

export interface MatchConfig {
  mode: GameMode;
  difficulty: Difficulty;
  p1Fighter: FighterId;
  p2Fighter: FighterId;
  p1Team: FighterId[];
  p2Team: FighterId[];
  stageIndex: number;
  loop: number;
  score: number;
}

export interface StageClearBreakdown {
  stageName: string;
  timeBonus: number;
  healthBonus: number;
  comboBonus: number;
  perfectBonus: number;
  total: number;
  score: number;
  loop: number;
}
