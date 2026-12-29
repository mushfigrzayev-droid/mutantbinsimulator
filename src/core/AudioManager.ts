import type { GameSettings } from './SettingsManager';

/**
 * Procedural Web Audio API sound engine.
 * Synthesizes metallic dumpster clangs, rolling caster rumble, lid hinges,
 * chomp intakes, pop ejections, sirens, cat meows, dog barks, rain/wind ambience,
 * and UI clicks without relying on copyrighted audio assets.
 */
export class AudioManager {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private sfxGain: GainNode | null = null;
  private ambienceGain: GainNode | null = null;
  private uiGain: GainNode | null = null;
  private musicGain: GainNode | null = null;

  private rollOsc: OscillatorNode | null = null;
  private rollGain: GainNode | null = null;
  private ambienceNoise: AudioBufferSourceNode | null = null;
  private ambienceFilter: BiquadFilterNode | null = null;

  private volumes = {
    master: 0.75,
    sfx: 0.85,
    ambience: 0.55,
    music: 0.45,
    ui: 0.75,
  };
  private unlocked = false;

  unlock(): void {
    if (this.unlocked) {
      if (this.ctx?.state === 'suspended') {
        void this.ctx.resume();
      }
      return;
    }
    try {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return;
      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.sfxGain = this.ctx.createGain();
      this.ambienceGain = this.ctx.createGain();
      this.musicGain = this.ctx.createGain();
      this.uiGain = this.ctx.createGain();

      this.sfxGain.connect(this.masterGain);
      this.ambienceGain.connect(this.masterGain);
      this.musicGain.connect(this.masterGain);
      this.uiGain.connect(this.masterGain);
      this.masterGain.connect(this.ctx.destination);

      this.applyVolumes();
      this.setupRollingLoop();
      this.setupAmbienceLoop();
      this.unlocked = true;
    } catch {
      // Remain playable even with audio disabled
    }
  }

  applySettings(settings: GameSettings): void {
    this.volumes = { ...settings.volumes };
    this.applyVolumes();
  }

  private applyVolumes(): void {
    if (!this.ctx || !this.masterGain || !this.sfxGain || !this.ambienceGain || !this.musicGain || !this.uiGain) return;
    const now = this.ctx.currentTime;
    this.masterGain.gain.setTargetAtTime(this.volumes.master, now, 0.04);
    this.sfxGain.gain.setTargetAtTime(this.volumes.sfx, now, 0.04);
    this.ambienceGain.gain.setTargetAtTime(this.volumes.ambience, now, 0.04);
    this.musicGain.gain.setTargetAtTime(this.volumes.music, now, 0.04);
    this.uiGain.gain.setTargetAtTime(this.volumes.ui, now, 0.04);
  }

  private setupRollingLoop(): void {
    if (!this.ctx || !this.sfxGain) return;
    const osc = this.ctx.createOscillator();
    const filter = this.ctx.createBiquadFilter();
    const gain = this.ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.value = 46;
    filter.type = 'lowpass';
    filter.frequency.value = 180;
    gain.gain.value = 0.0;
    osc.connect(filter);
    filter.connect(gain);
    gain.connect(this.sfxGain);
    osc.start();
    this.rollOsc = osc;
    this.rollGain = gain;
  }

  private setupAmbienceLoop(): void {
    if (!this.ctx || !this.ambienceGain) return;
    const len = this.ctx.sampleRate * 2;
    const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) {
      data[i] = (Math.random() * 2 - 1) * 0.25;
    }
    const src = this.ctx.createBufferSource();
    src.buffer = buf;
    src.loop = true;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 420;
    filter.Q.value = 0.7;
    const g = this.ctx.createGain();
    g.gain.value = 0.14;
    src.connect(filter);
    filter.connect(g);
    g.connect(this.ambienceGain);
    src.start();
    this.ambienceNoise = src;
    this.ambienceFilter = filter;
  }

  updateRolling(speed: number, grounded: boolean, rainIntensity: number): void {
    if (!this.ctx || !this.rollOsc || !this.rollGain) return;
    const now = this.ctx.currentTime;
    const active = grounded && speed > 0.35;
    const targetGain = active ? Math.min(0.16, speed * 0.014) : 0;
    const targetFreq = 36 + Math.min(16, speed) * 6.5;
    this.rollGain.gain.setTargetAtTime(targetGain, now, 0.06);
    this.rollOsc.frequency.setTargetAtTime(targetFreq, now, 0.06);
    if (this.ambienceFilter) {
      this.ambienceFilter.frequency.setTargetAtTime(380 + rainIntensity * 1200, now, 0.2);
    }
  }

  playMetalImpact(intensity = 0.6): void {
    if (!this.ctx || !this.sfxGain) return;
    const now = this.ctx.currentTime;
    const clamped = Math.max(0.1, Math.min(1.0, intensity));
    const freqs = [180, 293, 445, 670];
    freqs.forEach((f, idx) => {
      if (!this.ctx || !this.sfxGain) return;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = idx % 2 === 0 ? 'triangle' : 'square';
      osc.frequency.setValueAtTime(f * (0.9 + Math.random() * 0.2), now);
      osc.frequency.exponentialRampToValueAtTime(f * 0.55, now + 0.18 + clamped * 0.14);
      gain.gain.setValueAtTime(0.08 * clamped / (idx + 1), now);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.22 + clamped * 0.15);
      osc.connect(gain);
      gain.connect(this.sfxGain);
      osc.start(now);
      osc.stop(now + 0.4);
    });
  }

  playLid(opening: boolean): void {
    if (!this.ctx || !this.sfxGain) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(opening ? 220 : 410, now);
    osc.frequency.exponentialRampToValueAtTime(opening ? 480 : 140, now + 0.12);
    gain.gain.setValueAtTime(0.09, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.14);
    osc.connect(gain);
    gain.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.15);
  }

  playJump(isDouble = false): void {
    if (!this.ctx || !this.sfxGain) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(isDouble ? 280 : 170, now);
    osc.frequency.exponentialRampToValueAtTime(isDouble ? 620 : 410, now + 0.16);
    gain.gain.setValueAtTime(0.15, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
    osc.connect(gain);
    gain.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.19);
  }

  playConsume(): void {
    if (!this.ctx || !this.sfxGain) return;
    const now = this.ctx.currentTime;
    [320, 480, 660].forEach((f, i) => {
      if (!this.ctx || !this.sfxGain) return;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(f, now + i * 0.045);
      gain.gain.setValueAtTime(0.12, now + i * 0.045);
      gain.gain.exponentialRampToValueAtTime(0.001, now + i * 0.045 + 0.11);
      osc.connect(gain);
      gain.connect(this.sfxGain);
      osc.start(now + i * 0.045);
      osc.stop(now + i * 0.045 + 0.12);
    });
  }

  playEject(): void {
    if (!this.ctx || !this.sfxGain) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(520, now);
    osc.frequency.exponentialRampToValueAtTime(140, now + 0.14);
    gain.gain.setValueAtTime(0.14, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.15);
    osc.connect(gain);
    gain.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.16);
  }

  playAlert(): void {
    if (!this.ctx || !this.sfxGain) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'square';
    osc.frequency.setValueAtTime(660, now);
    osc.frequency.setValueAtTime(880, now + 0.12);
    gain.gain.setValueAtTime(0.08, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.28);
    osc.connect(gain);
    gain.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.3);
  }

  playMeow(): void {
    if (!this.ctx || !this.sfxGain) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(620, now);
    osc.frequency.linearRampToValueAtTime(840, now + 0.12);
    osc.frequency.exponentialRampToValueAtTime(500, now + 0.32);
    gain.gain.setValueAtTime(0.11, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.35);
    osc.connect(gain);
    gain.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.36);
  }

  playUIClick(): void {
    if (!this.ctx || !this.uiGain) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(720, now);
    osc.frequency.exponentialRampToValueAtTime(420, now + 0.045);
    gain.gain.setValueAtTime(0.09, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.05);
    osc.connect(gain);
    gain.connect(this.uiGain);
    osc.start(now);
    osc.stop(now + 0.06);
  }

  playFanfare(): void {
    if (!this.ctx || !this.uiGain) return;
    const now = this.ctx.currentTime;
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((n, i) => {
      if (!this.ctx || !this.uiGain) return;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(n, now + i * 0.075);
      gain.gain.setValueAtTime(0.12, now + i * 0.075);
      gain.gain.exponentialRampToValueAtTime(0.001, now + i * 0.075 + 0.25);
      osc.connect(gain);
      gain.connect(this.uiGain);
      osc.start(now + i * 0.075);
      osc.stop(now + i * 0.075 + 0.28);
    });
  }

  dispose(): void {
    try {
      this.rollOsc?.stop();
      this.ambienceNoise?.stop();
      void this.ctx?.close();
    } catch {
      // ignore
    }
  }
}
