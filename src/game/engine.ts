import { FIGHTERS } from './fighters';
import { getStage } from './stages';
import { aiInput, createAiMemory, type AiMemory } from './ai';
import { audio } from './audio';
import {
  GROUND_Y, MAX_X, MIN_X, emptyInput,
  type FighterDef, type FighterId, type FrameData, type HudState, type InputState, type MatchConfig,
} from './types';

export type FighterStateName = 'idle' | 'walk' | 'jump' | 'crouch' | 'attack' | 'hit' | 'block' | 'ko' | 'roll' | 'super' | 'tagin' | 'win' | 'assist';

export interface Particle { x: number; y: number; vx: number; vy: number; life: number; maxLife: number; color: string; size: number; gravity: number; }
export interface Projectile { x: number; y: number; vx: number; owner: 1 | 2; damage: number; life: number; color: string; size: number; hitstun: number; blockstun: number; chip: number; pushback: number; meterGain: number; }

export class FighterEntity {
  def: FighterDef;
  x: number; y: number; vx = 0; vy = 0;
  hp: number; maxHp = 1000;
  meter = 0; maxMode = false; maxModeTimer = 0;
  facing: 1 | -1 = 1;
  state: FighterStateName = 'idle';
  stateTimer = 0;
  attack: FrameData | null = null;
  attackKind = '';
  hasHit = false;
  combo = 0; comboTimer = 0;
  onGround = true;
  blocking = false;
  crouching = false;
  invincible = 0;
  armor = 0;
  rollDir: 1 | -1 = 1;
  prev: InputState = emptyInput();
  lastFwd = -999; lastBack = -999;
  frame = 0;
  flash = 0;
  guardMeter = 100;
  assistCooldown = 0;
  isAssist = false;
  assistTimer = 0;
  superFlash = 0;

  constructor(id: FighterId, x: number, facing: 1 | -1) {
    this.def = FIGHTERS[id];
    this.x = x; this.y = GROUND_Y; this.facing = facing;
    this.hp = this.maxHp;
  }
  get id(): FighterId { return this.def.id; }
  get busy(): boolean {
    return this.state === 'attack' || this.state === 'hit' || this.state === 'block' || this.state === 'ko' || this.state === 'super' || this.state === 'roll' || this.state === 'assist';
  }
  get height(): number {
    if (this.state === 'crouch') return 62;
    if (this.state === 'jump' || !this.onGround) return 96;
    return 92;
  }
  reset(x: number, facing: 1 | -1) {
    this.x = x; this.y = GROUND_Y; this.vx = 0; this.vy = 0;
    this.facing = facing; this.state = 'idle'; this.stateTimer = 0;
    this.attack = null; this.hasHit = false; this.combo = 0; this.comboTimer = 0;
    this.onGround = true; this.blocking = false; this.crouching = false;
    this.invincible = 0; this.armor = 0; this.flash = 0; this.maxMode = false; this.maxModeTimer = 0;
    this.prev = emptyInput();
  }
  totalFrames(d: FrameData) { return d.startup + d.active + d.recovery; }
}

export type EnginePhase = 'intro' | 'fight' | 'roundEnd' | 'matchEnd' | 'paused' | 'stageClear';

export interface EngineCallbacks {
  onHud: (hud: HudState) => void;
  onPhase: (phase: EnginePhase, info: { winner?: 1 | 2 | 0; reason?: string }) => void;
  onStageClear: (breakdown: { stageName: string; timeBonus: number; healthBonus: number; comboBonus: number; perfectBonus: number; total: number; score: number; loop: number }) => void;
}

export class GameEngine {
  config: MatchConfig;
  cb: EngineCallbacks;
  p1: FighterEntity;
  p2: FighterEntity;
  p1Team: FighterEntity[];
  p2Team: FighterEntity[];
  p1Active = 0; p2Active = 0;
  projectiles: Projectile[] = [];
  particles: Particle[] = [];
  cameraX = 0; shake = 0; hitstop = 0; slowmo = 0;
  timer = 99; timerAcc = 0;
  round = 1; wins1 = 0; wins2 = 0;
  score: number;
  combo = 0; comboSide: 1 | 2 | 0 = 0; comboTimer = 0; maxCombo = 0;
  phase: EnginePhase = 'intro';
  phaseTimer = 0;
  frame = 0;
  aiMem: AiMemory = createAiMemory();
  paused = false;
  winner: 1 | 2 | 0 = 0;
  reason = '';
  stageClearSent = false;
  flash = 0;
  rainDrops: { x: number; y: number; v: number }[] = [];
  private hudAcc = 0;

  constructor(config: MatchConfig, cb: EngineCallbacks) {
    this.config = config;
    this.cb = cb;
    this.score = config.score ?? 0;
    this.p1 = new FighterEntity(config.p1Fighter, 360, 1);
    this.p2 = new FighterEntity(config.p2Fighter, 920, -1);
    this.p1Team = config.p1Team.map((id, i) => {
      const e = new FighterEntity(id, 360, 1);
      if (i === 0) { this.p1 = e; }
      return e;
    });
    this.p2Team = config.p2Team.map((id, i) => {
      const e = new FighterEntity(id, 920, -1);
      if (i === 0) { this.p2 = e; }
      return e;
    });
    if (config.mode !== 'team') {
      this.p1Team = [this.p1];
      this.p2Team = [this.p2];
    }
    for (let i = 0; i < 90; i++) this.rainDrops.push({ x: Math.random() * 1280, y: Math.random() * 720, v: 6 + Math.random() * 8 });
    this.resetRound();
  }

  get stage() { return getStage(this.config.stageIndex); }
  get loop() { return this.config.loop ?? 0; }

  resetRound() {
    this.p1.reset(360, 1);
    this.p2.reset(920, -1);
    this.p1.hp = this.p1.maxHp;
    this.p2.hp = this.p2.maxHp;
    // team: restore benched fighters partially
    for (const f of this.p1Team) if (f !== this.p1) f.hp = Math.max(f.hp, 400);
    for (const f of this.p2Team) if (f !== this.p2) f.hp = Math.max(f.hp, 400);
    this.projectiles = [];
    this.particles = [];
    this.timer = 99; this.timerAcc = 0;
    this.combo = 0; this.comboSide = 0; this.comboTimer = 0; this.maxCombo = 0;
    this.phase = 'intro'; this.phaseTimer = 110;
    this.winner = 0; this.reason = '';
    this.hitstop = 0; this.slowmo = 0; this.shake = 0; this.flash = 0;
    this.stageClearSent = false;
    audio.round();
  }

  startFight() {
    if (this.phase === 'intro') {
      this.phase = 'fight';
      this.phaseTimer = 0;
      audio.fight();
    }
  }

  setPaused(p: boolean) {
    if (this.phase === 'fight' || this.phase === 'intro') {
      this.paused = p;
      this.phase = p ? 'paused' : (this.phaseTimer > 0 ? 'intro' : 'fight');
      if (!p && this.phase === 'paused') this.phase = 'fight';
    }
  }

  private spawnParticles(x: number, y: number, color: string, n: number, speed = 6) {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2;
      const s = (0.3 + Math.random() * 0.7) * speed;
      this.particles.push({
        x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s - 2,
        life: 0, maxLife: 18 + Math.random() * 22, color, size: 2 + Math.random() * 4, gravity: 0.25,
      });
    }
  }

  private startAttack(f: FighterEntity, data: FrameData, kind: string) {
    f.state = 'attack';
    f.stateTimer = 0;
    f.attack = data;
    f.attackKind = kind;
    f.hasHit = false;
    if (kind === 'uppercut') { f.vy = -11; f.onGround = false; f.armor = data.startup + 2; }
    if (kind === 'dash') { f.vx = f.facing * 9; f.armor = data.startup + 2; }
    if (kind === 'projectile') {
      // spawn at end of startup handled in update; mark via attackKind
    }
  }

  private trySpecial(f: FighterEntity, input: InputState, owner: 1 | 2) {
    const def = f.def;
    const fwd = f.facing === 1 ? input.right : input.left;
    const back = f.facing === 1 ? input.left : input.right;
    let idx = 0;
    if (input.up) idx = 1;
    else if (back) idx = 2;
    else if (fwd) idx = 0;
    // double-tap detection overrides
    if (this.frame - f.lastFwd < 14 && fwd) idx = 0;
    if (this.frame - f.lastBack < 14 && back) idx = 2;
    const spec = def.specials[idx] ?? def.specials[0];
    if (f.meter < spec.cost) {
      f.meter = Math.min(100, f.meter + 2);
      return;
    }
    f.meter -= spec.cost;
    const dmg = Math.round(spec.data.damage * (f.maxMode ? def.maxMode.bonus : 1));
    const data: FrameData = { ...spec.data, damage: dmg };
    this.startAttack(f, data, spec.kind);
    if (spec.kind === 'projectile') audio.fireball();
    else audio.punch();
    void owner;
  }

  private trySuper(f: FighterEntity) {
    if (f.meter < f.def.super.cost) return;
    f.meter -= f.def.super.cost;
    const dmg = Math.round(f.def.super.data.damage * (f.maxMode ? f.def.maxMode.bonus : 1));
    const data: FrameData = { ...f.def.super.data, damage: dmg };
    f.state = 'super';
    f.stateTimer = 0;
    f.attack = data;
    f.attackKind = f.def.super.kind;
    f.hasHit = false;
    f.superFlash = 20;
    this.flash = 8;
    audio.maxMode();
    this.spawnParticles(f.x, f.y - 60, f.def.palette.glow, 26, 8);
  }

  private tryMaxMode(f: FighterEntity) {
    if (f.meter < 50 || f.maxMode) return;
    f.meter -= 50;
    f.maxMode = true;
    f.maxModeTimer = 600; // 10s
    f.invincible = 12;
    audio.maxMode();
    this.spawnParticles(f.x, f.y - 60, '#ffd166', 30, 9);
    this.shake = Math.max(this.shake, 6);
  }

  private applyHit(att: FighterEntity, def: FighterEntity, data: FrameData, kind: string, side: 1 | 2) {
    if (def.state === 'ko') return;
    const dist = Math.abs(att.x - def.x);
    const inRange = kind === 'projectile' ? true : dist < data.range + 46;
    const yOk = Math.abs((att.y) - (def.y)) < 130 || !def.onGround || !att.onGround;
    if (!inRange || !yOk) return;

    const isBlocking = (def.blocking || def.state === 'block') && def.onGround && def.facing !== att.facing;
    // parry window: guard pressed recently (within 8 frames) and blocking
    const parry = isBlocking && def.prev.guard === false && def.state === 'block';

    if (def.invincible > 0 || def.state === 'roll') {
      this.spawnParticles(def.x, def.y - 50, '#e2e8f0', 8, 4);
      return;
    }

    if (isBlocking) {
      if (parry) {
        def.meter = Math.min(100, def.meter + 15);
        def.guardMeter = Math.min(100, def.guardMeter + 10);
        audio.parry();
        this.spawnParticles(def.x + att.facing * 30, def.y - 60, '#7dd3fc', 14, 6);
        this.score += 50;
        return;
      }
      const chip = Math.round(data.chip * (def.maxMode ? 0.5 : 1));
      def.hp = Math.max(1, def.hp - chip);
      def.state = 'block';
      def.stateTimer = 0;
      def.attack = data;
      def.guardMeter = Math.max(0, def.guardMeter - 12);
      def.vx = att.facing * data.pushback * 0.6;
      def.meter = Math.min(100, def.meter + data.meterGain * 0.6);
      att.meter = Math.min(100, att.meter + data.meterGain * 0.4);
      audio.block();
      this.spawnParticles(def.x + att.facing * 34, def.y - 60, '#94a3b8', 8, 4);
      this.hitstop = Math.max(this.hitstop, 3);
      return;
    }

    const dmg = data.damage;
    def.hp = Math.max(0, def.hp - dmg);
    def.flash = 8;
    def.vx = att.facing * data.pushback;
    if (data.knockdown || kind === 'uppercut' || kind === 'cinematic') {
      def.vy = -7; def.onGround = false;
    }
    def.state = 'hit';
    def.stateTimer = 0;
    def.attack = data;
    def.combo = (def.comboTimer > 0 ? def.combo + 1 : 1);
    def.comboTimer = 70;
    if (side === 1) { this.combo = def.combo; this.comboSide = 1; }
    else { this.combo = def.combo; this.comboSide = 2; }
    this.maxCombo = Math.max(this.maxCombo, this.combo);
    this.comboTimer = 70;
    att.meter = Math.min(100, att.meter + data.meterGain);
    def.meter = Math.min(100, def.meter + data.meterGain * 0.7);
    this.score += dmg * 2 + this.combo * 25;
    audio.punch();
    if (dmg >= 90) audio.heavy();
    this.spawnParticles(def.x + att.facing * 30, def.y - 60, att.def.palette.glow, 12, 6);
    this.hitstop = Math.max(this.hitstop, dmg >= 90 ? 7 : 4);
    this.shake = Math.max(this.shake, dmg >= 90 ? 8 : 4);

    if (def.hp <= 0) this.handleKo(def, side === 1 ? 2 : 1);
  }

  private handleKo(loser: FighterEntity, winnerSide: 1 | 2) {
    loser.state = 'ko';
    loser.stateTimer = 0;
    loser.vy = -9; loser.onGround = false;
    loser.vx = (winnerSide === 1 ? 1 : -1) * 4;
    this.slowmo = 50;
    this.shake = 14;
    audio.ko();
    this.spawnParticles(loser.x, loser.y - 60, '#fbbf24', 30, 9);
    this.winner = winnerSide;
    this.reason = 'KO';
    this.phase = 'roundEnd';
    this.phaseTimer = 130;
    if (winnerSide === 1) this.wins1++; else this.wins2++;
    this.score += 1000;
  }

  private endRoundByTime() {
    const w = this.p1.hp === this.p2.hp ? 0 : this.p1.hp > this.p2.hp ? 1 : 2;
    this.winner = w as 1 | 2 | 0;
    this.reason = 'TIME UP';
    this.phase = 'roundEnd';
    this.phaseTimer = 130;
    if (w === 1) this.wins1++; else if (w === 2) this.wins2++;
    this.score += 500;
  }

  private advanceAfterRound() {
    if (this.wins1 >= 2 || this.wins2 >= 2 || this.config.mode === 'versus') {
      this.phase = 'matchEnd';
      this.phaseTimer = 0;
      this.cb.onPhase('matchEnd', { winner: this.wins1 >= 2 ? 1 : this.wins2 >= 2 ? 2 : this.winner, reason: this.reason });
      return;
    }
    this.round++;
    this.resetRound();
  }

  private teamTagIn(side: 1 | 2) {
    if (this.config.mode !== 'team') return;
    const team = side === 1 ? this.p1Team : this.p2Team;
    const activeIdx = side === 1 ? this.p1Active : this.p2Active;
    const current = team[activeIdx];
    if (current.hp > 0) return;
    const nextIdx = team.findIndex((f, i) => i !== activeIdx && f.hp > 0);
    if (nextIdx === -1) return;
    const next = team[nextIdx];
    next.reset(side === 1 ? 360 : 920, side === 1 ? 1 : -1);
    next.state = 'tagin';
    next.stateTimer = 0;
    next.invincible = 30;
    if (side === 1) { this.p1Active = nextIdx; this.p1 = next; }
    else { this.p2Active = nextIdx; this.p2 = next; }
    // if round ended due to KO but team has backup, continue fight
    if (this.phase === 'roundEnd' && this.phaseTimer > 40) {
      this.phase = 'fight';
      this.phaseTimer = 0;
      this.winner = 0;
      if (side === 1) this.wins1 = Math.max(0, this.wins1 - 1);
      else this.wins2 = Math.max(0, this.wins2 - 1);
    }
  }

  private doAssist(side: 1 | 2) {
    if (this.config.mode !== 'team') return;
    const team = side === 1 ? this.p1Team : this.p2Team;
    const activeIdx = side === 1 ? this.p1Active : this.p2Active;
    const active = team[activeIdx];
    if (active.assistCooldown > 0 || active.state === 'ko') return;
    const bench = team.find((f, i) => i !== activeIdx && f.hp > 0 && f.state !== 'assist');
    if (!bench) return;
    active.assistCooldown = 300;
    bench.state = 'assist';
    bench.stateTimer = 0;
    bench.x = side === 1 ? active.x - 260 : active.x + 260;
    bench.y = GROUND_Y;
    bench.facing = active.facing;
    bench.attack = { startup: 10, active: 8, recovery: 14, damage: 70, range: 110, height: 50, pushback: 10, hitstun: 18, blockstun: 12, chip: 7, meterGain: 10 };
    bench.attackKind = 'dash';
    bench.hasHit = false;
    audio.tag();
    this.spawnParticles(bench.x, bench.y - 50, bench.def.palette.glow, 10, 5);
  }

  private updateFighter(f: FighterEntity, opp: FighterEntity, input: InputState, side: 1 | 2, isCpu: boolean) {
    f.frame++;
    if (f.flash > 0) f.flash--;
    if (f.invincible > 0) f.invincible--;
    if (f.armor > 0) f.armor--;
    if (f.assistCooldown > 0) f.assistCooldown--;
    if (f.comboTimer > 0) { f.comboTimer--; if (f.comboTimer === 0) f.combo = 0; }
    if (f.maxMode) {
      f.maxModeTimer--;
      if (f.maxModeTimer <= 0) f.maxMode = false;
    }
    f.guardMeter = Math.min(100, f.guardMeter + 0.15);

    // facing
    if (f.state !== 'ko' && f.state !== 'attack' && f.state !== 'super' && f.state !== 'hit' && f.state !== 'roll') {
      f.facing = opp.x >= f.x ? 1 : -1;
    }

    const fwdHeld = f.facing === 1 ? input.right : input.left;
    const backHeld = f.facing === 1 ? input.left : input.right;
    const pressed = (k: keyof InputState) => input[k] && !f.prev[k];

    // track double taps
    if (pressed('right') || pressed('left')) {
      const isFwd = (f.facing === 1 && pressed('right')) || (f.facing === -1 && pressed('left'));
      const isBack = (f.facing === 1 && pressed('left')) || (f.facing === -1 && pressed('right'));
      if (isFwd) f.lastFwd = this.frame;
      if (isBack) f.lastBack = this.frame;
    }

    f.blocking = (backHeld || input.guard) && f.onGround && f.state !== 'attack' && f.state !== 'hit' && f.state !== 'ko' && f.state !== 'roll' && f.state !== 'super';
    f.crouching = input.down && f.onGround && !f.busy;

    if (f.state === 'ko') {
      f.stateTimer++;
      f.vy += 0.6;
      f.x += f.vx; f.y += f.vy;
      if (f.y >= GROUND_Y) { f.y = GROUND_Y; f.vy = 0; f.vx *= 0.8; f.onGround = true; }
      f.prev = { ...input };
      return;
    }

    if (f.state === 'tagin') {
      f.stateTimer++;
      if (f.stateTimer > 24) f.state = 'idle';
      f.prev = { ...input };
      return;
    }

    if (f.state === 'assist') {
      f.stateTimer++;
      const d = f.attack!;
      if (f.stateTimer < d.startup) {
        f.x += f.facing * 10;
      } else if (f.stateTimer < d.startup + d.active) {
        f.x += f.facing * 10;
        if (!f.hasHit) {
          const before = opp.hp;
          this.applyHit(f, opp, d, 'dash', side);
          if (opp.hp < before) f.hasHit = true;
        }
      } else if (f.stateTimer > d.startup + d.active + d.recovery) {
        f.state = 'idle';
        f.x = side === 1 ? MIN_X + 40 : MAX_X - 40;
        f.y = GROUND_Y;
      }
      f.x = Math.max(MIN_X, Math.min(MAX_X, f.x));
      f.prev = { ...input };
      return;
    }

    if (f.state === 'roll') {
      f.stateTimer++;
      f.x += f.rollDir * 9;
      f.invincible = Math.max(f.invincible, 2);
      if (f.stateTimer > 22) f.state = 'idle';
      f.x = Math.max(MIN_X, Math.min(MAX_X, f.x));
      f.prev = { ...input };
      return;
    }

    if (f.state === 'hit' || f.state === 'block') {
      f.stateTimer++;
      const d = f.attack;
      const stun = f.state === 'hit' ? (d?.hitstun ?? 16) : (d?.blockstun ?? 12);
      f.x += f.vx;
      f.vx *= 0.85;
      if (f.stateTimer > stun) f.state = 'idle';
      f.x = Math.max(MIN_X, Math.min(MAX_X, f.x));
      f.prev = { ...input };
      return;
    }

    if (f.state === 'attack' || f.state === 'super') {
      f.stateTimer++;
      const d = f.attack!;
      const t = f.stateTimer;
      // projectile spawn at startup end
      if (f.attackKind === 'projectile' && t === d.startup && !f.hasHit) {
        f.hasHit = true;
        this.projectiles.push({
          x: f.x + f.facing * 50, y: f.y - 55, vx: f.facing * 9, owner: side,
          damage: d.damage, life: 90, color: f.def.palette.glow, size: 14,
          hitstun: d.hitstun, blockstun: d.blockstun, chip: d.chip, pushback: d.pushback, meterGain: d.meterGain,
        });
      }
      if (f.attackKind === 'dash' && t < d.startup + d.active) f.x += f.facing * 7;
      if (f.attackKind === 'uppercut' && t < d.startup + d.active) {
        f.x += f.facing * 2;
        if (t === d.startup + d.active) f.vy = 2;
      }
      if (f.attackKind === 'cinematic' && t < d.startup + d.active) {
        f.x += f.facing * 5;
        if (t % 3 === 0) this.spawnParticles(f.x + f.facing * 40, f.y - 55, f.def.palette.glow, 3, 4);
      }
      if (t >= d.startup && t < d.startup + d.active && !f.hasHit && f.attackKind !== 'projectile') {
        const before = opp.hp;
        this.applyHit(f, opp, d, f.attackKind, side);
        if (opp.hp < before) {
          f.hasHit = true;
          if (f.state === 'super') { this.shake = 12; audio.superHit(); }
        }
      }
      // combo cancel: light/heavy during recovery cancels into next normal
      if (t >= d.startup + d.active && (pressed('light') || pressed('heavy'))) {
        const nd = pressed('light') ? f.def.light : f.def.heavy;
        this.startAttack(f, nd, 'normal');
        f.prev = { ...input };
        return;
      }
      if (t > d.startup + d.active + d.recovery) {
        f.state = 'idle';
        f.attack = null;
      }
      f.x = Math.max(MIN_X, Math.min(MAX_X, f.x));
      f.prev = { ...input };
      return;
    }

    // free state: idle / walk / jump / crouch
    const speed = f.def.speed * (f.maxMode ? 1.15 : 1);
    if (!f.onGround) {
      f.vy += 0.7;
      f.y += f.vy;
      f.x += f.vx;
      if (f.y >= GROUND_Y) {
        f.y = GROUND_Y; f.vy = 0; f.vx = 0; f.onGround = true; f.state = 'idle';
      }
      f.state = 'jump';
      if (pressed('light') || pressed('heavy')) {
        this.startAttack(f, f.def.airAttack, 'air');
      }
    } else {
      if (pressed('up')) {
        f.vy = -f.def.jumpPower; f.vx = (fwdHeld ? f.facing * speed * 0.8 : backHeld ? -f.facing * speed * 0.5 : 0);
        f.onGround = false; f.state = 'jump';
        audio.jump();
      } else if (pressed('roll')) {
        f.state = 'roll'; f.stateTimer = 0;
        f.rollDir = backHeld ? (-f.facing as 1 | -1) : f.facing;
        audio.roll();
      } else if (pressed('super') && input.down) {
        this.tryMaxMode(f);
      } else if (pressed('super')) {
        this.trySuper(f);
      } else if (pressed('special')) {
        this.trySpecial(f, input, side);
      } else if (pressed('light')) {
        this.startAttack(f, f.crouching ? f.def.crouchLight : f.def.light, 'normal');
      } else if (pressed('heavy')) {
        this.startAttack(f, f.def.heavy, 'normal');
      } else if (pressed('assist')) {
        this.doAssist(side);
      } else if (f.crouching) {
        f.state = 'crouch';
        f.vx = 0;
      } else if (fwdHeld) {
        f.state = 'walk';
        f.x += speed;
      } else if (backHeld) {
        f.state = 'walk';
        f.x -= speed;
      } else {
        f.state = f.blocking ? 'block' : 'idle';
        f.vx = 0;
      }
    }

    f.x = Math.max(MIN_X, Math.min(MAX_X, f.x));
    // body push
    const gap = 52;
    if (Math.abs(f.x - opp.x) < gap && f.onGround && opp.onGround && (opp.state as string) !== 'ko') {
      const push = (gap - Math.abs(f.x - opp.x)) / 2;
      if (f.x < opp.x) { f.x -= push; opp.x += push; } else { f.x += push; opp.x -= push; }
    }
    void isCpu;
    f.prev = { ...input };
  }

  step(input1: InputState, input2: InputState) {
    if (this.paused || this.phase === 'paused') return;
    if (this.phase === 'matchEnd' || this.phase === 'stageClear') return;
    this.frame++;

    if (this.hitstop > 0) { this.hitstop--; this.emitHud(); return; }
    if (this.slowmo > 0) {
      this.slowmo--;
      if (this.frame % 2 === 0) { this.emitHud(); return; }
    }

    if (this.phase === 'intro') {
      this.phaseTimer--;
      if (this.phaseTimer <= 0) this.startFight();
      this.updateParticles();
      this.emitHud();
      return;
    }

    if (this.phase === 'roundEnd') {
      this.phaseTimer--;
      // let KO body settle
      this.updateFighter(this.p1, this.p2, emptyInput(), 1, false);
      this.updateFighter(this.p2, this.p1, emptyInput(), 2, false);
      this.updateParticles();
      this.updateProjectiles();
      if (this.phaseTimer <= 0) {
        // team tag-in check before advancing
        const p1Dead = this.p1.hp <= 0;
        const p2Dead = this.p2.hp <= 0;
        if (this.config.mode === 'team' && (p1Dead || p2Dead)) {
          this.teamTagIn(p1Dead ? 1 : 2);
          if ((this.phase as string) === 'fight') { this.emitHud(); return; }
        }
        this.advanceAfterRound();
      }
      this.emitHud();
      return;
    }

    // fight phase
    this.timerAcc++;
    if (this.timerAcc >= 60) {
      this.timerAcc = 0;
      this.timer--;
      if (this.timer <= 0) { this.timer = 0; this.endRoundByTime(); }
    }

    if (this.comboTimer > 0) { this.comboTimer--; if (this.comboTimer === 0) { this.combo = 0; this.comboSide = 0; } }

    // CPU input for P2 in arcade/team
    let cpuIn = input2;
    if (this.config.mode !== 'versus') {
      const dist = Math.abs(this.p2.x - this.p1.x);
      const oppAttacking = this.p1.state === 'attack' || this.p1.state === 'super';
      cpuIn = aiInput(this.aiMem, this.config.difficulty, this.stage.difficulty, this.loop, this.p2.x, this.p1.x, this.p2.hp, this.p1.hp, this.p2.meter, this.p1.meter, this.p2.busy, oppAttacking, dist, this.p2.facing === 1, this.frame);
    }

    this.updateFighter(this.p1, this.p2, input1, 1, false);
    this.updateFighter(this.p2, this.p1, cpuIn, 2, this.config.mode !== 'versus');
    this.updateProjectiles();
    this.updateParticles();

    // camera follow midpoint
    const mid = (this.p1.x + this.p2.x) / 2;
    const target = Math.max(0, Math.min(320, mid - 640));
    this.cameraX += (target - this.cameraX) * 0.08;
    if (this.shake > 0) this.shake *= 0.85;
    if (this.flash > 0) this.flash--;

    // team KO check (immediate tag)
    if (this.config.mode === 'team') {
      if (this.p1.hp <= 0 && this.p1.state !== 'ko') this.teamTagIn(1);
      if (this.p2.hp <= 0 && this.p2.state !== 'ko') this.teamTagIn(2);
    }

    this.emitHud();
  }

  private updateProjectiles() {
    for (const p of this.projectiles) {
      p.x += p.vx;
      p.life--;
      if (Math.random() < 0.5) this.particles.push({ x: p.x, y: p.y, vx: -p.vx * 0.1, vy: (Math.random() - 0.5) * 2, life: 0, maxLife: 12, color: p.color, size: 3, gravity: 0 });
      const target = p.owner === 1 ? this.p2 : this.p1;
      const dist = Math.abs(p.x - target.x);
      const yOk = Math.abs(p.y - (target.y - 55)) < 60;
      if (dist < 44 && yOk && target.state !== 'ko' && target.invincible <= 0 && target.state !== 'roll') {
        const fake: FrameData = { startup: 0, active: 1, recovery: 0, damage: p.damage, range: 60, height: 50, pushback: p.pushback, hitstun: p.hitstun, blockstun: p.blockstun, chip: p.chip, meterGain: p.meterGain };
        const attacker = p.owner === 1 ? this.p1 : this.p2;
        this.applyHit(attacker, target, fake, 'projectile', p.owner);
        p.life = 0;
      }
      // projectile clash
      for (const q of this.projectiles) {
        if (q !== p && q.owner !== p.owner && Math.abs(q.x - p.x) < 30) {
          p.life = 0; q.life = 0;
          this.spawnParticles(p.x, p.y, '#ffffff', 16, 6);
          audio.block();
        }
      }
    }
    this.projectiles = this.projectiles.filter((p) => p.life > 0 && p.x > -80 && p.x < 1360);
  }

  private updateParticles() {
    for (const pt of this.particles) {
      pt.life++;
      pt.x += pt.vx; pt.y += pt.vy; pt.vy += pt.gravity;
      if (pt.y > GROUND_Y) { pt.y = GROUND_Y; pt.vy *= -0.4; }
    }
    this.particles = this.particles.filter((p) => p.life < p.maxLife);
    // weather
    const w = this.stage.weather;
    if (w === 'rain' || w === 'storm') {
      for (const r of this.rainDrops) {
        r.y += r.v; r.x -= 2;
        if (r.y > 720) { r.y = -10; r.x = Math.random() * 1280; }
      }
    }
  }

  private emitHud() {
    this.hudAcc++;
    if (this.hudAcc % 2 !== 0) return;
    const mk = (f: FighterEntity, team: FighterEntity[], active: number): HudState['p1'] => ({
      name: f.def.name, title: f.def.title, hp: Math.max(0, f.hp), maxHp: f.maxHp,
      meter: Math.round(f.meter), maxMode: f.maxMode, guard: Math.round(f.guardMeter),
      portrait: f.def.portrait, palette: f.def.palette,
      isTeam: this.config.mode === 'team',
      teamHp: team.map((t) => Math.max(0, t.hp)),
      activeIndex: active,
    });
    const phaseMsg = this.phase === 'intro' ? 'ROUND ' + this.round : this.phase === 'roundEnd' ? (this.winner === 0 ? 'DRAW' : 'K.O.!') : this.phase === 'fight' ? '' : this.phase.toUpperCase();
    const hud: HudState = {
      p1: mk(this.p1, this.p1Team, this.p1Active),
      p2: mk(this.p2, this.p2Team, this.p2Active),
      timer: this.timer, round: this.round, score: this.score,
      combo: this.combo, comboSide: this.comboSide as 1 | 2 | 0,
      message: phaseMsg,
      messageSub: this.phase === 'intro' ? 'Get ready…' : this.phase === 'roundEnd' ? this.reason : '',
      phase: this.phase, stageName: this.stage.name, loop: this.loop,
    };
    this.cb.onHud(hud);
  }

  computeStageClear(): { stageName: string; timeBonus: number; healthBonus: number; comboBonus: number; perfectBonus: number; total: number; score: number; loop: number } {
    const timeBonus = this.timer * 100;
    const healthBonus = Math.round((this.p1.hp / this.p1.maxHp) * 2000);
    const comboBonus = this.maxCombo * 150;
    const perfectBonus = this.wins1 === 2 && this.p1.hp === this.p1.maxHp ? 1500 : 0;
    const total = timeBonus + healthBonus + comboBonus + perfectBonus;
    this.score += total;
    return { stageName: this.stage.name, timeBonus, healthBonus, comboBonus, perfectBonus, total, score: this.score, loop: this.loop };
  }

  nextStage() {
    const next = this.config.stageIndex + 1;
    if (next >= 5) {
      this.config.stageIndex = 0;
      this.config.loop = this.loop + 1;
      // heal team partially, keep score
      for (const f of [...this.p1Team, ...this.p2Team]) { f.hp = f.maxHp; f.meter = 50; }
    } else {
      this.config.stageIndex = next;
    }
    // pick next opponent: cycle fighters, boss on stage 5
    const order: FighterId[] = ['maya', 'tao', 'kane', 'jax', 'shogun'];
    const opp = order[this.config.stageIndex % order.length];
    this.config.p2Fighter = opp;
    this.config.p2Team = [opp, order[(this.config.stageIndex + 1) % order.length], order[(this.config.stageIndex + 2) % order.length]];
    // rebuild entities
    this.p1 = this.p1Team[this.p1Active] ?? this.p1;
    this.p2 = new FighterEntity(opp, 920, -1);
    this.p2Team = this.config.p2Team.map((id) => new FighterEntity(id, 920, -1));
    this.p2 = this.p2Team[0];
    this.p2Active = 0;
    this.wins1 = 0; this.wins2 = 0; this.round = 1;
    this.resetRound();
    audio.startMusic(this.config.stageIndex);
  }
}
