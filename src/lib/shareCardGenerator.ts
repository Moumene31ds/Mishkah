'use client';

export interface AyahShareCardInput {
  surahNameAr: string;
  ayahNumber: number;
  ayahText: string;
  tafsirExcerpt?: string;
  hijriDateAr?: string;
  accentHex?: string;
}

export interface AsmaShareCardInput {
  index: number;
  nameAr: string;
  meaningAr: string;
  reflectionAr: string;
  hijriDateAr?: string;
}

function isRtlLocale(locale: 'ar' | 'fr' | 'en' | 'tr' | 'id' | 'ur'): boolean {
  return locale === 'ar' || locale === 'ur';
}

function detectScriptDirection(text: string): CanvasDirection {
  return /[\u0600-\u06FF\u0750-\u077F\u08A0-\u08FF]/.test(text) ? 'rtl' : 'ltr';
}

function wrapArabicLines(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number
): string[] {
  const safeText = String(text || '').trim();
  if (!safeText) return [];
  const paragraphs = safeText.split(/\r?\n/);
  const lines: string[] = [];

  for (const para of paragraphs) {
    const words = para.trim().split(/\s+/).filter(Boolean);
    if (words.length === 0) continue;
    let current = '';
    for (const word of words) {
      const candidate = current ? `${current} ${word}` : word;
      if (ctx.measureText(candidate).width <= maxWidth) {
        current = candidate;
      } else {
        if (current) lines.push(current);
        current = word;
      }
    }
    if (current) lines.push(current);
  }
  return lines;
}

function drawRoundedRectPath(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

async function prepareBaseCard(accentHex = '#e6b980'): Promise<{
  canvas: HTMLCanvasElement;
  ctx: CanvasRenderingContext2D;
}> {
  if (typeof document === 'undefined') {
    throw new Error('2D Canvas unavailable in SSR');
  }
  if ('fonts' in document) {
    try {
      await Promise.allSettled([
        document.fonts.load('700 48px "Amiri"'),
        document.fonts.load('700 28px "Cairo"'),
        document.fonts.ready,
      ]);
    } catch {
      // Proceed cleanly
    }
  }

  const canvas = document.createElement('canvas');
  canvas.width = 1080;
  canvas.height = 1350;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('2D Canvas context unavailable');
  }

  // Deep Celestial Night Backdrop
  const bgGrad = ctx.createLinearGradient(0, 0, 1080, 1350);
  bgGrad.addColorStop(0, '#040711');
  bgGrad.addColorStop(0.45, '#0b1730');
  bgGrad.addColorStop(1, '#060913');
  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, 1080, 1350);

  // Bioluminescent Top Horizon Glow
  const glowA = ctx.createRadialGradient(540, 260, 40, 540, 260, 540);
  glowA.addColorStop(0, 'rgba(230, 185, 128, 0.28)');
  glowA.addColorStop(0.5, 'rgba(96, 213, 181, 0.12)');
  glowA.addColorStop(1, 'rgba(4, 7, 17, 0)');
  ctx.fillStyle = glowA;
  ctx.fillRect(0, 0, 1080, 900);

  // Subtle Lower Emerald Nebula
  const glowB = ctx.createRadialGradient(260, 1120, 30, 260, 1120, 480);
  glowB.addColorStop(0, 'rgba(52, 211, 153, 0.18)');
  glowB.addColorStop(1, 'rgba(4, 7, 17, 0)');
  ctx.fillStyle = glowB;
  ctx.fillRect(0, 500, 1080, 850);

  // Subtle Sacred 8-Point Star Watermark Geometry
  ctx.save();
  ctx.translate(540, 650);
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.045)';
  ctx.lineWidth = 1.5;
  for (let i = 0; i < 4; i++) {
    ctx.rotate(Math.PI / 4);
    ctx.strokeRect(-260, -260, 520, 520);
  }
  ctx.restore();

  // Outer Liquid Glass Card Panel
  ctx.save();
  drawRoundedRectPath(ctx, 74, 84, 932, 1182, 56);
  ctx.fillStyle = 'rgba(255, 255, 255, 0.055)';
  ctx.fill();
  const borderGrad = ctx.createLinearGradient(74, 84, 1006, 1266);
  borderGrad.addColorStop(0, 'rgba(255, 255, 255, 0.34)');
  borderGrad.addColorStop(0.5, 'rgba(230, 185, 128, 0.32)');
  borderGrad.addColorStop(1, 'rgba(96, 213, 181, 0.28)');
  ctx.strokeStyle = borderGrad;
  ctx.lineWidth = 2.5;
  ctx.stroke();

  // Inner subtle frame
  drawRoundedRectPath(ctx, 98, 108, 884, 1134, 42);
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.08)';
  ctx.lineWidth = 1.25;
  ctx.stroke();
  ctx.restore();

  // Top Crescent Emblem — rendered on an offscreen canvas so destination-out never punches a transparent hole through the sky!
  const emblemCanvas = document.createElement('canvas');
  emblemCanvas.width = 100;
  emblemCanvas.height = 100;
  const ectx = emblemCanvas.getContext('2d');
  if (ectx) {
    ectx.translate(50, 50);
    ectx.fillStyle = accentHex;
    ectx.beginPath();
    ectx.arc(0, 0, 34, 0, Math.PI * 2);
    ectx.fill();
    ectx.globalCompositeOperation = 'destination-out';
    ectx.beginPath();
    ectx.arc(-13, -6, 29, 0, Math.PI * 2);
    ectx.fill();
    ctx.drawImage(emblemCanvas, 490, 150);
  }

  return { canvas, ctx };
}

function drawFooter(
  ctx: CanvasRenderingContext2D,
  hijriDateAr?: string,
  locale: 'ar' | 'fr' | 'en' | 'tr' | 'id' | 'ur' = 'ar'
) {
  ctx.save();
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.14)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(220, 1132);
  ctx.lineTo(860, 1132);
  ctx.stroke();

  ctx.textAlign = 'center';
  ctx.direction = isRtlLocale(locale) ? 'rtl' : 'ltr';
  ctx.fillStyle = 'rgba(230, 185, 128, 0.92)';
  ctx.font = '700 28px "Cairo", sans-serif';
  const footerText =
    locale === 'fr'
      ? 'Mishkah  •  Verre Liquide pour la Sérénité'
      : locale === 'en'
        ? 'Mishkah  •  Liquid Glass Spiritual Companion'
        : locale === 'tr'
          ? 'Mishkah  •  Dijital Huzur ve İbadet Rehberi'
          : locale === 'id'
            ? 'Mishkah  •  Pendamping Ketenangan Spiritual'
            : locale === 'ur'
              ? 'مشکاۃ  •  روحانی سکون کا ڈیجیٹل رفیق'
              : 'مِـشـكـاة  •  الزجاج السائل للسكينة الرقمية';
  ctx.fillText(footerText, 540, 1184, 840);

  if (hijriDateAr) {
    ctx.direction = detectScriptDirection(hijriDateAr);
    ctx.fillStyle = 'rgba(255, 255, 255, 0.65)';
    ctx.font = '500 22px "Cairo", sans-serif';
    ctx.fillText(hijriDateAr, 540, 1222, 840);
  }
  ctx.restore();
}

export async function generateAyahShareCard(
  input: AyahShareCardInput & { locale?: 'ar' | 'fr' | 'en' | 'tr' | 'id' | 'ur' }
): Promise<string> {
  const locale = input.locale || 'ar';
  const { canvas, ctx } = await prepareBaseCard(input.accentHex || '#e6b980');

  ctx.save();
  ctx.textAlign = 'center';
  ctx.direction = isRtlLocale(locale) ? 'rtl' : 'ltr';

  // Surah + Ayah Pill (dynamic width so non-Arabic surah names never clip pill border)
  const headerLabel =
    locale === 'fr'
      ? `Sourate ${input.surahNameAr}  —  Verset ${input.ayahNumber}`
      : locale === 'en'
        ? `Surah ${input.surahNameAr}  —  Ayah ${input.ayahNumber}`
        : locale === 'tr'
          ? `${input.surahNameAr} Suresi  —  Ayet ${input.ayahNumber}`
          : locale === 'id'
            ? `Surah ${input.surahNameAr}  —  Ayat ${input.ayahNumber}`
            : locale === 'ur'
              ? `سورۃ ${input.surahNameAr}  —  آیت ${input.ayahNumber}`
              : `سورة ${input.surahNameAr}  —  الآية ${input.ayahNumber}`;
  ctx.font = '700 26px "Cairo", sans-serif';
  const pillW = Math.min(820, Math.max(480, ctx.measureText(headerLabel).width + 88));
  drawRoundedRectPath(ctx, 540 - pillW / 2, 268, pillW, 56, 28);
  ctx.fillStyle = 'rgba(230, 185, 128, 0.16)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(230, 185, 128, 0.42)';
  ctx.lineWidth = 1.5;
  ctx.stroke();

  ctx.fillStyle = '#fde68a';
  ctx.fillText(headerLabel, 540, 305, pillW - 44);

  // Adaptive Uthmani Ayah Font Size (shrinks gracefully for long verses like Ayat al-Kursi)
  ctx.direction = 'rtl';
  const areaTop = 368;
  const areaBottom = input.tafsirExcerpt ? 915 : 1070;
  const maxAreaHeight = areaBottom - areaTop;
  const maxTextWidth = 800;
  const len = input.ayahText.length;
  const decoratedText = `﴿ ${input.ayahText} ﴾`;

  let fontSize = len > 260 ? 40 : len > 150 ? 48 : len > 80 ? 54 : 62;
  let lineHeight = Math.round(fontSize * 1.68);
  let lines: string[] = [];

  while (fontSize >= 24) {
    ctx.font = `700 ${fontSize}px "Amiri", "Traditional Arabic", serif`;
    lines = wrapArabicLines(ctx, decoratedText, maxTextWidth);
    lineHeight = Math.round(fontSize * (fontSize <= 30 ? 1.56 : 1.68));
    if (lines.length * lineHeight <= maxAreaHeight) {
      break;
    }
    fontSize -= 2;
  }

  const maxLines = Math.max(4, Math.floor(maxAreaHeight / lineHeight));
  if (lines.length > maxLines) {
    lines = lines.slice(0, maxLines);
    const trimmedLast = lines[maxLines - 1].replace(/\s*﴾\s*$/, '').trim();
    lines[maxLines - 1] = `${trimmedLast} ... ﴾`;
  }

  // Vertical centering inside main area
  const blockHeight = lines.length * lineHeight;
  const startY = Math.max(
    areaTop + fontSize,
    areaTop + (maxAreaHeight - blockHeight) / 2 + fontSize * 0.72
  );

  ctx.fillStyle = '#ffffff';
  lines.forEach((line, idx) => {
    ctx.fillText(line, 540, startY + idx * lineHeight);
  });

  // Concise Tafsir / Translation Excerpt (script-aware even when locale !== tafsir language)
  if (input.tafsirExcerpt) {
    ctx.direction = detectScriptDirection(input.tafsirExcerpt);
    ctx.font = '500 24px "Cairo", sans-serif';
    const tafsirLines = wrapArabicLines(ctx, input.tafsirExcerpt, 780).slice(0, 3);
    const tafsirY = 980;
    ctx.fillStyle = 'rgba(167, 243, 208, 0.9)';
    tafsirLines.forEach((line, idx) => {
      ctx.fillText(line, 540, tafsirY + idx * 42);
    });
  }

  ctx.restore();
  drawFooter(ctx, input.hijriDateAr, locale);
  return canvas.toDataURL('image/png');
}

export async function generateAsmaShareCard(
  input: AsmaShareCardInput & { locale?: 'ar' | 'fr' | 'en' | 'tr' | 'id' | 'ur' }
): Promise<string> {
  const locale = input.locale || 'ar';
  const { canvas, ctx } = await prepareBaseCard('#e6b980');

  ctx.save();
  ctx.textAlign = 'center';
  ctx.direction = isRtlLocale(locale) ? 'rtl' : 'ltr';

  ctx.font = '700 24px "Cairo", sans-serif';
  const badgeTitle =
    locale === 'fr'
      ? `Noms Sublimes d’Allah  •  #${input.index}`
      : locale === 'en'
        ? `Beautiful Names of Allah  •  #${input.index}`
        : locale === 'tr'
          ? `Esma-ül Hüsna  •  #${input.index}`
          : locale === 'id'
            ? `Asmaul Husna  •  #${input.index}`
            : locale === 'ur'
              ? `اسماء الحسنیٰ  •  #${input.index}`
              : `أسماء الله الحسنى  •  #${input.index}`;
  const badgeW = Math.min(720, Math.max(440, ctx.measureText(badgeTitle).width + 80));
  drawRoundedRectPath(ctx, 540 - badgeW / 2, 272, badgeW, 52, 26);
  ctx.fillStyle = 'rgba(96, 213, 181, 0.16)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(96, 213, 181, 0.42)';
  ctx.lineWidth = 1.5;
  ctx.stroke();

  ctx.fillStyle = '#a7f3d0';
  ctx.fillText(badgeTitle, 540, 307, badgeW - 36);

  // Illuminated Sacred Name (auto-scale multi-word names such as ذو الجلال والإكرام)
  ctx.direction = detectScriptDirection(input.nameAr);
  ctx.fillStyle = '#fde68a';
  let nameFontSize = 116;
  ctx.font = `700 ${nameFontSize}px "Amiri", "Traditional Arabic", serif`;
  while (nameFontSize > 52 && ctx.measureText(input.nameAr).width > 820) {
    nameFontSize -= 4;
    ctx.font = `700 ${nameFontSize}px "Amiri", "Traditional Arabic", serif`;
  }
  ctx.fillText(input.nameAr, 540, 505);

  // Meaning
  ctx.direction = detectScriptDirection(input.meaningAr);
  ctx.fillStyle = '#ffffff';
  ctx.font = '600 32px "Cairo", sans-serif';
  const meaningLines = wrapArabicLines(ctx, input.meaningAr, 760).slice(0, 4);
  meaningLines.forEach((line, idx) => {
    ctx.fillText(line, 540, 620 + idx * 54);
  });

  // Reflection Card
  drawRoundedRectPath(ctx, 150, 840, 780, 220, 32);
  ctx.fillStyle = 'rgba(255, 255, 255, 0.06)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.14)';
  ctx.lineWidth = 1.5;
  ctx.stroke();

  ctx.direction = detectScriptDirection(input.reflectionAr);
  ctx.fillStyle = 'rgba(253, 230, 138, 0.95)';
  let reflFont = 26;
  ctx.font = `600 ${reflFont}px "Cairo", sans-serif`;
  let reflectionLines = wrapArabicLines(ctx, input.reflectionAr, 700);
  if (reflectionLines.length > 3) {
    reflFont = 22;
    ctx.font = `600 ${reflFont}px "Cairo", sans-serif`;
    reflectionLines = wrapArabicLines(ctx, input.reflectionAr, 710).slice(0, 4);
  }
  const reflLineH = reflFont <= 22 ? 42 : 48;
  const reflStartY = 912 - (reflectionLines.length >= 4 ? 14 : 0);
  reflectionLines.forEach((line, idx) => {
    ctx.fillText(line, 540, reflStartY + idx * reflLineH);
  });

  ctx.restore();
  drawFooter(ctx, input.hijriDateAr, locale);
  return canvas.toDataURL('image/png');
}

export interface HadithShareCardInput {
  number: number;
  title: string;
  maxim: string;
  reflection: string;
  reference: string;
  hijriDateAr?: string;
  locale?: 'ar' | 'fr' | 'en' | 'tr' | 'id' | 'ur';
}

export async function generateHadithShareCard(
  input: HadithShareCardInput
): Promise<string> {
  const locale = input.locale || 'ar';
  const { canvas, ctx } = await prepareBaseCard('#60d5b5');

  ctx.save();
  ctx.textAlign = 'center';
  ctx.direction = isRtlLocale(locale) ? 'rtl' : 'ltr';

  ctx.font = '700 24px "Cairo", sans-serif';
  const badgeTitle =
    locale === 'fr'
      ? `Sagesse Prophétique  •  #${input.number}`
      : locale === 'en'
        ? `Prophetic Wisdom  •  #${input.number}`
        : locale === 'tr'
          ? `Nebevi Hikmet  •  #${input.number}`
          : locale === 'id'
            ? `Hikmah Nabawiyah  •  #${input.number}`
            : locale === 'ur'
              ? `نبوی حکمت  •  #${input.number}`
              : `مشكاة السنة النبوية  •  #${input.number}`;
  const badgeW = Math.min(760, Math.max(460, ctx.measureText(badgeTitle).width + 90));
  drawRoundedRectPath(ctx, 540 - badgeW / 2, 260, badgeW, 54, 27);
  ctx.fillStyle = 'rgba(230, 185, 128, 0.16)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(230, 185, 128, 0.45)';
  ctx.lineWidth = 1.5;
  ctx.stroke();

  ctx.fillStyle = '#fde68a';
  ctx.fillText(badgeTitle, 540, 296, badgeW - 36);

  // Title
  ctx.direction = detectScriptDirection(input.title);
  ctx.fillStyle = '#a7f3d0';
  ctx.font = '700 32px "Cairo", sans-serif';
  const titleLines = wrapArabicLines(ctx, input.title, 780).slice(0, 2);
  titleLines.forEach((line, i) => {
    ctx.fillText(line, 540, 385 + i * 44);
  });

  // Maxim
  ctx.direction = detectScriptDirection(input.maxim);
  ctx.fillStyle = '#ffffff';
  const isArabicMaxim = ctx.direction === 'rtl';
  ctx.font = isArabicMaxim
    ? '700 44px "Amiri", "Traditional Arabic", serif'
    : '600 34px "Cairo", sans-serif';
  const maximLines = wrapArabicLines(ctx, input.maxim, 790).slice(0, 5);
  const maximLineH = isArabicMaxim ? 74 : 54;
  const startY = 515;
  maximLines.forEach((line, i) => {
    ctx.fillText(line, 540, startY + i * maximLineH);
  });

  // Reflection & Reference Box
  drawRoundedRectPath(ctx, 140, 865, 800, 210, 32);
  ctx.fillStyle = 'rgba(255, 255, 255, 0.065)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(96, 213, 181, 0.25)';
  ctx.lineWidth = 1.5;
  ctx.stroke();

  ctx.direction = detectScriptDirection(input.reflection);
  ctx.fillStyle = 'rgba(253, 230, 138, 0.94)';
  ctx.font = '600 24px "Cairo", sans-serif';
  const reflLines = wrapArabicLines(ctx, input.reflection, 720).slice(0, 3);
  reflLines.forEach((line, i) => {
    ctx.fillText(line, 540, 922 + i * 40);
  });

  ctx.direction = detectScriptDirection(input.reference);
  ctx.fillStyle = 'rgba(167, 243, 208, 0.85)';
  ctx.font = '700 20px "Cairo", sans-serif';
  ctx.fillText(input.reference, 540, 1052);

  ctx.restore();
  drawFooter(ctx, input.hijriDateAr, locale);
  return canvas.toDataURL('image/png');
}
