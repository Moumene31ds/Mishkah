'use client';

type AudioSessionType = 'playback' | 'ambient';
type ActiveAudioSource = 'quran' | 'adhan' | 'ambient' | 'sakinah';

const activeSources = new Set<ActiveAudioSource>();

/**
 * Coordinates iOS Safari/WebKit `navigator.audioSession.type` across both
 * `audioEngine` and `sakinahAudioEngine` so stopping ambient/sakinah audio
 * never drops an active Quran or Adhan stream back to `'ambient'` (which
 * gets muted by the iOS hardware Silent Switch).
 */
export function setSharedAudioSourceActive(source: ActiveAudioSource, active: boolean): void {
  if (active) {
    activeSources.add(source);
  } else {
    activeSources.delete(source);
  }
  applySessionType(activeSources.size > 0 ? 'playback' : 'ambient');
}

export function hasAnyActivePlaybackSource(): boolean {
  return activeSources.size > 0;
}

function applySessionType(type: AudioSessionType): void {
  if (typeof navigator === 'undefined') return;
  try {
    const nav = navigator as Navigator & { audioSession?: { type: string } };
    if (nav.audioSession && nav.audioSession.type !== type) {
      nav.audioSession.type = type;
    }
  } catch {
    // Ignore unsupported audioSession API
  }
}
