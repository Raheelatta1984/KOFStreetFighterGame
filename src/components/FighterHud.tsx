import React from 'react';
import { Gamepad2, Pause, Volume2, VolumeX } from 'lucide-react';
import { FighterHudSnapshot, HudSnapshot } from '../game/types';
import { formatScore } from '../utils/helpers';

interface FighterHudProps {
  hud: HudSnapshot;
  showTouch: boolean;
  onToggleTouch: () => void;
  onToggleMute: () => void;
  onTogglePause: () => void;
}

function MeterBar({ fighter, side }: { fighter: FighterHudSnapshot; side: 'left' | 'right' }) {
  const pct = Math.min(100, Math.max(0, fighter.meter));
  const superReady = pct >= 100 || (fighter.maxModeActive && pct >= 50);
  const maxReady = pct >= 50 && !fighter.maxModeActive;

  return (
    <div className={`flex flex-col gap-0.5 ${side === 'right' ? 'items-end' : 'items-start'}`}>
      <div className="flex items-center gap-2 text-[10px] font-bold tracking-wider uppercase">
        {side === 'left' ? (
          <>
            <span className={superReady ? 'text-amber-300 animate-pulse' : maxReady ? 'text-cyan-300' : 'text-slate-400'}>
              {fighter.maxModeActive
                ? 'MAX ACTIVE'
                : superReady
                  ? 'CLIMAX READY'
                  : maxReady
                    ? 'MAX / EX READY'
                    : 'SUPER GAUGE'}
            </span>
            <span className="text-white/90 font-mono">{Math.floor(pct)}%</span>
            {fighter.team.length > 1 && (
              <span className={`px-1.5 py-0.5 rounded text-[9px] ${fighter.assistReady ? 'bg-emerald-500/30 text-emerald-200 border border-emerald-400/50' : 'bg-slate-800/70 text-slate-400 border border-slate-600/40'}`}>
                {fighter.assistReady ? 'TAG/ASSIST RDY' : 'RECHARGE'}
              </span>
            )}
          </>
        ) : (
          <>
            {fighter.team.length > 1 && (
              <span className={`px-1.5 py-0.5 rounded text-[9px] ${fighter.assistReady ? 'bg-emerald-500/30 text-emerald-200 border border-emerald-400/50' : 'bg-slate-800/70 text-slate-400 border border-slate-600/40'}`}>
                {fighter.assistReady ? 'TAG/ASSIST RDY' : 'RECHARGE'}
              </span>
            )}
            <span className="text-white/90 font-mono">{Math.floor(pct)}%</span>
            <span className={superReady ? 'text-amber-300 animate-pulse' : maxReady ? 'text-cyan-300' : 'text-slate-400'}>
              {fighter.maxModeActive
                ? 'MAX ACTIVE'
                : superReady
                  ? 'CLIMAX READY'
                  : maxReady
                    ? 'MAX / EX READY'
                    : 'SUPER GAUGE'}
            </span>
          </>
        )}
      </div>

      <div
        className={`relative h-3 w-44 sm:w-56 bg-slate-950/90 border border-white/25 overflow-hidden ${
          side === 'left' ? 'clip-skew-l' : 'clip-skew-r'
        }`}
      >
        {/* Segment markers at 25 / 50 / 75 */}
        <div
          className={`h-full transition-all duration-75 ${
            fighter.maxModeActive
              ? 'bg-gradient-to-r from-amber-300 via-yellow-200 to-orange-500'
              : superReady
                ? 'super-ready-bar'
                : maxReady
                  ? 'bg-gradient-to-r from-sky-500 via-cyan-300 to-amber-300'
                  : 'bg-gradient-to-r from-blue-600 to-cyan-400'
          } ${side === 'right' ? 'ml-auto' : ''}`}
          style={{ width: `${pct}%` }}
        />
        <div className="pointer-events-none absolute inset-0 flex justify-evenly">
          <span className="h-full w-px bg-black/55" />
          <span className="h-full w-px bg-white/40" />
          <span className="h-full w-px bg-black/55" />
        </div>
      </div>

      {fighter.maxModeActive && (
        <div className="w-40 sm:w-48 h-1.5 bg-slate-950/80 border border-amber-300/60 overflow-hidden mt-0.5">
          <div
            className="h-full bg-gradient-to-r from-amber-200 to-orange-500"
            style={{ width: `${Math.max(0, fighter.maxModeRatio * 100)}%` }}
          />
        </div>
      )}
    </div>
  );
}

function FighterBar({ fighter, side, showTeam }: { fighter: FighterHudSnapshot; side: 'left' | 'right'; showTeam: boolean }) {
  const hpPct = Math.max(0, Math.min(100, (fighter.hp / Math.max(1, fighter.maxHp)) * 100));
  const trailPct = Math.max(hpPct, Math.min(100, (fighter.displayHp / Math.max(1, fighter.maxHp)) * 100));
  const guardPct = Math.max(0, Math.min(100, fighter.guard));
  const lowHp = hpPct <= 25;

  return (
    <div className={`flex flex-1 min-w-0 items-start gap-2 sm:gap-2.5 ${side === 'right' ? 'flex-row-reverse' : 'flex-row'}`}>
      {/* Portrait */}
      <div
        className={`relative shrink-0 w-12 h-12 sm:w-16 sm:h-16 border-2 overflow-hidden bg-slate-900 shadow-lg ${
          fighter.maxModeActive
            ? 'border-amber-300 shadow-amber-400/60'
            : fighter.dizzy
              ? 'border-rose-500 animate-pulse'
              : 'border-white/70'
        }`}
        style={{ clipPath: side === 'left' ? 'polygon(0 0, 100% 0, 90% 100%, 0 100%)' : 'polygon(10% 0, 100% 0, 100% 100%, 0 100%)' }}
      >
        <img
          src={fighter.portrait}
          alt={fighter.name}
          className={`w-full h-full object-cover object-top ${side === 'right' ? '-scale-x-100' : ''}`}
        />
        <div
          className="absolute bottom-0 inset-x-0 h-1"
          style={{ backgroundColor: fighter.accentColor }}
        />
      </div>

      {/* Name + Health + Guard */}
      <div className={`flex-1 min-w-0 flex flex-col gap-1 ${side === 'right' ? 'items-end' : 'items-start'}`}>
        <div className={`w-full flex items-center justify-between gap-2 ${side === 'right' ? 'flex-row-reverse' : 'flex-row'}`}>
          <div className={`flex items-baseline gap-1.5 min-w-0 ${side === 'right' ? 'flex-row-reverse' : 'flex-row'}`}>
            <span className="font-arcade italic font-black text-base sm:text-xl tracking-wide text-white text-stroke-dark truncate leading-none">
              {fighter.name}
            </span>
            <span className="hidden md:inline text-[10px] font-bold uppercase tracking-widest text-amber-300/90">
              {fighter.isCpu ? 'CPU' : side === 'left' ? 'P1' : 'P2'}
            </span>
          </div>

          {/* Round win pips (or Team dots) */}
          <div className="flex items-center gap-1 shrink-0">
            {showTeam
              ? fighter.team.map((tm, idx) => (
                  <div
                    key={`${tm.id}-${idx}`}
                    className={`relative w-5 h-5 sm:w-6 sm:h-6 rounded-sm overflow-hidden border ${
                      tm.active
                        ? 'border-amber-300 scale-110 shadow shadow-amber-400/50'
                        : tm.eliminated
                          ? 'border-slate-700 grayscale opacity-40'
                          : 'border-white/50 opacity-85'
                    }`}
                  >
                    <img src={tm.portrait} alt={tm.id} className="w-full h-full object-cover object-top" />
                  </div>
                ))
              : [0, 1].map((pip) => {
                  const won = fighter.roundsWon > pip;
                  return (
                    <span
                      key={pip}
                      className={`w-3.5 h-3.5 sm:w-4 sm:h-4 rounded-full border-2 ${
                        won
                          ? 'bg-gradient-to-b from-amber-200 to-amber-500 border-white shadow-[0_0_8px_rgba(251,191,36,0.9)]'
                          : 'bg-slate-950/75 border-white/40'
                      }`}
                    />
                  );
                })}
          </div>
        </div>

        {/* Main HP bar */}
        <div
          className={`relative w-full h-4 sm:h-5 bg-slate-950/90 border-2 ${
            lowHp ? 'border-rose-400' : 'border-white/55'
          } shadow-[0_4px_12px_rgba(0,0,0,0.65)] overflow-hidden ${side === 'left' ? 'clip-skew-l' : 'clip-skew-r'}`}
        >
          {/* Trailing damage bar */}
          <div
            className={`absolute top-0 bottom-0 bg-gradient-to-r from-rose-600 to-amber-300 transition-all duration-100 ${
              side === 'right' ? 'right-0' : 'left-0'
            }`}
            style={{ width: `${trailPct}%` }}
          />
          {/* Active HP bar */}
          <div
            className={`absolute top-0 bottom-0 ${
              lowHp
                ? 'bg-gradient-to-r from-rose-600 via-red-500 to-amber-400 animate-pulse'
                : side === 'left'
                  ? 'bg-gradient-to-r from-emerald-500 via-lime-400 to-amber-300'
                  : 'bg-gradient-to-l from-cyan-500 via-sky-400 to-emerald-300'
            } ${side === 'right' ? 'right-0' : 'left-0'}`}
            style={{ width: `${hpPct}%` }}
          />
          {/* Gloss highlight strip */}
          <div className="pointer-events-none absolute inset-x-0 top-0 h-1.5 bg-white/30" />
        </div>

        {/* Guard gauge */}
        <div className={`flex items-center gap-1.5 w-2/3 ${side === 'right' ? 'flex-row-reverse' : 'flex-row'}`}>
          <span className="text-[9px] font-bold tracking-wider uppercase text-sky-200/80 hidden sm:inline">
            GRD
          </span>
          <div className="flex-1 h-1.5 bg-slate-950/85 border border-white/25 overflow-hidden">
            <div
              className={`h-full transition-all duration-75 ${
                guardPct < 28 ? 'bg-rose-500 animate-pulse' : 'bg-sky-400'
              } ${side === 'right' ? 'ml-auto' : ''}`}
              style={{ width: `${guardPct}%` }}
            />
          </div>
          {fighter.dizzy && (
            <span className="text-[10px] font-black text-rose-400 animate-pulse">DIZZY!</span>
          )}
        </div>
      </div>
    </div>
  );
}

export const FighterHud: React.FC<FighterHudProps> = ({
  hud,
  showTouch,
  onToggleTouch,
  onToggleMute,
  onTogglePause,
}) => {
  const showTeam = hud.mode === 'team';

  return (
    <div className="pointer-events-none fixed inset-0 z-20 flex flex-col justify-between p-2 sm:p-3.5">
      {/* Top arcade HUD bar */}
      <div className="flex flex-col gap-1.5 max-w-[1440px] w-full mx-auto">
        {/* Micro score / stage header strip */}
        <div className="flex items-center justify-between text-[10px] sm:text-xs font-bold tracking-widest uppercase text-slate-200/90 px-1">
          <div className="flex items-center gap-2 sm:gap-4">
            <span className="text-amber-300 font-mono">P1 {formatScore(hud.p1.score)}</span>
            <span className="hidden sm:inline text-white/60">HI {formatScore(hud.highScore)}</span>
          </div>

          <div className="flex items-center gap-2">
            <span
              className="px-2 py-0.5 rounded-sm text-[10px] font-black tracking-wider border border-white/25 bg-slate-950/65"
              style={{ color: hud.stage.accentColor }}
            >
              {hud.stage.name}
              {hud.loopNumber > 1 ? ` · LOOP ${hud.loopNumber}` : ''}
            </span>
          </div>

          <div className="pointer-events-auto flex items-center gap-1.5 sm:gap-2">
            <span className="hidden sm:inline text-cyan-300 font-mono mr-1">
              {hud.p2.isCpu ? 'CPU' : 'P2'} {formatScore(hud.p2.score)}
            </span>
            <button
              type="button"
              onClick={onToggleTouch}
              title="Toggle Touch Controls"
              className={`p-1.5 rounded border transition ${
                showTouch
                  ? 'bg-amber-400/25 border-amber-300 text-amber-200'
                  : 'bg-slate-950/70 border-white/25 text-white/80 hover:border-white/60'
              }`}
            >
              <Gamepad2 className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
            </button>
            <button
              type="button"
              onClick={onToggleMute}
              title="Mute / Unmute (M)"
              className="p-1.5 rounded border bg-slate-950/70 border-white/25 text-white/80 hover:border-white/60 transition"
            >
              {hud.muted ? <VolumeX className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-rose-400" /> : <Volume2 className="w-3.5 h-3.5 sm:w-4 sm:h-4" />}
            </button>
            <button
              type="button"
              onClick={onTogglePause}
              title="Pause (Esc / P)"
              className="p-1.5 rounded border bg-slate-950/70 border-white/25 text-white/80 hover:border-white/60 transition"
            >
              <Pause className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
            </button>
          </div>
        </div>

        {/* Fighters + Center Clock */}
        <div className="flex items-start gap-2 sm:gap-3">
          <FighterBar fighter={hud.p1} side="left" showTeam={showTeam} />

          {/* Round timer */}
          <div className="shrink-0 flex flex-col items-center">
            <div
              className={`w-14 h-12 sm:w-18 sm:h-15 flex items-center justify-center border-2 bg-gradient-to-b from-slate-900/95 to-slate-950/95 shadow-[0_6px_18px_rgba(0,0,0,0.75)] ${
                hud.timer <= 15 ? 'border-rose-400' : 'border-amber-300/80'
              }`}
              style={{ clipPath: 'polygon(10% 0, 90% 0, 100% 50%, 90% 100%, 10% 100%, 0 50%)' }}
            >
              <span
                className={`font-arcade italic font-black text-3xl sm:text-4xl leading-none tracking-tight ${
                  hud.timer <= 15 ? 'text-rose-400 animate-pulse' : 'text-amber-200'
                }`}
              >
                {String(hud.timer).padStart(2, '0')}
              </span>
            </div>
            <span className="text-[9px] font-black tracking-[0.2em] uppercase text-white/70 mt-0.5">
              R{hud.roundNumber}
            </span>
          </div>

          <FighterBar fighter={hud.p2} side="right" showTeam={showTeam} />
        </div>

        {/* Combo counters & callouts */}
        <div className="flex items-start justify-between px-1 sm:px-3 pt-1 min-h-[58px]">
          <div className="flex flex-col items-start gap-1">
            {hud.p1.comboCount >= 2 && (
              <div className="animate-banner-pop flex flex-col items-start">
                <div className="flex items-baseline gap-1">
                  <span className="font-arcade italic font-black text-4xl sm:text-5xl text-amber-300 text-stroke-dark leading-none">
                    {hud.p1.comboCount}
                  </span>
                  <span className="font-arcade italic font-black text-xl sm:text-2xl text-white text-stroke-dark">
                    HIT!
                  </span>
                </div>
                <span className="text-[10px] sm:text-xs font-bold tracking-widest text-amber-200 bg-black/50 px-1.5 py-0.5 rounded-sm">
                  {hud.p1.comboDamage} DMG
                </span>
              </div>
            )}
            {hud.callouts
              .filter((c) => c.slot === 0)
              .map((c) => (
                <span
                  key={c.id}
                  className="font-arcade italic font-black text-base sm:text-xl tracking-wider text-stroke-dark animate-banner-pop"
                  style={{ color: c.color }}
                >
                  {c.label}
                </span>
              ))}
          </div>

          <div className="flex flex-col items-end gap-1">
            {hud.p2.comboCount >= 2 && (
              <div className="animate-banner-pop flex flex-col items-end">
                <div className="flex items-baseline gap-1">
                  <span className="font-arcade italic font-black text-4xl sm:text-5xl text-cyan-300 text-stroke-dark leading-none">
                    {hud.p2.comboCount}
                  </span>
                  <span className="font-arcade italic font-black text-xl sm:text-2xl text-white text-stroke-dark">
                    HIT!
                  </span>
                </div>
                <span className="text-[10px] sm:text-xs font-bold tracking-widest text-cyan-200 bg-black/50 px-1.5 py-0.5 rounded-sm">
                  {hud.p2.comboDamage} DMG
                </span>
              </div>
            )}
            {hud.callouts
              .filter((c) => c.slot === 1)
              .map((c) => (
                <span
                  key={c.id}
                  className="font-arcade italic font-black text-base sm:text-xl tracking-wider text-stroke-dark animate-banner-pop"
                  style={{ color: c.color }}
                >
                  {c.label}
                </span>
              ))}
          </div>
        </div>
      </div>

      {/* Center Round / Fight / KO Banner */}
      {hud.bannerText && (
        <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
          <div className="animate-banner-pop text-center px-6 py-2">
            <div
              className="font-arcade italic font-black text-6xl sm:text-8xl tracking-tight text-stroke-lg leading-none drop-shadow-[0_10px_28px_rgba(0,0,0,0.85)]"
              style={{ color: hud.bannerAccent }}
            >
              {hud.bannerText}
            </div>
            {hud.bannerSubtext && (
              <div className="mt-1 font-hud font-bold text-sm sm:text-lg tracking-[0.28em] uppercase text-white bg-black/55 px-4 py-0.5 inline-block border-y border-white/30">
                {hud.bannerSubtext}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Climax Super Portrait Cut-In Banner */}
      {hud.superCutIn && (
        <div className="absolute inset-x-0 top-1/3 flex items-center justify-center pointer-events-none overflow-hidden">
          <div
            className="animate-super-flash w-full max-w-4xl flex items-center gap-4 px-6 py-3 border-y-4 shadow-[0_0_50px_rgba(0,0,0,0.9)]"
            style={{
              background: `linear-gradient(90deg, rgba(5,7,13,0.96) 0%, ${hud.superCutIn.color}38 50%, rgba(5,7,13,0.96) 100%)`,
              borderColor: hud.superCutIn.color,
            }}
          >
            <img
              src={hud.superCutIn.portrait}
              alt={hud.superCutIn.name}
              className="w-24 h-24 sm:w-32 sm:h-32 object-cover object-top border-2 border-white shadow-xl"
            />
            <div className="flex flex-col">
              <span className="text-xs sm:text-sm font-black tracking-[0.35em] uppercase text-white/90">
                {hud.superCutIn.isMax ? 'MAX CLIMAX ART' : 'CLIMAX SUPER ART'}
              </span>
              <span
                className="font-arcade italic font-black text-3xl sm:text-5xl text-stroke-dark leading-tight"
                style={{ color: hud.superCutIn.color }}
              >
                {hud.superCutIn.moveName}
              </span>
              <span className="text-xs font-bold tracking-widest uppercase text-slate-200">
                {hud.superCutIn.name}
              </span>
            </div>
          </div>
        </div>
      )}

      {/* Bottom Super Gauges */}
      <div className={`flex items-end justify-between gap-2 max-w-[1440px] w-full mx-auto transition-all ${showTouch ? 'pb-40 sm:pb-44' : 'pb-0.5'}`}>
        <MeterBar fighter={hud.p1} side="left" />
        <div className="hidden lg:flex items-center gap-2 text-[10px] font-bold tracking-wider uppercase text-white/60 bg-slate-950/60 px-3 py-1 rounded border border-white/15">
          <span>J/K Normal</span>
          <span>·</span>
          <span>L Special</span>
          <span>·</span>
          <span>K+L EX</span>
          <span>·</span>
          <span>Space Super</span>
          <span>·</span>
          <span>↓+Space MAX</span>
          <span>·</span>
          <span>Shift Roll</span>
          <span>·</span>
          <span>I Parry</span>
        </div>
        <MeterBar fighter={hud.p2} side="right" />
      </div>
    </div>
  );
};
