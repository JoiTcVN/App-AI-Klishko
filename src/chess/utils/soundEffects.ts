class RavenSoundEngine {
  private ctx: AudioContext | null = null;
  public enabled = true;
  public volume = 0.55;

  private ensureCtx(): AudioContext | null {
    if (!this.enabled || typeof window === 'undefined') return null;
    try {
      if (!this.ctx) {
        const AudioCtx =
          window.AudioContext ||
          (window as unknown as {webkitAudioContext?: typeof AudioContext}).webkitAudioContext;
        if (!AudioCtx) return null;
        this.ctx = new AudioCtx();
      }
      if (this.ctx.state === 'suspended') {
        void this.ctx.resume();
      }
      return this.ctx;
    } catch {
      return null;
    }
  }

  setConfig(enabled: boolean, volume: number): void {
    this.enabled = enabled;
    this.volume = volume;
  }

  private gainVal(scale = 1): number {
    return Math.max(0.01, Math.min(1, this.volume)) * 0.25 * scale;
  }

  playMove(captured?: boolean, inCheck?: boolean): void {
    if (inCheck) {
      this.playCheck();
      return;
    }
    if (captured) {
      this.playCapture();
      return;
    }
    const ctx = this.ensureCtx();
    if (!ctx) return;
    const now = ctx.currentTime;

    // Carved stone piece thud
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(165, now);
    osc.frequency.exponentialRampToValueAtTime(62, now + 0.085);

    gain.gain.setValueAtTime(this.gainVal(1.1), now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.095);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.1);
  }

  playCapture(): void {
    const ctx = this.ensureCtx();
    if (!ctx) return;
    const now = ctx.currentTime;

    // Metallic blade clash + heavy stone impact
    const impact = ctx.createOscillator();
    const impactGain = ctx.createGain();
    impact.type = 'sawtooth';
    impact.frequency.setValueAtTime(220, now);
    impact.frequency.exponentialRampToValueAtTime(48, now + 0.14);
    impactGain.gain.setValueAtTime(this.gainVal(1.1), now);
    impactGain.gain.exponentialRampToValueAtTime(0.001, now + 0.15);
    impact.connect(impactGain);
    impactGain.connect(ctx.destination);
    impact.start(now);
    impact.stop(now + 0.16);

    const ring = ctx.createOscillator();
    const ringGain = ctx.createGain();
    ring.type = 'sine';
    ring.frequency.setValueAtTime(1320, now);
    ring.frequency.exponentialRampToValueAtTime(680, now + 0.18);
    ringGain.gain.setValueAtTime(this.gainVal(0.45), now);
    ringGain.gain.exponentialRampToValueAtTime(0.001, now + 0.19);
    ring.connect(ringGain);
    ringGain.connect(ctx.destination);
    ring.start(now);
    ring.stop(now + 0.2);
  }

  playCastle(): void {
    this.playMove();
    setTimeout(() => this.playMove(), 95);
  }

  playCheck(): void {
    const ctx = this.ensureCtx();
    if (!ctx) return;
    const now = ctx.currentTime;

    // Tense silver rune resonance
    [523.25, 622.25].forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, now + idx * 0.05);
      gain.gain.setValueAtTime(this.gainVal(0.8), now + idx * 0.05);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.34 + idx * 0.05);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + idx * 0.05);
      osc.stop(now + 0.4 + idx * 0.05);
    });
  }

  playGameStart(): void {
    const ctx = this.ensureCtx();
    if (!ctx) return;
    const now = ctx.currentTime;
    [196, 293.66, 392].forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, now + i * 0.07);
      gain.gain.setValueAtTime(this.gainVal(0.65), now + i * 0.07);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.42 + i * 0.07);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + i * 0.07);
      osc.stop(now + 0.45 + i * 0.07);
    });
  }

  playVictory(): void {
    const ctx = this.ensureCtx();
    if (!ctx) return;
    const now = ctx.currentTime;
    [293.66, 369.99, 440, 587.33].forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, now + i * 0.09);
      gain.gain.setValueAtTime(this.gainVal(0.75), now + i * 0.09);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.65 + i * 0.09);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + i * 0.09);
      osc.stop(now + 0.7 + i * 0.09);
    });
  }

  playDefeat(): void {
    const ctx = this.ensureCtx();
    if (!ctx) return;
    const now = ctx.currentTime;
    [220, 196, 164.81, 130.81].forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(freq, now + i * 0.11);
      gain.gain.setValueAtTime(this.gainVal(0.45), now + i * 0.11);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.55 + i * 0.11);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + i * 0.11);
      osc.stop(now + 0.6 + i * 0.11);
    });
  }

  playDraw(): void {
    const ctx = this.ensureCtx();
    if (!ctx) return;
    const now = ctx.currentTime;
    [261.63, 311.13, 392].forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now + i * 0.08);
      gain.gain.setValueAtTime(this.gainVal(0.6), now + i * 0.08);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.45 + i * 0.08);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + i * 0.08);
      osc.stop(now + 0.5 + i * 0.08);
    });
  }
}

export const chessSound = new RavenSoundEngine();
