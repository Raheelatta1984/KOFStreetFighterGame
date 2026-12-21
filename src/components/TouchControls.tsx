import { useRef, useState } from 'react';
import type { InputState } from '../game/types';

interface Props {
  onChange: (patch: Partial<InputState>) => void;
  p2Mode?: boolean;
}

export default function TouchControls({ onChange }: Props) {
  const [stick, setStick] = useState({ x: 0, y: 0, active: false });
  const baseRef = useRef<HTMLDivElement>(null);
  const idRef = useRef<number | null>(null);

  const handleMove = (clientX: number, clientY: number) => {
    const el = baseRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    let dx = clientX - cx;
    let dy = clientY - cy;
    const max = rect.width / 2 - 10;
    const len = Math.hypot(dx, dy);
    if (len > max) { dx = (dx / len) * max; dy = (dy / len) * max; }
    setStick({ x: dx, y: dy, active: true });
    onChange({ left: dx < -14, right: dx > 14, up: dy < -18, down: dy > 18 });
  };

  const resetStick = () => {
    setStick({ x: 0, y: 0, active: false });
    onChange({ left: false, right: false, up: false, down: false });
  };

  const btn = (key: keyof InputState, label: string, color: string) => (
    <button
      className={`flex h-14 w-14 items-center justify-center rounded-full border-2 border-white/30 text-[11px] font-black text-white active:scale-95 ${color}`}
      onTouchStart={(e) => { e.preventDefault(); onChange({ [key]: true } as Partial<InputState>); }}
      onTouchEnd={(e) => { e.preventDefault(); onChange({ [key]: false } as Partial<InputState>); }}
      onMouseDown={() => onChange({ [key]: true } as Partial<InputState>)}
      onMouseUp={() => onChange({ [key]: false } as Partial<InputState>)}
      onMouseLeave={() => onChange({ [key]: false } as Partial<InputState>)}
    >
      {label}
    </button>
  );

  return (
    <div className="pointer-events-none absolute inset-x-0 bottom-0 z-20 flex items-end justify-between px-4 pb-4">
      <div
        ref={baseRef}
        className="pointer-events-auto relative h-32 w-32 rounded-full border-2 border-white/25 bg-black/40"
        onTouchStart={(e) => { const t = e.touches[0]; idRef.current = t.identifier; handleMove(t.clientX, t.clientY); }}
        onTouchMove={(e) => { e.preventDefault(); const t = Array.from(e.touches).find((x) => x.identifier === idRef.current) ?? e.touches[0]; handleMove(t.clientX, t.clientY); }}
        onTouchEnd={resetStick}
        onTouchCancel={resetStick}
      >
        <div
          className="absolute h-14 w-14 rounded-full bg-white/30"
          style={{ left: `calc(50% - 28px + ${stick.x}px)`, top: `calc(50% - 28px + ${stick.y}px)` }}
        />
      </div>
      <div className="pointer-events-auto grid grid-cols-3 gap-2">
        {btn('light', 'LIGHT', 'bg-sky-500/70')}
        {btn('heavy', 'HEAVY', 'bg-rose-500/70')}
        {btn('special', 'SPEC', 'bg-violet-500/70')}
        {btn('super', 'MAX', 'bg-amber-500/80')}
        {btn('roll', 'ROLL', 'bg-emerald-500/70')}
        {btn('guard', 'GRD', 'bg-slate-500/70')}
        <div className="col-span-3 flex justify-center">{btn('assist', 'TAG', 'bg-orange-500/70')}</div>
      </div>
    </div>
  );
}
