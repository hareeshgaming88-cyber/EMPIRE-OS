// File: src/services/jarvisNeuralVoice.ts
/**
 * Shared Gemini Neural AI Voice Playback Engine for Jarvis.
 *
 * Replaces robotic browser `window.speechSynthesis` with smooth Web Audio API decoding
 * (`AudioContext` + `GainNode` + `AnalyserNode`) wired straight into the 4-ring Arc Reactor
 * real-time audio spectrum visualization.
 */

export type JarvisVoiceId = "Charon" | "Puck" | "Kore" | "Aoede";

export interface JarvisVoiceOption {
  id: JarvisVoiceId;
  label: string;
  shortLabel: string;
  group: "Male" | "Female";
  description: string;
}

export const JARVIS_VOICE_OPTIONS: JarvisVoiceOption[] = [
  {
    id: "Charon",
    label: "Charon · Male Deep",
    shortLabel: "Charon (Deep)",
    group: "Male",
    description: "Deep, composed JARVIS-style male voice",
  },
  {
    id: "Puck",
    label: "Puck · Male Clear",
    shortLabel: "Puck (Clear)",
    group: "Male",
    description: "Crisp, expressive male voice",
  },
  {
    id: "Kore",
    label: "Kore · Female Warm",
    shortLabel: "Kore (Warm)",
    group: "Female",
    description: "Warm, natural female voice",
  },
  {
    id: "Aoede",
    label: "Aoede · Female Soft",
    shortLabel: "Aoede (Soft)",
    group: "Female",
    description: "Soft, articulate female voice",
  },
];

export type JarvisVoicePhase = "idle" | "synthesizing" | "speaking";

export interface JarvisVoiceSnapshot {
  phase: JarvisVoicePhase;
  activeMessageId: string | null;
  voice: JarvisVoiceId;
  muted: boolean;
  audioLevel: number; // 0..100 real-time RMS energy
  model: string | null;
  error: string | null;
}

const STORAGE_VOICE_KEY = "empire_jarvis_neural_voice";
const STORAGE_MUTED_KEY = "empire_jarvis_voice_reply";
const MAX_BUFFER_CACHE = 24;

function loadStoredVoice(): JarvisVoiceId {
  try {
    const v = localStorage.getItem(STORAGE_VOICE_KEY);
    if (v === "Charon" || v === "Puck" || v === "Kore" || v === "Aoede") return v;
  } catch {}
  return "Charon";
}

function loadStoredMuted(): boolean {
  try {
    if (localStorage.getItem(STORAGE_MUTED_KEY) === "false") return true;
  } catch {}
  return false;
}

function base64ToArrayBuffer(base64: string): ArrayBuffer {
  const binary = atob(base64);
  const len = binary.length;
  const bytes = new Uint8Array(len);
  for (let i = 0; i < len; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes.buffer;
}

class JarvisNeuralVoiceController {
  private audioCtx: AudioContext | null = null;
  private gainNode: GainNode | null = null;
  private analyser: AnalyserNode | null = null;
  private activeSource: AudioBufferSourceNode | null = null;
  private activeAbort: AbortController | null = null;
  private bufferCache = new Map<string, { buffer: AudioBuffer; model: string }>();
  private listeners = new Set<(snap: JarvisVoiceSnapshot) => void>();
  private freqArray: Uint8Array<ArrayBuffer> = new Uint8Array(new ArrayBuffer(64));
  private token = 0;

  private state: JarvisVoiceSnapshot = {
    phase: "idle",
    activeMessageId: null,
    voice: typeof window !== "undefined" ? loadStoredVoice() : "Charon",
    muted: typeof window !== "undefined" ? loadStoredMuted() : false,
    audioLevel: 0,
    model: null,
    error: null,
  };

  public getSnapshot(): JarvisVoiceSnapshot {
    return { ...this.state };
  }

  public getAnalyserNode(): AnalyserNode | null {
    return this.analyser;
  }

  /**
   * Copies real-time FFT magnitude bins (0..255) into `target` (length >= 1)
   * and returns normalized speech energy (0..1). Returns 0 when silent.
   */
  public sampleSpectrum(barCount: number): { bars: number[]; level: number } {
    const analyser = this.analyser;
    if (!analyser || this.state.phase !== "speaking" || this.state.muted) {
      return { bars: new Array(barCount).fill(0), level: 0 };
    }
    if (this.freqArray.length !== analyser.frequencyBinCount) {
      this.freqArray = new Uint8Array(new ArrayBuffer(analyser.frequencyBinCount));
    }
    analyser.getByteFrequencyData(this.freqArray);

    const usefulBins = Math.max(8, Math.floor(this.freqArray.length * 0.72));
    const bars: number[] = new Array(barCount);
    let energySum = 0;

    for (let i = 0; i < barCount; i++) {
      // Mirror spectrum around the circle so Arc Reactor bars look balanced & dynamic
      const half = barCount / 2;
      const dist = Math.abs((i % barCount) - half) / half;
      const binIdx = Math.min(
        usefulBins - 1,
        Math.floor((1 - dist) * (usefulBins - 1))
      );
      const val = this.freqArray[binIdx] || 0;
      bars[i] = val / 255;
      energySum += val;
    }

    const avg = energySum / Math.max(1, barCount);
    const level = Math.min(1, avg / 145);
    return { bars, level };
  }

  public subscribe(listener: (snap: JarvisVoiceSnapshot) => void): () => void {
    this.listeners.add(listener);
    listener(this.getSnapshot());
    return () => {
      this.listeners.delete(listener);
    };
  }

  private emit() {
    const snap = this.getSnapshot();
    this.listeners.forEach((fn) => fn(snap));
  }

  private updateState(partial: Partial<JarvisVoiceSnapshot>) {
    this.state = { ...this.state, ...partial };
    this.emit();
  }

  private ensureAudioGraph(): AudioContext {
    if (!this.audioCtx || this.audioCtx.state === "closed") {
      const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
      this.audioCtx = new AudioCtx();
      this.gainNode = this.audioCtx.createGain();
      this.gainNode.gain.setValueAtTime(this.state.muted ? 0 : 1, this.audioCtx.currentTime);

      this.analyser = this.audioCtx.createAnalyser();
      this.analyser.fftSize = 128;
      this.analyser.smoothingTimeConstant = 0.76;

      this.gainNode.connect(this.analyser);
      this.analyser.connect(this.audioCtx.destination);
    }
    return this.audioCtx;
  }

  public setVoice(voice: JarvisVoiceId) {
    try {
      localStorage.setItem(STORAGE_VOICE_KEY, voice);
    } catch {}
    this.updateState({ voice });
  }

  public setMuted(muted: boolean) {
    try {
      localStorage.setItem(STORAGE_MUTED_KEY, String(!muted));
    } catch {}
    if (this.gainNode && this.audioCtx && this.audioCtx.state !== "closed") {
      try {
        this.gainNode.gain.setTargetAtTime(muted ? 0 : 1, this.audioCtx.currentTime, 0.02);
      } catch {
        this.gainNode.gain.value = muted ? 0 : 1;
      }
    }
    if (muted) {
      this.stop();
    }
    this.updateState({ muted });
  }

  public toggleMute(): boolean {
    const nextMuted = !this.state.muted;
    this.setMuted(nextMuted);
    return nextMuted;
  }

  public stop() {
    this.token += 1;
    if (this.activeAbort) {
      try {
        this.activeAbort.abort();
      } catch {}
      this.activeAbort = null;
    }

    const src = this.activeSource;
    this.activeSource = null;
    if (src) {
      try {
        src.onended = null;
        if (this.gainNode && this.audioCtx && this.audioCtx.state === "running") {
          // Soft fade-out prevents clicks/pops
          const now = this.audioCtx.currentTime;
          this.gainNode.gain.cancelScheduledValues(now);
          this.gainNode.gain.setValueAtTime(this.gainNode.gain.value, now);
          this.gainNode.gain.linearRampToValueAtTime(0.0001, now + 0.04);
          window.setTimeout(() => {
            try {
              src.stop();
              src.disconnect();
            } catch {}
            if (this.gainNode && this.audioCtx && this.audioCtx.state === "running") {
              this.gainNode.gain.setValueAtTime(this.state.muted ? 0 : 1, this.audioCtx.currentTime);
            }
          }, 48);
        } else {
          src.stop();
          src.disconnect();
        }
      } catch {}
    }

    if (this.state.phase !== "idle" || this.state.activeMessageId !== null) {
      this.updateState({
        phase: "idle",
        activeMessageId: null,
        audioLevel: 0,
      });
    }
  }

  public async speak(params: {
    messageId: string;
    text: string;
    voice?: JarvisVoiceId;
    language?: "auto" | "ml-IN" | "en-IN";
    force?: boolean;
  }): Promise<void> {
    const { messageId, text, language = "auto", force = false } = params;
    const voice = params.voice || this.state.voice;

    if (!force && this.state.activeMessageId === messageId && this.state.phase !== "idle") {
      this.stop();
      return;
    }
    if (!force && this.state.muted) {
      return;
    }

    const clean = (text || "").trim();
    if (!clean) return;

    // Cancel any previous synthesis/playback cleanly
    this.stop();
    const myToken = ++this.token;
    const controller = new AbortController();
    this.activeAbort = controller;

    this.updateState({
      phase: "synthesizing",
      activeMessageId: messageId,
      error: null,
    });

    try {
      const ctx = this.ensureAudioGraph();
      if (ctx.state === "suspended") {
        try {
          await ctx.resume();
        } catch {}
      }
      if (this.gainNode) {
        this.gainNode.gain.setValueAtTime(1, ctx.currentTime);
      }

      const cacheKey = `${voice}|${language}|${clean.slice(0, 420)}`;
      let entry = this.bufferCache.get(cacheKey);

      if (!entry) {
        const res = await fetch("/api/assistant/tts", {
          method: "POST",
          signal: controller.signal,
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ text: clean, voice, language }),
        });
        if (myToken !== this.token) return;
        const data = await res.json();
        if (!res.ok || !data?.success || !data?.audioBase64) {
          throw new Error(data?.error || `TTS HTTP ${res.status}`);
        }

        const rawBuf = base64ToArrayBuffer(data.audioBase64);
        const decoded = await ctx.decodeAudioData(rawBuf);
        if (myToken !== this.token) return;

        entry = { buffer: decoded, model: data.model || "gemini-3.8-flash-tts" };
        if (this.bufferCache.size >= MAX_BUFFER_CACHE) {
          const oldest = this.bufferCache.keys().next().value;
          if (oldest) this.bufferCache.delete(oldest);
        }
        this.bufferCache.set(cacheKey, entry);
      }

      if (myToken !== this.token || !this.gainNode) return;

      const source = ctx.createBufferSource();
      source.buffer = entry.buffer;
      source.connect(this.gainNode);

      // Gentle 20ms attack fade-in to guarantee zero clipping
      const now = ctx.currentTime;
      this.gainNode.gain.cancelScheduledValues(now);
      this.gainNode.gain.setValueAtTime(0.001, now);
      this.gainNode.gain.linearRampToValueAtTime(1.0, now + 0.02);

      source.onended = () => {
        if (this.activeSource === source) {
          this.activeSource = null;
        }
        if (myToken === this.token) {
          this.updateState({
            phase: "idle",
            activeMessageId: null,
            audioLevel: 0,
          });
        }
      };

      this.activeSource = source;
      this.activeAbort = null;
      this.updateState({
        phase: "speaking",
        activeMessageId: messageId,
        model: entry.model,
        error: null,
      });

      source.start(0);
    } catch (err: any) {
      if (err?.name === "AbortError" || myToken !== this.token) return;
      this.activeAbort = null;
      this.updateState({
        phase: "idle",
        activeMessageId: null,
        audioLevel: 0,
        error: err?.message || "Neural voice unavailable right now.",
      });
    }
  }
}

export const jarvisNeuralVoice = new JarvisNeuralVoiceController();
