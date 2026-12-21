import {
  ActiveProjectile,
  Difficulty,
  FighterState,
  InputState,
  MAX_METER,
} from './types';

const EMPTY_INPUT: InputState = {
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

function difficultyFactor(difficulty: Difficulty, stageIndex: number, loopNumber: number): number {
  const base =
    difficulty === 'easy'
      ? 0.28
      : difficulty === 'normal'
        ? 0.52
        : difficulty === 'hard'
          ? 0.74
          : 0.9;
  const stageBoost = stageIndex * 0.045;
  const loopBoost = (loopNumber - 1) * 0.08;
  return Math.min(0.98, base + stageBoost + loopBoost);
}

export function computeCpuInput(
  self: FighterState,
  opp: FighterState,
  projectiles: ActiveProjectile[],
  difficulty: Difficulty,
  stageIndex: number,
  loopNumber: number
): InputState {
  const input: InputState = { ...EMPTY_INPUT };
  const skill = difficultyFactor(difficulty, stageIndex, loopNumber);
  const dx = opp.x - self.x;
  const dist = Math.abs(dx);
  const forwardLeft = self.facing === -1;

  const setForward = () => {
    if (forwardLeft) input.left = true;
    else input.right = true;
  };
  const setBack = () => {
    if (forwardLeft) input.right = true;
    else input.left = true;
  };

  // Detect incoming enemy projectile
  const threatProj = projectiles.find(
    (p) =>
      p.ownerSlot !== self.slot &&
      ((self.facing === 1 && p.x > self.x && p.x - self.x < 250 && p.vx < 0) ||
        (self.facing === -1 && p.x < self.x && self.x - p.x < 250 && p.vx > 0))
  );

  // Decrement decision timer
  self.aiState.timer -= 1;

  // Immediate defensive reaction if opponent is attacking close or projectile incoming
  const oppAttacking =
    opp.action === 'attack' && opp.move && dist < (opp.move.hitbox.width + opp.move.hitbox.offsetX + 52);

  if (threatProj && self.aiState.timer < 8) {
    const r = Math.random();
    if (r < skill * 0.45 && self.action !== 'rollF') {
      setForward();
      input.roll = true;
      return input;
    }
    if (r < skill * 0.72) {
      setBack();
      input.guard = true;
      return input;
    }
    if (r < skill * 0.85) {
      input.up = true;
      setForward();
      return input;
    }
  }

  if (oppAttacking && Math.random() < skill * 0.58) {
    setBack();
    input.guard = true;
    if (opp.move?.height === 'low') {
      input.down = true;
    }
    // Punish with anti-air or EX reversal on higher skill
    if (opp.y < self.y - 60 && dist < 130 && Math.random() < skill * 0.35) {
      input.down = true;
      input.special = true;
      return input;
    }
    return input;
  }

  // Re-evaluate high-level intent
  if (self.aiState.timer <= 0) {
    const roll = Math.random();
    self.aiState.wantJump = false;
    self.aiState.wantCrouch = false;
    self.aiState.wantSpecial = false;
    self.aiState.wantLight = false;
    self.aiState.wantHeavy = false;
    self.aiState.wantRoll = false;
    self.aiState.wantGuard = false;
    self.aiState.wantSuper = false;
    self.aiState.wantMax = false;
    self.aiState.wantAssist = false;

    const minThink = Math.max(8, Math.round(28 - skill * 18));
    self.aiState.timer = minThink + Math.floor(Math.random() * 14);

    // Super finisher / big swing opportunity
    if (
      self.meter >= MAX_METER &&
      dist < 220 &&
      (opp.hp / opp.maxHp < 0.42 || self.comboCount >= 2 || roll < skill * 0.25)
    ) {
      self.aiState.intent = 'pressure';
      self.aiState.wantSuper = true;
    } else if (
      !self.maxModeActive &&
      self.meter >= 55 &&
      self.hp / self.maxHp < 0.5 &&
      dist < 170 &&
      roll < skill * 0.24
    ) {
      self.aiState.intent = 'pressure';
      self.aiState.wantMax = true;
    } else if (
      self.assistCooldown <= 0 &&
      self.team.length > 1 &&
      dist > 140 &&
      dist < 420 &&
      roll < skill * 0.22
    ) {
      self.aiState.wantAssist = true;
      self.aiState.intent = 'approach';
    } else if (opp.y < self.y - 75 && dist < 170 && roll < skill * 0.52) {
      self.aiState.intent = 'antiAir';
      self.aiState.wantCrouch = true;
      self.aiState.wantSpecial = true;
    } else if (dist > 340) {
      if (roll < 0.38 + skill * 0.14) {
        self.aiState.intent = 'zone';
        self.aiState.wantSpecial = true;
      } else if (roll < 0.68) {
        self.aiState.intent = 'approach';
      } else if (roll < 0.85) {
        self.aiState.intent = 'approach';
        self.aiState.wantJump = true;
      } else {
        self.aiState.intent = 'approach';
        self.aiState.wantRoll = true;
      }
    } else if (dist > 165) {
      if (roll < 0.32 + skill * 0.18) {
        self.aiState.intent = 'pressure';
        self.aiState.wantSpecial = true;
      } else if (roll < 0.68) {
        self.aiState.intent = 'approach';
      } else if (roll < 0.82) {
        self.aiState.intent = 'wait';
      } else {
        self.aiState.intent = 'retreat';
      }
    } else {
      // Close quarters
      if (roll < 0.34 + skill * 0.15) {
        self.aiState.intent = 'pressure';
        self.aiState.wantLight = true;
      } else if (roll < 0.58 + skill * 0.1) {
        self.aiState.intent = 'pressure';
        self.aiState.wantHeavy = true;
        self.aiState.wantCrouch = Math.random() < 0.38;
      } else if (roll < 0.72 + skill * 0.08) {
        self.aiState.intent = 'pressure';
        self.aiState.wantSpecial = true;
        self.aiState.wantCrouch = Math.random() < 0.45;
      } else if (roll < 0.84) {
        self.aiState.intent = 'block';
        self.aiState.wantGuard = true;
      } else if (roll < 0.92) {
        self.aiState.intent = 'retreat';
        self.aiState.wantRoll = true;
      } else {
        self.aiState.intent = 'retreat';
      }
    }
  }

  // Hit-confirm combo cancels when CPU lands a hit!
  if (self.action === 'attack' && self.move && self.moveConnected && !self.moveBlocked) {
    if (self.move.id === 'light1' && Math.random() < skill * 0.78) {
      input.light = true;
    } else if (self.move.id === 'light2' && Math.random() < skill * 0.72) {
      input.heavy = true;
    } else if (self.move.id === 'heavy' && Math.random() < skill * 0.62) {
      setForward();
      input.special = true;
    } else if (self.move.kind === 'special' && self.meter >= MAX_METER && Math.random() < skill * 0.55) {
      input.super = true;
    } else if (self.move.kind === 'normal' && self.meter >= 30 && Math.random() < skill * 0.25) {
      input.heavy = true;
      input.special = true;
    }
  }

  // Execute intent
  switch (self.aiState.intent) {
    case 'approach':
      setForward();
      if (self.aiState.wantJump) input.up = true;
      if (self.aiState.wantRoll) input.roll = true;
      if (dist < 120 && Math.random() < skill * 0.25) input.light = true;
      break;
    case 'retreat':
      setBack();
      if (self.aiState.wantRoll) input.roll = true;
      break;
    case 'block':
      setBack();
      input.guard = true;
      if (opp.action === 'attack' && opp.move?.height === 'low') input.down = true;
      break;
    case 'zone':
      if (self.aiState.wantSpecial) {
        input.special = true;
        self.aiState.wantSpecial = false;
      }
      break;
    case 'antiAir':
      input.down = true;
      if (self.aiState.wantSpecial) {
        input.special = true;
        self.aiState.wantSpecial = false;
      }
      break;
    case 'pressure':
      if (self.aiState.wantSuper) {
        input.super = true;
        self.aiState.wantSuper = false;
      } else if (self.aiState.wantMax) {
        input.down = true;
        input.super = true;
        self.aiState.wantMax = false;
      } else if (self.aiState.wantLight) {
        input.light = true;
        self.aiState.wantLight = false;
      } else if (self.aiState.wantHeavy) {
        if (self.aiState.wantCrouch) input.down = true;
        input.heavy = true;
        self.aiState.wantHeavy = false;
      } else if (self.aiState.wantSpecial) {
        if (self.aiState.wantCrouch) input.down = true;
        else setForward();
        input.special = true;
        if (self.meter >= 50 && Math.random() < skill * 0.3) {
          input.heavy = true; // EX!
        }
        self.aiState.wantSpecial = false;
      } else {
        setForward();
      }
      break;
    case 'wait':
      break;
  }

  if (self.aiState.wantAssist) {
    input.assist = true;
    self.aiState.wantAssist = false;
  }

  return input;
}
