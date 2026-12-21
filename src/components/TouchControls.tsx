import React, { useRef, useState } from 'react';
import { InputState } from '../game/types';

interface TouchControlsProps {
  visible: boolean;
  onUpdate: (partial: Partial<InputState>) => void;
  showTag: boolean;
}

export const TouchControls: React.FC<TouchControlsProps> = ({ visible, onUpdate, showTag }) => {
  const stickRef = useRef<HTMLDivElement | null>(null);
  const stickPointerId = useRef<number | null>(null);
  const [knob, setKnob] = useState({ x: 0, y: 0 });
  const [activeBtns, setActiveBtns] = useState<Record<string, boolean>>({});

  if (!visible) return null;

  const updateStick = (clientX: number, clientY: number) => {
    const el = stickRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const cx = rect.left + rect.width * 0.5;
    const cy = rect.top + rect.height * 0.5;
    const maxR = rect.width * 0.36;
    let dx = clientX - cx;
    let dy = clientY - cy;
    const dist = Math.hypot(dx, dy);
    if (dist > maxR) {
      dx = (dx / dist) * maxR;
      dy = (dy / dist) * maxR;
    }
    setKnob({ x: dx, y: dy });
    const dead = maxR * 0.28;
    onUpdate({
      left: dx < -dead,
      right: dx > dead,
      up: dy < -dead * 1.15,
      down: dy > dead,
    });
  };

  const resetStick = () => {
    stickPointerId.current = null;
    setKnob({ x: 0, y: 0 });
    onUpdate({ left: false, right: false, up: false, down: false });
  };

  const bindBtn = (key: keyof InputState) => ({
    onPointerDown: (e: React.PointerEvent) => {
      e.preventDefault();
      (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
      setActiveBtns((prev) => ({ ...prev, [key]: true }));
      onUpdate({ [key]: true });
    },
    onPointerUp: (e: React.PointerEvent) => {
      e.preventDefault();
      setActiveBtns((prev) => ({ ...prev, [key]: false }));
      onUpdate({ [key]: false });
    },
    onPointerCancel: () => {
      setActiveBtns((prev) => ({ ...prev, [key]: false }));
      onUpdate({ [key]: false });
    },
  });

  const btnCls = (key: string, color: string, size = 'w-13 h-13 sm:w-15 sm:h-15') =>
    `${size} rounded-full border-2 flex items-center justify-center font-arcade italic font-black text-xs sm:text-sm tracking-wider uppercase shadow-lg select-none touch-none transition-transform ${
      activeBtns[key] ? 'scale-90 brightness-125' : 'opacity-85'
    } ${color}`;

  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-0 z-30 flex items-end justify-between px-4 pb-5 sm:px-8 sm:pb-6">
      {/* Left: Virtual Arcade Stick */}
      <div
        ref={stickRef}
        onPointerDown={(e) => {
          e.preventDefault();
          stickPointerId.current = e.pointerId;
          e.currentTarget.setPointerCapture(e.pointerId);
          updateStick(e.clientX, e.clientY);
        }}
        onPointerMove={(e) => {
          if (stickPointerId.current === e.pointerId) {
            updateStick(e.clientX, e.clientY);
          }
        }}
        onPointerUp={(e) => {
          if (stickPointerId.current === e.pointerId) resetStick();
        }}
        onPointerCancel={resetStick}
        className="pointer-events-auto relative w-32 h-32 sm:w-36 sm:h-36 rounded-full bg-slate-950/55 border-2 border-white/30 backdrop-blur-sm flex items-center justify-center touch-none shadow-2xl"
      >
        <div className="absolute inset-3 rounded-full border border-white/15" />
        <div
          className="w-13 h-13 sm:w-14 sm:h-14 rounded-full bg-gradient-to-br from-amber-300 to-rose-500 border-2 border-white/85 shadow-[0_4px_16px_rgba(251,191,36,0.5)]"
          style={{ transform: `translate(${knob.x}px, ${knob.y}px)` }}
        />
      </div>

      {/* Right: Arcade Action Buttons */}
      <div className="pointer-events-auto flex flex-col items-end gap-2 touch-none">
        <div className="flex items-center gap-2">
          <button type="button" {...bindBtn('recharge')} className={btnCls('recharge', 'bg-cyan-700/90 border-cyan-200 text-white', 'w-14 h-10 sm:w-16 sm:h-11 rounded-xl')}>CHARGE</button>
          <button type="button" {...bindBtn('power')} className={btnCls('power', 'bg-fuchsia-600/90 border-fuchsia-200 text-white', 'w-14 h-10 sm:w-16 sm:h-11 rounded-xl')}>POWER</button>
        </div>
        <div className="flex items-center gap-2">
          {showTag && (
            <button
              type="button"
              {...bindBtn('assist')}
              className={btnCls('assist', 'bg-emerald-600/80 border-emerald-200 text-white', 'w-11 h-11 sm:w-12 sm:h-12')}
            >
              TAG
            </button>
          )}
          <button
            type="button"
            {...bindBtn('roll')}
            className={btnCls('roll', 'bg-indigo-600/80 border-indigo-200 text-white', 'w-11 h-11 sm:w-12 sm:h-12')}
          >
            ROLL
          </button>
          <button
            type="button"
            {...bindBtn('guard')}
            className={btnCls('guard', 'bg-sky-600/80 border-sky-200 text-white', 'w-11 h-11 sm:w-12 sm:h-12')}
          >
            GRD
          </button>
        </div>

        <div className="flex items-end gap-2">
          <button
            type="button"
            {...bindBtn('light')}
            className={btnCls('light', 'bg-slate-800/85 border-cyan-300 text-cyan-200')}
          >
            L
          </button>
          <button
            type="button"
            {...bindBtn('heavy')}
            className={btnCls('heavy', 'bg-amber-600/85 border-amber-200 text-white')}
          >
            H
          </button>
          <button
            type="button"
            {...bindBtn('special')}
            className={btnCls('special', 'bg-rose-600/85 border-rose-200 text-white')}
          >
            SP
          </button>
          <button
            type="button"
            {...bindBtn('max')}
            className={btnCls('max', 'bg-gradient-to-br from-amber-300 to-rose-600 border-white text-slate-950', 'w-14 h-14 sm:w-16 sm:h-16')}
          >
            MAX
          </button>
        </div>
      </div>
    </div>
  );
};
