import type { StageDef } from './types';

export const STAGES: StageDef[] = [
  {
    id: 'bondi-beach',
    name: 'BONDI BEACH',
    subtitle: 'Sun, surf & street brawl',
    image: '/images/stages/bondi-beach.jpg',
    skyTop: '#0ea5e9', skyMid: '#38bdf8', skyBot: '#fef3c7',
    ground: '#d6b48a', groundDark: '#8a6d4b', accent: '#f59e0b',
    weather: 'clear', wetFloor: false, music: 0, difficulty: 1,
    landmark: 'Bondi Pavilion & surf break',
  },
  {
    id: 'chinatown-haymarket',
    name: 'CHINATOWN HAYMARKET',
    subtitle: 'Neon lanterns & market chaos',
    image: '/images/stages/chinatown-haymarket.jpg',
    skyTop: '#1e1b4b', skyMid: '#4c1d95', skyBot: '#f59e0b',
    ground: '#3f3f46', groundDark: '#18181b', accent: '#f43f5e',
    weather: 'night', wetFloor: true, music: 2, difficulty: 2,
    landmark: 'Haymarket lanterns & Dixon St',
  },
  {
    id: 'darling-harbour',
    name: 'DARLING HARBOUR',
    subtitle: 'Fireworks over the water',
    image: '/images/stages/darling-harbour.jpg',
    skyTop: '#0c4a6e', skyMid: '#0369a1', skyBot: '#fda4af',
    ground: '#334155', groundDark: '#0f172a', accent: '#38bdf8',
    weather: 'dusk', wetFloor: true, music: 4, difficulty: 3,
    landmark: 'Darling Harbour & Pyrmont Bridge',
  },
  {
    id: 'circular-quay',
    name: 'CIRCULAR QUAY',
    subtitle: 'Opera House vs Harbour Bridge',
    image: '/images/stages/circular-quay.jpg',
    skyTop: '#1e3a5f', skyMid: '#2563eb', skyBot: '#fde68a',
    ground: '#475569', groundDark: '#1e293b', accent: '#fbbf24',
    weather: 'clear', wetFloor: false, music: 5, difficulty: 4,
    landmark: 'Sydney Opera House & Harbour Bridge',
  },
  {
    id: 'barangaroo-apex',
    name: 'BARANGAROO APEX',
    subtitle: 'Final boss rooftop duel',
    image: '/images/stages/barangaroo-apex.jpg',
    skyTop: '#111827', skyMid: '#7f1d1d', skyBot: '#f59e0b',
    ground: '#1f2937', groundDark: '#030712', accent: '#ef4444',
    weather: 'storm', wetFloor: true, music: 7, difficulty: 5,
    landmark: 'Barangaroo skyline & Crown tower',
  },
];

export function getStage(index: number): StageDef {
  const i = ((index % STAGES.length) + STAGES.length) % STAGES.length;
  return STAGES[i];
}
