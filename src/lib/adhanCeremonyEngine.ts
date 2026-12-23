export type AdhanAcousticPresetId = 'natural' | 'haram_reverb' | 'fajr_warm' | 'crisp_outdoor';

export interface AdhanAcousticPresetMeta {
  id: AdhanAcousticPresetId;
  labelAr: string;
  labelEn: string;
  labelFr: string;
  descAr: string;
  descEn: string;
  descFr: string;
  fadeInDefaultSec: number;
  volumeBoost: number;
}

export interface AdhanPhraseStep {
  index: number;
  startRatio: number;
  endRatio: number;
  muezzinAr: string;
  muezzinEn: string;
  muezzinFr: string;
  responseAr: string;
  responseEn: string;
  responseFr: string;
  isHayya?: boolean;
  isFajrSpecial?: boolean;
}

export interface IqamaCountdownSnapshot {
  totalSeconds: number;
  remainingSeconds: number;
  progressRatio: number;
  isComplete: boolean;
  formattedMMSS: string;
}

export const ADHAN_ACOUSTIC_PRESETS: AdhanAcousticPresetMeta[] = [
  {
    id: 'natural',
    labelAr: 'طبيعي أصيل',
    labelEn: 'Natural Pure',
    labelFr: 'Naturel Pur',
    descAr: 'الصوت الأصلي للمؤذن بدون معالجة إضافية.',
    descEn: 'Original recording with clean balanced gain.',
    descFr: 'Enregistrement original avec gain équilibré.',
    fadeInDefaultSec: 0,
    volumeBoost: 1,
  },
  {
    id: 'haram_reverb',
    labelAr: 'رحابة الحرم',
    labelEn: 'Haram Spacious',
    labelFr: 'Ambiance Haram',
    descAr: 'حضور روحاني متدرج مستوحى من صحن المسجد الحرام.',
    descEn: 'Spacious gentle envelope inspired by the Grand Mosque.',
    descFr: 'Enveloppe ample inspirée de la Grande Mosquée.',
    fadeInDefaultSec: 2,
    volumeBoost: 1.0,
  },
  {
    id: 'fajr_warm',
    labelAr: 'استيقاظ الفجر الدافئ',
    labelEn: 'Warm Fajr Rise',
    labelFr: 'Éveil Doux du Fajr',
    descAr: 'تدرج صوتي هادئ جداً ومريح للاستيقاظ بسكينة.',
    descEn: 'Ultra-gentle exponential fade-in for peaceful dawn waking.',
    descFr: 'Montée exponentielle très douce pour un réveil serein.',
    fadeInDefaultSec: 10,
    volumeBoost: 0.96,
  },
  {
    id: 'crisp_outdoor',
    labelAr: 'وضوح عالٍ',
    labelEn: 'Crisp Clarity',
    labelFr: 'Clarté Nette',
    descAr: 'بداية سريعة وواضحة للمنازل الواسعة والضوضاء المحيطة.',
    descEn: 'Immediate clear onset ideal for noisy or large spaces.',
    descFr: 'Démarrage net idéal pour les espaces bruyants.',
    fadeInDefaultSec: 0,
    volumeBoost: 1.0,
  },
];

export const ADHAN_STANDARD_PHRASES: AdhanPhraseStep[] = [
  {
    index: 0,
    startRatio: 0.0,
    endRatio: 0.14,
    muezzinAr: 'اللهُ أكبر، اللهُ أكبر (٢)',
    muezzinEn: 'Allahu Akbar, Allahu Akbar (x2)',
    muezzinFr: 'Allâhou Akbar, Allâhou Akbar (x2)',
    responseAr: 'اللهُ أكبر، اللهُ أكبر',
    responseEn: 'Allahu Akbar, Allahu Akbar',
    responseFr: 'Allâhou Akbar, Allâhou Akbar',
  },
  {
    index: 1,
    startRatio: 0.14,
    endRatio: 0.27,
    muezzinAr: 'اللهُ أكبر، اللهُ أكبر (٢)',
    muezzinEn: 'Allahu Akbar, Allahu Akbar (x2)',
    muezzinFr: 'Allâhou Akbar, Allâhou Akbar (x2)',
    responseAr: 'اللهُ أكبر، اللهُ أكبر',
    responseEn: 'Allahu Akbar, Allahu Akbar',
    responseFr: 'Allâhou Akbar, Allâhou Akbar',
  },
  {
    index: 2,
    startRatio: 0.27,
    endRatio: 0.4,
    muezzinAr: 'أشهدُ أن لا إلهَ إلا الله (٢)',
    muezzinEn: 'Ashhadu an la ilaha illallah (x2)',
    muezzinFr: 'Ach-hadou an lâ ilâha illallâh (x2)',
    responseAr: 'أشهدُ أن لا إلهَ إلا الله',
    responseEn: 'Ashhadu an la ilaha illallah',
    responseFr: 'Ach-hadou an lâ ilâha illallâh',
  },
  {
    index: 3,
    startRatio: 0.4,
    endRatio: 0.54,
    muezzinAr: 'أشهدُ أن محمداً رسولُ الله (٢)',
    muezzinEn: 'Ashhadu anna Muhammadar-Rasulullah (x2)',
    muezzinFr: 'Ach-hadou anna Mouhammadan Rasoûloullâh (x2)',
    responseAr: 'أشهدُ أن محمداً رسولُ الله ﷺ',
    responseEn: 'Ashhadu anna Muhammadar-Rasulullah (peace be upon him)',
    responseFr: 'Ach-hadou anna Mouhammadan Rasoûloullâh (paix sur lui)',
  },
  {
    index: 4,
    startRatio: 0.54,
    endRatio: 0.67,
    muezzinAr: 'حيَّ على الصلاة (٢)',
    muezzinEn: 'Hayya ‘ala as-Salah (x2)',
    muezzinFr: 'Hayya ‘alâ s-Salâh (x2)',
    responseAr: 'لا حولَ ولا قوّةَ إلا بالله',
    responseEn: 'La hawla wa la quwwata illa billah',
    responseFr: 'Lâ hawla wa lâ qouwwata illâ billâh',
    isHayya: true,
  },
  {
    index: 5,
    startRatio: 0.67,
    endRatio: 0.8,
    muezzinAr: 'حيَّ على الفلاح (٢)',
    muezzinEn: 'Hayya ‘ala al-Falah (x2)',
    muezzinFr: 'Hayya ‘alâ l-Falâh (x2)',
    responseAr: 'لا حولَ ولا قوّةَ إلا بالله',
    responseEn: 'La hawla wa la quwwata illa billah',
    responseFr: 'Lâ hawla wa lâ qouwwata illâ billâh',
    isHayya: true,
  },
  {
    index: 6,
    startRatio: 0.8,
    endRatio: 0.91,
    muezzinAr: 'اللهُ أكبر، اللهُ أكبر',
    muezzinEn: 'Allahu Akbar, Allahu Akbar',
    muezzinFr: 'Allâhou Akbar, Allâhou Akbar',
    responseAr: 'اللهُ أكبر، اللهُ أكبر',
    responseEn: 'Allahu Akbar, Allahu Akbar',
    responseFr: 'Allâhou Akbar, Allâhou Akbar',
  },
  {
    index: 7,
    startRatio: 0.91,
    endRatio: 1.0,
    muezzinAr: 'لا إلهَ إلا الله',
    muezzinEn: 'La ilaha illallah',
    muezzinFr: 'Lâ ilâha illallâh',
    responseAr: 'لا إلهَ إلا الله (ثم الصلاة على النبي ﷺ والدعاء)',
    responseEn: 'La ilaha illallah (then send Salawat & read the Dua)',
    responseFr: 'Lâ ilâha illallâh (puis Salawât et l’invocation)',
  },
];

export const ADHAN_FAJR_PHRASES: AdhanPhraseStep[] = [
  { ...ADHAN_STANDARD_PHRASES[0], startRatio: 0.0, endRatio: 0.12 },
  { ...ADHAN_STANDARD_PHRASES[1], startRatio: 0.12, endRatio: 0.23 },
  { ...ADHAN_STANDARD_PHRASES[2], startRatio: 0.23, endRatio: 0.35 },
  { ...ADHAN_STANDARD_PHRASES[3], startRatio: 0.35, endRatio: 0.48 },
  { ...ADHAN_STANDARD_PHRASES[4], startRatio: 0.48, endRatio: 0.6 },
  { ...ADHAN_STANDARD_PHRASES[5], startRatio: 0.6, endRatio: 0.72 },
  {
    index: 6,
    startRatio: 0.72,
    endRatio: 0.84,
    muezzinAr: 'الصلاةُ خيرٌ من النوم (٢)',
    muezzinEn: 'As-Salatu khayrun minan-nawm (x2)',
    muezzinFr: 'As-Salâtou khayroun mina n-nawm (x2)',
    responseAr: 'صدقتَ وبَرِرتَ / الصلاةُ خيرٌ من النوم',
    responseEn: 'Sadaqta wa barirta / As-Salatu khayrun minan-nawm',
    responseFr: 'As-Salâtou khayroun mina n-nawm',
    isFajrSpecial: true,
  },
  { ...ADHAN_STANDARD_PHRASES[6], index: 7, startRatio: 0.84, endRatio: 0.93 },
  { ...ADHAN_STANDARD_PHRASES[7], index: 8, startRatio: 0.93, endRatio: 1.0 },
];

export const POST_ADHAN_DUA = {
  ar: 'اللَّهُمَّ رَبَّ هَذِهِ الدَّعْوَةِ التَّامَّةِ، وَالصَّلَاةِ الْقَائِمَةِ، آتِ مُحَمَّدًا الْوَسِيلَةَ وَالْفَضِيلَةَ، وَابْعَثْهُ مَقَامًا مَحْمُودًا الَّذِي وَعَدْتَهُ.',
  transliteration:
    'Allâhumma Rabba hâdhihi d-da‘wati t-tâmmati, wa s-salâti l-qâ’imati, âti Muhammadan al-wasîlata wa l-fadîlata, wa b‘ath-hu maqâman mahmûdan alladhî wa‘adtahu.',
  en: 'O Allah, Lord of this perfect call and established prayer, grant Muhammad the Wasilah and virtue, and raise him to the praised station that You have promised him.',
  fr: 'Ô Allah, Seigneur de cet appel parfait et de la prière accomplie, accorde à Mouhammad al-Wasîlah et l’excellence, et élève-le au rang loué que Tu lui as promis.',
  sourceAr: 'صحيح البخاري — يبدأ بالصلاة الإبراهيمية على النبي ﷺ',
  sourceEn: 'Sahih al-Bukhari — Begin with Salawat upon the Prophet ﷺ',
  sourceFr: 'Sahih al-Boukhari — Commencer par les Salawât sur le Prophète ﷺ',
} as const;

/**
 * Maps playback progress ratio [0..1] to the active chronological Adhan phrase
 * and its authentic Sunnah call-and-response.
 */
export function getActiveAdhanPhrase(progressRatio: number, isFajr: boolean): AdhanPhraseStep {
  const list = isFajr ? ADHAN_FAJR_PHRASES : ADHAN_STANDARD_PHRASES;
  const clamped = Number.isFinite(progressRatio)
    ? Math.min(1, Math.max(0, progressRatio))
    : 0;
  for (let i = 0; i < list.length; i++) {
    const step = list[i];
    if (clamped >= step.startRatio && clamped < step.endRatio) {
      return step;
    }
  }
  return list[list.length - 1];
}

/**
 * Computes a live Iqama countdown snapshot from the moment Adhan began.
 */
export function computeIqamaCountdown(
  adhanStartMs: number,
  iqamaMinutes: number,
  nowMs: number
): IqamaCountdownSnapshot {
  const safeMinutes = Math.max(0, Number.isFinite(iqamaMinutes) ? iqamaMinutes : 0);
  const totalSeconds = Math.round(safeMinutes * 60);
  if (totalSeconds <= 0) {
    return {
      totalSeconds: 0,
      remainingSeconds: 0,
      progressRatio: 1,
      isComplete: true,
      formattedMMSS: '00:00',
    };
  }
  const elapsedMs = Math.max(0, nowMs - adhanStartMs);
  const remainingSeconds = Math.max(0, Math.ceil((totalSeconds * 1000 - elapsedMs) / 1000));
  const progressRatio = Math.min(1, Math.max(0, (totalSeconds - remainingSeconds) / totalSeconds));
  const mins = Math.floor(remainingSeconds / 60);
  const secs = remainingSeconds % 60;
  return {
    totalSeconds,
    remainingSeconds,
    progressRatio,
    isComplete: remainingSeconds === 0,
    formattedMMSS: `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`,
  };
}
