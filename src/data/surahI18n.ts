import type { AppLocale } from '@/data/translations';
import type { SurahMeta } from '@/data/quranSeed';

export const SURAH_MEANINGS_I18N: Record<number, { fr: string; en: string }> = {
  1: { fr: "L'Ouverture", en: 'The Opening' },
  2: { fr: 'La Vache', en: 'The Cow' },
  3: { fr: 'La Famille d’Imrân', en: 'Family of Imran' },
  4: { fr: 'Les Femmes', en: 'The Women' },
  5: { fr: 'La Table servie', en: 'The Table Spread' },
  6: { fr: 'Les Bestiaux', en: 'The Cattle' },
  7: { fr: 'Al-A‘râf', en: 'The Heights' },
  8: { fr: 'Le Butin', en: 'The Spoils of War' },
  9: { fr: 'Le Repentir', en: 'The Repentance' },
  10: { fr: 'Jonas', en: 'Jonah' },
  11: { fr: 'Hoûd', en: 'Hud' },
  12: { fr: 'Joseph', en: 'Joseph' },
  13: { fr: 'Le Tonnerre', en: 'The Thunder' },
  14: { fr: 'Abraham', en: 'Abraham' },
  15: { fr: 'Al-Hijr', en: 'The Rocky Tract' },
  16: { fr: 'Les Abeilles', en: 'The Bee' },
  17: { fr: 'Le Voyage nocturne', en: 'The Night Journey' },
  18: { fr: 'La Caverne', en: 'The Cave' },
  19: { fr: 'Marie', en: 'Mary' },
  20: { fr: 'Tâ-Hâ', en: 'Ta-Ha' },
  21: { fr: 'Les Prophètes', en: 'The Prophets' },
  22: { fr: 'Le Pèlerinage', en: 'The Pilgrimage' },
  23: { fr: 'Les Croyants', en: 'The Believers' },
  24: { fr: 'La Lumière', en: 'The Light' },
  25: { fr: 'Le Discernement', en: 'The Criterion' },
  26: { fr: 'Les Poètes', en: 'The Poets' },
  27: { fr: 'Les Fourmis', en: 'The Ant' },
  28: { fr: 'Le Récit', en: 'The Stories' },
  29: { fr: 'L’Araignée', en: 'The Spider' },
  30: { fr: 'Les Romains', en: 'The Romans' },
  31: { fr: 'Louqmân', en: 'Luqman' },
  32: { fr: 'La Prosternation', en: 'The Prostration' },
  33: { fr: 'Les Coalisés', en: 'The Combined Forces' },
  34: { fr: 'Saba’', en: 'Sheba' },
  35: { fr: 'Le Créateur', en: 'Originator' },
  36: { fr: 'Yâ-Sîn', en: 'Ya-Sin' },
  37: { fr: 'Les Rangées', en: 'Those Drawn Up in Ranks' },
  38: { fr: 'Sâd', en: 'Sad' },
  39: { fr: 'Les Groupes', en: 'The Troops' },
  40: { fr: 'Le Pardonneur', en: 'The Forgiver' },
  41: { fr: 'Les Versets détaillés', en: 'Explained in Detail' },
  42: { fr: 'La Consultation', en: 'The Consultation' },
  43: { fr: 'L’Ornement', en: 'The Ornaments of Gold' },
  44: { fr: 'La Fumée', en: 'The Smoke' },
  45: { fr: 'L’Agenouillée', en: 'The Crouching' },
  46: { fr: 'Al-Ahqâf', en: 'The Wind-Curved Sandhills' },
  47: { fr: 'Mouhammad', en: 'Muhammad' },
  48: { fr: 'La Victoire éclatante', en: 'The Victory' },
  49: { fr: 'Les Appartements', en: 'The Rooms' },
  50: { fr: 'Qâf', en: 'Qaf' },
  51: { fr: 'Qui éparpillent', en: 'The Winnowing Winds' },
  52: { fr: 'Le Mont', en: 'The Mount' },
  53: { fr: 'L’Étoile', en: 'The Star' },
  54: { fr: 'La Lune', en: 'The Moon' },
  55: { fr: 'Le Tout Miséricordieux', en: 'The Beneficent' },
  56: { fr: 'L’Événement', en: 'The Inevitable' },
  57: { fr: 'Le Fer', en: 'The Iron' },
  58: { fr: 'La Discussion', en: 'The Pleading Woman' },
  59: { fr: 'L’Exode', en: 'The Exile' },
  60: { fr: 'L’Éprouvée', en: 'She That Is to Be Examined' },
  61: { fr: 'Le Rang', en: 'The Ranks' },
  62: { fr: 'Le Vendredi', en: 'Friday' },
  63: { fr: 'Les Hypocrites', en: 'The Hypocrites' },
  64: { fr: 'La Grande Perte', en: 'Mutual Disillusion' },
  65: { fr: 'Le Divorce', en: 'The Divorce' },
  66: { fr: 'L’Interdiction', en: 'The Prohibition' },
  67: { fr: 'La Royauté', en: 'The Sovereignty' },
  68: { fr: 'La Plume', en: 'The Pen' },
  69: { fr: 'Celle qui montre la vérité', en: 'The Reality' },
  70: { fr: 'Les Voies d’ascension', en: 'The Ascending Stairways' },
  71: { fr: 'Noé', en: 'Noah' },
  72: { fr: 'Les Djinns', en: 'The Jinn' },
  73: { fr: 'L’Enveloppé', en: 'The Enshrouded One' },
  74: { fr: 'Le Revêtu d’un manteau', en: 'The Cloaked One' },
  75: { fr: 'La Résurrection', en: 'The Resurrection' },
  76: { fr: 'L’Homme', en: 'Man' },
  77: { fr: 'Les Envoyées', en: 'The Emissaries' },
  78: { fr: 'La Nouvelle', en: 'The Tidings' },
  79: { fr: 'Les Anges qui arrachent', en: 'Those Who Drag Forth' },
  80: { fr: 'Il s’est renfrogné', en: 'He Frowned' },
  81: { fr: 'L’Obscurcissement', en: 'The Overthrowing' },
  82: { fr: 'La Rupture', en: 'The Cleaving' },
  83: { fr: 'Les Fraudeurs', en: 'The Defrauding' },
  84: { fr: 'La Déchirure', en: 'The Sundering' },
  85: { fr: 'Les Constellations', en: 'The Mansions of the Stars' },
  86: { fr: 'L’Astre nocturne', en: 'The Nightcomer' },
  87: { fr: 'Le Très-Haut', en: 'The Most High' },
  88: { fr: 'L’Enveloppante', en: 'The Overwhelming' },
  89: { fr: 'L’Aube', en: 'The Dawn' },
  90: { fr: 'La Cité', en: 'The City' },
  91: { fr: 'Le Soleil', en: 'The Sun' },
  92: { fr: 'La Nuit', en: 'The Night' },
  93: { fr: 'Le Jour montant', en: 'The Morning Hours' },
  94: { fr: 'L’Ouverture de la poitrine', en: 'The Relief' },
  95: { fr: 'Le Figuier', en: 'The Fig' },
  96: { fr: 'L’Adhérence', en: 'The Clot' },
  97: { fr: 'La Destinée (Al-Qadr)', en: 'The Power (Al-Qadr)' },
  98: { fr: 'La Preuve', en: 'The Clear Proof' },
  99: { fr: 'La Secousse', en: 'The Earthquake' },
  100: { fr: 'Les Coursiers', en: 'The Courser' },
  101: { fr: 'Le Fracas', en: 'The Calamity' },
  102: { fr: 'La Course aux richesses', en: 'Rivalry in Worldly Increase' },
  103: { fr: 'Le Temps', en: 'The Declining Day' },
  104: { fr: 'Les Calomniateurs', en: 'The Traducer' },
  105: { fr: 'L’Éléphant', en: 'The Elephant' },
  106: { fr: 'Qouraïch', en: 'Quraysh' },
  107: { fr: 'L’Ustensile', en: 'Small Kindnesses' },
  108: { fr: 'L’Abondance', en: 'Abundance' },
  109: { fr: 'Les Infidèles', en: 'The Disbelievers' },
  110: { fr: 'Le Secours', en: 'Divine Support' },
  111: { fr: 'Les Fibres', en: 'The Palm Fiber' },
  112: { fr: 'Le Monothéisme pur', en: 'The Sincerity' },
  113: { fr: 'L’Aube naissante', en: 'The Daybreak' },
  114: { fr: 'Les Hommes', en: 'Mankind' },
};

export function getLocalizedSurahTitle(surah: SurahMeta, locale: AppLocale): string {
  if (locale === 'ar') return `سورة ${surah.nameArabic}`;
  const sub = SURAH_MEANINGS_I18N[surah.id];
  if (!sub) return surah.nameTranslit;
  return locale === 'fr'
    ? `${surah.nameTranslit} · ${sub.fr}`
    : `${surah.nameTranslit} · ${sub.en}`;
}

export function getLocalizedSurahShort(surah: SurahMeta, locale: AppLocale): string {
  if (locale === 'ar') return surah.nameArabic;
  return surah.nameTranslit;
}

export function getLocalizedRevelation(
  place: 'makkah' | 'madinah',
  locale: AppLocale
): string {
  if (locale === 'ar' || locale === 'ur') {
    return place === 'makkah' ? 'مكية' : 'مدنية';
  }
  if (locale === 'fr') return place === 'makkah' ? 'Mecquoise' : 'Médinoise';
  if (locale === 'tr') return place === 'makkah' ? 'Mekkî' : 'Medenî';
  if (locale === 'id') return place === 'makkah' ? 'Makkiyah' : 'Madaniyah';
  return place === 'makkah' ? 'Meccan' : 'Medinan';
}
