class GameAudio {
  private ctx: AudioContext | null = null;
  private enabled = true;

  public setEnabled(val: boolean): void {
    this.enabled = val;
  }

  public isEnabled(): boolean {
    return this.enabled;
  }

  public unlock(): void {
    if (typeof window === 'undefined') return;
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (AudioCtx) {
        this.ctx = new AudioCtx();
      }
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
  }

  private playTone(
    freqStart: number,
    freqEnd: number,
    duration: number,
    type: OscillatorType = 'sine',
    gainLevel = 0.08
  ): void {
    if (!this.enabled) return;
    if (!this.ctx) this.unlock();
    if (!this.ctx) return;

    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();

    osc.type = type;
    osc.frequency.setValueAtTime(freqStart, now);
    if (freqEnd !== freqStart) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(40, freqEnd), now + duration);
    }

    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(gainLevel, now + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);

    osc.connect(gain);
    gain.connect(this.ctx.destination);

    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  public jump(): void {
    this.playTone(270, 510, 0.11, 'triangle', 0.09);
  }

  public spring(): void {
    this.playTone(320, 960, 0.22, 'sine', 0.11);
    setTimeout(() => this.playTone(640, 1280, 0.14, 'triangle', 0.06), 60);
  }

  public crack(): void {
    this.playTone(200, 75, 0.12, 'sawtooth', 0.05);
  }

  public star(combo = 1): void {
    const pitchBoost = Math.min(combo * 55, 440);
    this.playTone(560 + pitchBoost, 780 + pitchBoost, 0.12, 'sine', 0.08);
    setTimeout(() => this.playTone(840 + pitchBoost, 1120 + pitchBoost, 0.14, 'triangle', 0.06), 55);
  }

  public tapHit(streak = 1): void {
    const boost = Math.min(streak * 30, 300);
    this.playTone(520 + boost, 760 + boost, 0.09, 'triangle', 0.08);
  }

  public tapMiss(): void {
    this.playTone(190, 115, 0.13, 'sawtooth', 0.05);
  }

  public gameOver(): void {
    this.playTone(392, 330, 0.18, 'sine', 0.08);
    setTimeout(() => this.playTone(330, 240, 0.26, 'sine', 0.08), 140);
  }

  public click(): void {
    this.playTone(480, 540, 0.05, 'sine', 0.05);
  }
}

export const gameAudio = new GameAudio();

export function triggerHaptic(ms = 12): void {
  if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
    try {
      navigator.vibrate(ms);
    } catch {
      // Ignore unsupported vibration environments
    }
  }
}
