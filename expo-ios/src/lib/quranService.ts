export interface QuranAyah {
  globalNumber: number;
  ayahNumber: number;
  surahId: number;
  textUthmani: string;
  pageNumber: number;
  juzNumber: number;
  hizbQuarter: number;
  isSajda: boolean;
}

type CompactTuple = [number, number, string, number, number, number, number];
interface CompactSurah {
  id: number;
  ayahs: CompactTuple[];
}

let quranCache: Map<number, QuranAyah[]> | null = null;
let tafsirCache: string[] | null = null;

function ensureQuranLoaded(): Map<number, QuranAyah[]> {
  if (quranCache) return quranCache;
  const map = new Map<number, QuranAyah[]>();
  try {
    // Metro bundles this offline JSON directly inside the iOS IPA!
    const raw = require('../../data/quran-uthmani.json') as CompactSurah[];
    for (const s of raw) {
      const list: QuranAyah[] = s.ayahs.map((t) => ({
        globalNumber: t[0],
        ayahNumber: t[1],
        surahId: s.id,
        textUthmani: t[2],
        pageNumber: t[3],
        juzNumber: t[4],
        hizbQuarter: t[5],
        isSajda: t[6] === 1,
      }));
      map.set(s.id, list);
    }
  } catch {
    // Fallback minimal Fatihah if data asset wasn't synced yet
    map.set(1, [
      { globalNumber: 1, ayahNumber: 1, surahId: 1, textUthmani: 'بِسْمِ ٱللَّهِ ٱلرَّحْمَٰنِ ٱلرَّحِيمِ', pageNumber: 1, juzNumber: 1, hizbQuarter: 1, isSajda: false },
      { globalNumber: 2, ayahNumber: 2, surahId: 1, textUthmani: 'ٱلْحَمْدُ لِلَّهِ رَبِّ ٱلْعَٰلَمِينَ', pageNumber: 1, juzNumber: 1, hizbQuarter: 1, isSajda: false },
      { globalNumber: 3, ayahNumber: 3, surahId: 1, textUthmani: 'ٱلرَّحْمَٰنِ ٱلرَّحِيمِ', pageNumber: 1, juzNumber: 1, hizbQuarter: 1, isSajda: false },
      { globalNumber: 4, ayahNumber: 4, surahId: 1, textUthmani: 'مَٰلِكِ يَوْمِ ٱلدِّينِ', pageNumber: 1, juzNumber: 1, hizbQuarter: 1, isSajda: false },
      { globalNumber: 5, ayahNumber: 5, surahId: 1, textUthmani: 'إِيَّاكَ نَعْبُدُ وَإِيَّاكَ نَسْتَعِينُ', pageNumber: 1, juzNumber: 1, hizbQuarter: 1, isSajda: false },
      { globalNumber: 6, ayahNumber: 6, surahId: 1, textUthmani: 'ٱهْدِنَا ٱلصِّرَٰطَ ٱلْمُسْتَقِيمَ', pageNumber: 1, juzNumber: 1, hizbQuarter: 1, isSajda: false },
      { globalNumber: 7, ayahNumber: 7, surahId: 1, textUthmani: 'صِرَٰطَ ٱلَّذِينَ أَنْعَمْتَ عَلَيْهِمْ غَيْرِ ٱلْمَغْضُوبِ عَلَيْهِمْ وَلَا ٱلضَّآلِّينَ', pageNumber: 1, juzNumber: 1, hizbQuarter: 1, isSajda: false },
    ]);
  }
  quranCache = map;
  return map;
}

export function getSurahAyahs(surahId: number): QuranAyah[] {
  return ensureQuranLoaded().get(surahId) ?? [];
}

export function getTafsirMuyassar(globalNumber: number): string {
  if (!tafsirCache) {
    try {
      tafsirCache = require('../../data/tafsir-muyassar.json') as string[];
    } catch {
      tafsirCache = [];
    }
  }
  if (globalNumber < 1 || globalNumber > tafsirCache.length) {
    return 'التفسير غير متوفر حالياً.';
  }
  return tafsirCache[globalNumber - 1] ?? 'التفسير غير متوفر حالياً.';
}

export function getAyahAudioUrl(reciterId: string, globalNumber: number, bitrate: 64 | 128 = 128): string {
  return `https://cdn.islamic.network/quran/audio/${bitrate}/${reciterId}/${globalNumber}.mp3`;
}

export function normalizeArabicSearch(input: string): string {
  return input
    .replace(/[\u064B-\u065F\u0670\u06D6-\u06ED]/g, '')
    .replace(/[أإآٱ]/g, 'ا')
    .replace(/ى/g, 'ي')
    .replace(/ة/g, 'ه')
    .trim()
    .toLowerCase();
}
