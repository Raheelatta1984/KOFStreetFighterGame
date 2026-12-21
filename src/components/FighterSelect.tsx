import { FIGHTER_LIST } from '../game/fighters';
import { STAGES } from '../game/stages';
import type { Difficulty, FighterId, GameMode } from '../game/types';

interface Props {
  mode: GameMode;
  setMode: (m: GameMode) => void;
  difficulty: Difficulty;
  setDifficulty: (d: Difficulty) => void;
  p1: FighterId;
  setP1: (f: FighterId) => void;
  p2: FighterId;
  setP2: (f: FighterId) => void;
  p1Team: FighterId[];
  setP1Team: (t: FighterId[]) => void;
  p2Team: FighterId[];
  setP2Team: (t: FighterId[]) => void;
  stageIndex: number;
  setStageIndex: (i: number) => void;
  onStart: () => void;
  highScore: number;
}

function TeamPicker({ label, team, setTeam }: { label: string; team: FighterId[]; setTeam: (t: FighterId[]) => void }) {
  const toggle = (id: FighterId) => {
    if (team.includes(id)) {
      if (team.length > 1) setTeam(team.filter((x) => x !== id));
    } else if (team.length < 3) {
      setTeam([...team, id]);
    }
  };
  return (
    <div>
      <div className="mb-1 text-xs font-black tracking-widest text-white/80">{label} — pick 3 (order matters)</div>
      <div className="flex flex-wrap gap-1.5">
        {FIGHTER_LIST.map((f) => {
          const idx = team.indexOf(f.id);
          const active = idx !== -1;
          return (
            <button key={f.id} onClick={() => toggle(f.id)} className={`rounded px-2 py-1 text-xs font-bold ${active ? 'bg-amber-400 text-black' : 'bg-white/10 text-white/70 hover:bg-white/20'}`}>
              {active ? `${idx + 1}. ` : ''}{f.name}
            </button>
          );
        })}
      </div>
    </div>
  );
}

export default function FighterSelect(props: Props) {
  const { mode, setMode, difficulty, setDifficulty, p1, setP1, p2, setP2, stageIndex, setStageIndex, onStart, highScore } = props;
  const p1Def = FIGHTER_LIST.find((f) => f.id === p1)!;
  const p2Def = FIGHTER_LIST.find((f) => f.id === p2)!;

  return (
    <div className="absolute inset-0 z-30 overflow-y-auto bg-black/80 backdrop-blur-sm">
      <div className="mx-auto max-w-5xl px-4 py-6">
        <div className="text-center">
          <div className="text-xs font-bold tracking-[0.5em] text-amber-400">SYDNEY STREET BRAWL</div>
          <h1 className="title-glow text-4xl font-black italic tracking-wide text-white sm:text-6xl">HARBOUR KINGS XIV</h1>
          <div className="mt-1 text-sm text-white/70">Five stages. Five kings. One harbour. {highScore > 0 && <span className="font-bold text-amber-300">High score: {highScore.toLocaleString()}</span>}</div>
        </div>

        <div className="mt-5 flex flex-wrap justify-center gap-2">
          {(['arcade', 'team', 'versus'] as GameMode[]).map((m) => (
            <button key={m} onClick={() => setMode(m)} className={`rounded-lg px-4 py-2 text-sm font-black tracking-wider ${mode === m ? 'bg-amber-400 text-black' : 'bg-white/10 text-white hover:bg-white/20'}`}>
              {m === 'arcade' ? 'ARCADE LADDER' : m === 'team' ? 'TEAM 3v3' : '2P VERSUS'}
            </button>
          ))}
          <select value={difficulty} onChange={(e) => setDifficulty(e.target.value as Difficulty)} className="rounded-lg bg-white/10 px-3 py-2 text-sm font-bold text-white">
            <option value="easy" className="text-black">Easy</option>
            <option value="normal" className="text-black">Normal</option>
            <option value="hard" className="text-black">Hard</option>
            <option value="insane" className="text-black">Insane</option>
          </select>
        </div>

        <div className="mt-5 grid gap-4 md:grid-cols-2">
          <div className="rounded-xl border border-white/10 bg-white/5 p-4">
            <div className="mb-2 text-xs font-black tracking-widest text-sky-300">P1 FIGHTER</div>
            <div className="grid grid-cols-5 gap-2">
              {FIGHTER_LIST.map((f) => (
                <button key={f.id} onClick={() => setP1(f.id)} className={`overflow-hidden rounded-lg border-2 ${p1 === f.id ? 'border-amber-400' : 'border-transparent opacity-60 hover:opacity-100'}`}>
                  <img src={f.portrait} alt={f.name} className="h-16 w-full object-cover" onError={(e) => { (e.target as HTMLImageElement).style.background = f.palette.top; }} />
                  <div className="bg-black/70 py-1 text-[10px] font-black text-white">{f.name}</div>
                </button>
              ))}
            </div>
            <div className="mt-3">
              <div className="text-lg font-black text-white">{p1Def.name} <span className="text-xs font-bold text-white/60">{p1Def.title} · {p1Def.style}</span></div>
              <p className="text-xs text-white/70">{p1Def.bio}</p>
              <div className="mt-2 space-y-1 text-[11px] text-white/80">
                <div>Specials: {p1Def.specials.map((s) => `${s.name} (${s.input})`).join(' · ')}</div>
                <div>Climax: <b className="text-amber-300">{p1Def.super.name}</b> — MAX Mode: {p1Def.maxMode.name} (+{Math.round((p1Def.maxMode.bonus - 1) * 100)}% dmg)</div>
              </div>
            </div>
          </div>

          <div className="rounded-xl border border-white/10 bg-white/5 p-4">
            <div className="mb-2 text-xs font-black tracking-widest text-rose-300">{mode === 'versus' ? 'P2 FIGHTER' : 'CPU FIGHTER (Arcade)'}</div>
            <div className="grid grid-cols-5 gap-2">
              {FIGHTER_LIST.map((f) => (
                <button key={f.id} onClick={() => setP2(f.id)} className={`overflow-hidden rounded-lg border-2 ${p2 === f.id ? 'border-rose-400' : 'border-transparent opacity-60 hover:opacity-100'}`}>
                  <img src={f.portrait} alt={f.name} className="h-16 w-full object-cover" onError={(e) => { (e.target as HTMLImageElement).style.background = f.palette.top; }} />
                  <div className="bg-black/70 py-1 text-[10px] font-black text-white">{f.name}</div>
                </button>
              ))}
            </div>
            <div className="mt-3">
              <div className="text-lg font-black text-white">{p2Def.name} <span className="text-xs font-bold text-white/60">{p2Def.title} · {p2Def.style}</span></div>
              <p className="text-xs text-white/70">{p2Def.bio}</p>
              <div className="mt-2 space-y-1 text-[11px] text-white/80">
                <div>Specials: {p2Def.specials.map((s) => `${s.name} (${s.input})`).join(' · ')}</div>
                <div>Climax: <b className="text-amber-300">{p2Def.super.name}</b> — MAX Mode: {p2Def.maxMode.name}</div>
              </div>
            </div>
          </div>
        </div>

        {mode === 'team' && (
          <div className="mt-4 grid gap-3 rounded-xl border border-white/10 bg-white/5 p-4 md:grid-cols-2">
            <TeamPicker label="P1 TEAM" team={props.p1Team} setTeam={props.setP1Team} />
            <TeamPicker label="CPU TEAM" team={props.p2Team} setTeam={props.setP2Team} />
          </div>
        )}

        <div className="mt-4 rounded-xl border border-white/10 bg-white/5 p-4">
          <div className="mb-2 text-xs font-black tracking-widest text-white/80">STARTING STAGE</div>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-5">
            {STAGES.map((s, i) => (
              <button key={s.id} onClick={() => setStageIndex(i)} className={`overflow-hidden rounded-lg border-2 text-left ${stageIndex === i ? 'border-amber-400' : 'border-transparent opacity-70 hover:opacity-100'}`}>
                <img src={s.image} alt={s.name} className="h-14 w-full object-cover" onError={(e) => { (e.target as HTMLImageElement).style.background = s.skyMid; }} />
                <div className="bg-black/70 px-1.5 py-1">
                  <div className="text-[10px] font-black text-white">{s.name}</div>
                  <div className="text-[9px] text-white/60">{'★'.repeat(s.difficulty)}{'☆'.repeat(5 - s.difficulty)}</div>
                </div>
              </button>
            ))}
          </div>
        </div>

        <div className="mt-4 grid gap-2 text-[11px] text-white/70 md:grid-cols-2">
          <div className="rounded-lg bg-black/40 p-3">
            <b className="text-white">Solo / Arcade / Team:</b> WASD or Arrows move · J/Z light · K/X heavy · L/C special (+direction) · U/V/Space Climax · Down+Super MAX Mode · Shift roll · Hold back/I guard · E/O striker tag · Esc pause · M mute
          </div>
          <div className="rounded-lg bg-black/40 p-3">
            <b className="text-white">2P Versus:</b> P1 WASD + F/G/H/R, Shift roll, Q guard, T assist · P2 Arrows + 1/2/3/0, Right-Shift roll, / guard, Enter assist. Touch controls appear on phones.
          </div>
        </div>

        <button onClick={onStart} className="mt-5 w-full rounded-xl bg-gradient-to-r from-amber-400 to-orange-500 py-4 text-xl font-black tracking-[0.2em] text-black shadow-lg transition hover:scale-[1.01] hover:brightness-110">
          ▶ FIGHT — {STAGES[stageIndex].name}
        </button>
      </div>
    </div>
  );
}
