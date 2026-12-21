// Procedural Web Audio synthesizer — no audio files required.

export class GameAudio {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private musicGain: GainNode | null = null;
  private sfxGain: GainNode | null = null;
  private musicTimer: number | null = null;
  private step = 0;
  private muted = false;
  private musicOn = false;
  private root = 0;

  ensure() {
    if (!this.ctx) {
      const AC = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      this.ctx = new AC();
      this.master = this.ctx.createGain();
      this.master.gain.value = this.muted ? 0 : 0.9;
      this.master.connect(this.ctx.destination);
      this.musicGain = this.ctx.createGain();
      this.musicGain.gain.value = 0.32;
      this.musicGain.connect(this.master);
      this.sfxGain = this.ctx.createGain();
      this.sfxGain.gain.value = 0.9;
      this.sfxGain.connect(this.master);
    }
    if (this.ctx.state === 'suspended') void this.ctx.resume();
  }

  setMuted(m: boolean) {
    this.muted = m;
    if (this.master && this.ctx) {
      this.master.gain.setValueAtTime(m ? 0 : 0.9, this.ctx.currentTime);
    }
  }
  isMuted() { return this.muted; }

  private osc(type: OscillatorType, freq: number, dur: number, vol: number, dest?: AudioNode, slideTo?: number, delay = 0) {
    if (!this.ctx || !this.sfxGain) return;
    const t0 = this.ctx.currentTime + delay;
    const o = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    o.type = type;
    o.frequency.setValueAtTime(freq, t0);
    if (slideTo) o.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t0 + dur);
    g.gain.setValueAtTime(vol, t0);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    o.connect(g);
    g.connect(dest ?? this.sfxGain);
    o.start(t0);
    o.stop(t0 + dur + 0.02);
  }

  private noise(dur: number, vol: number, filterFreq: number, delay = 0) {
    if (!this.ctx || !this.sfxGain) return;
    const t0 = this.ctx.currentTime + delay;
    const len = Math.max(1, Math.floor(this.ctx.sampleRate * dur));
    const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = this.ctx.createBufferSource();
    src.buffer = buf;
    const f = this.ctx.createBiquadFilter();
    f.type = 'lowpass';
    f.frequency.value = filterFreq;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(vol, t0);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    src.connect(f);
    f.connect(g);
    g.connect(this.sfxGain);
    src.start(t0);
  }

  punch() { this.osc('square', 180, 0.09, 0.35, undefined, 60); this.noise(0.07, 0.3, 1200); }
  heavy() { this.osc('square', 120, 0.14, 0.5, undefined, 40); this.noise(0.12, 0.45, 800); }
  block() { this.osc('triangle', 600, 0.08, 0.25, undefined, 300); this.noise(0.05, 0.15, 2500); }
  parry() { this.osc('sine', 1200, 0.12, 0.3, undefined, 2400); this.osc('sine', 1800, 0.1, 0.2, undefined, 900, 0.03); }
  jump() { this.osc('sine', 300, 0.12, 0.12, undefined, 600); }
  roll() { this.noise(0.18, 0.2, 600); }
  fireball() { this.osc('sawtooth', 400, 0.25, 0.2, undefined, 900); }
  superHit() { this.osc('sawtooth', 80, 0.4, 0.6, undefined, 30); this.noise(0.35, 0.5, 500); }
  ko() { this.osc('sawtooth', 200, 0.8, 0.6, undefined, 30); this.noise(0.6, 0.5, 400); }
  round() { this.osc('square', 440, 0.12, 0.25); this.osc('square', 660, 0.12, 0.25, undefined, undefined, 0.12); }
  fight() { this.osc('square', 880, 0.2, 0.3); this.osc('square', 1320, 0.25, 0.3, undefined, undefined, 0.1); }
  ui() { this.osc('sine', 800, 0.06, 0.15); }
  select() { this.osc('sine', 600, 0.08, 0.2); this.osc('sine', 900, 0.1, 0.2, undefined, undefined, 0.06); }
  maxMode() { this.osc('sawtooth', 200, 0.3, 0.3, undefined, 800); this.osc('sine', 400, 0.3, 0.25, undefined, 1200, 0.05); }
  tag() { this.osc('triangle', 500, 0.1, 0.25, undefined, 1000); }

  startMusic(stageIndex: number) {
    this.ensure();
    this.stopMusic();
    this.musicOn = true;
    this.root = [110, 98, 130.81, 110, 87.31, 98, 110, 82.41][stageIndex % 8];
    this.step = 0;
    const tick = () => {
      if (!this.musicOn || !this.ctx || !this.musicGain) return;
      const s = this.step % 32;
      const bassNotes = [0, 0, 7, 0, 0, 5, 0, 7, 0, 0, 7, 0, 10, 7, 5, 3];
      const bass = this.root * Math.pow(2, bassNotes[s % 16] / 12);
      const leadScale = [0, 3, 5, 7, 10, 12, 15, 12];
      const lead = this.root * 2 * Math.pow(2, leadScale[(s * 3) % leadScale.length] / 12);
      if (s % 2 === 0) this.osc('triangle', bass, 0.22, 0.5, this.musicGain);
      if (s % 4 === 2) this.osc('square', lead, 0.14, 0.08, this.musicGain);
      if (s % 8 === 4) this.noise(0.05, 0.06, 6000);
      if (s % 4 === 0) this.osc('sine', 150, 0.08, 0.4, this.musicGain, 50);
      this.step++;
    };
    tick();
    this.musicTimer = window.setInterval(tick, 150);
  }

  stopMusic() {
    this.musicOn = false;
    if (this.musicTimer !== null) {
      clearInterval(this.musicTimer);
      this.musicTimer = null;
    }
  }
}

export const audio = new GameAudio();
