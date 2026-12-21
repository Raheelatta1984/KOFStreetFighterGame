export type FighterId = 'jax' | 'maya' | 'tao' | 'kane' | 'shogun';

export type StageId =
  | 'bondi-beach'
  | 'chinatown-haymarket'
  | 'darling-harbour'
  | 'circular-quay'
  | 'barangaroo-apex';

export type GameMode = 'arcade' | 'team' | 'versus';

export type Difficulty = 'easy' | 'normal' | 'hard' | 'king';

export type ScreenState =
  | 'select'
  | 'vs'
  | 'playing'
  | 'paused'
  | 'stageClear'
  | 'victory'
  | 'continue';

export type RoundPhase =
  | 'intro'
  | 'fight'
  | 'ko'
  | 'timeOver'
  | 'roundOver'
  | 'teamSwap';

export type AttackHeight = 'high' | 'mid' | 'low';

export type MoveKind =
  | 'normal'
  | 'special'
  | 'ex'
  | 'super'
  | 'max'
  | 'assist';

export type FighterAction =
  | 'idle'
  | 'maxCharge'
  | 'recharge'
  | 'walkF'
  | 'walkB'
  | 'crouch'
  | 'jump'
  | 'rollF'
  | 'rollB'
  | 'block'
  | 'crouchBlock'
  | 'parry'
  | 'hitstun'
  | 'blockstun'
  | 'knockdown'
  | 'wakeup'
  | 'dizzy'
  | 'attack'
  | 'intro'
  | 'victory'
  | 'ko';

export const WORLD_WIDTH = 1280;
export const WORLD_HEIGHT = 720;
export const GROUND_Y = 594;
export const STAGE_LEFT = 76;
export const STAGE_RIGHT = 1204;
export const FIXED_DT = 1 / 60;
export const GRAVITY = 2150;
export const MAX_METER = 100;
export const MAX_GUARD = 100;
export const ROUND_TIME = 99;
export const MAX_MODE_DURATION = 480; // 8 seconds @ 60Hz
export const MAX_CHARGE_FRAMES = 36; // 0.6 seconds @ 60Hz
export const ASSIST_COOLDOWN = 300; // 5 seconds @ 60Hz
export const TAG_COOLDOWN = 360; // 6 seconds @ 60Hz

export interface HitboxDef {
  offsetX: number;
  offsetY: number; // relative to fighter feet (negative = upward)
  width: number;
  height: number;
}

export interface ProjectileDef {
  speedX: number;
  speedY?: number;
  width: number;
  height: number;
  offsetX: number;
  offsetY: number;
  color: string;
  secondaryColor: string;
  style: 'wave' | 'orb' | 'dragon' | 'shockwave' | 'slash';
  hits: number;
  life: number;
  groundHug?: boolean;
  pierce?: boolean;
}

export interface MoveDef {
  id: string;
  name: string;
  kind: MoveKind;
  pose: string;
  startup: number;
  active: number;
  recovery: number;
  multiHitFrames?: number[]; // extra active frame starts relative to move frame
  damage: number;
  chipDamage: number;
  guardDamage: number;
  meterGain: number;
  meterCost: number;
  hitstun: number;
  blockstun: number;
  hitstop: number;
  knockbackX: number;
  knockbackY: number;
  launch?: boolean;
  knockdown?: boolean;
  sweep?: boolean;
  height: AttackHeight;
  hitbox: HitboxDef;
  selfVelX?: number;
  selfVelY?: number;
  selfVelFrame?: number;
  selfStopFrame?: number;
  invulnFrames?: [number, number];
  armorFrames?: [number, number];
  teleportBehind?: boolean;
  projectile?: ProjectileDef;
  projectileFrame?: number;
  superFreeze?: number;
  fxColor: string;
  fxStyle?: 'punch' | 'kick' | 'slash' | 'burst' | 'wave' | 'uppercut' | 'slam' | 'flurry';
}

export interface FighterPalette {
  skin: string;
  skinShadow: string;
  hair: string;
  primary: string;
  primaryDark: string;
  secondary: string;
  accent: string;
  energy: string;
  energyGlow: string;
  pants: string;
  boots: string;
  headband?: string;
  capeOrSash?: string;
  blade?: string;
  outfitStyle: 'brawler' | 'cyber' | 'monk' | 'titan' | 'shogun';
}

export interface FighterDef {
  id: FighterId;
  name: string;
  title: string;
  origin: string;
  archetype: string;
  portrait: string;
  height: number;
  width: number;
  maxHp: number;
  walkForward: number;
  walkBackward: number;
  jumpVel: number;
  airSpeed: number;
  powerRating: number;
  speedRating: number;
  defenseRating: number;
  palette: FighterPalette;
  specialNames: {
    s1: string;
    s2: string;
    s3: string;
    super: string;
  };
  quotes: {
    intro: string;
    win: string;
  };
  moves: Record<string, MoveDef>;
}

export interface StageDef {
  id: StageId;
  index: number;
  name: string;
  subtitle: string;
  location: string;
  image: string;
  bossStage?: boolean;
  musicBpm: number;
  musicKey: number; // MIDI root note
  ambientTint: string;
  rimColor: string;
  reflectionAlpha: number;
  skyTop: string;
  skyBottom: string;
  floorTop: string;
  floorBottom: string;
  weather: 'surfMist' | 'lanternRain' | 'harbourSpark' | 'quayDrizzle' | 'apexStorm';
  opponentId: FighterId;
  accentColor: string;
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
  max: boolean;
  recharge: boolean;
  power: boolean;
  roll: boolean;
  guard: boolean;
  assist: boolean;
}

export interface EdgePresses {
  light: number;
  heavy: number;
  special: number;
  super: number;
  max: number;
  roll: number;
  guard: number;
  assist: number;
  up: number;
  left: number;
  right: number;
}

export interface Afterimage {
  x: number;
  y: number;
  facing: 1 | -1;
  pose: string;
  moveFrame: number;
  alpha: number;
  color: string;
}

export interface FighterState {
  slot: 0 | 1; // 0 = P1, 1 = P2
  def: FighterDef;
  x: number;
  y: number;
  vx: number;
  vy: number;
  facing: 1 | -1;
  hp: number;
  maxHp: number;
  displayHp: number; // delayed trailing damage bar
  guard: number;
  meter: number;
  action: FighterAction;
  actionFrame: number;
  move: MoveDef | null;
  moveHitCount: number;
  moveConnected: boolean;
  moveBlocked: boolean;
  hitstop: number;
  stunTimer: number;
  dizzyTimer: number;
  knockdownTimer: number;
  invulnTimer: number;
  flashTimer: number;
  parryWindow: number;
  parrySuccessTimer: number;
  maxModeTimer: number;
  maxModeActive: boolean;
  maxCharging: boolean;
  maxChargeFrames: number;
  comboCount: number;
  comboTimer: number;
  comboDamage: number;
  comboScaling: number;
  maxComboRound: number;
  parryCountRound: number;
  juggleHits: number;
  lastMoveWasFinisher: boolean;
  airJumpsLeft: number;
  rollbackQueued: boolean;
  projectileFired: boolean;
  teleported: boolean;
  hitFlashColor: string;
  afterimages: Afterimage[];
  assistCooldown: number;
  tagCooldown: number;
  team: FighterId[];
  teamIndex: number;
  teamHp: number[];
  eliminated: boolean[];
  roundsWon: number;
  score: number;
  isCpu: boolean;
  prevInput: InputState;
  buffer: EdgePresses;
  backHoldFrames: number;
  aiTimer: number;
  aiState: {
    intent: 'approach' | 'retreat' | 'pressure' | 'block' | 'antiAir' | 'zone' | 'wait';
    timer: number;
    wantJump: boolean;
    wantCrouch: boolean;
    wantSpecial: boolean;
    wantLight: boolean;
    wantHeavy: boolean;
    wantRoll: boolean;
    wantGuard: boolean;
    wantSuper: boolean;
    wantMax: boolean;
    wantAssist: boolean;
  };
}

export interface ActiveProjectile {
  id: number;
  ownerSlot: 0 | 1;
  x: number;
  y: number;
  vx: number;
  vy: number;
  facing: 1 | -1;
  width: number;
  height: number;
  color: string;
  secondaryColor: string;
  style: ProjectileDef['style'];
  damage: number;
  chipDamage: number;
  guardDamage: number;
  hitstun: number;
  blockstun: number;
  hitstop: number;
  knockbackX: number;
  knockbackY: number;
  launch: boolean;
  knockdown: boolean;
  hitsLeft: number;
  life: number;
  maxLife: number;
  pierce: boolean;
  hitCooldown: number;
  isEx: boolean;
}

export interface StrikerEntity {
  slot: 0 | 1;
  def: FighterDef;
  x: number;
  y: number;
  vx: number;
  vy: number;
  facing: 1 | -1;
  phase: 'enter' | 'attack' | 'exit';
  timer: number;
  hitDone: boolean;
  move: MoveDef;
}

export interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  color: string;
  alpha: number;
  life: number;
  maxLife: number;
  gravity?: number;
  kind: 'spark' | 'ring' | 'dust' | 'shard' | 'ember' | 'slashLine' | 'star' | 'text';
  angle?: number;
  text?: string;
}

export interface SuperCutIn {
  active: boolean;
  slot: 0 | 1;
  fighterId: FighterId;
  portrait: string;
  name: string;
  moveName: string;
  color: string;
  timer: number;
  maxTimer: number;
  isMax: boolean;
}

export interface StageClearBreakdown {
  stageName: string;
  stageNumber: number;
  loopNumber: number;
  baseWin: number;
  timeBonus: number;
  healthBonus: number;
  perfectBonus: number;
  comboBonus: number;
  parryBonus: number;
  finisherBonus: number;
  multiplier: number;
  stageTotal: number;
  totalScore: number;
  newHighScore: boolean;
}

export interface FighterHudSnapshot {
  id: FighterId;
  name: string;
  title: string;
  portrait: string;
  hp: number;
  maxHp: number;
  displayHp: number;
  guard: number;
  meter: number;
  maxModeActive: boolean;
  maxModeRatio: number;
  comboCount: number;
  comboDamage: number;
  roundsWon: number;
  score: number;
  team: { id: FighterId; portrait: string; hpRatio: number; eliminated: boolean; active: boolean }[];
  assistReady: boolean;
  assistCooldownRatio: number;
  tagReady: boolean;
  isCpu: boolean;
  accentColor: string;
  specialNames: FighterDef['specialNames'];
  dizzy: boolean;
}

export interface GameOptions {
  halfOpponentHealth: boolean;
  coOpPlayer: boolean;
  infiniteMax: boolean;
  multiPowerThrows: boolean;
  directionalPowerThrows: boolean;
}

export interface HudSnapshot {
  screen: ScreenState;
  mode: GameMode;
  difficulty: Difficulty;
  stage: StageDef;
  stageIndex: number;
  loopNumber: number;
  roundNumber: number;
  phase: RoundPhase;
  timer: number;
  bannerText: string;
  bannerSubtext: string;
  bannerAccent: string;
  highScore: number;
  muted: boolean;
  superCutIn: SuperCutIn | null;
  p1: FighterHudSnapshot;
  p2: FighterHudSnapshot;
  breakdown: StageClearBreakdown | null;
  winnerSlot: 0 | 1 | null;
  winReason: string;
  continueCountdown: number;
  callouts: { slot: 0 | 1; label: string; color: string; id: number }[];
}
