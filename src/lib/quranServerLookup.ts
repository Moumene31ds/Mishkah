import { promises as fs } from 'node:fs';
import path from 'node:path';

type CompactSurah = {
  id: number;
  ayahs: Array<[number, number, string, ...unknown[]]>;
};

let quranLookupPromise: Promise<Map<string, string>> | null = null;

/**
 * Server-side canonical Uthmani Quran lookup used by Gemini routes so untrusted
 * caller strings can never inject instructions into prompts or systemInstruction.
 */
export async function lookupCanonicalAyah(verseKey: string): Promise<string> {
  if (!/^\d{1,3}:\d{1,3}$/.test(verseKey)) return '';
  if (!quranLookupPromise) {
    quranLookupPromise = (async () => {
      const map = new Map<string, string>();
      try {
        const filePath = path.join(process.cwd(), 'public', 'data', 'quran-uthmani.json');
        const raw = await fs.readFile(filePath, 'utf8');
        const surahs = JSON.parse(raw) as CompactSurah[];
        for (const s of surahs) {
          if (!s || !Array.isArray(s.ayahs)) continue;
          for (const a of s.ayahs) {
            if (Array.isArray(a) && typeof a[0] === 'number' && typeof a[2] === 'string') {
              map.set(`${s.id}:${a[0]}`, a[2]);
            }
          }
        }
      } catch {
        // Reset cached promise on transient read failure so future requests can retry cleanly
        quranLookupPromise = null;
      }
      return map;
    })();
  }
  const map = await quranLookupPromise;
  return map.get(verseKey) || '';
}

// Canonical Gemini Interactions API AudioContentMimeType allowlist
export const AUDIO_MIME_MAP: Record<string, string> = {
  'audio/webm': 'audio/webm',
  'audio/ogg': 'audio/ogg',
  'audio/wav': 'audio/wav',
  'audio/x-wav': 'audio/wav',
  'audio/mpeg': 'audio/mpeg',
  'audio/mp3': 'audio/mp3',
  'audio/m4a': 'audio/m4a',
  'audio/x-m4a': 'audio/m4a',
  'audio/mp4': 'audio/m4a', // Safari MediaRecorder outputs audio/mp4; Gemini expects audio/m4a
  'audio/aac': 'audio/aac',
  'audio/flac': 'audio/flac',
  'audio/opus': 'audio/opus',
  'audio/aiff': 'audio/aiff',
};
