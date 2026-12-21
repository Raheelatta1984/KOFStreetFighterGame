import type { GameEngine, FighterEntity } from './engine';
import { GROUND_Y, WORLD_H, WORLD_W, type StageDef } from './types';

export interface StageImages {
  [key: string]: HTMLImageElement | undefined;
}

export function loadStageImages(stages: StageDef[], onLoad: () => void) {
  const imgs: StageImages = {};
  let pending = stages.length;
  if (pending === 0) { onLoad(); return imgs; }
  for (const s of stages) {
    const img = new Image();
    img.onload = () => { pending--; if (pending === 0) onLoad(); };
    img.onerror = () => { pending--; if (pending === 0) onLoad(); };
    img.src = s.image;
    imgs[s.id] = img;
  }
  return imgs;
}

function drawSkyline(ctx: CanvasRenderingContext2D, stage: StageDef, camX: number, t: number) {
  const id = stage.id;
  ctx.save();
  ctx.fillStyle = 'rgba(0,0,0,0.25)';
  if (id === 'bondi-beach') {
    // pavilion + surf break
    ctx.fillRect(120 - camX * 0.2, 380, 220, 220);
    ctx.fillRect(900 - camX * 0.2, 420, 160, 180);
    ctx.fillStyle = 'rgba(255,255,255,0.5)';
    for (let i = 0; i < 5; i++) {
      const x = 200 + i * 180 - camX * 0.3;
      ctx.beginPath();
      ctx.arc(x, 470 + Math.sin(t * 0.05 + i) * 6, 60, Math.PI, 0);
      ctx.fill();
    }
  } else if (id === 'chinatown-haymarket') {
    ctx.fillRect(60 - camX * 0.2, 300, 140, 300);
    ctx.fillRect(1050 - camX * 0.2, 280, 160, 320);
    ctx.fillStyle = '#f43f5e';
    for (let i = 0; i < 8; i++) {
      const x = 150 + i * 130 - camX * 0.25;
      ctx.beginPath();
      ctx.arc(x, 340 + Math.sin(t * 0.03 + i * 1.3) * 8, 16, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (id === 'darling-harbour') {
    ctx.fillRect(80 - camX * 0.2, 360, 200, 240);
    ctx.fillRect(980 - camX * 0.2, 340, 220, 260);
    ctx.fillStyle = '#fda4af';
    for (let i = 0; i < 6; i++) {
      const x = 300 + i * 140 - camX * 0.3;
      const y = 120 + Math.sin(t * 0.04 + i * 2) * 20;
      ctx.beginPath();
      ctx.arc(x, y, 4 + (i % 3) * 2, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (id === 'circular-quay') {
    // Opera House sails
    ctx.fillStyle = '#f8fafc';
    for (let i = 0; i < 3; i++) {
      const x = 180 + i * 90 - camX * 0.25;
      ctx.beginPath();
      ctx.moveTo(x, 600);
      ctx.quadraticCurveTo(x + 40, 300 - i * 20, x + 90, 600);
      ctx.fill();
    }
    // Harbour Bridge arch
    ctx.strokeStyle = '#334155';
    ctx.lineWidth = 10;
    ctx.beginPath();
    ctx.arc(900 - camX * 0.2, 600, 220, Math.PI, 0);
    ctx.stroke();
    ctx.lineWidth = 4;
    for (let i = 0; i < 8; i++) {
      const x = 700 + i * 55 - camX * 0.2;
      ctx.beginPath();
      ctx.moveTo(x, 600);
      ctx.lineTo(x, 600 - Math.sin((i / 7) * Math.PI) * 200);
      ctx.stroke();
    }
  } else {
    // Barangaroo towers
    ctx.fillStyle = '#1f2937';
    for (let i = 0; i < 6; i++) {
      const x = 60 + i * 200 - camX * 0.25;
      const h = 220 + ((i * 67) % 160);
      ctx.fillRect(x, 600 - h, 140, h);
    }
    ctx.fillStyle = '#f59e0b';
    for (let i = 0; i < 20; i++) {
      const x = 100 + ((i * 137) % 1100) - camX * 0.3;
      const y = 300 + ((i * 53) % 240);
      ctx.fillRect(x, y, 5, 5);
    }
  }
  ctx.restore();
}

function drawFighter(ctx: CanvasRenderingContext2D, f: FighterEntity, camX: number, t: number) {
  const x = f.x - camX;
  const y = f.y;
  const p = f.def.palette;
  const facing = f.facing;
  const bob = f.state === 'idle' || f.state === 'walk' ? Math.sin(t * 0.15 + f.x * 0.01) * 2 : 0;
  const crouch = f.state === 'crouch' ? 26 : 0;
  const flash = f.flash > 0 && f.frame % 4 < 2;

  ctx.save();
  // shadow
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  ctx.beginPath();
  ctx.ellipse(x, GROUND_Y + 8, 34, 8, 0, 0, Math.PI * 2);
  ctx.fill();

  // wet reflection
  ctx.globalAlpha = 0.22;
  ctx.fillStyle = p.top;
  ctx.fillRect(x - 14, y + 10, 28, 34);
  ctx.globalAlpha = 1;

  ctx.translate(x, y + bob - crouch * 0.4);

  const bodyCol = flash ? '#ffffff' : p.top;
  const legCol = flash ? '#ffffff' : p.bottom;
  const skinCol = flash ? '#ffffff' : p.skin;

  // legs
  ctx.fillStyle = legCol;
  const legSwing = f.state === 'walk' ? Math.sin(t * 0.4) * 10 : 0;
  ctx.fillRect(-12 + legSwing * 0.4, -38, 10, 38);
  ctx.fillRect(2 - legSwing * 0.4, -38, 10, 38);

  // torso
  ctx.fillStyle = bodyCol;
  ctx.fillRect(-16, -78, 32, 44);
  // belt/accent
  ctx.fillStyle = p.accent;
  ctx.fillRect(-16, -40, 32, 6);

  // head
  ctx.fillStyle = skinCol;
  ctx.beginPath();
  ctx.arc(0, -92, 13, 0, Math.PI * 2);
  ctx.fill();
  // hair
  ctx.fillStyle = flash ? '#fff' : p.hair;
  ctx.beginPath();
  ctx.arc(0, -97, 13, Math.PI, 0);
  ctx.fill();
  // headband accent
  ctx.fillStyle = p.accent;
  ctx.fillRect(-13, -96, 26, 4);

  // arms — pose by state
  ctx.fillStyle = skinCol;
  const armY = -68;
  if (f.state === 'attack' || f.state === 'super') {
    const d = f.attack;
    const t2 = f.stateTimer;
    const ext = d && t2 >= d.startup && t2 < d.startup + d.active ? 46 : 22;
    const isUpper = f.attackKind === 'uppercut';
    const isDash = f.attackKind === 'dash' || f.attackKind === 'cinematic';
    if (isUpper) {
      ctx.fillRect(facing * 6 - 5, armY - 34, 10, 34);
      ctx.fillRect(facing * -8 - 5, armY - 10, 10, 20);
    } else if (isDash) {
      ctx.fillRect(facing * 10, armY - 4, ext, 10);
      ctx.fillRect(facing * -20, armY + 2, 20, 8);
    } else {
      ctx.fillRect(facing * 10, armY - 4, ext, 10);
      ctx.fillRect(facing * -14, armY + 2, 16, 8);
    }
    // impact glow
    if (d && t2 >= d.startup && t2 < d.startup + d.active) {
      ctx.fillStyle = p.glow;
      ctx.globalAlpha = 0.7;
      ctx.beginPath();
      ctx.arc(facing * (30 + ext), armY, 14, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = 1;
    }
  } else if (f.state === 'hit') {
    ctx.fillRect(-24, armY - 10, 10, 22);
    ctx.fillRect(14, armY - 10, 10, 22);
  } else if (f.state === 'block') {
    ctx.fillRect(facing * 8 - 5, armY - 8, 10, 26);
    ctx.fillRect(facing * 14 - 5, armY - 4, 10, 22);
    // guard shield
    ctx.strokeStyle = '#7dd3fc';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(facing * 26, armY + 4, 22, -1.2, 1.2);
    ctx.stroke();
  } else if (f.state === 'roll') {
    ctx.fillRect(-16, -30, 32, 18);
  } else if (f.state === 'ko') {
    ctx.fillRect(-10, -20, 20, 14);
  } else {
    // guard stance
    ctx.fillRect(facing * 8 - 5, armY, 10, 20);
    ctx.fillRect(facing * -10 - 5, armY + 4, 10, 16);
  }

  // MAX mode aura
  if (f.maxMode) {
    ctx.strokeStyle = p.glow;
    ctx.globalAlpha = 0.6 + Math.sin(t * 0.3) * 0.3;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.ellipse(0, -48, 30, 52, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.globalAlpha = 1;
  }

  // name tag
  ctx.fillStyle = 'rgba(0,0,0,0.55)';
  ctx.fillRect(-30, -122, 60, 14);
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 9px system-ui';
  ctx.textAlign = 'center';
  ctx.fillText(f.def.name, 0, -112);

  ctx.restore();
}

export function renderGame(ctx: CanvasRenderingContext2D, engine: GameEngine, stage: StageDef, images: StageImages, canvasW: number, canvasH: number, t: number) {
  const camX = engine.cameraX;
  const shakeX = engine.shake > 0.5 ? (Math.random() - 0.5) * engine.shake : 0;
  const shakeY = engine.shake > 0.5 ? (Math.random() - 0.5) * engine.shake * 0.6 : 0;
  ctx.save();
  ctx.translate(shakeX, shakeY);

  // sky gradient
  const grad = ctx.createLinearGradient(0, 0, 0, WORLD_H);
  grad.addColorStop(0, stage.skyTop);
  grad.addColorStop(0.55, stage.skyMid);
  grad.addColorStop(1, stage.skyBot);
  ctx.fillStyle = grad;
  ctx.fillRect(-20, -20, WORLD_W + 40, WORLD_H + 40);

  // stage image (cover)
  const img = images[stage.id];
  if (img && img.complete && img.naturalWidth > 0) {
    ctx.globalAlpha = 0.92;
    const iw = img.naturalWidth, ih = img.naturalHeight;
    const scale = Math.max(WORLD_W / iw, 560 / ih);
    const dw = iw * scale, dh = ih * scale;
    ctx.drawImage(img, (WORLD_W - dw) / 2 - camX * 0.15, 560 - dh, dw, dh);
    ctx.globalAlpha = 1;
    // darken bottom for combat lane readability
    const lane = ctx.createLinearGradient(0, 420, 0, 720);
    lane.addColorStop(0, 'rgba(0,0,0,0)');
    lane.addColorStop(1, 'rgba(0,0,0,0.55)');
    ctx.fillStyle = lane;
    ctx.fillRect(0, 420, WORLD_W, 300);
  } else {
    drawSkyline(ctx, stage, camX, t);
  }

  // ground
  ctx.fillStyle = stage.ground;
  ctx.fillRect(0, GROUND_Y, WORLD_W, WORLD_H - GROUND_Y);
  ctx.fillStyle = stage.groundDark;
  ctx.fillRect(0, GROUND_Y, WORLD_W, 8);
  // ground pattern
  ctx.strokeStyle = 'rgba(0,0,0,0.18)';
  ctx.lineWidth = 2;
  for (let x = -((camX % 80) + 80); x < WORLD_W; x += 80) {
    ctx.beginPath();
    ctx.moveTo(x, GROUND_Y + 8);
    ctx.lineTo(x, WORLD_H);
    ctx.stroke();
  }
  ctx.fillStyle = stage.accent;
  ctx.globalAlpha = 0.8;
  ctx.fillRect(0, GROUND_Y + 2, WORLD_W, 3);
  ctx.globalAlpha = 1;

  // wet floor reflections
  if (stage.wetFloor) {
    ctx.save();
    ctx.globalAlpha = 0.16;
    ctx.fillStyle = stage.accent;
    ctx.fillRect(0, GROUND_Y + 14, WORLD_W, 60);
    ctx.restore();
  }

  // rain
  if (stage.weather === 'rain' || stage.weather === 'storm') {
    ctx.strokeStyle = 'rgba(186,230,253,0.55)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    for (const r of engine.rainDrops) {
      ctx.moveTo(r.x - camX * 0.5, r.y);
      ctx.lineTo(r.x - camX * 0.5 - 4, r.y + 14);
    }
    ctx.stroke();
  }

  // fighters (P2 first so P1 on top)
  drawFighter(ctx, engine.p2, camX, t);
  drawFighter(ctx, engine.p1, camX, t);

  // projectiles
  for (const p of engine.projectiles) {
    const x = p.x - camX;
    const g = ctx.createRadialGradient(x, p.y, 2, x, p.y, p.size + 8);
    g.addColorStop(0, '#ffffff');
    g.addColorStop(0.4, p.color);
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, p.y, p.size + 8, 0, Math.PI * 2);
    ctx.fill();
  }

  // particles
  for (const pt of engine.particles) {
    const a = 1 - pt.life / pt.maxLife;
    ctx.globalAlpha = a;
    ctx.fillStyle = pt.color;
    ctx.fillRect(pt.x - camX - pt.size / 2, pt.y - pt.size / 2, pt.size, pt.size);
  }
  ctx.globalAlpha = 1;

  // flash overlay
  if (engine.flash > 0) {
    ctx.fillStyle = `rgba(255,255,255,${engine.flash / 20})`;
    ctx.fillRect(0, 0, WORLD_W, WORLD_H);
  }

  // vignette
  const vg = ctx.createRadialGradient(WORLD_W / 2, WORLD_H / 2, 300, WORLD_W / 2, WORLD_H / 2, 800);
  vg.addColorStop(0, 'rgba(0,0,0,0)');
  vg.addColorStop(1, 'rgba(0,0,0,0.35)');
  ctx.fillStyle = vg;
  ctx.fillRect(0, 0, WORLD_W, WORLD_H);

  ctx.restore();
  void canvasW; void canvasH;
}
