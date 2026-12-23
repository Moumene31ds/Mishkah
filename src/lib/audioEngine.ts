import { MUEZZINS, type MuezzinProfile, type QuranReciterProfile } from '@/data/muezzins';
import { setSharedAudioSourceActive } from '@/lib/sharedAudioSession';
import {
  triggerNativeHapticTap,
  triggerNativeMilestoneHaptic,
} from '@/lib/nativeBridge';
import type { AdhanAcousticPresetId } from '@/lib/adhanCeremonyEngine';

export type AdhanSourceKind = 'local' | 'stream' | 'synthesized' | null;

export interface QuranAyahPlaybackItem {
  globalAyahNumber: number;
  verseKey: string;
  surahLabel?: string;
  reciter: QuranReciterProfile;
  pageNumber?: number;
}

export type QuranRepeatCount = 1 | 3 | 5 | 99;
export type QuranSleepTimerMode = 'off' | 15 | 30 | 45 | 'end-of-surah';
export type AmbientSceneId = 'haramain' | 'rain' | 'fajr' | 'desert';
export type TasbihSoundMode = 'olive_wood' | 'aqiq_stone' | 'silent';

const TASBIH_SOUND_STORAGE_KEY = 'mishkah_tasbih_sound_mode';
const ADHAN_ACOUSTIC_PRESET_KEY = 'mishkah_adhan_acoustic_preset';

export interface PlayQuranAyahParams extends QuranAyahPlaybackItem {
  repeatCount?: QuranRepeatCount;
  getRepeatCount?: () => QuranRepeatCount;
  playbackRate?: number;
  locale?: 'ar' | 'fr' | 'en' | 'tr' | 'id' | 'ur';
  resolveUpcoming?: (currentVerseKey: string) => QuranAyahPlaybackItem[];
  resolvePrevious?: (currentVerseKey: string) => QuranAyahPlaybackItem | null;
  onItemStarted?: (started: QuranAyahPlaybackItem) => void;
  onEndReached?: (finished: QuranAyahPlaybackItem) => boolean | void;
  onEnded?: () => void;
  onFailed?: (msg: string) => void;
}

const SILENT_AUDIO_DATA_URI =
  'data:audio/wav;base64,UklGRigAAABXQVZFZm10IBIAAAABAAEARKwAAIhYAQACABAAAABkYXRhAgAAAAEA';

class MishkahAudioEngine {
  private ctx: AudioContext | null = null;
  private adhanElement: HTMLAudioElement | null = null;
  private adhanStopTimer: number | null = null;
  private adhanFadeTimer: number | null = null;
  private adhanRequestToken = 0;
  private adhanVolume = 0.85;
  private adhanCurrentTime = 0;
  private adhanDuration = 0;
  private adhanSourceKind: AdhanSourceKind = null;
  private adhanAcousticPreset: AdhanAcousticPresetId = (() => {
    if (typeof window !== 'undefined') {
      try {
        const stored = window.localStorage.getItem(ADHAN_ACOUSTIC_PRESET_KEY);
        if (
          stored === 'natural' ||
          stored === 'haram_reverb' ||
          stored === 'fajr_warm' ||
          stored === 'crisp_outdoor'
        ) {
          return stored;
        }
      } catch {
        // Ignore storage errors
      }
    }
    return 'natural';
  })();

  private quranElement: HTMLAudioElement | null = null;
  private quranDecks: [HTMLAudioElement, HTMLAudioElement] | null = null;
  private activeQuranDeckIdx: 0 | 1 = 0;
  private preloadedDeckUrl: string | null = null;
  private quranDecksPrimed = false;
  private quranLookahead = new Map<string, HTMLAudioElement>();
  private activeQuranParams: PlayQuranAyahParams | null = null;
  private quranRequestToken = 0;
  private isQuranPlaying = false;
  private activeQuranVerseKey: string | null = null;
  private activeSurahLabel: string | null = null;
  private activeReciterId = 'ar.alafasy';
  private quranPlaybackRate = 1.0;
  private quranProgress = 0;
  private quranCurrentTime = 0;
  private quranDuration = 0;
  private quranProgressTimer: number | null = null;
  private quranStatusNote: string | null = null;

  private sleepTimerMode: QuranSleepTimerMode = 'off';
  private sleepTimerEndMs: number | null = null;
  private sleepTimerRemainingSec: number | null = null;
  private sleepTimerInterval: number | null = null;
  private lockArtworkCache = new Map<string, string>();

  private synthAdhanGain: GainNode | null = null;
  private synthAdhanOscs: OscillatorNode[] = [];
  private cachedNoiseBuffer: AudioBuffer | null = null;
  private cachedBeadImpulseBuffer: AudioBuffer | null = null;
  private tasbihSoundMode: TasbihSoundMode = (() => {
    if (typeof window !== 'undefined') {
      try {
        const stored = window.localStorage.getItem(TASBIH_SOUND_STORAGE_KEY);
        if (stored === 'olive_wood' || stored === 'aqiq_stone' || stored === 'silent') {
          return stored;
        }
      } catch {
        // Ignore storage errors
      }
    }
    return 'olive_wood';
  })();

  private ambientNodes: {
    masterGain: GainNode;
    sourceNodes: AudioNode[];
  } | null = null;
  private breezeMixGain: GainNode | null = null;
  private droneMixNodes: Array<{ gain: GainNode; weight: number }> = [];
  private savedBreezeLevel = 0.72;
  private savedDroneLevel = 0.55;
  private activeBreezeScale = 0.34;
  private ambientScene: AmbientSceneId = 'haramain';
  private ambientDropTimer: number | null = null;
  private ambientSwitchTimer: number | null = null;

  private isAmbientRunning = false;
  private isAdhanPlaying = false;
  private currentMuezzinId = 'ali-mulla';
  private listeners = new Set<() => void>();
  private mobileUnlockBound = false;
  private visibilityBound = false;
  private activeBlobUrls: string[] = [];

  private registerTempBlobUrl(blobUrl: string): string {
    this.activeBlobUrls.push(blobUrl);
    while (this.activeBlobUrls.length > 4) {
      const oldest = this.activeBlobUrls.shift();
      if (oldest) {
        try {
          URL.revokeObjectURL(oldest);
        } catch {
          // Ignore
        }
      }
    }
    return blobUrl;
  }

  private revokeAllTempBlobUrls() {
    for (const u of this.activeBlobUrls) {
      try {
        URL.revokeObjectURL(u);
      } catch {
        // Ignore
      }
    }
    this.activeBlobUrls = [];
  }

  private async resolvePlayableQuranUrl(remoteUrl: string): Promise<string | null> {
    if (typeof window !== 'undefined' && 'caches' in window) {
      try {
        const matched = await window.caches.match(remoteUrl);
        if (matched && matched.ok) {
          const blob = await matched.blob();
          if (blob.size > 0) {
            return this.registerTempBlobUrl(URL.createObjectURL(blob));
          }
        }
      } catch {
        // Ignore CacheStorage lookup errors
      }
    }
    if (typeof navigator !== 'undefined' && !navigator.onLine) {
      return null;
    }
    return remoteUrl;
  }

  /**
   * Unlocks Web Audio on the very first touch/click gesture so iOS Safari and mobile WebViews
   * never drop initial Tasbih droplets or prayer chimes. Also suspends idle AudioContext on hide to save battery.
   */
  bindMobileAudioUnlock() {
    if (typeof window === 'undefined') return;
    if (!this.visibilityBound && typeof document !== 'undefined') {
      this.visibilityBound = true;
      document.addEventListener('visibilitychange', () => {
        if (
          document.hidden &&
          this.ctx &&
          this.ctx.state === 'running' &&
          !this.isAmbientRunning &&
          !this.isAdhanPlaying
        ) {
          void this.ctx.suspend().catch(() => {});
        } else if (
          !document.hidden &&
          this.ctx &&
          ((this.ctx.state as string) === 'interrupted' ||
            (this.ctx.state === 'suspended' && (this.isAmbientRunning || this.isAdhanPlaying)))
        ) {
          void this.ctx.resume().catch(() => {});
        }
      });
    }
    if (this.mobileUnlockBound) return;
    this.mobileUnlockBound = true;
    window.addEventListener('mishkah-stop-ambient', () => {
      if (this.isAmbientRunning) this.stopAmbient();
    });
    const removeUnlockListeners = () => {
      if (typeof document !== 'undefined') {
        document.removeEventListener('touchstart', unlock, true);
      }
      window.removeEventListener('touchend', unlock, true);
      window.removeEventListener('click', unlock, true);
      window.removeEventListener('keydown', unlock, true);
    };
    const unlock = () => {
      if (!this.isQuranPlaying && !this.isAdhanPlaying && !this.isAmbientRunning) {
        this.setIOSAudioSessionType('ambient');
      }
      this.primeQuranDecksOnGesture();
      const ctx = this.ensureContext();
      if (!ctx) return;
      const stateStr = ctx.state as string;
      if (stateStr === 'suspended' || stateStr === 'interrupted') {
        void ctx.resume().then(() => {
          if (ctx.state === 'running') removeUnlockListeners();
        }).catch(() => {});
      }
      // Play a 1-sample silent buffer on first gesture to guarantee iOS Safari WebKit audio unlock
      try {
        const silentBuf = ctx.createBuffer(1, 1, 22050);
        const src = ctx.createBufferSource();
        src.buffer = silentBuf;
        src.connect(ctx.destination);
        src.onended = () => {
          try {
            src.disconnect();
          } catch {
            // Ignore
          }
        };
        src.start(0);
      } catch {
        // Ignore if already unlocked or restricted
      }
      if (ctx.state === 'running') {
        removeUnlockListeners();
      }
    };
    if (typeof document !== 'undefined') {
      document.addEventListener('touchstart', unlock, {
        capture: true,
        passive: true,
      });
    }
    window.addEventListener('touchend', unlock, { capture: true, passive: true });
    window.addEventListener('click', unlock, { capture: true, passive: true });
    window.addEventListener('keydown', unlock, { capture: true, passive: true });
  }

  /**
   * Configures iOS 17+ Safari WebKit `navigator.audioSession.type`:
   * - `'playback'`: Bypasses the iPhone hardware Silent Switch and enables Lock Screen / Dynamic Island background audio for Adhan & Quran.
   * - `'ambient'`: Mixes gently with system audio and respects the Silent Switch when idle.
   */
  private setIOSAudioSessionType(type: 'playback' | 'ambient' | 'auto') {
    setSharedAudioSourceActive('adhan', type === 'playback' && this.isAdhanPlaying);
    setSharedAudioSourceActive('quran', type === 'playback' && this.isQuranPlaying);
    setSharedAudioSourceActive('ambient', type === 'playback' && this.isAmbientRunning);
    if (type === 'auto') {
      setSharedAudioSourceActive('adhan', false);
      setSharedAudioSourceActive('quran', false);
      setSharedAudioSourceActive('ambient', false);
    }
  }

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
    }
    const stateStr = this.ctx.state as string;
    if (stateStr === 'suspended' || stateStr === 'interrupted') {
      void this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  subscribe(listener: () => void): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  private emit() {
    this.listeners.forEach((fn) => fn());
  }

  getState() {
    return {
      isAmbientRunning: this.isAmbientRunning,
      ambientScene: this.ambientScene,
      isAdhanPlaying: this.isAdhanPlaying,
      currentMuezzinId: this.currentMuezzinId,
      adhanVolume: this.adhanVolume,
      adhanCurrentTime: this.adhanCurrentTime,
      adhanDuration: this.adhanDuration,
      adhanProgressRatio:
        this.adhanDuration > 0
          ? Math.min(1, Math.max(0, this.adhanCurrentTime / this.adhanDuration))
          : 0,
      adhanSourceKind: this.adhanSourceKind,
      adhanAcousticPreset: this.adhanAcousticPreset,
      isQuranPlaying: this.isQuranPlaying,
      activeQuranVerseKey: this.activeQuranVerseKey,
      activeSurahLabel: this.activeSurahLabel,
      activeReciterId: this.activeReciterId,
      quranPlaybackRate: this.quranPlaybackRate,
      quranProgress: this.quranProgress,
      quranCurrentTime: this.quranCurrentTime,
      quranDuration: this.quranDuration,
      quranStatusNote: this.quranStatusNote,
      sleepTimerMode: this.sleepTimerMode,
      sleepTimerRemainingSec: this.sleepTimerRemainingSec,
      tasbihSoundMode: this.tasbihSoundMode,
    };
  }

  getAdhanAcousticPreset(): AdhanAcousticPresetId {
    return this.adhanAcousticPreset;
  }

  setAdhanAcousticPreset(preset: AdhanAcousticPresetId) {
    const valid: AdhanAcousticPresetId =
      preset === 'natural' ||
      preset === 'haram_reverb' ||
      preset === 'fajr_warm' ||
      preset === 'crisp_outdoor'
        ? preset
        : 'natural';
    if (this.adhanAcousticPreset === valid) return;
    this.adhanAcousticPreset = valid;
    if (typeof window !== 'undefined') {
      try {
        window.localStorage.setItem(ADHAN_ACOUSTIC_PRESET_KEY, valid);
      } catch {
        // Ignore storage errors
      }
    }
    this.emit();
  }

  getTasbihSoundMode(): TasbihSoundMode {
    return this.tasbihSoundMode;
  }

  setTasbihSoundMode(mode: TasbihSoundMode) {
    const valid: TasbihSoundMode =
      mode === 'olive_wood' || mode === 'aqiq_stone' || mode === 'silent'
        ? mode
        : 'olive_wood';
    if (this.tasbihSoundMode === valid) return;
    this.tasbihSoundMode = valid;
    if (typeof window !== 'undefined') {
      try {
        window.localStorage.setItem(TASBIH_SOUND_STORAGE_KEY, valid);
      } catch {
        // Ignore storage errors
      }
    }
    this.emit();
  }

  setSleepTimer(mode: QuranSleepTimerMode) {
    if (this.sleepTimerInterval !== null && typeof window !== 'undefined') {
      window.clearInterval(this.sleepTimerInterval);
      this.sleepTimerInterval = null;
    }
    this.sleepTimerMode = mode;
    if (mode === 'off') {
      this.sleepTimerEndMs = null;
      this.sleepTimerRemainingSec = null;
      // Restore normal volume if we cancelled during fade-out
      if (this.quranElement) this.quranElement.volume = this.adhanVolume;
      if (this.adhanElement) this.adhanElement.volume = this.adhanVolume;
      this.emit();
      return;
    }
    if (mode === 'end-of-surah') {
      this.sleepTimerEndMs = null;
      this.sleepTimerRemainingSec = null;
      this.emit();
      return;
    }

    const durationMs = mode * 60_000;
    this.sleepTimerEndMs = Date.now() + durationMs;
    this.sleepTimerRemainingSec = mode * 60;
    this.emit();

    if (typeof window !== 'undefined') {
      this.sleepTimerInterval = window.setInterval(() => {
        if (!this.sleepTimerEndMs) return;
        const remMs = this.sleepTimerEndMs - Date.now();
        if (remMs <= 0) {
          this.setSleepTimer('off');
          this.stopAllAudio();
          return;
        }
        // Gentle 8-second fade-out so sleep isn't disturbed
        if (remMs <= 8_000) {
          const fadeRatio = Math.max(0.03, remMs / 8_000);
          const fadedVol = this.adhanVolume * fadeRatio;
          if (this.quranElement) this.quranElement.volume = fadedVol;
          if (this.adhanElement) this.adhanElement.volume = fadedVol;
        }
        const nextSec = Math.ceil(remMs / 1000);
        if (nextSec !== this.sleepTimerRemainingSec) {
          this.sleepTimerRemainingSec = nextSec;
          this.emit();
        }
      }, 1000);
    }
  }

  setCurrentMuezzin(id: string) {
    this.currentMuezzinId = id;
    this.emit();
  }

  setAdhanVolume(volume: number) {
    const clamped = Math.max(0.05, Math.min(1, volume));
    this.adhanVolume = clamped;
    if (this.adhanElement) {
      this.adhanElement.volume = clamped;
    }
    if (this.synthAdhanGain && this.ctx) {
      this.synthAdhanGain.gain.setTargetAtTime(clamped, this.ctx.currentTime, 0.05);
    }
    if (this.quranElement) {
      this.quranElement.volume = clamped;
    }
    if (this.quranDecks) {
      this.quranDecks[0].volume = clamped;
      this.quranDecks[1].volume = clamped;
    }
    this.emit();
  }

  setQuranPlaybackRate(rate: number) {
    const clamped = Math.max(0.75, Math.min(1.5, rate));
    this.quranPlaybackRate = clamped;
    if (this.quranElement) {
      this.quranElement.playbackRate = clamped;
    }
    if (this.quranDecks) {
      this.quranDecks[0].playbackRate = clamped;
      this.quranDecks[1].playbackRate = clamped;
    }
    this.emit();
  }

  private ensureBeadImpulseBuffer(ctx: AudioContext): AudioBuffer {
    if (this.cachedBeadImpulseBuffer && this.cachedBeadImpulseBuffer.sampleRate === ctx.sampleRate) {
      return this.cachedBeadImpulseBuffer;
    }
    const len = Math.max(64, Math.floor(ctx.sampleRate * 0.022));
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const ch = buf.getChannelData(0);
    // Deterministic organic wood-grain micro-impulse (zero runtime Math.random GC jitter per tap)
    let seed = 0x5f3759df;
    for (let i = 0; i < len; i++) {
      seed = (seed * 1664525 + 1013904223) >>> 0;
      const white = (seed / 0xffffffff) * 2 - 1;
      const tNorm = i / len;
      const env = Math.exp(-tNorm * 9.5) * (1 - tNorm);
      ch[i] = white * env;
    }
    this.cachedBeadImpulseBuffer = buf;
    return buf;
  }

  private schedulePhysicalBeadClick(
    ctx: AudioContext,
    startTime: number,
    opts: {
      grainFreq: number;
      grainQ: number;
      grainGain: number;
      bodyStartHz: number;
      bodyEndHz: number;
      bodyGain: number;
      decaySec: number;
    }
  ) {
    const impulseSrc = ctx.createBufferSource();
    impulseSrc.buffer = this.ensureBeadImpulseBuffer(ctx);

    const bandpass = ctx.createBiquadFilter();
    bandpass.type = 'bandpass';
    bandpass.frequency.setValueAtTime(opts.grainFreq, startTime);
    bandpass.Q.setValueAtTime(opts.grainQ, startTime);

    const warmthLowpass = ctx.createBiquadFilter();
    warmthLowpass.type = 'lowpass';
    warmthLowpass.frequency.setValueAtTime(2400, startTime);

    const grainEnv = ctx.createGain();
    grainEnv.gain.setValueAtTime(Math.max(0.0001, opts.grainGain), startTime);
    grainEnv.gain.exponentialRampToValueAtTime(0.0001, startTime + opts.decaySec * 0.72);

    impulseSrc.connect(bandpass);
    bandpass.connect(warmthLowpass);
    warmthLowpass.connect(grainEnv);
    grainEnv.connect(ctx.destination);

    // Damped hardwood / natural stone knock body (rapid pitch drop = 100% percussive, zero musical tone)
    const bodyOsc = ctx.createOscillator();
    const bodyEnv = ctx.createGain();
    bodyOsc.type = 'sine';
    bodyOsc.frequency.setValueAtTime(opts.bodyStartHz, startTime);
    bodyOsc.frequency.exponentialRampToValueAtTime(
      opts.bodyEndHz,
      startTime + opts.decaySec * 0.65
    );

    bodyEnv.gain.setValueAtTime(0.0001, startTime);
    bodyEnv.gain.linearRampToValueAtTime(opts.bodyGain, startTime + 0.0018);
    bodyEnv.gain.exponentialRampToValueAtTime(0.0001, startTime + opts.decaySec);

    bodyOsc.connect(bodyEnv);
    bodyEnv.connect(ctx.destination);

    impulseSrc.start(startTime);
    impulseSrc.stop(startTime + opts.decaySec);
    bodyOsc.start(startTime);
    bodyOsc.stop(startTime + opts.decaySec + 0.004);

    bodyOsc.onended = () => {
      try {
        impulseSrc.disconnect();
        bandpass.disconnect();
        warmthLowpass.disconnect();
        grainEnv.disconnect();
        bodyOsc.disconnect();
        bodyEnv.disconnect();
      } catch {
        // Ignore
      }
    };
  }

  /**
   * Plays an authentic, non-musical physical Islamic Misbaha prayer-bead click
   * (Natural Olive-Wood / Kokka bead or Polished Yemeni Aqiq stone, or pure Silent Haptic),
   * with a tactile witness-bead (`حبة الشاهد`) double-grain knock on cycle completion (33 / 34 / 100).
   */
  playMisbahaBead(
    stepIndex = 0,
    enableHaptics = true,
    milestoneTarget = 33,
    modeOverride?: TasbihSoundMode
  ) {
    const target = Math.max(1, milestoneTarget);
    const isMilestone = stepIndex >= 0 && (stepIndex + 1) % target === 0;

    if (enableHaptics) {
      if (isMilestone) {
        void triggerNativeMilestoneHaptic();
      } else {
        void triggerNativeHapticTap(false);
      }
    }

    const mode = modeOverride ?? this.tasbihSoundMode;
    if (mode === 'silent') return;

    const ctx = this.ensureContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    // Tiny ±2% natural bead-to-bead wood/stone grain variation (strictly non-melodic!)
    const microGrain = [0.986, 1.012, 0.994, 1.016, 0.982, 1.006][Math.abs(stepIndex) % 6];

    if (mode === 'aqiq_stone') {
      this.schedulePhysicalBeadClick(ctx, now, {
        grainFreq: 1360 * microGrain,
        grainQ: 3.4,
        grainGain: 0.13,
        bodyStartHz: 305 * microGrain,
        bodyEndHz: 126,
        bodyGain: 0.11,
        decaySec: 0.018,
      });
      if (isMilestone) {
        this.schedulePhysicalBeadClick(ctx, now + 0.048, {
          grainFreq: 1080,
          grainQ: 3.1,
          grainGain: 0.15,
          bodyStartHz: 235,
          bodyEndHz: 96,
          bodyGain: 0.135,
          decaySec: 0.024,
        });
      }
      return;
    }

    // Default: 'olive_wood' — Warm natural Olive-Wood / Yusr Misbaha bead click
    this.schedulePhysicalBeadClick(ctx, now, {
      grainFreq: 940 * microGrain,
      grainQ: 2.7,
      grainGain: 0.145,
      bodyStartHz: 238 * microGrain,
      bodyEndHz: 94,
      bodyGain: 0.135,
      decaySec: 0.023,
    });

    // Witness Bead ('حبة الشاهد'): subtle secondary deeper wooden bead click on round completion
    if (isMilestone) {
      this.schedulePhysicalBeadClick(ctx, now + 0.05, {
        grainFreq: 740,
        grainQ: 2.5,
        grainGain: 0.16,
        bodyStartHz: 186,
        bodyEndHz: 78,
        bodyGain: 0.155,
        decaySec: 0.028,
      });
    }
  }

  /**
   * Whisper-quiet, non-musical physical matte micro-tap for UI navigation & controls.
   */
  playSoftUiTap(enableHaptics = false) {
    if (enableHaptics) {
      void triggerNativeHapticTap(false);
    }
    if (this.tasbihSoundMode === 'silent') return;
    const ctx = this.ensureContext();
    if (!ctx) return;
    this.schedulePhysicalBeadClick(ctx, ctx.currentTime, {
      grainFreq: 860,
      grainQ: 2.2,
      grainGain: 0.055,
      bodyStartHz: 195,
      bodyEndHz: 88,
      bodyGain: 0.05,
      decaySec: 0.014,
    });
  }

  /**
   * Backwards-compatible tactile feedback entry point across counters & sheets —
   * routed to the non-musical physical Misbaha / soft tactile engine (zero melodic scale).
   */
  playCrystalDroplet(stepIndex = 0, enableHaptics = true, milestoneTarget = 33) {
    if (!enableHaptics && milestoneTarget === 33) {
      this.playSoftUiTap(false);
      return;
    }
    this.playMisbahaBead(stepIndex, enableHaptics, milestoneTarget);
  }

  /**
   * Gentle Pre-Adhan / Suhoor / Iftar harmonic crystal chime (distinct from Adhan audio!).
   */
  playPreAdhanAlert() {
    const ctx = this.ensureContext();
    if (!ctx) return;

    const notes = [396, 528, 660, 792];
    const now = ctx.currentTime;
    notes.forEach((freq, idx) => {
      const start = now + idx * 0.22;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, start);
      gain.gain.setValueAtTime(0.0001, start);
      gain.gain.linearRampToValueAtTime(0.08, start + 0.04);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + 1.4);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(start);
      osc.stop(start + 1.45);
      osc.onended = () => {
        try {
          osc.disconnect();
          gain.disconnect();
        } catch {
          // Ignore
        }
      };
    });
  }

  private tryPlayHtmlAudioUrl(
    url: string,
    initialVolume?: number,
    playbackRate = 1.0
  ): Promise<HTMLAudioElement> {
    return new Promise((resolve, reject) => {
      const audio = new Audio();
      // Do NOT set crossOrigin='anonymous' because CDN/external audio servers omit CORS headers.
      audio.preload = 'auto';
      audio.setAttribute('playsinline', '');
      audio.setAttribute('webkit-playsinline', '');
      audio.volume = initialVolume ?? this.adhanVolume;
      audio.playbackRate = playbackRate;
      audio.src = url;

      let settled = false;
      const cleanupEarly = () => {
        audio.onplaying = null;
        audio.onerror = null;
      };

      const failTimer = window.setTimeout(() => {
        if (!settled) {
          settled = true;
          cleanupEarly();
          try {
            audio.pause();
            audio.src = '';
          } catch {
            // Ignore cleanup failure
          }
          reject(new Error('Audio timeout'));
        }
      }, 6500);

      audio.onerror = () => {
        if (!settled) {
          settled = true;
          clearTimeout(failTimer);
          cleanupEarly();
          reject(new Error('Audio failed to load'));
        }
      };

      audio
        .play()
        .then(() => {
          if (!settled) {
            settled = true;
            clearTimeout(failTimer);
            cleanupEarly();
            resolve(audio);
          }
        })
        .catch((err) => {
          if (!settled) {
            settled = true;
            clearTimeout(failTimer);
            cleanupEarly();
            reject(err);
          }
        });
    });
  }

  /**
   * Plays Muezzin recording with concurrency-safe request token, optional gentle fade-in (for Fajr),
   * and guaranteed offline fallback chain.
   */
  async playMuezzinPreview(
    muezzin: MuezzinProfile,
    isFajr = false,
    fullLength = false,
    options?: { fadeInSeconds?: number; maxDurationMs?: number; onEnded?: () => void }
  ): Promise<'local' | 'stream' | 'synthesized'> {
    this.stopQuranAyah();
    this.stopAdhan();
    this.setIOSAudioSessionType('playback');
    const myToken = ++this.adhanRequestToken;

    this.currentMuezzinId = muezzin.id;
    this.isAdhanPlaying = true;
    this.adhanCurrentTime = 0;
    this.adhanDuration = 0;
    this.emit();

    const localCandidate = isFajr ? muezzin.fajrLocalUrl : muezzin.localUrl;
    const streamCandidate = isFajr ? muezzin.fajrStreamUrl : muezzin.streamUrl;

    const candidates: Array<{ url: string; kind: 'local' | 'stream' }> = [];
    if (localCandidate) candidates.push({ url: localCandidate, kind: 'local' });
    if (streamCandidate && typeof navigator !== 'undefined' && navigator.onLine) {
      candidates.push({ url: streamCandidate, kind: 'stream' });
    }

    const presetFade =
      this.adhanAcousticPreset === 'fajr_warm'
        ? 10
        : this.adhanAcousticPreset === 'haram_reverb'
          ? 2
          : 0;
    const fadeSec = options?.fadeInSeconds ?? presetFade;
    const startVol = fadeSec > 0 ? Math.min(0.12, this.adhanVolume) : this.adhanVolume;

    for (const candidate of candidates) {
      try {
        const audio = await this.tryPlayHtmlAudioUrl(candidate.url, startVol);
        // Abort cleanly if another Adhan request or stopAdhan occurred while awaiting
        if (myToken !== this.adhanRequestToken || !this.isAdhanPlaying) {
          audio.pause();
          audio.src = '';
          return candidate.kind;
        }

        this.adhanElement = audio;
        this.adhanSourceKind = candidate.kind;
        this.adhanDuration = Number.isFinite(audio.duration) ? audio.duration : 0;
        this.updateMediaSession(
          isFajr ? 'أذان الفجر — مِشكاة' : 'الأذان — مِشكاة',
          muezzin.nameAr,
          {
            element: audio,
            onStop: () => this.stopAdhan(),
          }
        );

        if (fadeSec > 0) {
          const targetVol = this.adhanVolume;
          const steps = Math.max(8, Math.round(fadeSec * 10));
          let step = 0;
          this.adhanFadeTimer = window.setInterval(() => {
            step += 1;
            if (!this.adhanElement || this.adhanElement !== audio || step >= steps) {
              if (this.adhanElement === audio) audio.volume = targetVol;
              if (this.adhanFadeTimer !== null) {
                clearInterval(this.adhanFadeTimer);
                this.adhanFadeTimer = null;
              }
              return;
            }
            const t = step / steps;
            const curved = Math.pow(t, 1.6);
            audio.volume = Math.min(targetVol, startVol + (targetVol - startVol) * curved);
          }, 100);
        }

        audio.onloadedmetadata = () => {
          this.adhanDuration = Number.isFinite(audio.duration) ? audio.duration : 0;
          this.syncMediaPosition(audio);
          this.emit();
        };
        audio.ontimeupdate = () => {
          this.adhanCurrentTime = audio.currentTime;
          if (Number.isFinite(audio.duration)) {
            this.adhanDuration = audio.duration;
          }
          this.syncMediaPosition(audio);
          this.emit();
        };
        audio.onended = () => {
          this.stopAdhan();
          options?.onEnded?.();
        };
        audio.onerror = () => {
          if (this.adhanElement === audio) {
            this.stopAdhan();
          }
        };

        const limitMs = options?.maxDurationMs ?? (fullLength ? null : 30000);
        if (limitMs !== null) {
          this.adhanStopTimer = window.setTimeout(() => {
            this.stopAdhan();
          }, limitMs);
        }
        this.emit();
        return candidate.kind;
      } catch {
        // Continue to next audio candidate
      }
    }

    if (myToken !== this.adhanRequestToken) return 'synthesized';
    this.adhanSourceKind = 'synthesized';
    this.playOfflineMaqamPhrase(muezzin, isFajr);
    this.emit();
    return 'synthesized';
  }

  private playOfflineMaqamPhrase(muezzin: MuezzinProfile, isFajr: boolean) {
    const ctx = this.ensureContext();
    if (!ctx) {
      this.isAdhanPlaying = false;
      this.emit();
      return;
    }

    const masterGain = ctx.createGain();
    masterGain.gain.setValueAtTime(this.adhanVolume, ctx.currentTime);
    masterGain.connect(ctx.destination);
    this.synthAdhanGain = masterGain;
    this.synthAdhanOscs = [];

    const pattern = isFajr ? [0, 2, 3, 4, 3, 2, 1, 0] : [0, 3, 4, 5, 4, 2, 1, 0];
    const now = ctx.currentTime;

    pattern.forEach((step, idx) => {
      const ratio = muezzin.maqamRatios[step % muezzin.maqamRatios.length];
      const freq = muezzin.baseHz * ratio;
      const start = now + idx * 0.62;

      const osc = ctx.createOscillator();
      const subOsc = ctx.createOscillator();
      const filter = ctx.createBiquadFilter();
      const gain = ctx.createGain();

      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(freq, start);
      subOsc.type = 'sine';
      subOsc.frequency.setValueAtTime(freq * 0.5, start);

      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(820, start);
      filter.Q.setValueAtTime(2.5, start);

      gain.gain.setValueAtTime(0.0001, start);
      gain.gain.linearRampToValueAtTime(0.065, start + 0.14);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.72);

      osc.connect(filter);
      subOsc.connect(filter);
      filter.connect(gain);
      gain.connect(masterGain);

      osc.start(start);
      subOsc.start(start);
      osc.stop(start + 0.75);
      subOsc.stop(start + 0.75);
      this.synthAdhanOscs.push(osc, subOsc);

      osc.onended = () => {
        try {
          osc.disconnect();
          subOsc.disconnect();
          filter.disconnect();
          gain.disconnect();
        } catch {
          // Ignore
        }
      };
    });

    this.adhanStopTimer = window.setTimeout(() => {
      this.cleanupSynthAdhan();
      this.isAdhanPlaying = false;
      this.emit();
    }, pattern.length * 620 + 400);
  }

  private cleanupSynthAdhan() {
    for (const osc of this.synthAdhanOscs) {
      try {
        osc.stop();
        osc.disconnect();
      } catch {
        // Ignore already stopped
      }
    }
    this.synthAdhanOscs = [];
    if (this.synthAdhanGain) {
      try {
        this.synthAdhanGain.disconnect();
      } catch {
        // Ignore
      }
      this.synthAdhanGain = null;
    }
  }

  private clearMediaSessionHandlers() {
    if (typeof navigator === 'undefined' || !('mediaSession' in navigator)) return;
    try {
      navigator.mediaSession.playbackState = 'none';
      const actions: MediaSessionAction[] = [
        'play',
        'pause',
        'stop',
        'seekbackward',
        'seekforward',
        'previoustrack',
        'nexttrack',
      ];
      for (const act of actions) {
        navigator.mediaSession.setActionHandler(act, null);
      }
    } catch {
      // Ignore
    }
  }

  stopAdhan() {
    this.adhanRequestToken += 1;
    if (this.adhanStopTimer !== null) {
      clearTimeout(this.adhanStopTimer);
      this.adhanStopTimer = null;
    }
    if (this.adhanFadeTimer !== null) {
      clearInterval(this.adhanFadeTimer);
      this.adhanFadeTimer = null;
    }
    this.cleanupSynthAdhan();
    if (this.adhanElement) {
      this.adhanElement.onloadedmetadata = null;
      this.adhanElement.ontimeupdate = null;
      this.adhanElement.onended = null;
      this.adhanElement.pause();
      this.adhanElement.src = '';
      this.adhanElement = null;
    }
    const changed = this.isAdhanPlaying || this.adhanCurrentTime !== 0;
    this.isAdhanPlaying = false;
    this.adhanCurrentTime = 0;
    this.adhanDuration = 0;
    this.clearMediaSessionHandlers();
    if (!this.isQuranPlaying && !this.isAmbientRunning) {
      this.setIOSAudioSessionType('ambient');
    }
    if (changed) {
      this.emit();
    }
  }

  private syncMediaPosition(element: HTMLAudioElement) {
    if (typeof navigator === 'undefined' || !('mediaSession' in navigator)) return;
    if (typeof navigator.mediaSession.setPositionState !== 'function') return;
    const duration = element.duration;
    if (!Number.isFinite(duration) || duration <= 0) return;
    const position = Math.max(0, Math.min(duration, element.currentTime || 0));
    try {
      navigator.mediaSession.setPositionState({
        duration,
        playbackRate: element.playbackRate || 1,
        position,
      });
    } catch {
      // Some WebViews omit setPositionState bounds
    }
  }

  private generateLockScreenArtworkDataUrl(title: string, subtitle: string): string | null {
    if (typeof document === 'undefined') return null;
    // Strip per-ayah verse numbers (e.g. "· 2:145") from cache key so 512x512 PNG encoding
    // runs ONCE per Surah/Reciter instead of stalling the main thread 15-40ms on every Ayah!
    const normalizedTitle = title.replace(/\s*[·•-]\s*\d+:\d+.*$/, '').trim();
    const cacheKey = `${normalizedTitle}::${subtitle}`;
    const cached = this.lockArtworkCache.get(cacheKey);
    if (cached) return cached;

    try {
      const canvas = document.createElement('canvas');
      canvas.width = 512;
      canvas.height = 512;
      const ctx = canvas.getContext('2d');
      if (!ctx) return null;

      // Deep celestial gradient matching iOS Lock Screen & Dynamic Island Liquid Glass
      const bg = ctx.createLinearGradient(0, 0, 512, 512);
      bg.addColorStop(0, '#091226');
      bg.addColorStop(0.55, '#050812');
      bg.addColorStop(1, '#121d2e');
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, 512, 512);

      // Luminous golden radial aura
      const aura = ctx.createRadialGradient(256, 188, 12, 256, 188, 220);
      aura.addColorStop(0, 'rgba(230, 185, 128, 0.34)');
      aura.addColorStop(0.5, 'rgba(52, 211, 153, 0.12)');
      aura.addColorStop(1, 'rgba(5, 8, 18, 0)');
      ctx.fillStyle = aura;
      ctx.fillRect(0, 0, 512, 512);

      // Decorative double islamic frame
      ctx.strokeStyle = 'rgba(230, 185, 128, 0.38)';
      ctx.lineWidth = 3;
      ctx.strokeRect(26, 26, 460, 460);
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.12)';
      ctx.lineWidth = 1.5;
      ctx.strokeRect(38, 38, 436, 436);

      // Golden Crescent Moon Emblem (rendered on an offscreen canvas so destination-out never punches a hole through the gradient)
      const crescentCanvas = document.createElement('canvas');
      crescentCanvas.width = 120;
      crescentCanvas.height = 120;
      const cctx = crescentCanvas.getContext('2d');
      if (cctx) {
        cctx.beginPath();
        cctx.arc(60, 60, 44, 0, Math.PI * 2);
        cctx.fillStyle = '#FDE68A';
        cctx.fill();
        cctx.globalCompositeOperation = 'destination-out';
        cctx.beginPath();
        cctx.arc(77, 48, 38, 0, Math.PI * 2);
        cctx.fill();
        ctx.drawImage(crescentCanvas, 256 - 60, 148 - 60);
      }

      // Title (Surah + Ayah or Prayer Name)
      ctx.direction = /[\u0600-\u06FF]/.test(title) ? 'rtl' : 'ltr';
      ctx.fillStyle = '#FFFFFF';
      ctx.textAlign = 'center';
      ctx.font = '700 34px "Amiri", "Cairo", system-ui, -apple-system, sans-serif';
      ctx.fillText(title.slice(0, 32), 256, 276, 420);

      // Subtitle (Reciter or Muezzin)
      ctx.direction = /[\u0600-\u06FF]/.test(subtitle) ? 'rtl' : 'ltr';
      ctx.fillStyle = 'rgba(253, 230, 138, 0.92)';
      ctx.font = '600 22px "Cairo", system-ui, -apple-system, sans-serif';
      ctx.fillText(subtitle.slice(0, 38), 256, 330, 410);

      // Brand Footer
      ctx.direction = 'rtl';
      ctx.fillStyle = 'rgba(167, 243, 208, 0.78)';
      ctx.font = '600 18px system-ui, -apple-system, sans-serif';
      ctx.fillText('مِشكاة · Mishkah Spiritual', 256, 442);

      const url = canvas.toDataURL('image/png');
      if (this.lockArtworkCache.size >= 6) {
        const oldest = this.lockArtworkCache.keys().next().value;
        if (oldest) this.lockArtworkCache.delete(oldest);
      }
      this.lockArtworkCache.set(cacheKey, url);
      return url;
    } catch {
      return null;
    }
  }

  private updateMediaSession(
    title: string,
    artist: string,
    opts?: {
      element?: HTMLAudioElement;
      onStop?: () => void;
      onPrev?: () => void;
      onNext?: () => void;
    }
  ) {
    if (typeof navigator === 'undefined' || !('mediaSession' in navigator)) return;
    try {
      const resolveArt = (rel: string) =>
        typeof window !== 'undefined' && window.location?.origin
          ? new URL(rel, window.location.origin).href
          : rel;
      const dynamicArt = this.generateLockScreenArtworkDataUrl(title, artist);
      navigator.mediaSession.metadata = new MediaMetadata({
        title,
        artist,
        album: 'مِشكاة | Mishkah',
        artwork: dynamicArt
          ? [
              { src: dynamicArt, sizes: '512x512', type: 'image/png' },
              { src: resolveArt('/apple-touch-icon.png'), sizes: '180x180', type: 'image/png' },
            ]
          : [
              { src: resolveArt('/apple-touch-icon.png'), sizes: '180x180', type: 'image/png' },
              { src: resolveArt('/icons/mishkah-icon-192.png'), sizes: '192x192', type: 'image/png' },
              { src: resolveArt('/icons/mishkah-icon-512.png'), sizes: '512x512', type: 'image/png' },
            ],
      });
      navigator.mediaSession.playbackState = 'playing';

      navigator.mediaSession.setActionHandler('play', () => {
        if (opts?.element) {
          void opts.element.play().catch(() => {});
          navigator.mediaSession.playbackState = 'playing';
          if (opts.element === this.quranElement) {
            this.isQuranPlaying = true;
          } else if (opts.element === this.adhanElement) {
            this.isAdhanPlaying = true;
          }
          this.emit();
        }
      });
      navigator.mediaSession.setActionHandler('pause', () => {
        if (opts?.element && !opts.element.paused) {
          opts.element.pause();
          navigator.mediaSession.playbackState = 'paused';
          if (opts.element === this.quranElement) {
            this.isQuranPlaying = false;
          } else if (opts.element === this.adhanElement) {
            this.isAdhanPlaying = false;
          }
          this.emit();
        } else {
          opts?.onStop?.();
        }
      });
      navigator.mediaSession.setActionHandler('stop', () => {
        opts?.onStop?.();
      });
      navigator.mediaSession.setActionHandler('seekbackward', (details) => {
        if (opts?.element) {
          opts.element.currentTime = Math.max(
            0,
            opts.element.currentTime - (details.seekOffset ?? 10)
          );
          this.syncMediaPosition(opts.element);
        }
      });
      navigator.mediaSession.setActionHandler('seekforward', (details) => {
        if (opts?.element && Number.isFinite(opts.element.duration)) {
          opts.element.currentTime = Math.min(
            opts.element.duration,
            opts.element.currentTime + (details.seekOffset ?? 10)
          );
          this.syncMediaPosition(opts.element);
        }
      });
      navigator.mediaSession.setActionHandler('previoustrack', opts?.onPrev ?? null);
      navigator.mediaSession.setActionHandler('nexttrack', opts?.onNext ?? null);
    } catch {
      // MediaSession not supported in this runtime
    }
  }

  private buildQuranAyahUrl(reciter: QuranReciterProfile, globalAyahNumber: number): string {
    return `https://cdn.islamic.network/quran/audio/${reciter.bitrate}/${reciter.id}/${globalAyahNumber}.mp3`;
  }

  private ensureQuranDecks(): [HTMLAudioElement, HTMLAudioElement] | null {
    if (typeof window === 'undefined' || typeof Audio === 'undefined') return null;
    if (!this.quranDecks) {
      const a = new Audio();
      const b = new Audio();
      a.preload = 'auto';
      b.preload = 'auto';
      a.setAttribute('playsinline', '');
      a.setAttribute('webkit-playsinline', '');
      b.setAttribute('playsinline', '');
      b.setAttribute('webkit-playsinline', '');
      this.quranDecks = [a, b];
    }
    return this.quranDecks;
  }

  private primeQuranDecksOnGesture() {
    if (this.quranDecksPrimed || this.isQuranPlaying) return;
    const decks = this.ensureQuranDecks();
    if (!decks) return;
    for (const deck of decks) {
      if (deck.src && deck.src !== SILENT_AUDIO_DATA_URI) continue;
      deck.muted = true;
      deck.src = SILENT_AUDIO_DATA_URI;
      void deck
        .play()
        .then(() => {
          this.quranDecksPrimed = true;
          if (deck.src === SILENT_AUDIO_DATA_URI) {
            deck.pause();
            deck.src = '';
            deck.muted = false;
          }
        })
        .catch(() => {
          if (deck.src === SILENT_AUDIO_DATA_URI) {
            deck.src = '';
            deck.muted = false;
          }
        });
    }
  }

  private clearQuranLookahead() {
    this.quranLookahead.forEach((audio) => {
      try {
        audio.src = '';
      } catch {
        // Ignore cleanup
      }
    });
    this.quranLookahead.clear();
  }

  private preloadUpcomingQuran(upcoming: QuranAyahPlaybackItem[]) {
    const decks = this.ensureQuranDecks();
    if (!decks) return;

    const standbyIdx = (1 - this.activeQuranDeckIdx) as 0 | 1;
    const standbyDeck = decks[standbyIdx];

    if (upcoming.length === 0) {
      if (this.preloadedDeckUrl) {
        this.preloadedDeckUrl = null;
        standbyDeck.ontimeupdate = null;
        standbyDeck.onended = null;
        standbyDeck.onerror = null;
        standbyDeck.pause();
        standbyDeck.src = '';
      }
      return;
    }

    const next1 = upcoming[0];
    const url1 = this.buildQuranAyahUrl(next1.reciter, next1.globalAyahNumber);
    if (this.preloadedDeckUrl !== url1 || standbyDeck.error != null) {
      standbyDeck.ontimeupdate = null;
      standbyDeck.onended = null;
      standbyDeck.onerror = null;
      standbyDeck.pause();
      standbyDeck.muted = false;
      standbyDeck.preload = 'auto';
      standbyDeck.volume = this.adhanVolume;
      standbyDeck.playbackRate = this.quranPlaybackRate;
      standbyDeck.src = url1;
      this.preloadedDeckUrl = url1;
      try {
        standbyDeck.load();
      } catch {
        // Ignore browser preload hints
      }
    }

    // Also warm Ayah N+2 in background HTTP cache for rapid short-verse sequences
    const next2 = upcoming[1];
    if (next2) {
      const url2 = this.buildQuranAyahUrl(next2.reciter, next2.globalAyahNumber);
      if (!this.quranLookahead.has(url2)) {
        if (this.quranLookahead.size >= 2) {
          const firstKey = this.quranLookahead.keys().next().value;
          if (firstKey) {
            const oldAudio = this.quranLookahead.get(firstKey);
            if (oldAudio) oldAudio.src = '';
            this.quranLookahead.delete(firstKey);
          }
        }
        const warm = new Audio();
        warm.preload = 'auto';
        warm.src = url2;
        try {
          warm.load();
        } catch {
          // Ignore preload failure
        }
        this.quranLookahead.set(url2, warm);
      }
    }
  }

  /**
   * Refreshes standby audio preloading (e.g. when toggling continuous playback or changing reciter mid-verse).
   */
  refreshQuranPreloads() {
    if (!this.isQuranPlaying || !this.activeQuranVerseKey || !this.activeQuranParams?.resolveUpcoming) {
      return;
    }
    const upcoming = this.activeQuranParams.resolveUpcoming(this.activeQuranVerseKey);
    this.preloadUpcomingQuran(upcoming);
  }

  private getQuranLoadFailureMessage(locale: 'ar' | 'fr' | 'en' | 'tr' | 'id' | 'ur'): string {
    return locale === 'fr'
      ? 'Impossible de charger cette récitation — essayez un autre récitateur ou vérifiez la connexion.'
      : locale === 'en'
        ? 'Could not load Ayah recitation right now — try another reciter or check your network.'
        : 'تعذر تحميل تلاوة هذه الآية الآن — جرب قارئًا آخر أو تحقق من الشبكة.';
  }

  private startQuranProgressTicker() {
    this.stopQuranProgressTicker();
    if (typeof window === 'undefined') return;
    this.quranProgressTimer = window.setInterval(() => {
      const el = this.quranElement;
      if (!el || !this.isQuranPlaying) return;
      const dur = Number.isFinite(el.duration) && el.duration > 0 ? el.duration : 0;
      const cur = Math.max(0, el.currentTime || 0);
      const nextRatio = dur > 0 ? Math.min(1, cur / dur) : 0;
      if (Math.abs(nextRatio - this.quranProgress) >= 0.015 || Math.abs(cur - this.quranCurrentTime) >= 0.2) {
        this.quranProgress = nextRatio;
        this.quranCurrentTime = cur;
        this.quranDuration = dur;
        this.emit();
      }
    }, 150);
  }

  private stopQuranProgressTicker() {
    if (this.quranProgressTimer !== null && typeof window !== 'undefined') {
      window.clearInterval(this.quranProgressTimer);
      this.quranProgressTimer = null;
    }
    this.quranProgress = 0;
    this.quranCurrentTime = 0;
    this.quranDuration = 0;
  }

  skipNextQuranAyah(): boolean {
    if (!this.isQuranPlaying || !this.activeQuranVerseKey || !this.activeQuranParams?.resolveUpcoming) {
      return false;
    }
    const baseParams = this.activeQuranParams;
    const upcoming = baseParams.resolveUpcoming?.(this.activeQuranVerseKey) ?? [];
    const nextItem = upcoming[0];
    if (!nextItem) return false;
    void this.playQuranAyah({
      ...baseParams,
      ...nextItem,
    }).then((ok) => {
      if (ok) baseParams.onItemStarted?.(nextItem);
    });
    return true;
  }

  skipPrevQuranAyah(): boolean {
    if (!this.isQuranPlaying || !this.activeQuranVerseKey || !this.activeQuranParams) {
      return false;
    }
    if (this.quranElement && this.quranElement.currentTime > 3.5) {
      this.quranElement.currentTime = 0;
      this.quranProgress = 0;
      this.emit();
      return true;
    }
    const baseParams = this.activeQuranParams;
    const prevItem = baseParams.resolvePrevious?.(this.activeQuranVerseKey);
    if (!prevItem) {
      if (this.quranElement) {
        this.quranElement.currentTime = 0;
        this.quranProgress = 0;
        this.emit();
      }
      return true;
    }
    void this.playQuranAyah({
      ...baseParams,
      ...prevItem,
    }).then((ok) => {
      if (ok) baseParams.onItemStarted?.(prevItem);
    });
    return true;
  }

  private attachQuranDeckPlayback(
    deck: HTMLAudioElement,
    item: QuranAyahPlaybackItem,
    params: PlayQuranAyahParams,
    myToken: number,
    initialRemainingLoops: number
  ) {
    let remainingLoops = Math.max(0, initialRemainingLoops);
    const locale = params.locale || 'ar';
    this.activeSurahLabel = item.surahLabel ?? null;
    this.quranProgress = 0;
    this.quranCurrentTime = 0;
    this.quranDuration = Number.isFinite(deck.duration) && deck.duration > 0 ? deck.duration : 0;
    this.startQuranProgressTicker();

    this.updateMediaSession(
      item.surahLabel ? `${item.surahLabel} (${item.verseKey})` : `آية ${item.verseKey}`,
      item.reciter.nameAr,
      {
        element: deck,
        onStop: () => this.stopQuranAyah(true),
        onPrev: () => {
          this.skipPrevQuranAyah();
        },
        onNext: () => {
          this.skipNextQuranAyah();
        },
      }
    );

    deck.ontimeupdate = () => {
      this.syncMediaPosition(deck);
    };

    deck.onerror = () => {
      if (myToken !== this.quranRequestToken || this.quranElement !== deck) return;
      this.quranElement = null;
      this.clearMediaSessionHandlers();
      this.isQuranPlaying = false;
      this.activeQuranVerseKey = null;
      this.activeQuranParams = null;
      this.quranStatusNote = this.getQuranLoadFailureMessage(locale);
      this.emit();
      params.onFailed?.(this.quranStatusNote);
    };

    deck.onended = () => {
      if (myToken !== this.quranRequestToken || !this.isQuranPlaying || this.activeQuranVerseKey !== item.verseKey) {
        return;
      }

      if (remainingLoops > 0) {
        remainingLoops -= 1;
        deck.currentTime = 0;
        void deck.play().catch(() => {
          if (myToken !== this.quranRequestToken) return;
          if (this.quranElement === deck) this.quranElement = null;
          this.isQuranPlaying = false;
          this.activeQuranVerseKey = null;
          this.activeQuranParams = null;
          this.emit();
          params.onEnded?.();
        });
        return;
      }

      const upcoming = params.resolveUpcoming?.(item.verseKey) ?? [];
      const nextItem = upcoming[0];

      // Stop automatically at end of Surah when Sleep Timer is set to 'end-of-surah'
      const curSurahPrefix = item.verseKey.split(':')[0];
      const nextSurahPrefix = nextItem?.verseKey.split(':')[0];
      if (
        this.sleepTimerMode === 'end-of-surah' &&
        (!nextItem || nextSurahPrefix !== curSurahPrefix)
      ) {
        this.setSleepTimer('off');
        this.stopQuranAyah(true);
        params.onEnded?.();
        return;
      }

      if (nextItem) {
        const decks = this.ensureQuranDecks();
        const remoteNextUrl = this.buildQuranAyahUrl(nextItem.reciter, nextItem.globalAyahNumber);
        const nextIdx = (1 - this.activeQuranDeckIdx) as 0 | 1;
        const nextDeck = decks ? decks[nextIdx] : deck;

        // Detach finished deck cleanly
        deck.ontimeupdate = null;
        deck.onended = null;
        deck.onerror = null;

        void (async () => {
          const playableNextUrl = await this.resolvePlayableQuranUrl(remoteNextUrl);
          if (myToken !== this.quranRequestToken || !this.isQuranPlaying) return;
          if (!playableNextUrl) {
            this.clearMediaSessionHandlers();
            this.isQuranPlaying = false;
            this.activeQuranVerseKey = null;
            this.activeQuranParams = null;
            this.quranStatusNote = this.getQuranLoadFailureMessage(locale);
            this.emit();
            params.onFailed?.(this.quranStatusNote);
            return;
          }

          this.activeQuranDeckIdx = nextIdx;
          const usePreloaded =
            playableNextUrl === remoteNextUrl &&
            this.preloadedDeckUrl === remoteNextUrl &&
            nextDeck.error == null;
          if (!usePreloaded) {
            nextDeck.pause();
            nextDeck.src = playableNextUrl;
          }
          this.preloadedDeckUrl = null;
          nextDeck.muted = false;
          nextDeck.volume = this.adhanVolume;
          nextDeck.playbackRate = this.quranPlaybackRate;
          if (nextDeck.currentTime > 0) {
            try {
              nextDeck.currentTime = 0;
            } catch {
              // Ignore seek before metadata
            }
          }

          this.quranElement = nextDeck;
          this.activeQuranVerseKey = nextItem.verseKey;
          this.activeReciterId = nextItem.reciter.id;

          const rawRepeat = params.getRepeatCount?.() ?? params.repeatCount ?? 1;
          const nextLoops = rawRepeat >= 99 ? Number.POSITIVE_INFINITY : Math.max(0, rawRepeat - 1);
          this.attachQuranDeckPlayback(nextDeck, nextItem, params, myToken, nextLoops);
          this.emit();
          params.onItemStarted?.(nextItem);

          if (typeof navigator === 'undefined' || navigator.onLine) {
            this.preloadUpcomingQuran(upcoming.slice(1));
          }

          void nextDeck.play().catch(() => {
            if (myToken !== this.quranRequestToken || !this.isQuranPlaying) return;
            nextDeck.ontimeupdate = null;
            nextDeck.onended = null;
            nextDeck.onerror = null;
            this.activeQuranDeckIdx = (1 - nextIdx) as 0 | 1;
            deck.muted = false;
            deck.preload = 'auto';
            deck.volume = this.adhanVolume;
            deck.playbackRate = this.quranPlaybackRate;
            deck.src = playableNextUrl;
            this.preloadedDeckUrl = null;
            this.quranElement = deck;
            this.attachQuranDeckPlayback(deck, nextItem, params, myToken, nextLoops);
            void deck.play().catch(() => {
              if (myToken !== this.quranRequestToken) return;
              if (this.quranElement === deck) this.quranElement = null;
              this.clearMediaSessionHandlers();
              this.isQuranPlaying = false;
              this.activeQuranVerseKey = null;
              this.activeQuranParams = null;
              this.quranStatusNote = this.getQuranLoadFailureMessage(locale);
              this.emit();
              params.onFailed?.(this.quranStatusNote);
            });
          });
        })();
        return;
      }

      deck.ontimeupdate = null;
      deck.onended = null;
      deck.onerror = null;
      const handledByCaller = Boolean(params.onEndReached?.(item));
      if (!handledByCaller) {
        if (this.quranElement === deck) {
          this.quranElement = null;
        }
        this.clearMediaSessionHandlers();
        this.isQuranPlaying = false;
        this.activeQuranVerseKey = null;
        this.activeQuranParams = null;
        this.emit();
        params.onEnded?.();
      }
    };
  }

  /**
   * Streams Quran Ayah recitation by global Ayah number (1..6236) for verified Qaris.
   * Uses a dual pre-buffered deck pipeline for instant, gapless transitions between sequential Ayahs.
   */
  async playQuranAyah(params: PlayQuranAyahParams): Promise<boolean> {
    this.stopAdhan();
    const remoteUrl = this.buildQuranAyahUrl(params.reciter, params.globalAyahNumber);
    // Preserve standby preloaded deck if it already matches the requested Ayah
    const preserveStandby = this.preloadedDeckUrl === remoteUrl;
    this.stopQuranAyah(false, preserveStandby);
    this.setIOSAudioSessionType('playback');
    const myToken = ++this.quranRequestToken;

    const locale = params.locale || 'ar';
    if (typeof window === 'undefined') return false;

    const playableUrl = await this.resolvePlayableQuranUrl(remoteUrl);
    if (myToken !== this.quranRequestToken) return false;
    if (!playableUrl) {
      this.quranStatusNote =
        locale === 'fr'
          ? 'Récitation non mise en cache — connectez-vous ou téléchargez la sourate hors ligne.'
          : locale === 'en'
            ? 'Recitation not cached yet — go online or pre-download this Surah for offline listening.'
            : 'تلاوة هذه الآية غير محفوظة أوفلاين بعد — اتصل بالإنترنت أو نزّل صوت السورة للاستماع أوفلاين.';
      this.emit();
      params.onFailed?.(this.quranStatusNote);
      return false;
    }

    const decks = this.ensureQuranDecks();
    if (!decks) return false;

    this.activeQuranParams = params;
    this.activeQuranVerseKey = params.verseKey;
    this.activeReciterId = params.reciter.id;
    if (typeof params.playbackRate === 'number') {
      this.quranPlaybackRate = Math.max(0.75, Math.min(1.5, params.playbackRate));
    }
    this.isQuranPlaying = true;
    this.quranStatusNote = null;
    this.emit();

    const standbyIdx = (1 - this.activeQuranDeckIdx) as 0 | 1;
    if (
      playableUrl === remoteUrl &&
      this.preloadedDeckUrl === remoteUrl &&
      decks[standbyIdx].error == null
    ) {
      this.activeQuranDeckIdx = standbyIdx;
      this.preloadedDeckUrl = null;
    }

    const activeDeck = decks[this.activeQuranDeckIdx];
    activeDeck.ontimeupdate = null;
    activeDeck.onended = null;
    activeDeck.onerror = null;
    activeDeck.muted = false;
    activeDeck.preload = 'auto';
    activeDeck.volume = this.adhanVolume;
    activeDeck.playbackRate = this.quranPlaybackRate;
    if (activeDeck.src !== playableUrl) {
      activeDeck.src = playableUrl;
    } else if (activeDeck.currentTime > 0) {
      try {
        activeDeck.currentTime = 0;
      } catch {
        // Ignore seek before metadata
      }
    }

    const totalRepeats = params.getRepeatCount?.() ?? params.repeatCount ?? 1;
    const initialLoops = totalRepeats >= 99 ? Number.POSITIVE_INFINITY : Math.max(0, totalRepeats - 1);
    this.quranElement = activeDeck;
    this.attachQuranDeckPlayback(activeDeck, params, params, myToken, initialLoops);

    // Preload upcoming N+1 and N+2 immediately in parallel with initial play() when online
    if (params.resolveUpcoming && (typeof navigator === 'undefined' || navigator.onLine)) {
      this.preloadUpcomingQuran(params.resolveUpcoming(params.verseKey));
    }

    try {
      await activeDeck.play();
      if (
        myToken !== this.quranRequestToken ||
        this.activeQuranVerseKey !== params.verseKey ||
        !this.isQuranPlaying
      ) {
        activeDeck.pause();
        return false;
      }
      return true;
    } catch {
      if (myToken !== this.quranRequestToken) return false;
      if (this.quranElement === activeDeck) {
        this.quranElement = null;
      }
      this.clearMediaSessionHandlers();
      this.isQuranPlaying = false;
      this.activeQuranVerseKey = null;
      this.activeQuranParams = null;
      this.quranStatusNote = this.getQuranLoadFailureMessage(locale);
      this.emit();
      params.onFailed?.(this.quranStatusNote);
      return false;
    }
  }

  stopQuranAyah(notify = true, preserveStandby = false) {
    this.quranRequestToken += 1;
    this.activeQuranParams = null;
    if (!preserveStandby) {
      this.preloadedDeckUrl = null;
    }
    this.stopQuranProgressTicker();
    if (this.quranElement) {
      this.quranElement.ontimeupdate = null;
      this.quranElement.onended = null;
      this.quranElement.onerror = null;
      this.quranElement.pause();
      this.quranElement.src = '';
      this.quranElement = null;
    }
    if (this.quranDecks) {
      const standbyIdx = (1 - this.activeQuranDeckIdx) as 0 | 1;
      this.quranDecks.forEach((deck, idx) => {
        if (preserveStandby && idx === standbyIdx) return;
        deck.ontimeupdate = null;
        deck.onended = null;
        deck.onerror = null;
        if (deck.src) {
          deck.pause();
          deck.src = '';
        }
      });
    }
    this.clearQuranLookahead();
    this.revokeAllTempBlobUrls();
    this.clearMediaSessionHandlers();
    this.isQuranPlaying = false;
    this.activeQuranVerseKey = null;
    this.activeSurahLabel = null;
    if (!this.isAdhanPlaying && !this.isAmbientRunning) {
      this.setIOSAudioSessionType('ambient');
    }
    if (notify) this.emit();
  }

  /**
   * Toggles the procedural Spatial Soundscape with 4 DSP nature/spiritual scenes:
   * - haramain: Night courtyard breeze + 528Hz harmonic drone
   * - rain: Gentle soothing rainfall + distant crystal rain droplets + warm pad
   * - fajr: Crisp dawn air + luminous morning shimmer + soft dew chimes
   * - desert: Deep desert night wind + contemplative low fifths
   */
  toggleSpatialSoundscape(forceState?: boolean): boolean {
    const nextState = forceState !== undefined ? forceState : !this.isAmbientRunning;
    if (nextState === this.isAmbientRunning) return this.isAmbientRunning;

    if (!nextState) {
      this.stopAmbient();
      return false;
    }

    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent('mishkah-stop-sakinah'));
    }

    const ctx = this.ensureContext();
    if (!ctx) return false;

    const now = ctx.currentTime;
    const masterGain = ctx.createGain();
    masterGain.gain.setValueAtTime(0.0001, now);
    masterGain.gain.linearRampToValueAtTime(0.19, now + 2.0);
    masterGain.connect(ctx.destination);

    let noiseBuffer = this.cachedNoiseBuffer;
    if (!noiseBuffer || noiseBuffer.sampleRate !== ctx.sampleRate) {
      const bufferSize = ctx.sampleRate * 4;
      noiseBuffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
      const data = noiseBuffer.getChannelData(0);
      let b0 = 0, b1 = 0, b2 = 0;
      for (let i = 0; i < bufferSize; i++) {
        const white = Math.random() * 2 - 1;
        b0 = 0.997 * b0 + white * 0.029;
        b1 = 0.985 * b1 + white * 0.032;
        b2 = 0.95 * b2 + white * 0.048;
        data[i] = (b0 + b1 + b2 + white * 0.015) * 0.28;
      }
      this.cachedNoiseBuffer = noiseBuffer;
    }

    const sceneConfigs: Record<
      AmbientSceneId,
      {
        filterType: BiquadFilterType;
        baseFreq: number;
        q: number;
        lfoRate: number;
        lfoDepth: number;
        breezeScale: number;
        freqs: number[];
      }
    > = {
      haramain: {
        filterType: 'bandpass',
        baseFreq: 340,
        q: 0.9,
        lfoRate: 0.08,
        lfoDepth: 140,
        breezeScale: 0.34,
        freqs: [132, 198, 264],
      },
      rain: {
        filterType: 'lowpass',
        baseFreq: 1150,
        q: 0.55,
        lfoRate: 0.14,
        lfoDepth: 260,
        breezeScale: 0.52,
        freqs: [110, 165, 220],
      },
      fajr: {
        filterType: 'bandpass',
        baseFreq: 520,
        q: 1.1,
        lfoRate: 0.06,
        lfoDepth: 120,
        breezeScale: 0.28,
        freqs: [176, 264, 352],
      },
      desert: {
        filterType: 'lowpass',
        baseFreq: 240,
        q: 1.25,
        lfoRate: 0.05,
        lfoDepth: 85,
        breezeScale: 0.42,
        freqs: [98, 147, 196],
      },
    };

    const cfg = sceneConfigs[this.ambientScene] || sceneConfigs.haramain;
    this.activeBreezeScale = cfg.breezeScale;

    const noiseSource = ctx.createBufferSource();
    noiseSource.buffer = noiseBuffer;
    noiseSource.loop = true;

    const breezeFilter = ctx.createBiquadFilter();
    breezeFilter.type = cfg.filterType;
    breezeFilter.frequency.setValueAtTime(cfg.baseFreq, now);
    breezeFilter.Q.setValueAtTime(cfg.q, now);

    const breezeLfo = ctx.createOscillator();
    const breezeLfoGain = ctx.createGain();
    breezeLfo.frequency.setValueAtTime(cfg.lfoRate, now);
    breezeLfoGain.gain.setValueAtTime(cfg.lfoDepth, now);
    breezeLfo.connect(breezeLfoGain);
    breezeLfoGain.connect(breezeFilter.frequency);

    const breezeGain = ctx.createGain();
    breezeGain.gain.setValueAtTime(cfg.breezeScale * this.savedBreezeLevel, now);
    this.breezeMixGain = breezeGain;
    this.droneMixNodes = [];

    noiseSource.connect(breezeFilter);
    breezeFilter.connect(breezeGain);
    breezeGain.connect(masterGain);

    const sourceNodes: AudioNode[] = [noiseSource, breezeLfo];

    cfg.freqs.forEach((f, idx) => {
      const osc = ctx.createOscillator();
      const oscGain = ctx.createGain();
      const panner = ctx.createStereoPanner();

      osc.type = idx === 0 ? 'sine' : 'triangle';
      osc.frequency.setValueAtTime(f, now);
      panner.pan.setValueAtTime(idx === 1 ? -0.35 : idx === 2 ? 0.35 : 0, now);
      const weight = idx === 0 ? 0.14 : 0.055;
      oscGain.gain.setValueAtTime(weight * this.savedDroneLevel, now);
      this.droneMixNodes.push({ gain: oscGain, weight });

      osc.connect(oscGain);
      oscGain.connect(panner);
      panner.connect(masterGain);
      osc.start(now);
      sourceNodes.push(osc);
    });

    noiseSource.start(now);
    breezeLfo.start(now);

    if (this.ambientDropTimer !== null && typeof window !== 'undefined') {
      window.clearInterval(this.ambientDropTimer);
      this.ambientDropTimer = null;
    }
    if (
      (this.ambientScene === 'rain' || this.ambientScene === 'fajr') &&
      typeof window !== 'undefined'
    ) {
      const intervalMs = this.ambientScene === 'rain' ? 1900 : 3800;
      this.ambientDropTimer = window.setInterval(() => {
        if (!this.isAmbientRunning || !this.ctx || this.ctx.state !== 'running') return;
        const t = this.ctx.currentTime;
        const dropOsc = this.ctx.createOscillator();
        const dropGain = this.ctx.createGain();
        const base =
          this.ambientScene === 'rain'
            ? 740 + Math.random() * 480
            : 1056 + (Math.floor(Math.random() * 3) * 132);
        dropOsc.type = 'sine';
        dropOsc.frequency.setValueAtTime(base, t);
        if (this.ambientScene === 'rain') {
          dropOsc.frequency.exponentialRampToValueAtTime(base * 1.32, t + 0.09);
        }
        const amp = 0.022 * this.savedBreezeLevel;
        dropGain.gain.setValueAtTime(0.0001, t);
        dropGain.gain.linearRampToValueAtTime(Math.max(0.001, amp), t + 0.015);
        dropGain.gain.exponentialRampToValueAtTime(0.0001, t + 0.38);
        dropOsc.connect(dropGain);
        dropGain.connect(masterGain);
        dropOsc.onended = () => {
          try {
            dropOsc.disconnect();
            dropGain.disconnect();
          } catch {
            // Ignore
          }
        };
        dropOsc.start(t);
        dropOsc.stop(t + 0.42);
      }, intervalMs);
    }

    this.ambientNodes = { masterGain, sourceNodes };
    this.isAmbientRunning = true;
    this.emit();
    return true;
  }

  getAmbientScene(): AmbientSceneId {
    return this.ambientScene;
  }

  setAmbientScene(scene: AmbientSceneId, autoPlayIfIdle = false) {
    const valid: AmbientSceneId = ['haramain', 'rain', 'fajr', 'desert'].includes(scene)
      ? scene
      : 'haramain';
    if (this.ambientSwitchTimer !== null && typeof window !== 'undefined') {
      window.clearTimeout(this.ambientSwitchTimer);
      this.ambientSwitchTimer = null;
    }
    const wasRunning = this.isAmbientRunning;
    this.ambientScene = valid;
    if (wasRunning) {
      this.stopAmbient();
      this.ambientSwitchTimer = window.setTimeout(() => {
        this.ambientSwitchTimer = null;
        if (!this.isAmbientRunning) {
          this.toggleSpatialSoundscape(true);
        }
      }, 120);
    } else if (autoPlayIfIdle) {
      this.toggleSpatialSoundscape(true);
    } else {
      this.emit();
    }
  }

  getAmbientMix(): { breeze: number; drone: number } {
    return { breeze: this.savedBreezeLevel, drone: this.savedDroneLevel };
  }

  setAmbientMix(mix: { breeze?: number; drone?: number }) {
    if (typeof mix.breeze === 'number' && Number.isFinite(mix.breeze)) {
      this.savedBreezeLevel = Math.max(0, Math.min(1, mix.breeze));
      if (this.breezeMixGain && this.ctx) {
        this.breezeMixGain.gain.setTargetAtTime(
          this.activeBreezeScale * this.savedBreezeLevel,
          this.ctx.currentTime,
          0.08
        );
      }
    }
    if (typeof mix.drone === 'number' && Number.isFinite(mix.drone)) {
      this.savedDroneLevel = Math.max(0, Math.min(1, mix.drone));
      if (this.ctx) {
        for (const item of this.droneMixNodes) {
          item.gain.gain.setTargetAtTime(item.weight * this.savedDroneLevel, this.ctx.currentTime, 0.08);
        }
      }
    }
  }

  /**
   * Gentle crystal completion chime for Khushu / Qiyam meditation timer.
   */
  playSessionChime() {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const notes = [528, 660, 792, 1056];
    notes.forEach((freq, i) => {
      const t = now + i * 0.18;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, t);
      gain.gain.setValueAtTime(0.0001, t);
      gain.gain.linearRampToValueAtTime(0.09, t + 0.03);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + 1.6);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(t);
      osc.stop(t + 1.65);
      osc.onended = () => {
        try {
          osc.disconnect();
          gain.disconnect();
        } catch {
          // Ignore
        }
      };
    });
  }

  private stopAmbient() {
    if (this.ambientSwitchTimer !== null && typeof window !== 'undefined') {
      window.clearTimeout(this.ambientSwitchTimer);
      this.ambientSwitchTimer = null;
    }
    if (this.ambientDropTimer !== null && typeof window !== 'undefined') {
      window.clearInterval(this.ambientDropTimer);
      this.ambientDropTimer = null;
    }
    this.breezeMixGain = null;
    this.droneMixNodes = [];
    if (!this.ambientNodes || !this.ctx) {
      this.isAmbientRunning = false;
      this.emit();
      return;
    }

    const { masterGain, sourceNodes } = this.ambientNodes;
    const now = this.ctx.currentTime;
    try {
      masterGain.gain.cancelScheduledValues(now);
      masterGain.gain.setValueAtTime(masterGain.gain.value, now);
      masterGain.gain.linearRampToValueAtTime(0.0001, now + 0.8);
      setTimeout(() => {
        sourceNodes.forEach((n) => {
          try {
            if ('stop' in n && typeof (n as OscillatorNode).stop === 'function') {
              (n as OscillatorNode).stop();
            }
            n.disconnect();
          } catch {
            // Ignore already stopped
          }
        });
        masterGain.disconnect();
      }, 850);
    } catch {
      // Ignore cleanup errors
    }

    this.ambientNodes = null;
    this.isAmbientRunning = false;
    this.emit();
  }

  stopAllAudio() {
    this.stopAdhan();
    this.stopQuranAyah(false);
    this.stopAmbient();
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent('mishkah-stop-sakinah'));
    }
    this.emit();
  }

  getMuezzinById(id: string): MuezzinProfile {
    return MUEZZINS.find((m) => m.id === id) || MUEZZINS[0];
  }
}

export const audioEngine = new MishkahAudioEngine();
