import { computeCpuInput } from './ai';
import { soundEngine } from './audio';
import { FIGHTER_IDS, FIGHTER_MAP } from './fighters';
import { STAGES } from './stages';
import {
  ActiveProjectile,
  ASSIST_COOLDOWN,
  Difficulty,
  EdgePresses,
  FighterHudSnapshot,
  FighterId,
  FighterState,
  FIXED_DT,
  GameMode,
  GameOptions,
  GRAVITY,
  GROUND_Y,
  HudSnapshot,
  InputState,
  MAX_GUARD,
  MAX_METER,
  MAX_CHARGE_FRAMES,
  MAX_MODE_DURATION,
  MoveDef,
  Particle,
  ROUND_TIME,
  RoundPhase,
  ScreenState,
  STAGE_LEFT,
  STAGE_RIGHT,
  StageClearBreakdown,
  StageDef,
  StrikerEntity,
  SuperCutIn,
  TAG_COOLDOWN,
} from './types';
import { clamp, lerp, loadHighScore, saveHighScore } from '../utils/helpers';

export const EMPTY_INPUT: InputState = {
  left: false,
  right: false,
  up: false,
  down: false,
  light: false,
  heavy: false,
  special: false,
  super: false,
  max: false,
  recharge: false,
  power: false,
  roll: false,
  guard: false,
  assist: false,
};

function emptyBuffer(): EdgePresses {
  return {
    light: 0,
    heavy: 0,
    special: 0,
    super: 0,
    max: 0,
    roll: 0,
    guard: 0,
    assist: 0,
    up: 0,
    left: 0,
    right: 0,
  };
}

function rectsOverlap(
  ax: number,
  ay: number,
  aw: number,
  ah: number,
  bx: number,
  by: number,
  bw: number,
  bh: number
): boolean {
  return ax < bx + bw && ax + aw > bx && ay < by + bh && ay + ah > by;
}

export interface MatchConfig {
  mode: GameMode;
  difficulty: Difficulty;
  stageIndex: number;
  p1Team: FighterId[];
  p2Team: FighterId[];
}

export class FightingEngine {
  public screen: ScreenState = 'select';
  public mode: GameMode = 'arcade';
  public difficulty: Difficulty = 'normal';
  public stageIndex = 0;
  public loopNumber = 1;
  public roundNumber = 1;
  public phase: RoundPhase = 'intro';
  public phaseTimer = 0;
  public timer = ROUND_TIME;
  public timerAccum = 0;
  public highScore = 0;
  public p1Score = 0;
  public p2Score = 0;
  public perfectRoundWon = false;
  public gameOptions: GameOptions = {
    halfOpponentHealth: false,
    coOpPlayer: false,
    infiniteMax: false,
    multiPowerThrows: false,
    directionalPowerThrows: false,
  };

  public fighters: [FighterState, FighterState];
  public projectiles: ActiveProjectile[] = [];
  public strikers: StrikerEntity[] = [];
  public particles: Particle[] = [];
  public superCutIn: SuperCutIn | null = null;
  public breakdown: StageClearBreakdown | null = null;
  public winnerSlot: 0 | 1 | null = null;
  public winReason = '';
  public continueCountdown = 10;
  public callouts: { slot: 0 | 1; label: string; color: string; id: number }[] = [];

  public bannerText = '';
  public bannerSubtext = '';
  public bannerAccent = '#fbbf24';

  public cameraX = 640;
  public cameraY = 360;
  public cameraZoom = 1.0;
  public shakeTime = 0;
  public shakeMagnitude = 0;
  public flashAlpha = 0;
  public flashColor = '#ffffff';
  public slowMoTimer = 0;
  public frameCount = 0;
  public stageTime = 0;
  public lightningFlash = 0;
  public nextProjId = 1;
  public nextCalloutId = 1;

  public p1TeamConfig: FighterId[] = ['jax', 'maya', 'tao'];
  public p2TeamConfig: FighterId[] = ['kane', 'tao', 'shogun'];

  private p1Input: InputState = { ...EMPTY_INPUT };
  private p2Input: InputState = { ...EMPTY_INPUT };
  private onHudUpdate: (snapshot: HudSnapshot) => void;
  private lastHudEmit = 0;
  private accumulator = 0;

  constructor(onHudUpdate: (snapshot: HudSnapshot) => void) {
    this.onHudUpdate = onHudUpdate;
    this.highScore = loadHighScore();
    this.fighters = [
      this.createFighterState(0, ['jax'], false),
      this.createFighterState(1, ['kane'], true),
    ];
    this.positionForRoundStart();
  }

  public get currentStage(): StageDef {
    return STAGES[this.stageIndex % STAGES.length];
  }

  public setInputs(p1: InputState, p2: InputState): void {
    this.p1Input = p1;
    this.p2Input = p2;
  }

  private createFighterState(slot: 0 | 1, team: FighterId[], isCpu: boolean): FighterState {
    const def = FIGHTER_MAP[team[0]];
    const hpBoost =
      isCpu && this.mode !== 'versus' ? 1 + (this.loopNumber - 1) * 0.14 + (this.stageIndex * 0.03) : 1;
    const maxHp = Math.round(def.maxHp * hpBoost);
    return {
      slot,
      def,
      x: slot === 0 ? 390 : 890,
      y: GROUND_Y,
      vx: 0,
      vy: 0,
      facing: slot === 0 ? 1 : -1,
      hp: maxHp,
      maxHp,
      displayHp: maxHp,
      guard: MAX_GUARD,
      meter: 50,
      action: 'intro',
      actionFrame: 0,
      move: null,
      moveHitCount: 0,
      moveConnected: false,
      moveBlocked: false,
      hitstop: 0,
      stunTimer: 0,
      dizzyTimer: 0,
      knockdownTimer: 0,
      invulnTimer: 0,
      flashTimer: 0,
      parryWindow: 0,
      parrySuccessTimer: 0,
      maxModeTimer: 0,
      maxModeActive: false,
      maxCharging: false,
      maxChargeFrames: 0,
      comboCount: 0,
      comboTimer: 0,
      comboDamage: 0,
      comboScaling: 1,
      maxComboRound: 0,
      parryCountRound: 0,
      juggleHits: 0,
      lastMoveWasFinisher: false,
      airJumpsLeft: 1,
      rollbackQueued: false,
      projectileFired: false,
      teleported: false,
      hitFlashColor: '#ffffff',
      afterimages: [],
      assistCooldown: 0,
      tagCooldown: 0,
      team: [...team],
      teamIndex: 0,
      teamHp: team.map((id) => Math.round(FIGHTER_MAP[id].maxHp * hpBoost)),
      eliminated: team.map(() => false),
      roundsWon: 0,
      score: slot === 0 ? this.p1Score : this.p2Score,
      isCpu,
      prevInput: { ...EMPTY_INPUT },
      buffer: emptyBuffer(),
      backHoldFrames: 0,
      aiTimer: 0,
      aiState: {
        intent: 'wait',
        timer: 20,
        wantJump: false,
        wantCrouch: false,
        wantSpecial: false,
        wantLight: false,
        wantHeavy: false,
        wantRoll: false,
        wantGuard: false,
        wantSuper: false,
        wantMax: false,
        wantAssist: false,
      },
    };
  }

  public startMatch(config: MatchConfig): void {
    soundEngine.unlock();
    this.mode = config.mode;
    this.difficulty = config.difficulty;
    this.stageIndex = clamp(config.stageIndex, 0, STAGES.length - 1);
    this.loopNumber = 1;
    this.p1Score = 0;
    this.p2Score = 0;
    this.perfectRoundWon = false;
    this.breakdown = null;
    this.winnerSlot = null;
    this.p1TeamConfig = [...config.p1Team];
    this.p2TeamConfig =
      config.mode === 'versus'
        ? [...config.p2Team]
        : this.buildCpuTeam(config.stageIndex, config.p1Team[0], config.mode === 'team');

    this.setupStageMatch(true);
    this.screen = 'vs';
    this.phaseTimer = 115; // ~1.9s dramatic VS splash
    soundEngine.startMusic(this.currentStage);
    soundEngine.playUiSelect();
    this.emitHud(true);
  }

  private buildCpuTeam(stageIdx: number, p1Lead: FighterId, isTeam: boolean): FighterId[] {
    const boss = STAGES[stageIdx % STAGES.length].opponentId;
    if (!isTeam) return [boss];
    const pool = FIGHTER_IDS.filter((id) => id !== boss && id !== p1Lead);
    // Rotate pool deterministically by stage
    const a = pool[stageIdx % pool.length] ?? FIGHTER_IDS[0];
    const b = pool[(stageIdx + 1) % pool.length] ?? FIGHTER_IDS[1];
    return [a, b, boss];
  }

  private setupStageMatch(resetScore = false): void {
    if (resetScore) {
      this.p1Score = 0;
      this.p2Score = 0;
    }
    this.roundNumber = 1;
    this.perfectRoundWon = false;
    this.winnerSlot = null;
    this.winReason = '';
    this.projectiles = [];
    this.strikers = [];
    this.particles = [];
    this.callouts = [];
    this.superCutIn = null;
    this.slowMoTimer = 0;

    const p1Team = this.mode === 'team' ? this.p1TeamConfig.slice(0, 3) : [this.p1TeamConfig[0]];
    const p2Team =
      this.mode === 'versus'
        ? [this.p2TeamConfig[0]]
        : this.buildCpuTeam(this.stageIndex, p1Team[0], this.mode === 'team');

    this.fighters = [
      this.createFighterState(0, p1Team, false),
      this.createFighterState(1, p2Team, this.mode !== 'versus'),
    ];
    this.fighters[0].score = this.p1Score;
    this.fighters[1].score = this.p2Score;
    this.positionForRoundStart();
  }

  private positionForRoundStart(): void {
    const [p1, p2] = this.fighters;
    p1.x = 390;
    p1.y = GROUND_Y;
    p1.vx = 0;
    p1.vy = 0;
    p1.facing = 1;
    p1.action = 'intro';
    p1.actionFrame = 0;
    p1.move = null;
    p1.hitstop = 0;
    p1.stunTimer = 0;
    p1.dizzyTimer = 0;
    p1.knockdownTimer = 0;
    p1.invulnTimer = 0;
    p1.parryWindow = 0;
    p1.parrySuccessTimer = 0;
    p1.comboCount = 0;
    p1.comboDamage = 0;
    p1.comboTimer = 0;
    p1.comboScaling = 1;
    p1.juggleHits = 0;
    p1.maxComboRound = 0;
    p1.parryCountRound = 0;
    p1.lastMoveWasFinisher = false;
    p1.guard = MAX_GUARD;
    p1.afterimages = [];
    p1.projectileFired = false;
    p1.teleported = false;
    p1.airJumpsLeft = 1;
    p1.buffer = emptyBuffer();
    p1.maxModeActive = false;
    p1.maxModeTimer = 0;
    p1.maxCharging = false;
    p1.maxChargeFrames = 0;

    p2.x = 890;
    p2.y = GROUND_Y;
    p2.vx = 0;
    p2.vy = 0;
    p2.facing = -1;
    p2.action = 'intro';
    p2.actionFrame = 0;
    p2.move = null;
    p2.hitstop = 0;
    p2.stunTimer = 0;
    p2.dizzyTimer = 0;
    p2.knockdownTimer = 0;
    p2.invulnTimer = 0;
    p2.parryWindow = 0;
    p2.parrySuccessTimer = 0;
    p2.comboCount = 0;
    p2.comboDamage = 0;
    p2.comboTimer = 0;
    p2.comboScaling = 1;
    p2.juggleHits = 0;
    p2.maxComboRound = 0;
    p2.parryCountRound = 0;
    p2.lastMoveWasFinisher = false;
    p2.guard = MAX_GUARD;
    p2.afterimages = [];
    p2.projectileFired = false;
    p2.teleported = false;
    p2.airJumpsLeft = 1;
    p2.buffer = emptyBuffer();
    p2.maxModeActive = false;
    p2.maxModeTimer = 0;
    p2.maxCharging = false;
    p2.maxChargeFrames = 0;

    this.projectiles = [];
    this.strikers = [];
    this.superCutIn = null;
    this.timer = ROUND_TIME;
    this.timerAccum = 0;
    this.cameraX = 640;
    this.cameraY = 360;
    this.cameraZoom = 1.02;
    this.phase = 'intro';
    this.phaseTimer = 110;
    this.bannerText = this.mode === 'team' ? 'TEAM BATTLE' : `ROUND ${this.roundNumber}`;
    this.bannerSubtext =
      this.loopNumber > 1 ? `LOOP ${this.loopNumber} · ${this.currentStage.name}` : this.currentStage.name;
    this.bannerAccent = this.currentStage.accentColor;
    p2.isCpu = this.mode !== 'versus' && !this.gameOptions.coOpPlayer;
    if (this.gameOptions.halfOpponentHealth) this.applyHalfOpponentHealth();
    if (this.gameOptions.infiniteMax) {
      for (const fighter of this.fighters) if (!fighter.isCpu) {
        fighter.meter = MAX_METER;
        fighter.maxModeActive = true;
        fighter.maxModeTimer = MAX_MODE_DURATION;
      }
    }
    soundEngine.setIntense(false);
  }

  public advanceFromVs(): void {
    if (this.screen !== 'vs') return;
    this.screen = 'playing';
    this.positionForRoundStart();
    soundEngine.playRoundChime(false);
    this.emitHud(true);
  }

  public setGameOption<K extends keyof GameOptions>(key: K, value: GameOptions[K]): void {
    this.gameOptions[key] = value;
    if (key === 'coOpPlayer') this.fighters[1].isCpu = this.mode !== 'versus' && !value;
    if (key === 'halfOpponentHealth' && value) this.applyHalfOpponentHealth();
    if (key === 'infiniteMax' && value) {
      for (const fighter of this.fighters) if (!fighter.isCpu) {
        fighter.meter = MAX_METER;
        fighter.maxModeActive = true;
        fighter.maxModeTimer = MAX_MODE_DURATION;
      }
    }
    this.emitHud(true);
  }

  private applyHalfOpponentHealth(): void {
    const opponent = this.fighters[1];
    opponent.hp = Math.min(opponent.hp, Math.ceil(opponent.maxHp * 0.5));
    opponent.displayHp = Math.min(opponent.displayHp, opponent.hp);
    opponent.teamHp[opponent.teamIndex] = opponent.hp;
  }

  public togglePause(): void {
    if (this.screen === 'playing') {
      this.screen = 'paused';
      this.emitHud(true);
    } else if (this.screen === 'paused') {
      this.screen = 'playing';
      this.emitHud(true);
    }
  }

  public returnToSelect(): void {
    soundEngine.stopMusic();
    this.screen = 'select';
    this.projectiles = [];
    this.strikers = [];
    this.superCutIn = null;
    this.emitHud(true);
  }

  public nextStage(): void {
    soundEngine.unlock();
    if (this.stageIndex + 1 < STAGES.length) {
      this.stageIndex += 1;
    } else {
      this.stageIndex = 0;
      this.loopNumber += 1;
    }
    this.breakdown = null;
    this.setupStageMatch(false);
    this.screen = 'vs';
    this.phaseTimer = 110;
    soundEngine.startMusic(this.currentStage);
    soundEngine.playUiSelect();
    this.emitHud(true);
  }

  public startEndlessLoop(): void {
    soundEngine.unlock();
    this.loopNumber += 1;
    this.stageIndex = 0;
    this.breakdown = null;
    this.setupStageMatch(false);
    this.screen = 'vs';
    this.phaseTimer = 110;
    soundEngine.startMusic(this.currentStage);
    this.emitHud(true);
  }

  public continueGame(): void {
    soundEngine.unlock();
    this.p1Score = Math.floor(this.p1Score * 0.8);
    this.setupStageMatch(false);
    this.screen = 'vs';
    this.phaseTimer = 105;
    soundEngine.startMusic(this.currentStage);
    this.emitHud(true);
  }

  public rematch(): void {
    soundEngine.unlock();
    this.setupStageMatch(false);
    this.screen = 'vs';
    this.phaseTimer = 100;
    soundEngine.startMusic(this.currentStage);
    this.emitHud(true);
  }

  public toggleMute(): boolean {
    const muted = soundEngine.toggleMute();
    this.emitHud(true);
    return muted;
  }

  public step(rawDt: number): void {
    const clampedDt = Math.min(rawDt, 0.05);
    this.stageTime += clampedDt;

    if (this.screen === 'select') {
      this.frameCount++;
      // Keep ambient lighting/weather alive on background
      if (this.currentStage.weather === 'apexStorm' && Math.random() < 0.004) {
        this.lightningFlash = 0.85;
      }
      this.lightningFlash = Math.max(0, this.lightningFlash - clampedDt * 2.5);
      return;
    }

    if (this.screen === 'paused' || this.screen === 'stageClear' || this.screen === 'victory') {
      return;
    }

    if (this.screen === 'continue') {
      this.accumulator += clampedDt;
      while (this.accumulator >= 1) {
        this.accumulator -= 1;
        this.continueCountdown -= 1;
        if (this.continueCountdown <= 0) {
          this.returnToSelect();
          return;
        }
        this.emitHud(true);
      }
      return;
    }

    // Slow-motion scaling during KO finish!
    const simScale = this.slowMoTimer > 0 ? 0.34 : 1.0;
    if (this.slowMoTimer > 0) {
      this.slowMoTimer = Math.max(0, this.slowMoTimer - clampedDt);
    }

    this.accumulator += clampedDt * simScale;
    while (this.accumulator >= FIXED_DT) {
      this.accumulator -= FIXED_DT;
      this.fixedUpdate();
    }

    const now = performance.now();
    if (now - this.lastHudEmit >= 33) {
      this.emitHud(false);
    }
  }

  private fixedUpdate(): void {
    this.frameCount++;

    // Ambient storm lightning
    if (this.currentStage.weather === 'apexStorm' && Math.random() < 0.0038) {
      this.lightningFlash = 0.9;
    }
    this.lightningFlash = Math.max(0, this.lightningFlash - 0.045);

    // Decay screen flash & shake
    this.flashAlpha = Math.max(0, this.flashAlpha - 0.06);
    if (this.shakeTime > 0) this.shakeTime--;

    // VS Splash auto-advance
    if (this.screen === 'vs') {
      this.phaseTimer -= 1;
      if (this.phaseTimer <= 0) {
        this.advanceFromVs();
      }
      return;
    }

    // Super freeze / cut-in pauses combat simulation briefly
    if (this.superCutIn) {
      this.superCutIn.timer -= 1;
      this.updateParticles();
      if (this.superCutIn.timer <= 0) {
        this.superCutIn = null;
      }
      return;
    }

    // Round phases
    if (this.phase === 'intro') {
      this.phaseTimer -= 1;
      this.fighters.forEach((f) => {
        f.action = 'intro';
        f.actionFrame++;
      });
      if (this.phaseTimer === 42) {
        this.bannerText = 'FIGHT!';
        this.bannerSubtext = '';
        this.bannerAccent = '#fbbf24';
        soundEngine.playRoundChime(true);
      }
      if (this.phaseTimer <= 0) {
        this.phase = 'fight';
        this.bannerText = '';
        this.fighters.forEach((f) => {
          f.action = 'idle';
          f.actionFrame = 0;
        });
        this.emitHud(true);
      }
      this.updateCamera();
      this.updateParticles();
      return;
    }

    if (this.phase === 'teamSwap') {
      this.phaseTimer -= 1;
      this.updateParticles();
      if (this.phaseTimer <= 0) {
        this.fighters.forEach((f) => {
          f.action = 'idle';
          f.actionFrame = 0;
        });
        this.phase = 'fight';
        this.bannerText = '';
        this.bannerSubtext = '';
        soundEngine.playRoundChime(true);
        this.emitHud(true);
      }
      this.updateCamera();
      return;
    }

    if (this.phase === 'ko' || this.phase === 'timeOver') {
      this.phaseTimer -= 1;
      this.updateFighterPhysics(this.fighters[0], this.fighters[1]);
      this.updateFighterPhysics(this.fighters[1], this.fighters[0]);
      this.updateParticles();
      this.updateCamera();
      if (this.phaseTimer <= 0) {
        this.handlePostKo();
      }
      return;
    }

    if (this.phase === 'roundOver') {
      this.phaseTimer -= 1;
      this.updateParticles();
      this.updateCamera();
      if (this.phaseTimer <= 0) {
        this.advanceAfterRoundOver();
      }
      return;
    }

    // Active Fight Phase
    if (this.fighters[0].hp / this.fighters[0].maxHp < 0.3 || this.fighters[1].hp / this.fighters[1].maxHp < 0.3 || this.timer <= 20) {
      soundEngine.setIntense(true);
    }

    // Round timer countdown
    this.timerAccum += FIXED_DT;
    if (this.timerAccum >= 1) {
      this.timerAccum -= 1;
      this.timer = Math.max(0, this.timer - 1);
      if (this.timer === 0) {
        this.triggerTimeOver();
        return;
      }
    }

    // Compute inputs (player or CPU)
    const p1In = this.p1Input;
    const p2In = this.fighters[1].isCpu
      ? computeCpuInput(
          this.fighters[1],
          this.fighters[0],
          this.projectiles,
          this.difficulty,
          this.stageIndex,
          this.loopNumber
        )
      : this.p2Input;

    this.updateFighterInputBuffer(this.fighters[0], p1In);
    this.updateFighterInputBuffer(this.fighters[1], p2In);

    this.updateFighter(this.fighters[0], this.fighters[1], p1In);
    this.updateFighter(this.fighters[1], this.fighters[0], p2In);

    // Pushbox separation & facing updates
    this.resolvePushboxes();
    this.updateFacing(this.fighters[0], this.fighters[1]);
    this.updateFacing(this.fighters[1], this.fighters[0]);

    // Combat checks
    this.checkMeleeHit(this.fighters[0], this.fighters[1]);
    this.checkMeleeHit(this.fighters[1], this.fighters[0]);
    this.updateStrikers();
    this.updateProjectiles();
    this.updateParticles();
    this.updateCamera();

    // Update team HP mirrors
    this.fighters.forEach((f) => {
      f.teamHp[f.teamIndex] = Math.max(0, f.hp);
      if (f.displayHp > f.hp) {
        f.displayHp = Math.max(f.hp, f.displayHp - (f.displayHp - f.hp) * 0.085 - 1.2);
      } else {
        f.displayHp = f.hp;
      }
    });

    // KO check
    if (this.fighters[0].hp <= 0 || this.fighters[1].hp <= 0) {
      this.handleFighterDowned();
    }
  }

  private updateFighterInputBuffer(f: FighterState, input: InputState): void {
    const keys: (keyof EdgePresses)[] = [
      'light',
      'heavy',
      'special',
      'super',
      'max',
      'roll',
      'guard',
      'assist',
      'up',
      'left',
      'right',
    ];
    for (const k of keys) {
      if (f.buffer[k] > 0) f.buffer[k]--;
      if (input[k] && !f.prevInput[k]) {
        f.buffer[k] = 9; // generous 9-frame input buffer
      }
    }

    if (input.power && !f.prevInput.power) f.buffer.super = 9;

    const backPressed = f.facing === 1 ? input.left && !f.prevInput.left : input.right && !f.prevInput.right;
    if (backPressed || (input.guard && !f.prevInput.guard)) {
      f.parryWindow = 12; // crisp 12-frame parry timing window!
    }
    if (f.parryWindow > 0) f.parryWindow--;

    const backHeld = f.facing === 1 ? input.left : input.right;
    if (backHeld) f.backHoldFrames++;
    else f.backHoldFrames = 0;

    f.prevInput = { ...input };
  }

  private updateFighter(f: FighterState, opp: FighterState, input: InputState): void {
    // Decrement timers
    if (f.assistCooldown > 0) f.assistCooldown--;
    if (f.tagCooldown > 0) f.tagCooldown--;
    if (f.invulnTimer > 0) f.invulnTimer--;
    if (f.flashTimer > 0) f.flashTimer--;
    if (f.parrySuccessTimer > 0) f.parrySuccessTimer--;

    // Dedicated quick-recharge action: stationary fighters refill meter at 75/sec.
    const rechargeGrounded = f.y >= GROUND_Y - 0.5;
    const canRecharge = f.action === 'idle' || f.action === 'walkF' || f.action === 'walkB' || f.action === 'crouch' || f.action === 'recharge';
    if (input.recharge && rechargeGrounded && canRecharge && f.meter < MAX_METER) {
      f.action = 'recharge';
      f.actionFrame++;
      f.vx *= 0.55;
      f.meter = Math.min(MAX_METER, f.meter + 1.25);
      if (this.frameCount % 4 === 0) {
        this.spawnParticle({
          x: f.x + (Math.random() - 0.5) * 56,
          y: f.y - 26 - Math.random() * 98,
          vx: (Math.random() - 0.5) * 24,
          vy: -65 - Math.random() * 55,
          size: 3 + Math.random() * 3,
          color: '#67e8f9', alpha: 0.85, life: 24, maxLife: 24, kind: 'spark',
        });
      }
      return;
    }
    if (f.action === 'recharge') { f.action = 'idle'; f.actionFrame = 0; }

    // Hold-to-charge MAX: hold the dedicated MAX input to build a visible charge,
    // then release to spend 50 meter and burst into MAX Mode.
    const chargeGrounded = f.y >= GROUND_Y - 0.5;
    if (f.buffer.max > 0) {
      f.buffer.max = 0;
      // In always-on MAX, MAX-button taps remain useful as a powered Super.
      if (f.maxModeActive) f.buffer.super = 9;
    }
    if (f.maxCharging) {
      if (f.action !== 'maxCharge') {
        f.maxCharging = false;
        f.maxChargeFrames = 0;
      } else if (input.max && chargeGrounded && f.meter >= 50) {
        const wasReady = f.maxChargeFrames >= MAX_CHARGE_FRAMES;
        f.maxChargeFrames = Math.min(MAX_CHARGE_FRAMES, f.maxChargeFrames + 1);
        f.actionFrame++;
        if (!wasReady && f.maxChargeFrames >= MAX_CHARGE_FRAMES) this.addCallout(f.slot, 'MAX READY!', '#fde047');
        if (!wasReady && this.frameCount % 3 === 0) {
          const ratio = f.maxChargeFrames / MAX_CHARGE_FRAMES;
          this.spawnParticle({
            x: f.x + (Math.random() - 0.5) * (30 + ratio * 48),
            y: f.y - 48 - Math.random() * 82,
            vx: (Math.random() - 0.5) * 32,
            vy: -45 - ratio * 100,
            size: 2 + ratio * 4,
            color: ratio > 0.72 ? '#fff3a3' : '#fde047',
            alpha: 0.9,
            life: 22,
            maxLife: 22,
            kind: 'spark',
          });
        }
        return;
      } else {
        const fullyCharged = f.maxChargeFrames >= MAX_CHARGE_FRAMES && chargeGrounded && f.meter >= 50;
        f.maxCharging = false;
        f.maxChargeFrames = 0;
        if (fullyCharged) {
          this.activateMaxMode(f);
          return;
        }
        // A short press retains the old MAX-button action: Super (or Down+Super MAX burst).
        f.action = 'idle';
        f.actionFrame = 0;
        f.buffer.super = 9;
      }
    }
    if (input.max && !f.maxModeActive && chargeGrounded && f.meter >= 50 &&
        (f.action === 'idle' || f.action === 'walkF' || f.action === 'walkB' || f.action === 'crouch')) {
      f.maxCharging = true;
      f.maxChargeFrames = 0;
      f.action = 'maxCharge';
      f.actionFrame = 0;
      return;
    }

    // Infinite MAX option continuously refills meter and prevents the mode timer from draining.
    const infiniteMaxForFighter = this.gameOptions.infiniteMax && !f.isCpu;
    if (infiniteMaxForFighter) {
      f.meter = MAX_METER;
      f.maxModeActive = true;
      f.maxModeTimer = MAX_MODE_DURATION;
    }

    // MAX Mode drain
    if (f.maxModeActive) {
      if (!infiniteMaxForFighter) f.maxModeTimer -= 1;
      if (this.frameCount % 4 === 0) {
        this.spawnParticle({
          x: f.x + (Math.random() - 0.5) * 58,
          y: f.y - Math.random() * 145,
          vx: (Math.random() - 0.5) * 40,
          vy: -120 - Math.random() * 90,
          size: 4 + Math.random() * 5,
          color: Math.random() < 0.5 ? '#fde047' : '#f97316',
          alpha: 0.9,
          life: 24,
          maxLife: 24,
          kind: 'ember',
        });
      }
      if (!infiniteMaxForFighter && f.maxModeTimer <= 0) {
        f.maxModeActive = false;
        f.maxModeTimer = 0;
      }
    }

    // Regenerate guard bar slowly when not blocking/stunned
    if (f.action !== 'block' && f.action !== 'crouchBlock' && f.action !== 'blockstun' && f.action !== 'dizzy') {
      f.guard = Math.min(MAX_GUARD, f.guard + 0.14);
    }

    // Decay afterimages
    f.afterimages = f.afterimages
      .map((a) => ({ ...a, alpha: a.alpha - 0.09 }))
      .filter((a) => a.alpha > 0.04);

    // Combo window is a strict one-second clock from the most recent hit.
    // It runs through defender hitstun and hitstop; each new hit refreshes 60 frames.
    if (f.comboCount > 0) {
      if (f.comboTimer > 0) f.comboTimer--;
      else {
        f.comboCount = 0;
        f.comboDamage = 0;
        f.comboScaling = 1;
        f.juggleHits = 0;
      }
    }

    // Hitstop freezes actions, but does not pause the combo's real-time window.
    if (f.hitstop > 0) {
      f.hitstop--;
      return;
    }

    f.actionFrame++;

    const forwardHeld = f.facing === 1 ? input.right : input.left;
    const backHeld = f.facing === 1 ? input.left : input.right;
    const isGrounded = f.y >= GROUND_Y - 0.5;

    // Striker assist / Tag swap (Team 3v3)
    if (
      f.buffer.assist > 0 &&
      f.team.length > 1 &&
      f.action !== 'hitstun' &&
      f.action !== 'knockdown' &&
      f.action !== 'dizzy' &&
      f.action !== 'ko'
    ) {
      if (input.down && f.tagCooldown <= 0 && isGrounded && this.hasLivingTeammate(f)) {
        this.performTagSwap(f);
        f.buffer.assist = 0;
        return;
      } else if (f.assistCooldown <= 0 && this.hasLivingTeammate(f)) {
        this.summonStriker(f, opp);
        f.buffer.assist = 0;
      }
    }

    // Dizzy (Guard Crush) state
    if (f.action === 'dizzy') {
      f.dizzyTimer--;
      f.vx *= 0.85;
      if (f.dizzyTimer <= 0) {
        f.guard = MAX_GUARD;
        f.action = 'idle';
        f.actionFrame = 0;
      }
      this.updateFighterPhysics(f, opp);
      return;
    }

    // Knockdown / Wakeup
    if (f.action === 'knockdown') {
      if (isGrounded) {
        f.knockdownTimer--;
        f.vx *= 0.78;
        if (f.knockdownTimer <= 0) {
          f.action = 'wakeup';
          f.actionFrame = 0;
          f.invulnTimer = 24;
        }
      }
      this.updateFighterPhysics(f, opp);
      return;
    }

    if (f.action === 'wakeup') {
      f.vx *= 0.75;
      if (f.actionFrame >= 16) {
        f.action = 'idle';
        f.actionFrame = 0;
      }
      this.updateFighterPhysics(f, opp);
      return;
    }

    // Hitstun / Blockstun
    if (f.action === 'hitstun' || f.action === 'blockstun') {
      f.stunTimer--;
      if (isGrounded) f.vx *= 0.86;
      if (f.stunTimer <= 0 && (isGrounded || f.action === 'blockstun')) {
        f.action = isGrounded ? 'idle' : 'jump';
        f.actionFrame = 0;
      }
      this.updateFighterPhysics(f, opp);
      return;
    }

    // Parry success stance
    if (f.action === 'parry') {
      f.vx *= 0.7;
      if (f.actionFrame >= 11) {
        f.action = 'idle';
        f.actionFrame = 0;
      }
      // Allow immediate punish cancel after parry!
      if (f.actionFrame >= 4 && this.tryStartAction(f, opp, input, isGrounded, forwardHeld, backHeld, true)) {
        return;
      }
      this.updateFighterPhysics(f, opp);
      return;
    }

    // Dodge Roll
    if (f.action === 'rollF' || f.action === 'rollB') {
      const dir = f.action === 'rollF' ? f.facing : -f.facing;
      if (f.actionFrame <= 18) {
        f.vx = dir * 560;
        if (f.actionFrame % 3 === 0) {
          f.afterimages.push({
            x: f.x,
            y: f.y,
            facing: f.facing,
            pose: 'roll',
            moveFrame: f.actionFrame,
            alpha: 0.52,
            color: f.def.palette.energy,
          });
        }
      } else {
        f.vx *= 0.68;
      }
      if (f.actionFrame >= 24) {
        f.action = 'idle';
        f.actionFrame = 0;
      }
      this.updateFighterPhysics(f, opp);
      return;
    }

    // Active Attack Move
    if (f.action === 'attack' && f.move) {
      const move = f.move;
      const total = move.startup + move.active + move.recovery;
      const speedMult = (f.maxModeActive ? 1.12 : 1.0) * (1 + Math.min(f.comboCount, 5) * 0.025);

      // Teleport behind for Shogun's Eclipse Step
      if (move.teleportBehind && !f.teleported && f.actionFrame === Math.floor(move.startup * 0.65)) {
        f.teleported = true;
        this.spawnBurstSparks(f.x, f.y - 95, move.fxColor, 14);
        const targetX = opp.x + (opp.facing === 1 ? -96 : 96);
        f.x = clamp(targetX, STAGE_LEFT, STAGE_RIGHT);
        f.facing = opp.x >= f.x ? 1 : -1;
        this.spawnBurstSparks(f.x, f.y - 95, move.fxColor, 14);
        soundEngine.playWhoosh(true);
      }

      // Movement impulse frames
      if (move.selfVelFrame !== undefined && f.actionFrame === move.selfVelFrame) {
        if (move.selfVelX !== undefined) f.vx = f.facing * move.selfVelX * speedMult;
        if (move.selfVelY !== undefined) f.vy = move.selfVelY;
        soundEngine.playWhoosh(move.kind !== 'normal');
      }
      if (move.selfStopFrame !== undefined && f.actionFrame === move.selfStopFrame) {
        f.vx *= 0.25;
      }

      // Invulnerability window
      if (move.invulnFrames && f.actionFrame >= move.invulnFrames[0] && f.actionFrame <= move.invulnFrames[1]) {
        f.invulnTimer = Math.max(f.invulnTimer, 2);
      }

      // Afterimages on EX / Super / Dash specials
      if ((move.kind === 'ex' || move.kind === 'super' || move.selfVelX && Math.abs(move.selfVelX) > 400) && f.actionFrame % 3 === 0) {
        f.afterimages.push({
          x: f.x,
          y: f.y,
          facing: f.facing,
          pose: move.pose,
          moveFrame: f.actionFrame,
          alpha: move.kind === 'super' ? 0.58 : 0.42,
          color: move.kind === 'ex' ? '#fde047' : f.def.palette.energy,
        });
      }

      // Spawn projectile on designated frame
      if (move.projectile && !f.projectileFired && f.actionFrame >= (move.projectileFrame ?? move.startup)) {
        f.projectileFired = true;
        this.spawnProjectile(f, move, input);
      }

      // Combo cancel window!
      if ((f.moveConnected || f.moveBlocked || move.kind === 'normal' && f.actionFrame > move.startup) && f.actionFrame >= move.startup) {
        if (this.tryCancelMove(f, opp, input, isGrounded, forwardHeld)) {
          return;
        }
      }

      // Friction during recovery if grounded
      if (isGrounded && (move.selfVelFrame === undefined || f.actionFrame > move.startup + move.active)) {
        f.vx *= 0.8;
      }

      if (f.actionFrame >= total) {
        f.move = null;
        f.action = isGrounded ? 'idle' : 'jump';
        f.actionFrame = 0;
      }

      this.updateFighterPhysics(f, opp);
      return;
    }

    // Idle / Walk / Crouch / Jump actions
    if (this.tryStartAction(f, opp, input, isGrounded, forwardHeld, backHeld, false)) {
      this.updateFighterPhysics(f, opp);
      return;
    }

    // Movement & Guard
    if (isGrounded) {
      f.airJumpsLeft = 1;
      const comboSpeedScale = 1 + Math.min(f.comboCount, 5) * 0.025;
      const moveSpeedScale = (f.maxModeActive ? 1.12 : 1.0) * comboSpeedScale;

      if (input.guard || (backHeld && (opp.action === 'attack' || this.hasIncomingProjectile(f)))) {
        f.vx = 0;
        f.action = input.down ? 'crouchBlock' : 'block';
      } else if (input.up) {
        f.vy = f.def.jumpVel;
        f.vx = forwardHeld ? f.def.airSpeed * f.facing : backHeld ? -f.def.airSpeed * f.facing * 0.85 : 0;
        f.y = GROUND_Y - 1;
        f.action = 'jump';
        f.actionFrame = 0;
        this.spawnDust(f.x, GROUND_Y, 6);
        soundEngine.playWhoosh(false);
      } else if (input.down) {
        f.vx = 0;
        f.action = 'crouch';
      } else if (forwardHeld) {
        f.vx = f.def.walkForward * f.facing * moveSpeedScale;
        f.action = 'walkF';
      } else if (backHeld) {
        f.vx = -f.def.walkBackward * f.facing * moveSpeedScale;
        f.action = 'walkB';
      } else {
        f.vx *= 0.65;
        if (Math.abs(f.vx) < 8) f.vx = 0;
        f.action = 'idle';
      }
    } else {
      // Air control / double jump feel? Classic KOF keeps arc crisp
      if (f.action !== 'jump') f.action = 'jump';
    }

    this.updateFighterPhysics(f, opp);
  }

  private hasIncomingProjectile(f: FighterState): boolean {
    return this.projectiles.some(
      (p) =>
        p.ownerSlot !== f.slot &&
        Math.abs(p.x - f.x) < 280 &&
        ((f.facing === 1 && p.vx < 0 && p.x > f.x) || (f.facing === -1 && p.vx > 0 && p.x < f.x))
    );
  }

  private tryStartAction(
    f: FighterState,
    opp: FighterState,
    input: InputState,
    isGrounded: boolean,
    forwardHeld: boolean,
    backHeld: boolean,
    isParryCancel: boolean
  ): boolean {
    // Dodge Roll (grounded only)
    if (f.buffer.roll > 0 && isGrounded && !isParryCancel) {
      f.buffer.roll = 0;
      f.action = backHeld ? 'rollB' : 'rollF';
      f.actionFrame = 0;
      f.invulnTimer = 18;
      this.spawnDust(f.x, GROUND_Y, 5);
      soundEngine.playWhoosh(false);
      return true;
    }

    // Super or MAX Mode burst
    if (f.buffer.super > 0) {
      // Down + Super = MAX Mode Burst (50 meter)
      if (input.down && !f.maxModeActive && f.meter >= 50 && isGrounded) {
        f.buffer.super = 0;
        this.activateMaxMode(f);
        return true;
      }
      // Climax Super (100 meter, OR 50 meter while in MAX Mode as a MAX Climax finisher!)
      const superCost = f.maxModeActive ? 50 : 100;
      if (f.meter >= superCost) {
        f.buffer.super = 0;
        this.startMove(f, f.def.moves.super, superCost, f.maxModeActive);
        if (f.maxModeActive) {
          f.maxModeActive = false;
          f.maxModeTimer = 0;
        }
        return true;
      }
    }

    // EX Special (Heavy + Special pressed close together, OR Special while in MAX Mode!)
    const exCost = f.maxModeActive ? 15 : 25;
    const wantExCombo =
      (f.buffer.special > 0 && (input.heavy || f.buffer.heavy > 0)) ||
      (f.buffer.heavy > 0 && (input.special || f.buffer.special > 0));
    if ((wantExCombo || (f.buffer.special > 0 && f.maxModeActive)) && f.meter >= exCost) {
      f.buffer.special = 0;
      f.buffer.heavy = 0;
      const moveKey = input.down ? 'ex2' : forwardHeld ? 'ex3' : 'ex1';
      this.startMove(f, f.def.moves[moveKey], exCost, false);
      this.addCallout(f.slot, 'EX!', '#fde047');
      return true;
    }

    // Special Art
    if (f.buffer.special > 0) {
      f.buffer.special = 0;
      const moveKey = input.down ? 'special2' : forwardHeld ? 'special3' : 'special1';
      this.startMove(f, f.def.moves[moveKey], 0, false);
      return true;
    }

    // Heavy Attack
    if (f.buffer.heavy > 0) {
      f.buffer.heavy = 0;
      const moveKey = !isGrounded ? 'airHeavy' : input.down ? 'crouchHeavy' : 'heavy';
      this.startMove(f, f.def.moves[moveKey], 0, false);
      return true;
    }

    // Light Attack
    if (f.buffer.light > 0) {
      f.buffer.light = 0;
      const moveKey = !isGrounded ? 'airLight' : input.down ? 'crouchLight' : 'light1';
      this.startMove(f, f.def.moves[moveKey], 0, false);
      return true;
    }

    void opp;
    return false;
  }

  private tryCancelMove(
    f: FighterState,
    _opp: FighterState,
    input: InputState,
    isGrounded: boolean,
    forwardHeld: boolean
  ): boolean {
    const cur = f.move;
    if (!cur) return false;
    if (!f.moveConnected && !f.moveBlocked) return false;

    // Super cancels from normal / special / EX!
    if (f.buffer.super > 0 && cur.kind !== 'super') {
      if (input.down && !f.maxModeActive && f.meter >= 50 && isGrounded) {
        f.buffer.super = 0;
        this.activateMaxMode(f);
        return true;
      }
      const superCost = f.maxModeActive ? 50 : 100;
      if (f.meter >= superCost) {
        f.buffer.super = 0;
        const wasMax = f.maxModeActive;
        this.startMove(f, f.def.moves.super, superCost, wasMax);
        if (wasMax) {
          f.maxModeActive = false;
          f.maxModeTimer = 0;
        }
        return true;
      }
    }

    // Light1 -> Light2 chain
    if (cur.id === 'light1' && f.buffer.light > 0 && isGrounded) {
      f.buffer.light = 0;
      this.startMove(f, f.def.moves.light2, 0, false);
      return true;
    }

    // Normal -> Heavy chain
    if ((cur.id === 'light1' || cur.id === 'light2' || cur.id === 'crouchLight') && f.buffer.heavy > 0) {
      f.buffer.heavy = 0;
      this.startMove(f, isGrounded ? (input.down ? f.def.moves.crouchHeavy : f.def.moves.heavy) : f.def.moves.airHeavy, 0, false);
      return true;
    }

    // EX Cancel from normals or specials
    const exCost = f.maxModeActive ? 15 : 25;
    const wantEx =
      (f.buffer.special > 0 && (input.heavy || f.buffer.heavy > 0)) ||
      (f.buffer.heavy > 0 && (input.special || f.buffer.special > 0));
    if (
      (cur.kind === 'normal' || (cur.kind === 'special' && f.maxModeActive)) &&
      (wantEx || (f.buffer.special > 0 && f.maxModeActive)) &&
      f.meter >= exCost
    ) {
      f.buffer.special = 0;
      f.buffer.heavy = 0;
      const moveKey = input.down ? 'ex2' : forwardHeld ? 'ex3' : 'ex1';
      this.startMove(f, f.def.moves[moveKey], exCost, false);
      this.addCallout(f.slot, 'EX CANCEL!', '#fde047');
      return true;
    }

    // Normal -> Special cancel
    if (cur.kind === 'normal' && f.buffer.special > 0) {
      f.buffer.special = 0;
      const moveKey = input.down ? 'special2' : forwardHeld ? 'special3' : 'special1';
      this.startMove(f, f.def.moves[moveKey], 0, false);
      return true;
    }

    return false;
  }

  private activateMaxMode(f: FighterState): void {
    f.maxCharging = false;
    f.maxChargeFrames = 0;
    f.meter = Math.max(0, f.meter - 50);
    f.maxModeActive = true;
    f.maxModeTimer = MAX_MODE_DURATION;
    this.startMove(f, f.def.moves.maxBurst, 0, true);
    this.addCallout(f.slot, 'MAX MODE!', '#fde047');
    soundEngine.playMaxBurst();
    this.triggerShake(10, 12);
    this.flashColor = '#fde047';
    this.flashAlpha = 0.35;
    this.spawnRing(f.x, f.y - 95, '#fde047', 160);
    this.spawnRing(f.x, f.y - 95, '#f97316', 110);
  }

  private startMove(f: FighterState, move: MoveDef, cost: number, isMaxSuper: boolean): void {
    f.meter = Math.max(0, f.meter - cost);
    // Successful strings tighten recovery so follow-ups come out faster; when
    // the 1-second combo window expires, the next move naturally returns to base speed.
    const comboRecoveryScale = 1 - Math.min(f.comboCount, 5) * 0.055;
    const comboMove: MoveDef = {
      ...move,
      recovery: Math.max(1, Math.round(move.recovery * comboRecoveryScale)),
    };
    f.move = isMaxSuper && move.kind === 'super'
      ? { ...comboMove, name: `MAX ${move.name}`, damage: Math.round(move.damage * 1.28) }
      : comboMove;
    f.action = 'attack';
    f.actionFrame = 0;
    f.moveHitCount = 0;
    f.moveConnected = false;
    f.moveBlocked = false;
    f.projectileFired = false;
    f.teleported = false;

    if (move.kind === 'normal') {
      soundEngine.playWhoosh(move.id.includes('heavy') || move.id.includes('Heavy'));
    } else if (move.kind === 'special' || move.kind === 'ex') {
      soundEngine.playWhoosh(true);
      if (move.kind === 'ex') {
        this.spawnBurstSparks(f.x, f.y - 95, '#fde047', 12);
      }
    } else if (move.kind === 'super' && move.superFreeze) {
      soundEngine.playSuperFlash();
      this.superCutIn = {
        active: true,
        slot: f.slot,
        fighterId: f.def.id,
        portrait: f.def.portrait,
        name: f.def.name,
        moveName: f.move.name,
        color: isMaxSuper ? '#fde047' : f.def.palette.energy,
        timer: move.superFreeze,
        maxTimer: move.superFreeze,
        isMax: isMaxSuper,
      };
      this.flashColor = isMaxSuper ? '#fde047' : f.def.palette.energy;
      this.flashAlpha = 0.48;
      this.triggerShake(12, 10);
      this.spawnRing(f.x, f.y - 105, this.flashColor, 180);
    }
  }

  private updateFighterPhysics(f: FighterState, opp: FighterState): void {
    f.x += f.vx * FIXED_DT;
    f.y += f.vy * FIXED_DT;

    if (f.y < GROUND_Y) {
      f.vy += GRAVITY * FIXED_DT;
    }

    if (f.y >= GROUND_Y) {
      const hitHard = f.vy > 480;
      f.y = GROUND_Y;
      f.vy = 0;
      if (hitHard && f.action === 'hitstun') {
        // Hard knockdown bounce!
        f.action = 'knockdown';
        f.knockdownTimer = 38;
        f.vx *= 0.45;
        this.spawnDust(f.x, GROUND_Y, 10);
        this.triggerShake(6, 6);
        soundEngine.playHit('heavy');
      } else if (hitHard && f.action === 'jump') {
        this.spawnDust(f.x, GROUND_Y, 6);
      }
      if (f.action === 'jump' && f.move === null) {
        f.action = 'idle';
        f.actionFrame = 0;
        f.vx *= 0.35;
      }
    }

    f.x = clamp(f.x, STAGE_LEFT, STAGE_RIGHT);
    void opp;
  }

  private resolvePushboxes(): void {
    const [p1, p2] = this.fighters;
    if (p1.action === 'rollF' || p1.action === 'rollB' || p2.action === 'rollF' || p2.action === 'rollB') {
      return;
    }
    if (p1.move?.teleportBehind || p2.move?.teleportBehind) {
      return;
    }
    const minDist = (p1.def.width + p2.def.width) * 0.56;
    const verticalClose = Math.abs(p1.y - p2.y) < 120;
    if (verticalClose && Math.abs(p1.x - p2.x) < minDist) {
      const overlap = (minDist - Math.abs(p1.x - p2.x)) * 0.5;
      const dir = p1.x <= p2.x ? -1 : 1;
      p1.x = clamp(p1.x + dir * overlap, STAGE_LEFT, STAGE_RIGHT);
      p2.x = clamp(p2.x - dir * overlap, STAGE_LEFT, STAGE_RIGHT);
    }
  }

  private updateFacing(f: FighterState, opp: FighterState): void {
    if (
      f.action === 'idle' ||
      f.action === 'walkF' ||
      f.action === 'walkB' ||
      f.action === 'crouch' ||
      f.action === 'block' ||
      f.action === 'crouchBlock'
    ) {
      if (Math.abs(opp.x - f.x) > 8) {
        f.facing = opp.x >= f.x ? 1 : -1;
      }
    }
  }

  private getActiveWindow(move: MoveDef, frame: number): boolean {
    if (move.multiHitFrames && move.multiHitFrames.length > 0) {
      return move.multiHitFrames.some((start) => frame >= start && frame < start + 3);
    }
    return frame >= move.startup && frame < move.startup + move.active;
  }

  private getCurrentHitIndex(move: MoveDef, frame: number): number {
    if (move.multiHitFrames && move.multiHitFrames.length > 0) {
      for (let i = move.multiHitFrames.length - 1; i >= 0; i--) {
        if (frame >= move.multiHitFrames[i] && frame < move.multiHitFrames[i] + 3) {
          return i + 1;
        }
      }
      return 0;
    }
    return frame >= move.startup && frame < move.startup + move.active ? 1 : 0;
  }

  private checkMeleeHit(att: FighterState, def: FighterState): void {
    if (att.action !== 'attack' || !att.move) return;
    const move = att.move;
    if (move.projectile && move.kind !== 'super') {
      // Projectile moves still have close melee hitbox except Kane's shockwave is handled by projectile too
      if (att.moveHitCount > 0) return;
    }
    if (!this.getActiveWindow(move, att.actionFrame)) return;

    const hitIdx = this.getCurrentHitIndex(move, att.actionFrame);
    if (hitIdx <= att.moveHitCount) return;

    if (def.invulnTimer > 0 || def.action === 'knockdown' || def.action === 'ko') return;

    // Build hitbox in world coords
    const hb = move.hitbox;
    const ax = att.facing === 1 ? att.x + hb.offsetX : att.x - hb.offsetX - hb.width;
    const ay = att.y + hb.offsetY;

    // Defender hurtbox
    const hurtW = def.def.width;
    const hurtH = def.action === 'crouch' || def.action === 'crouchBlock' ? def.def.height * 0.64 : def.def.height * 0.92;
    const bx = def.x - hurtW * 0.5;
    const by = def.y - hurtH;

    if (!rectsOverlap(ax, ay, hb.width, hb.height, bx, by, hurtW, hurtH)) return;

    att.moveHitCount = hitIdx;
    const hitX = clamp((att.x + def.x) * 0.5, bx + 6, bx + hurtW - 6);
    const hitY = clamp(ay + hb.height * 0.45, by + 16, def.y - 24);

    const isFinalMultiHit = !move.multiHitFrames || hitIdx >= move.multiHitFrames.length;
    this.applyAttackImpact(att, def, move, hitX, hitY, isFinalMultiHit, false);
  }

  private applyAttackImpact(
    att: FighterState,
    def: FighterState,
    move: MoveDef,
    hitX: number,
    hitY: number,
    isFinalHit: boolean,
    isProjectile: boolean
  ): void {
    // Check Parry first!
    const canDefend =
      def.action !== 'hitstun' &&
      def.action !== 'dizzy' &&
      def.action !== 'knockdown' &&
      def.action !== 'attack' &&
      def.action !== 'rollF' &&
      def.action !== 'rollB';

    const holdingBack = def.facing === 1 ? def.prevInput.left : def.prevInput.right;
    const blockingInput = holdingBack || def.prevInput.guard || def.action === 'block' || def.action === 'crouchBlock';

    if (canDefend && def.parryWindow > 0) {
      def.action = 'parry';
      def.actionFrame = 0;
      def.parryWindow = 0;
      def.parrySuccessTimer = 24;
      def.parryCountRound += 1;
      def.meter = Math.min(MAX_METER, def.meter + 18);
      def.guard = Math.min(MAX_GUARD, def.guard + 22);
      def.hitstop = 8;
      att.hitstop = 8;
      def.score += 500;
      if (def.slot === 0) this.p1Score = def.score;
      else this.p2Score = def.score;

      soundEngine.playParry();
      this.spawnRing(hitX, hitY, '#38bdf8', 95);
      this.spawnBurstSparks(hitX, hitY, '#bae6fd', 18);
      this.addCallout(def.slot, 'PARRY!', '#38bdf8');
      this.triggerShake(4, 5);
      att.moveBlocked = true;
      return;
    }

    // Check normal block (lows require crouch guard, overheads require standing guard)
    const crouchBlocking = def.prevInput.down && blockingInput;
    const standBlocking = !def.prevInput.down && blockingInput;
    const heightBlocked =
      move.height === 'mid'
        ? blockingInput
        : move.height === 'low'
          ? crouchBlocking
          : standBlocking;

    // Armor absorb check (e.g., Kane Iron Freight & EX moves)
    const hasArmor =
      def.action === 'attack' &&
      def.move?.armorFrames &&
      def.actionFrame >= def.move.armorFrames[0] &&
      def.actionFrame <= def.move.armorFrames[1] &&
      move.kind !== 'super';

    if (canDefend && heightBlocked && def.y >= GROUND_Y - 10) {
      def.guard = Math.max(0, def.guard - move.guardDamage);
      att.moveBlocked = true;
      att.moveConnected = true;
      att.meter = Math.min(MAX_METER, att.meter + Math.round(move.meterGain * 0.5));
      def.meter = Math.min(MAX_METER, def.meter + 4);
      def.hitstop = Math.max(2, move.hitstop - 1);
      att.hitstop = Math.max(2, move.hitstop - 1);

      if (move.chipDamage > 0 && def.hp > 1) {
        def.hp = Math.max(1, def.hp - move.chipDamage);
      }

      if (def.guard <= 0) {
        // GUARD CRUSH!
        def.action = 'dizzy';
        def.actionFrame = 0;
        def.dizzyTimer = 115;
        def.vx = att.facing * 240;
        soundEngine.playGuardBreak();
        this.spawnRing(hitX, hitY, '#ef4444', 120);
        this.spawnBurstSparks(hitX, hitY, '#fca5a5', 22);
        this.addCallout(def.slot, 'GUARD CRUSH!', '#ef4444');
        this.triggerShake(9, 10);
      } else {
        def.action = 'blockstun';
        def.stunTimer = move.blockstun;
        def.vx = att.facing * Math.max(100, move.knockbackX * 0.55);
        soundEngine.playBlock();
        this.spawnBurstSparks(hitX, hitY, '#93c5fd', 10);
      }
      return;
    }

    // Counter hit bonus if defender was in attack startup!
    const isCounter = def.action === 'attack' && def.move && def.actionFrame < def.move.startup;

    // Damage calculation with combo scaling, MAX boost, loop difficulty & counter bonus
    att.comboCount += 1;
    att.comboTimer = 60;
    if (att.comboCount > att.maxComboRound) att.maxComboRound = att.comboCount;
    att.comboScaling = Math.max(0.38, 1 - (att.comboCount - 1) * 0.085);

    const maxBoost = att.maxModeActive ? 1.2 : 1.0;
    const counterBoost = isCounter ? 1.22 : 1.0;
    const cpuDmgScale =
      att.isCpu && this.mode !== 'versus'
        ? this.difficulty === 'easy'
          ? 0.72
          : this.difficulty === 'normal'
            ? 0.9
            : this.difficulty === 'hard'
              ? 1.06
              : 1.18
        : 1.0;
    const loopDmgScale = att.isCpu && this.mode !== 'versus' ? 1 + (this.loopNumber - 1) * 0.1 : 1.0;
    const rawDamage = move.damage * att.comboScaling * maxBoost * counterBoost * cpuDmgScale * loopDmgScale;
    const dmg = Math.max(8, Math.round(rawDamage));

    def.hp = Math.max(0, def.hp - dmg);
    att.comboDamage += dmg;
    att.moveConnected = true;
    att.lastMoveWasFinisher = move.kind === 'ex' || move.kind === 'super';

    // Score award
    const scoreBase = move.kind === 'super' ? 320 : move.kind === 'ex' ? 200 : move.kind === 'special' ? 140 : 85;
    const earned = Math.round(scoreBase * (1 + (att.comboCount - 1) * 0.25) * (1 + (this.loopNumber - 1) * 0.5));
    att.score += earned;
    if (att.slot === 0) this.p1Score = att.score;
    else this.p2Score = att.score;

    // Meter gain
    att.meter = Math.min(MAX_METER, att.meter + move.meterGain);
    def.meter = Math.min(MAX_METER, def.meter + Math.round(move.meterGain * 0.65));

    // Visual & Audio feedback
    const weight =
      move.kind === 'super' ? 'super' : move.kind === 'ex' || move.kind === 'special' ? 'special' : move.id.includes('heavy') || move.id.includes('Heavy') ? 'heavy' : 'light';
    soundEngine.playHit(weight);

    this.spawnBurstSparks(hitX, hitY, move.fxColor, weight === 'super' ? 24 : weight === 'special' ? 16 : 11);
    if (weight === 'special' || weight === 'super' || isCounter) {
      this.spawnRing(hitX, hitY, isCounter ? '#f43f5e' : move.fxColor, weight === 'super' ? 115 : 74);
    }

    if (isCounter) {
      this.addCallout(att.slot, 'COUNTER!', '#fb7185');
    } else if (move.kind === 'super' && hitIdxLabel(att.moveHitCount) === 1) {
      this.addCallout(att.slot, 'CLIMAX!', '#fde047');
    }

    if (hasArmor) {
      // Defender absorbs hitstun, flashes gold
      def.flashTimer = 8;
      def.hitFlashColor = '#fbbf24';
      this.addCallout(def.slot, 'ARMOR!', '#fbbf24');
      this.triggerShake(4, 4);
      return;
    }

    def.flashTimer = 7;
    def.hitFlashColor = '#ffffff';
    att.hitstop = move.hitstop;
    def.hitstop = move.hitstop;

    const launchIt = (move.launch || def.y < GROUND_Y - 12 || (move.knockdown && isFinalHit)) && isFinalHit;
    if (launchIt) {
      def.action = 'hitstun';
      def.stunTimer = Math.max(move.hitstun, 34);
      def.vx = att.facing * (move.knockbackX + 40);
      def.vy = move.knockbackY < -200 ? move.knockbackY : -410;
      def.y = Math.min(def.y, GROUND_Y - 4);
      def.juggleHits += 1;
    } else if (move.sweep && isFinalHit) {
      def.action = 'hitstun';
      def.stunTimer = 30;
      def.vx = att.facing * move.knockbackX;
      def.vy = -340;
      def.y = Math.min(def.y, GROUND_Y - 4);
    } else {
      def.action = 'hitstun';
      def.stunTimer = move.hitstun;
      def.vx = att.facing * (isProjectile ? move.knockbackX * 0.72 : move.knockbackX);
      if (def.y < GROUND_Y - 4) {
        def.vy = -260;
      }
    }

    const shakeMag = weight === 'super' ? 14 : weight === 'special' ? 9 : weight === 'heavy' ? 6 : 3;
    this.triggerShake(shakeMag, weight === 'super' ? 10 : 6);
    if (weight === 'super') {
      this.flashColor = move.fxColor;
      this.flashAlpha = 0.24;
    }
  }

  private spawnProjectile(f: FighterState, move: MoveDef, input: InputState): void {
    if (!move.projectile) return;
    const p = move.projectile;
    let dx: number = f.facing;
    let dy = 0;
    if (this.gameOptions.directionalPowerThrows) {
      if (input.left || input.right) dx = input.right ? 1 : -1;
      if (input.up || input.down) dy = input.down ? 1 : -1;
      if (!input.left && !input.right && (input.up || input.down)) dx = 0;
    }
    const length = Math.hypot(dx, dy) || 1;
    dx /= length;
    dy /= length;
    const fanAngles = this.gameOptions.multiPowerThrows ? [-0.2, 0, 0.2] : [0];
    for (const fan of fanAngles) {
      const cos = Math.cos(fan);
      const sin = Math.sin(fan);
      const vx = (dx * cos - dy * sin) * p.speedX;
      const vy = (dx * sin + dy * cos) * p.speedX + (p.speedY ?? 0);
      this.projectiles.push({
        id: this.nextProjId++,
        ownerSlot: f.slot,
        x: f.x + f.facing * p.offsetX,
        y: p.groundHug ? GROUND_Y + p.offsetY : f.y + p.offsetY,
        vx,
        vy: p.groundHug ? (p.speedY ?? 0) : vy,
        facing: (vx > 0 ? 1 : vx < 0 ? -1 : f.facing) as 1 | -1,
        width: p.width,
        height: p.height,
        color: p.color,
        secondaryColor: p.secondaryColor,
        style: p.style,
        damage: move.damage,
        chipDamage: move.chipDamage,
        guardDamage: move.guardDamage,
        hitstun: move.hitstun,
        blockstun: move.blockstun,
        hitstop: move.hitstop,
        knockbackX: move.knockbackX,
        knockbackY: move.knockbackY,
        launch: !!move.launch,
        knockdown: !!move.knockdown,
        hitsLeft: p.hits,
        life: p.life,
        maxLife: p.life,
        pierce: !!p.pierce,
        hitCooldown: 0,
        isEx: move.kind === 'ex',
      });
    }
    soundEngine.playProjectile();
    this.spawnRing(f.x + f.facing * p.offsetX, f.y + p.offsetY, p.color, 42);
  }

  private updateProjectiles(): void {
    // Projectile vs Projectile clash
    for (let i = 0; i < this.projectiles.length; i++) {
      const a = this.projectiles[i];
      if (a.life <= 0) continue;
      for (let j = i + 1; j < this.projectiles.length; j++) {
        const b = this.projectiles[j];
        if (b.life <= 0 || a.ownerSlot === b.ownerSlot) continue;
        if (
          rectsOverlap(
            a.x - a.width * 0.5,
            a.y - a.height * 0.5,
            a.width,
            a.height,
            b.x - b.width * 0.5,
            b.y - b.height * 0.5,
            b.width,
            b.height
          )
        ) {
          this.spawnBurstSparks((a.x + b.x) * 0.5, (a.y + b.y) * 0.5, '#fde047', 16);
          this.spawnRing((a.x + b.x) * 0.5, (a.y + b.y) * 0.5, '#ffffff', 52);
          soundEngine.playBlock();
          if (!a.pierce || b.pierce) a.life = 0;
          if (!b.pierce || a.pierce) b.life = 0;
        }
      }
    }

    for (const p of this.projectiles) {
      p.x += p.vx * FIXED_DT;
      p.y += p.vy * FIXED_DT;
      p.life--;
      if (p.hitCooldown > 0) p.hitCooldown--;

      // Trail particle
      if (this.frameCount % 2 === 0) {
        this.spawnParticle({
          x: p.x - p.facing * p.width * 0.28,
          y: p.y + (Math.random() - 0.5) * p.height * 0.45,
          vx: -p.facing * (40 + Math.random() * 60),
          vy: (Math.random() - 0.5) * 40,
          size: 5 + Math.random() * 6,
          color: p.color,
          alpha: 0.72,
          life: 14,
          maxLife: 14,
          kind: 'ember',
        });
      }

      if (p.x < -120 || p.x > 1400) {
        p.life = 0;
        continue;
      }

      if (p.hitCooldown > 0) continue;

      const att = this.fighters[p.ownerSlot];
      const def = this.fighters[p.ownerSlot === 0 ? 1 : 0];
      if (def.invulnTimer > 0 || def.action === 'knockdown' || def.action === 'ko') continue;

      const hurtW = def.def.width;
      const hurtH = def.action === 'crouch' || def.action === 'crouchBlock' ? def.def.height * 0.65 : def.def.height * 0.9;
      if (
        rectsOverlap(
          p.x - p.width * 0.5,
          p.y - p.height * 0.5,
          p.width,
          p.height,
          def.x - hurtW * 0.5,
          def.y - hurtH,
          hurtW,
          hurtH
        )
      ) {
        const fakeMove: MoveDef = {
          id: 'projectile',
          name: 'PROJECTILE',
          kind: p.isEx ? 'ex' : 'special',
          pose: 'special1',
          startup: 1,
          active: 1,
          recovery: 1,
          damage: p.damage,
          chipDamage: p.chipDamage,
          guardDamage: p.guardDamage,
          meterGain: 6,
          meterCost: 0,
          hitstun: p.hitstun,
          blockstun: p.blockstun,
          hitstop: p.hitstop,
          knockbackX: p.knockbackX,
          knockbackY: p.knockbackY,
          launch: p.launch,
          knockdown: p.knockdown,
          height: p.style === 'shockwave' ? 'low' : 'mid',
          hitbox: { offsetX: 0, offsetY: 0, width: p.width, height: p.height },
          fxColor: p.color,
        };
        this.applyAttackImpact(att, def, fakeMove, p.x, p.y, p.hitsLeft <= 1, true);
        p.hitsLeft -= 1;
        p.hitCooldown = 8;
        if (p.hitsLeft <= 0) {
          p.life = 0;
        }
      }
    }

    this.projectiles = this.projectiles.filter((p) => p.life > 0);
  }

  private hasLivingTeammate(f: FighterState): boolean {
    return f.team.some((_, idx) => idx !== f.teamIndex && !f.eliminated[idx]);
  }

  private getNextTeammateIndex(f: FighterState): number {
    for (let offset = 1; offset < f.team.length; offset++) {
      const idx = (f.teamIndex + offset) % f.team.length;
      if (!f.eliminated[idx]) return idx;
    }
    return f.teamIndex;
  }

  private summonStriker(owner: FighterState, opp: FighterState): void {
    const nextIdx = this.getNextTeammateIndex(owner);
    if (nextIdx === owner.teamIndex) return;
    const def = FIGHTER_MAP[owner.team[nextIdx]];
    owner.assistCooldown = ASSIST_COOLDOWN;

    const startX = owner.facing === 1 ? owner.x - 190 : owner.x + 190;
    this.strikers.push({
      slot: owner.slot,
      def,
      x: clamp(startX, STAGE_LEFT, STAGE_RIGHT),
      y: GROUND_Y - 120,
      vx: owner.facing * 520,
      vy: 0,
      facing: opp.x >= startX ? 1 : -1,
      phase: 'enter',
      timer: 0,
      hitDone: false,
      move: def.moves.assist,
    });
    this.addCallout(owner.slot, `ASSIST: ${def.name}!`, def.palette.energy);
    soundEngine.playWhoosh(true);
    this.spawnRing(owner.x, owner.y - 90, def.palette.energy, 70);
  }

  private performTagSwap(owner: FighterState): void {
    const nextIdx = this.getNextTeammateIndex(owner);
    if (nextIdx === owner.teamIndex) return;
    owner.teamHp[owner.teamIndex] = owner.hp;
    owner.teamIndex = nextIdx;
    const newDef = FIGHTER_MAP[owner.team[nextIdx]];
    const hpBoost =
      owner.isCpu && this.mode !== 'versus' ? 1 + (this.loopNumber - 1) * 0.14 + this.stageIndex * 0.03 : 1;
    owner.def = newDef;
    owner.maxHp = Math.round(newDef.maxHp * hpBoost);
    owner.hp = Math.min(owner.maxHp, owner.teamHp[nextIdx] || owner.maxHp);
    owner.displayHp = owner.hp;
    owner.tagCooldown = TAG_COOLDOWN;
    owner.assistCooldown = Math.max(owner.assistCooldown, 120);
    owner.invulnTimer = 26;
    this.spawnBurstSparks(owner.x, owner.y - 95, newDef.palette.energy, 20);
    this.spawnRing(owner.x, owner.y - 95, '#ffffff', 96);
    this.addCallout(owner.slot, `TAG IN: ${newDef.name}!`, newDef.palette.energy);
    soundEngine.playRoundChime(false);
  }

  private updateStrikers(): void {
    for (const s of this.strikers) {
      s.timer++;
      const opp = this.fighters[s.slot === 0 ? 1 : 0];
      if (s.phase === 'enter') {
        s.x += s.vx * FIXED_DT;
        s.y = lerp(s.y, GROUND_Y, 0.22);
        if (s.timer >= 14) {
          s.phase = 'attack';
          s.timer = 0;
          s.y = GROUND_Y;
          s.vx = 0;
          s.facing = opp.x >= s.x ? 1 : -1;
          if (s.move.projectile) {
            this.projectiles.push({
              id: this.nextProjId++,
              ownerSlot: s.slot,
              x: s.x + s.facing * s.move.projectile.offsetX,
              y: s.y + s.move.projectile.offsetY,
              vx: s.facing * s.move.projectile.speedX,
              vy: 0,
              facing: s.facing,
              width: s.move.projectile.width,
              height: s.move.projectile.height,
              color: s.move.projectile.color,
              secondaryColor: s.move.projectile.secondaryColor,
              style: s.move.projectile.style,
              damage: s.move.damage,
              chipDamage: s.move.chipDamage,
              guardDamage: s.move.guardDamage,
              hitstun: s.move.hitstun,
              blockstun: s.move.blockstun,
              hitstop: s.move.hitstop,
              knockbackX: s.move.knockbackX,
              knockbackY: s.move.knockbackY,
              launch: !!s.move.launch,
              knockdown: false,
              hitsLeft: 1,
              life: s.move.projectile.life,
              maxLife: s.move.projectile.life,
              pierce: false,
              hitCooldown: 0,
              isEx: false,
            });
            soundEngine.playProjectile();
          }
        }
      } else if (s.phase === 'attack') {
        if (!s.move.projectile && !s.hitDone && s.timer >= 4 && s.timer <= 16) {
          s.x += s.facing * 420 * FIXED_DT;
          if (Math.abs(s.x - opp.x) < 110 && opp.invulnTimer <= 0) {
            s.hitDone = true;
            this.applyAttackImpact(this.fighters[s.slot], opp, s.move, opp.x, opp.y - 90, true, false);
          }
        }
        if (s.timer >= 24) {
          s.phase = 'exit';
          s.timer = 0;
          s.vx = -s.facing * 520;
          s.vy = -440;
        }
      } else {
        s.x += s.vx * FIXED_DT;
        s.y += s.vy * FIXED_DT;
        s.vy += 1200 * FIXED_DT;
      }
    }
    this.strikers = this.strikers.filter((s) => s.phase !== 'exit' || s.timer < 28);
  }

  private handleFighterDowned(): void {
    const [p1, p2] = this.fighters;
    const p1Down = p1.hp <= 0;
    const p2Down = p2.hp <= 0;

    if (p1Down && p1.hp === 0 && !p2Down && p2.hp === p2.maxHp) {
      // CPU got a perfect
    } else if (p2Down && !p1Down && p1.hp === p1.maxHp) {
      this.perfectRoundWon = true;
    }

    p1.teamHp[p1.teamIndex] = Math.max(0, p1.hp);
    p2.teamHp[p2.teamIndex] = Math.max(0, p2.hp);

    if (p1Down) {
      p1.action = 'ko';
      p1.actionFrame = 0;
      p1.vx = -p1.facing * 260;
      p1.vy = -340;
      p1.eliminated[p1.teamIndex] = true;
    }
    if (p2Down) {
      p2.action = 'ko';
      p2.actionFrame = 0;
      p2.vx = -p2.facing * 260;
      p2.vy = -340;
      p2.eliminated[p2.teamIndex] = true;
    }

    this.phase = 'ko';
    this.phaseTimer = 110;
    this.slowMoTimer = 1.45;
    this.triggerShake(18, 18);
    this.flashColor = '#ffffff';
    this.flashAlpha = 0.52;
    this.bannerText = p1Down && p2Down ? 'DOUBLE K.O.!' : 'K.O.!';
    this.bannerSubtext =
      p1Down && !p2Down ? `${p2.def.name} TAKES IT` : !p1Down && p2Down ? `${p1.def.name} DOMINATES` : 'DRAW';
    this.bannerAccent = '#ef4444';
    soundEngine.playKo();
    this.emitHud(true);
  }

  private triggerTimeOver(): void {
    const [p1, p2] = this.fighters;
    this.phase = 'timeOver';
    this.phaseTimer = 95;
    this.bannerText = 'TIME OVER';
    const p1Ratio = p1.hp / p1.maxHp;
    const p2Ratio = p2.hp / p2.maxHp;
    if (p1Ratio > p2Ratio) {
      this.bannerSubtext = `${p1.def.name} WINS DECISION`;
      p2.eliminated[p2.teamIndex] = true;
    } else if (p2Ratio > p1Ratio) {
      this.bannerSubtext = `${p2.def.name} WINS DECISION`;
      p1.eliminated[p1.teamIndex] = true;
    } else {
      this.bannerSubtext = 'DRAW';
    }
    this.bannerAccent = '#fbbf24';
    soundEngine.playRoundChime(false);
    this.emitHud(true);
  }

  private handlePostKo(): void {
    const [p1, p2] = this.fighters;
    const p1Down = p1.hp <= 0 || (this.phase === 'timeOver' && p1.hp / p1.maxHp < p2.hp / p2.maxHp);
    const p2Down = p2.hp <= 0 || (this.phase === 'timeOver' && p2.hp / p2.maxHp < p1.hp / p1.maxHp);

    // Team 3v3 relay check!
    if (this.mode === 'team') {
      const p1AliveLeft = p1.eliminated.some((e) => !e);
      const p2AliveLeft = p2.eliminated.some((e) => !e);

      if (p1AliveLeft && p2AliveLeft && (p1Down || p2Down)) {
        if (p1Down) {
          this.swapInNextAlive(p1);
        } else {
          // Survivor recovers small vitality between relays (classic KOF!)
          p1.hp = Math.min(p1.maxHp, p1.hp + Math.round(p1.maxHp * 0.22));
          p1.displayHp = p1.hp;
        }
        if (p2Down) {
          this.swapInNextAlive(p2);
        } else {
          p2.hp = Math.min(p2.maxHp, p2.hp + Math.round(p2.maxHp * 0.22));
          p2.displayHp = p2.hp;
        }
        p1.x = 390;
        p2.x = 890;
        p1.y = GROUND_Y;
        p2.y = GROUND_Y;
        p1.vx = 0;
        p1.vy = 0;
        p2.vx = 0;
        p2.vy = 0;
        p1.move = null;
        p2.move = null;
        p1.stunTimer = 0;
        p2.stunTimer = 0;
        p1.dizzyTimer = 0;
        p2.dizzyTimer = 0;
        p1.knockdownTimer = 0;
        p2.knockdownTimer = 0;
        p1.hitstop = 0;
        p2.hitstop = 0;
        p1.action = 'intro';
        p2.action = 'intro';
        p1.actionFrame = 0;
        p2.actionFrame = 0;
        p1.facing = 1;
        p2.facing = -1;
        p1.comboCount = 0;
        p2.comboCount = 0;
        p1.comboDamage = 0;
        p2.comboDamage = 0;
        p1.maxModeActive = false;
        p2.maxModeActive = false;
        p1.maxModeTimer = 0;
        p2.maxModeTimer = 0;
        p1.guard = MAX_GUARD;
        p2.guard = MAX_GUARD;
        p1.buffer = emptyBuffer();
        p2.buffer = emptyBuffer();
        this.projectiles = [];
        this.strikers = [];
        this.timer = ROUND_TIME;
        this.phase = 'teamSwap';
        this.phaseTimer = 75;
        this.bannerText = 'NEXT CHALLENGER';
        this.bannerSubtext = `${p1.def.name}  VS  ${p2.def.name}`;
        this.bannerAccent = '#38bdf8';
        this.emitHud(true);
        return;
      }

      if (!p1AliveLeft && !p2AliveLeft) {
        this.finishStage(null, 'DOUBLE ELIMINATION');
      } else if (!p2AliveLeft) {
        p1.roundsWon = 2;
        this.finishStage(0, 'TEAM VICTORY');
      } else {
        p2.roundsWon = 2;
        this.finishStage(1, 'TEAM DEFEAT');
      }
      return;
    }

    // Standard Best-of-3 rounds (Arcade 1v1 / 2P Versus)
    if (p1Down && !p2Down) p2.roundsWon += 1;
    else if (p2Down && !p1Down) p1.roundsWon += 1;
    else if (!p1Down && !p2Down) {
      // Exact draw — replay round without crowning both
    } else {
      p1.roundsWon = Math.min(1, p1.roundsWon + 1);
      p2.roundsWon = Math.min(1, p2.roundsWon + 1);
    }

    if (p1.roundsWon >= 2 || p2.roundsWon >= 2) {
      const winner: 0 | 1 = p1.roundsWon >= 2 ? 0 : 1;
      this.fighters[winner].action = 'victory';
      this.finishStage(winner, this.perfectRoundWon && winner === 0 ? 'PERFECT VICTORY' : 'K.O. VICTORY');
      return;
    }

    this.phase = 'roundOver';
    this.phaseTimer = 60;
    const roundWinner = p2Down && !p1Down ? p1.def.name : p1Down && !p2Down ? p2.def.name : 'DRAW';
    this.bannerText = roundWinner === 'DRAW' ? 'DRAW ROUND' : `${roundWinner} WINS`;
    this.bannerSubtext = `ROUND ${this.roundNumber + 1} INCOMING`;
    this.bannerAccent = '#fbbf24';
    this.emitHud(true);
  }

  private swapInNextAlive(f: FighterState): void {
    const nextIdx = f.eliminated.findIndex((dead) => !dead);
    if (nextIdx === -1) return;
    f.teamIndex = nextIdx;
    const newDef = FIGHTER_MAP[f.team[nextIdx]];
    const hpBoost = f.isCpu && this.mode !== 'versus' ? 1 + (this.loopNumber - 1) * 0.14 + this.stageIndex * 0.03 : 1;
    f.def = newDef;
    f.maxHp = Math.round(newDef.maxHp * hpBoost);
    f.hp = f.maxHp;
    f.displayHp = f.maxHp;
    f.guard = MAX_GUARD;
    f.meter = Math.min(MAX_METER, f.meter + 25);
    f.action = 'intro';
    f.actionFrame = 0;
    f.move = null;
    f.dizzyTimer = 0;
    f.stunTimer = 0;
    f.knockdownTimer = 0;
    if (f.slot === 1 && this.gameOptions.halfOpponentHealth) {
      f.hp = Math.ceil(f.maxHp * 0.5);
      f.displayHp = f.hp;
      f.teamHp[f.teamIndex] = f.hp;
    }
    if (this.gameOptions.infiniteMax && !f.isCpu) {
      f.meter = MAX_METER;
      f.maxModeActive = true;
      f.maxModeTimer = MAX_MODE_DURATION;
    }
  }

  private advanceAfterRoundOver(): void {
    const [p1, p2] = this.fighters;
    this.roundNumber += 1;
    p1.hp = p1.maxHp;
    p1.displayHp = p1.maxHp;
    p2.hp = p2.maxHp;
    p2.displayHp = p2.maxHp;
    p1.eliminated = p1.team.map(() => false);
    p2.eliminated = p2.team.map(() => false);
    this.positionForRoundStart();
    soundEngine.playRoundChime(false);
    this.emitHud(true);
  }

  private finishStage(winner: 0 | 1 | null, reason: string): void {
    this.winnerSlot = winner;
    this.winReason = reason;

    if (this.mode === 'versus') {
      this.screen = 'victory';
      this.emitHud(true);
      return;
    }

    if (winner === 0) {
      const [p1] = this.fighters;
      const stageNum = this.stageIndex + 1;
      const baseWin = 2500 * stageNum;
      const timeBonus = this.timer * 50;
      const healthBonus = Math.round((p1.hp / p1.maxHp) * 2000);
      const perfectBonus = this.perfectRoundWon ? 3000 : 0;
      const comboBonus = p1.maxComboRound * 300;
      const parryBonus = p1.parryCountRound * 400;
      const finisherBonus = p1.lastMoveWasFinisher ? 1500 : 0;
      const multiplier = 1 + (this.loopNumber - 1) * 0.5;
      const stageTotal = Math.round(
        (baseWin + timeBonus + healthBonus + perfectBonus + comboBonus + parryBonus + finisherBonus) * multiplier
      );
      this.p1Score += stageTotal;
      p1.score = this.p1Score;

      let newHighScore = false;
      if (this.p1Score > this.highScore) {
        this.highScore = this.p1Score;
        saveHighScore(this.highScore);
        newHighScore = true;
      }

      this.breakdown = {
        stageName: this.currentStage.name,
        stageNumber: stageNum,
        loopNumber: this.loopNumber,
        baseWin,
        timeBonus,
        healthBonus,
        perfectBonus,
        comboBonus,
        parryBonus,
        finisherBonus,
        multiplier,
        stageTotal,
        totalScore: this.p1Score,
        newHighScore,
      };

      if (this.stageIndex === STAGES.length - 1) {
        this.screen = 'victory';
      } else {
        this.screen = 'stageClear';
      }
      soundEngine.playRoundChime(true);
    } else {
      this.screen = 'continue';
      this.continueCountdown = 10;
      soundEngine.playKo();
    }
    this.emitHud(true);
  }

  private updateCamera(): void {
    const [p1, p2] = this.fighters;
    const midX = (p1.x + p2.x) * 0.5;
    const dist = Math.abs(p1.x - p2.x);
    // Tighter cinematic framing keeps the enlarged, larger-than-life fighters prominent.
    const targetZoom = clamp(1.23 - (dist - 220) / 1600, 1.08, 1.23);
    this.cameraZoom = lerp(this.cameraZoom, targetZoom, 0.08);
    const halfViewW = 640 / this.cameraZoom;
    const targetX = clamp(midX, halfViewW, 1280 - halfViewW);
    this.cameraX = lerp(this.cameraX, targetX, 0.14);
    const highest = Math.min(p1.y, p2.y);
    const lift = Math.max(0, (GROUND_Y - highest) * 0.16);
    this.cameraY = lerp(this.cameraY, 360 - lift, 0.12);
  }

  private triggerShake(magnitude: number, frames: number): void {
    this.shakeMagnitude = Math.max(this.shakeMagnitude, magnitude);
    this.shakeTime = Math.max(this.shakeTime, frames);
  }

  private spawnParticle(p: Particle): void {
    if (this.particles.length > 220) this.particles.shift();
    this.particles.push(p);
  }

  private spawnBurstSparks(x: number, y: number, color: string, count: number): void {
    for (let i = 0; i < count; i++) {
      const ang = Math.random() * Math.PI * 2;
      const spd = 160 + Math.random() * 440;
      this.spawnParticle({
        x,
        y,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd,
        size: 3 + Math.random() * 6,
        color: i % 3 === 0 ? '#ffffff' : color,
        alpha: 1,
        life: 16 + Math.floor(Math.random() * 14),
        maxLife: 30,
        gravity: 340,
        kind: i % 2 === 0 ? 'spark' : 'shard',
        angle: ang,
      });
    }
  }

  private spawnRing(x: number, y: number, color: string, maxRadius: number): void {
    this.spawnParticle({
      x,
      y,
      vx: 0,
      vy: 0,
      size: maxRadius,
      color,
      alpha: 0.95,
      life: 16,
      maxLife: 16,
      kind: 'ring',
    });
  }

  private spawnDust(x: number, y: number, count: number): void {
    for (let i = 0; i < count; i++) {
      this.spawnParticle({
        x: x + (Math.random() - 0.5) * 44,
        y: y - 4,
        vx: (Math.random() - 0.5) * 180,
        vy: -40 - Math.random() * 80,
        size: 8 + Math.random() * 14,
        color: '#e2e8f0',
        alpha: 0.45,
        life: 20 + Math.floor(Math.random() * 12),
        maxLife: 32,
        kind: 'dust',
      });
    }
  }

  private addCallout(slot: 0 | 1, label: string, color: string): void {
    const id = this.nextCalloutId++;
    this.callouts.push({ slot, label, color, id });
    if (this.callouts.length > 4) this.callouts.shift();
    window.setTimeout(() => {
      this.callouts = this.callouts.filter((c) => c.id !== id);
    }, 950);
  }

  private updateParticles(): void {
    for (const p of this.particles) {
      p.life--;
      p.x += p.vx * FIXED_DT;
      p.y += p.vy * FIXED_DT;
      if (p.gravity) p.vy += p.gravity * FIXED_DT;
      p.alpha = Math.max(0, p.life / p.maxLife);
    }
    this.particles = this.particles.filter((p) => p.life > 0);
  }

  private toHudFighter(f: FighterState): FighterHudSnapshot {
    return {
      id: f.def.id,
      name: f.def.name,
      title: f.def.title,
      portrait: f.def.portrait,
      hp: Math.ceil(f.hp),
      maxHp: f.maxHp,
      displayHp: Math.ceil(f.displayHp),
      guard: f.guard,
      meter: f.meter,
      maxModeActive: f.maxModeActive,
      maxModeRatio: f.maxModeActive ? f.maxModeTimer / MAX_MODE_DURATION : 0,
      comboCount: f.comboCount,
      comboDamage: f.comboDamage,
      roundsWon: f.roundsWon,
      score: f.score,
      team: f.team.map((id, idx) => ({
        id,
        portrait: FIGHTER_MAP[id].portrait,
        hpRatio: f.eliminated[idx] ? 0 : (f.teamHp[idx] ?? FIGHTER_MAP[id].maxHp) / FIGHTER_MAP[id].maxHp,
        eliminated: f.eliminated[idx],
        active: idx === f.teamIndex,
      })),
      assistReady: f.team.length > 1 && f.assistCooldown <= 0 && this.hasLivingTeammate(f),
      assistCooldownRatio: 1 - f.assistCooldown / ASSIST_COOLDOWN,
      tagReady: f.team.length > 1 && f.tagCooldown <= 0 && this.hasLivingTeammate(f),
      isCpu: f.isCpu,
      accentColor: f.def.palette.energy,
      specialNames: f.def.specialNames,
      dizzy: f.action === 'dizzy',
    };
  }

  public emitHud(force: boolean): void {
    const now = performance.now();
    if (!force && now - this.lastHudEmit < 28) return;
    this.lastHudEmit = now;

    this.onHudUpdate({
      screen: this.screen,
      mode: this.mode,
      difficulty: this.difficulty,
      stage: this.currentStage,
      stageIndex: this.stageIndex,
      loopNumber: this.loopNumber,
      roundNumber: this.roundNumber,
      phase: this.phase,
      timer: this.timer,
      bannerText: this.bannerText,
      bannerSubtext: this.bannerSubtext,
      bannerAccent: this.bannerAccent,
      highScore: Math.max(this.highScore, this.p1Score),
      muted: soundEngine.isMuted(),
      superCutIn: this.superCutIn ? { ...this.superCutIn } : null,
      p1: this.toHudFighter(this.fighters[0]),
      p2: this.toHudFighter(this.fighters[1]),
      breakdown: this.breakdown,
      winnerSlot: this.winnerSlot,
      winReason: this.winReason,
      continueCountdown: this.continueCountdown,
      callouts: [...this.callouts],
    });
  }
}

function hitIdxLabel(n: number): number {
  return n;
}
