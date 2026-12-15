'use client';

import React, { useEffect, useRef, useState } from 'react';
import {
  Check,
  ImagePlus,
  RotateCcw,
  ShieldCheck,
  SlidersHorizontal,
  Sparkles,
  UploadCloud,
  X,
} from 'lucide-react';
import { LiquidGlassSurface } from '@/components/LiquidGlassSurface';
import { useLiquidGlass } from '@/components/LiquidGlassProvider';
import { getLocalizedPresetBg, PRESET_BACKGROUNDS } from '@/data/spiritualData';
import { audioEngine } from '@/lib/audioEngine';
import { useI18n } from '@/lib/i18n';

interface BackdropCustomizerModalProps {
  open: boolean;
  onClose: () => void;
}

const IMAGE_FILE_EXT_RE = /\.(jpe?g|png|webp|avif|gif|bmp|heic|heif|svg)$/i;

function isLikelyImageFile(file: File): boolean {
  if (file.type && file.type.startsWith('image/')) return true;
  if (file.name && IMAGE_FILE_EXT_RE.test(file.name)) return true;
  // Some Android file managers omit MIME type for local gallery items; let image decoding verify
  if (!file.type || file.type === 'application/octet-stream') return true;
  return false;
}

function formatByteSize(bytes: number | undefined): string {
  if (!bytes || bytes <= 0) return '';
  if (bytes >= 1024 * 1024) {
    return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
  }
  return `${Math.max(1, Math.round(bytes / 1024))} KB`;
}

function formatMimeShort(mime: string | undefined): string {
  if (!mime) return 'ORIGINAL';
  const sub = mime.split('/')[1] || mime;
  return sub.replace('+xml', '').toUpperCase();
}

export const BackdropCustomizerModal = React.memo(function BackdropCustomizerModal({
  open,
  onClose,
}: BackdropCustomizerModalProps) {
  const { locale, t } = useI18n();
  const isAr = locale === 'ar';
  const isFr = locale === 'fr';
  const L = (ar: string, fr: string, en: string) => (isAr ? ar : isFr ? fr : en);

  const {
    backgroundConfig,
    resolvedBackgroundUrl,
    uploadOriginalBackground,
    updateBackgroundConfig,
    resetBackgroundConfig,
  } = useLiquidGlass();
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [dragging, setDragging] = useState(false);
  const [processing, setProcessing] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  const hasOpenedRef = useRef(open);
  if (open) hasOpenedRef.current = true;
  if (!open && !hasOpenedRef.current) return null;

  const handleFile = async (file: File | undefined | null) => {
    if (!file) return;
    if (!isLikelyImageFile(file)) {
      setErrorMsg(t.backdropModal.invalidFile);
      return;
    }
    if (file.size > 35 * 1024 * 1024) {
      setErrorMsg(
        L(
          'حجم الصورة أكبر من ٣٥ ميجابايت — يرجى اختيار خلفية بحجم أصغر للحفاظ على سرعة الذاكرة.',
          'Image supérieure à 35 Mo — veuillez choisir un fichier plus léger.',
          'Image exceeds 35 MB — please choose a smaller wallpaper to protect device memory.'
        )
      );
      return;
    }
    setProcessing(true);
    setErrorMsg(null);
    try {
      await uploadOriginalBackground(file);
      audioEngine.playCrystalDroplet(4, true);
    } catch {
      const isHeic = /\.(heic|heif)$/i.test(file.name || '') || /heic|heif/i.test(file.type || '');
      setErrorMsg(
        isHeic
          ? L(
              'صيغة HEIC غير مدعومة في هذا المتصفح — يرجى اختيار صورة JPG أو PNG أو WebP.',
              'Format HEIC non pris en charge ici — veuillez choisir JPG, PNG ou WebP.',
              'HEIC format is not supported on this device — please choose JPG, PNG, or WebP.'
            )
          : t.backdropModal.invalidFile
      );
    } finally {
      setProcessing(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      hidden={!open}
      aria-hidden={!open}
      aria-label={t.backdropModal.title}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      className={`${open ? 'flex' : 'hidden'} fixed inset-0 z-40 items-end sm:items-center justify-center sm:p-6 mishkah-modal-backdrop`}
    >
      <div className="w-full sm:max-w-2xl mobile-sheet-frame flex flex-col mishkah-sheet-enter">
        <LiquidGlassSurface
          radiusPx={28}
          layerOrder={3}
          className="flex flex-col max-h-full min-h-0 overflow-hidden rounded-t-[28px] rounded-b-none sm:rounded-[32px]"
        >
          {/* Mobile Bottom-Sheet Drag Pill */}
          <div className="sm:hidden flex justify-center pt-2.5 pb-0.5 shrink-0">
            <span className="w-10 h-1 rounded-full bg-white/25" />
          </div>

          {/* Header */}
          <div className="flex items-center justify-between gap-2 px-4 sm:px-5 py-3.5 sm:py-4 border-b border-white/15 shrink-0">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-9 h-9 rounded-2xl bg-sky-400/20 border border-sky-300/35 flex items-center justify-center text-sky-100 shrink-0">
                <ImagePlus className="w-5 h-5" />
              </div>
              <div className="min-w-0">
                <h2 className="text-sm sm:text-lg font-bold text-white leading-snug">
                  {t.backdropModal.title}
                </h2>
                <p className="text-[11px] sm:text-xs text-white/75 leading-snug mt-0.5">
                  {t.backdropModal.subtitle}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label={t.backdropModal.closeAria}
              className="w-10 h-10 shrink-0 rounded-full bg-white/10 hover:bg-white/20 active:scale-95 flex items-center justify-center text-white/80 hover:text-white transition touch-manipulation"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="overflow-y-auto mobile-sheet-scroll px-4 sm:px-5 py-4 space-y-4 sm:space-y-5 mobile-sheet-bottom-pad">
            {/* Upload Custom Image Box — 100% Original Lossless Quality */}
            <div
              onDragOver={(e) => {
                e.preventDefault();
                setDragging(true);
              }}
              onDragLeave={() => setDragging(false)}
              onDrop={(e) => {
                e.preventDefault();
                setDragging(false);
                void handleFile(e.dataTransfer.files?.[0]);
              }}
              className={`relative rounded-2xl border-2 border-dashed p-4 sm:p-5 text-center transition ${
                dragging
                  ? 'border-amber-300 bg-amber-400/15'
                  : 'border-white/25 bg-white/5 hover:bg-white/10'
              }`}
            >
              <input
                ref={fileInputRef}
                type="file"
                accept="image/jpeg,image/png,image/webp,image/avif,image/gif"
                aria-label={t.backdropModal.uploadBtn}
                className="hidden"
                onChange={(e) => {
                  void handleFile(e.target.files?.[0]);
                  e.target.value = '';
                }}
              />

              <div className="flex flex-col items-center gap-2.5">
                <div className="w-12 h-12 rounded-2xl bg-white/10 border border-white/20 flex items-center justify-center text-amber-200">
                  <UploadCloud className="w-6 h-6" />
                </div>
                <div>
                  <p className="text-sm font-bold text-white">
                    {processing ? t.backdropModal.processing : t.backdropModal.uploadTitle}
                  </p>
                  <p className="text-[11px] text-white/70 mt-0.5 leading-relaxed">
                    {t.backdropModal.uploadHint}
                  </p>
                </div>

                {/* Explicit Lossless Guarantee Pill */}
                <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-500/15 border border-emerald-300/35 text-[11px] font-bold text-emerald-100">
                  <ShieldCheck className="w-3.5 h-3.5 text-emerald-300 shrink-0" />
                  <span>
                    {L(
                      'دقة أصلية ١٠٠٪ • بدون ضغط تماماً',
                      'Qualité originale 100% • Zéro compression',
                      '100% True Original Quality • Zero Compression'
                    )}
                  </span>
                </span>

                <div className="flex flex-wrap items-center justify-center gap-2 mt-1 w-full">
                  <button
                    type="button"
                    disabled={processing}
                    onClick={() => fileInputRef.current?.click()}
                    className="inline-flex items-center justify-center gap-2 px-5 py-2.5 min-h-[44px] rounded-full bg-amber-400/25 hover:bg-amber-400/35 active:scale-95 border border-amber-300/45 text-xs font-bold text-amber-50 transition touch-manipulation"
                  >
                    <ImagePlus className="w-4 h-4" />
                    <span>{t.backdropModal.uploadBtn}</span>
                  </button>
                  {backgroundConfig.mode !== 'circadian' && (
                    <button
                      type="button"
                      onClick={() => {
                        audioEngine.playCrystalDroplet(1, true);
                        resetBackgroundConfig();
                      }}
                      className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 min-h-[44px] rounded-full bg-white/10 hover:bg-white/20 active:scale-95 border border-white/20 text-xs font-semibold text-white transition touch-manipulation"
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                      <span>{t.backdropModal.resetBtn}</span>
                    </button>
                  )}
                </div>
                {errorMsg && <p className="text-xs text-rose-300 mt-1">{errorMsg}</p>}
              </div>
            </div>

            {/* Active Original Uploaded Photo Preview & True Specs */}
            {backgroundConfig.mode === 'image' && resolvedBackgroundUrl && (
              <div className="p-3.5 rounded-2xl bg-emerald-500/10 border border-emerald-300/30 flex items-center gap-3">
                <img
                  src={resolvedBackgroundUrl}
                  alt={backgroundConfig.originalFileName || t.backdropModal.modeImage}
                  className="w-16 h-16 rounded-xl object-cover shrink-0 border border-white/25"
                />
                <div className="min-w-0 flex-1 space-y-1">
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <span className="text-xs font-bold text-white truncate max-w-[180px] sm:max-w-[260px]">
                      {backgroundConfig.originalFileName || t.backdropModal.modeImage}
                    </span>
                    <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-emerald-400/20 border border-emerald-300/40 text-emerald-100">
                      {formatMimeShort(backgroundConfig.originalMimeType)}
                    </span>
                  </div>
                  <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-[11px] text-white/75 font-mono" dir="ltr">
                    {backgroundConfig.originalWidth && backgroundConfig.originalHeight && (
                      <span>
                        {backgroundConfig.originalWidth} × {backgroundConfig.originalHeight} px
                      </span>
                    )}
                    {backgroundConfig.originalByteSize && (
                      <span>• {formatByteSize(backgroundConfig.originalByteSize)}</span>
                    )}
                  </div>
                  <p className="text-[10px] text-emerald-200/90">
                    {L(
                      'معروضة بأبعادها الحقيقية الكاملة دون أي تقليص أو إعادة ترميز ✓',
                      'Affichée dans sa résolution native exacte sans réencodage ✓',
                      'Displayed at exact native resolution with zero re-encoding ✓'
                    )}
                  </p>
                </div>
              </div>
            )}

            {/* Active Mode Badge & Optical Controls */}
            {backgroundConfig.mode !== 'circadian' && (
              <div className="p-4 rounded-2xl bg-white/5 border border-white/15 space-y-3.5">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 text-xs font-bold text-amber-200">
                    <SlidersHorizontal className="w-4 h-4 shrink-0" />
                    <span>{t.backdropModal.title}</span>
                  </div>
                  <span className="text-[11px] px-2.5 py-0.5 rounded-full bg-emerald-500/20 border border-emerald-300/35 text-emerald-100 shrink-0">
                    {backgroundConfig.mode === 'image'
                      ? t.backdropModal.modeImage
                      : t.backdropModal.modePreset}
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 sm:gap-3">
                  <label className="space-y-2 block">
                    <div className="flex items-center justify-between text-xs text-white/85">
                      <span>{t.backdropModal.dimLabel}</span>
                      <span className="font-mono text-amber-200" dir="ltr">
                        {Math.round(backgroundConfig.dim * 100)}%
                      </span>
                    </div>
                    <input
                      type="range"
                      min={0}
                      max={75}
                      value={Math.round(backgroundConfig.dim * 100)}
                      onChange={(e) =>
                        updateBackgroundConfig({
                          ...backgroundConfig,
                          dim: Number(e.target.value) / 100,
                        })
                      }
                      className="w-full mishkah-range accent-amber-300"
                    />
                  </label>

                  <label className="space-y-2 block">
                    <div className="flex items-center justify-between text-xs text-white/85">
                      <span>{t.backdropModal.blurLabel}</span>
                      <span className="font-mono text-sky-200" dir="ltr">
                        {Math.round(backgroundConfig.blur * 100)}%
                      </span>
                    </div>
                    <input
                      type="range"
                      min={0}
                      max={100}
                      value={Math.round(backgroundConfig.blur * 100)}
                      onChange={(e) =>
                        updateBackgroundConfig({
                          ...backgroundConfig,
                          blur: Number(e.target.value) / 100,
                        })
                      }
                      className="w-full mishkah-range accent-sky-300"
                    />
                  </label>

                  <label className="space-y-2 block">
                    <div className="flex items-center justify-between text-xs text-white/85">
                      <span>{t.backdropModal.mixLabel}</span>
                      <span className="font-mono text-emerald-200" dir="ltr">
                        {Math.round(backgroundConfig.atmosphereMix * 100)}%
                      </span>
                    </div>
                    <input
                      type="range"
                      min={0}
                      max={85}
                      value={Math.round(backgroundConfig.atmosphereMix * 100)}
                      onChange={(e) =>
                        updateBackgroundConfig({
                          ...backgroundConfig,
                          atmosphereMix: Number(e.target.value) / 100,
                        })
                      }
                      className="w-full mishkah-range accent-emerald-300"
                    />
                  </label>
                </div>
              </div>
            )}

            {/* Curated Built-in Sacred Backdrops */}
            <div className="space-y-2.5">
              <h3 className="text-xs font-bold text-white/85 flex items-center gap-1.5">
                <Sparkles className="w-3.5 h-3.5 text-amber-300" />
                <span>{t.backdropModal.curatedPresetsTitle}</span>
              </h3>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {/* Live Circadian Auto Card */}
                <button
                  type="button"
                  onClick={() => {
                    audioEngine.playCrystalDroplet(2, true);
                    resetBackgroundConfig();
                  }}
                  className={`p-3 min-h-[68px] rounded-2xl border text-start transition active:scale-[0.98] flex items-center gap-3 touch-manipulation ${
                    backgroundConfig.mode === 'circadian'
                      ? 'bg-emerald-500/20 border-emerald-300/50 text-white'
                      : 'bg-white/5 border-white/15 text-white/80 hover:bg-white/10'
                  }`}
                >
                  <div className="w-12 h-12 rounded-xl shrink-0 bg-gradient-to-br from-amber-400/50 via-indigo-500/60 to-slate-900 border border-white/25 flex items-center justify-center">
                    <Sparkles className="w-5 h-5 text-amber-100" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-bold">{t.backdropModal.modeCircadian}</span>
                      {backgroundConfig.mode === 'circadian' && (
                        <Check className="w-4 h-4 text-emerald-300 shrink-0" />
                      )}
                    </div>
                    <p className="text-[11px] text-white/65 truncate mt-0.5">
                      {t.backdropModal.resetBtn}
                    </p>
                  </div>
                </button>

                {PRESET_BACKGROUNDS.map((preset) => {
                  const selected =
                    backgroundConfig.mode === 'preset' &&
                    backgroundConfig.presetId === preset.id;
                  const locPreset = getLocalizedPresetBg(preset, locale);
                  return (
                    <button
                      key={preset.id}
                      type="button"
                      onClick={() => {
                        audioEngine.playCrystalDroplet(3, true);
                        updateBackgroundConfig({
                          mode: 'preset',
                          presetId: preset.id,
                          imageDataUrl: preset.dataUrl,
                          hasOriginalBlob: false,
                          aspect: 16 / 10,
                          dim: preset.recommendedDim,
                          blur: 0.08,
                          atmosphereMix: 0.25,
                        });
                      }}
                      className={`p-3 min-h-[68px] rounded-2xl border text-start transition active:scale-[0.98] flex items-center gap-3 touch-manipulation ${
                        selected
                          ? 'bg-amber-400/20 border-amber-300/50 text-white'
                          : 'bg-white/5 border-white/15 text-white/80 hover:bg-white/10'
                      }`}
                    >
                      <img
                        src={preset.dataUrl}
                        alt={locPreset.title}
                        className="w-12 h-12 rounded-xl object-cover shrink-0 border border-white/25"
                      />
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-bold">{locPreset.title}</span>
                          {selected && <Check className="w-4 h-4 text-amber-300 shrink-0" />}
                        </div>
                        <p className="text-[11px] text-white/65 truncate mt-0.5">
                          {locPreset.subtitle}
                        </p>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        </LiquidGlassSurface>
      </div>
    </div>
  );
});
