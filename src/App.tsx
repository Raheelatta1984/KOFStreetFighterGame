import { useCallback, useEffect, useRef, useState } from 'react';
import { FighterHud } from './components/FighterHud';
import { FighterSelect } from './components/FighterSelect';
import { MatchOverlays } from './components/MatchOverlays';
import { TouchControls } from './components/TouchControls';
import { soundEngine } from './game/audio';
import { EMPTY_INPUT, FightingEngine } from './game/engine';
import { FIGHTER_IDS } from './game/fighters';
import { GameRenderer } from './game/renderer';
import { Difficulty, FighterId, GameMode, GameOptions, HudSnapshot, InputState } from './game/types';
import { isTouchCapable } from './utils/helpers';
import SportsHub from './components/SportsHub';
import './sports.css';

export function App() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const engineRef = useRef<FightingEngine | null>(null);
  const rendererRef = useRef<GameRenderer | null>(null);

  const pressedCodesRef = useRef<Set<string>>(new Set());
  const touchInputRef = useRef<InputState>({ ...EMPTY_INPUT });
  const modeRef = useRef<GameMode>('arcade');
  const coopRef = useRef(false);

  const [hud, setHud] = useState<HudSnapshot | null>(null);
  const [showSportsHub, setShowSportsHub] = useState(true);
  const [gameOptions, setGameOptions] = useState<GameOptions>({
    halfOpponentHealth: false, coOpPlayer: false, infiniteMax: false,
    multiPowerThrows: false, directionalPowerThrows: false,
  });
  coopRef.current = gameOptions.coOpPlayer;
  const [mode, setMode] = useState<GameMode>('arcade');
  const [difficulty, setDifficulty] = useState<Difficulty>('normal');
  const [stageIndex, setStageIndex] = useState<number>(0);
  const [p1Team, setP1Team] = useState<FighterId[]>(['jax', 'maya', 'tao']);
  const [p2Pick, setP2Pick] = useState<FighterId>('shogun');
  const [showTouch, setShowTouch] = useState<boolean>(() => isTouchCapable());

  useEffect(() => {
    modeRef.current = mode;
  }, [mode]);

  const computeInputs = useCallback((): { p1: InputState; p2: InputState } => {
    const keys = pressedCodesRef.current;
    const t = touchInputRef.current;
    const has = (...codes: string[]) => codes.some((c) => keys.has(c));

    if (modeRef.current === 'versus') {
      const p1: InputState = {
        left: has('KeyA') || t.left,
        right: has('KeyD') || t.right,
        up: has('KeyW') || t.up,
        down: has('KeyS') || t.down,
        light: has('KeyF') || t.light,
        heavy: has('KeyG') || t.heavy,
        special: has('KeyH') || t.special,
        super: has('KeyR') || t.super,
        max: has('KeyB') || t.max,
        recharge: has('KeyY') || t.recharge,
        power: has('KeyN') || t.power,
        roll: has('ShiftLeft') || t.roll,
        guard: has('KeyQ') || t.guard,
        assist: has('KeyT') || t.assist,
      };
      const p2: InputState = {
        left: has('ArrowLeft'),
        right: has('ArrowRight'),
        up: has('ArrowUp'),
        down: has('ArrowDown'),
        light: has('Digit1', 'Numpad1'),
        heavy: has('Digit2', 'Numpad2'),
        special: has('Digit3', 'Numpad3'),
        super: has('Digit0', 'Numpad0'),
        max: has('NumpadDecimal'),
        recharge: has('NumpadSubtract'),
        power: has('NumpadAdd'),
        roll: has('ShiftRight'),
        guard: has('Slash'),
        assist: has('Enter', 'NumpadEnter'),
      };
      return { p1, p2 };
    }

    const p1: InputState = {
      left: has('KeyA') || (!coopRef.current && has('ArrowLeft')) || t.left,
      right: has('KeyD') || (!coopRef.current && has('ArrowRight')) || t.right,
      up: has('KeyW') || (!coopRef.current && has('ArrowUp')) || t.up,
      down: has('KeyS') || (!coopRef.current && has('ArrowDown')) || t.down,
      light: has('KeyJ', 'KeyZ') || t.light,
      heavy: has('KeyK', 'KeyX') || t.heavy,
      special: has('KeyL', 'KeyC') || t.special,
      super: has('KeyU', 'KeyV', 'Space') || t.super,
      max: has('KeyB') || t.max,
      recharge: has('KeyY') || t.recharge,
      power: has('KeyN') || t.power,
      roll: has('ShiftLeft', 'ShiftRight') || t.roll,
      guard: has('KeyI') || t.guard,
      assist: has('KeyE', 'KeyO') || t.assist,
    };

    const p2: InputState = coopRef.current ? {
      left: has('ArrowLeft'), right: has('ArrowRight'), up: has('ArrowUp'), down: has('ArrowDown'),
      light: has('Digit1', 'Numpad1'), heavy: has('Digit2', 'Numpad2'),
      special: has('Digit3', 'Numpad3'), super: has('Digit0', 'Numpad0'),
      max: has('NumpadDecimal'), recharge: has('NumpadSubtract'), power: has('NumpadAdd'), roll: has('ShiftRight'), guard: has('Slash'), assist: has('Enter', 'NumpadEnter'),
    } : { ...EMPTY_INPUT };
    return { p1, p2 };
  }, []);

  // Initialize engine, renderer, canvas DPR sizing & requestAnimationFrame loop
  useEffect(() => {
    const engine = new FightingEngine((snapshot) => {
      setHud(snapshot);
    });
    const renderer = new GameRenderer();
    engineRef.current = engine;
    rendererRef.current = renderer;
    engine.emitHud(true);

    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let cssW = window.innerWidth;
    let cssH = window.innerHeight;

    const resize = () => {
      cssW = window.innerWidth;
      cssH = window.innerHeight;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.max(1, Math.floor(cssW * dpr));
      canvas.height = Math.max(1, Math.floor(cssH * dpr));
      canvas.style.width = `${cssW}px`;
      canvas.style.height = `${cssH}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();
    window.addEventListener('resize', resize);

    let rafId = 0;
    let lastTime = performance.now();

    const loop = (now: number) => {
      const dt = Math.min(0.05, Math.max(0, (now - lastTime) / 1000));
      lastTime = now;

      const { p1, p2 } = computeInputs();
      engine.setInputs(p1, p2);
      engine.step(dt);
      renderer.render(ctx, engine, cssW, cssH);

      rafId = requestAnimationFrame(loop);
    };
    rafId = requestAnimationFrame(loop);

    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', resize);
      soundEngine.stopMusic();
    };
  }, [computeInputs]);

  // Global keyboard bindings
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      soundEngine.unlock();
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) {
        e.preventDefault();
      }

      if (e.code === 'KeyM' && !e.repeat) {
        engineRef.current?.toggleMute();
        return;
      }

      if ((e.code === 'Escape' || e.code === 'KeyP') && !e.repeat) {
        const sc = engineRef.current?.screen;
        if (sc === 'playing' || sc === 'paused') {
          engineRef.current?.togglePause();
        }
        return;
      }

      // Allow instant skip of VS splash
      if (engineRef.current?.screen === 'vs' && !e.repeat && !e.ctrlKey && !e.metaKey && !e.altKey) {
        engineRef.current.advanceFromVs();
        return;
      }

      pressedCodesRef.current.add(e.code);
    };

    const handleKeyUp = (e: KeyboardEvent) => {
      pressedCodesRef.current.delete(e.code);
    };

    const handleBlur = () => {
      pressedCodesRef.current.clear();
      touchInputRef.current = { ...EMPTY_INPUT };
    };

    window.addEventListener('keydown', handleKeyDown, { passive: false });
    window.addEventListener('keyup', handleKeyUp);
    window.addEventListener('blur', handleBlur);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('keyup', handleKeyUp);
      window.removeEventListener('blur', handleBlur);
    };
  }, []);

  const handleP1Pick = (id: FighterId) => {
    soundEngine.unlock();
    soundEngine.playUiSelect();
    if (mode === 'team') {
      setP1Team((prev) => {
        if (prev[0] === id) return prev;
        const rest = prev.filter((f) => f !== id);
        const next = [id, ...rest];
        for (const cand of FIGHTER_IDS) {
          if (next.length >= 3) break;
          if (!next.includes(cand)) next.push(cand);
        }
        return next.slice(0, 3);
      });
    } else {
      setP1Team((prev) => [id, ...prev.filter((f) => f !== id)].slice(0, 3));
    }
  };

  const handleP2Pick = (id: FighterId) => {
    soundEngine.unlock();
    soundEngine.playUiSelect();
    setP2Pick(id);
  };

  const handleStageChange = (idx: number) => {
    soundEngine.unlock();
    soundEngine.playUiSelect();
    setStageIndex(idx);
    if (engineRef.current && engineRef.current.screen === 'select') {
      engineRef.current.stageIndex = idx;
      engineRef.current.emitHud(true);
    }
  };

  const handleStart = () => {
    soundEngine.unlock();
    setShowSportsHub(false);
    pressedCodesRef.current.clear();
    touchInputRef.current = { ...EMPTY_INPUT };
    engineRef.current?.startMatch({
      mode,
      difficulty,
      stageIndex,
      p1Team,
      p2Team: [p2Pick],
    });
  };

  const handleGameOptionChange = <K extends keyof GameOptions>(key: K, value: GameOptions[K]) => {
    engineRef.current?.setGameOption(key, value);
    setGameOptions(previous => ({ ...previous, [key]: value }));
  };

  const handleTouchUpdate = useCallback((partial: Partial<InputState>) => {
    soundEngine.unlock();
    touchInputRef.current = { ...touchInputRef.current, ...partial };
  }, []);

  const showGameplayHud =
    hud && (hud.screen === 'playing' || hud.screen === 'paused');

  return (
    <div className="relative w-full h-full overflow-hidden bg-[#05070d]">
      <canvas ref={canvasRef} className="block w-full h-full" />

      {hud && hud.screen === 'select' && (
        <FighterSelect
          mode={mode}
          difficulty={difficulty}
          stageIndex={stageIndex}
          p1Team={p1Team}
          p2Pick={p2Pick}
          highScore={hud.highScore}
          muted={hud.muted}
          onModeChange={(m) => {
            soundEngine.unlock();
            soundEngine.playUiSelect();
            setMode(m);
          }}
          onDifficultyChange={(d) => {
            soundEngine.unlock();
            soundEngine.playUiSelect();
            setDifficulty(d);
          }}
          onStageChange={handleStageChange}
          onP1Pick={handleP1Pick}
          onP2Pick={handleP2Pick}
          onToggleMute={() => engineRef.current?.toggleMute()}
          onStart={handleStart}
        />
      )}

      {showGameplayHud && (
        <>
          <FighterHud
            hud={hud}
            showTouch={showTouch}
            onToggleTouch={() => setShowTouch((s) => !s)}
            onToggleMute={() => engineRef.current?.toggleMute()}
            onTogglePause={() => engineRef.current?.togglePause()}
          />
          <TouchControls
            visible={showTouch && hud.screen === 'playing'}
            showTag={hud.mode === 'team'}
            onUpdate={handleTouchUpdate}
          />
        </>
      )}

      {hud && (
        <MatchOverlays
          hud={hud}
          onAdvanceVs={() => engineRef.current?.advanceFromVs()}
          onResume={() => engineRef.current?.togglePause()}
          onRematch={() => engineRef.current?.rematch()}
          onNextStage={() => engineRef.current?.nextStage()}
          onEndlessLoop={() => engineRef.current?.startEndlessLoop()}
          onContinue={() => engineRef.current?.continueGame()}
          onReturnSelect={() => {
            pressedCodesRef.current.clear();
            touchInputRef.current = { ...EMPTY_INPUT };
            engineRef.current?.returnToSelect();
          }}
          gameOptions={gameOptions}
          onGameOptionChange={handleGameOptionChange}
        />
      )}
      {showSportsHub && <div className="absolute inset-0 z-50"><SportsHub onFight={() => { setShowSportsHub(false); engineRef.current?.returnToSelect(); }} /></div>}
    </div>
  );
}

export default App;
