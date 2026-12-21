import { useCallback, useEffect, useRef, useState } from 'react';
import { GameEngine, type EnginePhase } from './game/engine';
import { loadStageImages, renderGame, type StageImages } from './game/renderer';
import { STAGES, getStage } from './game/stages';
import { FIGHTERS } from './game/fighters';
import { audio } from './game/audio';
import { emptyInput, type Difficulty, type FighterId, type GameMode, type HudState, type InputState, type MatchConfig, type StageClearBreakdown } from './game/types';
import FighterHud from './components/FighterHud';
import FighterSelect from './components/FighterSelect';
import TouchControls from './components/TouchControls';
import { MatchEndOverlay, PauseOverlay, StageClearOverlay, VsSplash } from './components/MatchOverlays';
import SportsHub from './components/SportsHub';
import './sports.css';

const HIGH_KEY = 'hkxiv-highscore';

export default function App() {
  const [screen, setScreen] = useState<'hub' | 'select' | 'fight'>('hub');
  const [mode, setMode] = useState<GameMode>('arcade');
  const [difficulty, setDifficulty] = useState<Difficulty>('normal');
  const [p1, setP1] = useState<FighterId>('jax');
  const [p2, setP2] = useState<FighterId>('shogun');
  const [p1Team, setP1Team] = useState<FighterId[]>(['jax', 'maya', 'tao']);
  const [p2Team, setP2Team] = useState<FighterId[]>(['shogun', 'kane', 'tao']);
  const [stageIndex, setStageIndex] = useState(0);
  const [hud, setHud] = useState<HudState | null>(null);
  const [phase, setPhase] = useState<EnginePhase>('intro');
  const [paused, setPaused] = useState(false);
  const [muted, setMuted] = useState(false);
  const [showTouch, setShowTouch] = useState(false);
  const [showSplash, setShowSplash] = useState(true);
  const [stageClear, setStageClear] = useState<StageClearBreakdown | null>(null);
  const [matchEnd, setMatchEnd] = useState<{ winner: 1 | 2 | 0; reason: string; score: number } | null>(null);
  const [highScore, setHighScore] = useState(() => Number(localStorage.getItem(HIGH_KEY) ?? 0));
  const [isNewHigh, setIsNewHigh] = useState(false);

  const canvasRef = useRef<HTMLCanvasElement>(null);
  const wrapRef = useRef<HTMLDivElement>(null);
  const engineRef = useRef<GameEngine | null>(null);
  const imagesRef = useRef<StageImages>({});
  const input1Ref = useRef<InputState>(emptyInput());
  const input2Ref = useRef<InputState>(emptyInput());
  const touchRef = useRef<Partial<InputState>>({});
  const modeRef = useRef(mode);
  modeRef.current = mode;
  const scoreRef = useRef(0);
  const rafRef = useRef(0);
  const lastRef = useRef(0);
  const accRef = useRef(0);
  const [, forceImg] = useState(0);

  // load stage images
  useEffect(() => {
    imagesRef.current = loadStageImages(STAGES, () => forceImg((x) => x + 1));
  }, []);

  // touch detection
  useEffect(() => {
    const mq = window.matchMedia('(pointer: coarse)');
    const narrow = window.matchMedia('(max-width: 900px)');
    const update = () => setShowTouch(mq.matches || narrow.matches || 'ontouchstart' in window);
    update();
    mq.addEventListener('change', update);
    narrow.addEventListener('change', update);
    return () => { mq.removeEventListener('change', update); narrow.removeEventListener('change', update); };
  }, []);

  const saveHigh = useCallback((score: number) => {
    setHighScore((prev) => {
      if (score > prev) {
        localStorage.setItem(HIGH_KEY, String(score));
        setIsNewHigh(true);
        return score;
      }
      return prev;
    });
  }, []);

  const startMatch = useCallback((cfg: MatchConfig) => {
    engineRef.current?.setPaused(false);
    audio.ensure();
    audio.stopMusic();
    const engine = new GameEngine(cfg, {
      onHud: (h) => { setHud(h); scoreRef.current = h.score; },
      onPhase: (ph, info) => {
        setPhase(ph);
        if (ph === 'matchEnd') {
          const winner = (info.winner ?? 0) as 1 | 2 | 0;
          const reason = info.reason ?? '';
          const eng = engineRef.current;
          const sc = eng ? eng.score : scoreRef.current;
          saveHigh(sc);
          if (cfg.mode !== 'versus' && winner === 1 && eng) {
            const b = eng.computeStageClear();
            saveHigh(b.score);
            setStageClear(b);
          } else {
            setMatchEnd({ winner, reason, score: sc });
          }
        }
      },
      onStageClear: () => {},
    });
    engineRef.current = engine;
    setHud(null);
    setStageClear(null);
    setMatchEnd(null);
    setPaused(false);
    setShowSplash(true);
    setScreen('fight');
    audio.startMusic(cfg.stageIndex);
  }, [saveHigh]);

  const handleStart = useCallback(() => {
    audio.ensure();
    audio.select();
    const cfg: MatchConfig = {
      mode, difficulty, p1Fighter: p1, p2Fighter: p2,
      p1Team: mode === 'team' ? p1Team : [p1, p1Team[1] ?? 'maya', p1Team[2] ?? 'tao'],
      p2Team: mode === 'team' ? p2Team : [p2, p2Team[1] ?? 'kane', p2Team[2] ?? 'tao'],
      stageIndex, loop: 0, score: 0,
    };
    // ensure team arrays have 3
    if (cfg.p1Team.length < 3) cfg.p1Team = [p1, 'maya', 'tao'];
    if (cfg.p2Team.length < 3) cfg.p2Team = [p2, 'kane', 'tao'];
    startMatch(cfg);
  }, [mode, difficulty, p1, p2, p1Team, p2Team, stageIndex, startMatch]);

  const quitToMenu = useCallback(() => {
    audio.stopMusic();
    audio.ui();
    engineRef.current = null;
    setScreen('select');
    setHud(null);
    setStageClear(null);
    setMatchEnd(null);
    setPaused(false);
    setShowSplash(true);
  }, []);

  const handleNextStage = useCallback(() => {
    const eng = engineRef.current;
    if (!eng) return;
    audio.select();
    setStageClear(null);
    eng.nextStage();
    setShowSplash(true);
    setPhase('intro');
  }, []);

  const handleRematch = useCallback(() => {
    const eng = engineRef.current;
    if (!eng) return;
    audio.select();
    const cfg = { ...eng.config, score: 0 };
    startMatch(cfg);
  }, [startMatch]);

  const togglePause = useCallback(() => {
    const eng = engineRef.current;
    if (!eng || screen !== 'fight') return;
    const next = !paused;
    eng.setPaused(next);
    setPaused(next);
    setPhase(next ? 'paused' : 'fight');
  }, [paused, screen]);

  const toggleMute = useCallback(() => {
    setMuted((m) => {
      const next = !m;
      audio.setMuted(next);
      return next;
    });
  }, []);

  // keyboard
  useEffect(() => {
    const down = (e: KeyboardEvent) => {
      const c = e.code;
      const i1 = input1Ref.current;
      const i2 = input2Ref.current;
      const versus = modeRef.current === 'versus';
      // prevent scroll on game keys
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(c)) e.preventDefault();

      if (c === 'KeyM') { toggleMute(); return; }
      if (c === 'Escape' || c === 'KeyP') { togglePause(); return; }
      if (c === 'Enter' && showSplash) { setShowSplash(false); engineRef.current?.startFight(); return; }

      if (!versus) {
        if (c === 'KeyA' || c === 'ArrowLeft') i1.left = true;
        if (c === 'KeyD' || c === 'ArrowRight') i1.right = true;
        if (c === 'KeyW' || c === 'ArrowUp') i1.up = true;
        if (c === 'KeyS' || c === 'ArrowDown') i1.down = true;
        if (c === 'KeyJ' || c === 'KeyZ') i1.light = true;
        if (c === 'KeyK' || c === 'KeyX') i1.heavy = true;
        if (c === 'KeyL' || c === 'KeyC') i1.special = true;
        if (c === 'KeyU' || c === 'KeyV' || c === 'Space') i1.super = true;
        if (c === 'ShiftLeft' || c === 'ShiftRight') i1.roll = true;
        if (c === 'KeyI') i1.guard = true;
        if (c === 'KeyE' || c === 'KeyO') i1.assist = true;
      } else {
        // P1
        if (c === 'KeyA') i1.left = true;
        if (c === 'KeyD') i1.right = true;
        if (c === 'KeyW') i1.up = true;
        if (c === 'KeyS') i1.down = true;
        if (c === 'KeyF') i1.light = true;
        if (c === 'KeyG') i1.heavy = true;
        if (c === 'KeyH') i1.special = true;
        if (c === 'KeyR') i1.super = true;
        if (c === 'ShiftLeft') i1.roll = true;
        if (c === 'KeyQ') i1.guard = true;
        if (c === 'KeyT') i1.assist = true;
        // P2
        if (c === 'ArrowLeft') i2.left = true;
        if (c === 'ArrowRight') i2.right = true;
        if (c === 'ArrowUp') i2.up = true;
        if (c === 'ArrowDown') i2.down = true;
        if (c === 'Digit1') i2.light = true;
        if (c === 'Digit2') i2.heavy = true;
        if (c === 'Digit3') i2.special = true;
        if (c === 'Digit0') i2.super = true;
        if (c === 'ShiftRight') i2.roll = true;
        if (c === 'Slash') i2.guard = true;
        if (c === 'Enter') i2.assist = true;
      }
    };
    const up = (e: KeyboardEvent) => {
      const c = e.code;
      const i1 = input1Ref.current;
      const i2 = input2Ref.current;
      const versus = modeRef.current === 'versus';
      if (!versus) {
        if (c === 'KeyA' || c === 'ArrowLeft') i1.left = false;
        if (c === 'KeyD' || c === 'ArrowRight') i1.right = false;
        if (c === 'KeyW' || c === 'ArrowUp') i1.up = false;
        if (c === 'KeyS' || c === 'ArrowDown') i1.down = false;
        if (c === 'KeyJ' || c === 'KeyZ') i1.light = false;
        if (c === 'KeyK' || c === 'KeyX') i1.heavy = false;
        if (c === 'KeyL' || c === 'KeyC') i1.special = false;
        if (c === 'KeyU' || c === 'KeyV' || c === 'Space') i1.super = false;
        if (c === 'ShiftLeft' || c === 'ShiftRight') i1.roll = false;
        if (c === 'KeyI') i1.guard = false;
        if (c === 'KeyE' || c === 'KeyO') i1.assist = false;
      } else {
        if (c === 'KeyA') i1.left = false;
        if (c === 'KeyD') i1.right = false;
        if (c === 'KeyW') i1.up = false;
        if (c === 'KeyS') i1.down = false;
        if (c === 'KeyF') i1.light = false;
        if (c === 'KeyG') i1.heavy = false;
        if (c === 'KeyH') i1.special = false;
        if (c === 'KeyR') i1.super = false;
        if (c === 'ShiftLeft') i1.roll = false;
        if (c === 'KeyQ') i1.guard = false;
        if (c === 'KeyT') i1.assist = false;
        if (c === 'ArrowLeft') i2.left = false;
        if (c === 'ArrowRight') i2.right = false;
        if (c === 'ArrowUp') i2.up = false;
        if (c === 'ArrowDown') i2.down = false;
        if (c === 'Digit1') i2.light = false;
        if (c === 'Digit2') i2.heavy = false;
        if (c === 'Digit3') i2.special = false;
        if (c === 'Digit0') i2.super = false;
        if (c === 'ShiftRight') i2.roll = false;
        if (c === 'Slash') i2.guard = false;
        if (c === 'Enter') i2.assist = false;
      }
    };
    window.addEventListener('keydown', down);
    window.addEventListener('keyup', up);
    return () => { window.removeEventListener('keydown', down); window.removeEventListener('keyup', up); };
  }, [toggleMute, togglePause, showSplash]);

  // game loop
  useEffect(() => {
    if (screen !== 'fight') return;
    const canvas = canvasRef.current;
    const wrap = wrapRef.current;
    if (!canvas || !wrap) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const resize = () => {
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      const w = wrap.clientWidth;
      const h = wrap.clientHeight;
      canvas.width = Math.max(2, Math.round(w * dpr));
      canvas.height = Math.max(2, Math.round(h * dpr));
    };
    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(wrap);

    lastRef.current = performance.now();
    accRef.current = 0;
    let t = 0;

    const loop = (now: number) => {
      rafRef.current = requestAnimationFrame(loop);
      const dt = Math.min(100, now - lastRef.current);
      lastRef.current = now;
      accRef.current += dt;
      const eng = engineRef.current;
      const stepMs = 1000 / 60;
      let guard = 0;
      while (accRef.current >= stepMs && guard < 5) {
        accRef.current -= stepMs;
        guard++;
        if (eng && !showSplash) {
          const merged: InputState = { ...input1Ref.current, ...touchRef.current };
          // touch overrides only keys it sets true; merge carefully
          for (const k of Object.keys(touchRef.current) as (keyof InputState)[]) {
            if (touchRef.current[k]) merged[k] = true;
          }
          eng.step(merged, input2Ref.current);
        }
      }
      if (eng) {
        const dprScaleX = canvas.width / 1280;
        const dprScaleY = canvas.height / 720;
        ctx.setTransform(dprScaleX, 0, 0, dprScaleY, 0, 0);
        t++;
        renderGame(ctx, eng, getStage(eng.config.stageIndex), imagesRef.current, canvas.width, canvas.height, t);
      }
    };
    rafRef.current = requestAnimationFrame(loop);
    return () => { cancelAnimationFrame(rafRef.current); ro.disconnect(); };
  }, [screen, showSplash]);

  const onTouchChange = useCallback((patch: Partial<InputState>) => {
    touchRef.current = { ...touchRef.current, ...patch };
  }, []);

  const eng = engineRef.current;
  const stage = eng ? getStage(eng.config.stageIndex) : STAGES[stageIndex];
  const p1Name = eng ? eng.p1.def.name : FIGHTERS[p1].name;
  const p2Name = eng ? eng.p2.def.name : FIGHTERS[p2].name;

  return (
    <div className="flex h-full flex-col bg-[#05070f] text-white">
      <header className="flex items-center justify-between border-b border-white/10 bg-black/60 px-3 py-2">
        <div className="flex items-center gap-2">
          <span className="text-lg">🏟️</span>
          <button onClick={() => setScreen('hub')} className="text-sm font-black tracking-[0.2em]">HARBOUR ARENA</button>
          <span className="hidden text-[10px] tracking-widest text-white/50 sm:inline">SPORTS · ARCADE · SYDNEY</span>
        </div>
        <div className="flex items-center gap-2">
          {screen === 'fight' && (
            <>
              <button onClick={() => setShowTouch((s) => !s)} className="rounded bg-white/10 px-2 py-1 text-xs font-bold hover:bg-white/20" title="Toggle touch controls">🎮</button>
              <button onClick={toggleMute} className="rounded bg-white/10 px-2 py-1 text-xs font-bold hover:bg-white/20">{muted ? '🔇' : '🔊'}</button>
              <button onClick={togglePause} className="rounded bg-white/10 px-2 py-1 text-xs font-bold hover:bg-white/20">⏸</button>
            </>
          )}
          <span className="text-xs text-white/60">HS {highScore.toLocaleString()}</span>
        </div>
      </header>

      <div className="relative flex-1 overflow-hidden">
        {screen === 'hub' && <SportsHub onFight={() => setScreen('select')} />}

        {screen === 'select' && (
          <FighterSelect
            mode={mode} setMode={setMode}
            difficulty={difficulty} setDifficulty={setDifficulty}
            p1={p1} setP1={setP1}
            p2={p2} setP2={setP2}
            p1Team={p1Team} setP1Team={setP1Team}
            p2Team={p2Team} setP2Team={setP2Team}
            stageIndex={stageIndex} setStageIndex={setStageIndex}
            onStart={handleStart}
            highScore={highScore}
          />
        )}

        {screen === 'fight' && (
          <div className="flex h-full items-center justify-center bg-black">
            <div ref={wrapRef} className="relative" style={{ width: 'min(100%, calc((100vh - 48px) * 16 / 9))', aspectRatio: '16 / 9', maxHeight: '100%' }}>
              <canvas ref={canvasRef} className="game-canvas absolute inset-0 h-full w-full" />
              {hud && <FighterHud hud={hud} />}
              {showTouch && !showSplash && !stageClear && !matchEnd && !paused && <TouchControls onChange={onTouchChange} />}
              {showSplash && !stageClear && !matchEnd && (
                <VsSplash p1Name={p1Name} p2Name={p2Name} stageName={stage.name} onReady={() => { audio.ensure(); audio.fight(); setShowSplash(false); engineRef.current?.startFight(); }} />
              )}
              {paused && <PauseOverlay onResume={togglePause} onQuit={quitToMenu} muted={muted} onMute={toggleMute} />}
              {stageClear && <StageClearOverlay b={stageClear} onNext={handleNextStage} onQuit={quitToMenu} />}
              {matchEnd && <MatchEndOverlay winner={matchEnd.winner} reason={matchEnd.reason} score={matchEnd.score} highScore={highScore} isNewHigh={isNewHigh} onRematch={handleRematch} onQuit={quitToMenu} />}
              {phase === 'paused' && !paused && null}
            </div>
          </div>
        )}
      </div>

      {screen !== 'hub' && <footer className="border-t border-white/10 bg-black/60 px-3 py-1.5 text-center text-[10px] text-white/50">
        WASD/Arrows move · J light · K heavy · L special · U/Space Climax · Down+Super MAX · Shift roll · Hold back guard · E tag · Esc pause · M mute
      </footer>}
    </div>
  );
}
