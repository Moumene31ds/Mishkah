export type AppLocale = 'ar' | 'en' | 'fr';

const ARABIC_DIGITS = ['٠', '١', '٢', '٣', '٤', '٥', '٦', '٧', '٨', '٩'];

export function toArabicDigits(value: number | string): string {
  return String(value).replace(/\d/g, (d) => ARABIC_DIGITS[Number(d)] ?? d);
}

export function formatNum(value: number, locale: AppLocale): string {
  return locale === 'ar' ? toArabicDigits(value) : String(value);
}

export function pickText(locale: AppLocale, ar: string, en: string, fr?: string): string {
  if (locale === 'ar') return ar;
  if (locale === 'fr') return fr ?? en;
  return en;
}

export function isRTL(locale: AppLocale): boolean {
  return locale === 'ar';
}
