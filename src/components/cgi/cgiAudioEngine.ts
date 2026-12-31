import type { CgiSnapKind, CgiSoundTheme } from "./cgiTypes";
export type { CgiSnapKind, CgiSoundTheme };

/**
 * Pure Web Audio API procedural synthesizer for 3D CGI Assembly Studio.
 * Adapts continuously to environment sound themes:
 * - highway: aerodynamic wind & tire-roll hum + pneumatic clunks + spark sizzle
 * - studio: silky low studio room hum + crisp precision metallic clicks/chimes
 * - construction: open-air breeze + heavy hydraulic locks & structural thuds
 * - cyber: futuristic sub-drone + resonant synth lock blips
 */
export class CgiAudioEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private destinationNode: MediaStreamAudioDestinationNode | null = null;

  // Continuous ambient bed nodes
  private windSource: AudioBufferSourceNode | null = null;
  private windFilter: BiquadFilterNode | null = null;
  private windGain: GainNode | null = null;
  private tireOsc: OscillatorNode | null = null;
  private tireSubOsc: OscillatorNode | null = null;
  private tireGain: GainNode | null = null;
  private tireFilter: BiquadFilterNode | null = null;

  private noiseBuffer: AudioBuffer | null = null;

  private muted = false;
  private volume = 0.72;
  private theme: CgiSoundTheme = "highway";
  private initialized = false;
  private disposed = false;

  public isInitialized(): boolean {
    return this.initialized;
  }

  public setSoundTheme(theme: CgiSoundTheme): void {
    this.theme = theme;
  }

  public init(): boolean {
    if (this.initialized || this.disposed) return this.initialized;
    if (typeof window === "undefined") return false;

    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext })
        .webkitAudioContext;
    if (!AudioCtx) return false;

    try {
      const ctx = new AudioCtx();
      this.ctx = ctx;

      const masterGain = ctx.createGain();
      masterGain.gain.value = this.muted ? 0 : this.volume;
      this.masterGain = masterGain;

      masterGain.connect(ctx.destination);

      if (typeof ctx.createMediaStreamDestination === "function") {
        const dest = ctx.createMediaStreamDestination();
        masterGain.connect(dest);
        this.destinationNode = dest;
      }

      const sampleRate = ctx.sampleRate;
      const length = sampleRate * 2;
      const buffer = ctx.createBuffer(1, length, sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < length; i++) {
        data[i] = Math.random() * 2 - 1;
      }
      this.noiseBuffer = buffer;

      this.startContinuousBeds();
      this.initialized = true;
      return true;
    } catch {
      return false;
    }
  }

  private startContinuousBeds(): void {
    const ctx = this.ctx;
    const masterGain = this.masterGain;
    const noiseBuffer = this.noiseBuffer;
    if (!ctx || !masterGain || !noiseBuffer) return;

    const windSource = ctx.createBufferSource();
    windSource.buffer = noiseBuffer;
    windSource.loop = true;

    const windFilter = ctx.createBiquadFilter();
    windFilter.type = "bandpass";
    windFilter.frequency.value = 320;
    windFilter.Q.value = 0.85;

    const windGain = ctx.createGain();
    windGain.gain.value = 0.0;

    windSource.connect(windFilter);
    windFilter.connect(windGain);
    windGain.connect(masterGain);
    windSource.start();

    this.windSource = windSource;
    this.windFilter = windFilter;
    this.windGain = windGain;

    const tireFilter = ctx.createBiquadFilter();
    tireFilter.type = "lowpass";
    tireFilter.frequency.value = 180;
    tireFilter.Q.value = 1.4;

    const tireGain = ctx.createGain();
    tireGain.gain.value = 0.0;

    const tireOsc = ctx.createOscillator();
    tireOsc.type = "sawtooth";
    tireOsc.frequency.value = 54;

    const tireSubOsc = ctx.createOscillator();
    tireSubOsc.type = "triangle";
    tireSubOsc.frequency.value = 27;

    tireOsc.connect(tireFilter);
    tireSubOsc.connect(tireFilter);
    tireFilter.connect(tireGain);
    tireGain.connect(masterGain);

    tireOsc.start();
    tireSubOsc.start();

    this.tireOsc = tireOsc;
    this.tireSubOsc = tireSubOsc;
    this.tireFilter = tireFilter;
    this.tireGain = tireGain;
  }

  public async resume(): Promise<void> {
    if (!this.initialized) {
      this.init();
    }
    if (this.ctx && this.ctx.state === "suspended") {
      try {
        await this.ctx.resume();
      } catch {
        // Ignore browser autoplay rejection until next gesture
      }
    }
  }

  public setMuted(muted: boolean): void {
    this.muted = muted;
    if (this.ctx && this.masterGain) {
      const now = this.ctx.currentTime;
      this.masterGain.gain.setTargetAtTime(
        muted ? 0 : this.volume,
        now,
        0.04
      );
    }
  }

  public setVolume(volume: number): void {
    this.volume = Math.max(0, Math.min(1, volume));
    if (this.ctx && this.masterGain && !this.muted) {
      this.masterGain.gain.setTargetAtTime(
        this.volume,
        this.ctx.currentTime,
        0.04
      );
    }
  }

  public updateContinuous(speedFactor: number, isPlaying: boolean): void {
    if (!this.ctx || !this.windGain || !this.tireGain) return;
    const now = this.ctx.currentTime;
    const active = isPlaying && !this.muted ? Math.max(0, Math.min(1.5, speedFactor)) : 0;

    if (this.theme === "studio") {
      // Silky quiet luxury showroom ambient hum
      if (this.windFilter) {
        this.windFilter.frequency.setTargetAtTime(160 + active * 90, now, 0.2);
      }
      this.windGain.gain.setTargetAtTime(active * 0.018, now, 0.2);
      if (this.tireOsc && this.tireSubOsc && this.tireFilter) {
        this.tireOsc.frequency.setTargetAtTime(65.4, now, 0.25); // warm low C2
        this.tireSubOsc.frequency.setTargetAtTime(32.7, now, 0.25);
        this.tireFilter.frequency.setTargetAtTime(95 + active * 40, now, 0.25);
      }
      this.tireGain.gain.setTargetAtTime(active * 0.028, now, 0.2);
      return;
    }

    if (this.theme === "construction") {
      // Open-air architectural breeze + subtle diesel site rumble
      if (this.windFilter) {
        this.windFilter.frequency.setTargetAtTime(240 + active * 190, now, 0.18);
      }
      this.windGain.gain.setTargetAtTime(active * 0.042, now, 0.18);
      if (this.tireOsc && this.tireSubOsc && this.tireFilter) {
        this.tireOsc.frequency.setTargetAtTime(42 + active * 10, now, 0.18);
        this.tireSubOsc.frequency.setTargetAtTime(21 + active * 5, now, 0.18);
        this.tireFilter.frequency.setTargetAtTime(100 + active * 50, now, 0.18);
      }
      this.tireGain.gain.setTargetAtTime(active * 0.036, now, 0.18);
      return;
    }

    if (this.theme === "cyber") {
      // Hovering futuristic turbine hum + cyber grid sub-drone
      if (this.windFilter) {
        this.windFilter.frequency.setTargetAtTime(520 + active * 480, now, 0.14);
      }
      this.windGain.gain.setTargetAtTime(active * 0.035, now, 0.14);
      if (this.tireOsc && this.tireSubOsc && this.tireFilter) {
        this.tireOsc.frequency.setTargetAtTime(55 + active * 68, now, 0.15);
        this.tireSubOsc.frequency.setTargetAtTime(27.5 + active * 34, now, 0.15);
        this.tireFilter.frequency.setTargetAtTime(190 + active * 260, now, 0.15);
      }
      this.tireGain.gain.setTargetAtTime(active * 0.048, now, 0.15);
      return;
    }

    // Default: highway wind + tire-roll hum
    if (this.windFilter) {
      const freq = 220 + active * 580;
      this.windFilter.frequency.setTargetAtTime(freq, now, 0.12);
    }
    this.windGain.gain.setTargetAtTime(active * 0.085, now, 0.12);

    if (this.tireOsc && this.tireSubOsc && this.tireFilter) {
      this.tireOsc.frequency.setTargetAtTime(46 + active * 42, now, 0.12);
      this.tireSubOsc.frequency.setTargetAtTime(23 + active * 21, now, 0.12);
      this.tireFilter.frequency.setTargetAtTime(120 + active * 165, now, 0.12);
    }
    this.tireGain.gain.setTargetAtTime(active * 0.055, now, 0.12);
  }

  public triggerSnap(kind: CgiSnapKind): void {
    if (!this.initialized) this.init();
    const ctx = this.ctx;
    const masterGain = this.masterGain;
    if (!ctx || !masterGain || this.muted || ctx.state !== "running") return;

    const now = ctx.currentTime;

    if (kind === "precision") {
      // Crisp micro-watchmaker magnetic click + glassy crystalline ping
      const clickOsc = ctx.createOscillator();
      const clickGain = ctx.createGain();
      clickOsc.type = "triangle";
      clickOsc.frequency.setValueAtTime(1850, now);
      clickOsc.frequency.exponentialRampToValueAtTime(420, now + 0.045);
      clickGain.gain.setValueAtTime(0.001, now);
      clickGain.gain.linearRampToValueAtTime(0.28, now + 0.003);
      clickGain.gain.exponentialRampToValueAtTime(0.001, now + 0.055);
      clickOsc.connect(clickGain);
      clickGain.connect(masterGain);
      clickOsc.start(now);
      clickOsc.stop(now + 0.065);

      const chimeOsc = ctx.createOscillator();
      const chimeGain = ctx.createGain();
      chimeOsc.type = "sine";
      chimeOsc.frequency.setValueAtTime(1320 + Math.random() * 240, now + 0.005);
      chimeGain.gain.setValueAtTime(0.001, now + 0.005);
      chimeGain.gain.linearRampToValueAtTime(0.09, now + 0.015);
      chimeGain.gain.exponentialRampToValueAtTime(0.001, now + 0.24);
      chimeOsc.connect(chimeGain);
      chimeGain.connect(masterGain);
      chimeOsc.start(now + 0.005);
      chimeOsc.stop(now + 0.26);
      return;
    }

    if (kind === "cyber") {
      // Futuristic magnetic snap chirp + sub punch
      const chirp = ctx.createOscillator();
      const chirpGain = ctx.createGain();
      chirp.type = "sawtooth";
      chirp.frequency.setValueAtTime(220, now);
      chirp.frequency.exponentialRampToValueAtTime(980, now + 0.05);
      chirp.frequency.exponentialRampToValueAtTime(160, now + 0.16);
      const bp = ctx.createBiquadFilter();
      bp.type = "bandpass";
      bp.frequency.value = 920;
      bp.Q.value = 2.4;
      chirpGain.gain.setValueAtTime(0.001, now);
      chirpGain.gain.linearRampToValueAtTime(0.22, now + 0.008);
      chirpGain.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
      chirp.connect(bp);
      bp.connect(chirpGain);
      chirpGain.connect(masterGain);
      chirp.start(now);
      chirp.stop(now + 0.2);
    }

    // Heavy metallic pneumatic / hydraulic thud
    const isHeavy = kind === "hydraulic" || kind === "shell";
    const thudOsc = ctx.createOscillator();
    const thudGain = ctx.createGain();
    const baseFreq = isHeavy ? 102 : kind === "wheel" ? 150 : 170;
    const endFreq = isHeavy ? 26 : 42;
    const dur = isHeavy ? 0.38 : 0.2;

    thudOsc.type = "triangle";
    thudOsc.frequency.setValueAtTime(baseFreq, now);
    thudOsc.frequency.exponentialRampToValueAtTime(endFreq, now + dur);

    const thudPeak = kind === "hydraulic" ? 0.62 : kind === "shell" ? 0.55 : kind === "wheel" ? 0.44 : 0.32;
    thudGain.gain.setValueAtTime(0.001, now);
    thudGain.gain.linearRampToValueAtTime(thudPeak, now + 0.012);
    thudGain.gain.exponentialRampToValueAtTime(0.001, now + dur);

    thudOsc.connect(thudGain);
    thudGain.connect(masterGain);
    thudOsc.start(now);
    thudOsc.stop(now + dur + 0.02);

    // Metallic latch clank harmonic
    const clankOsc = ctx.createOscillator();
    const clankFilter = ctx.createBiquadFilter();
    const clankGain = ctx.createGain();
    clankOsc.type = "square";
    clankOsc.frequency.setValueAtTime(kind === "wheel" ? 680 : kind === "hydraulic" ? 390 : 520, now);
    clankOsc.frequency.exponentialRampToValueAtTime(190, now + 0.12);

    clankFilter.type = "bandpass";
    clankFilter.frequency.value = kind === "hydraulic" ? 620 : kind === "shell" ? 840 : 1280;
    clankFilter.Q.value = 3.2;

    clankGain.gain.setValueAtTime(0.001, now);
    clankGain.gain.linearRampToValueAtTime(isHeavy ? 0.24 : 0.17, now + 0.006);
    clankGain.gain.exponentialRampToValueAtTime(0.001, now + 0.13);

    clankOsc.connect(clankFilter);
    clankFilter.connect(clankGain);
    clankGain.connect(masterGain);
    clankOsc.start(now);
    clankOsc.stop(now + 0.15);

    // Electric welding spark / hydraulic hiss burst
    if (this.noiseBuffer) {
      const sparkSrc = ctx.createBufferSource();
      sparkSrc.buffer = this.noiseBuffer;

      const sparkFilter = ctx.createBiquadFilter();
      sparkFilter.type = kind === "hydraulic" ? "bandpass" : "highpass";
      sparkFilter.frequency.value = kind === "hydraulic" ? 1600 : isHeavy ? 3400 : 4200;

      const sparkGain = ctx.createGain();
      const sizzleDur = isHeavy ? 0.28 : 0.18;
      sparkGain.gain.setValueAtTime(0.001, now);
      sparkGain.gain.linearRampToValueAtTime(isHeavy ? 0.14 : 0.11, now + 0.01);
      sparkGain.gain.exponentialRampToValueAtTime(0.001, now + sizzleDur);

      sparkSrc.connect(sparkFilter);
      sparkFilter.connect(sparkGain);
      sparkGain.connect(masterGain);
      sparkSrc.start(now, Math.random() * 1.2, sizzleDur + 0.04);
    }
  }

  /**
   * Deep futuristic bass swell triggered as the final body shell locks in.
   */
  public triggerShellSwell(): void {
    if (!this.initialized) this.init();
    const ctx = this.ctx;
    const masterGain = this.masterGain;
    if (!ctx || !masterGain || this.muted || ctx.state !== "running") return;

    const now = ctx.currentTime;
    const oscA = ctx.createOscillator();
    const oscB = ctx.createOscillator();
    const filter = ctx.createBiquadFilter();
    const gain = ctx.createGain();

    oscA.type = "sawtooth";
    oscA.frequency.setValueAtTime(55, now);
    oscA.frequency.exponentialRampToValueAtTime(82.4, now + 0.9);
    oscA.frequency.exponentialRampToValueAtTime(48, now + 1.9);

    oscB.type = "sine";
    oscB.frequency.setValueAtTime(41.2, now);
    oscB.frequency.exponentialRampToValueAtTime(61.7, now + 0.85);
    oscB.frequency.exponentialRampToValueAtTime(36.7, now + 1.95);

    filter.type = "lowpass";
    filter.frequency.setValueAtTime(140, now);
    filter.frequency.exponentialRampToValueAtTime(560, now + 0.72);
    filter.frequency.exponentialRampToValueAtTime(110, now + 1.95);
    filter.Q.value = 2.0;

    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.32, now + 0.45);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 2.05);

    oscA.connect(filter);
    oscB.connect(filter);
    filter.connect(gain);
    gain.connect(masterGain);

    oscA.start(now);
    oscB.start(now);
    oscA.stop(now + 2.1);
    oscB.stop(now + 2.1);
  }

  public getAudioStream(): MediaStream | null {
    if (!this.initialized) {
      this.init();
    }
    return this.destinationNode?.stream ?? null;
  }

  public dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    try {
      this.windSource?.stop();
      this.tireOsc?.stop();
      this.tireSubOsc?.stop();
    } catch {
      // Already stopped
    }
    try {
      this.ctx?.close();
    } catch {
      // Ignore close error
    }
    this.ctx = null;
    this.masterGain = null;
    this.destinationNode = null;
    this.initialized = false;
  }
}
