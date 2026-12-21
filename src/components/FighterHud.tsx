import type { HudState } from '../game/types';

function Bar({ value, max, color, reverse }: { value: number; max: number; color: string; reverse?: boolean }) {
  const pct = Math.max(0, Math.min(100, (value / max) * 100));
  return (
    <div className={`relative h-4 w-full overflow-hidden rounded-sm border border-white/40 bg-black/60 ${reverse ? 'flex justify-end' : ''}`}>
      <div className="h-full transition-all duration-150" style={{ width: `${pct}%`, background: color }} />
      <div className="pointer-events-none absolute inset-0 bg-[repeating-linear-gradient(90deg,transparent,transparent_9px,rgba(0,0,0,0.35)_9px,rgba(0,0,0,0.35)_10px)]" />
    </div>
  );
}

function FighterPanel({ hud, side }: { hud: HudState['p1']; side: 1 | 2 }) {
  const hpPct = (hud.hp / hud.maxHp) * 100;
  const hpColor = hpPct > 50 ? 'linear-gradient(90deg,#22c55e,#84cc16)' : hpPct > 25 ? 'linear-gradient(90deg,#f59e0b,#facc15)' : 'linear-gradient(90deg,#ef4444,#f97316)';
  return (
    <div className={`flex w-[38%] flex-col gap-1 ${side === 2 ? 'items-end' : ''}`}>
      <div className={`flex items-center gap-2 ${side === 2 ? 'flex-row-reverse' : ''}`}>
        <img src={hud.portrait} alt={hud.name} className="h-10 w-10 rounded border-2 object-cover" style={{ borderColor: hud.palette.accent }} onError={(e) => { (e.target as HTMLImageElement).style.display = 'none'; }} />
        <div className={side === 2 ? 'text-right' : ''}>
          <div className="text-sm font-black tracking-widest text-white drop-shadow">{hud.name}</div>
          <div className="text-[10px] tracking-wide text-white/70">{hud.title}</div>
        </div>
        {hud.maxMode && <span className="rounded bg-amber-400 px-1.5 py-0.5 text-[10px] font-black text-black">MAX</span>}
      </div>
      <Bar value={hud.hp} max={hud.maxHp} color={hpColor} reverse={side === 2} />
      <div className="flex items-center gap-1.5">
        <div className="h-2.5 flex-1 overflow-hidden rounded-sm border border-white/30 bg-black/60">
          <div className="h-full bg-gradient-to-r from-sky-400 to-cyan-300 transition-all" style={{ width: `${hud.meter}%` }} />
        </div>
        <span className="text-[10px] font-bold text-sky-300">{hud.meter}%</span>
      </div>
      <div className="h-1.5 w-full overflow-hidden rounded-sm bg-black/60">
        <div className="h-full bg-white/70" style={{ width: `${hud.guard}%` }} />
      </div>
      {hud.isTeam && (
        <div className="flex gap-1">
          {hud.teamHp.map((hp, i) => (
            <div key={i} className={`h-1.5 flex-1 rounded-sm ${i === hud.activeIndex ? 'bg-amber-400' : hp > 0 ? 'bg-white/50' : 'bg-red-900'}`} />
          ))}
        </div>
      )}
    </div>
  );
}

export default function FighterHud({ hud }: { hud: HudState }) {
  return (
    <div className="pointer-events-none absolute inset-x-0 top-0 z-20 px-3 pt-2 sm:px-5">
      <div className="flex items-start justify-between gap-2">
        <FighterPanel hud={hud.p1} side={1} />
        <div className="flex flex-col items-center">
          <div className="rounded-md border border-amber-400/60 bg-black/70 px-3 py-1 text-center">
            <div className="text-xl font-black leading-none text-white">{hud.timer}</div>
            <div className="text-[9px] font-bold tracking-widest text-amber-300">ROUND {hud.round}</div>
          </div>
          <div className="mt-1 text-[10px] font-bold tracking-widest text-white/80">{hud.stageName}{hud.loop > 0 ? ` · LOOP ${hud.loop + 1}` : ''}</div>
          <div className="text-[10px] font-bold text-amber-300">SCORE {hud.score.toLocaleString()}</div>
        </div>
        <FighterPanel hud={hud.p2} side={2} />
      </div>
      {hud.combo > 1 && (
        <div className={`absolute top-24 ${hud.comboSide === 2 ? 'right-6' : 'left-6'} float-up`}>
          <div className="text-3xl font-black italic text-amber-300 drop-shadow-[0_2px_8px_rgba(0,0,0,0.9)]">{hud.combo} HITS!</div>
        </div>
      )}
      {hud.message && (
        <div className="absolute inset-x-0 top-[38%] flex flex-col items-center">
          <div className="title-glow text-5xl font-black italic tracking-wider text-white sm:text-7xl">{hud.message}</div>
          {hud.messageSub && <div className="mt-2 text-sm font-bold tracking-[0.3em] text-amber-300">{hud.messageSub}</div>}
        </div>
      )}
    </div>
  );
}
