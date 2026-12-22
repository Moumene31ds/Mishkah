'use client';

/**
 * Mishkah v7.0 — Sakinah Offline Multi-Channel Web Audio Soundscape Engine
 * Pure procedural Web Audio API synthesis (zero network audio files required, 100% offline).
 */

import { setSharedAudioSourceActive } from '@/lib/sharedAudioSession';

export type SoundChannelId =
  | 'rain'
  | 'wind'
  | 'ocean'
  | 'night'
  | 'sakinah'
  | 'fireplace';

export interface SoundChannelMeta {
  id: SoundChannelId;
  ar: string;
  fr: string;
  en: string;
  emoji: string;
  accent: string;
}

export const SOUND_CHANNELS: readonly SoundChannelMeta[] = [
  {
    id: 'rain',
    ar: 'مطر ليلي هادئ',
    fr: 'Pluie nocturne',
    en: 'Soft Night Rain',
    emoji: '🌧️',
    accent: 'from-sky-400 to-cyan-300',
  },
  {
    id: 'wind',
    ar: 'نسيم صحن الحرم',
    fr: 'Brise du Haram',
    en: 'Haramain Breeze',
    emoji: '🍃',
    accent: 'from-emerald-400 to-teal-300',
  },
  {
    id: 'ocean',
    ar: 'أمواج البحر الساكنة',
    fr: 'Vagues apaisantes',
    en: 'Calm Ocean Waves',
    emoji: '🌊',
    accent: 'from-blue-400 to-indigo-300',
  },
  {
    id: 'night',
    ar: 'سكون ليل الصحراء',
    fr: 'Nuit du désert',
    en: 'Desert Night Stillness',
    emoji: '🌙',
    accent: 'from-violet-400 to-purple-300',
  },
  {
    id: 'sakinah',
    ar: 'تردد السكينة الدافئ',
    fr: 'Harmonie Sakinah',
    en: 'Sakinah Harmonic Pad',
    emoji: '✨',
    accent: 'from-amber-400 to-yellow-200',
  },
  {
    id: 'fireplace',
    ar: 'دفء القنديل والمدفأة',
    fr: 'Chaleur de lanterne',
    en: 'Warm Lantern Hearth',
    emoji: '🕯️',
    accent: 'from-orange-400 to-amber-300',
  },
] as const;

export interface SoundscapePreset {
  id: string;
  ar: string;
  fr: string;
  en: string;
  levels: Record<SoundChannelId, number>;
}

export const SOUNDSCAPE_PRESETS: readonly SoundscapePreset[] = [
  {
    id: 'qiyam',
    ar: 'سكينة قيام الليل',
    fr: 'Sérénité du Qiyam',
    en: 'Qiyam Night Serenity',
    levels: { rain: 0.45, wind: 0.25, ocean: 0, night: 0.35, sakinah: 0.4, fireplace: 0 },
  },
  {
    id: 'fajr_rain',
    ar: 'مطر الفجر العذب',
    fr: 'Pluie de Fajr',
    en: 'Fajr Rain & Breeze',
    levels: { rain: 0.72, wind: 0.4, ocean: 0, night: 0, sakinah: 0.2, fireplace: 0 },
  },
  {
    id: 'tilawah',
    ar: 'خلفية التلاوة والحفظ',
    fr: 'Focus Tilawah',
    en: 'Tilawah & Hifz Focus',
    levels: { rain: 0.22, wind: 0.35, ocean: 0.25, night: 0, sakinah: 0.3, fireplace: 0 },
  },
  {
    id: 'sleep',
    ar: 'نوم مطمئن وعميق',
    fr: 'Sommeil paisible',
    en: 'Deep Tranquil Sleep',
    levels: { rain: 0.3, wind: 0.15, ocean: 0.65, night: 0.25, sakinah: 0.15, fireplace: 0.3 },
  },
];

interface ChannelNodes {
  gain: GainNode;
  stop: () => void;
}

class SakinahAudioEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private channels = new Map<SoundChannelId, ChannelNodes>();
  private noiseBufferCache = new Map<string, AudioBuffer>();
  private stopDeferredTimer: ReturnType<typeof setTimeout> | null = null;
  private coordinationBound = false;
  private levels: Record<SoundChannelId, number> = {
    rain: 0,
    wind: 0,
    ocean: 0,
    night: 0,
    sakinah: 0,
    fireplace: 0,
  };
  private masterVolume = 0.75;
  private playing = false;
  private sleepEndAt: number | null = null;
  private sleepTimerId: ReturnType<typeof setInterval> | null = null;
  private listeners = new Set<() => void>();

  private bindCoordination() {
    if (this.coordinationBound || typeof window === 'undefined') return;
    this.coordinationBound = true;
    window.addEventListener('mishkah-stop-sakinah', () => {
      if (this.playing) this.stop();
    });
    // Resume interrupted AudioContext after iOS phone calls / Siri / app switch
    if (typeof document !== 'undefined') {
      document.addEventListener('visibilitychange', () => {
        if (!document.hidden && this.playing && this.ctx) {
          const stateStr = this.ctx.state as string;
          if (stateStr === 'suspended' || stateStr === 'interrupted') {
            void this.ctx.resume().catch(() => {});
          }
        }
      });
    }
  }

  private setIOSAudioSessionType(type: 'playback' | 'ambient') {
    setSharedAudioSourceActive('sakinah', type === 'playback');
  }

  private notify() {
    this.listeners.forEach((cb) => {
      try {
        cb();
      } catch {
        // ignore
      }
    });
  }

  public subscribe(listener: () => void): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    this.bindCoordination();
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext })
          .webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = this.playing ? this.masterVolume : 0;
      this.masterGain.connect(this.ctx.destination);
    }
    const stateStr = this.ctx.state as string;
    if (stateStr === 'suspended' || stateStr === 'interrupted') {
      void this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  private createNoiseBuffer(
    ctx: AudioContext,
    type: 'pink' | 'brown' | 'white',
    durationSec = 4
  ): AudioBuffer {
    const cacheKey = `${type}:${durationSec}:${ctx.sampleRate}`;
    const cached = this.noiseBufferCache.get(cacheKey);
    if (cached) return cached;
    const sampleRate = ctx.sampleRate;
    const length = Math.floor(sampleRate * durationSec);
    const buffer = ctx.createBuffer(2, length, sampleRate);
    for (let ch = 0; ch < 2; ch += 1) {
      const data = buffer.getChannelData(ch);
      let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0;
      let lastOut = 0;
      for (let i = 0; i < length; i += 1) {
        const white = Math.random() * 2 - 1;
        if (type === 'white') {
          data[i] = white * 0.4;
        } else if (type === 'pink') {
          b0 = 0.99886 * b0 + white * 0.0555179;
          b1 = 0.99332 * b1 + white * 0.0750759;
          b2 = 0.96900 * b2 + white * 0.1538520;
          b3 = 0.86650 * b3 + white * 0.3104856;
          b4 = 0.55000 * b4 + white * 0.5329522;
          b5 = -0.7616 * b5 - white * 0.0168980;
          data[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + white * 0.5362) * 0.05;
          b6 = white * 0.115926;
        } else {
          lastOut = (lastOut + 0.02 * white) / 1.02;
          data[i] = lastOut * 2.2;
        }
      }
    }
    this.noiseBufferCache.set(cacheKey, buffer);
    return buffer;
  }

  private buildChannel(ctx: AudioContext, id: SoundChannelId): ChannelNodes {
    const outGain = ctx.createGain();
    outGain.gain.value = this.levels[id] * 0.6;
    outGain.connect(this.masterGain!);

    const cleanups: Array<() => void> = [];

    if (id === 'rain') {
      const src = ctx.createBufferSource();
      src.buffer = this.createNoiseBuffer(ctx, 'pink', 5);
      src.loop = true;

      const hp = ctx.createBiquadFilter();
      hp.type = 'highpass';
      hp.frequency.value = 380;

      const lp = ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.value = 3200;

      src.connect(hp);
      hp.connect(lp);
      lp.connect(outGain);
      src.start();
      cleanups.push(() => {
        try {
          src.stop();
          src.disconnect();
          hp.disconnect();
          lp.disconnect();
        } catch {
          // ignore
        }
      });
    } else if (id === 'wind') {
      const src = ctx.createBufferSource();
      src.buffer = this.createNoiseBuffer(ctx, 'brown', 6);
      src.loop = true;

      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.value = 320;
      bp.Q.value = 1.8;

      const lfo = ctx.createOscillator();
      lfo.type = 'sine';
      lfo.frequency.value = 0.11;
      const lfoGain = ctx.createGain();
      lfoGain.gain.value = 160;
      lfo.connect(lfoGain);
      lfoGain.connect(bp.frequency);

      src.connect(bp);
      bp.connect(outGain);
      src.start();
      lfo.start();
      cleanups.push(() => {
        try {
          src.stop();
          lfo.stop();
          src.disconnect();
          bp.disconnect();
          lfo.disconnect();
          lfoGain.disconnect();
        } catch {
          // ignore
        }
      });
    } else if (id === 'ocean') {
      const src = ctx.createBufferSource();
      src.buffer = this.createNoiseBuffer(ctx, 'brown', 6);
      src.loop = true;

      const lp = ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.value = 650;

      const swellGain = ctx.createGain();
      swellGain.gain.value = 0.55;

      const lfo = ctx.createOscillator();
      lfo.type = 'sine';
      lfo.frequency.value = 0.13;
      const lfoGain = ctx.createGain();
      lfoGain.gain.value = 0.4;
      lfo.connect(lfoGain);
      lfoGain.connect(swellGain.gain);

      src.connect(lp);
      lp.connect(swellGain);
      swellGain.connect(outGain);
      src.start();
      lfo.start();
      cleanups.push(() => {
        try {
          src.stop();
          lfo.stop();
          src.disconnect();
          lp.disconnect();
          swellGain.disconnect();
          lfo.disconnect();
          lfoGain.disconnect();
        } catch {
          // ignore
        }
      });
    } else if (id === 'night') {
      // Soft desert drone + gentle high shimmer
      const drone = ctx.createOscillator();
      drone.type = 'sine';
      drone.frequency.value = 110;
      const droneGain = ctx.createGain();
      droneGain.gain.value = 0.18;

      const shimmer = ctx.createOscillator();
      shimmer.type = 'triangle';
      shimmer.frequency.value = 3980;
      const shimmerGain = ctx.createGain();
      shimmerGain.gain.value = 0.009;

      const lfo = ctx.createOscillator();
      lfo.frequency.value = 3.2;
      const lfoGain = ctx.createGain();
      lfoGain.gain.value = 0.007;
      lfo.connect(lfoGain);
      lfoGain.connect(shimmerGain.gain);

      drone.connect(droneGain);
      droneGain.connect(outGain);
      shimmer.connect(shimmerGain);
      shimmerGain.connect(outGain);

      drone.start();
      shimmer.start();
      lfo.start();
      cleanups.push(() => {
        try {
          drone.stop();
          shimmer.stop();
          lfo.stop();
          drone.disconnect();
          droneGain.disconnect();
          shimmer.disconnect();
          shimmerGain.disconnect();
          lfo.disconnect();
          lfoGain.disconnect();
        } catch {
          // ignore
        }
      });
    } else if (id === 'sakinah') {
      // Warm soothing harmonic pad (D2, A2, D3, F#3 softly low-passed)
      const freqs = [146.83, 220.0, 293.66, 369.99];
      const lp = ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.value = 620;
      lp.connect(outGain);

      const oscPairs = freqs.map((f, idx) => {
        const osc = ctx.createOscillator();
        osc.type = idx % 2 === 0 ? 'sine' : 'triangle';
        osc.frequency.value = f;
        const g = ctx.createGain();
        g.gain.value = idx === 0 ? 0.16 : 0.07;
        osc.connect(g);
        g.connect(lp);
        osc.start();
        return { osc, g };
      });

      const lfo = ctx.createOscillator();
      lfo.frequency.value = 0.08;
      const lfoGain = ctx.createGain();
      lfoGain.gain.value = 180;
      lfo.connect(lfoGain);
      lfoGain.connect(lp.frequency);
      lfo.start();

      cleanups.push(() => {
        oscPairs.forEach(({ osc, g }) => {
          try {
            osc.stop();
            osc.disconnect();
            g.disconnect();
          } catch {
            // ignore
          }
        });
        try {
          lfo.stop();
          lfo.disconnect();
          lfoGain.disconnect();
          lp.disconnect();
        } catch {
          // ignore
        }
      });
    } else if (id === 'fireplace') {
      const src = ctx.createBufferSource();
      src.buffer = this.createNoiseBuffer(ctx, 'brown', 5);
      src.loop = true;

      const lp = ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.value = 260;

      const crackle = ctx.createBufferSource();
      crackle.buffer = this.createNoiseBuffer(ctx, 'white', 4);
      crackle.loop = true;

      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.value = 1800;
      bp.Q.value = 6;

      const crackleGain = ctx.createGain();
      crackleGain.gain.value = 0.06;

      src.connect(lp);
      lp.connect(outGain);
      crackle.connect(bp);
      bp.connect(crackleGain);
      crackleGain.connect(outGain);
      src.start();
      crackle.start();
      cleanups.push(() => {
        try {
          src.stop();
          crackle.stop();
          src.disconnect();
          lp.disconnect();
          crackle.disconnect();
          bp.disconnect();
          crackleGain.disconnect();
        } catch {
          // ignore
        }
      });
    }

    return {
      gain: outGain,
      stop: () => {
        cleanups.forEach((fn) => fn());
        try {
          outGain.disconnect();
        } catch {
          // ignore
        }
      },
    };
  }

  private syncChannel(id: SoundChannelId) {
    const vol = this.levels[id];
    const existing = this.channels.get(id);
    if (!this.playing || vol <= 0.01) {
      if (existing) {
        existing.stop();
        this.channels.delete(id);
      }
      return;
    }
    const ctx = this.ensureContext();
    if (!ctx) return;
    if (!existing) {
      const created = this.buildChannel(ctx, id);
      this.channels.set(id, created);
    } else {
      existing.gain.gain.setTargetAtTime(vol * 0.6, ctx.currentTime, 0.12);
    }
  }

  public setChannelLevel(id: SoundChannelId, value: number) {
    const safeVal = Number.isFinite(value) ? value : 0;
    const clamped = Math.max(0, Math.min(1, safeVal));
    this.levels = { ...this.levels, [id]: clamped };
    if (clamped > 0.01 && !this.playing) {
      this.play();
    } else {
      this.syncChannel(id);
      const anyActive = Object.values(this.levels).some((v) => v > 0.01);
      if (!anyActive && this.playing) {
        this.stop();
      } else {
        this.notify();
      }
    }
  }

  public applyPreset(preset: SoundscapePreset) {
    this.levels = { ...preset.levels };
    this.play();
  }

  public setMasterVolume(val: number) {
    const safeVal = Number.isFinite(val) ? val : 0.75;
    this.masterVolume = Math.max(0, Math.min(1, safeVal));
    if (this.ctx && this.masterGain && this.playing) {
      this.masterGain.gain.setTargetAtTime(
        this.masterVolume,
        this.ctx.currentTime,
        0.1
      );
    }
    this.notify();
  }

  private pendingStopNodes: ChannelNodes[] = [];

  public play() {
    if (this.stopDeferredTimer) {
      clearTimeout(this.stopDeferredTimer);
      this.stopDeferredTimer = null;
      // Immediately tear down pending nodes so rapid stop()->play() never leaks zombie audio graphs!
      const stale = this.pendingStopNodes;
      this.pendingStopNodes = [];
      stale.forEach((node) => {
        try {
          node.stop();
        } catch {
          // ignore
        }
      });
    }
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent('mishkah-stop-ambient'));
    }
    this.setIOSAudioSessionType('playback');
    const hasAny = Object.values(this.levels).some((v) => v > 0.01);
    if (!hasAny) {
      this.levels = { ...SOUNDSCAPE_PRESETS[0].levels };
    }
    const ctx = this.ensureContext();
    if (!ctx) return;
    this.playing = true;
    if (this.masterGain) {
      this.masterGain.gain.cancelScheduledValues(ctx.currentTime);
      this.masterGain.gain.setTargetAtTime(
        this.masterVolume,
        ctx.currentTime,
        0.2
      );
    }
    (Object.keys(this.levels) as SoundChannelId[]).forEach((id) =>
      this.syncChannel(id)
    );
    this.notify();
  }

  public stop() {
    this.playing = false;
    this.clearSleepTimer();
    const nodesToStop = Array.from(this.channels.values());
    this.channels.clear();
    if (this.ctx && this.masterGain) {
      this.masterGain.gain.cancelScheduledValues(this.ctx.currentTime);
      this.masterGain.gain.setTargetAtTime(0, this.ctx.currentTime, 0.07);
    }
    if (this.stopDeferredTimer) {
      clearTimeout(this.stopDeferredTimer);
      this.pendingStopNodes.forEach((node) => {
        try {
          node.stop();
        } catch {
          // ignore
        }
      });
    }
    this.pendingStopNodes = nodesToStop;
    this.stopDeferredTimer = setTimeout(() => {
      this.stopDeferredTimer = null;
      const toClear = this.pendingStopNodes;
      this.pendingStopNodes = [];
      toClear.forEach((node) => {
        try {
          node.stop();
        } catch {
          // ignore
        }
      });
      if (!this.playing && this.ctx && this.ctx.state === 'running') {
        void this.ctx.suspend().catch(() => {});
      }
      if (!this.playing) {
        this.setIOSAudioSessionType('ambient');
      }
    }, 250);
    this.notify();
  }

  public togglePlay() {
    if (this.playing) {
      this.stop();
    } else {
      this.play();
    }
  }

  public setSleepTimer(minutes: number | null) {
    this.clearSleepTimer();
    if (!minutes || !Number.isFinite(minutes) || minutes <= 0) {
      // Restore masterGain if cancelled during 8-second fade-out
      if (this.playing && this.ctx && this.masterGain) {
        this.masterGain.gain.cancelScheduledValues(this.ctx.currentTime);
        this.masterGain.gain.setTargetAtTime(this.masterVolume, this.ctx.currentTime, 0.15);
      }
      this.notify();
      return;
    }
    if (!this.playing) {
      this.play();
    }
    this.sleepEndAt = Date.now() + minutes * 60 * 1000;
    this.sleepTimerId = setInterval(() => {
      if (!this.sleepEndAt) return;
      const remaining = this.sleepEndAt - Date.now();
      if (remaining <= 0) {
        this.stop();
      } else if (remaining < 8000 && this.ctx && this.masterGain) {
        // Gentle 8-second fade-out
        const factor = Math.max(0, remaining / 8000);
        this.masterGain.gain.setTargetAtTime(
          this.masterVolume * factor,
          this.ctx.currentTime,
          0.2
        );
        this.notify();
      } else {
        this.notify();
      }
    }, 1000);
    this.notify();
  }

  private clearSleepTimer() {
    if (this.sleepTimerId) {
      clearInterval(this.sleepTimerId);
      this.sleepTimerId = null;
    }
    this.sleepEndAt = null;
  }

  public getState() {
    const sleepRemainingSec = this.sleepEndAt
      ? Math.max(0, Math.ceil((this.sleepEndAt - Date.now()) / 1000))
      : 0;
    return {
      playing: this.playing,
      masterVolume: this.masterVolume,
      levels: { ...this.levels },
      sleepRemainingSec,
      activeCount: Object.values(this.levels).filter((v) => v > 0.01).length,
    };
  }
}

export const sakinahAudioEngine = new SakinahAudioEngine();
