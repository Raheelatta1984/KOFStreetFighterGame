import React, { useState } from 'react';
import { Keyboard, Play, Shield, Sparkles, Swords, Trophy, Users, Volume2, VolumeX, Zap } from 'lucide-react';
import { FIGHTER_MAP, FIGHTERS } from '../game/fighters';
import { STAGES } from '../game/stages';
import { Difficulty, FighterId, GameMode } from '../game/types';
import { formatScore } from '../utils/helpers';

interface FighterSelectProps {
  mode: GameMode;
  difficulty: Difficulty;
  stageIndex: number;
  p1Team: FighterId[];
  p2Pick: FighterId;
  highScore: number;
  muted: boolean;
  onModeChange: (mode: GameMode) => void;
  onDifficultyChange: (d: Difficulty) => void;
  onStageChange: (idx: number) => void;
  onP1Pick: (id: FighterId) => void;
  onP2Pick: (id: FighterId) => void;
  onToggleMute: () => void;
  onStart: () => void;
}

const MODES: { id: GameMode; label: string; desc: string }[] = [
  { id: 'arcade', label: 'ARCADE 1v1', desc: '5-stage Sydney ladder + endless loops' },
  { id: 'team', label: 'TEAM 3v3', desc: 'KOF relay elimination + striker assists' },
  { id: 'versus', label: '2P VERSUS', desc: 'Local shared-keyboard rivalry' },
];

const DIFFICULTIES: Difficulty[] = ['easy', 'normal', 'hard', 'king'];

export const FighterSelect: React.FC<FighterSelectProps> = ({
  mode,
  difficulty,
  stageIndex,
  p1Team,
  p2Pick,
  highScore,
  muted,
  onModeChange,
  onDifficultyChange,
  onStageChange,
  onP1Pick,
  onP2Pick,
  onToggleMute,
  onStart,
}) => {
  const [showControls, setShowControls] = useState(false);
  const [pickingSlot, setPickingSlot] = useState<'p1' | 'p2'>('p1');

  const p1Lead = FIGHTER_MAP[p1Team[0]];
  const currentStage = STAGES[stageIndex];
  const rivalFighter = mode === 'versus' ? FIGHTER_MAP[p2Pick] : FIGHTER_MAP[currentStage.opponentId];

  const handleCardClick = (id: FighterId) => {
    if (mode === 'versus' && pickingSlot === 'p2') {
      onP2Pick(id);
    } else {
      onP1Pick(id);
    }
  };

  return (
    <div className="fixed inset-0 z-30 flex flex-col justify-between p-2.5 sm:p-4 lg:p-5 overflow-y-auto custom-scroll">
      {/* Subtle dark atmospheric scrim so UI pops crisp over the live animated stage */}
      <div className="pointer-events-none fixed inset-0 bg-gradient-to-b from-[#040712]/80 via-[#050814]/50 to-[#040712]/90 -z-10" />

      {/* Top Title Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2 max-w-[1360px] w-full mx-auto">
        <div className="flex items-center gap-3">
          <div className="px-2.5 py-1 bg-gradient-to-br from-amber-400 via-orange-500 to-rose-600 text-slate-950 font-arcade italic font-black text-xl sm:text-2xl tracking-wider clip-chamfer shadow-[0_0_24px_rgba(245,158,11,0.5)]">
            XIV
          </div>
          <div>
            <h1 className="font-arcade italic font-black text-2xl sm:text-4xl lg:text-[42px] tracking-tight text-white text-stroke-dark leading-none">
              HARBOUR <span className="text-amber-300">KINGS</span> XIV
            </h1>
            <p className="text-[10px] sm:text-xs font-bold tracking-[0.26em] uppercase text-cyan-200/90">
              Sydney Street Brawl · Street Fighter × KOF Edition
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <div className="flex items-center gap-1.5 px-3 py-1.5 bg-slate-950/80 border border-amber-400/45 clip-chamfer">
            <Trophy className="w-3.5 h-3.5 text-amber-300" />
            <span className="text-[10px] font-bold tracking-widest uppercase text-slate-300">HI</span>
            <span className="font-mono text-xs sm:text-sm font-bold text-amber-300">
              {formatScore(highScore)}
            </span>
          </div>
          <button
            type="button"
            onClick={() => setShowControls((s) => !s)}
            className="flex items-center gap-1.5 px-2.5 py-1.5 bg-slate-950/80 border border-white/25 hover:border-cyan-300 text-xs font-bold uppercase tracking-wider text-slate-100 transition"
          >
            <Keyboard className="w-3.5 h-3.5 text-cyan-300" />
            <span className="hidden sm:inline">Controls</span>
          </button>
          <button
            type="button"
            onClick={onToggleMute}
            className="p-1.5 bg-slate-950/80 border border-white/25 hover:border-amber-300 text-slate-100 transition"
            title="Toggle Audio (M)"
          >
            {muted ? <VolumeX className="w-4 h-4 text-rose-400" /> : <Volume2 className="w-4 h-4 text-emerald-300" />}
          </button>
        </div>
      </div>

      {/* Main Content Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-3 max-w-[1360px] w-full mx-auto my-2 flex-1 items-center">
        {/* Left: Selected P1 Fighter Showcase */}
        <div className="hidden lg:flex lg:col-span-3 flex-col gap-2 bg-slate-950/82 border border-white/20 p-3 backdrop-blur-md shadow-2xl">
          <div className="flex items-center justify-between border-b border-white/15 pb-1.5">
            <span className="text-[10px] font-black tracking-[0.25em] uppercase text-amber-300">
              {mode === 'team' ? 'P1 TEAM LEAD' : 'PLAYER 1'}
            </span>
            <span className="text-[10px] font-bold uppercase text-cyan-300">{p1Lead.archetype}</span>
          </div>
          <div className="relative aspect-[4/3] w-full overflow-hidden border border-white/30 bg-slate-900">
            <img src={p1Lead.portrait} alt={p1Lead.name} className="w-full h-full object-cover object-top" />
            <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/90 via-black/45 to-transparent p-2">
              <div className="font-arcade italic font-black text-3xl text-white leading-none">{p1Lead.name}</div>
              <div className="text-[10px] font-bold uppercase tracking-wider text-amber-300">{p1Lead.title}</div>
            </div>
          </div>

          {/* Stat bars */}
          <div className="flex flex-col gap-1.5 text-[10px] font-bold uppercase tracking-wider">
            {[
              { label: 'PWR', val: p1Lead.powerRating, color: 'bg-rose-500', icon: Swords },
              { label: 'SPD', val: p1Lead.speedRating, color: 'bg-cyan-400', icon: Zap },
              { label: 'DEF', val: p1Lead.defenseRating, color: 'bg-amber-400', icon: Shield },
            ].map(({ label, val, color, icon: Icon }) => (
              <div key={label} className="flex items-center gap-2">
                <Icon className="w-3 h-3 text-white/70" />
                <span className="w-7 text-slate-300">{label}</span>
                <div className="flex-1 h-1.5 bg-slate-800 overflow-hidden">
                  <div className={`h-full ${color}`} style={{ width: `${val}%` }} />
                </div>
                <span className="w-6 text-right text-white/90 font-mono">{val}</span>
              </div>
            ))}
          </div>

          {/* Signature Moves */}
          <div className="border-t border-white/15 pt-2 text-[10px] space-y-1">
            <div className="flex justify-between text-slate-300">
              <span className="text-white/60">L / C</span>
              <span className="font-bold text-white">{p1Lead.specialNames.s1}</span>
            </div>
            <div className="flex justify-between text-slate-300">
              <span className="text-white/60">↓ + L</span>
              <span className="font-bold text-white">{p1Lead.specialNames.s2}</span>
            </div>
            <div className="flex justify-between text-slate-300">
              <span className="text-white/60">→ + L</span>
              <span className="font-bold text-white">{p1Lead.specialNames.s3}</span>
            </div>
            <div className="flex justify-between text-amber-300">
              <span className="text-amber-200/75">SPACE</span>
              <span className="font-black uppercase">{p1Lead.specialNames.super}</span>
            </div>
          </div>

          <p className="text-[11px] italic text-slate-300/90 border-l-2 border-amber-400 pl-2">
            “{p1Lead.quotes.intro}”
          </p>
        </div>

        {/* Center: Modes + Roster + Stages */}
        <div className="lg:col-span-6 flex flex-col gap-2.5">
          {/* Mode & Difficulty selector */}
          <div className="grid grid-cols-3 gap-1.5">
            {MODES.map((m) => {
              const active = mode === m.id;
              return (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => onModeChange(m.id)}
                  className={`flex flex-col items-center justify-center py-2 px-2 border transition clip-chamfer ${
                    active
                      ? 'bg-gradient-to-b from-amber-400/30 to-rose-500/25 border-amber-300 text-white shadow-[0_0_16px_rgba(251,191,36,0.35)]'
                      : 'bg-slate-950/75 border-white/20 text-slate-300 hover:border-white/50'
                  }`}
                >
                  <span className="font-arcade italic font-black text-base sm:text-lg tracking-wider leading-none flex items-center gap-1">
                    {m.id === 'team' ? <Users className="w-3.5 h-3.5" /> : <Swords className="w-3.5 h-3.5" />}
                    {m.label}
                  </span>
                  <span className="text-[9px] text-slate-300/85 hidden sm:block mt-0.5 truncate max-w-full">
                    {m.desc}
                  </span>
                </button>
              );
            })}
          </div>

          {/* 2P pick toggle OR Team 3v3 order strip */}
          <div className="flex flex-wrap items-center justify-between gap-2 bg-slate-950/75 border border-white/15 px-2.5 py-1.5">
            {mode === 'team' ? (
              <div className="flex items-center gap-2">
                <span className="text-[10px] font-black tracking-widest uppercase text-amber-300">
                  Team Order (click fighters to cycle):
                </span>
                <div className="flex items-center gap-1.5">
                  {p1Team.map((fid, i) => (
                    <div key={`${fid}-${i}`} className="flex items-center gap-1 bg-slate-900 border border-amber-300/50 px-1.5 py-0.5">
                      <span className="text-[10px] font-black text-amber-300">{i + 1}</span>
                      <img src={FIGHTER_MAP[fid].portrait} alt={fid} className="w-5 h-5 object-cover object-top" />
                      <span className="text-[10px] font-bold uppercase text-white hidden sm:inline">{FIGHTER_MAP[fid].name}</span>
                    </div>
                  ))}
                </div>
              </div>
            ) : mode === 'versus' ? (
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setPickingSlot('p1')}
                  className={`px-2.5 py-0.5 text-[10px] font-black uppercase tracking-wider border ${
                    pickingSlot === 'p1' ? 'bg-amber-400 text-slate-950 border-white' : 'bg-slate-900 text-slate-300 border-white/25'
                  }`}
                >
                  Selecting P1: {p1Lead.name}
                </button>
                <button
                  type="button"
                  onClick={() => setPickingSlot('p2')}
                  className={`px-2.5 py-0.5 text-[10px] font-black uppercase tracking-wider border ${
                    pickingSlot === 'p2' ? 'bg-cyan-400 text-slate-950 border-white' : 'bg-slate-900 text-slate-300 border-white/25'
                  }`}
                >
                  Selecting P2: {FIGHTER_MAP[p2Pick].name}
                </button>
              </div>
            ) : (
              <span className="text-[10px] font-black tracking-[0.22em] uppercase text-cyan-200">
                Select Your Challenger
              </span>
            )}

            {mode !== 'versus' && (
              <div className="flex items-center gap-1">
                <span className="text-[9px] font-bold uppercase tracking-widest text-slate-400 mr-1">AI</span>
                {DIFFICULTIES.map((d) => (
                  <button
                    key={d}
                    type="button"
                    onClick={() => onDifficultyChange(d)}
                    className={`px-2 py-0.5 text-[10px] font-black uppercase border transition ${
                      difficulty === d
                        ? d === 'king'
                          ? 'bg-rose-600 text-white border-amber-300'
                          : 'bg-cyan-400 text-slate-950 border-white'
                        : 'bg-slate-900/80 text-slate-300 border-white/20 hover:border-white/50'
                    }`}
                  >
                    {d}
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Compact mobile matchup banner */}
          <div className="flex lg:hidden items-center justify-between gap-2 bg-slate-950/80 border border-white/20 px-2.5 py-1.5">
            <div className="flex items-center gap-2 min-w-0">
              <img src={p1Lead.portrait} alt={p1Lead.name} className="w-8 h-8 object-cover object-top border border-amber-300" />
              <div className="min-w-0">
                <div className="font-arcade italic font-black text-base text-white leading-none truncate">{p1Lead.name}</div>
                <div className="text-[9px] uppercase text-amber-300 truncate">{p1Lead.archetype}</div>
              </div>
            </div>
            <span className="font-arcade italic font-black text-lg text-amber-300">VS</span>
            <div className="flex items-center gap-2 min-w-0 text-right">
              <div className="min-w-0">
                <div className="font-arcade italic font-black text-base text-white leading-none truncate">{rivalFighter.name}</div>
                <div className="text-[9px] uppercase text-cyan-300 truncate">{rivalFighter.archetype}</div>
              </div>
              <img src={rivalFighter.portrait} alt={rivalFighter.name} className="w-8 h-8 object-cover object-top -scale-x-100 border border-cyan-300" />
            </div>
          </div>

          {/* 5-Fighter Roster Cards */}
          <div className="grid grid-cols-5 gap-1.5 sm:gap-2">
            {FIGHTERS.map((f) => {
              const p1Idx = p1Team.indexOf(f.id);
              const isP1Selected = mode === 'team' ? p1Idx !== -1 : p1Team[0] === f.id;
              const isP2Selected = mode === 'versus' && p2Pick === f.id;

              return (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => handleCardClick(f.id)}
                  className={`group relative aspect-[3/4] overflow-hidden border-2 transition-transform duration-150 bg-slate-900 ${
                    isP1Selected
                      ? 'border-amber-300 scale-[1.03] shadow-[0_0_20px_rgba(251,191,36,0.55)] z-10'
                      : isP2Selected
                        ? 'border-cyan-300 scale-[1.03] shadow-[0_0_20px_rgba(34,211,238,0.55)] z-10'
                        : 'border-white/25 hover:border-white/75 hover:scale-[1.02]'
                  }`}
                >
                  <img
                    src={f.portrait}
                    alt={f.name}
                    className="w-full h-full object-cover object-top group-hover:scale-105 transition-transform duration-200"
                  />
                  {/* Selection Tag */}
                  {isP1Selected && (
                    <span className="absolute top-1 left-1 px-1.5 py-0.5 text-[9px] font-black bg-amber-300 text-slate-950 shadow">
                      {mode === 'team' ? `T${p1Idx + 1}` : 'P1'}
                    </span>
                  )}
                  {isP2Selected && (
                    <span className="absolute top-1 right-1 px-1.5 py-0.5 text-[9px] font-black bg-cyan-300 text-slate-950 shadow">
                      P2
                    </span>
                  )}
                  {f.id === 'shogun' && (
                    <span className="absolute top-1 right-1 px-1 py-0.5 text-[8px] font-black uppercase bg-rose-600/90 text-white border border-amber-300/60">
                      BOSS
                    </span>
                  )}
                  <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/95 via-black/60 to-transparent p-1.5 text-left">
                    <div className="font-arcade italic font-black text-sm sm:text-base text-white leading-none truncate">
                      {f.name}
                    </div>
                    <div className="text-[8px] sm:text-[9px] font-bold uppercase tracking-wider truncate" style={{ color: f.palette.energy }}>
                      {f.archetype}
                    </div>
                  </div>
                </button>
              );
            })}
          </div>

          {/* 5-Stage Sydney Arena Selector */}
          <div className="flex flex-col gap-1">
            <div className="flex items-center justify-between text-[10px] font-black tracking-[0.2em] uppercase text-slate-300 px-0.5">
              <span>{mode === 'arcade' ? 'Starting Sydney Stage' : 'Arena Selection'}</span>
              <span style={{ color: currentStage.accentColor }}>{currentStage.location}</span>
            </div>
            <div className="grid grid-cols-5 gap-1.5">
              {STAGES.map((st) => {
                const selected = st.index === stageIndex;
                return (
                  <button
                    key={st.id}
                    type="button"
                    onClick={() => onStageChange(st.index)}
                    className={`relative aspect-video overflow-hidden border transition ${
                      selected
                        ? 'border-amber-300 shadow-[0_0_14px_rgba(251,191,36,0.5)] scale-[1.03]'
                        : 'border-white/20 opacity-75 hover:opacity-100 hover:border-white/60'
                    }`}
                  >
                    <img src={st.image} alt={st.name} className="w-full h-full object-cover" />
                    <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/95 to-transparent px-1 py-0.5 text-left">
                      <div className="text-[8px] sm:text-[9px] font-black uppercase text-white leading-tight truncate">
                        {st.index + 1}. {st.name.split(' ')[0]}
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Primary FIGHT Button */}
          <button
            type="button"
            onClick={onStart}
            className="group relative w-full py-3 sm:py-3.5 bg-gradient-to-r from-amber-400 via-orange-500 to-rose-600 text-slate-950 font-arcade italic font-black text-2xl sm:text-3xl tracking-[0.18em] uppercase border-2 border-white/85 clip-chamfer shadow-[0_0_32px_rgba(245,158,11,0.55)] hover:brightness-110 active:scale-[0.99] transition flex items-center justify-center gap-3 cursor-pointer"
          >
            <Play className="w-6 h-6 fill-slate-950" />
            FIGHT!
            <Sparkles className="w-5 h-5" />
          </button>
        </div>

        {/* Right: Rival / Stage Preview */}
        <div className="hidden lg:flex lg:col-span-3 flex-col gap-2 bg-slate-950/82 border border-white/20 p-3 backdrop-blur-md shadow-2xl">
          <div className="flex items-center justify-between border-b border-white/15 pb-1.5">
            <span className="text-[10px] font-black tracking-[0.25em] uppercase text-cyan-300">
              {mode === 'versus' ? 'PLAYER 2' : `STAGE ${stageIndex + 1} RIVAL`}
            </span>
            <span className="text-[10px] font-bold uppercase text-rose-400">
              {currentStage.bossStage && mode !== 'versus' ? 'FINAL BOSS' : rivalFighter.archetype}
            </span>
          </div>
          <div className="relative aspect-[4/3] w-full overflow-hidden border border-white/30 bg-slate-900">
            <img src={rivalFighter.portrait} alt={rivalFighter.name} className="w-full h-full object-cover object-top -scale-x-100" />
            <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/90 via-black/45 to-transparent p-2 text-right">
              <div className="font-arcade italic font-black text-3xl text-white leading-none">{rivalFighter.name}</div>
              <div className="text-[10px] font-bold uppercase tracking-wider text-cyan-300">{rivalFighter.title}</div>
            </div>
          </div>

          <div className="relative aspect-video w-full overflow-hidden border border-white/25">
            <img src={currentStage.image} alt={currentStage.name} className="w-full h-full object-cover" />
            <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/95 to-transparent px-2 py-1">
              <div className="font-arcade italic font-black text-base text-white leading-none">{currentStage.name}</div>
              <div className="text-[9px] font-bold uppercase tracking-wider" style={{ color: currentStage.accentColor }}>
                {currentStage.subtitle}
              </div>
            </div>
          </div>

          <div className="border-t border-white/15 pt-2 text-[10px] text-slate-300 space-y-1">
            <div className="font-black tracking-widest uppercase text-amber-300">Key Mechanics</div>
            <div>• Chain: <b className="text-white">Light → Heavy → Special → Super</b></div>
            <div>• EX Move: <b className="text-white">Heavy + Special</b> (25% meter)</div>
            <div>• MAX: <b className="text-white">Tap B</b> for Super · hold 0.6s to charge MAX, then release (50% meter)</div>
            <div>• Perfect Parry: <b className="text-cyan-300">Tap Back or I</b> on impact</div>
          </div>
        </div>
      </div>

      {/* Collapsible Controls Drawer */}
      {showControls && (
        <div className="max-w-[1360px] w-full mx-auto bg-slate-950/92 border border-cyan-400/50 p-3 text-xs grid grid-cols-1 md:grid-cols-3 gap-3 shadow-2xl">
          <div>
            <div className="font-black tracking-widest uppercase text-amber-300 mb-1">Solo / Arcade / Team 3v3</div>
            <div className="grid grid-cols-2 gap-x-3 gap-y-0.5 text-[11px] text-slate-200">
              <span className="text-slate-400">Move / Jump / Crouch</span><span>WASD / Arrows</span>
              <span className="text-slate-400">Light / Heavy</span><span>J,Z / K,X</span>
              <span className="text-slate-400">Special / EX</span><span>L,C / K+L</span>
              <span className="text-slate-400">Climax Super</span><span>U, V, Space</span>
              <span className="text-slate-400">Quick recharge / Power</span><span>Hold Y / tap N</span>
              <span className="text-slate-400">MAX button</span><span>Tap: Super · hold 0.6s + release: MAX</span>
              <span className="text-slate-400">Roll / Parry / Tag</span><span>Shift / I / E,O</span>
            </div>
          </div>
          <div>
            <div className="font-black tracking-widest uppercase text-cyan-300 mb-1">Local 2P Versus — P1</div>
            <div className="grid grid-cols-2 gap-x-3 gap-y-0.5 text-[11px] text-slate-200">
              <span className="text-slate-400">Move</span><span>WASD</span>
              <span className="text-slate-400">Light / Heavy</span><span>F / G</span>
              <span className="text-slate-400">Special / Super</span><span>H / R</span>
              <span className="text-slate-400">Quick charge / Power</span><span>Y / N</span>
              <span className="text-slate-400">Roll / Guard / Assist</span><span>L-Shift / Q / T</span>
            </div>
          </div>
          <div>
            <div className="font-black tracking-widest uppercase text-rose-300 mb-1">Local 2P Versus — P2</div>
            <div className="grid grid-cols-2 gap-x-3 gap-y-0.5 text-[11px] text-slate-200">
              <span className="text-slate-400">Move</span><span>Arrow Keys</span>
              <span className="text-slate-400">Light / Heavy</span><span>1 / 2</span>
              <span className="text-slate-400">Special / Super</span><span>3 / 0</span>
              <span className="text-slate-400">Quick charge / Power</span><span>Num− / Num+</span>
              <span className="text-slate-400">Roll / Guard / Assist</span><span>R-Shift / / / Enter</span>
            </div>
          </div>
        </div>
      )}

      {/* Footer note */}
      <div className="flex items-center justify-between text-[10px] font-bold tracking-widest uppercase text-slate-400 max-w-[1360px] w-full mx-auto px-1">
        <span>Esc / P: Pause · M: Mute · Touch Auto-Enabled on Mobile</span>
        <span className="hidden sm:inline">Bondi → Chinatown → Darling Harbour → Circular Quay → Barangaroo Apex</span>
      </div>
    </div>
  );
};
