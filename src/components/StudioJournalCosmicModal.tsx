'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  BookHeart,
  CheckCircle2,
  Download,
  Moon,
  Palette,
  Plus,
  Share2,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import { LiquidGlassSurface } from '@/components/LiquidGlassSurface';
import {
  CARD_STUDIO_QUOTES,
  CARD_STUDIO_THEMES,
  type CardThemePreset,
} from '@/data/megaV7Data';
import {
  computeWeeklyWrapped,
  getCosmicAlmanac,
  getTodayKey,
  loadMuhasabahEntries,
  loadPersonalDuas,
  saveMuhasabahEntries,
  savePersonalDuas,
  type MuhasabahEntry,
  type PersonalDuaEntry,
} from '@/lib/v7Store';
import { shareArtworkDataUrl } from '@/lib/nativeBridge';
import { audioEngine } from '@/lib/audioEngine';
import { useI18n } from '@/lib/i18n';

export type StudioJournalCosmicTab = 'studio' | 'journal' | 'cosmic' | 'wrapped';

interface StudioJournalCosmicModalProps {
  open: boolean;
  initialTab?: StudioJournalCosmicTab;
  initialStudioText?: string;
  initialStudioSource?: string;
  privacyBlurSensitive?: boolean;
  isDecoySession?: boolean;
  onClose: () => void;
}

type CardAspect = 'story' | 'square' | 'wide';

function drawWrappedCanvasText(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  maxWidth: number,
  lineHeight: number
) {
  const words = text.split(/\s+/);
  const lines: string[] = [];
  let line = '';
  for (const word of words) {
    const test = line ? `${line} ${word}` : word;
    if (ctx.measureText(test).width > maxWidth && line) {
      lines.push(line);
      line = word;
    } else {
      line = test;
    }
  }
  if (line) lines.push(line);
  const totalHeight = lines.length * lineHeight;
  let startY = y - totalHeight / 2 + lineHeight / 2;
  for (const ln of lines) {
    ctx.fillText(ln, x, startY);
    startY += lineHeight;
  }
}

export const StudioJournalCosmicModal = React.memo(function StudioJournalCosmicModal({
  open,
  initialTab = 'studio',
  initialStudioText,
  initialStudioSource,
  privacyBlurSensitive = false,
  isDecoySession = false,
  onClose,
}: StudioJournalCosmicModalProps) {
  const { locale, dir } = useI18n();
  const isAr = locale === 'ar';
  const isFr = locale === 'fr';
  const L = useCallback(
    (ar: string, fr: string, en: string) => (isAr ? ar : isFr ? fr : en),
    [isAr, isFr]
  );

  const [tab, setTab] = useState<StudioJournalCosmicTab>(initialTab);

  // Card Studio state
  const [cardText, setCardText] = useState(CARD_STUDIO_QUOTES[0].text);
  const [cardSource, setCardSource] = useState(CARD_STUDIO_QUOTES[0].source);
  const [themeId, setThemeId] = useState<string>(CARD_STUDIO_THEMES[0].id);
  const [aspect, setAspect] = useState<CardAspect>('square');
  const [exportStatus, setExportStatus] = useState<string | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  // Journal & Dua Diary state
  const [journalSub, setJournalSub] = useState<'muhasabah' | 'duadiary'>('muhasabah');
  const [entries, setEntries] = useState<MuhasabahEntry[]>([]);
  const [mood, setMood] = useState<1 | 2 | 3 | 4 | 5>(4);
  const [khushu, setKhushu] = useState<1 | 2 | 3 | 4 | 5>(4);
  const [blessingInput, setBlessingInput] = useState('');
  const [reflectionInput, setReflectionInput] = useState('');

  const [personalDuas, setPersonalDuas] = useState<PersonalDuaEntry[]>([]);
  const [newDuaText, setNewDuaText] = useState('');

  useEffect(() => {
    if (open) {
      setTab(initialTab);
      if (initialStudioText) setCardText(initialStudioText);
      if (initialStudioSource) setCardSource(initialStudioSource);
      setEntries(isDecoySession ? [] : loadMuhasabahEntries());
      setPersonalDuas(isDecoySession ? [] : loadPersonalDuas());
    }
  }, [open, initialTab, initialStudioText, initialStudioSource, isDecoySession]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  const activeTheme: CardThemePreset = useMemo(
    () => CARD_STUDIO_THEMES.find((t) => t.id === themeId) || CARD_STUDIO_THEMES[0],
    [themeId]
  );

  const cosmic = useMemo(() => getCosmicAlmanac(new Date()), []);
  const wrapped = useMemo(
    () =>
      open
        ? computeWeeklyWrapped()
        : ({
            wirdCompletedCount: 0,
            wirdStreak: 0,
            activeChallengeDays: 0,
            academyXp: 0,
            academyRankAr: '',
            academyRankEn: '',
            masteredTajweedCount: 0,
            journalCount: 0,
            avgKhushu: 0,
            totalDuasCount: 0,
            answeredDuasCount: 0,
            personaAr: '',
            personaEn: '',
          } satisfies ReturnType<typeof computeWeeklyWrapped>),
    // Recompute only when modal is open or journal/duas change
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [open, entries.length, personalDuas.length]
  );

  // Render live canvas preview for Visual Card Studio
  const renderCardToCanvas = useCallback(
    (canvas: HTMLCanvasElement, scaleMultiplier = 1) => {
      const dims =
        aspect === 'story'
          ? { w: 540, h: 960 }
          : aspect === 'wide'
            ? { w: 800, h: 450 }
            : { w: 600, h: 600 };

      canvas.width = dims.w * scaleMultiplier;
      canvas.height = dims.h * scaleMultiplier;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      ctx.save();
      ctx.scale(scaleMultiplier, scaleMultiplier);

      // Rich radial + linear background
      const grad = ctx.createLinearGradient(0, 0, dims.w, dims.h);
      grad.addColorStop(0, activeTheme.bgStops[0]);
      grad.addColorStop(0.5, activeTheme.bgStops[1]);
      grad.addColorStop(1, activeTheme.bgStops[2]);
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, dims.w, dims.h);

      // Soft ambient glow orb
      const rad = ctx.createRadialGradient(
        dims.w * 0.5,
        dims.h * 0.42,
        20,
        dims.w * 0.5,
        dims.h * 0.42,
        Math.max(dims.w, dims.h) * 0.55
      );
      rad.addColorStop(0, `${activeTheme.accent}24`);
      rad.addColorStop(1, 'transparent');
      ctx.fillStyle = rad;
      ctx.fillRect(0, 0, dims.w, dims.h);

      // Outer geometric frame
      const pad = 28;
      ctx.strokeStyle = activeTheme.border;
      ctx.lineWidth = 2;
      ctx.strokeRect(pad, pad, dims.w - pad * 2, dims.h - pad * 2);
      ctx.lineWidth = 1;
      ctx.strokeRect(pad + 8, pad + 8, dims.w - (pad + 8) * 2, dims.h - (pad + 8) * 2);

      // Top ornament
      ctx.fillStyle = activeTheme.accent;
      ctx.font = 'bold 20px serif';
      ctx.textAlign = 'center';
      ctx.fillText('✦   ﷽   ✦', dims.w / 2, pad + 56);

      // Main quote text
      ctx.fillStyle = activeTheme.text;
      const fontSize = aspect === 'wide' ? 28 : 32;
      ctx.font = `bold ${fontSize}px "Amiri", "Noto Naskh Arabic", serif`;
      ctx.direction = 'rtl';
      drawWrappedCanvasText(
        ctx,
        cardText,
        dims.w / 2,
        dims.h * 0.5,
        dims.w - 110,
        fontSize * 1.75
      );

      // Source caption
      ctx.fillStyle = activeTheme.muted;
      ctx.font = '600 18px system-ui, sans-serif';
      ctx.fillText(cardSource, dims.w / 2, dims.h - pad - 58);

      // Mishkah watermark
      ctx.fillStyle = `${activeTheme.accent}cc`;
      ctx.font = '600 13px system-ui, sans-serif';
      ctx.fillText('مِشكاة • Mishkah v7.0', dims.w / 2, dims.h - pad - 24);

      ctx.restore();
    },
    [aspect, activeTheme, cardText, cardSource]
  );

  useEffect(() => {
    if (!open || tab !== 'studio') return;
    if (canvasRef.current) {
      renderCardToCanvas(canvasRef.current, 1);
    }
  }, [open, tab, renderCardToCanvas]);

  if (!open) return null;

  const exportHighResCard = async (mode: 'download' | 'share') => {
    const offscreen = document.createElement('canvas');
    renderCardToCanvas(offscreen, 2);
    const dataUrl = offscreen.toDataURL('image/png');
    if (mode === 'share') {
      try {
        await shareArtworkDataUrl({
          dataUrl,
          fileName: 'mishkah-card.png',
          title: cardSource,
          text: `${cardText}\n— ${cardSource}`,
        });
        setExportStatus(L('تم فتح المشاركة بنجاح ✨', 'Partagé ✨', 'Shared ✨'));
      } catch {
        setExportStatus(L('تم تجهيز البطاقة', 'Prêt', 'Card ready'));
      }
    } else {
      const a = document.createElement('a');
      a.href = dataUrl;
      a.download = `mishkah-v7-card-${Date.now()}.png`;
      a.click();
      setExportStatus(L('تم حفظ البطاقة بدقة عالية PNG ✨', 'Image PNG enregistrée ✨', 'High-Res PNG Saved ✨'));
    }
    setTimeout(() => setExportStatus(null), 2200);
  };

  const handleAddMuhasabah = () => {
    if (!reflectionInput.trim() && !blessingInput.trim()) return;
    audioEngine.playSoftUiTap(false);
    const next: MuhasabahEntry = {
      id: `m-${Date.now()}`,
      dateKey: getTodayKey(),
      createdAt: Date.now(),
      mood,
      khushu,
      blessings: blessingInput
        .split(/[\n،,]/)
        .map((s) => s.trim())
        .filter(Boolean),
      reflection: reflectionInput.trim(),
    };
    const updated = [next, ...entries];
    setEntries(updated);
    if (!isDecoySession) saveMuhasabahEntries(updated);
    setBlessingInput('');
    setReflectionInput('');
  };

  const handleAddPersonalDua = () => {
    if (!newDuaText.trim()) return;
    audioEngine.playSoftUiTap(false);
    const next: PersonalDuaEntry = {
      id: `d-${Date.now()}`,
      text: newDuaText.trim(),
      category: 'personal',
      createdAt: Date.now(),
      status: 'praying',
    };
    const updated = [next, ...personalDuas];
    setPersonalDuas(updated);
    if (!isDecoySession) savePersonalDuas(updated);
    setNewDuaText('');
  };

  const toggleDuaAnswered = (id: string) => {
    audioEngine.playSoftUiTap(false);
    const updated = personalDuas.map((d) =>
      d.id === id
        ? {
            ...d,
            status: d.status === 'answered' ? ('praying' as const) : ('answered' as const),
            answeredAt: d.status === 'answered' ? undefined : Date.now(),
          }
        : d
    );
    setPersonalDuas(updated);
    if (!isDecoySession) savePersonalDuas(updated);
  };

  const deletePersonalDua = (id: string) => {
    const updated = personalDuas.filter((d) => d.id !== id);
    setPersonalDuas(updated);
    if (!isDecoySession) savePersonalDuas(updated);
  };

  const blurClass = privacyBlurSensitive || isDecoySession ? 'blur-sm select-none transition' : '';

  return (
    <div
      dir={dir}
      role="dialog"
      aria-modal="true"
      aria-label={L('استوديو البطاقات والمحاسبة والكون', 'Studio Cartes, Journal & Cosmos', 'Card Studio, Journal & Cosmos')}
      className="fixed inset-0 z-40 flex items-end sm:items-center justify-center mishkah-modal-backdrop safe-modal-inset p-0 sm:p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <LiquidGlassSurface
        layerOrder={3}
        radiusPx={28}
        className="w-full max-w-3xl mobile-sheet-frame mishkah-sheet-enter flex flex-col overflow-hidden rounded-t-[28px] sm:rounded-[28px] text-white"
      >
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-white/10">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-gradient-to-br from-violet-400/30 to-amber-400/30 border border-violet-300/30 flex items-center justify-center">
              <Sparkles className="w-5 h-5 text-violet-200" />
            </div>
            <div>
              <h2 className="text-base sm:text-lg font-bold">
                {L(
                  'الاستوديو البصري • دفتر المحاسبة • المرصد الفلكي',
                  'Studio Cartes • Journal • Observatoire Lunaire',
                  'Visual Studio • Muhasabah Journal • Cosmic Almanac'
                )}
              </h2>
              <p className="text-xs text-white/60">
                {L(
                  'مِشكاة v7.0 — إبداع وتأمل ورصد فلكي وحصاد أسبوعي',
                  'Mishkah v7.0 Suite',
                  'Mishkah v7.0 Creative & Spiritual Suite'
                )}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-9 h-9 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center"
            aria-label="Close"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Tabs */}
        <div className="grid grid-cols-4 gap-1.5 px-4 pt-3 pb-2 border-b border-white/10">
          {[
            { id: 'studio' as const, icon: Palette, ar: 'البطاقات', fr: 'Cartes', en: 'Card Studio' },
            { id: 'journal' as const, icon: BookHeart, ar: 'المحاسبة', fr: 'Journal', en: 'Journal' },
            { id: 'cosmic' as const, icon: Moon, ar: 'المرصد', fr: 'Lune', en: 'Cosmic' },
            { id: 'wrapped' as const, icon: Sparkles, ar: 'الحصاد', fr: 'Bilan', en: 'Wrapped' },
          ].map((item) => {
            const Icon = item.icon;
            const active = tab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  audioEngine.playSoftUiTap(false);
                  setTab(item.id);
                }}
                className={`flex items-center justify-center gap-1.5 py-2.5 px-2 rounded-2xl text-xs sm:text-sm font-semibold transition ${
                  active
                    ? 'bg-violet-500/30 border border-violet-300/45 text-violet-100'
                    : 'bg-white/5 border border-transparent text-white/65 hover:bg-white/10'
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span className="truncate">{L(item.ar, item.fr, item.en)}</span>
              </button>
            );
          })}
        </div>

        {/* Content */}
        <div className="flex-1 overflow-y-auto mobile-sheet-scroll mobile-modal-scroll-pad p-4 sm:p-5 space-y-4">
          {tab === 'studio' && (
            <div className="space-y-4">
              {/* Live Canvas Preview */}
              <div className="flex justify-center bg-black/35 rounded-3xl p-4 border border-white/10">
                <canvas
                  ref={canvasRef}
                  className="max-h-[300px] w-auto rounded-2xl shadow-2xl border border-white/15"
                />
              </div>

              {/* Aspect Ratio & Actions */}
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex gap-1.5">
                  {[
                    { id: 'square' as const, label: '1:1' },
                    { id: 'story' as const, label: '9:16 Story' },
                    { id: 'wide' as const, label: '16:9' },
                  ].map((a) => (
                    <button
                      key={a.id}
                      type="button"
                      onClick={() => setAspect(a.id)}
                      className={`px-3 py-1.5 rounded-xl text-xs font-semibold border ${
                        aspect === a.id
                          ? 'bg-amber-400/25 border-amber-300/50 text-amber-100'
                          : 'bg-white/6 border-white/10 text-white/70'
                      }`}
                    >
                      {a.label}
                    </button>
                  ))}
                </div>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => void exportHighResCard('download')}
                    className="px-4 py-2 rounded-xl bg-emerald-400 text-slate-950 font-bold text-xs flex items-center gap-1.5"
                  >
                    <Download className="w-3.5 h-3.5" />
                    {L('حفظ PNG', 'Enregistrer', 'Save PNG')}
                  </button>
                  <button
                    type="button"
                    onClick={() => void exportHighResCard('share')}
                    className="px-4 py-2 rounded-xl bg-white/15 hover:bg-white/25 text-white font-bold text-xs flex items-center gap-1.5"
                  >
                    <Share2 className="w-3.5 h-3.5" />
                    {L('مشاركة', 'Partager', 'Share')}
                  </button>
                </div>
              </div>
              {exportStatus && (
                <div className="text-center text-xs font-semibold text-emerald-300">
                  {exportStatus}
                </div>
              )}

              {/* Theme Swatches */}
              <div className="grid grid-cols-3 sm:grid-cols-6 gap-2">
                {CARD_STUDIO_THEMES.map((th) => (
                  <button
                    key={th.id}
                    type="button"
                    onClick={() => setThemeId(th.id)}
                    className={`p-2 rounded-2xl border text-center transition ${
                      themeId === th.id
                        ? 'border-amber-300 ring-2 ring-amber-300/30'
                        : 'border-white/15'
                    }`}
                    style={{
                      background: `linear-gradient(135deg, ${th.bgStops[0]}, ${th.bgStops[1]})`,
                    }}
                  >
                    <div className="text-[11px] font-bold truncate" style={{ color: th.text }}>
                      {isAr ? th.nameAr : th.nameEn}
                    </div>
                  </button>
                ))}
              </div>

              {/* Quick Quotes */}
              <div className="flex gap-1.5 overflow-x-auto pb-1">
                {CARD_STUDIO_QUOTES.map((q) => (
                  <button
                    key={q.id}
                    type="button"
                    onClick={() => {
                      setCardText(q.text);
                      setCardSource(q.source);
                    }}
                    className="shrink-0 px-3 py-1.5 rounded-xl bg-white/8 hover:bg-white/15 border border-white/10 text-xs text-white/85"
                  >
                    {q.source}
                  </button>
                ))}
              </div>

              {/* Custom Text & Source */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                <textarea
                  rows={2}
                  value={cardText}
                  onChange={(e) => setCardText(e.target.value)}
                  className="sm:col-span-2 rounded-2xl bg-white/8 border border-white/15 p-3 text-sm text-white focus:outline-none focus:border-amber-300/50"
                  placeholder={L('اكتب آية أو دعاء...', 'Texte...', 'Enter verse or dua...')}
                />
                <input
                  type="text"
                  value={cardSource}
                  onChange={(e) => setCardSource(e.target.value)}
                  className="rounded-2xl bg-white/8 border border-white/15 p-3 text-sm text-white focus:outline-none focus:border-amber-300/50"
                  placeholder={L('المصدر / السورة', 'Source', 'Source')}
                />
              </div>
            </div>
          )}

          {tab === 'journal' && (
            <div className="space-y-4">
              {/* Sub-switch */}
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => setJournalSub('muhasabah')}
                  className={`flex-1 py-2 rounded-xl text-xs font-bold border ${
                    journalSub === 'muhasabah'
                      ? 'bg-emerald-500/25 border-emerald-300/50 text-emerald-100'
                      : 'bg-white/6 border-white/10 text-white/70'
                  }`}
                >
                  📝 {L('دفتر المحاسبة والامتنان', 'Journal Muhasabah', 'Muhasabah & Gratitude')}
                </button>
                <button
                  type="button"
                  onClick={() => setJournalSub('duadiary')}
                  className={`flex-1 py-2 rounded-xl text-xs font-bold border ${
                    journalSub === 'duadiary'
                      ? 'bg-amber-500/25 border-amber-300/50 text-amber-100'
                      : 'bg-white/6 border-white/10 text-white/70'
                  }`}
                >
                  🤲 {L('سجل الدعوات المستجابة', 'Journal des Duas', 'Answered Dua Diary')} ({personalDuas.length})
                </button>
              </div>

              {journalSub === 'muhasabah' ? (
                <>
                  <div className="rounded-3xl bg-white/7 border border-white/12 p-4 space-y-3">
                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <div className="text-xs text-white/60 mb-1.5">
                          {L('صفاء القلب اليوم', 'Sérénité du cœur', 'Heart Serenity')}
                        </div>
                        <div className="flex gap-1">
                          {([1, 2, 3, 4, 5] as const).map((n) => (
                            <button
                              key={n}
                              type="button"
                              onClick={() => setMood(n)}
                              className={`flex-1 py-1.5 rounded-xl text-xs font-bold border ${
                                mood === n
                                  ? 'bg-amber-400 text-slate-950 border-amber-300'
                                  : 'bg-white/8 border-white/10 text-white/70'
                              }`}
                            >
                              {n}
                            </button>
                          ))}
                        </div>
                      </div>
                      <div>
                        <div className="text-xs text-white/60 mb-1.5">
                          {L('درجة الخشوع في الصلاة', 'Niveau de Khushu', 'Prayer Khushu')}
                        </div>
                        <div className="flex gap-1">
                          {([1, 2, 3, 4, 5] as const).map((n) => (
                            <button
                              key={n}
                              type="button"
                              onClick={() => setKhushu(n)}
                              className={`flex-1 py-1.5 rounded-xl text-xs font-bold border ${
                                khushu === n
                                  ? 'bg-emerald-400 text-slate-950 border-emerald-300'
                                  : 'bg-white/8 border-white/10 text-white/70'
                              }`}
                            >
                              {n}
                            </button>
                          ))}
                        </div>
                      </div>
                    </div>

                    <input
                      type="text"
                      value={blessingInput}
                      onChange={(e) => setBlessingInput(e.target.value)}
                      placeholder={L(
                        '3 نِعم تشكر الله عليها اليوم (افصل بفاصلة)...',
                        '3 bienfaits du jour...',
                        '3 blessings you are grateful for today (comma separated)...'
                      )}
                      className="w-full rounded-2xl bg-white/8 border border-white/12 px-4 py-2.5 text-sm text-white placeholder:text-white/40 focus:outline-none"
                    />
                    <textarea
                      rows={2}
                      value={reflectionInput}
                      onChange={(e) => setReflectionInput(e.target.value)}
                      placeholder={L(
                        'وقفة محاسبة أو خاطرة إيمانية خاصة بك (محفوظة على جهازك فقط)...',
                        'Réflexion personnelle...',
                        'Private spiritual reflection (saved locally on your device)...'
                      )}
                      className="w-full rounded-2xl bg-white/8 border border-white/12 p-3 text-sm text-white placeholder:text-white/40 focus:outline-none"
                    />
                    <button
                      type="button"
                      onClick={handleAddMuhasabah}
                      className="w-full py-2.5 rounded-2xl bg-emerald-400 text-slate-950 font-bold text-sm"
                    >
                      {L('حفظ تدوينة اليوم ✨', 'Enregistrer', 'Save Today’s Reflection ✨')}
                    </button>
                  </div>

                  <div className={`space-y-2.5 ${blurClass}`}>
                    {entries.length === 0 ? (
                      <div className="text-center text-xs text-white/50 py-6">
                        {L(
                          'ابدأ أول تدوينة امتنان ومحاسبة اليوم — كل بياناتك مشفرة محلياً على جهازك.',
                          'Aucune entrée pour le moment.',
                          'Start your first private reflection today.'
                        )}
                      </div>
                    ) : (
                      entries.map((e) => (
                        <div
                          key={e.id}
                          className="rounded-2xl bg-white/6 border border-white/10 p-3.5 space-y-2"
                        >
                          <div className="flex items-center justify-between text-xs text-white/55">
                            <span>{e.dateKey}</span>
                            <span>
                              {L('الخشوع', 'Khushu', 'Khushu')}: {e.khushu}/5 • {L('الصفاء', 'Cœur', 'Heart')}: {e.mood}/5
                            </span>
                          </div>
                          {e.blessings.length > 0 && (
                            <div className="flex flex-wrap gap-1.5">
                              {e.blessings.map((b, i) => (
                                <span
                                  key={i}
                                  className="px-2.5 py-1 rounded-xl bg-amber-400/15 border border-amber-300/30 text-xs text-amber-100"
                                >
                                  ✨ {b}
                                </span>
                              ))}
                            </div>
                          )}
                          {e.reflection && (
                            <p className="text-sm text-white/85 leading-relaxed">{e.reflection}</p>
                          )}
                        </div>
                      ))
                    )}
                  </div>
                </>
              ) : (
                <>
                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={newDuaText}
                      onChange={(e) => setNewDuaText(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') handleAddPersonalDua();
                      }}
                      placeholder={L(
                        'اكتب دعوة تلحّ بها على الله لتتابعها وتوثّق استجابتها...',
                        'Écrivez une invocation personnelle...',
                        'Write a personal dua to pray for and track...'
                      )}
                      className="flex-1 rounded-2xl bg-white/8 border border-white/15 px-4 py-2.5 text-sm text-white placeholder:text-white/40 focus:outline-none"
                    />
                    <button
                      type="button"
                      onClick={handleAddPersonalDua}
                      className="px-4 py-2.5 rounded-2xl bg-amber-400 text-slate-950 font-bold text-sm flex items-center gap-1"
                    >
                      <Plus className="w-4 h-4" />
                      {L('إضافة', 'Ajouter', 'Add')}
                    </button>
                  </div>

                  <div className={`space-y-2.5 ${blurClass}`}>
                    {personalDuas.map((d) => (
                      <div
                        key={d.id}
                        className={`rounded-2xl p-3.5 border flex items-center justify-between gap-3 ${
                          d.status === 'answered'
                            ? 'bg-emerald-500/18 border-emerald-300/40'
                            : 'bg-white/6 border-white/12'
                        }`}
                      >
                        <div className="flex-1">
                          <div className="text-sm font-semibold text-white">{d.text}</div>
                          <div className="text-[11px] text-white/55 mt-1">
                            {d.status === 'answered'
                              ? L('✨ استُجيبت بحمد الله وشكره', '✨ Exaucée Alhamdulillah', '✨ Answered Alhamdulillah')
                              : L('🤲 قيد الإلحاح والدعاء', '🤲 En invocation', '🤲 Praying with Yaqin')}
                          </div>
                        </div>
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => toggleDuaAnswered(d.id)}
                            className={`px-3 py-1.5 rounded-xl text-xs font-bold border ${
                              d.status === 'answered'
                                ? 'bg-emerald-400 text-slate-950 border-emerald-300'
                                : 'bg-white/10 text-white border-white/15'
                            }`}
                          >
                            <CheckCircle2 className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => deletePersonalDua(d.id)}
                            className="p-2 rounded-xl text-white/40 hover:text-rose-300"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                </>
              )}
            </div>
          )}

          {tab === 'cosmic' && (
            <div className="space-y-4">
              {/* Visual Moon Phase Hero */}
              <div className="rounded-3xl bg-gradient-to-br from-indigo-950/90 via-slate-900/90 to-emerald-950/70 border border-indigo-300/25 p-6 flex flex-col sm:flex-row items-center gap-6">
                <div className="relative w-36 h-36 shrink-0 flex items-center justify-center">
                  <div className="absolute inset-0 rounded-full bg-amber-300/15 blur-2xl" />
                  <svg viewBox="0 0 120 120" className="w-32 h-32 drop-shadow-[0_0_24px_rgba(253,230,138,0.4)]">
                    <defs>
                      <radialGradient id="moonLit" cx="35%" cy="35%" r="70%">
                        <stop offset="0%" stopColor="#fef9c3" />
                        <stop offset="65%" stopColor="#fde68a" />
                        <stop offset="100%" stopColor="#d97706" />
                      </radialGradient>
                    </defs>
                    <circle cx="60" cy="60" r="50" fill="#0f172a" stroke="rgba(255,255,255,0.22)" strokeWidth="1.5" />
                    {/* Exact Astronomical Dual-Arc Lunar Terminator */}
                    {(() => {
                      const r = 49;
                      const k = Math.cos(cosmic.phaseRatio * 2 * Math.PI); // +1 New, 0 Quarter, -1 Full
                      const rx = Math.max(0.5, Math.abs(k) * r);
                      const sweepOuter = cosmic.isWaxing ? 1 : 0;
                      const sweepInner = cosmic.isWaxing ? (k > 0 ? 0 : 1) : k > 0 ? 1 : 0;
                      const d = `M 60 ${60 - r} A ${r} ${r} 0 0 ${sweepOuter} 60 ${60 + r} A ${rx.toFixed(2)} ${r} 0 0 ${sweepInner} 60 ${60 - r} Z`;
                      return <path d={d} fill="url(#moonLit)" />;
                    })()}
                    {/* Subtle Lunar Maria Craters */}
                    <circle cx="46" cy="48" r="8" fill="rgba(15,23,42,0.14)" />
                    <circle cx="72" cy="66" r="10" fill="rgba(15,23,42,0.12)" />
                    <circle cx="58" cy="78" r="5.5" fill="rgba(15,23,42,0.10)" />
                  </svg>
                </div>

                <div className="text-center sm:text-start space-y-2 flex-1">
                  <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-400/20 border border-amber-300/35 text-xs font-bold text-amber-100">
                    🌙 {L('المرصد القمري الحي', 'Observatoire Lunaire', 'Live Lunar Almanac')}
                  </div>
                  <h3 className="text-2xl font-bold text-white">
                    {L(cosmic.phaseNameAr, cosmic.phaseNameFr, cosmic.phaseNameEn)}
                  </h3>
                  <p className="text-sm text-white/75">
                    {L(
                      `نسبة إضاءة القمر: ${cosmic.illuminationPct}% • عمر الهلال: ${cosmic.lunarAgeDays.toFixed(1)} يوم`,
                      `Illumination : ${cosmic.illuminationPct}% • Âge : ${cosmic.lunarAgeDays.toFixed(1)}j`,
                      `Illumination: ${cosmic.illuminationPct}% • Lunar Age: ${cosmic.lunarAgeDays.toFixed(1)} days`
                    )}
                  </p>
                </div>
              </div>

              {/* Cosmic Metrics Grid */}
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                <div className="rounded-2xl bg-white/7 border border-white/12 p-4">
                  <div className="text-xs text-white/55">{L('اكتمال البدر القادم', 'Pleine lune dans', 'Next Full Moon')}</div>
                  <div className="text-2xl font-bold text-amber-200 mt-1">
                    {cosmic.daysToFullMoon} {L('يوم', 'jours', 'days')}
                  </div>
                </div>
                <div className="rounded-2xl bg-white/7 border border-white/12 p-4">
                  <div className="text-xs text-white/55">{L('ولادة الهلال القادم', 'Nouvelle lune', 'Next New Crescent')}</div>
                  <div className="text-2xl font-bold text-cyan-200 mt-1">
                    {cosmic.daysToNewMoon} {L('يوم', 'jours', 'days')}
                  </div>
                </div>
                <div className="rounded-2xl bg-white/7 border border-white/12 p-4 col-span-2 sm:col-span-1">
                  <div className="text-xs text-white/55">{L('تقدير اليوم القمري', 'Jour lunaire', 'Lunar Day')}</div>
                  <div className="text-2xl font-bold text-emerald-200 mt-1">
                    {cosmic.hijriDayEstimate} / 30
                  </div>
                </div>
              </div>

              {/* Sunnah Fasting & Friday Blessing Indicator */}
              <div
                className={`rounded-3xl p-4 border ${
                  cosmic.isSunnahFastingDay
                    ? 'bg-emerald-500/20 border-emerald-300/40'
                    : 'bg-white/6 border-white/12'
                }`}
              >
                <div className="text-sm font-bold text-white">
                  🌿 {isAr ? cosmic.sunnahFastingLabelAr : cosmic.sunnahFastingLabelEn}
                </div>
                {cosmic.isFriday && (
                  <div className="text-xs text-amber-200 mt-2 font-semibold">
                    ✨ {L('اليوم الجمعة: لا تنسَ سورة الكهف، الإكثار من الصلاة على النبي ﷺ، وتحري ساعة الاستجابة قبل المغرب.', 'Vendredi béni : Sourate Al-Kahf et Salawat.', 'Blessed Friday: Recite Al-Kahf, send Salawat, and seek the Hour of Acceptance before Maghrib.')}
                  </div>
                )}
              </div>
            </div>
          )}

          {tab === 'wrapped' && (
            <div className="space-y-4">
              {/* Luxury Weekly Spiritual Wrapped Card */}
              <div className="rounded-[28px] bg-gradient-to-br from-emerald-900/80 via-slate-900/90 to-amber-900/60 border border-amber-300/40 p-6 space-y-5 shadow-2xl">
                <div className="flex items-center justify-between">
                  <span className="px-3 py-1 rounded-full bg-amber-400/20 border border-amber-300/40 text-xs font-bold text-amber-100">
                    ✨ {L('حصادك الإيماني الأسبوعي', 'Votre Bilan Hebdomadaire', 'Weekly Spiritual Wrapped')}
                  </span>
                  <span className="text-xs font-mono text-white/55">Mishkah v7.0</span>
                </div>

                <div>
                  <div className="text-xs text-emerald-200/80">
                    {L('لقبك الإيماني هذا الأسبوع', 'Votre titre spirituel', 'Your Spiritual Persona')}
                  </div>
                  <h3 className="text-2xl sm:text-3xl font-extrabold text-white mt-1">
                    {isAr ? wrapped.personaAr : wrapped.personaEn}
                  </h3>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                  <div className="rounded-2xl bg-black/30 border border-white/12 p-3.5">
                    <div className="text-xs text-white/60">{L('أوراد أُنجزت', 'Wirds', 'Wirds Done')}</div>
                    <div className="text-2xl font-bold text-emerald-300 mt-1">{wrapped.wirdCompletedCount}</div>
                  </div>
                  <div className="rounded-2xl bg-black/30 border border-white/12 p-3.5">
                    <div className="text-xs text-white/60">{L('نقاط الأكاديمية', 'Points XP', 'Academy XP')}</div>
                    <div className="text-2xl font-bold text-amber-300 mt-1">{wrapped.academyXp}</div>
                  </div>
                  <div className="rounded-2xl bg-black/30 border border-white/12 p-3.5">
                    <div className="text-xs text-white/60">{L('متوسط الخشوع', 'Khushu moy.', 'Avg Khushu')}</div>
                    <div className="text-2xl font-bold text-cyan-300 mt-1">{wrapped.avgKhushu}/5</div>
                  </div>
                  <div className="rounded-2xl bg-black/30 border border-white/12 p-3.5">
                    <div className="text-xs text-white/60">{L('دروس تجويد متقنة', 'Tajweed', 'Tajweed Mastered')}</div>
                    <div className="text-2xl font-bold text-violet-300 mt-1">{wrapped.masteredTajweedCount}/8</div>
                  </div>
                  <div className="rounded-2xl bg-black/30 border border-white/12 p-3.5">
                    <div className="text-xs text-white/60">{L('أيام التحديات', 'Défis', 'Challenge Days')}</div>
                    <div className="text-2xl font-bold text-orange-300 mt-1">{wrapped.activeChallengeDays}</div>
                  </div>
                  <div className="rounded-2xl bg-black/30 border border-white/12 p-3.5">
                    <div className="text-xs text-white/60">{L('دعوات مستجابة', 'Duas exaucées', 'Answered Duas')}</div>
                    <div className="text-2xl font-bold text-rose-300 mt-1">{wrapped.answeredDuasCount}</div>
                  </div>
                </div>

                <div className="pt-2 flex justify-end">
                  <button
                    type="button"
                    onClick={() => {
                      setCardText(
                        `حصادي الإيماني في مِشكاة ✨\n«${wrapped.personaAr}»\nأوراد الأسبوع: ${wrapped.wirdCompletedCount} • نقاط الأكاديمية: ${wrapped.academyXp} XP • الخشوع: ${wrapped.avgKhushu}/5`
                      );
                      setCardSource('مِشكاة v7.0 — التقرير الأسبوعي');
                      setTab('studio');
                    }}
                    className="px-4 py-2.5 rounded-2xl bg-amber-400 text-slate-950 font-bold text-xs sm:text-sm flex items-center gap-2"
                  >
                    <Palette className="w-4 h-4" />
                    {L('حوّل حصادك إلى بطاقة مشاركة PNG', 'Exporter en carte PNG', 'Turn Into Shareable PNG Card')}
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      </LiquidGlassSurface>
    </div>
  );
});
