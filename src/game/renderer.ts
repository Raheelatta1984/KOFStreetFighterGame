import { FightingEngine } from './engine';
import { STAGES } from './stages';
import {
  ActiveProjectile,
  FighterDef,
  FighterState,
  GROUND_Y,
  MAX_CHARGE_FRAMES,
  Particle,
  StageDef,
  StrikerEntity,
  WORLD_HEIGHT,
  WORLD_WIDTH,
} from './types';

interface WeatherDrop {
  x: number;
  y: number;
  speed: number;
  len: number;
  alpha: number;
  size: number;
  phase: number;
}

interface Pose {
  bodyY: number;
  bodyLean: number; // radians
  headTilt: number;
  lUpperArm: number;
  lForeArm: number;
  rUpperArm: number;
  rForeArm: number;
  lThigh: number;
  lShin: number;
  rThigh: number;
  rShin: number;
  rollAngle?: number;
  prone?: boolean;
  smear?: 'punch' | 'kick' | 'uppercut' | 'slash' | 'cyclone' | 'burst' | 'wave';
  smearColor?: string;
}

function deg(d: number): number {
  return (d * Math.PI) / 180;
}

export class GameRenderer {
  private stageImages = new Map<string, HTMLImageElement>();
  private weather: WeatherDrop[] = [];
  private lastWeatherType = '';

  constructor() {
    for (const stage of STAGES) {
      const img = new Image();
      img.decoding = 'async';
      img.src = stage.image;
      this.stageImages.set(stage.id, img);
    }
  }

  private ensureWeather(type: StageDef['weather']): void {
    if (this.lastWeatherType === type && this.weather.length > 0) return;
    this.lastWeatherType = type;
    const count = type === 'apexStorm' ? 95 : type === 'lanternRain' || type === 'quayDrizzle' ? 68 : 44;
    this.weather = [];
    for (let i = 0; i < count; i++) {
      this.weather.push({
        x: Math.random() * WORLD_WIDTH,
        y: Math.random() * WORLD_HEIGHT,
        speed: type === 'apexStorm' ? 18 + Math.random() * 14 : type === 'lanternRain' || type === 'quayDrizzle' ? 10 + Math.random() * 7 : 0.7 + Math.random() * 1.4,
        len: type === 'apexStorm' ? 28 + Math.random() * 20 : 16 + Math.random() * 12,
        alpha: 0.16 + Math.random() * 0.42,
        size: 1.5 + Math.random() * 3.5,
        phase: Math.random() * Math.PI * 2,
      });
    }
  }

  public render(ctx: CanvasRenderingContext2D, engine: FightingEngine, cssW: number, cssH: number): void {
    const stage = engine.currentStage;
    this.ensureWeather(stage.weather);

    // Clear outer area
    ctx.save();
    ctx.fillStyle = '#05070d';
    ctx.fillRect(0, 0, cssW, cssH);

    // Compute uniform cover/fit scale keeping world combat framed nicely across desktop & phones
    const aspect = cssW / Math.max(1, cssH);
    const worldAspect = WORLD_WIDTH / WORLD_HEIGHT;
    let scale: number;
    if (aspect >= worldAspect * 0.85) {
      // Wide / landscape screens: cover nicely without cutting off ground or top bar
      scale = Math.min(cssW / WORLD_WIDTH, cssH / WORLD_HEIGHT);
      const fillScale = Math.max(cssW / WORLD_WIDTH, cssH / WORLD_HEIGHT);
      // Blend toward fill slightly to reduce letterboxing on ultra-wide while keeping full combat arena inside
      scale = aspect > 1.95 ? scale : Math.min(fillScale, scale * 1.08);
    } else {
      // Narrow / portrait mobile: show full combat width
      scale = cssW / WORLD_WIDTH;
    }

    const viewW = WORLD_WIDTH * scale;
    const viewH = WORLD_HEIGHT * scale;
    const offsetX = (cssW - viewW) * 0.5;
    const offsetY = aspect < 1.1 ? (cssH - viewH) * 0.44 : (cssH - viewH) * 0.5;

    // Background stage bleed across full viewport (prevents black bars on tall/wide screens!)
    this.drawStageBackdrop(ctx, stage, engine.stageTime, 0, 0, cssW, cssH, 1.04, 0, 0);
    ctx.fillStyle = 'rgba(5, 7, 13, 0.35)';
    ctx.fillRect(0, 0, cssW, cssH);

    // Enter virtual world space
    ctx.translate(offsetX, offsetY);
    ctx.scale(scale, scale);

    // Camera zoom + shake transform
    let sx = 0;
    let sy = 0;
    if (engine.shakeTime > 0 && engine.screen !== 'select') {
      sx = (Math.random() - 0.5) * 2 * engine.shakeMagnitude;
      sy = (Math.random() - 0.5) * 2 * engine.shakeMagnitude;
    }

    ctx.save();
    ctx.translate(WORLD_WIDTH * 0.5 + sx, WORLD_HEIGHT * 0.5 + sy);
    ctx.scale(engine.cameraZoom, engine.cameraZoom);
    ctx.translate(-engine.cameraX, -engine.cameraY);

    // 1. Stage Artwork with subtle parallax
    const parallaxX = (engine.cameraX - 640) * 0.14;
    this.drawStageBackdrop(
      ctx,
      stage,
      engine.stageTime,
      -90 - parallaxX,
      -42,
      WORLD_WIDTH + 180,
      WORLD_HEIGHT + 84,
      1.0,
      0,
      0
    );

    // 2. Stage atmospheric lighting (Opera House beams, sunset rays, lightning, fireworks)
    this.drawStageAtmosphere(ctx, stage, engine.stageTime, engine.lightningFlash);

    // 3. Super freeze dramatic dark wash + radial speedlines
    if (engine.superCutIn) {
      ctx.fillStyle = 'rgba(5, 6, 14, 0.68)';
      ctx.fillRect(-160, -100, WORLD_WIDTH + 320, WORLD_HEIGHT + 200);
      this.drawSpeedlines(
        ctx,
        engine.fighters[engine.superCutIn.slot].x,
        engine.fighters[engine.superCutIn.slot].y - 105,
        engine.superCutIn.color,
        engine.frameCount
      );
    }

    // 4. Wet-floor reflections (fighters, strikers, projectiles mirrored below GROUND_Y!)
    if (engine.screen !== 'select') {
      this.drawWetFloorReflections(ctx, engine, stage);
    }

    // 5. Combat fighters & strikers
    if (engine.screen !== 'select') {
      // Draw grounded shadows first
      for (const s of engine.strikers) {
        this.drawContactShadow(ctx, s.x, GROUND_Y, s.y, s.def.width * 0.9);
      }
      for (const f of engine.fighters) {
        this.drawContactShadow(ctx, f.x, GROUND_Y, f.y, f.def.width);
      }

      // Strikers behind active fighters
      for (const s of engine.strikers) {
        this.drawStriker(ctx, s, stage);
      }

      // Draw fighters (attacker on top so impacts read cleanly!)
      const [p1, p2] = engine.fighters;
      const p1Top = p1.action === 'attack' || p1.actionFrame < p2.actionFrame;
      const order = p1Top ? [p2, p1] : [p1, p2];
      for (const f of order) {
        this.drawFighter(ctx, f, stage, engine.frameCount);
      }

      // 6. Energy Projectiles
      for (const proj of engine.projectiles) {
        this.drawProjectile(ctx, proj, engine.frameCount);
      }

      // 7. Sparks, rings, dust, embers
      for (const p of engine.particles) {
        this.drawParticle(ctx, p);
      }
    }

    // 8. Foreground weather overlay
    this.drawWeather(ctx, stage, engine.stageTime, engine.screen === 'paused');

    ctx.restore();

    // 9. Screen hit flash overlay
    if (engine.flashAlpha > 0.01) {
      ctx.fillStyle = engine.flashColor;
      ctx.globalAlpha = Math.min(0.65, engine.flashAlpha);
      ctx.fillRect(0, 0, WORLD_WIDTH, WORLD_HEIGHT);
      ctx.globalAlpha = 1;
    }

    // Subtle arcade edge vignette
    const vig = ctx.createRadialGradient(
      WORLD_WIDTH * 0.5,
      WORLD_HEIGHT * 0.5,
      WORLD_WIDTH * 0.3,
      WORLD_WIDTH * 0.5,
      WORLD_HEIGHT * 0.5,
      WORLD_WIDTH * 0.72
    );
    vig.addColorStop(0, 'rgba(0,0,0,0)');
    vig.addColorStop(1, 'rgba(4,6,14,0.42)');
    ctx.fillStyle = vig;
    ctx.fillRect(0, 0, WORLD_WIDTH, WORLD_HEIGHT);

    ctx.restore();
  }

  private drawStageBackdrop(
    ctx: CanvasRenderingContext2D,
    stage: StageDef,
    _time: number,
    x: number,
    y: number,
    w: number,
    h: number,
    extraScale: number,
    _ox: number,
    _oy: number
  ): void {
    const img = this.stageImages.get(stage.id);
    if (img && img.complete && img.naturalWidth > 0) {
      const imgAspect = img.naturalWidth / img.naturalHeight;
      const boxAspect = w / h;
      let dw = w * extraScale;
      let dh = h * extraScale;
      if (boxAspect > imgAspect) {
        dh = dw / imgAspect;
      } else {
        dw = dh * imgAspect;
      }
      const dx = x + (w - dw) * 0.5;
      const dy = y + (h - dh) * 0.58;
      ctx.drawImage(img, dx, dy, dw, dh);
      return;
    }

    // Rich gradient fallback while image loads
    const sky = ctx.createLinearGradient(0, y, 0, y + h * 0.76);
    sky.addColorStop(0, stage.skyTop);
    sky.addColorStop(1, stage.skyBottom);
    ctx.fillStyle = sky;
    ctx.fillRect(x, y, w, h * 0.76);

    const floor = ctx.createLinearGradient(0, y + h * 0.76, 0, y + h);
    floor.addColorStop(0, stage.floorTop);
    floor.addColorStop(1, stage.floorBottom);
    ctx.fillStyle = floor;
    ctx.fillRect(x, y + h * 0.76, w, h * 0.24);
  }

  private drawStageAtmosphere(
    ctx: CanvasRenderingContext2D,
    stage: StageDef,
    time: number,
    lightningFlash: number
  ): void {
    ctx.save();
    // Subtle rim color floor glow strip along horizon line
    const floorGlow = ctx.createLinearGradient(0, GROUND_Y - 120, 0, GROUND_Y + 4);
    floorGlow.addColorStop(0, 'rgba(0,0,0,0)');
    floorGlow.addColorStop(1, stage.ambientTint);
    ctx.fillStyle = floorGlow;
    ctx.fillRect(-100, GROUND_Y - 120, WORLD_WIDTH + 200, 124);

    if (stage.id === 'circular-quay') {
      // Sweeping harbour spotlight cones above Opera House & Bridge
      for (let i = 0; i < 3; i++) {
        const bx = 260 + i * 380;
        const sway = Math.sin(time * (0.45 + i * 0.14) + i * 1.9) * 0.22;
        ctx.save();
        ctx.translate(bx, 410);
        ctx.rotate(sway);
        const beam = ctx.createLinearGradient(0, 0, 0, -480);
        beam.addColorStop(0, 'rgba(147, 197, 253, 0.14)');
        beam.addColorStop(1, 'rgba(147, 197, 253, 0)');
        ctx.fillStyle = beam;
        ctx.beginPath();
        ctx.moveTo(-18, 0);
        ctx.lineTo(-105, -480);
        ctx.lineTo(105, -480);
        ctx.lineTo(18, 0);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      }
    } else if (stage.id === 'chinatown-haymarket') {
      // Warm pulsing red lantern ambient halos
      const pulse = 0.08 + Math.sin(time * 2.2) * 0.025;
      const g = ctx.createRadialGradient(640, 220, 40, 640, 220, 520);
      g.addColorStop(0, `rgba(244, 63, 94, ${pulse})`);
      g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = g;
      ctx.fillRect(-100, -40, WORLD_WIDTH + 200, WORLD_HEIGHT);
    } else if (stage.id === 'barangaroo-apex') {
      // Storm lightning flash + pulsing red rooftop warning beacons
      if (lightningFlash > 0.05) {
        ctx.fillStyle = `rgba(224, 231, 255, ${lightningFlash * 0.42})`;
        ctx.fillRect(-150, -80, WORLD_WIDTH + 300, WORLD_HEIGHT + 120);
      }
      const beaconAlpha = 0.3 + Math.abs(Math.sin(time * 3.1)) * 0.55;
      [140, 1140].forEach((bx) => {
        const g = ctx.createRadialGradient(bx, 470, 2, bx, 470, 68);
        g.addColorStop(0, `rgba(239, 68, 68, ${beaconAlpha})`);
        g.addColorStop(1, 'rgba(239, 68, 68, 0)');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(bx, 470, 68, 0, Math.PI * 2);
        ctx.fill();
      });
    } else if (stage.id === 'darling-harbour') {
      // Soft shimmering firework pulses across harbour sky
      const p1 = Math.max(0, Math.sin(time * 1.4));
      if (p1 > 0.65) {
        const g = ctx.createRadialGradient(420, 190, 5, 420, 190, 210);
        g.addColorStop(0, `rgba(253, 224, 71, ${(p1 - 0.65) * 0.45})`);
        g.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(420, 190, 210, 0, Math.PI * 2);
        ctx.fill();
      }
    } else if (stage.id === 'bondi-beach') {
      // Golden sunlit haze shimmering along the ocean horizon
      const g = ctx.createRadialGradient(640, 310, 40, 640, 310, 560);
      g.addColorStop(0, 'rgba(251, 191, 36, 0.14)');
      g.addColorStop(1, 'rgba(251, 146, 60, 0)');
      ctx.fillStyle = g;
      ctx.fillRect(-100, -40, WORLD_WIDTH + 200, WORLD_HEIGHT);
    }

    ctx.restore();
  }

  private drawWetFloorReflections(ctx: CanvasRenderingContext2D, engine: FightingEngine, stage: StageDef): void {
    ctx.save();
    ctx.beginPath();
    ctx.rect(-180, GROUND_Y, WORLD_WIDTH + 360, WORLD_HEIGHT - GROUND_Y + 120);
    ctx.clip();

    // Slightly wavy reflection ripple!
    const ripple = Math.sin(engine.stageTime * 5.2) * 0.018;
    ctx.globalAlpha = stage.reflectionAlpha;

    for (const f of engine.fighters) {
      ctx.save();
      const distFromGround = Math.max(0, GROUND_Y - f.y);
      ctx.translate(f.x, GROUND_Y * 2 - f.y + 8 + distFromGround * 0.05);
      ctx.transform(1, 0, ripple, -0.58, 0, 0);
      this.drawFighterBody(ctx, f.def, f.facing, this.computePose(f, engine.frameCount), f.maxModeActive, false, stage.rimColor, f.action === 'dizzy', engine.frameCount);
      ctx.restore();
    }

    for (const p of engine.projectiles) {
      ctx.save();
      ctx.translate(p.x, GROUND_Y * 2 - p.y + 12);
      ctx.scale(1, -0.45);
      ctx.globalAlpha = stage.reflectionAlpha * 0.8;
      this.drawProjectile(ctx, p, engine.frameCount);
      ctx.restore();
    }

    // Fade mask so reflection melts naturally into wet foreground tiles
    const fade = ctx.createLinearGradient(0, GROUND_Y, 0, GROUND_Y + 135);
    fade.addColorStop(0, 'rgba(0,0,0,0)');
    fade.addColorStop(1, 'rgba(6, 10, 18, 0.72)');
    ctx.globalAlpha = 1;
    ctx.fillStyle = fade;
    ctx.fillRect(-180, GROUND_Y, WORLD_WIDTH + 360, 140);

    ctx.restore();
  }

  private drawContactShadow(ctx: CanvasRenderingContext2D, x: number, groundY: number, y: number, width: number): void {
    const height = Math.max(0, groundY - y);
    const scale = Math.max(0.32, 1 - height / 420);
    ctx.save();
    ctx.translate(x, groundY + 4);
    ctx.scale(scale, scale * 0.25);
    const g = ctx.createRadialGradient(0, 0, 6, 0, 0, width * 0.82);
    g.addColorStop(0, 'rgba(0, 0, 0, 0.62)');
    g.addColorStop(0.65, 'rgba(0, 0, 0, 0.28)');
    g.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(0, 0, width * 0.82, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  private drawStriker(ctx: CanvasRenderingContext2D, s: StrikerEntity, stage: StageDef): void {
    const pose: Pose =
      s.phase === 'attack'
        ? this.poseFromMove(s.move.pose, s.timer, s.move.startup, s.move.fxColor)
        : {
            bodyY: -10,
            bodyLean: deg(18),
            headTilt: deg(-10),
            lUpperArm: deg(-35),
            lForeArm: deg(-30),
            rUpperArm: deg(40),
            rForeArm: deg(-20),
            lThigh: deg(38),
            lShin: deg(35),
            rThigh: deg(-35),
            rShin: deg(45),
          };
    ctx.save();
    ctx.globalAlpha = s.phase === 'exit' ? Math.max(0.15, 1 - s.timer / 28) : 0.92;
    ctx.translate(s.x, s.y);
    this.drawFighterBody(ctx, s.def, s.facing, pose, false, false, s.def.palette.energy, false, s.timer);
    ctx.restore();
    void stage;
  }

  private drawFighter(ctx: CanvasRenderingContext2D, f: FighterState, stage: StageDef, frameCount: number): void {
    // 1. Afterimage trails (dodge roll, dash specials, EX, Supers)
    for (const img of f.afterimages) {
      ctx.save();
      ctx.translate(img.x, img.y);
      ctx.globalAlpha = img.alpha * 0.58;
      const ghostPose = img.pose === 'roll'
        ? {
            bodyY: -62,
            bodyLean: 0,
            headTilt: 0,
            lUpperArm: deg(-60),
            lForeArm: deg(-70),
            rUpperArm: deg(-60),
            rForeArm: deg(-70),
            lThigh: deg(-80),
            lShin: deg(90),
            rThigh: deg(-75),
            rShin: deg(85),
            rollAngle: img.moveFrame * 0.48,
          }
        : this.poseFromMove(img.pose, img.moveFrame, 6, img.color);
      this.drawFighterBody(ctx, f.def, img.facing, ghostPose, false, false, img.color, false, frameCount, img.color);
      ctx.restore();
    }

    // 2. MAX charge / MAX Mode / Super aura
    if (f.action === 'recharge' || f.maxCharging || f.maxModeActive || f.move?.kind === 'super') {
      const auraColor = f.action === 'recharge' ? '#67e8f9' : f.maxCharging || f.maxModeActive ? '#fde047' : f.def.palette.energy;
      ctx.save();
      ctx.translate(f.x, f.y - 88);
      const pulse = 1 + Math.sin(frameCount * 0.35) * 0.09;
      const g = ctx.createRadialGradient(0, 0, 12, 0, 0, 96 * pulse);
      g.addColorStop(0, `${auraColor}55`);
      g.addColorStop(0.6, `${auraColor}22`);
      g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(0, 0, 96 * pulse, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // 3. Main articulated body
    const pose = this.computePose(f, frameCount);
    ctx.save();
    ctx.translate(f.x, f.y);
    this.drawFighterBody(
      ctx,
      f.def,
      f.facing,
      pose,
      f.maxModeActive,
      f.flashTimer > 0,
      stage.rimColor,
      f.action === 'dizzy',
      frameCount,
      undefined,
      f.hitFlashColor
    );

    // MAX charge is readable in-world: rising energy ring, label and progress bar.
    if (f.maxCharging) {
      const ratio = Math.min(1, f.maxChargeFrames / MAX_CHARGE_FRAMES);
      const pulse = 1 + Math.sin(frameCount * 0.32) * 0.08;
      ctx.save();
      ctx.translate(f.x, f.y - 154);
      ctx.strokeStyle = 'rgba(253,224,71,0.95)';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(0, 0, (23 + ratio * 12) * pulse, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * ratio);
      ctx.stroke();
      ctx.fillStyle = '#fff4a6';
      ctx.font = '900 13px system-ui';
      ctx.textAlign = 'center';
      ctx.shadowColor = '#facc15';
      ctx.shadowBlur = 8;
      ctx.fillText(ratio >= 1 ? 'MAX READY · RELEASE' : 'CHARGING MAX', 0, -33);
      ctx.shadowBlur = 0;
      ctx.fillStyle = 'rgba(20,15,5,0.85)';
      ctx.fillRect(-34, 35, 68, 7);
      ctx.fillStyle = '#fde047';
      ctx.fillRect(-32, 37, 64 * ratio, 3);
      ctx.restore();
    }

    if (f.action === 'recharge') {
      ctx.save();
      ctx.translate(f.x, f.y - 150);
      ctx.fillStyle = '#a5f3fc';
      ctx.font = '900 12px system-ui';
      ctx.textAlign = 'center';
      ctx.shadowColor = '#22d3ee';
      ctx.shadowBlur = 8;
      ctx.fillText(f.meter >= 100 ? 'POWER FULL' : 'POWER RECHARGE', 0, 0);
      ctx.restore();
    }

    // 4. Parry prism flash shield
    if (f.parrySuccessTimer > 0) {
      const t = f.parrySuccessTimer / 24;
      ctx.save();
      ctx.translate(f.facing * 42, -96);
      ctx.strokeStyle = `rgba(56, 189, 248, ${t})`;
      ctx.lineWidth = 4;
      const sz = 28 + (1 - t) * 46;
      ctx.beginPath();
      ctx.moveTo(0, -sz);
      ctx.lineTo(sz * 0.72, 0);
      ctx.lineTo(0, sz);
      ctx.lineTo(-sz * 0.72, 0);
      ctx.closePath();
      ctx.stroke();
      ctx.restore();
    }

    // 5. Normal Guard barrier
    if (f.action === 'block' || f.action === 'crouchBlock' || f.action === 'blockstun') {
      const guardY = f.action === 'crouchBlock' ? -70 : -105;
      ctx.save();
      ctx.translate(f.facing * 36, guardY);
      const grad = ctx.createRadialGradient(0, 0, 4, 0, 0, 42);
      grad.addColorStop(0, 'rgba(147, 197, 253, 0.55)');
      grad.addColorStop(1, 'rgba(59, 130, 246, 0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.ellipse(0, 0, 18, 46, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = 'rgba(186, 230, 253, 0.85)';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.ellipse(0, 0, 10, 38, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // 6. Dizzy stars above head
    if (f.action === 'dizzy') {
      for (let i = 0; i < 3; i++) {
        const ang = frameCount * 0.14 + (i * Math.PI * 2) / 3;
        const sx = Math.cos(ang) * 32;
        const sy = -f.def.height - 12 + Math.sin(ang) * 9;
        ctx.fillStyle = '#fde047';
        ctx.strokeStyle = '#0b0d14';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.arc(sx, sy, 6, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
    }

    // 7. Attack smear arcs!
    if (pose.smear && f.action === 'attack' && f.move && f.actionFrame >= Math.max(1, f.move.startup - 1) && f.actionFrame <= f.move.startup + f.move.active + 2) {
      this.drawAttackSmear(ctx, f.facing, pose.smear, pose.smearColor ?? f.move.fxColor, f.def.height, f.move.kind);
    }

    ctx.restore();
  }

  private drawAttackSmear(
    ctx: CanvasRenderingContext2D,
    facing: 1 | -1,
    smear: NonNullable<Pose['smear']>,
    color: string,
    h: number,
    kind: string
  ): void {
    ctx.save();
    ctx.scale(facing, 1);
    ctx.globalCompositeOperation = 'lighter';
    const big = kind === 'super' || kind === 'ex' ? 1.28 : 1.0;

    if (smear === 'punch') {
      ctx.strokeStyle = color;
      ctx.lineWidth = 12 * big;
      ctx.lineCap = 'round';
      ctx.globalAlpha = 0.72;
      ctx.beginPath();
      ctx.moveTo(22, -h * 0.72);
      ctx.lineTo(104 * big, -h * 0.74);
      ctx.stroke();
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(38, -h * 0.72);
      ctx.lineTo(108 * big, -h * 0.74);
      ctx.stroke();
    } else if (smear === 'kick' || smear === 'slash') {
      ctx.strokeStyle = color;
      ctx.lineWidth = (smear === 'slash' ? 20 : 16) * big;
      ctx.lineCap = 'round';
      ctx.globalAlpha = 0.78;
      ctx.beginPath();
      ctx.arc(24, -h * 0.56, 86 * big, -deg(72), deg(48));
      ctx.stroke();
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.arc(24, -h * 0.56, 92 * big, -deg(60), deg(38));
      ctx.stroke();
    } else if (smear === 'uppercut') {
      const g = ctx.createLinearGradient(0, -40, 0, -240 * big);
      g.addColorStop(0, `${color}22`);
      g.addColorStop(0.7, color);
      g.addColorStop(1, '#ffffff');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.moveTo(12, -20);
      ctx.quadraticCurveTo(96 * big, -110 * big, 38, -238 * big);
      ctx.quadraticCurveTo(64 * big, -115 * big, -6, -32);
      ctx.closePath();
      ctx.fill();
    } else if (smear === 'cyclone') {
      for (let i = 0; i < 3; i++) {
        ctx.strokeStyle = i === 1 ? '#ffffff' : color;
        ctx.lineWidth = 9 - i * 2;
        ctx.globalAlpha = 0.68;
        ctx.beginPath();
        ctx.ellipse(18, -h * 0.58 + (i - 1) * 20, (92 - i * 10) * big, 22, -0.08, 0, Math.PI * 1.65);
        ctx.stroke();
      }
    } else if (smear === 'wave' || smear === 'burst') {
      const grad = ctx.createRadialGradient(54, -h * 0.6, 8, 54, -h * 0.6, 85 * big);
      grad.addColorStop(0, '#ffffff');
      grad.addColorStop(0.45, `${color}cc`);
      grad.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(54, -h * 0.6, 85 * big, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  private computePose(f: FighterState, frame: number): Pose {
    const t = frame * 0.11;
    switch (f.action) {
      case 'intro':
        return {
          bodyY: Math.sin(t) * 2,
          bodyLean: deg(2),
          headTilt: deg(-4),
          lUpperArm: deg(-38),
          lForeArm: deg(-62),
          rUpperArm: deg(18),
          rForeArm: deg(-98),
          lThigh: deg(18),
          lShin: deg(14),
          rThigh: deg(-18),
          rShin: deg(14),
        };
      case 'recharge': {
        const pulse = Math.sin(frame * 0.18);
        return {
          bodyY: -2 - Math.abs(pulse) * 2,
          bodyLean: deg(-2), headTilt: deg(0),
          lUpperArm: deg(-70 + pulse * 5), lForeArm: deg(-95),
          rUpperArm: deg(70 - pulse * 5), rForeArm: deg(-95),
          lThigh: deg(4), lShin: deg(5), rThigh: deg(-4), rShin: deg(5),
        };
      }
      case 'maxCharge': {
        const pulse = Math.sin(frame * 0.22);
        return {
          bodyY: -3 - Math.abs(pulse) * 3,
          bodyLean: deg(-5),
          headTilt: deg(-3),
          lUpperArm: deg(-115 + pulse * 9),
          lForeArm: deg(-105),
          rUpperArm: deg(115 - pulse * 9),
          rForeArm: deg(-105),
          lThigh: deg(9),
          lShin: deg(10),
          rThigh: deg(-9),
          rShin: deg(10),
        };
      }
      case 'victory':
        return {
          bodyY: -4 + Math.sin(t * 0.8) * 2,
          bodyLean: deg(-4),
          headTilt: deg(-8),
          lUpperArm: deg(-152),
          lForeArm: deg(-18),
          rUpperArm: deg(28),
          rForeArm: deg(-55),
          lThigh: deg(14),
          lShin: deg(6),
          rThigh: deg(-16),
          rShin: deg(10),
        };
      case 'walkF':
      case 'walkB': {
        const w = f.actionFrame * (f.action === 'walkF' ? 0.24 : -0.21);
        const s = Math.sin(w);
        return {
          bodyY: Math.abs(Math.cos(w)) * -4,
          bodyLean: deg(f.action === 'walkF' ? 12 : -5),
          headTilt: deg(-4),
          lUpperArm: deg(-36 + s * 16),
          lForeArm: deg(-82),
          rUpperArm: deg(26 - s * 16),
          rForeArm: deg(-96),
          lThigh: deg(s * 34),
          lShin: deg(Math.max(8, -s * 24 + 14)),
          rThigh: deg(-s * 34),
          rShin: deg(Math.max(8, s * 24 + 14)),
        };
      }
      case 'crouch':
        return {
          bodyY: 38,
          bodyLean: deg(18),
          headTilt: deg(-14),
          lUpperArm: deg(-26),
          lForeArm: deg(-92),
          rUpperArm: deg(20),
          rForeArm: deg(-106),
          lThigh: deg(68),
          lShin: deg(-64),
          rThigh: deg(50),
          rShin: deg(-70),
        };
      case 'jump':
        return {
          bodyY: -8,
          bodyLean: deg(10),
          headTilt: deg(-4),
          lUpperArm: deg(-60),
          lForeArm: deg(-52),
          rUpperArm: deg(35),
          rForeArm: deg(-80),
          lThigh: deg(56),
          lShin: deg(-80),
          rThigh: deg(-26),
          rShin: deg(-42),
        };
      case 'rollF':
      case 'rollB':
        return {
          bodyY: -54,
          bodyLean: 0,
          headTilt: 0,
          lUpperArm: deg(-52),
          lForeArm: deg(-84),
          rUpperArm: deg(-52),
          rForeArm: deg(-84),
          lThigh: deg(76),
          lShin: deg(-100),
          rThigh: deg(66),
          rShin: deg(-96),
          rollAngle: (f.action === 'rollF' ? 1 : -1) * f.actionFrame * 0.48,
        };
      case 'block':
      case 'blockstun':
        return {
          bodyY: 6,
          bodyLean: deg(-8),
          headTilt: deg(10),
          lUpperArm: deg(-88),
          lForeArm: deg(-98),
          rUpperArm: deg(-74),
          rForeArm: deg(-104),
          lThigh: deg(26),
          lShin: deg(18),
          rThigh: deg(-32),
          rShin: deg(22),
        };
      case 'crouchBlock':
        return {
          bodyY: 38,
          bodyLean: deg(-6),
          headTilt: deg(8),
          lUpperArm: deg(-82),
          lForeArm: deg(-96),
          rUpperArm: deg(-72),
          rForeArm: deg(-106),
          lThigh: deg(68),
          lShin: deg(-64),
          rThigh: deg(52),
          rShin: deg(-72),
        };
      case 'parry':
        return {
          bodyY: 2,
          bodyLean: deg(-12),
          headTilt: deg(4),
          lUpperArm: deg(-105),
          lForeArm: deg(10),
          rUpperArm: deg(44),
          rForeArm: deg(-38),
          lThigh: deg(30),
          lShin: deg(16),
          rThigh: deg(-26),
          rShin: deg(18),
        };
      case 'hitstun':
        return {
          bodyY: 6,
          bodyLean: deg(-24),
          headTilt: deg(-18),
          lUpperArm: deg(45),
          lForeArm: deg(-30),
          rUpperArm: deg(-28),
          rForeArm: deg(18),
          lThigh: deg(18),
          lShin: deg(22),
          rThigh: deg(-26),
          rShin: deg(24),
        };
      case 'dizzy': {
        const w = Math.sin(frame * 0.22) * 14;
        return {
          bodyY: 12,
          bodyLean: deg(w),
          headTilt: deg(w * 0.8),
          lUpperArm: deg(26),
          lForeArm: deg(20),
          rUpperArm: deg(-16),
          rForeArm: deg(28),
          lThigh: deg(22),
          lShin: deg(18),
          rThigh: deg(-20),
          rShin: deg(16),
        };
      }
      case 'knockdown':
      case 'ko':
        return {
          bodyY: 0,
          bodyLean: deg(-86),
          headTilt: deg(-10),
          lUpperArm: deg(40),
          lForeArm: deg(15),
          rUpperArm: deg(-30),
          rForeArm: deg(20),
          lThigh: deg(12),
          lShin: deg(6),
          rThigh: deg(-14),
          rShin: deg(12),
          prone: true,
        };
      case 'attack':
        return this.poseFromMove(
          f.move?.pose ?? 'light1',
          f.actionFrame,
          f.move?.startup ?? 5,
          f.move?.fxColor ?? f.def.palette.energy
        );
      default: {
        // Athletic breathing idle fighting stance!
        const b = Math.sin(t + f.slot * 1.4);
        return {
          bodyY: b * 3.5,
          bodyLean: deg(8 + b * 1.5),
          headTilt: deg(-5),
          lUpperArm: deg(-46 + b * 4),
          lForeArm: deg(-88),
          rUpperArm: deg(24 - b * 4),
          rForeArm: deg(-102),
          lThigh: deg(26),
          lShin: deg(16),
          rThigh: deg(-26),
          rShin: deg(20),
        };
      }
    }
  }

  private poseFromMove(poseKey: string, frame: number, startup: number, fxColor: string): Pose {
    const ext = Math.min(1, frame / Math.max(1, startup));
    switch (poseKey) {
      case 'light1':
        return {
          bodyY: 2,
          bodyLean: deg(16 * ext),
          headTilt: deg(-8),
          lUpperArm: deg(-88 * ext - 20 * (1 - ext)),
          lForeArm: deg(-8),
          rUpperArm: deg(26),
          rForeArm: deg(-108),
          lThigh: deg(28),
          lShin: deg(18),
          rThigh: deg(-24),
          rShin: deg(18),
          smear: 'punch',
          smearColor: fxColor,
        };
      case 'light2':
        return {
          bodyY: 0,
          bodyLean: deg(22 * ext),
          headTilt: deg(-10),
          lUpperArm: deg(32),
          lForeArm: deg(-98),
          rUpperArm: deg(-96 * ext),
          rForeArm: deg(-12),
          lThigh: deg(34),
          lShin: deg(20),
          rThigh: deg(-28),
          rShin: deg(16),
          smear: 'punch',
          smearColor: fxColor,
        };
      case 'heavy':
        return {
          bodyY: -6,
          bodyLean: deg(-24 * ext),
          headTilt: deg(10),
          lUpperArm: deg(-48),
          lForeArm: deg(-65),
          rUpperArm: deg(54),
          rForeArm: deg(-38),
          lThigh: deg(-102 * ext),
          lShin: deg(-8),
          rThigh: deg(16),
          rShin: deg(10),
          smear: 'kick',
          smearColor: fxColor,
        };
      case 'crouchLight':
        return {
          bodyY: 36,
          bodyLean: deg(14),
          headTilt: deg(-8),
          lUpperArm: deg(-86 * ext),
          lForeArm: deg(-12),
          rUpperArm: deg(24),
          rForeArm: deg(-96),
          lThigh: deg(62),
          lShin: deg(-58),
          rThigh: deg(48),
          rShin: deg(-64),
          smear: 'punch',
          smearColor: fxColor,
        };
      case 'crouchHeavy':
        return {
          bodyY: 42,
          bodyLean: deg(-22),
          headTilt: deg(12),
          lUpperArm: deg(30),
          lForeArm: deg(-40),
          rUpperArm: deg(-25),
          rForeArm: deg(-40),
          lThigh: deg(-78 * ext),
          lShin: deg(2),
          rThigh: deg(52),
          rShin: deg(-64),
          smear: 'kick',
          smearColor: fxColor,
        };
      case 'airLight':
      case 'airHeavy':
        return {
          bodyY: -4,
          bodyLean: deg(poseKey === 'airHeavy' ? -18 : 12),
          headTilt: deg(-4),
          lUpperArm: deg(-40),
          lForeArm: deg(-70),
          rUpperArm: deg(50),
          rForeArm: deg(-40),
          lThigh: deg(poseKey === 'airHeavy' ? -84 : -48),
          lShin: deg(poseKey === 'airHeavy' ? 4 : -68),
          rThigh: deg(42),
          rShin: deg(-62),
          smear: 'kick',
          smearColor: fxColor,
        };
      case 'special1':
        return {
          bodyY: 8,
          bodyLean: deg(26 * ext),
          headTilt: deg(-12),
          lUpperArm: deg(-92),
          lForeArm: deg(-2),
          rUpperArm: deg(-80),
          rForeArm: deg(-6),
          lThigh: deg(36),
          lShin: deg(22),
          rThigh: deg(-34),
          rShin: deg(16),
          smear: 'wave',
          smearColor: fxColor,
        };
      case 'special2':
        return {
          bodyY: -12,
          bodyLean: deg(-10),
          headTilt: deg(-18),
          lUpperArm: deg(-164),
          lForeArm: deg(-6),
          rUpperArm: deg(38),
          rForeArm: deg(-75),
          lThigh: deg(62),
          lShin: deg(-72),
          rThigh: deg(-20),
          rShin: deg(12),
          smear: 'uppercut',
          smearColor: fxColor,
        };
      case 'special3':
        return {
          bodyY: -6,
          bodyLean: deg(18),
          headTilt: deg(-8),
          lUpperArm: deg(-90),
          lForeArm: deg(-45),
          rUpperArm: deg(86),
          rForeArm: deg(-45),
          lThigh: deg(-78),
          lShin: deg(12),
          rThigh: deg(46),
          rShin: deg(-46),
          smear: 'cyclone',
          smearColor: fxColor,
        };
      case 'super':
      case 'maxBurst':
        return {
          bodyY: -4,
          bodyLean: deg(poseKey === 'maxBurst' ? -14 : 24),
          headTilt: deg(-12),
          lUpperArm: deg(poseKey === 'maxBurst' ? -136 : -96),
          lForeArm: deg(-10),
          rUpperArm: deg(poseKey === 'maxBurst' ? 128 : -118),
          rForeArm: deg(-14),
          lThigh: deg(36),
          lShin: deg(16),
          rThigh: deg(-36),
          rShin: deg(20),
          smear: poseKey === 'maxBurst' ? 'burst' : 'slash',
          smearColor: fxColor,
        };
      default:
        return {
          bodyY: 0,
          bodyLean: 0,
          headTilt: 0,
          lUpperArm: deg(-40),
          lForeArm: deg(-85),
          rUpperArm: deg(25),
          rForeArm: deg(-95),
          lThigh: deg(22),
          lShin: deg(14),
          rThigh: deg(-22),
          rShin: deg(14),
        };
    }
  }

  private drawFighterBody(
    ctx: CanvasRenderingContext2D,
    def: FighterDef,
    facing: 1 | -1,
    pose: Pose,
    maxMode: boolean,
    flash: boolean,
    rimColor: string,
    _dizzy: boolean,
    frame: number,
    tintOverride?: string,
    flashColor = '#ffffff'
  ): void {
    const p = def.palette;
    const isTitan = p.outfitStyle === 'titan';
    const isCyber = p.outfitStyle === 'cyber';
    const isShogun = p.outfitStyle === 'shogun';
    const scale = def.height / 176;

    ctx.save();
    ctx.scale(facing * scale, scale);

    if (pose.prone) {
      ctx.translate(0, -16);
      ctx.rotate(deg(-84));
      ctx.translate(0, 88);
    } else if (pose.rollAngle !== undefined) {
      ctx.translate(0, pose.bodyY);
      ctx.rotate(pose.rollAngle);
      ctx.translate(0, 72);
    } else {
      ctx.translate(0, pose.bodyY);
    }

    const ink = '#0b0e16';
    const limbW = isTitan ? 20 : isCyber ? 14 : 16;
    const bodyW = isTitan ? 56 : isCyber ? 40 : 46;
    const hipY = -74;
    const torsoH = 56;

    const fillColor = (base: string) => (flash ? flashColor : tintOverride ? tintOverride : base);

    const drawLimb = (
      x: number,
      y: number,
      upperLen: number,
      upperAng: number,
      lowerLen: number,
      lowerAng: number,
      w: number,
      upperCol: string,
      lowerCol: string,
      endCol: string,
      isLeg: boolean,
      isWeaponArm = false
    ) => {
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(upperAng);

      // Upper segment
      ctx.lineWidth = 2.6;
      ctx.strokeStyle = ink;
      ctx.fillStyle = fillColor(upperCol);
      ctx.beginPath();
      ctx.roundRect(-w * 0.5, -w * 0.35, w, upperLen + w * 0.45, w * 0.45);
      ctx.fill();
      ctx.stroke();

      // Lower segment
      ctx.translate(0, upperLen);
      ctx.rotate(lowerAng);
      ctx.fillStyle = fillColor(lowerCol);
      ctx.beginPath();
      ctx.roundRect(-w * 0.46, -w * 0.32, w * 0.92, lowerLen + w * 0.4, w * 0.42);
      ctx.fill();
      ctx.stroke();

      // Foot / Fist / Glove
      ctx.translate(0, lowerLen);
      if (isLeg) {
        ctx.fillStyle = fillColor(endCol);
        ctx.beginPath();
        ctx.roundRect(-w * 0.48, -6, w * 1.65, 16, 6);
        ctx.fill();
        ctx.stroke();
      } else {
        // Wrapped hand / armoured gauntlet
        ctx.fillStyle = fillColor(endCol);
        ctx.beginPath();
        ctx.arc(0, 2, isTitan ? 13 : 10, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        // Shogun Syd katana energy blade!
        if (isWeaponArm && isShogun && !tintOverride) {
          ctx.save();
          ctx.rotate(deg(-55));
          ctx.strokeStyle = flash ? '#ffffff' : p.blade ?? '#fb7185';
          ctx.lineWidth = 6;
          ctx.lineCap = 'round';
          ctx.beginPath();
          ctx.moveTo(0, 0);
          ctx.lineTo(106, -12);
          ctx.stroke();
          ctx.strokeStyle = '#ffffff';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.moveTo(2, 0);
          ctx.lineTo(102, -11);
          ctx.stroke();
          // Gold handguard (tsuba)
          ctx.fillStyle = '#eab308';
          ctx.strokeStyle = ink;
          ctx.lineWidth = 2;
          ctx.fillRect(-4, -10, 8, 20);
          ctx.strokeRect(-4, -10, 8, 20);
          ctx.restore();
        }
      }
      ctx.restore();
    };

    // Flowing scarf / sash / headband / coat tails behind fighter
    const sway = Math.sin(frame * 0.16) * 14;
    if (p.headband || p.capeOrSash || isShogun) {
      ctx.save();
      ctx.translate(-12, hipY - torsoH + (p.headband ? -14 : 46));
      ctx.fillStyle = fillColor(p.headband ?? p.capeOrSash ?? '#991b1b');
      ctx.strokeStyle = ink;
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      if (isShogun) {
        // Dramatic flowingneo-samurai trench tail
        ctx.moveTo(0, -18);
        ctx.quadraticCurveTo(-36 - sway * 0.4, 24, -48 - sway, 72);
        ctx.lineTo(-8 - sway * 0.4, 62);
        ctx.lineTo(12, -10);
      } else {
        ctx.moveTo(0, 0);
        ctx.quadraticCurveTo(-24 - sway * 0.4, -6 + sway * 0.25, -48 - sway, 14 + Math.cos(frame * 0.2) * 8);
        ctx.lineTo(-42 - sway, 24 + Math.cos(frame * 0.2) * 8);
        ctx.quadraticCurveTo(-18, 8, 4, 8);
      }
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }

    // Back leg
    drawLimb(-8, hipY + 4, 38, pose.rThigh, 36, pose.rShin, limbW, p.pants, p.pants, p.boots, true);

    // Back arm
    drawLimb(
      -10,
      hipY - torsoH + 14,
      30,
      pose.rUpperArm,
      28,
      pose.rForeArm,
      limbW - 2,
      isShogun || isCyber || p.outfitStyle === 'monk' ? p.primaryDark : p.skinShadow,
      isCyber ? p.primaryDark : p.skinShadow,
      p.accent,
      false
    );

    // Torso pivot
    ctx.save();
    ctx.translate(0, hipY);
    ctx.rotate(pose.bodyLean);

    // Pelvis / belt
    ctx.fillStyle = fillColor(p.pants);
    ctx.strokeStyle = ink;
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.roundRect(-bodyW * 0.4, -10, bodyW * 0.8, 22, 8);
    ctx.fill();
    ctx.stroke();

    // Belt accent
    ctx.fillStyle = fillColor(p.secondary);
    ctx.fillRect(-bodyW * 0.42, -12, bodyW * 0.84, 8);
    ctx.strokeRect(-bodyW * 0.42, -12, bodyW * 0.84, 8);

    // Chest / Jacket / Coat
    ctx.fillStyle = fillColor(p.primary);
    ctx.beginPath();
    ctx.moveTo(-bodyW * 0.42, -8);
    ctx.lineTo(-bodyW * 0.56, -torsoH);
    ctx.lineTo(bodyW * 0.56, -torsoH);
    ctx.lineTo(bodyW * 0.42, -8);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Outfit details & secondary lapels
    if (!flash && !tintOverride) {
      if (p.outfitStyle === 'brawler') {
        // White tee under sleeveless denim/crimson bomber
        ctx.fillStyle = '#f1f5f9';
        ctx.beginPath();
        ctx.moveTo(-8, -torsoH + 2);
        ctx.lineTo(12, -torsoH + 2);
        ctx.lineTo(8, -10);
        ctx.lineTo(-6, -10);
        ctx.closePath();
        ctx.fill();
        // Crimson shoulder panels
        ctx.fillStyle = p.secondary;
        ctx.fillRect(-bodyW * 0.56, -torsoH, bodyW * 1.12, 14);
        ctx.strokeRect(-bodyW * 0.56, -torsoH, bodyW * 1.12, 14);
      } else if (p.outfitStyle === 'monk') {
        // Diagonal Mandarin sash + gold frog buttons
        ctx.strokeStyle = p.accent;
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(-12, -torsoH + 4);
        ctx.lineTo(16, -torsoH + 24);
        ctx.lineTo(16, -12);
        ctx.stroke();
        ctx.fillStyle = p.secondary;
        ctx.fillRect(-bodyW * 0.4, -torsoH, bodyW * 0.8, 9);
      } else if (p.outfitStyle === 'cyber') {
        // High teal-coral tech collar & diagonal seam
        ctx.fillStyle = p.secondary;
        ctx.beginPath();
        ctx.moveTo(-bodyW * 0.48, -torsoH + 2);
        ctx.lineTo(bodyW * 0.48, -torsoH + 22);
        ctx.lineTo(bodyW * 0.44, -torsoH + 34);
        ctx.lineTo(-bodyW * 0.44, -torsoH + 14);
        ctx.closePath();
        ctx.fill();
      } else if (p.outfitStyle === 'titan') {
        // Heavy amber industrial pauldrons!
        ctx.fillStyle = p.secondary;
        ctx.strokeStyle = ink;
        ctx.lineWidth = 2.6;
        ctx.beginPath();
        ctx.roundRect(-bodyW * 0.72, -torsoH - 6, 26, 22, 8);
        ctx.roundRect(bodyW * 0.3, -torsoH - 6, 26, 22, 8);
        ctx.fill();
        ctx.stroke();
      } else if (p.outfitStyle === 'shogun') {
        // Gold-trimmed crimson upturned collar + oni shoulder plates
        ctx.fillStyle = p.secondary;
        ctx.strokeStyle = p.accent;
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.moveTo(-bodyW * 0.56, -torsoH);
        ctx.lineTo(-bodyW * 0.38, -torsoH - 22);
        ctx.lineTo(bodyW * 0.38, -torsoH - 22);
        ctx.lineTo(bodyW * 0.56, -torsoH);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        // Oni pauldrons
        ctx.fillStyle = '#27272a';
        ctx.strokeStyle = '#eab308';
        ctx.beginPath();
        ctx.roundRect(-bodyW * 0.72, -torsoH - 8, 24, 24, 6);
        ctx.roundRect(bodyW * 0.34, -torsoH - 8, 24, 24, 6);
        ctx.fill();
        ctx.stroke();
      }

      // Dramatic stage-colored rim light on front chest edge!
      ctx.strokeStyle = maxMode ? '#fde047' : rimColor;
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(bodyW * 0.52, -torsoH + 4);
      ctx.lineTo(bodyW * 0.39, -12);
      ctx.stroke();
    }

    // Neck & Head
    ctx.save();
    ctx.translate(2, -torsoH - 6);
    ctx.rotate(pose.headTilt);

    // Neck
    ctx.fillStyle = fillColor(p.skinShadow);
    ctx.fillRect(-7, -8, 14, 14);

    // Head shape
    ctx.fillStyle = fillColor(p.skin);
    ctx.strokeStyle = ink;
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.ellipse(2, -20, 16, 18, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Eyes / visor glint
    if (!flash && !tintOverride) {
      ctx.fillStyle = isShogun ? '#f43f5e' : '#0f172a';
      ctx.beginPath();
      ctx.ellipse(9, -22, 3.2, 2.2, 0, 0, Math.PI * 2);
      ctx.fill();
      if (isShogun) {
        // glowing boss eye trail!
        ctx.strokeStyle = 'rgba(244, 63, 94, 0.85)';
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.moveTo(9, -22);
        ctx.lineTo(-4, -25);
        ctx.stroke();
      }
      // Brow
      ctx.strokeStyle = ink;
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.moveTo(4, -27);
      ctx.lineTo(14, -25);
      ctx.stroke();
    }

    // Hair silhouette per character!
    ctx.fillStyle = fillColor(p.hair);
    ctx.strokeStyle = ink;
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    if (p.outfitStyle === 'brawler') {
      // Spiky Jax hair
      ctx.moveTo(-14, -22);
      ctx.lineTo(-18, -36);
      ctx.lineTo(-6, -34);
      ctx.lineTo(-2, -48);
      ctx.lineTo(8, -38);
      ctx.lineTo(18, -44);
      ctx.lineTo(16, -28);
      ctx.lineTo(4, -30);
    } else if (p.outfitStyle === 'cyber') {
      // Sleek Maya bob + turquoise streak
      ctx.moveTo(-16, -16);
      ctx.lineTo(-19, -36);
      ctx.lineTo(2, -42);
      ctx.lineTo(20, -32);
      ctx.lineTo(16, -16);
      ctx.lineTo(6, -28);
      ctx.lineTo(-8, -28);
    } else if (p.outfitStyle === 'monk') {
      // Tao swept-back hair
      ctx.moveTo(-18, -24);
      ctx.lineTo(-10, -40);
      ctx.lineTo(14, -38);
      ctx.lineTo(16, -26);
      ctx.lineTo(-2, -30);
    } else if (p.outfitStyle === 'titan') {
      // Kane rugged buzzcut
      ctx.moveTo(-14, -22);
      ctx.lineTo(-12, -38);
      ctx.lineTo(10, -38);
      ctx.lineTo(15, -27);
      ctx.lineTo(-2, -30);
    } else {
      // Shogun Syd swept silver mane
      ctx.moveTo(-22, -26);
      ctx.lineTo(-24, -44);
      ctx.lineTo(-8, -42);
      ctx.lineTo(0, -50);
      ctx.lineTo(16, -42);
      ctx.lineTo(22, -28);
      ctx.lineTo(8, -32);
    }
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Maya's turquoise hair highlight
    if (isCyber && !flash && !tintOverride) {
      ctx.strokeStyle = '#2dd4bf';
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.moveTo(2, -38);
      ctx.lineTo(16, -22);
      ctx.stroke();
    }

    // Jax's crimson headband across brow
    if (p.headband && !flash && !tintOverride) {
      ctx.fillStyle = p.headband;
      ctx.strokeStyle = ink;
      ctx.lineWidth = 1.8;
      ctx.fillRect(-15, -31, 32, 6);
      ctx.strokeRect(-15, -31, 32, 6);
    }

    ctx.restore(); // head
    ctx.restore(); // torso

    // Front leg
    drawLimb(8, hipY + 4, 38, pose.lThigh, 36, pose.lShin, limbW, p.pants, p.pants, p.boots, true);

    // Front arm (holds katana blade for Shogun Syd!)
    drawLimb(
      12,
      hipY - torsoH + 14,
      30,
      pose.lUpperArm,
      28,
      pose.lForeArm,
      limbW - 1,
      isShogun || isCyber || p.outfitStyle === 'monk' ? p.primary : p.skin,
      isCyber ? p.primary : p.skin,
      p.accent,
      false,
      true
    );

    ctx.restore();
  }

  private drawProjectile(ctx: CanvasRenderingContext2D, p: ActiveProjectile, frame: number): void {
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.scale(p.facing, 1);

    const pulse = 1 + Math.sin(frame * 0.45) * 0.12;
    const glow = ctx.createRadialGradient(0, 0, 6, 0, 0, Math.max(p.width, p.height) * 0.9);
    glow.addColorStop(0, `${p.secondaryColor}ee`);
    glow.addColorStop(0.45, `${p.color}aa`);
    glow.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.ellipse(0, 0, p.width * 0.9 * pulse, p.height * 0.9 * pulse, 0, 0, Math.PI * 2);
    ctx.fill();

    if (p.style === 'wave') {
      ctx.fillStyle = p.color;
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(0, 0, p.height * 0.52 * pulse, -Math.PI * 0.58, Math.PI * 0.58);
      ctx.quadraticCurveTo(-p.width * 0.55, 0, 0, -p.height * 0.52 * pulse);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    } else if (p.style === 'dragon') {
      // Serpentine glowing chi dragon head
      for (let i = 0; i < 4; i++) {
        const ox = -i * 18;
        const oy = Math.sin(frame * 0.35 + i * 1.1) * 7;
        ctx.fillStyle = i === 0 ? p.secondaryColor : p.color;
        ctx.globalAlpha = 1 - i * 0.18;
        ctx.beginPath();
        ctx.arc(ox, oy, (24 - i * 3) * pulse, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(10, -5, 4, 0, Math.PI * 2);
      ctx.fill();
    } else if (p.style === 'shockwave') {
      ctx.fillStyle = p.color;
      ctx.strokeStyle = '#fef08a';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(-p.width * 0.5, p.height * 0.5);
      ctx.lineTo(-p.width * 0.2, -p.height * 0.45 * pulse);
      ctx.lineTo(0, p.height * 0.1);
      ctx.lineTo(p.width * 0.25, -p.height * 0.65 * pulse);
      ctx.lineTo(p.width * 0.5, p.height * 0.5);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    } else if (p.style === 'slash') {
      ctx.strokeStyle = p.color;
      ctx.lineWidth = 14;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.arc(-26, 0, p.height * 0.55, -deg(72), deg(72));
      ctx.stroke();
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(-22, 0, p.height * 0.55, -deg(64), deg(64));
      ctx.stroke();
    } else {
      ctx.fillStyle = p.secondaryColor;
      ctx.strokeStyle = p.color;
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.arc(0, 0, p.height * 0.44 * pulse, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }

    ctx.restore();
  }

  private drawParticle(ctx: CanvasRenderingContext2D, p: Particle): void {
    ctx.save();
    ctx.globalAlpha = p.alpha;
    if (p.kind === 'ring') {
      const progress = 1 - p.life / p.maxLife;
      const r = 16 + p.size * progress;
      ctx.strokeStyle = p.color;
      ctx.lineWidth = Math.max(1.5, 9 * (1 - progress));
      ctx.beginPath();
      ctx.arc(p.x, p.y, r, 0, Math.PI * 2);
      ctx.stroke();
    } else if (p.kind === 'spark') {
      ctx.translate(p.x, p.y);
      ctx.rotate(p.angle ?? 0);
      ctx.fillStyle = p.color;
      ctx.fillRect(-p.size * 2.2, -1.6, p.size * 4.4, 3.2);
    } else if (p.kind === 'shard') {
      ctx.translate(p.x, p.y);
      ctx.rotate(p.angle ?? 0);
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.moveTo(-p.size, 0);
      ctx.lineTo(0, -p.size * 0.5);
      ctx.lineTo(p.size, 0);
      ctx.lineTo(0, p.size * 0.5);
      ctx.closePath();
      ctx.fill();
    } else {
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  private drawSpeedlines(ctx: CanvasRenderingContext2D, cx: number, cy: number, color: string, frame: number): void {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.strokeStyle = color;
    for (let i = 0; i < 34; i++) {
      const ang = (i / 34) * Math.PI * 2 + (frame % 12) * 0.04;
      const inner = 120 + ((i * 37 + frame * 15) % 90);
      const outer = 980;
      ctx.lineWidth = i % 3 === 0 ? 4 : 1.5;
      ctx.globalAlpha = i % 3 === 0 ? 0.42 : 0.18;
      ctx.beginPath();
      ctx.moveTo(Math.cos(ang) * inner, Math.sin(ang) * inner);
      ctx.lineTo(Math.cos(ang) * outer, Math.sin(ang) * outer);
      ctx.stroke();
    }
    ctx.restore();
  }

  private drawWeather(ctx: CanvasRenderingContext2D, stage: StageDef, time: number, frozen: boolean): void {
    ctx.save();
    for (const d of this.weather) {
      if (!frozen) {
        if (stage.weather === 'apexStorm' || stage.weather === 'lanternRain' || stage.weather === 'quayDrizzle') {
          d.y += d.speed * 1.4;
          d.x -= d.speed * (stage.weather === 'apexStorm' ? 0.34 : 0.14);
          if (d.y > WORLD_HEIGHT + 20) {
            d.y = -20;
            d.x = Math.random() * (WORLD_WIDTH + 180);
          }
          if (d.x < -60) d.x = WORLD_WIDTH + 60;
        } else {
          // Rising/drifting golden motes, surf mist, or harbour sparkles
          d.y -= d.speed * 0.35;
          d.x += Math.sin(time + d.phase) * 0.5;
          if (d.y < -15) {
            d.y = WORLD_HEIGHT + 15;
            d.x = Math.random() * WORLD_WIDTH;
          }
        }
      }

      if (stage.weather === 'apexStorm' || stage.weather === 'lanternRain' || stage.weather === 'quayDrizzle') {
        ctx.strokeStyle =
          stage.weather === 'apexStorm'
            ? `rgba(226, 232, 240, ${d.alpha})`
            : stage.weather === 'lanternRain'
              ? `rgba(253, 164, 175, ${d.alpha * 0.65})`
              : `rgba(186, 230, 253, ${d.alpha * 0.58})`;
        ctx.lineWidth = stage.weather === 'apexStorm' ? 1.7 : 1.2;
        ctx.beginPath();
        ctx.moveTo(d.x, d.y);
        ctx.lineTo(d.x + d.len * (stage.weather === 'apexStorm' ? 0.25 : 0.12), d.y - d.len);
        ctx.stroke();
      } else {
        ctx.fillStyle =
          stage.weather === 'surfMist'
            ? `rgba(254, 243, 199, ${d.alpha * 0.7})`
            : `rgba(125, 211, 252, ${d.alpha * 0.78})`;
        ctx.beginPath();
        ctx.arc(d.x, d.y, d.size, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.restore();
  }
}
