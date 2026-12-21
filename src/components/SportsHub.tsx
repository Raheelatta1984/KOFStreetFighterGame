import { useState } from 'react';

type Sport = { id: string; name: string; icon: string; formats: string; image: string; tint: string; tagline: string };
const sports: Sport[] = [
  { id: 'cricket', name: 'CRICKET WORLD', icon: '🏏', formats: 'IPL · NPL · PSL · BBL · TEST · T20 · T10 · T5', image: '/images/sports/cricket-stadium.jpg', tint: '#e2a83b', tagline: 'Every format. Every over. Your innings.' },
  { id: 'football', name: 'FOOTBALL', icon: '⚽', formats: 'LEAGUE · CUP · PENALTIES · 5-A-SIDE', image: '/images/sports/football-stadium.jpg', tint: '#53d68a', tagline: 'Build the move. Find the net.' },
  { id: 'volleyball', name: 'VOLLEYBALL', icon: '🏐', formats: 'RALLY · SET PLAY · TOURNAMENT', image: '/images/sports/volleyball-arena.jpg', tint: '#65c9f1', tagline: 'Read the block. Own the rally.' },
  { id: 'basketball', name: 'BASKETBALL', icon: '🏀', formats: 'QUICK MATCH · PLAYOFFS · 3-ON-3', image: '/images/sports/basketball-arena.jpg', tint: '#ff9654', tagline: 'Fast breaks. Big finishes.' },
  { id: 'wrestling', name: 'WRESTLING', icon: '🤼', formats: 'EXHIBITION · TITLE NIGHT · GAUNTLET', image: '/images/sports/wrestling-arena.jpg', tint: '#f15b79', tagline: 'Make your entrance. Write your story.' },
  { id: 'mma', name: 'CAGE COMBAT', icon: '🥊', formats: 'STRIKING · GRAPPLING · CHAMPIONSHIP', image: '/images/sports/mma-octagon.jpg', tint: '#ad8bff', tagline: 'Timing, technique, and heart.' },
];
const rosters: Record<string, string[]> = {
 cricket: ['Ari “Jet” Malik', 'Dev Patel', 'Kabir Singh', 'Rohan Das', 'Zara Khan', 'Ishan Rao'], football: ['Kai Mercer', 'Leo Santos', 'Amir Rahman', 'Noah Clarke', 'Rafi Costa', 'Ezra King'], volleyball: ['Mika Tan', 'Sana Ito', 'Luca Bell', 'Nia Okafor', 'Tariq Noor', 'Jules Park'], basketball: ['Jax “Skyline” Cole', 'Milo Grant', 'Trey Banks', 'Avery Cross', 'Zion Reed', 'Rico James'], wrestling: ['The Tempest', 'Iron Harbour', 'Neon Viper', 'Atlas Nova', 'Riot King', 'Velvet Thunder'], mma: ['Maya “Switch” Reyes', 'Kane “Northstar” Ward', 'Tao Chen', 'Jax Mercer', 'Nia Stone', 'Rafi “The Tide” Aziz'],
};
const formats = (s: Sport) => s.formats.split(' · ');
export default function SportsHub({ onFight }: { onFight: () => void }) {
  const [selected, setSelected] = useState(sports[0]);
  const [format, setFormat] = useState(formats(sports[0])[0]);
  const [team, setTeam] = useState(0);
  const [opponent, setOpponent] = useState(3);
  const [score, setScore] = useState<{ a: number; b: number; note: string } | null>(null);
  const select = (s: Sport) => { setSelected(s); setFormat(formats(s)[0]); setScore(null); };
  const play = () => {
    const a = 1 + Math.floor(Math.random() * 4), b = Math.floor(Math.random() * 4);
    const notes: Record<string, string[]> = { cricket: ['Clean cover drive! Boundary!', 'What a delivery — stumps flying!', 'A huge six into the stands!', 'Brilliant running between the wickets.'], football: ['A curling shot finds the top corner!', 'What a last-ditch tackle!', 'The keeper makes a stunning save!', 'A perfect through ball!'], volleyball: ['Monster block at the net!', 'A thunderous cross-court spike!', 'What a diving save!', 'Ace serve — untouched!'], basketball: ['A smooth three from downtown!', 'Huge block at the rim!', 'Fast break, easy bucket!', 'Step-back jumper — nothing but net!'], wrestling: ['A dramatic counter!', 'The crowd is on its feet!', 'A spectacular aerial move!', 'What a comeback!'], mma: ['Sharp combination lands!', 'Beautiful takedown defense!', 'A perfectly timed counter!', 'The corner is fired up!'] };
    setScore({ a, b, note: notes[selected.id][Math.floor(Math.random() * 4)] });
  };
  return <main className="sports-hub">
    <section className="sports-hero"><div className="sports-hero-bg" style={{ backgroundImage: `linear-gradient(90deg,#080d18 3%,rgba(8,13,24,.82) 45%,rgba(8,13,24,.15)),url(${selected.image})` }} />
      <div className="hero-copy"><div className="eyebrow"><i/> THE ARENA · SYDNEY</div><h1>ALL SPORTS.<br/><em>ONE ARENA.</em></h1><p>Choose your game. Pick your format. Make a moment worth replaying.</p><div className="hero-chips"><span>✦ LIVE PLAY</span><span>♫ ORIGINAL ARENA AUDIO</span><span>◉ 60 FPS ACTION</span></div></div>
      <div className="hero-athlete" aria-hidden="true"><div className="athlete-aura"/><div className="athlete-head"/><div className="athlete-body"/><div className="athlete-arm left"/><div className="athlete-arm right"/><div className="athlete-leg left"/><div className="athlete-leg right"/><b>{selected.icon}</b></div>
      <div className="hero-caption"><span>FEATURED EVENT</span><strong>{selected.name}</strong><small>{selected.tagline}</small></div>
    </section>
    <div className="hub-content"><section className="sport-section"><div className="section-heading"><div><span className="eyebrow">PICK YOUR PLAYGROUND</span><h2>THE SPORTS LINEUP</h2></div><span className="season-pill">SEASON 01 <i>●</i> AVAILABLE NOW</span></div>
      <div className="sport-grid">{sports.map((s, i) => <button key={s.id} onClick={() => select(s)} className={`sport-card ${selected.id === s.id ? 'active' : ''}`} style={{ '--tint': s.tint, '--delay': `${i * 70}ms` } as React.CSSProperties}>
        <div className="card-image" style={{ backgroundImage: `linear-gradient(180deg,transparent 8%,rgba(6,10,17,.95) 100%),url(${s.image})` }}><span className="sport-icon">{s.icon}</span><span className="card-index">0{i + 1}</span><span className="play-mark">▶</span></div><div className="card-info"><strong>{s.name}</strong><small>{s.tagline}</small><div className="card-formats">{formats(s).slice(0, 3).join(' · ')}{formats(s).length > 3 ? ' · +' : ''}</div></div></button>)}</div>
    </section>
    <section className="match-console"><div className="console-head"><div><span className="eyebrow">QUICK PLAY · {selected.id.toUpperCase()}</span><h2>SET THE STAGE</h2></div><span className="ready"><i/> READY TO PLAY</span></div>
      <div className="console-grid"><div className="console-side"><label>EVENT FORMAT</label><div className="format-list">{formats(selected).map(f => <button key={f} onClick={() => { setFormat(f); setScore(null); }} className={format === f ? 'chosen' : ''}>{f}</button>)}</div></div>
        <div className="versus-pick"><div className="athlete-pick"><label>HOME SIDE</label><select value={team} onChange={e => setTeam(+e.target.value)}>{rosters[selected.id].map((n, i) => <option value={i} key={n}>{n}</option>)}</select><div className="player-card" style={{ '--tint': selected.tint } as React.CSSProperties}><span>{selected.icon}</span><b>{rosters[selected.id][team]}</b><small>SYDNEY ALL-STARS · #{team + 7}</small></div></div><div className="versus">VS<small>LET'S PLAY</small></div><div className="athlete-pick"><label>CHALLENGER</label><select value={opponent} onChange={e => setOpponent(+e.target.value)}>{rosters[selected.id].map((n, i) => <option value={i} key={n}>{n}</option>)}</select><div className="player-card away" style={{ '--tint': selected.tint } as React.CSSProperties}><span>{selected.icon}</span><b>{rosters[selected.id][opponent]}</b><small>RIVAL CLUB · #{opponent + 11}</small></div></div></div>
        <div className="launch-column">{score ? <div className="scoreboard"><small>{format} · FINAL</small><strong>{score.a} <i>—</i> {score.b}</strong><p>{score.note}</p><button onClick={play}>PLAY AGAIN ↗</button></div> : <><div className="match-note">Choose your lineup, then jump straight into the action.</div><button className="launch-button" onClick={play}>START EVENT <span>↗</span></button><small className="fiction-note">Original fictional roster · arcade-style quick play</small></>}</div></div>
    </section>
    <section className="legacy-card"><div><span className="eyebrow">THE ORIGINAL FIGHTER</span><h2>HARBOUR KINGS XIV</h2><p>Return to the Sydney street-fighting classic. Pick your fighter and take on the city.</p></div><button onClick={onFight}>ENTER THE FIGHT <span>🥊 ↗</span></button></section>
    <footer className="hub-foot">HARBOUR ARENA <span>•</span> ORIGINAL ARCADE ROSTERS <span>•</span> BUILT FOR THE LOVE OF SPORT</footer></div>
  </main>;
}
