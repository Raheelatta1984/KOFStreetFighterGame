import type { StageClearBreakdown } from '../game/types';

export function PauseOverlay({ onResume, onQuit, muted, onMute }: { onResume: () => void; onQuit: () => void; muted: boolean; onMute: () => void }) {
  return (
    <div className="absolute inset-0 z-30 flex items-center justify-center bg-black/70 backdrop-blur-sm">
      <div className="w-72 rounded-2xl border border-white/15 bg-slate-900/90 p-6 text-center">
        <div className="text-3xl font-black italic text-white">PAUSED</div>
        <div className="mt-4 flex flex-col gap-2">
          <button onClick={onResume} className="rounded-lg bg-amber-400 py-2.5 font-black text-black hover:brightness-110">RESUME</button>
          <button onClick={onMute} className="rounded-lg bg-white/10 py-2.5 font-bold text-white hover:bg-white/20">{muted ? 'UNMUTE (M)' : 'MUTE (M)'}</button>
          <button onClick={onQuit} className="rounded-lg bg-white/10 py-2.5 font-bold text-white hover:bg-white/20">QUIT TO MENU</button>
        </div>
      </div>
    </div>
  );
}

export function StageClearOverlay({ b, onNext, onQuit }: { b: StageClearBreakdown; onNext: () => void; onQuit: () => void }) {
  const rows: [string, number][] = [
    ['Time bonus', b.timeBonus],
    ['Health bonus', b.healthBonus],
    ['Combo bonus', b.comboBonus],
    ['Perfect bonus', b.perfectBonus],
  ];
  return (
    <div className="absolute inset-0 z-30 flex items-center justify-center bg-black/70 backdrop-blur-sm">
      <div className="w-[min(92vw,420px)] rounded-2xl border border-amber-400/40 bg-slate-900/95 p-6">
        <div className="text-center text-xs font-bold tracking-[0.4em] text-amber-400">STAGE CLEAR</div>
        <div className="mt-1 text-center text-2xl font-black text-white">{b.stageName}</div>
        {b.loop > 0 && <div className="text-center text-xs font-bold text-rose-400">LOOP {b.loop + 1} — difficulty up!</div>}
        <div className="mt-4 space-y-1.5">
          {rows.map(([label, v]) => (
            <div key={label} className="flex justify-between text-sm text-white/80">
              <span>{label}</span><span className="font-bold text-white">+{v.toLocaleString()}</span>
            </div>
          ))}
          <div className="flex justify-between border-t border-white/15 pt-2 text-base font-black text-amber-300">
            <span>TOTAL</span><span>+{b.total.toLocaleString()}</span>
          </div>
          <div className="flex justify-between text-sm font-bold text-white">
            <span>SCORE</span><span>{b.score.toLocaleString()}</span>
          </div>
        </div>
        <div className="mt-5 flex gap-2">
          <button onClick={onNext} className="flex-1 rounded-lg bg-amber-400 py-3 font-black text-black hover:brightness-110">NEXT STAGE →</button>
          <button onClick={onQuit} className="rounded-lg bg-white/10 px-4 py-3 font-bold text-white hover:bg-white/20">MENU</button>
        </div>
      </div>
    </div>
  );
}

export function MatchEndOverlay({ winner, reason, score, highScore, isNewHigh, onRematch, onQuit }: { winner: 1 | 2 | 0; reason: string; score: number; highScore: number; isNewHigh: boolean; onRematch: () => void; onQuit: () => void }) {
  return (
    <div className="absolute inset-0 z-30 flex items-center justify-center bg-black/75 backdrop-blur-sm">
      <div className="w-[min(92vw,440px)] rounded-2xl border border-white/15 bg-slate-900/95 p-6 text-center">
        <div className="text-xs font-bold tracking-[0.4em] text-amber-400">MATCH OVER</div>
        <div className="title-glow mt-2 text-4xl font-black italic text-white">{winner === 0 ? 'DRAW' : winner === 1 ? 'P1 WINS!' : 'P2 WINS!'}</div>
        <div className="mt-1 text-sm text-white/60">{reason}</div>
        <div className="mt-4 rounded-lg bg-black/40 p-3">
          <div className="text-sm text-white/70">Final score</div>
          <div className="text-3xl font-black text-amber-300">{score.toLocaleString()}</div>
          <div className="text-xs text-white/60">High score: {highScore.toLocaleString()}{isNewHigh ? ' — NEW HIGH!' : ''}</div>
        </div>
        <div className="mt-5 flex gap-2">
          <button onClick={onRematch} className="flex-1 rounded-lg bg-amber-400 py-3 font-black text-black hover:brightness-110">REMATCH</button>
          <button onClick={onQuit} className="rounded-lg bg-white/10 px-4 py-3 font-bold text-white hover:bg-white/20">MENU</button>
        </div>
      </div>
    </div>
  );
}

export function VsSplash({ p1Name, p2Name, stageName, onReady }: { p1Name: string; p2Name: string; stageName: string; onReady: () => void }) {
  return (
    <div className="absolute inset-0 z-30 flex flex-col items-center justify-center bg-black/60">
      <div className="flex items-center gap-4 sm:gap-8">
        <div className="text-3xl font-black italic text-sky-300 sm:text-5xl">{p1Name}</div>
        <div className="title-glow text-5xl font-black italic text-amber-400 sm:text-7xl">VS</div>
        <div className="text-3xl font-black italic text-rose-300 sm:text-5xl">{p2Name}</div>
      </div>
      <div className="mt-3 text-sm font-bold tracking-[0.3em] text-white/80">{stageName}</div>
      <button onClick={onReady} className="mt-6 rounded-lg bg-amber-400 px-8 py-3 text-lg font-black text-black hover:brightness-110">FIGHT!</button>
      <div className="mt-3 text-xs text-white/50">Press Enter / tap FIGHT to start</div>
    </div>
  );
}
