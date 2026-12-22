import type { AppLocale } from '@/data/translations';
import { pickLocaleText } from '@/data/translationsExtra';

export interface MirathHeirsInput {
  grossEstate: number;
  funeralCost: number;
  debts: number;
  bequest: number; // Wasiyyah (automatically capped at 1/3 of estate after funeral & debts)
  deceasedGender: 'male' | 'female';
  spouseCount: number; // 0..1 for husband, 0..4 for wives
  fatherAlive: boolean;
  motherAlive: boolean;
  sonsCount: number;
  daughtersCount: number;
  fullBrothersCount: number;
  fullSistersCount: number;
  // Extended Fiqh heirs (optional, default 0/false for full backwards compatibility)
  paternalGrandfatherAlive?: boolean;
  maternalGrandmotherAlive?: boolean;
  paternalGrandmotherAlive?: boolean;
  sonsOfSonCount?: number;
  daughtersOfSonCount?: number;
  paternalBrothersCount?: number;
  paternalSistersCount?: number;
  maternalSiblingsCount?: number; // الإخوة لأم (الذكور والإناث متساوون في الميراث - النساء: ١٢)
  fullUnclesCount?: number;
  paternalUnclesCount?: number;
}

export interface MirathShareRow {
  id: string;
  heirTitle: string;
  count: number;
  shareTypeLabel: string; // e.g. "1/8 (فرض)" or "تعصيب"
  exactFraction?: string; // e.g. "3/24"
  percentage: number;
  totalAmount: number;
  perPersonAmount: number;
  explanation: string;
}

export interface MirathBlockedRow {
  heirTitle: string;
  reason: string;
}

export interface MirathCalculationResult {
  grossEstate: number;
  funeralAndDebts: number;
  requestedBequest: number;
  appliedBequest: number;
  bequestWasCapped: boolean;
  netDistributableEstate: number;
  aslAlMasala: number; // أصل المسألة
  awlBase: number | null; // العول إن وُجد (مثل 7 أو 15 أو 27)
  caseClassification: string;
  shares: MirathShareRow[];
  blockedHeirs: MirathBlockedRow[];
  unallocatedRemainder: number; // Bayt al-Mal / Dhawu al-Arham if no Fard Radd or Asabah
}

export const DEFAULT_MIRATH_INPUT: MirathHeirsInput = {
  grossEstate: 120000,
  funeralCost: 0,
  debts: 0,
  bequest: 0,
  deceasedGender: 'male',
  spouseCount: 1,
  fatherAlive: true,
  motherAlive: true,
  sonsCount: 1,
  daughtersCount: 1,
  fullBrothersCount: 0,
  fullSistersCount: 0,
  paternalGrandfatherAlive: false,
  maternalGrandmotherAlive: false,
  paternalGrandmotherAlive: false,
  sonsOfSonCount: 0,
  daughtersOfSonCount: 0,
  paternalBrothersCount: 0,
  paternalSistersCount: 0,
  maternalSiblingsCount: 0,
  fullUnclesCount: 0,
  paternalUnclesCount: 0,
};

// ===== Exact BigInt Rational Arithmetic =====
interface Rat {
  num: bigint;
  den: bigint;
}

function gcdBig(a: bigint, b: bigint): bigint {
  let x = a < BigInt(0) ? -a : a;
  let y = b < BigInt(0) ? -b : b;
  while (y !== BigInt(0)) {
    const t = x % y;
    x = y;
    y = t;
  }
  return x === BigInt(0) ? BigInt(1) : x;
}

function lcmBig(a: bigint, b: bigint): bigint {
  if (a === BigInt(0) || b === BigInt(0)) return BigInt(0);
  return ((a < BigInt(0) ? -a : a) / gcdBig(a, b)) * (b < BigInt(0) ? -b : b);
}

const R_ZERO: Rat = { num: BigInt(0), den: BigInt(1) };
const R_ONE: Rat = { num: BigInt(1), den: BigInt(1) };

function rat(num: number | bigint, den: number | bigint = 1): Rat {
  const n = typeof num === 'bigint' ? num : BigInt(num);
  const d = typeof den === 'bigint' ? den : BigInt(den);
  if (n === BigInt(0)) return R_ZERO;
  const g = gcdBig(n, d);
  return d < BigInt(0) ? { num: -n / g, den: -d / g } : { num: n / g, den: d / g };
}

function rAdd(a: Rat, b: Rat): Rat {
  return rat(a.num * b.den + b.num * a.den, a.den * b.den);
}

function rSub(a: Rat, b: Rat): Rat {
  return rat(a.num * b.den - b.num * a.den, a.den * b.den);
}

function rMul(a: Rat, b: Rat): Rat {
  return rat(a.num * b.num, a.den * b.den);
}

function rDiv(a: Rat, b: Rat): Rat {
  return rat(a.num * b.den, a.den * b.num);
}

function rToNumber(r: Rat): number {
  if (r.num === BigInt(0)) return 0;
  // Scale to preserve precision up to 12 decimal places without overflowing BigInt -> Number
  const SCALE = BigInt(1_000_000_000_000);
  return Number((r.num * SCALE) / r.den) / 1_000_000_000_000;
}

function rGt(a: Rat, b: Rat): boolean {
  return a.num * b.den > b.num * a.den;
}

function rIsZero(a: Rat): boolean {
  return a.num === BigInt(0);
}

function L(locale: AppLocale, ar: string, fr: string, en: string): string {
  return pickLocaleText(locale, { ar, fr, en });
}

function safeNonNeg(value: unknown): number {
  const n = Number(value);
  return Number.isFinite(n) && n > 0 ? n : 0;
}

function clampCount(value: unknown, max = 30): number {
  return Math.max(0, Math.min(max, Math.floor(Number(value) || 0)));
}

export function calculateIslamicMirath(
  input: MirathHeirsInput,
  locale: AppLocale
): MirathCalculationResult {
  const gross = safeNonNeg(input.grossEstate);
  const funeralAndDebts = safeNonNeg(input.funeralCost) + safeNonNeg(input.debts);
  const afterDebts = Math.max(0, gross - funeralAndDebts);
  const maxLegalBequest = afterDebts / 3;
  const reqBequest = safeNonNeg(input.bequest);
  const bequestWasCapped = reqBequest > maxLegalBequest + 0.001;
  const appliedBequest = Math.min(reqBequest, maxLegalBequest);
  const netEstate = Math.max(0, afterDebts - appliedBequest);

  if (gross > 0 && afterDebts <= 0) {
    return {
      grossEstate: gross,
      funeralAndDebts,
      requestedBequest: reqBequest,
      appliedBequest: 0,
      bequestWasCapped: false,
      netDistributableEstate: 0,
      aslAlMasala: 0,
      awlBase: null,
      caseClassification: L(
        locale,
        'تركة مستغرقة بتجهيز الميت والديون (لا يبقى شيء للوصية ولا للورثة)',
        'Succession entièrement absorbée par les frais funéraires et dettes',
        'Estate Fully Exhausted by Funeral Expenses and Debts (Nothing Remains for Heirs)'
      ),
      shares: [],
      blockedHeirs: [],
      unallocatedRemainder: 0,
    };
  }

  const sons = clampCount(input.sonsCount);
  const daughters = clampCount(input.daughtersCount);
  const sonsOfSon = clampCount(input.sonsOfSonCount);
  const daughtersOfSon = clampCount(input.daughtersOfSonCount);
  const fullBrothers = clampCount(input.fullBrothersCount);
  const fullSisters = clampCount(input.fullSistersCount);
  const patBrothers = clampCount(input.paternalBrothersCount);
  const patSisters = clampCount(input.paternalSistersCount);
  const matSiblings = clampCount(input.maternalSiblingsCount);
  const fullUncles = clampCount(input.fullUnclesCount);
  const patUncles = clampCount(input.paternalUnclesCount);
  const fatherAlive = Boolean(input.fatherAlive);
  const motherAlive = Boolean(input.motherAlive);
  const gfAlive = Boolean(input.paternalGrandfatherAlive);
  const matGmAlive = Boolean(input.maternalGrandmotherAlive);
  const patGmAlive = Boolean(input.paternalGrandmotherAlive);
  const spouseCount =
    input.deceasedGender === 'female'
      ? clampCount(input.spouseCount, 1)
      : clampCount(input.spouseCount, 4);

  const blockedHeirs: MirathBlockedRow[] = [];

  // Hajb Hirman (blocking) hierarchy
  const hasMaleBranch = sons > 0 || sonsOfSon > 0;
  const hasDescendants = sons > 0 || daughters > 0 || sonsOfSon > 0 || daughtersOfSon > 0;
  const hasMaleAscendant = fatherAlive || gfAlive;

  // Grandchildren blocked by Son
  const activeSonsOfSon = sons > 0 ? 0 : sonsOfSon;
  const activeDaughtersOfSon = sons > 0 ? 0 : daughtersOfSon;
  if (sons > 0 && (sonsOfSon > 0 || daughtersOfSon > 0)) {
    blockedHeirs.push({
      heirTitle: L(locale, 'أولاد الابن (ابن الابن / بنت الابن)', 'Petits-enfants par le fils', 'Son’s Children'),
      reason: L(locale, 'محجوبون حجب حرمان بوجود الابن المباشر.', 'Exclus par la présence du fils.', 'Excluded by the presence of a direct son.'),
    });
  } else if (daughters >= 2 && activeSonsOfSon === 0 && activeDaughtersOfSon > 0) {
    blockedHeirs.push({
      heirTitle: L(locale, 'بنات الابن', 'Filles du fils', 'Son’s Daughters'),
      reason: L(
        locale,
        'محجوبات لاستغراق البنات فرض الثلثين مع عدم وجود ابن ابن يعصّبهن.',
        'Exclues car les filles prennent déjà les 2/3 sans petit-fils pour les rendre résiduaires.',
        'Excluded because two or more daughters exhaust the 2/3 share with no son’s son.'
      ),
    });
  }

  // Grandfather blocked by Father
  const activeGf = fatherAlive ? false : gfAlive;
  if (fatherAlive && gfAlive) {
    blockedHeirs.push({
      heirTitle: L(locale, 'الجد الصحيح (أبو الأب)', 'Grand-père paternel', 'Paternal Grandfather'),
      reason: L(locale, 'محجوب بالأب الأقرب درجة.', 'Exclu par le père.', 'Excluded by the father.'),
    });
  }

  // Grandmothers blocked by Mother (and paternal grandmother blocked by Father in majority view)
  const activeMatGm = motherAlive ? false : matGmAlive;
  const activePatGm = motherAlive || fatherAlive ? false : patGmAlive;
  if (motherAlive && (matGmAlive || patGmAlive)) {
    blockedHeirs.push({
      heirTitle: L(locale, 'الجدات (أم الأم / أم الأب)', 'Grands-mères', 'Grandmothers'),
      reason: L(locale, 'محجوبات بالأم باتفاق المذاهب.', 'Exclues par la mère.', 'Excluded by the mother.'),
    });
  } else if (!motherAlive && fatherAlive && patGmAlive) {
    blockedHeirs.push({
      heirTitle: L(locale, 'الجدة لأب (أم الأب)', 'Grand-mère paternelle', 'Paternal Grandmother'),
      reason: L(locale, 'محجوبة بالأب عند الجمهور.', 'Exclue par le père (avis majoritaire).', 'Excluded by the father (majority view).'),
    });
  }

  // Maternal siblings (الإخوة لأم - Kalalah 4:12): blocked by ANY descendant or ANY male ascendant (Father/Grandfather)
  const matSiblingsBlocked = (hasDescendants || hasMaleAscendant) && matSiblings > 0;
  if (matSiblingsBlocked) {
    blockedHeirs.push({
      heirTitle: L(locale, 'الإخوة والأخوات لأم', 'Frères et sœurs utérins', 'Maternal Half-Siblings'),
      reason: L(
        locale,
        'محجوبون بوجود الفرع الوارث مطلقاً أو الأصل الوارث المذكر (الأب أو الجد).',
        'Exclus par tout descendant ou ascendant masculin (père/grand-père).',
        'Excluded by any descendant or male ascendant (father/grandfather).'
      ),
    });
  }
  const activeMatSiblings = matSiblingsBlocked ? 0 : matSiblings;

  // Full & Paternal siblings blocked by Male Descendant or Father (and Grandfather in Hanafi view)
  const totalFullAndPatSibs = fullBrothers + fullSisters + patBrothers + patSisters;
  const siblingsBlockedBy =
    sons > 0
      ? L(locale, 'محجوبون بوجود الابن.', 'Exclus par le fils.', 'Excluded by the son.')
      : sonsOfSon > 0
        ? L(locale, 'محجوبون بوجود ابن الابن.', 'Exclus par le petit-fils.', 'Excluded by the son’s son.')
        : fatherAlive
          ? L(locale, 'محجوبون حجب حرمان بوجود الأب.', 'Exclus par le père.', 'Excluded by the father.')
          : gfAlive
            ? L(locale, 'محجوبون بالجد الصحيح (على مذهب أبي حنيفة).', 'Exclus par le grand-père (école hanafite).', 'Excluded by the paternal grandfather (Hanafi view).')
            : '';

  if (siblingsBlockedBy && totalFullAndPatSibs > 0) {
    blockedHeirs.push({
      heirTitle: L(locale, 'الإخوة والأخوات الأشقاء ولأب', 'Frères et sœurs germains/consanguins', 'Full & Paternal Siblings'),
      reason: siblingsBlockedBy,
    });
  }

  const activeFullBrothers = siblingsBlockedBy ? 0 : fullBrothers;
  const activeFullSisters = siblingsBlockedBy ? 0 : fullSisters;
  const sistersAreAsabahWithDaughters =
    !siblingsBlockedBy && (daughters > 0 || activeDaughtersOfSon > 0) && activeFullBrothers === 0 && activeFullSisters > 0;

  // Paternal siblings blocked by Full Brother or by Full Sister acting as 'Asabah ma'a al-ghayr
  const patSiblingsBlockedByFull =
    !siblingsBlockedBy && (activeFullBrothers > 0 || sistersAreAsabahWithDaughters) && (patBrothers > 0 || patSisters > 0);
  if (patSiblingsBlockedByFull) {
    blockedHeirs.push({
      heirTitle: L(locale, 'الإخوة والأخوات لأب', 'Frères et sœurs consanguins', 'Paternal Half-Siblings'),
      reason:
        activeFullBrothers > 0
          ? L(locale, 'محجوبون بوجود الأخ الشقيق.', 'Exclus par le frère germain.', 'Excluded by the full brother.')
          : L(locale, 'محجوبون لكون الأخوات الشقيقات عصبة مع البنات.', 'Exclus par les sœurs germaines résiduaires avec les filles.', 'Excluded by full sisters acting as residuaries with daughters.'),
    });
  }
  const activePatBrothers = siblingsBlockedBy || patSiblingsBlockedByFull ? 0 : patBrothers;
  const activePatSisters = siblingsBlockedBy || patSiblingsBlockedByFull ? 0 : patSisters;
  const activePatSistersExhausted =
    !siblingsBlockedBy && !patSiblingsBlockedByFull && activeFullSisters >= 2 && activePatBrothers === 0 && activePatSisters > 0;
  if (activePatSistersExhausted) {
    blockedHeirs.push({
      heirTitle: L(locale, 'الأخوات لأب', 'Sœurs consanguines', 'Paternal Half-Sisters'),
      reason: L(
        locale,
        'محجوبات لاستغراق الأخوات الشقيقات فرض الثلثين مع عدم وجود معصّب لأب.',
        'Exclues car les sœurs germaines absorbent les 2/3 sans frère consanguin.',
        'Excluded because full sisters exhaust the 2/3 share without a paternal brother.'
      ),
    });
  }

  // Uncles blocked by any male branch, male ascendant, full/pat brother, or full/pat sister as 'Asabah ma'a al-ghayr
  const unclesBlocked =
    hasMaleBranch ||
    hasMaleAscendant ||
    activeFullBrothers > 0 ||
    activePatBrothers > 0 ||
    sistersAreAsabahWithDaughters ||
    (!siblingsBlockedBy && !patSiblingsBlockedByFull && (daughters > 0 || activeDaughtersOfSon > 0) && activePatSisters > 0);
  if (unclesBlocked && (fullUncles > 0 || patUncles > 0)) {
    blockedHeirs.push({
      heirTitle: L(locale, 'الأعمام (أشقاء / لأب)', 'Oncles paternels', 'Paternal Uncles'),
      reason: L(locale, 'محجوبون بوجود عاصب أقرب درجة.', 'Exclus par un agnat plus proche.', 'Excluded by a closer male residuary heir.'),
    });
  }
  const activeFullUncles = unclesBlocked ? 0 : fullUncles;
  const activePatUncles = unclesBlocked || activeFullUncles > 0 ? 0 : patUncles;
  if (!unclesBlocked && activeFullUncles > 0 && patUncles > 0) {
    blockedHeirs.push({
      heirTitle: L(locale, 'الأعمام لأب', 'Oncles consanguins', 'Paternal Half-Uncles'),
      reason: L(locale, 'محجوبون بالأعمام الأشقاء الأقرب قوة.', 'Exclus par les oncles germains.', 'Excluded by full paternal uncles.'),
    });
  }

  // Mother Hajb Nuqsan considers ALL siblings (even if blocked by father/brother!)
  const totalAllSiblings = fullBrothers + fullSisters + patBrothers + patSisters + matSiblings;
  const hasMultipleSiblings = totalAllSiblings >= 2;

  const isUmariyyatan =
    spouseCount > 0 &&
    fatherAlive &&
    motherAlive &&
    !hasDescendants &&
    !hasMultipleSiblings;

  interface RawShareEntry {
    id: string;
    heirTitle: string;
    count: number;
    fardFraction: Rat;
    isSpouse: boolean;
    shareLabel: string;
    explanation: string;
    finalWeight: Rat;
  }

  const entries: RawShareEntry[] = [];

  // 1. Spouse Fard
  if (spouseCount > 0) {
    if (input.deceasedGender === 'female') {
      const frac = hasDescendants ? rat(1, 4) : rat(1, 2);
      entries.push({
        id: 'husband',
        heirTitle: L(locale, 'الزوج', 'L’Époux', 'Husband'),
        count: 1,
        fardFraction: frac,
        isSpouse: true,
        shareLabel: hasDescendants
          ? L(locale, 'الربع (1/4 فرضاً)', '1/4 (Part fixe)', '1/4 (Fixed Fard)')
          : L(locale, 'النصف (1/2 فرضاً)', '1/2 (Part fixe)', '1/2 (Fixed Fard)'),
        explanation: hasDescendants
          ? L(locale, 'لوجود الفرع الوارث (النساء: ١٢).', 'En présence de descendants (4:12).', 'Due to presence of descendants (Quran 4:12).')
          : L(locale, 'لعدم وجود الفرع الوارث (النساء: ١٢).', 'En l’absence de descendants (4:12).', 'No descendants present (Quran 4:12).'),
        finalWeight: frac,
      });
    } else {
      const frac = hasDescendants ? rat(1, 8) : rat(1, 4);
      entries.push({
        id: 'wives',
        heirTitle:
          spouseCount === 1
            ? L(locale, 'الزوجة', 'L’Épouse', 'Wife')
            : L(locale, `الزوجات (${spouseCount})`, `Les Épouses (${spouseCount})`, `Wives (${spouseCount})`),
        count: spouseCount,
        fardFraction: frac,
        isSpouse: true,
        shareLabel: hasDescendants
          ? L(locale, 'الثمن (1/8 فرضاً)', '1/8 (Part fixe)', '1/8 (Fixed Fard)')
          : L(locale, 'الربع (1/4 فرضاً)', '1/4 (Part fixe)', '1/4 (Fixed Fard)'),
        explanation: hasDescendants
          ? L(locale, 'لوجود الفرع الوارث، يشتركن فيه بالتساوي (النساء: ١٢).', 'En présence de descendants, partagé également (4:12).', 'Shared equally due to presence of descendants (Quran 4:12).')
          : L(locale, 'لعدم وجود الفرع الوارث (النساء: ١٢).', 'En l’absence de descendants (4:12).', 'No descendants present (Quran 4:12).'),
        finalWeight: frac,
      });
    }
  }

  // 2. Mother Fard (including Al-'Umariyyatan)
  if (motherAlive) {
    if (isUmariyyatan) {
      const spouseFrac = input.deceasedGender === 'female' ? rat(1, 2) : rat(1, 4);
      const motherFrac = rDiv(rSub(R_ONE, spouseFrac), rat(3));
      entries.push({
        id: 'mother',
        heirTitle: L(locale, 'الأم', 'La Mère', 'Mother'),
        count: 1,
        fardFraction: motherFrac,
        isSpouse: false,
        shareLabel: L(locale, 'ثلث الباقي (العُمَريّتان)', '1/3 du reste (Al-‘Umariyyatan)', '1/3 of Remainder (Umariyyatan)'),
        explanation: L(
          locale,
          'قضاء عمر بن الخطاب والصحابة رضي الله عنهم: تأخذ ثلث الباقي بعد فرض أحد الزوجين لئلا تفضل على الأب.',
          'Jurisprudence d’Al-‘Umariyyatan : 1/3 du reliquat après la part du conjoint.',
          'Al-‘Umariyyatan ruling: Mother receives 1/3 of the remainder after the spouse’s share.'
        ),
        finalWeight: motherFrac,
      });
    } else {
      const isSixth = hasDescendants || hasMultipleSiblings;
      const frac = isSixth ? rat(1, 6) : rat(1, 3);
      entries.push({
        id: 'mother',
        heirTitle: L(locale, 'الأم', 'La Mère', 'Mother'),
        count: 1,
        fardFraction: frac,
        isSpouse: false,
        shareLabel: isSixth
          ? L(locale, 'السدس (1/6 فرضاً)', '1/6 (Part fixe)', '1/6 (Fixed Fard)')
          : L(locale, 'الثلث (1/3 فرضاً)', '1/3 (Part fixe)', '1/3 (Fixed Fard)'),
        explanation: isSixth
          ? L(
              locale,
              hasDescendants ? 'لوجود الفرع الوارث (النساء: ١١).' : 'لوجود جمع من الإخوة اثنين فأكثر (النساء: ١١).',
              'En présence de descendants ou de plusieurs frères/sœurs (4:11).',
              'Due to descendants or two or more siblings (Quran 4:11).'
            )
          : L(locale, 'لعدم وجود فرع وارث ولا جمع من الإخوة (النساء: ١١).', 'Absence de descendants et de frères multiples (4:11).', 'No descendants or multiple siblings (Quran 4:11).'),
        finalWeight: frac,
      });
    }
  }

  // 2B. Grandmothers (share 1/6 equally if mother is absent)
  const gmCount = (activeMatGm ? 1 : 0) + (activePatGm ? 1 : 0);
  if (gmCount > 0) {
    entries.push({
      id: 'grandmothers',
      heirTitle:
        gmCount === 2
          ? L(locale, 'الجدتان (أم الأم وأم الأب)', 'Les deux grands-mères', 'Both Grandmothers')
          : activeMatGm
            ? L(locale, 'الجدة لأم (أم الأم)', 'Grand-mère maternelle', 'Maternal Grandmother')
            : L(locale, 'الجدة لأب (أم الأب)', 'Grand-mère paternelle', 'Paternal Grandmother'),
      count: gmCount,
      fardFraction: rat(1, 6),
      isSpouse: false,
      shareLabel: L(locale, 'السدس (1/6 فرضاً)', '1/6 (Part fixe)', '1/6 (Fixed Fard)'),
      explanation: L(
        locale,
        'ميراث الجدة السدس عند عدم الأم، ويشتركن فيه بالتساوي عند التعدد (السنة النبوية).',
        'Part fixe de 1/6 en l’absence de la mère.',
        'Fixed 1/6 share in the absence of the mother (Prophetic Sunnah).'
      ),
      finalWeight: rat(1, 6),
    });
  }

  // 3. Father / Paternal Grandfather Fard (1/6 when descendants exist)
  if (fatherAlive && hasDescendants) {
    entries.push({
      id: 'father',
      heirTitle: L(locale, 'الأب', 'Le Père', 'Father'),
      count: 1,
      fardFraction: rat(1, 6),
      isSpouse: false,
      shareLabel: L(locale, 'السدس (1/6 فرضاً)', '1/6 (Part fixe)', '1/6 (Fixed Fard)'),
      explanation: hasMaleBranch
        ? L(locale, 'يرث بالفرض فقط لوجود الفرع الوارث المذكر (النساء: ١١).', '1/6 fixe en présence d’un descendant mâle (4:11).', '1/6 fixed share due to male descendant (Quran 4:11).')
        : L(locale, 'يرث السدس فرضاً لوجود الفرع الوارث المؤنث، ويأخذ الباقي تعصيباً إن وُجد.', '1/6 fixe avec filles, plus le reliquat s’il en reste.', '1/6 fixed share with daughters, plus any remaining residuary.'),
      finalWeight: rat(1, 6),
    });
  } else if (activeGf && hasDescendants) {
    entries.push({
      id: 'grandfather',
      heirTitle: L(locale, 'الجد الصحيح (أبو الأب)', 'Grand-père paternel', 'Paternal Grandfather'),
      count: 1,
      fardFraction: rat(1, 6),
      isSpouse: false,
      shareLabel: L(locale, 'السدس (1/6 فرضاً)', '1/6 (Part fixe)', '1/6 (Fixed Fard)'),
      explanation: L(
        locale,
        'يقوم الجد الصحيح مقام الأب عند عدمه فيأخذ السدس مع الفرع الوارث.',
        'Remplace le père en son absence.',
        'Takes the father’s place in his absence.'
      ),
      finalWeight: rat(1, 6),
    });
  }

  // 4. Daughters Fard (when no sons)
  if (daughters > 0 && sons === 0) {
    const frac = daughters === 1 ? rat(1, 2) : rat(2, 3);
    entries.push({
      id: 'daughters',
      heirTitle:
        daughters === 1
          ? L(locale, 'البنت', 'La Fille', 'Daughter')
          : L(locale, `البنات (${daughters})`, `Les Filles (${daughters})`, `Daughters (${daughters})`),
      count: daughters,
      fardFraction: frac,
      isSpouse: false,
      shareLabel:
        daughters === 1
          ? L(locale, 'النصف (1/2 فرضاً)', '1/2 (Part fixe)', '1/2 (Fixed Fard)')
          : L(locale, 'الثلثان (2/3 فرضاً)', '2/3 (Part fixe)', '2/3 (Fixed Fard)'),
      explanation:
        daughters === 1
          ? L(locale, 'لانفرادها وعدم وجود معصِّب (ابن) — النساء: ١١.', 'Fille unique sans frère (4:11).', 'Single daughter with no son (Quran 4:11).')
          : L(locale, 'لتعددهن وعدم وجود معصِّب (ابن) — النساء: ١١.', 'Deux filles ou plus sans frère (4:11).', 'Two or more daughters with no son (Quran 4:11).'),
      finalWeight: frac,
    });
  }

  // 4B. Son's Daughters Fard (when no sons and no son's sons and daughters < 2)
  if (activeDaughtersOfSon > 0 && activeSonsOfSon === 0 && daughters < 2) {
    const frac = daughters === 1 ? rat(1, 6) : activeDaughtersOfSon === 1 ? rat(1, 2) : rat(2, 3);
    entries.push({
      id: 'daughters-of-son',
      heirTitle:
        activeDaughtersOfSon === 1
          ? L(locale, 'بنت الابن', 'Fille du fils', 'Son’s Daughter')
          : L(locale, `بنات الابن (${activeDaughtersOfSon})`, `Filles du fils (${activeDaughtersOfSon})`, `Son’s Daughters (${activeDaughtersOfSon})`),
      count: activeDaughtersOfSon,
      fardFraction: frac,
      isSpouse: false,
      shareLabel:
        daughters === 1
          ? L(locale, 'السدس تكملة الثلثين (1/6)', '1/6 (complément des 2/3)', '1/6 (Completing 2/3)')
          : activeDaughtersOfSon === 1
            ? L(locale, 'النصف (1/2 فرضاً)', '1/2 (Part fixe)', '1/2 (Fixed Fard)')
            : L(locale, 'الثلثان (2/3 فرضاً)', '2/3 (Part fixe)', '2/3 (Fixed Fard)'),
      explanation:
        daughters === 1
          ? L(locale, 'ترث بنت الابن السدس مع البنت الواحدة تكملة للثلثين (قضاء ابن مسعود رضي الله عنه).', '1/6 pour compléter la part des 2/3 avec une fille.', 'Completes the 2/3 share alongside a single daughter.')
          : L(locale, 'تقوم بنت الابن مقام البنت عند عدم الأولاد المباشرين.', 'Remplace la fille en l’absence d’enfants directs.', 'Takes the daughter’s fixed share when no direct children exist.'),
      finalWeight: frac,
    });
  }

  // 5. Maternal Half-Siblings (Kalalah 4:12 — equal share between male & female!)
  if (activeMatSiblings > 0) {
    const frac = activeMatSiblings === 1 ? rat(1, 6) : rat(1, 3);
    entries.push({
      id: 'maternal-siblings',
      heirTitle:
        activeMatSiblings === 1
          ? L(locale, 'الأخ/الأخت لأم', 'Frère/Sœur utérin(e)', 'Maternal Half-Sibling')
          : L(locale, `الإخوة لأم (${activeMatSiblings})`, `Frères/Sœurs utérins (${activeMatSiblings})`, `Maternal Half-Siblings (${activeMatSiblings})`),
      count: activeMatSiblings,
      fardFraction: frac,
      isSpouse: false,
      shareLabel:
        activeMatSiblings === 1
          ? L(locale, 'السدس (1/6 فرضاً)', '1/6 (Part fixe)', '1/6 (Fixed Fard)')
          : L(locale, 'الثلث بالتساوي (1/3)', '1/3 à parts égales', '1/3 Shared Equally'),
      explanation: L(
        locale,
        'ميراث الكلالة للأم (النساء: ١٢): للواحد السدس وللاثنين فأكثر الثلث يستوي فيه الذكر والأنثى.',
        'Kalalah (4:12) : 1/6 pour un, 1/3 partagé également entre hommes et femmes.',
        'Kalalah (Quran 4:12): 1/6 for one, 1/3 shared equally regardless of gender.'
      ),
      finalWeight: frac,
    });
  }

  // 6. Full Sisters Fard (Kalalah: no descendants, no male ascendant, no full brothers)
  if (!hasDescendants && !hasMaleAscendant && activeFullSisters > 0 && activeFullBrothers === 0) {
    const frac = activeFullSisters === 1 ? rat(1, 2) : rat(2, 3);
    entries.push({
      id: 'sisters',
      heirTitle:
        activeFullSisters === 1
          ? L(locale, 'الأخت الشقيقة', 'La Sœur germaine', 'Full Sister')
          : L(locale, `الأخوات الشقيقات (${activeFullSisters})`, `Les Sœurs germaines (${activeFullSisters})`, `Full Sisters (${activeFullSisters})`),
      count: activeFullSisters,
      fardFraction: frac,
      isSpouse: false,
      shareLabel:
        activeFullSisters === 1
          ? L(locale, 'النصف (1/2 فرضاً)', '1/2 (Part fixe)', '1/2 (Fixed Fard)')
          : L(locale, 'الثلثان (2/3 فرضاً)', '2/3 (Part fixe)', '2/3 (Fixed Fard)'),
      explanation: L(
        locale,
        'ميراث الكلالة لعدم وجود الفرع الوارث والأب والأخ الشقيق (النساء: ١٧٦).',
        'Succession Kalalah en l’absence de descendants, de père et de frère (4:176).',
        'Kalalah inheritance with no descendants, father, or brother (Quran 4:176).'
      ),
      finalWeight: frac,
    });
  }

  // 6B. Paternal Sisters Fard (when no descendants, no male ascendant, no full brothers, no pat brothers, < 2 full sisters)
  if (
    !hasDescendants &&
    !hasMaleAscendant &&
    activeFullBrothers === 0 &&
    activePatBrothers === 0 &&
    activePatSisters > 0 &&
    !activePatSistersExhausted
  ) {
    const frac = activeFullSisters === 1 ? rat(1, 6) : activePatSisters === 1 ? rat(1, 2) : rat(2, 3);
    entries.push({
      id: 'paternal-sisters',
      heirTitle:
        activePatSisters === 1
          ? L(locale, 'الأخت لأب', 'Sœur consanguine', 'Paternal Half-Sister')
          : L(locale, `الأخوات لأب (${activePatSisters})`, `Sœurs consanguines (${activePatSisters})`, `Paternal Half-Sisters (${activePatSisters})`),
      count: activePatSisters,
      fardFraction: frac,
      isSpouse: false,
      shareLabel:
        activeFullSisters === 1
          ? L(locale, 'السدس تكملة الثلثين (1/6)', '1/6 (complément des 2/3)', '1/6 (Completing 2/3)')
          : activePatSisters === 1
            ? L(locale, 'النصف (1/2 فرضاً)', '1/2 (Part fixe)', '1/2 (Fixed Fard)')
            : L(locale, 'الثلثان (2/3 فرضاً)', '2/3 (Part fixe)', '2/3 (Fixed Fard)'),
      explanation:
        activeFullSisters === 1
          ? L(locale, 'ترث الأخت لأب السدس مع الأخت الشقيقة تكملة للثلثين.', '1/6 en complément des 2/3 avec une sœur germaine.', 'Completes the 2/3 share alongside a single full sister.')
          : L(locale, 'تقوم مقام الأخت الشقيقة عند عدمها.', 'Remplace la sœur germaine en son absence.', 'Takes the full sister’s fixed share when none exist.'),
      finalWeight: frac,
    });
  }

  // Exact LCM base (أصل المسألة) across all fixed Fard shares
  let aslBig = BigInt(1);
  let totalFard = R_ZERO;
  for (const e of entries) {
    if (!rIsZero(e.fardFraction)) {
      aslBig = lcmBig(aslBig, e.fardFraction.den);
      totalFard = rAdd(totalFard, e.fardFraction);
    }
  }
  const aslAlMasala = Number(aslBig);
  let awlBase: number | null = null;

  let caseClassification = L(locale, 'مسألة عادلة / فروض وتعصيب', 'Partage régulier (Fard & Ta‘sib)', 'Standard Distribution (Fard & Residuary)');
  if (isUmariyyatan) {
    caseClassification = L(locale, 'المسألة العُمَريّة (الغَرّاوان)', 'Cas d’Al-‘Umariyyatan', 'Al-‘Umariyyatan Special Case');
  }

  // Check 'Awl (exact rational comparison: totalFard > 1)
  if (rGt(totalFard, R_ONE)) {
    const sumNumOverAsl = rMul(totalFard, rat(aslBig));
    awlBase = Number(sumNumOverAsl.num / sumNumOverAsl.den);
    caseClassification = L(
      locale,
      `مسألة عائلة (عالت من ${aslAlMasala} إلى ${awlBase})`,
      `Cas de ‘Awl (base ajustée de ${aslAlMasala} à ${awlBase})`,
      `‘Awl Case (Base Adjusted from ${aslAlMasala} to ${awlBase})`
    );
    for (const e of entries) {
      e.finalWeight = rDiv(e.fardFraction, totalFard);
      e.shareLabel += L(locale, ' (بالعول)', ' (‘Awl)', ' (‘Awl)');
    }
    if (activeFullBrothers > 0 || activePatBrothers > 0 || sistersAreAsabahWithDaughters) {
      blockedHeirs.push({
        heirTitle: L(locale, 'العصبة (الإخوة أو الأخوات مع البنات)', 'Héritiers résiduaires', 'Residuary Heirs'),
        reason: L(
          locale,
          'استغرقت الفروض التركة بالكامل مع العول فلم يبقَ للعصبة شيء.',
          'Les parts fixes ont absorbé toute la succession par ‘Awl.',
          'Fixed shares exhausted the estate via ‘Awl, leaving no residuary.'
        ),
      });
    }
  } else {
    const remainder = rSub(R_ONE, totalFard);
    if (!rIsZero(remainder)) {
      if (sons > 0) {
        const totalUnits = BigInt(sons * 2 + daughters);
        entries.push({
          id: 'sons',
          heirTitle:
            sons === 1
              ? L(locale, 'الابن', 'Le Fils', 'Son')
              : L(locale, `الأبناء (${sons})`, `Les Fils (${sons})`, `Sons (${sons})`),
          count: sons,
          fardFraction: R_ZERO,
          isSpouse: false,
          shareLabel:
            daughters > 0
              ? L(locale, 'تعصيب بالغير (للذكر مثل حظ الأنثيين)', 'Ta‘sib (2:1 avec filles)', 'Residuary (2:1 with daughters)')
              : L(locale, 'الباقي تعصيباً بالنفس', 'Reliquat (Ta‘sib)', 'Full Residuary (‘Asabah)'),
          explanation: L(locale, 'يوصيكم الله في أولادكم للذكر مثل حظ الأنثيين (النساء: ١١).', 'Pour le garçon la part de deux filles (4:11).', 'Male receives the share of two females (Quran 4:11).'),
          finalWeight: rMul(remainder, rat(sons * 2, totalUnits)),
        });
        if (daughters > 0) {
          entries.push({
            id: 'daughters-asabah',
            heirTitle:
              daughters === 1
                ? L(locale, 'البنت', 'La Fille', 'Daughter')
                : L(locale, `البنات (${daughters})`, `Les Filles (${daughters})`, `Daughters (${daughters})`),
            count: daughters,
            fardFraction: R_ZERO,
            isSpouse: false,
            shareLabel: L(locale, 'تعصيب بالغير مع الابن', 'Ta‘sib avec le fils (1 part)', 'Residuary with Son (2:1)'),
            explanation: L(locale, 'عصبة بالغير مع الأبناء للذكر مثل حظ الأنثيين (النساء: ١١).', 'Résiduaire avec son frère (4:11).', 'Residuary co-heir alongside son(s) (Quran 4:11).'),
            finalWeight: rMul(remainder, rat(daughters, totalUnits)),
          });
        }
      } else if (activeSonsOfSon > 0) {
        const totalUnits = BigInt(activeSonsOfSon * 2 + activeDaughtersOfSon);
        entries.push({
          id: 'sons-of-son',
          heirTitle:
            activeSonsOfSon === 1
              ? L(locale, 'ابن الابن', 'Fils du fils', 'Son’s Son')
              : L(locale, `أبناء الابن (${activeSonsOfSon})`, `Fils du fils (${activeSonsOfSon})`, `Son’s Sons (${activeSonsOfSon})`),
          count: activeSonsOfSon,
          fardFraction: R_ZERO,
          isSpouse: false,
          shareLabel:
            activeDaughtersOfSon > 0
              ? L(locale, 'تعصيب بالغير (2:1)', 'Ta‘sib (2:1)', 'Residuary (2:1)')
              : L(locale, 'الباقي تعصيباً بالنفس', 'Reliquat (Ta‘sib)', 'Full Residuary'),
          explanation: L(locale, 'يعصّب ابن الابن أخواته فيأخذون الباقي للذكر مثل حظ الأنثيين.', 'Le petit-fils prend le reliquat (2:1 avec ses sœurs).', 'Son’s son takes residuary (2:1 with son’s daughters).'),
          finalWeight: rMul(remainder, rat(activeSonsOfSon * 2, totalUnits)),
        });
        if (activeDaughtersOfSon > 0) {
          entries.push({
            id: 'daughters-of-son-asabah',
            heirTitle:
              activeDaughtersOfSon === 1
                ? L(locale, 'بنت الابن', 'Fille du fils', 'Son’s Daughter')
                : L(locale, `بنات الابن (${activeDaughtersOfSon})`, `Filles du fils (${activeDaughtersOfSon})`, `Son’s Daughters (${activeDaughtersOfSon})`),
            count: activeDaughtersOfSon,
            fardFraction: R_ZERO,
            isSpouse: false,
            shareLabel: L(locale, 'تعصيب بالغير مع ابن الابن', 'Ta‘sib avec petit-fils', 'Residuary with Son’s Son'),
            explanation: L(locale, 'عصبة بالغير مع ابن الابن.', 'Résiduaire avec le fils du fils.', 'Residuary alongside son’s son.'),
            finalWeight: rMul(remainder, rat(activeDaughtersOfSon, totalUnits)),
          });
        }
      } else if (fatherAlive) {
        const existingFather = entries.find((e) => e.id === 'father');
        if (existingFather) {
          existingFather.finalWeight = rAdd(existingFather.finalWeight, remainder);
          existingFather.shareLabel = L(locale, 'السدس فرضاً + الباقي تعصيباً', '1/6 fixe + Reliquat (Ta‘sib)', '1/6 Fixed + Residuary');
        } else {
          entries.push({
            id: 'father-asabah',
            heirTitle: L(locale, 'الأب', 'Le Père', 'Father'),
            count: 1,
            fardFraction: R_ZERO,
            isSpouse: false,
            shareLabel: L(locale, 'الباقي تعصيباً بالنفس', 'Reliquat (Ta‘sib)', 'Residuary (‘Asabah)'),
            explanation: L(locale, 'أولى رجل ذكر بعد عدم وجود الفرع الوارث المذكر.', 'Plus proche agnat masculin.', 'Nearest male agnate.'),
            finalWeight: remainder,
          });
        }
      } else if (activeGf) {
        const existingGf = entries.find((e) => e.id === 'grandfather');
        if (existingGf) {
          existingGf.finalWeight = rAdd(existingGf.finalWeight, remainder);
          existingGf.shareLabel = L(locale, 'السدس فرضاً + الباقي تعصيباً', '1/6 fixe + Reliquat', '1/6 Fixed + Residuary');
        } else {
          entries.push({
            id: 'grandfather-asabah',
            heirTitle: L(locale, 'الجد الصحيح (أبو الأب)', 'Grand-père paternel', 'Paternal Grandfather'),
            count: 1,
            fardFraction: R_ZERO,
            isSpouse: false,
            shareLabel: L(locale, 'الباقي تعصيباً بالنفس', 'Reliquat (Ta‘sib)', 'Residuary (‘Asabah)'),
            explanation: L(locale, 'يقوم الجد مقام الأب في التعصيب عند عدمه.', 'Prend le reliquat en l’absence du père.', 'Takes the residuary in the father’s absence.'),
            finalWeight: remainder,
          });
        }
      } else if (activeFullBrothers > 0) {
        const totalUnits = BigInt(activeFullBrothers * 2 + activeFullSisters);
        entries.push({
          id: 'brothers',
          heirTitle:
            activeFullBrothers === 1
              ? L(locale, 'الأخ الشقيق', 'Le Frère germain', 'Full Brother')
              : L(locale, `الإخوة الأشقاء (${activeFullBrothers})`, `Les Frères germains (${activeFullBrothers})`, `Full Brothers (${activeFullBrothers})`),
          count: activeFullBrothers,
          fardFraction: R_ZERO,
          isSpouse: false,
          shareLabel:
            activeFullSisters > 0
              ? L(locale, 'تعصيب بالغير (2:1)', 'Ta‘sib (2:1 avec sœurs)', 'Residuary (2:1 with sisters)')
              : L(locale, 'الباقي تعصيباً بالنفس', 'Reliquat (Ta‘sib)', 'Full Residuary (‘Asabah)'),
          explanation: L(locale, 'عصبة لعدم وجود الابن والأب (النساء: ١٧٦).', 'Héritier résiduaire (4:176).', 'Residuary heir (Quran 4:176).'),
          finalWeight: rMul(remainder, rat(activeFullBrothers * 2, totalUnits)),
        });
        if (activeFullSisters > 0) {
          entries.push({
            id: 'sisters-asabah',
            heirTitle:
              activeFullSisters === 1
                ? L(locale, 'الأخت الشقيقة', 'La Sœur germaine', 'Full Sister')
                : L(locale, `الأخوات الشقيقات (${activeFullSisters})`, `Les Sœurs germaines (${activeFullSisters})`, `Full Sisters (${activeFullSisters})`),
            count: activeFullSisters,
            fardFraction: R_ZERO,
            isSpouse: false,
            shareLabel: L(locale, 'تعصيب بالغير مع الأخ الشقيق', 'Ta‘sib avec le frère', 'Residuary with Brother'),
            explanation: L(locale, 'وإن كانوا إخوة رجالاً ونساءً فللذكر مثل حظ الأنثيين (النساء: ١٧٦).', 'Règle 2:1 avec ses frères (4:176).', '2:1 ratio with brother(s) (Quran 4:176).'),
            finalWeight: rMul(remainder, rat(activeFullSisters, totalUnits)),
          });
        }
      } else if (sistersAreAsabahWithDaughters) {
        entries.push({
          id: 'sisters-maa-ghayr',
          heirTitle:
            activeFullSisters === 1
              ? L(locale, 'الأخت الشقيقة', 'La Sœur germaine', 'Full Sister')
              : L(locale, `الأخوات الشقيقات (${activeFullSisters})`, `Les Sœurs germaines (${activeFullSisters})`, `Full Sisters (${activeFullSisters})`),
          count: activeFullSisters,
          fardFraction: R_ZERO,
          isSpouse: false,
          shareLabel: L(locale, 'عصبة مع الغير (مع البنات)', 'Ta‘sib ma‘a al-ghayr', 'Residuary with Daughters'),
          explanation: L(locale, 'قاعدة الفرائض النبوية: «اجعلوا الأخوات مع البنات عصبة».', 'Les sœurs avec les filles deviennent résiduaires.', 'Full sisters become residuary heirs alongside daughters.'),
          finalWeight: remainder,
        });
      } else if (activePatBrothers > 0) {
        const totalUnits = BigInt(activePatBrothers * 2 + activePatSisters);
        entries.push({
          id: 'paternal-brothers',
          heirTitle:
            activePatBrothers === 1
              ? L(locale, 'الأخ لأب', 'Frère consanguin', 'Paternal Half-Brother')
              : L(locale, `الإخوة لأب (${activePatBrothers})`, `Frères consanguins (${activePatBrothers})`, `Paternal Half-Brothers (${activePatBrothers})`),
          count: activePatBrothers,
          fardFraction: R_ZERO,
          isSpouse: false,
          shareLabel:
            activePatSisters > 0
              ? L(locale, 'تعصيب بالغير (2:1)', 'Ta‘sib (2:1)', 'Residuary (2:1)')
              : L(locale, 'الباقي تعصيباً بالنفس', 'Reliquat (Ta‘sib)', 'Full Residuary'),
          explanation: L(locale, 'عصبة عند عدم الإخوة الأشقاء.', 'Résiduaire en l’absence de frères germains.', 'Residuary heir when no full brothers exist.'),
          finalWeight: rMul(remainder, rat(activePatBrothers * 2, totalUnits)),
        });
        if (activePatSisters > 0) {
          entries.push({
            id: 'paternal-sisters-asabah',
            heirTitle:
              activePatSisters === 1
                ? L(locale, 'الأخت لأب', 'Sœur consanguine', 'Paternal Half-Sister')
                : L(locale, `الأخوات لأب (${activePatSisters})`, `Sœurs consanguines (${activePatSisters})`, `Paternal Half-Sisters (${activePatSisters})`),
            count: activePatSisters,
            fardFraction: R_ZERO,
            isSpouse: false,
            shareLabel: L(locale, 'تعصيب بالغير مع الأخ لأب', 'Ta‘sib avec frère consanguin', 'Residuary with Paternal Brother'),
            explanation: L(locale, 'عصبة بالغير مع الأخ لأب (2:1).', '2:1 avec son frère consanguin.', '2:1 alongside paternal brother.'),
            finalWeight: rMul(remainder, rat(activePatSisters, totalUnits)),
          });
        }
      } else if (!siblingsBlockedBy && !patSiblingsBlockedByFull && (daughters > 0 || activeDaughtersOfSon > 0) && activePatSisters > 0) {
        entries.push({
          id: 'paternal-sisters-maa-ghayr',
          heirTitle:
            activePatSisters === 1
              ? L(locale, 'الأخت لأب', 'Sœur consanguine', 'Paternal Half-Sister')
              : L(locale, `الأخوات لأب (${activePatSisters})`, `Sœurs consanguines (${activePatSisters})`, `Paternal Half-Sisters (${activePatSisters})`),
          count: activePatSisters,
          fardFraction: R_ZERO,
          isSpouse: false,
          shareLabel: L(locale, 'عصبة مع الغير (مع البنات)', 'Ta‘sib ma‘a al-ghayr', 'Residuary with Daughters'),
          explanation: L(locale, 'الأخوات لأب مع البنات عصبة عند عدم الأشقاء.', 'Résiduaires avec les filles.', 'Residuary alongside daughters.'),
          finalWeight: remainder,
        });
      } else if (activeFullUncles > 0) {
        entries.push({
          id: 'full-uncles',
          heirTitle:
            activeFullUncles === 1
              ? L(locale, 'العم الشقيق', 'Oncle germain', 'Full Paternal Uncle')
              : L(locale, `الأعمام الأشقاء (${activeFullUncles})`, `Oncles germains (${activeFullUncles})`, `Full Paternal Uncles (${activeFullUncles})`),
          count: activeFullUncles,
          fardFraction: R_ZERO,
          isSpouse: false,
          shareLabel: L(locale, 'الباقي تعصيباً بالنفس', 'Reliquat (Ta‘sib)', 'Residuary (‘Asabah)'),
          explanation: L(locale, 'أولى رجل ذكر لعدم الفروع والأصول والإخوة.', 'Plus proche agnat masculin restant.', 'Nearest remaining male agnate.'),
          finalWeight: remainder,
        });
      } else if (activePatUncles > 0) {
        entries.push({
          id: 'paternal-uncles',
          heirTitle:
            activePatUncles === 1
              ? L(locale, 'العم لأب', 'Oncle consanguin', 'Paternal Half-Uncle')
              : L(locale, `الأعمام لأب (${activePatUncles})`, `Oncles consanguins (${activePatUncles})`, `Paternal Half-Uncles (${activePatUncles})`),
          count: activePatUncles,
          fardFraction: R_ZERO,
          isSpouse: false,
          shareLabel: L(locale, 'الباقي تعصيباً بالنفس', 'Reliquat (Ta‘sib)', 'Residuary (‘Asabah)'),
          explanation: L(locale, 'أولى رجل ذكر بعد الأعمام الأشقاء.', 'Plus proche agnat masculin restant.', 'Nearest remaining male agnate.'),
          finalWeight: remainder,
        });
      } else {
        // Radd (الرَّدّ) to non-spouse blood Fard heirs using exact rational proportion!
        const raddEligible = entries.filter((e) => !e.isSpouse && !rIsZero(e.fardFraction));
        let raddSum = R_ZERO;
        for (const e of raddEligible) raddSum = rAdd(raddSum, e.fardFraction);
        if (!rIsZero(raddSum)) {
          caseClassification = L(
            locale,
            'مسألة رادّة (طُبِّق فيها الرَّدّ على ذوي الفروض النسبية)',
            'Cas de Radd (Retour du surplus aux héritiers de sang)',
            'Radd Case (Proportional Return of Surplus to Blood Heirs)'
          );
          for (const e of raddEligible) {
            e.finalWeight = rAdd(e.finalWeight, rMul(remainder, rDiv(e.fardFraction, raddSum)));
            e.shareLabel += L(locale, ' + رَدّ', ' + Radd', ' + Radd');
          }
        }
      }
    }
  }

  let allocatedRat = R_ZERO;
  for (const e of entries) allocatedRat = rAdd(allocatedRat, e.finalWeight);
  const unallocatedRat = rGt(R_ONE, allocatedRat) ? rSub(R_ONE, allocatedRat) : R_ZERO;
  const unallocatedWeight = rToNumber(unallocatedRat);

  if (entries.length === 0) {
    caseClassification = L(
      locale,
      'لا يوجد ورثة من أصحاب الفروض أو العصبات (تؤول لذوي الأرحام أو بيت المال)',
      'Aucun héritier Fard/Ta‘sib sélectionné (Reliquat pour Dhawu al-Arham / Trésor)',
      'No Fard/Residuary Heirs Selected (Remaining Estate for Extended Kin / Bayt al-Mal)'
    );
  } else if (!rIsZero(unallocatedRat)) {
    caseClassification = L(
      locale,
      'فرض الزوجية فقط مع بقاء فائض (يُنظر فيه لذوي الأرحام أو بيت المال)',
      'Part conjugale seule avec reliquat non attribué',
      'Spouse Fixed Share Only with Unallocated Remainder'
    );
  }

  const shares: MirathShareRow[] = entries.map((e) => {
    const wNum = rToNumber(e.finalWeight);
    const totalAmount = netEstate * wNum;
    const perPersonAmount = e.count > 0 ? totalAmount / e.count : 0;
    return {
      id: e.id,
      heirTitle: e.heirTitle,
      count: e.count,
      shareTypeLabel: e.shareLabel,
      exactFraction: `${e.finalWeight.num.toString()}/${e.finalWeight.den.toString()}`,
      percentage: Number((wNum * 100).toFixed(2)),
      totalAmount: Number(totalAmount.toFixed(2)),
      perPersonAmount: Number(perPersonAmount.toFixed(2)),
      explanation: e.explanation,
    };
  });

  // Reconcile ±0.01 currency and percentage rounding residuals when 100% allocated
  const netRounded = Number(netEstate.toFixed(2));
  const unallocRounded = Number((netEstate * unallocatedWeight).toFixed(2));
  if (shares.length > 0 && rIsZero(unallocatedRat) && netRounded > 0) {
    let maxIdx = 0;
    for (let i = 1; i < shares.length; i += 1) {
      if (shares[i].totalAmount > shares[maxIdx].totalAmount) maxIdx = i;
    }
    const sumRounded = Number(shares.reduce((acc, s) => acc + s.totalAmount, 0).toFixed(2));
    const diff = Number((netRounded - sumRounded).toFixed(2));
    if (Math.abs(diff) > 0 && Math.abs(diff) <= 0.1) {
      shares[maxIdx].totalAmount = Number((shares[maxIdx].totalAmount + diff).toFixed(2));
      shares[maxIdx].perPersonAmount = Number(
        (shares[maxIdx].count > 0 ? shares[maxIdx].totalAmount / shares[maxIdx].count : 0).toFixed(2)
      );
    }
    const sumPct = Number(shares.reduce((acc, s) => acc + s.percentage, 0).toFixed(2));
    const pctDiff = Number((100 - sumPct).toFixed(2));
    if (Math.abs(pctDiff) > 0 && Math.abs(pctDiff) <= 0.1) {
      shares[maxIdx].percentage = Number((shares[maxIdx].percentage + pctDiff).toFixed(2));
    }
  }

  return {
    grossEstate: gross,
    funeralAndDebts,
    requestedBequest: reqBequest,
    appliedBequest: Number(appliedBequest.toFixed(2)),
    bequestWasCapped,
    netDistributableEstate: netRounded,
    aslAlMasala,
    awlBase,
    caseClassification,
    shares,
    blockedHeirs,
    unallocatedRemainder: unallocRounded,
  };
}
