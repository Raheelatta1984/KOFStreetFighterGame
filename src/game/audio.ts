import { StageDef } from './types';

function midiToFreq(midi: number): number {
  return 440 * Math.pow(2, (midi - 69) / 12);
}

class SoundEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private musicGain: GainNode | null = null;
  private sfxGain: GainNode | null = null;
  private noiseBuffer: AudioBuffer | null = null;
  private muted = false;
  private musicTimer: number | null = null;
  private beatStep = 0;
  private currentStage: StageDef | null = null;
  private intense = false;

  public unlock(): void {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return;
      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.musicGain = this.ctx.createGain();
      this.sfxGain = this.ctx.createGain();

      this.masterGain.gain.value = this.muted ? 0 : 0.72;
      this.musicGain.gain.value = 0.24;
      this.sfxGain.gain.value = 0.85;

      this.musicGain.connect(this.masterGain);
      this.sfxGain.connect(this.masterGain);
      this.masterGain.connect(this.ctx.destination);

      // Build reusable white noise buffer
      const bufferSize = this.ctx.sampleRate * 1.2;
      this.noiseBuffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
      const data = this.noiseBuffer.getChannelData(0);
      for (let i = 0; i < bufferSize; i++) {
        data[i] = Math.random() * 2 - 1;
      }
    }

    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
  }

  public isMuted(): boolean {
    return this.muted;
  }

  public toggleMute(): boolean {
    this.muted = !this.muted;
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(this.muted ? 0 : 0.72, this.ctx.currentTime, 0.02);
    }
    return this.muted;
  }

  public setIntense(intense: boolean): void {
    this.intense = intense;
  }

  public startMusic(stage: StageDef): void {
    if (this.currentStage?.id === stage.id && this.musicTimer !== null) return;
    this.stopMusic();
    this.currentStage = stage;
    this.beatStep = 0;

    const stepMs = (60 / stage.musicBpm / 2) * 1000; // eighth notes
    this.musicTimer = window.setInterval(() => {
      if (!this.ctx || !this.musicGain || this.muted || this.ctx.state !== 'running') return;
      this.playMusicStep(stage, this.beatStep);
      this.beatStep = (this.beatStep + 1) % 32;
    }, stepMs);
  }

  public stopMusic(): void {
    if (this.musicTimer !== null) {
      clearInterval(this.musicTimer);
      this.musicTimer = null;
    }
    this.currentStage = null;
  }

  private playMusicStep(stage: StageDef, step: number): void {
    if (!this.ctx || !this.musicGain) return;
    const now = this.ctx.currentTime;
    const root = stage.musicKey;

    const patterns: Record<StageDef['id'], number[]> = {
      'bondi-beach': [0, 0, 7, 5, 3, 3, 7, 10, 0, 0, 7, 12, 10, 7, 5, 3],
      'chinatown-haymarket': [0, 3, 5, 7, 10, 7, 5, 3, 0, 3, 7, 12, 10, 7, 5, 2],
      'darling-harbour': [0, 7, 3, 10, 5, 12, 7, 10, 0, 7, 5, 10, 12, 10, 7, 3],
      'circular-quay': [0, 0, 3, 7, 5, 5, 8, 7, 0, 0, 7, 10, 8, 7, 5, 3],
      'barangaroo-apex': [0, 0, 1, 0, 7, 0, 6, 3, 0, 0, 1, 7, 10, 7, 6, 3],
    };

    const bassLine = patterns[stage.id];
    const barStep = step % 16;

    // Kick drum
    if (step % 4 === 0 || (this.intense && step % 8 === 6)) {
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(145, now);
      osc.frequency.exponentialRampToValueAtTime(36, now + 0.13);
      gain.gain.setValueAtTime(0.45, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.15);
      osc.connect(gain);
      gain.connect(this.musicGain);
      osc.start(now);
      osc.stop(now + 0.16);
    }

    // Snare on 2 and 4
    if (step % 4 === 2 && this.noiseBuffer) {
      const src = this.ctx.createBufferSource();
      src.buffer = this.noiseBuffer;
      const filter = this.ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.value = stage.bossStage ? 2100 : 1700;
      const gain = this.ctx.createGain();
      gain.gain.setValueAtTime(0.18, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.11);
      src.connect(filter);
      filter.connect(gain);
      gain.connect(this.musicGain);
      src.start(now);
      src.stop(now + 0.12);
    }

    // Hi-hat ticks
    if (this.noiseBuffer && (step % 2 === 1 || this.intense)) {
      const src = this.ctx.createBufferSource();
      src.buffer = this.noiseBuffer;
      const filter = this.ctx.createBiquadFilter();
      filter.type = 'highpass';
      filter.frequency.value = 7200;
      const gain = this.ctx.createGain();
      gain.gain.setValueAtTime(step % 2 === 1 ? 0.06 : 0.03, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.045);
      src.connect(filter);
      filter.connect(gain);
      gain.connect(this.musicGain);
      src.start(now);
      src.stop(now + 0.05);
    }

    // Driving synth bass
    const bassNote = root - 12 + bassLine[barStep];
    const bOsc = this.ctx.createOscillator();
    const bFilter = this.ctx.createBiquadFilter();
    const bGain = this.ctx.createGain();
    bOsc.type = stage.bossStage ? 'sawtooth' : 'triangle';
    bOsc.frequency.setValueAtTime(midiToFreq(bassNote), now);
    bFilter.type = 'lowpass';
    bFilter.frequency.setValueAtTime(this.intense ? 820 : 520, now);
    bGain.gain.setValueAtTime(0.24, now);
    bGain.gain.exponentialRampToValueAtTime(0.001, now + 0.19);
    bOsc.connect(bFilter);
    bFilter.connect(bGain);
    bGain.connect(this.musicGain);
    bOsc.start(now);
    bOsc.stop(now + 0.21);

    // Lead arcade synth riff
    const leadPattern =
      stage.id === 'chinatown-haymarket'
        ? [12, -1, 15, 17, 19, -1, 15, 12, 17, -1, 15, 12, 10, -1, 7, -1]
        : stage.bossStage
          ? [12, 12, 13, 12, 19, -1, 18, 15, 12, -1, 13, 15, 19, 22, 18, -1]
          : [12, -1, 15, -1, 19, 17, 15, -1, 12, 15, 17, -1, 19, -1, 15, 12];

    const lOffset = leadPattern[step % 16];
    if (lOffset >= 0 && (step >= 8 || this.intense || step % 2 === 0)) {
      const lOsc = this.ctx.createOscillator();
      const lFilter = this.ctx.createBiquadFilter();
      const lGain = this.ctx.createGain();
      lOsc.type = step >= 16 ? 'square' : 'sawtooth';
      lOsc.frequency.setValueAtTime(midiToFreq(root + lOffset + (this.intense ? 12 : 0)), now);
      lFilter.type = 'lowpass';
      lFilter.frequency.value = stage.id === 'bondi-beach' ? 2200 : 1850;
      lGain.gain.setValueAtTime(0.065, now);
      lGain.gain.exponentialRampToValueAtTime(0.001, now + 0.17);
      lOsc.connect(lFilter);
      lFilter.connect(lGain);
      lGain.connect(this.musicGain);
      lOsc.start(now);
      lOsc.stop(now + 0.18);
    }
  }

  public playWhoosh(heavy = false): void {
    if (!this.ctx || !this.sfxGain || !this.noiseBuffer || this.muted) return;
    const now = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(heavy ? 700 : 1300, now);
    filter.frequency.exponentialRampToValueAtTime(heavy ? 220 : 480, now + 0.12);
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(heavy ? 0.22 : 0.14, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.13);
    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.sfxGain);
    src.start(now);
    src.stop(now + 0.14);
  }

  public playHit(weight: 'light' | 'heavy' | 'special' | 'super' = 'light'): void {
    if (!this.ctx || !this.sfxGain || !this.noiseBuffer || this.muted) return;
    const now = this.ctx.currentTime;

    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = weight === 'super' ? 'sawtooth' : 'triangle';
    const startFreq = weight === 'light' ? 240 : weight === 'heavy' ? 180 : weight === 'special' ? 160 : 130;
    const dur = weight === 'light' ? 0.09 : weight === 'heavy' ? 0.14 : weight === 'special' ? 0.19 : 0.26;
    const vol = weight === 'light' ? 0.34 : weight === 'heavy' ? 0.45 : weight === 'special' ? 0.52 : 0.6;
    osc.frequency.setValueAtTime(startFreq, now);
    osc.frequency.exponentialRampToValueAtTime(38, now + dur);
    gain.gain.setValueAtTime(vol, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + dur + 0.02);
    osc.connect(gain);
    gain.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + dur + 0.03);

    const nSrc = this.ctx.createBufferSource();
    nSrc.buffer = this.noiseBuffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = weight === 'light' ? 1800 : weight === 'heavy' ? 1100 : 950;
    const nGain = this.ctx.createGain();
    nGain.gain.setValueAtTime(vol * 0.55, now);
    nGain.gain.exponentialRampToValueAtTime(0.001, now + dur * 0.8);
    nSrc.connect(filter);
    filter.connect(nGain);
    nGain.connect(this.sfxGain);
    nSrc.start(now);
    nSrc.stop(now + dur);
  }

  public playBlock(): void {
    if (!this.ctx || !this.sfxGain || this.muted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'square';
    osc.frequency.setValueAtTime(520, now);
    osc.frequency.exponentialRampToValueAtTime(190, now + 0.08);
    gain.gain.setValueAtTime(0.24, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.09);
    osc.connect(gain);
    gain.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.1);
  }

  public playParry(): void {
    if (!this.ctx || !this.sfxGain || this.muted) return;
    const now = this.ctx.currentTime;
    [988, 1318, 1975].forEach((freq, i) => {
      if (!this.ctx || !this.sfxGain) return;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, now + i * 0.02);
      gain.gain.setValueAtTime(0.28, now + i * 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.34);
      osc.connect(gain);
      gain.connect(this.sfxGain);
      osc.start(now + i * 0.02);
      osc.stop(now + 0.36);
    });
  }

  public playProjectile(): void {
    if (!this.ctx || !this.sfxGain || this.muted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(640, now);
    osc.frequency.exponentialRampToValueAtTime(180, now + 0.22);
    gain.gain.setValueAtTime(0.22, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.24);
    osc.connect(gain);
    gain.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.25);
  }

  public playSuperFlash(): void {
    if (!this.ctx || !this.sfxGain || this.muted) return;
    const now = this.ctx.currentTime;
    [220, 440, 660, 880].forEach((freq, i) => {
      if (!this.ctx || !this.sfxGain) return;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = i % 2 === 0 ? 'sawtooth' : 'triangle';
      osc.frequency.setValueAtTime(freq, now);
      osc.frequency.exponentialRampToValueAtTime(freq * 1.5, now + 0.42);
      gain.gain.setValueAtTime(0.18, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.48);
      osc.connect(gain);
      gain.connect(this.sfxGain);
      osc.start(now);
      osc.stop(now + 0.5);
    });
  }

  public playMaxBurst(): void {
    if (!this.ctx || !this.sfxGain || this.muted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(120, now);
    osc.frequency.exponentialRampToValueAtTime(760, now + 0.35);
    gain.gain.setValueAtTime(0.32, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.45);
    osc.connect(gain);
    gain.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.48);
  }

  public playKo(): void {
    if (!this.ctx || !this.sfxGain || !this.noiseBuffer || this.muted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(175, now);
    osc.frequency.exponentialRampToValueAtTime(28, now + 0.85);
    gain.gain.setValueAtTime(0.55, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.9);
    osc.connect(gain);
    gain.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.92);

    const nSrc = this.ctx.createBufferSource();
    nSrc.buffer = this.noiseBuffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(1600, now);
    filter.frequency.exponentialRampToValueAtTime(180, now + 0.7);
    const nGain = this.ctx.createGain();
    nGain.gain.setValueAtTime(0.35, now);
    nGain.gain.exponentialRampToValueAtTime(0.001, now + 0.72);
    nSrc.connect(filter);
    filter.connect(nGain);
    nGain.connect(this.sfxGain);
    nSrc.start(now);
    nSrc.stop(now + 0.75);
  }

  public playRoundChime(fightStart = false): void {
    if (!this.ctx || !this.sfxGain || this.muted) return;
    const now = this.ctx.currentTime;
    const notes = fightStart ? [523, 659, 1046] : [392, 523];
    notes.forEach((f, idx) => {
      if (!this.ctx || !this.sfxGain) return;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(f, now + idx * 0.06);
      gain.gain.setValueAtTime(0.24, now + idx * 0.06);
      gain.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.06 + 0.28);
      osc.connect(gain);
      gain.connect(this.sfxGain);
      osc.start(now + idx * 0.06);
      osc.stop(now + idx * 0.06 + 0.3);
    });
  }

  public playUiSelect(): void {
    if (!this.ctx || !this.sfxGain || this.muted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(660, now);
    osc.frequency.exponentialRampToValueAtTime(990, now + 0.06);
    gain.gain.setValueAtTime(0.18, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.09);
    osc.connect(gain);
    gain.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.1);
  }

  public playGuardBreak(): void {
    if (!this.ctx || !this.sfxGain || this.muted) return;
    const now = this.ctx.currentTime;
    [420, 260, 140].forEach((f, i) => {
      if (!this.ctx || !this.sfxGain) return;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(f, now + i * 0.05);
      gain.gain.setValueAtTime(0.32, now + i * 0.05);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.38);
      osc.connect(gain);
      gain.connect(this.sfxGain);
      osc.start(now + i * 0.05);
      osc.stop(now + 0.4);
    });
  }
}

export const soundEngine = new SoundEngine();
