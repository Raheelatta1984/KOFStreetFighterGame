import React from 'react';
import { ArrowRight, Play, RotateCcw, Trophy, Users } from 'lucide-react';
import { GameOptions, HudSnapshot } from '../game/types';
import { formatScore } from '../utils/helpers';

interface MatchOverlaysProps {
  hud: HudSnapshot;
  onAdvanceVs: () => void;
  onResume: () => void;
  onRematch: () => void;
  onNextStage: () => void;
  onEndlessLoop: () => void;
  onContinue: () => void;
  onReturnSelect: () => void;
  gameOptions: GameOptions;
  onGameOptionChange: <K extends keyof GameOptions>(key: K, value: GameOptions[K]) => void;
}

export const MatchOverlays: React.FC<MatchOverlaysProps> = ({
  hud,
  onAdvanceVs,
  onResume,
  onRematch,
  onNextStage,
  onEndlessLoop,
  onContinue,
  onReturnSelect,
  gameOptions,
  onGameOptionChange,
}) => {
  if (hud.screen === 'vs') {
    return (
      <div
        onClick={onAdvanceVs}
        className="fixed inset-0 z-40 flex items-center justify-center bg-[#04060e]/88 backdrop-blur-sm cursor-pointer p-4"
      >
        <div className="max-w-4xl w-full flex flex-col items-center gap-4">
          <div className="text-xs font-black tracking-[0.35em] uppercase px-3 py-1 bg-slate-950/90 border border-white/25" style={{ color: hud.stage.accentColor }}>
            {hud.loopNumber > 1 ? `ENDLESS LOOP ${hud.loopNumber} · ` : ''}
            STAGE {hud.stageIndex + 1} · {hud.stage.name}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-[1fr_auto_1fr] items-center gap-4 w-full">
            <div className="flex flex-col items-center sm:items-end animate-banner-pop">
              <div className="relative w-44 h-44 sm:w-56 sm:h-56 border-4 border-amber-300 overflow-hidden shadow-[0_0_32px_rgba(251,191,36,0.5)]">
                <img src={hud.p1.portrait} alt={hud.p1.name} className="w-full h-full object-cover object-top" />
              </div>
              <div className="mt-2 font-arcade italic font-black text-4xl sm:text-5xl text-white text-stroke-dark">
                {hud.p1.name}
              </div>
              <div className="text-xs font-bold uppercase tracking-widest text-amber-300">{hud.p1.title}</div>
            </div>

            <div className="font-arcade italic font-black text-7xl sm:text-8xl text-transparent bg-clip-text bg-gradient-to-b from-amber-200 via-orange-400 to-rose-600 animate-pulse-glow text-center">
              VS
            </div>

            <div className="flex flex-col items-center sm:items-start animate-banner-pop">
              <div className="relative w-44 h-44 sm:w-56 sm:h-56 border-4 border-cyan-300 overflow-hidden shadow-[0_0_32px_rgba(34,211,238,0.5)]">
                <img src={hud.p2.portrait} alt={hud.p2.name} className="w-full h-full object-cover object-top -scale-x-100" />
              </div>
              <div className="mt-2 font-arcade italic font-black text-4xl sm:text-5xl text-white text-stroke-dark">
                {hud.p2.name}
              </div>
              <div className="text-xs font-bold uppercase tracking-widest text-cyan-300">{hud.p2.title}</div>
            </div>
          </div>

          <span className="text-[11px] font-bold tracking-[0.28em] uppercase text-slate-300 animate-pulse">
            Tap or Press Any Key to Begin
          </span>
        </div>
      </div>
    );
  }

  if (hud.screen === 'paused') {
    return (
      <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/72 backdrop-blur-sm p-4">
        <div className="w-full max-w-md max-h-[92vh] overflow-y-auto bg-slate-950/95 border-2 border-amber-300/70 p-5 sm:p-6 flex flex-col gap-4 shadow-2xl">
          <div className="text-center border-b border-white/15 pb-3">
            <h2 className="font-arcade italic font-black text-4xl text-amber-300 tracking-wider">PAUSED</h2>
            <p className="text-xs uppercase tracking-widest text-slate-300">{hud.stage.name}</p>
          </div>

          <div className="text-[11px] text-slate-300 bg-slate-900/75 border border-white/15 p-3 space-y-1">
            <div className="font-black text-cyan-300 uppercase tracking-wider">Quick Move List ({hud.p1.name})</div>
            <div>• <b>J/Z</b> Light · <b>K/X</b> Heavy · <b>L/C</b> {hud.p1.specialNames.s1}</div>
            <div>• <b>↓+L</b> {hud.p1.specialNames.s2} · <b>→+L</b> {hud.p1.specialNames.s3}</div>
            <div>• <b>K+L</b> EX Move · <b>MAX / B</b> tap Super, hold 0.6s then release for MAX</div>
            <div>• <b>Space</b> {hud.p1.specialNames.super} · <b>POWER / N</b> One-button Climax</div>
            <div>• <b>CHARGE / Y</b> Rapid meter recharge · <b>Shift</b> Roll · <b>Back / I</b> Guard &amp; Parry · <b>E/O</b> Assist/Tag</div>
          </div>

          <section className="border border-amber-300/25 bg-slate-900/80 p-3 space-y-2">
            <div className="flex items-center justify-between">
              <h3 className="text-[11px] font-black tracking-widest text-amber-200 uppercase">Fight Modifiers</h3>
              <span className="text-[9px] text-slate-500">Applies immediately</span>
            </div>
            {([
              ['halfOpponentHealth', 'Rival at half health', 'Set the active rival to 50% HP'],
              ['coOpPlayer', 'Co-op: second player joins', 'P2 plays with arrows + numpad'],
              ['infiniteMax', 'MAX power always on', 'Unlimited MAX meter and duration'],
              ['multiPowerThrows', 'Power volley', 'Throw three projectiles in a fan'],
              ['directionalPowerThrows', 'Directional throws', 'Aim projectiles with up/down/left/right'],
            ] as const).map(([key, label, detail]) => (
              <label key={key} className="flex items-center justify-between gap-3 rounded bg-black/25 px-2.5 py-2 cursor-pointer">
                <span><b className="block text-[10px] text-white">{label}</b><small className="text-[9px] text-slate-400">{detail}</small></span>
                <input type="checkbox" checked={gameOptions[key]} onChange={e => onGameOptionChange(key, e.target.checked)} className="accent-amber-400 h-4 w-4 shrink-0" />
              </label>
            ))}
          </section>

          <div className="flex flex-col gap-2">
            <button
              type="button"
              onClick={onResume}
              className="w-full py-2.5 bg-gradient-to-r from-amber-400 to-orange-500 text-slate-950 font-arcade italic font-black text-xl tracking-widest uppercase clip-chamfer flex items-center justify-center gap-2 cursor-pointer"
            >
              <Play className="w-5 h-5 fill-slate-950" /> RESUME
            </button>
            <button
              type="button"
              onClick={onRematch}
              className="w-full py-2 bg-slate-800 hover:bg-slate-700 text-white border border-white/25 font-bold text-sm uppercase tracking-wider flex items-center justify-center gap-2 cursor-pointer"
            >
              <RotateCcw className="w-4 h-4" /> Restart Match
            </button>
            <button
              type="button"
              onClick={onReturnSelect}
              className="w-full py-2 bg-slate-900 hover:bg-slate-800 text-slate-200 border border-white/20 font-bold text-sm uppercase tracking-wider flex items-center justify-center gap-2 cursor-pointer"
            >
              <Users className="w-4 h-4" /> Fighter Select
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (hud.screen === 'stageClear' && hud.breakdown) {
    const b = hud.breakdown;
    return (
      <div className="fixed inset-0 z-40 flex items-center justify-center bg-[#04060e]/85 backdrop-blur-sm p-4">
        <div className="w-full max-w-lg bg-slate-950/95 border-2 border-amber-300 p-6 flex flex-col gap-4 shadow-[0_0_50px_rgba(251,191,36,0.35)]">
          <div className="text-center border-b border-white/15 pb-3">
            <div className="text-xs font-black tracking-[0.3em] uppercase text-cyan-300">
              STAGE {b.stageNumber} CLEARED {b.loopNumber > 1 ? `· LOOP ${b.loopNumber}` : ''}
            </div>
            <h2 className="font-arcade italic font-black text-5xl text-amber-300 leading-tight">{b.stageName}</h2>
            {b.newHighScore && (
              <span className="inline-flex items-center gap-1 mt-1 px-2.5 py-0.5 bg-amber-300 text-slate-950 text-[10px] font-black uppercase tracking-widest animate-pulse">
                <Trophy className="w-3 h-3" /> NEW HIGH SCORE!
              </span>
            )}
          </div>

          <div className="grid grid-cols-2 gap-y-1.5 text-sm font-mono border-b border-white/15 pb-3">
            <span className="text-slate-300 font-hud">Stage Clear Base</span><span className="text-right text-white">+{b.baseWin.toLocaleString()}</span>
            <span className="text-slate-300 font-hud">Time Bonus</span><span className="text-right text-cyan-300">+{b.timeBonus.toLocaleString()}</span>
            <span className="text-slate-300 font-hud">Vitality Bonus</span><span className="text-right text-emerald-300">+{b.healthBonus.toLocaleString()}</span>
            {b.perfectBonus > 0 && (
              <><span className="text-amber-300 font-hud font-bold">PERFECT ROUND!</span><span className="text-right text-amber-300">+{b.perfectBonus.toLocaleString()}</span></>
            )}
            <span className="text-slate-300 font-hud">Max Combo Bonus</span><span className="text-right text-white">+{b.comboBonus.toLocaleString()}</span>
            <span className="text-slate-300 font-hud">Parry Bonus</span><span className="text-right text-sky-300">+{b.parryBonus.toLocaleString()}</span>
            {b.finisherBonus > 0 && (
              <><span className="text-rose-300 font-hud font-bold">EX / Climax Finish</span><span className="text-right text-rose-300">+{b.finisherBonus.toLocaleString()}</span></>
            )}
            <span className="text-slate-400 font-hud">Loop Multiplier</span><span className="text-right text-amber-200">×{b.multiplier.toFixed(1)}</span>
          </div>

          <div className="flex items-center justify-between text-lg font-black">
            <span className="text-slate-200 uppercase tracking-wider">Total Score</span>
            <span className="font-mono text-amber-300 text-2xl">{formatScore(b.totalScore)}</span>
          </div>

          <button
            type="button"
            onClick={onNextStage}
            className="w-full py-3 bg-gradient-to-r from-amber-400 via-orange-500 to-rose-600 text-slate-950 font-arcade italic font-black text-2xl tracking-[0.16em] uppercase clip-chamfer flex items-center justify-center gap-2 cursor-pointer"
          >
            NEXT SYDNEY STAGE <ArrowRight className="w-6 h-6" />
          </button>
        </div>
      </div>
    );
  }

  if (hud.screen === 'victory') {
    const isVersus = hud.mode === 'versus';
    const winner = hud.winnerSlot === 1 ? hud.p2 : hud.p1;
    return (
      <div className="fixed inset-0 z-40 flex items-center justify-center bg-[#04060e]/88 backdrop-blur-sm p-4">
        <div className="w-full max-w-xl bg-slate-950/95 border-2 border-amber-300 p-6 flex flex-col items-center gap-4 shadow-[0_0_60px_rgba(251,191,36,0.4)] text-center">
          <div className="flex items-center gap-2 text-amber-300 text-xs font-black tracking-[0.35em] uppercase">
            <Trophy className="w-4 h-4" />
            {isVersus ? hud.winReason : 'SYDNEY CHAMPION CROWNED!'}
          </div>
          <h2 className="font-arcade italic font-black text-5xl sm:text-6xl text-white text-stroke-dark leading-none">
            {isVersus ? `${winner.name} WINS!` : 'HARBOUR KING!'}
          </h2>

          <div className="relative w-40 h-40 sm:w-48 sm:h-48 border-4 border-amber-300 overflow-hidden shadow-2xl">
            <img src={winner.portrait} alt={winner.name} className="w-full h-full object-cover object-top" />
          </div>

          {!isVersus && (
            <div className="w-full bg-slate-900/80 border border-white/15 p-3 flex items-center justify-around font-mono">
              <div>
                <div className="text-[10px] font-hud uppercase tracking-widest text-slate-400">Score</div>
                <div className="text-xl font-bold text-amber-300">{formatScore(hud.p1.score)}</div>
              </div>
              <div>
                <div className="text-[10px] font-hud uppercase tracking-widest text-slate-400">High Score</div>
                <div className="text-xl font-bold text-cyan-300">{formatScore(hud.highScore)}</div>
              </div>
              <div>
                <div className="text-[10px] font-hud uppercase tracking-widest text-slate-400">Loop</div>
                <div className="text-xl font-bold text-rose-300">{hud.loopNumber}</div>
              </div>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 w-full">
            {!isVersus ? (
              <button
                type="button"
                onClick={onEndlessLoop}
                className="py-3 bg-gradient-to-r from-rose-600 via-orange-500 to-amber-400 text-slate-950 font-arcade italic font-black text-xl tracking-wider uppercase clip-chamfer cursor-pointer"
              >
                LOOP {hud.loopNumber + 1} (HARDER!)
              </button>
            ) : (
              <button
                type="button"
                onClick={onRematch}
                className="py-3 bg-gradient-to-r from-amber-400 to-orange-500 text-slate-950 font-arcade italic font-black text-xl tracking-wider uppercase clip-chamfer cursor-pointer"
              >
                REMATCH
              </button>
            )}
            <button
              type="button"
              onClick={onReturnSelect}
              className="py-3 bg-slate-800 hover:bg-slate-700 text-white border border-white/30 font-arcade italic font-black text-xl tracking-wider uppercase clip-chamfer cursor-pointer"
            >
              FIGHTER SELECT
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (hud.screen === 'continue') {
    return (
      <div className="fixed inset-0 z-40 flex items-center justify-center bg-[#090308]/90 backdrop-blur-sm p-4">
        <div className="w-full max-w-md bg-slate-950/95 border-2 border-rose-500 p-6 flex flex-col items-center gap-4 text-center shadow-[0_0_50px_rgba(244,63,94,0.45)]">
          <div className="text-xs font-black tracking-[0.35em] uppercase text-rose-400">DEFEATED AT {hud.stage.name}</div>
          <h2 className="font-arcade italic font-black text-5xl text-white tracking-wider">CONTINUE?</h2>
          <div className="font-arcade italic font-black text-8xl text-amber-300 leading-none animate-pulse">
            {hud.continueCountdown}
          </div>
          <div className="text-xs font-mono text-slate-300">SCORE: {formatScore(hud.p1.score)}</div>
          <div className="flex flex-col gap-2 w-full">
            <button
              type="button"
              onClick={onContinue}
              className="w-full py-3 bg-gradient-to-r from-amber-400 to-rose-600 text-slate-950 font-arcade italic font-black text-2xl tracking-widest uppercase clip-chamfer cursor-pointer"
            >
              REMATCH STAGE
            </button>
            <button
              type="button"
              onClick={onReturnSelect}
              className="w-full py-2 bg-slate-900 border border-white/25 text-slate-200 font-bold text-sm uppercase tracking-wider cursor-pointer"
            >
              Return to Fighter Select
            </button>
          </div>
        </div>
      </div>
    );
  }

  return null;
};
