export function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

export function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

export function formatScore(score: number): string {
  return Math.max(0, Math.floor(score)).toLocaleString('en-US').padStart(7, '0');
}

export function loadHighScore(): number {
  try {
    const raw = window.localStorage.getItem('harbour_kings_xiv_highscore');
    const parsed = raw ? Number(raw) : 0;
    return Number.isFinite(parsed) && parsed > 0 ? Math.floor(parsed) : 0;
  } catch {
    return 0;
  }
}

export function saveHighScore(score: number): void {
  try {
    window.localStorage.setItem('harbour_kings_xiv_highscore', String(Math.max(0, Math.floor(score))));
  } catch {
    // ignore storage errors in restricted contexts
  }
}

export function isTouchCapable(): boolean {
  if (typeof window === 'undefined') return false;
  return (
    'ontouchstart' in window ||
    navigator.maxTouchPoints > 0 ||
    window.matchMedia('(pointer: coarse)').matches ||
    window.innerWidth <= 860
  );
}
