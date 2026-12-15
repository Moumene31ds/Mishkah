import type { AppLocale } from '@/data/translations';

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
}

export interface MirathShareRow {
  id: string;
  heirTitle: string;
  count: number;
  shareTypeLabel: string; // e.g. "1/8 (فرض)" or "تعصيب"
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
};

function L(locale: AppLocale, ar: string, fr: string, en: string): string {
  if (locale === 'ar' || locale === 'ur') return ar;
  if (locale === 'fr') return fr;
  return en;
}

function safeNonNeg(value: unknown): number {
  const n = Number(value);
  return Number.isFinite(n) && n > 0 ? n : 0;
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

  const sons = Math.max(0, Math.min(30, Math.floor(input.sonsCount || 0)));
  const daughters = Math.max(0, Math.min(30, Math.floor(input.daughtersCount || 0)));
  const brothers = Math.max(0, Math.min(30, Math.floor(input.fullBrothersCount || 0)));
  const sisters = Math.max(0, Math.min(30, Math.floor(input.fullSistersCount || 0)));
  const spouseCount =
    input.deceasedGender === 'female'
      ? Math.min(1, Math.max(0, Math.floor(input.spouseCount || 0)))
      : Math.min(4, Math.max(0, Math.floor(input.spouseCount || 0)));

  const hasDescendants = sons > 0 || daughters > 0;
  const hasMaleDescendant = sons > 0;
  const totalSiblings = brothers + sisters;
  const hasMultipleSiblings = totalSiblings >= 2;

  const blockedHeirs: MirathBlockedRow[] = [];

  // Check sibling blocking (Hajb Hirman): blocked by Son or Father!
  const siblingsBlockedBySon = hasMaleDescendant && totalSiblings > 0;
  const siblingsBlockedByFather = !hasMaleDescendant && input.fatherAlive && totalSiblings > 0;

  if (siblingsBlockedBySon) {
    blockedHeirs.push({
      heirTitle: L(locale, 'الإخوة والأخوات الأشقاء', 'Frères et sœurs germains', 'Full Brothers & Sisters'),
      reason: L(
        locale,
        'محجوبون حجب حرمان بوجود الفرع الوارث المذكر (الابن).',
        'Exclus (Hajb) par la présence du fils.',
        'Excluded (Hajb) due to the presence of a son.'
      ),
    });
  } else if (siblingsBlockedByFather) {
    blockedHeirs.push({
      heirTitle: L(locale, 'الإخوة والأخوات الأشقاء', 'Frères et sœurs germains', 'Full Brothers & Sisters'),
      reason: L(
        locale,
        'محجوبون حجب حرمان باتفاق المذاهب الأربعة بوجود الأب.',
        'Exclus (Hajb) par la présence du père.',
        'Excluded (Hajb) due to the presence of the father.'
      ),
    });
  }

  const activeBrothers = siblingsBlockedBySon || siblingsBlockedByFather ? 0 : brothers;
  const activeSisters = siblingsBlockedBySon || siblingsBlockedByFather ? 0 : sisters;

  // Detect Al-'Umariyyatan (الغراوان / العمريتان):
  // Spouse + Mother + Father, NO descendants, and fewer than 2 siblings
  const isUmariyyatan =
    spouseCount > 0 &&
    input.fatherAlive &&
    input.motherAlive &&
    !hasDescendants &&
    !hasMultipleSiblings;

  interface RawShareEntry {
    id: string;
    heirTitle: string;
    count: number;
    fardFraction: number; // initial fixed fraction
    isSpouse: boolean;
    shareLabel: string;
    explanation: string;
    finalWeight: number;
  }

  const entries: RawShareEntry[] = [];

  // 1. Spouse Fard
  if (spouseCount > 0) {
    if (input.deceasedGender === 'female') {
      const frac = hasDescendants ? 1 / 4 : 1 / 2;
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
          ? L(locale, 'لوجود الفرع الوارث (النساء: ١٢).', 'En présence de descendants (An-Nisa 4:12).', 'Due to presence of descendants (Quran 4:12).')
          : L(locale, 'لعدم وجود الفرع الوارث (النساء: ١٢).', 'En l’absence de descendants (An-Nisa 4:12).', 'No descendants present (Quran 4:12).'),
        finalWeight: frac,
      });
    } else {
      const frac = hasDescendants ? 1 / 8 : 1 / 4;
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
  if (input.motherAlive) {
    if (isUmariyyatan) {
      const spouseFrac = input.deceasedGender === 'female' ? 1 / 2 : 1 / 4;
      const remAfterSpouse = 1 - spouseFrac;
      const motherFrac = remAfterSpouse / 3;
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
      const frac = hasDescendants || hasMultipleSiblings ? 1 / 6 : 1 / 3;
      entries.push({
        id: 'mother',
        heirTitle: L(locale, 'الأم', 'La Mère', 'Mother'),
        count: 1,
        fardFraction: frac,
        isSpouse: false,
        shareLabel:
          frac === 1 / 6
            ? L(locale, 'السدس (1/6 فرضاً)', '1/6 (Part fixe)', '1/6 (Fixed Fard)')
            : L(locale, 'الثلث (1/3 فرضاً)', '1/3 (Part fixe)', '1/3 (Fixed Fard)'),
        explanation:
          frac === 1 / 6
            ? L(
                locale,
                hasDescendants
                  ? 'لوجود الفرع الوارث (النساء: ١١).'
                  : 'لوجود جمع من الإخوة اثنين فأكثر (النساء: ١١).',
                'En présence de descendants ou de plusieurs frères/sœurs (4:11).',
                'Due to descendants or two or more siblings (Quran 4:11).'
              )
            : L(locale, 'لعدم وجود فرع وارث ولا جمع من الإخوة (النساء: ١١).', 'Absence de descendants et de frères multiples (4:11).', 'No descendants or multiple siblings (Quran 4:11).'),
        finalWeight: frac,
      });
    }
  }

  // 3. Father Fard (1/6 when descendants exist; if only female descendants and remainder exists, + residuary added below)
  if (input.fatherAlive && hasDescendants) {
    entries.push({
      id: 'father',
      heirTitle: L(locale, 'الأب', 'Le Père', 'Father'),
      count: 1,
      fardFraction: 1 / 6,
      isSpouse: false,
      shareLabel: L(locale, 'السدس (1/6 فرضاً)', '1/6 (Part fixe)', '1/6 (Fixed Fard)'),
      explanation: hasMaleDescendant
        ? L(locale, 'يرث بالفرض فقط لوجود الفرع الوارث المذكر (النساء: ١١).', '1/6 fixe en présence du fils (4:11).', '1/6 fixed share due to presence of a son (Quran 4:11).')
        : L(locale, 'يرث السدس فرضاً لوجود الفرع الوارث المؤنث، ويأخذ الباقي تعصيباً إن وُجد فائض.', '1/6 fixe en présence de filles, plus le reliquat s’il en reste.', '1/6 fixed share with daughters, plus any remaining residuary.'),
      finalWeight: 1 / 6,
    });
  }

  // 4. Daughters Fard (only when NO sons exist; if sons exist they share residuary 2:1)
  if (daughters > 0 && sons === 0) {
    const frac = daughters === 1 ? 1 / 2 : 2 / 3;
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

  // 5. Full Sisters Fard (Kalalah: no descendants, no father, no full brothers)
  if (!hasDescendants && !input.fatherAlive && activeSisters > 0 && activeBrothers === 0) {
    const frac = activeSisters === 1 ? 1 / 2 : 2 / 3;
    entries.push({
      id: 'sisters',
      heirTitle:
        activeSisters === 1
          ? L(locale, 'الأخت الشقيقة', 'La Sœur germaine', 'Full Sister')
          : L(locale, `الأخوات الشقيقات (${activeSisters})`, `Les Sœurs germaines (${activeSisters})`, `Full Sisters (${activeSisters})`),
      count: activeSisters,
      fardFraction: frac,
      isSpouse: false,
      shareLabel:
        activeSisters === 1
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

  // Sum of fixed Fard shares
  const totalFard = entries.reduce((acc, e) => acc + e.fardFraction, 0);
  let caseClassification = L(locale, 'مسألة عادلة / فروض وتعصيب', 'Partage régulier (Fard & Ta‘sib)', 'Standard Distribution (Fard & Residuary)');

  if (isUmariyyatan) {
    caseClassification = L(locale, 'المسألة العُمَريّة (الغَرّاوان)', 'Cas d’Al-‘Umariyyatan', 'Al-‘Umariyyatan Special Case');
  }

  // Check 'Awl (العَوْل: totalFard > 1)
  if (totalFard > 1.00001) {
    caseClassification = L(
      locale,
      'مسألة عائلة (طبّق فيها العَوْل لتزاحم الفروض)',
      'Cas de ‘Awl (Réduction proportionnelle des parts fixes)',
      '‘Awl Case (Proportional Adjustment of Fixed Shares)'
    );
    for (const e of entries) {
      e.finalWeight = e.fardFraction / totalFard;
      e.shareLabel += L(locale, ' (بالعول)', ' (‘Awl)', ' (‘Awl)');
    }
    // Any non-Fard Asabah (Full Brothers, or Full Sisters as 'Asabah ma'a al-ghayr with daughters) get 0 in 'Awl
    if (activeBrothers > 0) {
      blockedHeirs.push({
        heirTitle:
          activeSisters > 0
            ? L(locale, 'الإخوة والأخوات الأشقاء (عصبة)', 'Frères et sœurs germains (Ta‘sib)', 'Full Brothers & Sisters (Residuary)')
            : L(locale, 'الإخوة الأشقاء (عصبة)', 'Frères germains (Ta‘sib)', 'Full Brothers (Residuary)'),
        reason: L(
          locale,
          'استغرقت الفروض التركة بالكامل مع العول فلم يبقَ للعصبة شيء.',
          'Les parts fixes ont absorbé toute la succession par ‘Awl (aucun reliquat).',
          'Fixed shares exhausted the estate via ‘Awl, leaving no residuary.'
        ),
      });
    } else if (daughters > 0 && activeSisters > 0) {
      blockedHeirs.push({
        heirTitle: L(locale, 'الأخوات الشقيقات (عصبة مع الغير)', 'Sœurs germaines (Ta‘sib ma‘a al-ghayr)', 'Full Sisters (Residuary with Daughters)'),
        reason: L(
          locale,
          'استغرقت الفروض التركة بالكامل مع العول فلم يبقَ للعصبة مع الغير شيء.',
          'Les parts fixes ont absorbé toute la succession par ‘Awl (aucun reliquat).',
          'Fixed shares exhausted the estate via ‘Awl, leaving no residuary.'
        ),
      });
    }
  } else {
    const remainder = Math.max(0, 1 - totalFard);

    if (remainder > 0.00001) {
      // Determine highest priority 'Asabah (Residuary)
      if (sons > 0) {
        // Group 1: Sons (+ Daughters 2:1)
        const totalUnits = sons * 2 + daughters;
        const sonWeight = remainder * ((sons * 2) / totalUnits);
        entries.push({
          id: 'sons',
          heirTitle:
            sons === 1
              ? L(locale, 'الابن', 'Le Fils', 'Son')
              : L(locale, `الأبناء (${sons})`, `Les Fils (${sons})`, `Sons (${sons})`),
          count: sons,
          fardFraction: 0,
          isSpouse: false,
          shareLabel:
            daughters > 0
              ? L(locale, 'تعصيب بالغير (للذكر مثل حظ الأنثيين)', 'Ta‘sib (2 parts par fils)', 'Residuary (2:1 ratio with daughters)')
              : L(locale, 'الباقي تعصيباً بالنفس', 'Reliquat (Ta‘sib)', 'Full Residuary (‘Asabah)'),
          explanation: L(
            locale,
            'يوصيكم الله في أولادكم للذكر مثل حظ الأنثيين (النساء: ١١).',
            'Pour le garçon l’équivalent de la part de deux filles (4:11).',
            'For the male, what is equal to the share of two females (Quran 4:11).'
          ),
          finalWeight: sonWeight,
        });

        if (daughters > 0) {
          const daughterWeight = remainder * (daughters / totalUnits);
          entries.push({
            id: 'daughters-asabah',
            heirTitle:
              daughters === 1
                ? L(locale, 'البنت', 'La Fille', 'Daughter')
                : L(locale, `البنات (${daughters})`, `Les Filles (${daughters})`, `Daughters (${daughters})`),
            count: daughters,
            fardFraction: 0,
            isSpouse: false,
            shareLabel: L(locale, 'تعصيب بالغير مع الابن', 'Ta‘sib avec le fils (1 part)', 'Residuary with Son (2:1)'),
            explanation: L(
              locale,
              'عصبة بالغير مع الأبناء للذكر مثل حظ الأنثيين (النساء: ١١).',
              'Héritière résiduaire avec son frère (4:11).',
              'Residuary co-heir alongside son(s) (Quran 4:11).'
            ),
            finalWeight: daughterWeight,
          });
        }
      } else if (input.fatherAlive) {
        // Group 2: Father takes remainder (either alone when no descendants, or added to his 1/6 with daughters!)
        const existingFather = entries.find((e) => e.id === 'father');
        if (existingFather) {
          existingFather.finalWeight += remainder;
          existingFather.shareLabel = L(
            locale,
            'السدس فرضاً + الباقي تعصيباً',
            '1/6 fixe + Reliquat (Ta‘sib)',
            '1/6 Fixed + Residuary'
          );
        } else {
          entries.push({
            id: 'father-asabah',
            heirTitle: L(locale, 'الأب', 'Le Père', 'Father'),
            count: 1,
            fardFraction: 0,
            isSpouse: false,
            shareLabel: L(locale, 'الباقي تعصيباً بالنفس', 'Reliquat (Ta‘sib)', 'Residuary (‘Asabah)'),
            explanation: L(
              locale,
              'أولى رجل ذكر بعد عدم وجود الفرع الوارث المذكر.',
              'Plus proche agnat masculin en l’absence de fils.',
              'Nearest male agnate in the absence of sons.'
            ),
            finalWeight: remainder,
          });
        }
      } else if (activeBrothers > 0) {
        // Group 3: Full Brothers (+ Full Sisters 2:1)
        const totalUnits = activeBrothers * 2 + activeSisters;
        const broWeight = remainder * ((activeBrothers * 2) / totalUnits);
        entries.push({
          id: 'brothers',
          heirTitle:
            activeBrothers === 1
              ? L(locale, 'الأخ الشقيق', 'Le Frère germain', 'Full Brother')
              : L(locale, `الإخوة الأشقاء (${activeBrothers})`, `Les Frères germains (${activeBrothers})`, `Full Brothers (${activeBrothers})`),
          count: activeBrothers,
          fardFraction: 0,
          isSpouse: false,
          shareLabel:
            activeSisters > 0
              ? L(locale, 'تعصيب بالغير (للذكر مثل حظ الأنثيين)', 'Ta‘sib (2:1 avec sœurs)', 'Residuary (2:1 with sisters)')
              : L(locale, 'الباقي تعصيباً بالنفس', 'Reliquat (Ta‘sib)', 'Full Residuary (‘Asabah)'),
          explanation: L(
            locale,
            'عصبة لعدم وجود الابن والأب (النساء: ١٧٦).',
            'Héritier résiduaire en l’absence de fils et de père (4:176).',
            'Residuary heir in the absence of son and father (Quran 4:176).'
          ),
          finalWeight: broWeight,
        });

        if (activeSisters > 0) {
          const sisWeight = remainder * (activeSisters / totalUnits);
          entries.push({
            id: 'sisters-asabah',
            heirTitle:
              activeSisters === 1
                ? L(locale, 'الأخت الشقيقة', 'La Sœur germaine', 'Full Sister')
                : L(locale, `الأخوات الشقيقات (${activeSisters})`, `Les Sœurs germaines (${activeSisters})`, `Full Sisters (${activeSisters})`),
            count: activeSisters,
            fardFraction: 0,
            isSpouse: false,
            shareLabel: L(locale, 'تعصيب بالغير مع الأخ الشقيق', 'Ta‘sib avec le frère', 'Residuary with Brother'),
            explanation: L(
              locale,
              'وإن كانوا إخوة رجالاً ونساءً فللذكر مثل حظ الأنثيين (النساء: ١٧٦).',
              'Avec ses frères selon la règle 2:1 (4:176).',
              'Alongside brother(s) in a 2:1 ratio (Quran 4:176).'
            ),
            finalWeight: sisWeight,
          });
        }
      } else if (daughters > 0 && activeSisters > 0) {
        // Group 4: 'Asabah ma'a al-ghayr ("الأخوات مع البنات عصبة")!
        entries.push({
          id: 'sisters-maa-ghayr',
          heirTitle:
            activeSisters === 1
              ? L(locale, 'الأخت الشقيقة', 'La Sœur germaine', 'Full Sister')
              : L(locale, `الأخوات الشقيقات (${activeSisters})`, `Les Sœurs germaines (${activeSisters})`, `Full Sisters (${activeSisters})`),
          count: activeSisters,
          fardFraction: 0,
          isSpouse: false,
          shareLabel: L(locale, 'عصبة مع الغير (مع البنات)', 'Ta‘sib ma‘a al-ghayr (avec filles)', 'Residuary with Daughters'),
          explanation: L(
            locale,
            'قاعدة الفرائض النبوية: «اجعلوا الأخوات مع البنات عصبة» — تأخذن ما بقي بعد الفروض.',
            'Règle prophétique : les sœurs avec les filles deviennent héritières résiduaires.',
            'Prophetic Fara’id rule: Full sisters become residuary heirs alongside daughters.'
          ),
          finalWeight: remainder,
        });
      } else {
        // Group 5: Radd (الرَّدّ) to non-spouse blood Fard heirs!
        const raddEligible = entries.filter((e) => !e.isSpouse && e.fardFraction > 0);
        const raddSum = raddEligible.reduce((acc, e) => acc + e.fardFraction, 0);
        if (raddSum > 0) {
          caseClassification = L(
            locale,
            'مسألة رادّة (طُبِّق فيها الرَّدّ على ذوي الفروض النسبية)',
            'Cas de Radd (Retour du surplus aux héritiers de sang)',
            'Radd Case (Proportional Return of Surplus to Blood Heirs)'
          );
          for (const e of raddEligible) {
            e.finalWeight += remainder * (e.fardFraction / raddSum);
            e.shareLabel += L(locale, ' + رَدّ', ' + Radd', ' + Radd');
          }
        }
      }
    }
  }

  const allocatedWeight = entries.reduce((acc, e) => acc + e.finalWeight, 0);
  const unallocatedWeight = Math.max(0, 1 - allocatedWeight);

  if (entries.length === 0) {
    caseClassification = L(
      locale,
      'لا يوجد ورثة من أصحاب الفروض أو العصبات (تؤول لذوي الأرحام أو بيت المال)',
      'Aucun héritier Fard/Ta‘sib sélectionné (Reliquat pour Dhawu al-Arham / Trésor)',
      'No Fard/Residuary Heirs Selected (Remaining Estate for Extended Kin / Bayt al-Mal)'
    );
  } else if (unallocatedWeight > 0.00001) {
    caseClassification = L(
      locale,
      'فرض الزوجية فقط مع بقاء فائض (يُنظر فيه لذوي الأرحام أو بيت المال)',
      'Part conjugale seule avec reliquat non attribué (Dhawu al-Arham / Trésor)',
      'Spouse Fixed Share Only with Unallocated Remainder (Extended Kin / Bayt al-Mal)'
    );
  }

  const shares: MirathShareRow[] = entries.map((e) => {
    const totalAmount = netEstate * e.finalWeight;
    const perPersonAmount = e.count > 0 ? totalAmount / e.count : 0;
    return {
      id: e.id,
      heirTitle: e.heirTitle,
      count: e.count,
      shareTypeLabel: e.shareLabel,
      percentage: Number((e.finalWeight * 100).toFixed(2)),
      totalAmount: Number(totalAmount.toFixed(2)),
      perPersonAmount: Number(perPersonAmount.toFixed(2)),
      explanation: e.explanation,
    };
  });

  // Reconcile ±0.01 currency rounding residual onto the largest share when 100% allocated
  const netRounded = Number(netEstate.toFixed(2));
  const unallocRounded = Number((netEstate * unallocatedWeight).toFixed(2));
  if (shares.length > 0 && unallocatedWeight <= 0.00001 && netRounded > 0) {
    const sumRounded = Number(shares.reduce((acc, s) => acc + s.totalAmount, 0).toFixed(2));
    const diff = Number((netRounded - sumRounded).toFixed(2));
    if (Math.abs(diff) > 0 && Math.abs(diff) <= 0.05) {
      let maxIdx = 0;
      for (let i = 1; i < shares.length; i += 1) {
        if (shares[i].totalAmount > shares[maxIdx].totalAmount) maxIdx = i;
      }
      shares[maxIdx].totalAmount = Number((shares[maxIdx].totalAmount + diff).toFixed(2));
      shares[maxIdx].perPersonAmount = Number(
        (shares[maxIdx].count > 0 ? shares[maxIdx].totalAmount / shares[maxIdx].count : 0).toFixed(2)
      );
    }
  }

  return {
    grossEstate: gross,
    funeralAndDebts,
    requestedBequest: reqBequest,
    appliedBequest: Number(appliedBequest.toFixed(2)),
    bequestWasCapped,
    netDistributableEstate: netRounded,
    caseClassification,
    shares,
    blockedHeirs,
    unallocatedRemainder: unallocRounded,
  };
}
