import { emptyInput, type Difficulty, type InputState } from './types';

export interface AiMemory {
  thinkTimer: number;
  plan: 'approach' | 'retreat' | 'attack' | 'block' | 'jump' | 'special' | 'idle';
  reaction: number;
  blockChance: number;
  aggression: number;
}

export function createAiMemory(): AiMemory {
  return { thinkTimer: 0, plan: 'idle', reaction: 0, blockChance: 0.3, aggression: 0.5 };
}

const DIFF: Record<Difficulty, { reaction: number; block: number; aggro: number; think: number; superUse: number }> = {
  easy: { reaction: 22, block: 0.25, aggro: 0.4, think: 18, superUse: 0.15 },
  normal: { reaction: 14, block: 0.45, aggro: 0.6, think: 12, superUse: 0.35 },
  hard: { reaction: 9, block: 0.62, aggro: 0.75, think: 8, superUse: 0.55 },
  insane: { reaction: 5, block: 0.78, aggro: 0.9, think: 5, superUse: 0.8 },
};

export function aiInput(
  mem: AiMemory,
  difficulty: Difficulty,
  stageDifficulty: number,
  loop: number,
  selfX: number,
  oppX: number,
  selfHp: number,
  oppHp: number,
  selfMeter: number,
  oppMeter: number,
  selfBusy: boolean,
  oppAttacking: boolean,
  dist: number,
  facingRight: boolean,
  frame: number,
): InputState {
  const d = DIFF[difficulty];
  const loopBoost = Math.min(0.25, loop * 0.05);
  const stageBoost = (stageDifficulty - 1) * 0.05;
  mem.blockChance = Math.min(0.92, d.block + stageBoost + loopBoost);
  mem.aggression = Math.min(0.97, d.aggro + stageBoost + loopBoost);

  const input = emptyInput();
  if (selfBusy) return input;

  mem.thinkTimer--;
  if (mem.thinkTimer <= 0) {
    mem.thinkTimer = d.think + Math.floor(Math.random() * 6);
    const roll = Math.random();
    if (oppAttacking && roll < mem.blockChance) mem.plan = 'block';
    else if (dist > 420 && roll < 0.35) mem.plan = 'approach';
    else if (dist > 260 && roll < 0.5) mem.plan = Math.random() < 0.5 ? 'special' : 'approach';
    else if (dist < 150) {
      if (roll < mem.aggression) mem.plan = 'attack';
      else if (roll < mem.aggression + 0.15) mem.plan = 'retreat';
      else mem.plan = 'block';
    } else if (dist < 280) {
      mem.plan = roll < 0.45 ? 'approach' : roll < 0.7 ? 'jump' : 'attack';
    } else {
      mem.plan = roll < 0.6 ? 'approach' : 'special';
    }
    // desperation super
    if (selfMeter >= 100 && oppHp < 400 && Math.random() < d.superUse) mem.plan = 'special';
  }

  const toward = oppX > selfX;
  const setToward = () => { if (toward) input.right = true; else input.left = true; };
  const setAway = () => { if (toward) input.left = true; else input.right = true; };

  switch (mem.plan) {
    case 'approach': setToward(); break;
    case 'retreat': setAway(); break;
    case 'block': setAway(); input.guard = true; break;
    case 'jump': setToward(); input.up = true; break;
    case 'attack': {
      setToward();
      if (dist < 130) {
        if (Math.random() < 0.55) input.light = true;
        else if (Math.random() < 0.5) input.heavy = true;
        else input.special = true;
      }
      break;
    }
    case 'special': {
      setToward();
      if (selfMeter >= 100 && dist < 200 && Math.random() < d.superUse) input.super = true;
      else input.special = true;
      break;
    }
    default: break;
  }

  // reaction block on incoming projectile-ish
  if (oppAttacking && Math.random() < mem.blockChance * 0.5) {
    input.guard = true;
    setAway();
  }

  // low hp turtle
  if (selfHp < 250 && Math.random() < 0.3) {
    input.guard = true;
    setAway();
  }

  void facingRight;
  void frame;
  void selfMeter;
  void oppMeter;
  return input;
}
