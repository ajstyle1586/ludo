const MUTE_STORAGE_KEY = 'ludo3d_muted';

class SoundEngine {
  private ctx: AudioContext | null = null;
  private noiseBuffer: AudioBuffer | null = null;
  private muted: boolean = false;

  constructor() {
    try {
      this.muted = localStorage.getItem(MUTE_STORAGE_KEY) === '1';
    } catch {
      this.muted = false;
    }
  }

  public isMuted(): boolean {
    return this.muted;
  }

  public setMuted(mute: boolean): void {
    this.muted = mute;
    try {
      localStorage.setItem(MUTE_STORAGE_KEY, mute ? '1' : '0');
    } catch {
      // ignore storage errors
    }
  }

  public toggleMute(): boolean {
    this.setMuted(!this.muted);
    return this.muted;
  }

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    if (!this.noiseBuffer && this.ctx) {
      const length = this.ctx.sampleRate * 0.6;
      const buffer = this.ctx.createBuffer(1, length, this.ctx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < length; i++) {
        data[i] = Math.random() * 2 - 1;
      }
      this.noiseBuffer = buffer;
    }
    return this.ctx;
  }

  public unlock(): void {
    this.ensureContext();
  }

  public playClick(): void {
    if (this.muted) return;
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(680, now);
    osc.frequency.exponentialRampToValueAtTime(320, now + 0.045);
    gain.gain.setValueAtTime(0.09, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.055);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.06);
  }

  /** Realistic resin-on-wood dice rattle burst + subtle rolling clicks. */
  public playDiceRattle(): void {
    if (this.muted) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.noiseBuffer) return;
    const now = ctx.currentTime;

    const hits = [0, 0.055, 0.11, 0.175, 0.235, 0.31, 0.39, 0.48];
    hits.forEach((offset, idx) => {
      const t = now + offset + (Math.random() - 0.5) * 0.012;
      const vol = 0.16 * (1 - idx / (hits.length + 3));

      // Short wooden clack oscillator
      const osc = ctx.createOscillator();
      const og = ctx.createGain();
      osc.type = 'triangle';
      const baseFreq = 260 + Math.random() * 190;
      osc.frequency.setValueAtTime(baseFreq, t);
      osc.frequency.exponentialRampToValueAtTime(95 + Math.random() * 35, t + 0.03);
      og.gain.setValueAtTime(vol * 0.6, t);
      og.gain.exponentialRampToValueAtTime(0.001, t + 0.035);
      osc.connect(og);
      og.connect(ctx.destination);
      osc.start(t);
      osc.stop(t + 0.04);

      // Filtered noise transient for acrylic surface click
      const src = ctx.createBufferSource();
      src.buffer = this.noiseBuffer!;
      const filter = ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(1600 + Math.random() * 1200, t);
      filter.Q.setValueAtTime(2.6, t);
      const ng = ctx.createGain();
      ng.gain.setValueAtTime(vol * 0.55, t);
      ng.gain.exponentialRampToValueAtTime(0.001, t + 0.025);
      src.connect(filter);
      filter.connect(ng);
      ng.connect(ctx.destination);
      src.start(t, Math.random() * 0.2, 0.04);
    });
  }

  /** Crisp table-land thud with soft bounce. */
  public playDiceLand(): void {
    if (this.muted) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.noiseBuffer) return;
    const now = ctx.currentTime;

    const triggerThud = (time: number, intensity: number) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(165, time);
      osc.frequency.exponentialRampToValueAtTime(52, time + 0.09);
      gain.gain.setValueAtTime(0.28 * intensity, time);
      gain.gain.exponentialRampToValueAtTime(0.001, time + 0.11);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(time);
      osc.stop(time + 0.12);

      const src = ctx.createBufferSource();
      src.buffer = this.noiseBuffer!;
      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(900, time);
      const ng = ctx.createGain();
      ng.gain.setValueAtTime(0.14 * intensity, time);
      ng.gain.exponentialRampToValueAtTime(0.001, time + 0.04);
      src.connect(filter);
      filter.connect(ng);
      ng.connect(ctx.destination);
      src.start(time, 0, 0.05);
    };

    triggerThud(now, 1.0);
    triggerThud(now + 0.085, 0.42);
  }

  /** Bouncy wooden marimba-like hop per tile step. */
  public playTokenHop(stepIndex = 0): void {
    if (this.muted) return;
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    const osc = ctx.createOscillator();
    const osc2 = ctx.createOscillator();
    const gain = ctx.createGain();

    const pitchScale = Math.pow(1.06, Math.min(stepIndex, 8));
    const f0 = 330 * pitchScale;

    osc.type = 'sine';
    osc.frequency.setValueAtTime(f0 * 0.72, now);
    osc.frequency.exponentialRampToValueAtTime(f0 * 1.12, now + 0.045);
    osc.frequency.exponentialRampToValueAtTime(f0 * 0.85, now + 0.1);

    osc2.type = 'triangle';
    osc2.frequency.setValueAtTime(f0 * 1.5, now);
    osc2.frequency.exponentialRampToValueAtTime(f0 * 0.9, now + 0.06);

    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.17, now + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.115);

    const g2 = ctx.createGain();
    g2.gain.setValueAtTime(0.06, now);
    g2.gain.exponentialRampToValueAtTime(0.001, now + 0.06);

    osc.connect(gain);
    osc2.connect(g2);
    g2.connect(gain);
    gain.connect(ctx.destination);

    osc.start(now);
    osc2.start(now);
    osc.stop(now + 0.12);
    osc2.stop(now + 0.07);
  }

  /** Dramatic capture / cut smash sound. */
  public playCaptureSmash(): void {
    if (this.muted) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.noiseBuffer) return;
    const now = ctx.currentTime;

    // Punchy sub drop
    const sub = ctx.createOscillator();
    const sg = ctx.createGain();
    sub.type = 'sawtooth';
    sub.frequency.setValueAtTime(190, now);
    sub.frequency.exponentialRampToValueAtTime(38, now + 0.28);
    const lpf = ctx.createBiquadFilter();
    lpf.type = 'lowpass';
    lpf.frequency.setValueAtTime(520, now);
    sg.gain.setValueAtTime(0.32, now);
    sg.gain.exponentialRampToValueAtTime(0.001, now + 0.3);
    sub.connect(lpf);
    lpf.connect(sg);
    sg.connect(ctx.destination);
    sub.start(now);
    sub.stop(now + 0.32);

    // Ceramic smash crackle
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const bpf = ctx.createBiquadFilter();
    bpf.type = 'bandpass';
    bpf.frequency.setValueAtTime(2200, now);
    bpf.Q.setValueAtTime(1.1, now);
    const ng = ctx.createGain();
    ng.gain.setValueAtTime(0.26, now);
    ng.gain.exponentialRampToValueAtTime(0.001, now + 0.22);
    src.connect(bpf);
    bpf.connect(ng);
    ng.connect(ctx.destination);
    src.start(now, 0, 0.25);

    // Dramatic descending zing
    const zing = ctx.createOscillator();
    const zg = ctx.createGain();
    zing.type = 'triangle';
    zing.frequency.setValueAtTime(920, now + 0.02);
    zing.frequency.exponentialRampToValueAtTime(210, now + 0.26);
    zg.gain.setValueAtTime(0.14, now + 0.02);
    zg.gain.exponentialRampToValueAtTime(0.001, now + 0.28);
    zing.connect(zg);
    zg.connect(ctx.destination);
    zing.start(now + 0.02);
    zing.stop(now + 0.3);
  }

  /** Bright chime when landing on a star safe zone. */
  public playStarChime(): void {
    if (this.muted) return;
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const notes = [880, 1174.66, 1567.98];
    notes.forEach((freq, i) => {
      const t = now + i * 0.055;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, t);
      gain.gain.setValueAtTime(0.001, t);
      gain.gain.linearRampToValueAtTime(0.11, t + 0.012);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.38);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(t);
      osc.stop(t + 0.4);
    });
  }

  /** Radiant triad chime when a token reaches the center finish Home. */
  public playHomeChime(): void {
    if (this.muted) return;
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((freq, i) => {
      const t = now + i * 0.07;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, t);
      gain.gain.setValueAtTime(0.001, t);
      gain.gain.linearRampToValueAtTime(0.16, t + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.55);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(t);
      osc.stop(t + 0.58);
    });
  }

  /** Royal victory fanfare. */
  public playWinFanfare(): void {
    if (this.muted) return;
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    const seq: Array<[number, number, number]> = [
      [523.25, 0.0, 0.16],
      [659.25, 0.13, 0.16],
      [783.99, 0.26, 0.16],
      [1046.5, 0.40, 0.55],
      [783.99, 0.62, 0.16],
      [1046.5, 0.78, 0.9],
      [1318.5, 0.78, 0.9],
      [1567.98, 0.78, 0.9],
    ];

    seq.forEach(([freq, delay, dur]) => {
      const t = now + delay;
      const osc = ctx.createOscillator();
      const osc2 = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc2.type = 'sine';
      osc.frequency.setValueAtTime(freq, t);
      osc2.frequency.setValueAtTime(freq * 2, t);
      gain.gain.setValueAtTime(0.001, t);
      gain.gain.linearRampToValueAtTime(0.12, t + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, t + dur);
      const g2 = ctx.createGain();
      g2.gain.setValueAtTime(0.035, t);
      g2.gain.exponentialRampToValueAtTime(0.001, t + dur * 0.7);
      osc.connect(gain);
      osc2.connect(g2);
      g2.connect(gain);
      gain.connect(ctx.destination);
      osc.start(t);
      osc2.start(t);
      osc.stop(t + dur + 0.04);
      osc2.stop(t + dur + 0.04);
    });
  }

  /** Subtle warning buzz for three consecutive sixes / no moves. */
  public playPassTurn(): void {
    if (this.muted) return;
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(290, now);
    osc.frequency.exponentialRampToValueAtTime(195, now + 0.16);
    gain.gain.setValueAtTime(0.09, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.2);
  }

  /**
   * Short, punchy cinematic AX STUDIO intro sound.
   * Plays `public/studio_intro.mp3` if present; otherwise falls back seamlessly
   * to a synthesized Web Audio API sub-bass whoosh + metallic harmonic chime.
   * Returns 'played', 'blocked' (autoplay policy), or 'muted'.
   */
  public async playStudioIntro(forceSynthAfterGesture = false): Promise<'played' | 'blocked' | 'muted'> {
    if (this.muted) return 'muted';

    // 1) Try custom studio_intro.mp3 only when a real audio file is served
    if (!forceSynthAfterGesture && typeof window !== 'undefined' && typeof fetch === 'function') {
      try {
        const res = await fetch('./studio_intro.mp3', { method: 'HEAD' });
        const contentType = res.headers.get('content-type') ?? '';
        if (res.ok && contentType.startsWith('audio/')) {
          const audio = new Audio('./studio_intro.mp3');
          audio.volume = 0.85;
          await audio.play();
          return 'played';
        }
      } catch (err) {
        // If browser strictly blocked autoplay on an actual audio file, surface 'blocked'
        if (err instanceof DOMException && err.name === 'NotAllowedError') {
          return 'blocked';
        }
        // Otherwise missing MP3 -> fall back to procedural Web Audio synth
      }
    }

    // 2) Synthesized cinematic bass whoosh + metallic silver shimmer chime
    const ctx = this.ensureContext();
    if (!ctx || !this.noiseBuffer) return 'blocked';

    if (ctx.state === 'suspended') {
      try {
        await ctx.resume();
      } catch {
        return 'blocked';
      }
    }
    if ((ctx.state as AudioContextState) !== 'running') {
      return 'blocked';
    }

    const now = ctx.currentTime;

    // Deep sub-bass cinematic riser -> punchy hit
    const sub = ctx.createOscillator();
    const subGain = ctx.createGain();
    sub.type = 'sine';
    sub.frequency.setValueAtTime(38, now);
    sub.frequency.exponentialRampToValueAtTime(86, now + 0.55);
    sub.frequency.exponentialRampToValueAtTime(42, now + 1.9);
    subGain.gain.setValueAtTime(0.001, now);
    subGain.gain.linearRampToValueAtTime(0.32, now + 0.52);
    subGain.gain.exponentialRampToValueAtTime(0.001, now + 2.25);
    sub.connect(subGain);
    subGain.connect(ctx.destination);
    sub.start(now);
    sub.stop(now + 2.3);

    // Filtered air whoosh sweeping across the stereo spectrum
    const whoosh = ctx.createBufferSource();
    whoosh.buffer = this.noiseBuffer;
    whoosh.loop = true;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(180, now);
    filter.frequency.exponentialRampToValueAtTime(2600, now + 0.62);
    filter.frequency.exponentialRampToValueAtTime(420, now + 1.5);
    filter.Q.setValueAtTime(2.0, now);
    const wg = ctx.createGain();
    wg.gain.setValueAtTime(0.001, now);
    wg.gain.linearRampToValueAtTime(0.16, now + 0.55);
    wg.gain.exponentialRampToValueAtTime(0.001, now + 1.55);
    whoosh.connect(filter);
    filter.connect(wg);
    wg.connect(ctx.destination);
    whoosh.start(now);
    whoosh.stop(now + 1.6);

    // Crisp metallic studio chord shimmer on impact (0.58s)
    const impact = now + 0.58;
    const freqs = [220, 329.63, 440, 659.25, 880];
    freqs.forEach((f, i) => {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = i % 2 === 0 ? 'triangle' : 'sine';
      osc.frequency.setValueAtTime(f, impact + i * 0.028);
      g.gain.setValueAtTime(0.001, impact + i * 0.028);
      g.gain.linearRampToValueAtTime(0.08 / (i * 0.35 + 1), impact + i * 0.028 + 0.04);
      g.gain.exponentialRampToValueAtTime(0.001, impact + 1.85);
      osc.connect(g);
      g.connect(ctx.destination);
      osc.start(impact + i * 0.028);
      osc.stop(impact + 1.9);
    });

    return 'played';
  }
}

export const soundEngine = new SoundEngine();
