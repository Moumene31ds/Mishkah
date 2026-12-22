'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Bookmark,
  Check,
  Crosshair,
  Eye,
  Heart,
  ImagePlus,
  Layers,
  Monitor,
  Moon,
  Palette,
  Play,
  RotateCcw,
  ShieldCheck,
  SlidersHorizontal,
  Smartphone,
  Sparkles,
  Sun,
  Sunrise,
  Tablet,
  Trash2,
  UploadCloud,
  Wand2,
  X,
} from 'lucide-react';
import { LiquidGlassSurface } from '@/components/LiquidGlassSurface';
import { useLiquidGlass } from '@/components/LiquidGlassProvider';
import {
  ANIMATED_OVERLAY_OPTIONS,
  COLOR_GRADING_PRESETS,
  getBackdropFallbackChain,
  getLocalizedSacredTemplate,
  getSacredTemplateById,
  resolveAdaptiveTemplateMedia,
  resolveScrimColorRgb,
  SACRED_BACKDROP_TEMPLATES,
  SACRED_CATEGORIES,
  SACRED_DAY_NIGHT_PAIRS,
  SCRIM_TONE_OPTIONS,
  type SacredBackdropCategory,
  type SacredBackdropMood,
} from '@/data/sacredBackdrops';
import type {
  BackdropAnimatedOverlay,
  BackdropColorPreset,
  BackdropScrimTone,
  SavedBackdropLook,
} from '@/lib/offlineStore';
import { audioEngine } from '@/lib/audioEngine';
import { useI18n } from '@/lib/i18n';
import { useIsLightMode } from '@/lib/motionSystem';

interface BackdropCustomizerModalProps {
  open: boolean;
  onClose: () => void;
}

type StudioTab = 'gallery' | 'grading' | 'motion' | 'upload';
type PreviewDevice = 'auto' | 'phone' | 'tablet' | 'desktop';

const IMAGE_FILE_EXT_RE = /\.(jpe?g|png|webp|avif|gif|bmp|heic|heif|svg)$/i;

function isLikelyImageFile(file: File): boolean {
  if (file.type && file.type.startsWith('image/')) return true;
  if (file.name && IMAGE_FILE_EXT_RE.test(file.name)) return true;
  if (!file.type || file.type === 'application/octet-stream') return true;
  return false;
}

function formatByteSize(bytes: number | undefined): string {
  if (!bytes || bytes <= 0) return '';
  if (bytes >= 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
  return `${Math.max(1, Math.round(bytes / 1024))} KB`;
}

function formatMimeShort(mime: string | undefined): string {
  if (!mime) return 'ORIGINAL';
  const sub = mime.split('/')[1] || mime;
  return sub.replace('+xml', '').toUpperCase();
}

function handleBackdropImgError(e: React.SyntheticEvent<HTMLImageElement>, chain: string[]) {
  const img = e.currentTarget;
  const currentIdx = Number(img.dataset.fallbackIdx || '0');
  const nextIdx = currentIdx + 1;
  if (nextIdx < chain.length) {
    img.dataset.fallbackIdx = String(nextIdx);
    img.src = chain[nextIdx];
  }
}

export const BackdropCustomizerModal = React.memo(function BackdropCustomizerModal({
  open,
  onClose,
}: BackdropCustomizerModalProps) {
  const { locale, t } = useI18n();
  const isLight = useIsLightMode();
  const isAr = locale === 'ar';
  const isFr = locale === 'fr';
  const L = (ar: string, fr: string, en: string) => (isAr ? ar : isFr ? fr : en);

  const {
    backgroundConfig,
    resolvedBackgroundUrl,
    viewportOrientation,
    viewportSize,
    uploadOriginalBackground,
    updateBackgroundConfig,
    resetBackgroundConfig,
  } = useLiquidGlass();

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [activeTab, setActiveTab] = useState<StudioTab>('gallery');
  const [selectedCategory, setSelectedCategory] = useState<SacredBackdropCategory>('all');
  const [moodFilter, setMoodFilter] = useState<'all' | SacredBackdropMood>('all');
  const [previewLight, setPreviewLight] = useState<boolean>(false);
  const [previewDevice, setPreviewDevice] = useState<PreviewDevice>('auto');
  const [compareOriginal, setCompareOriginal] = useState(false);
  const [focalPicking, setFocalPicking] = useState(false);
  const [dragging, setDragging] = useState(false);
  const [processing, setProcessing] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [lookName, setLookName] = useState('');
  const [savedToast, setSavedToast] = useState<string | null>(null);

  useEffect(() => {
    setPreviewLight(isLight);
  }, [isLight, open]);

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

  const favoriteIds = backgroundConfig.favoritePresetIds ?? [];
  const savedLooks = backgroundConfig.savedLooks ?? [];

  const filteredTemplates = useMemo(() => {
    return SACRED_BACKDROP_TEMPLATES.filter((item) => {
      if (selectedCategory === 'favorites') {
        if (!favoriteIds.includes(item.id)) return false;
      } else if (selectedCategory !== 'all' && item.category !== selectedCategory) {
        return false;
      }
      if (moodFilter !== 'all' && item.mood !== moodFilter) return false;
      return true;
    });
  }, [selectedCategory, moodFilter, favoriteIds]);

  const activeTemplate = useMemo(
    () => (backgroundConfig.mode === 'preset' ? getSacredTemplateById(backgroundConfig.presetId) : undefined),
    [backgroundConfig.mode, backgroundConfig.presetId]
  );

  if (!open && !hasOpenedRef.current) return null;

  const flashToast = (msg: string) => {
    setSavedToast(msg);
    window.setTimeout(() => setSavedToast(null), 1900);
  };

  const patchBg = (patch: Partial<typeof backgroundConfig>) => {
    updateBackgroundConfig({
      ...backgroundConfig,
      ...patch,
    });
  };

  const handleSelectTemplate = (tplId: string) => {
    const tpl = getSacredTemplateById(tplId);
    if (!tpl) return;
    audioEngine.playCrystalDroplet(3, true);
    updateBackgroundConfig({
      ...backgroundConfig,
      mode: 'preset',
      presetId: tpl.id,
      imageDataUrl: tpl.imageUrl,
      hasOriginalBlob: false,
      aspect: tpl.aspect,
      dim: tpl.recommendedDim,
      blur: tpl.recommendedBlur,
      atmosphereMix: tpl.recommendedAtmoMix,
      scrimTone: tpl.recommendedScrim,
      animatedOverlay: tpl.recommendedOverlay,
      brightness: 1,
      contrast: 1,
      saturation: 1,
      warmth: 0,
      vignette: tpl.mood === 'night' ? 0.24 : 0.08,
      colorPreset: 'original',
      focalX: 50,
      focalY: 50,
      autoDayNightPair: false,
    });
  };

  const handleApplyDayNightPair = (lightId: string, darkId: string) => {
    const targetTpl = getSacredTemplateById(isLight ? lightId : darkId);
    if (!targetTpl) return;
    audioEngine.playCrystalDroplet(4, true);
    updateBackgroundConfig({
      ...backgroundConfig,
      mode: 'preset',
      presetId: targetTpl.id,
      imageDataUrl: targetTpl.imageUrl,
      hasOriginalBlob: false,
      aspect: targetTpl.aspect,
      dim: targetTpl.recommendedDim,
      blur: targetTpl.recommendedBlur,
      atmosphereMix: targetTpl.recommendedAtmoMix,
      scrimTone: 'auto',
      animatedOverlay: targetTpl.recommendedOverlay,
      brightness: 1,
      contrast: 1,
      saturation: 1,
      warmth: 0,
      vignette: 0.16,
      colorPreset: 'original',
      autoDayNightPair: true,
      pairedLightPresetId: lightId,
      pairedDarkPresetId: darkId,
    });
    flashToast(L('تم تفعيل الاقتران التلقائي لليل والنهار ✓', 'Paire Jour/Nuit activée ✓', 'Auto Day/Night Pair enabled ✓'));
  };

  const handleToggleFavorite = (e: React.MouseEvent, id: string) => {
    e.stopPropagation();
    audioEngine.playSoftUiTap(false);
    const exists = favoriteIds.includes(id);
    const next = exists ? favoriteIds.filter((x) => x !== id) : [...favoriteIds, id];
    patchBg({ favoritePresetIds: next });
  };

  const handleApplyColorPreset = (presetId: BackdropColorPreset) => {
    const meta = COLOR_GRADING_PRESETS.find((p) => p.id === presetId);
    if (!meta) return;
    audioEngine.playSoftUiTap(false);
    patchBg({
      colorPreset: meta.id,
      brightness: meta.brightness,
      contrast: meta.contrast,
      saturation: meta.saturation,
      warmth: meta.warmth,
      vignette: meta.vignette,
    });
  };

  const handleResetAdjustments = () => {
    audioEngine.playCrystalDroplet(1, true);
    patchBg({
      dim: activeTemplate ? activeTemplate.recommendedDim : 0,
      blur: activeTemplate ? activeTemplate.recommendedBlur : 0,
      atmosphereMix: activeTemplate ? activeTemplate.recommendedAtmoMix : 0,
      brightness: 1,
      contrast: 1,
      saturation: 1,
      warmth: 0,
      vignette: 0,
      scrimTone: 'auto',
      colorPreset: 'original',
      focalX: 50,
      focalY: 50,
      fitMode: 'cover',
    });
    flashToast(L('تمت إعادة ضبط المعالجة البصرية', 'Réglages réinitialisés', 'Optical adjustments reset'));
  };

  const handleSaveLook = () => {
    const trimmed = lookName.trim();
    const label =
      trimmed ||
      (activeTemplate
        ? getLocalizedSacredTemplate(activeTemplate, locale).title
        : L(`مظهر مخصص ${savedLooks.length + 1}`, `Style ${savedLooks.length + 1}`, `Custom Look ${savedLooks.length + 1}`));
    const look: SavedBackdropLook = {
      id: `look-${Date.now()}`,
      name: label,
      createdAt: Date.now(),
      presetId: backgroundConfig.presetId,
      dim: backgroundConfig.dim,
      blur: backgroundConfig.blur,
      atmosphereMix: backgroundConfig.atmosphereMix,
      brightness: backgroundConfig.brightness ?? 1,
      contrast: backgroundConfig.contrast ?? 1,
      saturation: backgroundConfig.saturation ?? 1,
      warmth: backgroundConfig.warmth ?? 0,
      vignette: backgroundConfig.vignette ?? 0,
      scrimTone: backgroundConfig.scrimTone ?? 'auto',
      colorPreset: backgroundConfig.colorPreset ?? 'original',
      animatedOverlay: backgroundConfig.animatedOverlay ?? 'none',
      parallaxStrength: backgroundConfig.parallaxStrength ?? 0.35,
      kenBurns: Boolean(backgroundConfig.kenBurns),
    };
    patchBg({ savedLooks: [look, ...savedLooks].slice(0, 12) });
    setLookName('');
    audioEngine.playCrystalDroplet(4, true);
    flashToast(L('تم حفظ المظهر في محفوظاتك ✓', 'Style sauvegardé ✓', 'Look saved to your library ✓'));
  };

  const handleApplySavedLook = (look: SavedBackdropLook) => {
    const tpl = getSacredTemplateById(look.presetId);
    audioEngine.playCrystalDroplet(3, true);
    updateBackgroundConfig({
      ...backgroundConfig,
      ...(tpl
        ? {
            mode: 'preset' as const,
            presetId: tpl.id,
            imageDataUrl: tpl.imageUrl,
            hasOriginalBlob: false,
            aspect: tpl.aspect,
          }
        : {}),
      dim: look.dim,
      blur: look.blur,
      atmosphereMix: look.atmosphereMix,
      brightness: look.brightness,
      contrast: look.contrast,
      saturation: look.saturation,
      warmth: look.warmth,
      vignette: look.vignette,
      scrimTone: look.scrimTone,
      colorPreset: look.colorPreset,
      animatedOverlay: look.animatedOverlay,
      parallaxStrength: look.parallaxStrength,
      kenBurns: look.kenBurns,
    });
    flashToast(L(`تم تطبيق «${look.name}»`, `« ${look.name} » appliqué`, `Applied "${look.name}"`));
  };

  const handleDeleteSavedLook = (id: string) => {
    patchBg({ savedLooks: savedLooks.filter((l) => l.id !== id) });
  };

  const handleToggleSlideshowItem = (id: string) => {
    const curr = backgroundConfig.slideshowPresetIds ?? [];
    const next = curr.includes(id) ? curr.filter((x) => x !== id) : [...curr, id];
    patchBg({ slideshowPresetIds: next });
  };

  const handleFile = async (file: File | undefined | null) => {
    if (!file) return;
    if (!isLikelyImageFile(file)) {
      setErrorMsg(t.backdropModal.invalidFile);
      return;
    }
    if (file.size > 25 * 1024 * 1024) {
      setErrorMsg(
        L(
          'حجم الصورة أكبر من ٢٥ ميجابايت — يرجى اختيار خلفية بحجم أصغر للحفاظ على سرعة الذاكرة.',
          'Image supérieure à 25 Mo — veuillez choisir un fichier plus léger.',
          'Image exceeds 25 MB — please choose a smaller wallpaper to protect device memory.'
        )
      );
      return;
    }
    setProcessing(true);
    setErrorMsg(null);
    try {
      await uploadOriginalBackground(file);
      audioEngine.playCrystalDroplet(4, true);
      flashToast(L('تم تطبيق الصورة بدقتها الأصلية ١٠٠٪ ✓', 'Image appliquée en qualité originale ✓', 'Applied at 100% original quality ✓'));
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

  // Compute live preview CSS filter & scrim matching the real canvas
  const previewScrim = resolveScrimColorRgb(backgroundConfig.scrimTone, previewLight);
  const pvBlur = compareOriginal ? 0 : Math.round(backgroundConfig.blur * 14);
  const pvBrightness = compareOriginal ? 1 : (backgroundConfig.brightness ?? 1);
  const pvContrast = compareOriginal ? 1 : (backgroundConfig.contrast ?? 1);
  const pvSaturation = compareOriginal ? 1 : (backgroundConfig.saturation ?? 1);
  const pvWarmth = compareOriginal ? 0 : (backgroundConfig.warmth ?? 0);
  const pvVignette = compareOriginal ? 0 : (backgroundConfig.vignette ?? 0.18);
  const pvDim = compareOriginal ? 0 : backgroundConfig.dim;
  const pvFocalX = backgroundConfig.focalX ?? 50;
  const pvFocalY = backgroundConfig.focalY ?? 50;

  const autoAdaptEnabled = backgroundConfig.autoAdaptScreen ?? true;
  const simDims =
    previewDevice === 'phone'
      ? { w: 390, h: 844 }
      : previewDevice === 'tablet'
        ? { w: 820, h: 1080 }
        : previewDevice === 'desktop'
          ? { w: 1440, h: 810 }
          : { w: viewportSize.width, h: viewportSize.height };

  const previewMedia =
    activeTemplate && backgroundConfig.mode === 'preset'
      ? resolveAdaptiveTemplateMedia(activeTemplate, simDims.w, simDims.h, autoAdaptEnabled)
      : null;

  const effectivePreviewUrl = previewMedia ? previewMedia.url : resolvedBackgroundUrl;
  const effectivePreviewAspectLabel =
    previewDevice === 'phone'
      ? '9:16'
      : previewDevice === 'tablet'
        ? '3:4'
        : previewDevice === 'desktop'
          ? '16:9'
          : viewportOrientation === 'portrait'
            ? '9:16'
            : '16:9';

  const previewFrameClass =
    previewDevice === 'phone'
      ? 'h-48 sm:h-52 aspect-[9/16] mx-auto'
      : previewDevice === 'tablet'
        ? 'h-44 sm:h-48 aspect-[4/3] mx-auto'
        : 'h-36 sm:h-44 w-full';

  const previewFilter = [
    pvBlur > 0 ? `blur(${pvBlur}px)` : '',
    Math.abs(pvBrightness - 1) > 0.01 ? `brightness(${pvBrightness.toFixed(2)})` : '',
    Math.abs(pvContrast - 1) > 0.01 ? `contrast(${pvContrast.toFixed(2)})` : '',
    Math.abs(pvSaturation - 1) > 0.01 ? `saturate(${pvSaturation.toFixed(2)})` : '',
    pvWarmth > 0.02 ? `sepia(${(pvWarmth * 0.28).toFixed(2)})` : '',
    pvWarmth < -0.02 ? `hue-rotate(${(pvWarmth * 18).toFixed(1)}deg)` : '',
  ]
    .filter(Boolean)
    .join(' ');

  const handleFocalPick = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!focalPicking) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const x = Math.round(Math.max(0, Math.min(100, ((e.clientX - rect.left) / rect.width) * 100)));
    const y = Math.round(Math.max(0, Math.min(100, ((e.clientY - rect.top) / rect.height) * 100)));
    patchBg({ focalX: x, focalY: y });
    setFocalPicking(false);
    audioEngine.playSoftUiTap(false);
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
      className={`${open ? 'flex' : 'hidden'} fixed inset-0 z-40 items-end sm:items-center justify-center sm:p-5 mishkah-modal-backdrop`}
    >
      <div className="w-full sm:max-w-3xl mobile-sheet-frame flex flex-col mishkah-sheet-enter">
        <LiquidGlassSurface
          radiusPx={30}
          layerOrder={3}
          className="flex flex-col max-h-full min-h-0 overflow-hidden rounded-t-[28px] rounded-b-none sm:rounded-[32px]"
        >
          {/* Mobile Bottom-Sheet Drag Pill */}
          <div className="sm:hidden flex justify-center pt-2.5 pb-0.5 shrink-0">
            <span className="w-10 h-1 rounded-full bg-white/25" />
          </div>

          {/* Header */}
          <div className="flex items-center justify-between gap-2 px-4 sm:px-5 py-3 border-b border-white/15 shrink-0">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-10 h-10 rounded-2xl bg-gradient-to-br from-amber-400/25 to-emerald-400/25 border border-amber-300/40 flex items-center justify-center text-amber-200 shrink-0">
                <Palette className="w-5 h-5" />
              </div>
              <div className="min-w-0">
                <h2 className="text-sm sm:text-lg font-extrabold text-white leading-snug">
                  {L('استوديو الخلفيات والمقدسات', 'Studio Fonds & Sanctuaires', 'Sacred Backdrop Studio')}
                </h2>
                <p className="text-[11px] sm:text-xs text-white/70 leading-snug truncate">
                  {L(
                    '١٩ صورة فائقة الدقة (4K UHD) + ١٠ لوحات (9:16 + 16:9) · معالجة لونية احترافية',
                    '19 photos 4K UHD + 10 œuvres (9:16 + 16:9) · Étalonnage optique · Paires Jour/Nuit',
                    '19 Ultra-HD 4K photos + 10 art plates (9:16 + 16:9) · Color grading'
                  )}
                </p>
              </div>
            </div>
            <div className="flex items-center gap-1.5 shrink-0">
              {backgroundConfig.mode !== 'circadian' && (
                <button
                  type="button"
                  onClick={() => {
                    audioEngine.playCrystalDroplet(1, true);
                    resetBackgroundConfig();
                  }}
                  title={t.backdropModal.resetBtn}
                  className="h-9 px-3 rounded-full bg-white/10 hover:bg-white/20 border border-white/15 text-[11px] font-bold text-white inline-flex items-center gap-1.5 transition touch-manipulation"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">{L('الفلكي', 'Auto', 'Reset')}</span>
                </button>
              )}
              <button
                type="button"
                onClick={onClose}
                aria-label={t.backdropModal.closeAria}
                className="w-9 h-9 rounded-full bg-white/10 hover:bg-white/20 active:scale-95 flex items-center justify-center text-white/80 hover:text-white transition touch-manipulation"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Live Interactive Preview Stage (Pinned Top) */}
          <div className="px-4 sm:px-5 pt-3 shrink-0">
            <div className="w-full flex items-center justify-center rounded-2xl bg-black/15 p-1">
              <div
                onClick={handleFocalPick}
                data-keep-white="true"
                className={`relative rounded-2xl overflow-hidden border border-white/20 shadow-lg select-none transition-all duration-300 ${previewFrameClass} ${
                  focalPicking ? 'cursor-crosshair ring-2 ring-amber-400' : ''
                }`}
                style={{
                  background: previewLight
                    ? 'linear-gradient(155deg, #f8fafc 0%, #e0f2fe 50%, #ecfdf5 100%)'
                    : 'linear-gradient(155deg, #060a18 0%, #101d3b 52%, #041918 100%)',
                }}
              >
                {backgroundConfig.mode !== 'circadian' && effectivePreviewUrl && (
                  <>
                    <img
                      key={effectivePreviewUrl}
                      src={effectivePreviewUrl}
                      alt=""
                      data-fallback-idx="0"
                      decoding="async"
                      onError={(e) => {
                        const chain = getBackdropFallbackChain(activeTemplate, effectivePreviewUrl);
                        handleBackdropImgError(e, chain);
                      }}
                      className={`w-full h-full transition-[filter,object-position] duration-200 ${
                        backgroundConfig.fitMode === 'contain' ? 'object-contain' : 'object-cover'
                      }`}
                      style={{
                        filter: previewFilter || undefined,
                        objectPosition: `${pvFocalX}% ${pvFocalY}%`,
                      }}
                    />
                  {pvDim > 0.005 && (
                    <div
                      className="absolute inset-0"
                      style={{
                        backgroundColor: `rgba(${previewScrim[0]}, ${previewScrim[1]}, ${previewScrim[2]}, ${Math.min(0.84, pvDim)})`,
                      }}
                    />
                  )}
                  {pvVignette > 0.01 && (
                    <div
                      className="absolute inset-0"
                      style={{
                        background: `radial-gradient(ellipse at ${pvFocalX}% ${pvFocalY}%, transparent 32%, rgba(${Math.round(previewScrim[0] * 0.45)}, ${Math.round(previewScrim[1] * 0.45)}, ${Math.round(previewScrim[2] * 0.45)}, ${Math.min(0.82, pvVignette)}) 100%)`,
                      }}
                    />
                  )}
                </>
              )}

              {/* Animated overlay preview */}
              {backgroundConfig.mode !== 'circadian' && !compareOriginal && backgroundConfig.animatedOverlay === 'stars' && (
                <div className="absolute inset-0 mishkah-overlay-stars opacity-80" />
              )}
              {backgroundConfig.mode !== 'circadian' && !compareOriginal && backgroundConfig.animatedOverlay === 'gold-dust' && (
                <div className="absolute inset-0 mishkah-overlay-gold-dust opacity-80" />
              )}
              {backgroundConfig.mode !== 'circadian' && !compareOriginal && backgroundConfig.animatedOverlay === 'aurora' && (
                <div className="absolute inset-0 mishkah-overlay-aurora opacity-65" />
              )}
              {backgroundConfig.mode !== 'circadian' && !compareOriginal && backgroundConfig.animatedOverlay === 'light-rays' && (
                <div className="absolute inset-0 mishkah-overlay-rays opacity-60" />
              )}

              {/* Miniature Mishkah Liquid Glass Lens Mockup inside Preview */}
              <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
                <div
                  className="w-24 h-24 sm:w-28 sm:h-28 rounded-full flex flex-col items-center justify-center transition-all duration-300"
                  style={{
                    background: previewLight
                      ? 'radial-gradient(circle at 30% 22%, rgba(255,255,255,0.82), rgba(241,245,249,0.28) 68%, rgba(255,255,255,0.52) 100%)'
                      : 'radial-gradient(circle at 30% 22%, rgba(255,255,255,0.22), rgba(4,9,22,0.28) 68%, rgba(255,255,255,0.08) 100%)',
                    backdropFilter: 'saturate(205%) contrast(1.08) blur(4px)',
                    WebkitBackdropFilter: 'saturate(205%) contrast(1.08) blur(4px)',
                    border: previewLight ? '1px solid rgba(255,255,255,0.95)' : '1px solid rgba(255,255,255,0.46)',
                    boxShadow: previewLight
                      ? 'inset 0 1.5px 2px rgba(255,255,255,1), inset 2px 0 8px rgba(14,165,233,0.18), inset -2px 0 8px rgba(245,158,11,0.18), 0 12px 28px rgba(15,23,42,0.16)'
                      : 'inset 0 1.5px 2px rgba(255,255,255,0.68), inset 2px 0 8px rgba(125,211,252,0.26), inset -2px 0 8px rgba(253,230,138,0.24), 0 14px 32px rgba(0,0,0,0.48)',
                  }}
                >
                  <span
                    className="text-[9px] font-bold"
                    style={{ color: previewLight ? '#065f46' : '#fde68a' }}
                  >
                    {L('الفجر القادم', 'Prochain Fajr', 'Next Fajr')}
                  </span>
                  <span
                    dir="ltr"
                    className="font-mono text-base sm:text-lg font-black tabular-nums"
                    style={{ color: previewLight ? '#0f172a' : '#ffffff' }}
                  >
                    04:12:08
                  </span>
                </div>
              </div>

              {/* Focal point dot indicator */}
              {focalPicking && (
                <div
                  className="absolute w-6 h-6 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-amber-300 bg-amber-400/20 pointer-events-none"
                  style={{ left: `${pvFocalX}%`, top: `${pvFocalY}%` }}
                />
              )}

              {/* Preview Top Badges & Mini Toolbar */}
              <div className="absolute top-2.5 inset-x-2.5 flex items-center justify-between gap-2">
                <div
                  className="mishkah-liquid-pill inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[10px] font-bold"
                  style={{
                    background: 'rgba(6, 10, 22, 0.56)',
                    color: '#ffffff',
                    border: '1px solid rgba(255,255,255,0.28)',
                  }}
                >
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" />
                  <span className="truncate max-w-[160px] sm:max-w-[240px]">
                    {backgroundConfig.mode === 'circadian'
                      ? L('الفلك الحي التلقائي', 'Cosmos Circadien', 'Live Circadian Cosmos')
                      : backgroundConfig.mode === 'image'
                        ? backgroundConfig.originalFileName || t.backdropModal.modeImage
                        : activeTemplate
                          ? getLocalizedSacredTemplate(activeTemplate, locale).title
                          : t.backdropModal.modePreset}
                  </span>
                </div>

                <div className="flex items-center gap-1">
                  {backgroundConfig.mode !== 'circadian' && (
                    <>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setFocalPicking((v) => !v);
                        }}
                        title={L('تحديد نقطة التركيز', 'Point focal', 'Set Focal Point')}
                        className="mishkah-liquid-pill h-7 px-2 rounded-full text-[10px] font-bold inline-flex items-center gap-1 transition"
                        style={{
                          background: focalPicking ? '#f59e0b' : 'rgba(6,10,22,0.56)',
                          color: focalPicking ? '#0f172a' : '#ffffff',
                          border: '1px solid rgba(255,255,255,0.24)',
                        }}
                      >
                        <Crosshair className="w-3 h-3" />
                        <span className="hidden sm:inline">{L('التركيز', 'Focus', 'Focus')}</span>
                      </button>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setCompareOriginal((v) => !v);
                        }}
                        title={L('مقارنة الأصل قبل/بعد', 'Comparer avant/après', 'Compare Before/After')}
                        className="mishkah-liquid-pill h-7 px-2 rounded-full text-[10px] font-bold inline-flex items-center gap-1 transition"
                        style={{
                          background: compareOriginal ? '#10b981' : 'rgba(6,10,22,0.56)',
                          color: compareOriginal ? '#022c22' : '#ffffff',
                          border: '1px solid rgba(255,255,255,0.24)',
                        }}
                      >
                        <Eye className="w-3 h-3" />
                        <span className="hidden sm:inline">
                          {compareOriginal ? L('الأصل', 'Avant', 'Before') : L('بعد', 'Après', 'After')}
                        </span>
                      </button>
                    </>
                  )}
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      setPreviewLight((v) => !v);
                    }}
                    title={L('معاينة الوضع الليلي / النهاري', 'Aperçu Clair / Sombre', 'Preview Light / Dark Mode')}
                    className="mishkah-liquid-pill h-7 px-2 rounded-full text-[10px] font-bold inline-flex items-center gap-1 transition"
                    style={{
                      background: previewLight ? 'rgba(255,255,255,0.88)' : 'rgba(6,10,22,0.56)',
                      color: previewLight ? '#0f172a' : '#fde68a',
                      border: '1px solid rgba(255,255,255,0.32)',
                    }}
                  >
                    {previewLight ? <Sun className="w-3 h-3" /> : <Moon className="w-3 h-3" />}
                    <span>{previewLight ? L('نهاري', 'Clair', 'Day') : L('ليلي', 'Nuit', 'Night')}</span>
                  </button>
                </div>
              </div>

              {focalPicking && (
                <div
                  className="absolute bottom-2 inset-x-0 flex justify-center pointer-events-none"
                >
                  <span
                    className="mishkah-liquid-pill px-3 py-1 rounded-full text-[10px] font-extrabold"
                    style={{ background: 'rgba(245,158,11,0.92)', color: '#0f172a' }}
                  >
                    {L('اضغط على موضع الكعبة أو القبة لضبط التمركز', 'Touchez le point clé à centrer', 'Tap the dome or Kaaba to center framing')}
                  </span>
                </div>
              )}
            </div>
            </div>

            {/* Quick Liquid Optics Strip — Instant Optical Presets */}
            <div className="mt-2 flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
              {(
                [
                  {
                    id: 'crystal',
                    label: L('كريستال نقي', 'Cristal Pur', 'Pure Crystal'),
                    patch: { dim: 0.08, blur: 0.0, atmosphereMix: 0.06, brightness: 1.04, contrast: 1.05, saturation: 1.08, warmth: 0, vignette: 0.1, scrimTone: 'auto' as BackdropScrimTone, colorPreset: 'original' as BackdropColorPreset },
                    swatch: 'linear-gradient(135deg, #e0f2fe, #ffffff, #bae6fd)',
                  },
                  {
                    id: 'velvet',
                    label: L('سكون ليلي', 'Nuit Velours', 'Velvet Night'),
                    patch: { dim: 0.28, blur: 0.03, atmosphereMix: 0.14, brightness: 0.9, contrast: 1.1, saturation: 1.04, warmth: -0.15, vignette: 0.34, scrimTone: 'dark' as BackdropScrimTone, colorPreset: 'noir-sacred' as BackdropColorPreset },
                    swatch: 'linear-gradient(135deg, #020617, #1e293b, #38bdf8)',
                  },
                  {
                    id: 'golden',
                    label: L('ذهبي دافئ', 'Sanctuaire Doré', 'Golden Sanctuary'),
                    patch: { dim: 0.14, blur: 0.02, atmosphereMix: 0.12, brightness: 1.02, contrast: 1.07, saturation: 1.16, warmth: 0.32, vignette: 0.22, scrimTone: 'gold' as BackdropScrimTone, colorPreset: 'golden-hour' as BackdropColorPreset },
                    swatch: 'linear-gradient(135deg, #92400e, #fbbf24, #fef3c7)',
                  },
                  {
                    id: 'pearl',
                    label: L('لؤلؤي نهاري', 'Perle de Jour', 'Pearl Daylight'),
                    patch: { dim: 0.16, blur: 0.02, atmosphereMix: 0.08, brightness: 1.1, contrast: 1.02, saturation: 1.02, warmth: -0.05, vignette: 0.08, scrimTone: 'light' as BackdropScrimTone, colorPreset: 'crystal-dawn' as BackdropColorPreset },
                    swatch: 'linear-gradient(135deg, #f8fafc, #d1fae5, #e0f2fe)',
                  },
                ] as const
              ).map((preset) => (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => {
                    audioEngine.playSoftUiTap(false);
                    patchBg(preset.patch);
                    flashToast(`${preset.label} ✓`);
                  }}
                  className="shrink-0 inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-full border border-white/15 bg-white/[0.06] hover:bg-white/[0.14] text-[10.5px] font-bold text-white/90 transition active:scale-95 touch-manipulation"
                >
                  <span
                    className="w-3 h-3 rounded-full border border-white/50 shrink-0"
                    style={{ background: preset.swatch }}
                    aria-hidden="true"
                  />
                  <span>{preset.label}</span>
                </button>
              ))}
            </div>

            {/* Screen Form-Factor Preview Bar */}
            <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
              <div className="inline-flex items-center gap-1 rounded-full bg-white/5 border border-white/12 p-0.5">
                {(
                  [
                    { id: 'auto', label: L('تلقائي', 'Auto', 'Auto'), Icon: Sparkles },
                    { id: 'phone', label: L('هاتف', 'Mobile', 'Phone'), Icon: Smartphone },
                    { id: 'tablet', label: L('لوحي', 'Tablette', 'Tablet'), Icon: Tablet },
                    { id: 'desktop', label: L('حاسوب', 'Écran', 'Wide'), Icon: Monitor },
                  ] as const
                ).map(({ id, label, Icon }) => {
                  const active = previewDevice === id;
                  return (
                    <button
                      key={id}
                      type="button"
                      onClick={() => setPreviewDevice(id)}
                      className={`px-2 py-1 rounded-full text-[10px] font-bold inline-flex items-center gap-1 transition touch-manipulation ${
                        active
                          ? 'bg-emerald-500/25 border border-emerald-300/50 text-emerald-100'
                          : 'border border-transparent text-white/65 hover:text-white'
                      }`}
                    >
                      <Icon className="w-3 h-3 shrink-0" />
                      <span>{label}</span>
                    </button>
                  );
                })}
              </div>
              <span className="text-[10px] font-mono text-white/65 px-2 py-0.5 rounded-full bg-white/5 border border-white/10" dir="ltr">
                {autoAdaptEnabled ? L('تكيّف ذكي • ', 'Auto • ', 'Smart Fit • ') : ''}{effectivePreviewAspectLabel}
              </span>
            </div>

            {/* Toast Feedback */}
            {savedToast && (
              <div className="mt-2 px-3 py-1.5 rounded-xl bg-emerald-500/20 border border-emerald-300/40 text-xs font-bold text-emerald-100 text-center">
                {savedToast}
              </div>
            )}

            {/* 4 Studio Tabs */}
            <div className="grid grid-cols-4 gap-1.5 mt-3 pb-2.5 border-b border-white/12">
              {(
                [
                  { id: 'gallery', label: L('المقدسات', 'Galerie', 'Sacred'), Icon: Sparkles },
                  { id: 'grading', label: L('التعديل', 'Optique', 'Grading'), Icon: SlidersHorizontal },
                  { id: 'motion', label: L('الحركة', 'Effets', 'Motion'), Icon: Wand2 },
                  { id: 'upload', label: L('مخصص', 'Perso', 'Custom'), Icon: UploadCloud },
                ] as const
              ).map(({ id, label, Icon }) => {
                const active = activeTab === id;
                return (
                  <button
                    key={id}
                    type="button"
                    onClick={() => {
                      audioEngine.playSoftUiTap(false);
                      setActiveTab(id);
                    }}
                    className={`flex items-center justify-center gap-1.5 px-2 py-2 rounded-xl border text-[11px] font-bold transition touch-manipulation ${
                      active
                        ? 'bg-amber-400/22 border-amber-300/55 text-amber-100 shadow-sm'
                        : 'bg-white/5 hover:bg-white/12 border-white/12 text-white/75'
                    }`}
                  >
                    <Icon className="w-3.5 h-3.5 shrink-0" />
                    <span className="truncate">{label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Scrollable Tab Body */}
          <div className="overflow-y-auto mobile-sheet-scroll px-4 sm:px-5 py-3.5 space-y-4 mobile-sheet-bottom-pad">
            {/* ===================== TAB 1: SACRED GALLERY ===================== */}
            {activeTab === 'gallery' && (
              <>
                {/* Auto Day/Night Sacred Pairs Strip */}
                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="text-xs font-extrabold text-amber-200 flex items-center gap-1.5">
                      <Layers className="w-3.5 h-3.5" />
                      <span>
                        {L(
                          'اقتران تلقائي (يتغير مع الوضع الليلي والنهاري)',
                          'Paires automatiques Jour / Nuit',
                          'Auto Day / Night Sacred Pairs'
                        )}
                      </span>
                    </h3>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {SACRED_DAY_NIGHT_PAIRS.map((pair) => {
                      const lightTpl = getSacredTemplateById(pair.lightId);
                      const darkTpl = getSacredTemplateById(pair.darkId);
                      const isActivePair =
                        backgroundConfig.autoDayNightPair &&
                        backgroundConfig.pairedLightPresetId === pair.lightId &&
                        backgroundConfig.pairedDarkPresetId === pair.darkId;
                      return (
                        <button
                          key={pair.id}
                          type="button"
                          onClick={() => handleApplyDayNightPair(pair.lightId, pair.darkId)}
                          className={`p-2 rounded-2xl border flex items-center gap-2.5 text-start transition active:scale-[0.98] touch-manipulation ${
                            isActivePair
                              ? 'bg-emerald-500/20 border-emerald-300/60 text-white'
                              : 'bg-white/5 hover:bg-white/10 border-white/15 text-white/85'
                          }`}
                        >
                          <div className="flex -space-x-3 rtl:space-x-reverse shrink-0">
                            {lightTpl && (
                              <img
                                src={lightTpl.imageUrl}
                                alt=""
                                data-fallback-idx="0"
                                decoding="async"
                                onError={(e) =>
                                  handleBackdropImgError(
                                    e,
                                    getBackdropFallbackChain(lightTpl, lightTpl.imageUrl)
                                  )
                                }
                                className="w-10 h-10 rounded-xl object-cover border-2 border-amber-200/80"
                              />
                            )}
                            {darkTpl && (
                              <img
                                src={darkTpl.imageUrl}
                                alt=""
                                data-fallback-idx="0"
                                decoding="async"
                                onError={(e) =>
                                  handleBackdropImgError(
                                    e,
                                    getBackdropFallbackChain(darkTpl, darkTpl.imageUrl)
                                  )
                                }
                                className="w-10 h-10 rounded-xl object-cover border-2 border-indigo-300/80"
                              />
                            )}
                          </div>
                          <div className="min-w-0 flex-1">
                            <div className="text-[11px] font-extrabold truncate">
                              {L(pair.titleAr, pair.titleFr, pair.titleEn)}
                            </div>
                            <div className="text-[10px] text-white/60 flex items-center gap-1 mt-0.5">
                              <Sun className="w-2.5 h-2.5 text-amber-300" />
                              <span>↔</span>
                              <Moon className="w-2.5 h-2.5 text-sky-300" />
                              <span>{isActivePair ? L('مفعّل الآن', 'Actif', 'Active') : L('تطبيق ذكي', 'Auto', 'Sync')}</span>
                            </div>
                          </div>
                          {isActivePair && <Check className="w-4 h-4 text-emerald-300 shrink-0" />}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Category Chips */}
                <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-1">
                  {SACRED_CATEGORIES.map((cat) => {
                    const active = selectedCategory === cat.id;
                    return (
                      <button
                        key={cat.id}
                        type="button"
                        onClick={() => setSelectedCategory(cat.id)}
                        className={`shrink-0 px-3 py-1.5 rounded-full text-[11px] font-bold border transition touch-manipulation ${
                          active
                            ? 'bg-emerald-500/25 border-emerald-300/55 text-emerald-100'
                            : 'bg-white/5 hover:bg-white/12 border-white/15 text-white/75'
                        }`}
                      >
                        {L(cat.labelAr, cat.labelFr, cat.labelEn)}
                        {cat.id === 'favorites' && favoriteIds.length > 0 ? ` (${favoriteIds.length})` : ''}
                      </button>
                    );
                  })}
                </div>

                {/* Mood Filter Strip */}
                <div className="flex items-center gap-1.5 flex-wrap">
                  {(
                    [
                      { id: 'all', label: L('كل الأوقات', 'Tous', 'All Moods'), Icon: Sparkles },
                      { id: 'day', label: L('نهاري مشرق', 'Jour', 'Daylight'), Icon: Sun },
                      { id: 'golden', label: L('فجر وغروب', 'Doré', 'Golden Hour'), Icon: Sunrise },
                      { id: 'night', label: L('ليلي هادئ', 'Nuit', 'Night'), Icon: Moon },
                    ] as const
                  ).map(({ id, label, Icon }) => {
                    const active = moodFilter === id;
                    return (
                      <button
                        key={id}
                        type="button"
                        onClick={() => setMoodFilter(id)}
                        className={`px-2.5 py-1 rounded-full text-[10px] font-bold border inline-flex items-center gap-1 transition touch-manipulation ${
                          active
                            ? 'bg-amber-400/25 border-amber-300/50 text-amber-100'
                            : 'bg-white/5 border-white/12 text-white/65 hover:text-white'
                        }`}
                      >
                        <Icon className="w-3 h-3" />
                        <span>{label}</span>
                      </button>
                    );
                  })}
                </div>

                {/* Live Circadian Auto Option */}
                {selectedCategory === 'all' && moodFilter === 'all' && (
                  <button
                    type="button"
                    onClick={() => {
                      audioEngine.playCrystalDroplet(2, true);
                      resetBackgroundConfig();
                    }}
                    className={`w-full p-3 rounded-2xl border text-start transition active:scale-[0.99] flex items-center gap-3 touch-manipulation ${
                      backgroundConfig.mode === 'circadian'
                        ? 'bg-emerald-500/20 border-emerald-300/60 text-white'
                        : 'bg-white/5 border-white/15 text-white/85 hover:bg-white/10'
                    }`}
                  >
                    <div className="w-12 h-12 rounded-xl shrink-0 bg-gradient-to-br from-amber-300 via-emerald-400 to-indigo-600 border border-white/30 flex items-center justify-center">
                      <Sparkles className="w-5 h-5 text-white" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-extrabold">{t.backdropModal.modeCircadian}</span>
                        {backgroundConfig.mode === 'circadian' && (
                          <Check className="w-4 h-4 text-emerald-300 shrink-0" />
                        )}
                      </div>
                      <p className="text-[11px] text-white/65 mt-0.5">
                        {L(
                          'تتغير السماء والشفق تلقائياً مع حركة الشمس والقمر ومواقيت الصلاة',
                          'Le ciel s’adapte automatiquement au soleil, à la lune et aux prières',
                          'Live sky morphs automatically with sun, moon & prayer phases'
                        )}
                      </p>
                    </div>
                  </button>
                )}

                {/* Sacred Religious Sites Grid */}
                {filteredTemplates.length === 0 ? (
                  <div className="py-8 text-center text-xs text-white/60">
                    {L('لا توجد قوالب مطابقة للتصفية الحالية', 'Aucun modèle trouvé pour ce filtre', 'No templates match this filter')}
                  </div>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    {filteredTemplates.map((tpl) => {
                      const selected =
                        backgroundConfig.mode === 'preset' && backgroundConfig.presetId === tpl.id;
                      const isFav = favoriteIds.includes(tpl.id);
                      const loc = getLocalizedSacredTemplate(tpl, locale);
                      return (
                        <div
                          key={tpl.id}
                          role="button"
                          tabIndex={0}
                          onClick={() => handleSelectTemplate(tpl.id)}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter' || e.key === ' ') {
                              e.preventDefault();
                              handleSelectTemplate(tpl.id);
                            }
                          }}
                          className={`group rounded-2xl border overflow-hidden cursor-pointer transition active:scale-[0.98] touch-manipulation ${
                            selected
                              ? 'border-amber-300/75 ring-1 ring-amber-300/40 bg-amber-400/12'
                              : 'border-white/15 bg-white/5 hover:bg-white/10'
                          }`}
                        >
                          <div className="relative h-24 w-full overflow-hidden bg-slate-900">
                            <img
                              src={tpl.imageUrl}
                              alt={loc.title}
                              data-fallback-idx="0"
                              decoding="async"
                              onError={(e) =>
                                handleBackdropImgError(
                                  e,
                                  getBackdropFallbackChain(tpl, tpl.imageUrl)
                                )
                              }
                              className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
                            />
                            <div
                              className="absolute inset-0 bg-gradient-to-t from-black/65 via-transparent to-black/20"
                              aria-hidden="true"
                            />
                            {/* Badges */}
                            <div className="absolute top-2 start-2 flex items-center gap-1" data-keep-white="true">
                              <span
                                className="mishkah-liquid-pill px-2 py-0.5 rounded-full text-[9px] font-extrabold"
                                style={{
                                  background: tpl.kind === 'photo' ? 'rgba(16,185,129,0.85)' : 'rgba(15,23,42,0.72)',
                                  color: '#ffffff',
                                }}
                              >
                                {tpl.kind === 'photo'
                                  ? (tpl.resolutionLabel || L('تصوير 4K', 'Photo 4K', '4K Photo'))
                                  : tpl.kind === 'artwork'
                                    ? L('لوحة فنية', 'Art Vector', 'Art Plate')
                                    : L('طيفي', 'Spectral', 'Spectral')}
                              </span>
                              {tpl.portraitImageUrl && (
                                <span
                                  className="mishkah-liquid-pill px-1.5 py-0.5 rounded-full text-[8.5px] font-mono font-extrabold"
                                  style={{ background: 'rgba(56,189,248,0.82)', color: '#082f49' }}
                                >
                                  9:16 + 16:9
                                </span>
                              )}
                            </div>

                            <button
                              type="button"
                              onClick={(e) => handleToggleFavorite(e, tpl.id)}
                              aria-label={L('إضافة للمفضلة', 'Favori', 'Toggle Favorite')}
                              className="mishkah-liquid-pill absolute top-2 end-2 w-7 h-7 rounded-full flex items-center justify-center transition"
                              style={{ background: 'rgba(6,10,22,0.58)' }}
                            >
                              <Heart
                                className={`w-3.5 h-3.5 ${
                                  isFav ? 'fill-rose-400 text-rose-400' : 'text-white/90'
                                }`}
                              />
                            </button>

                            <div className="absolute bottom-1.5 start-2 end-2 flex items-center justify-between gap-2">
                              <span
                                className="text-[10px] font-bold truncate"
                                style={{ color: '#f8fafc', textShadow: '0 1px 4px rgba(0,0,0,0.8)' }}
                              >
                                {loc.location}
                              </span>
                              {selected && (
                                <span
                                  className="w-5 h-5 rounded-full flex items-center justify-center shrink-0"
                                  style={{ background: '#fbbf24', color: '#0f172a' }}
                                >
                                  <Check className="w-3 h-3 stroke-[3]" />
                                </span>
                              )}
                            </div>
                          </div>

                          <div className="p-2.5">
                            <div className="text-xs font-extrabold text-white truncate">{loc.title}</div>
                            <div className="text-[10px] text-white/65 truncate mt-0.5">{loc.subtitle}</div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </>
            )}

            {/* ===================== TAB 2: OPTICAL GRADING STUDIO ===================== */}
            {activeTab === 'grading' && (
              <div className="space-y-4">
                {backgroundConfig.mode === 'circadian' && (
                  <div className="p-3 rounded-2xl bg-amber-400/15 border border-amber-300/35 text-xs text-amber-100 flex items-center justify-between gap-2">
                    <span>
                      {L(
                        'اختر أولاً قالباً من المقدسات أو ارفع صورة لتخصيص الإضاءة والألوان بدقة.',
                        'Choisissez d’abord un modèle sacré ou une photo pour ajuster l’étalonnage.',
                        'Select a sacred template or upload a photo first to grade optical colors.'
                      )}
                    </span>
                    <button
                      type="button"
                      onClick={() => setActiveTab('gallery')}
                      className="px-3 py-1 rounded-full bg-amber-400/30 border border-amber-300/50 text-[11px] font-bold shrink-0"
                    >
                      {L('اختر قالباً', 'Galerie', 'Pick')}
                    </button>
                  </div>
                )}

                {/* 1-Tap Color Grading Presets */}
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <h3 className="text-xs font-extrabold text-white/85">
                      {L('فلاتر الألوان السينمائية', 'Filtres cinématographiques', 'Cinematic Color Presets')}
                    </h3>
                    <button
                      type="button"
                      onClick={handleResetAdjustments}
                      className="text-[10px] font-bold text-amber-200 hover:underline inline-flex items-center gap-1"
                    >
                      <RotateCcw className="w-3 h-3" />
                      <span>{L('إعادة ضبط', 'Réinitialiser', 'Reset Grading')}</span>
                    </button>
                  </div>
                  <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-1">
                    {COLOR_GRADING_PRESETS.map((preset) => {
                      const active = (backgroundConfig.colorPreset || 'original') === preset.id;
                      return (
                        <button
                          key={preset.id}
                          type="button"
                          onClick={() => handleApplyColorPreset(preset.id)}
                          className={`shrink-0 p-2 rounded-2xl border flex flex-col items-center gap-1.5 min-w-[78px] transition touch-manipulation ${
                            active
                              ? 'bg-amber-400/20 border-amber-300/60 text-white'
                              : 'bg-white/5 hover:bg-white/10 border-white/12 text-white/75'
                          }`}
                        >
                          <span
                            className="w-9 h-9 rounded-xl border border-white/25 shadow-inner"
                            style={{ background: preset.swatch }}
                          />
                          <span className="text-[10px] font-bold whitespace-nowrap">
                            {L(preset.labelAr, preset.labelFr, preset.labelEn)}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Scrim Tone Picker */}
                <div className="space-y-2">
                  <h3 className="text-xs font-extrabold text-white/85">
                    {L('لون طبقة التعتيم والتباين', 'Teinte du voile', 'Adaptive Scrim Tone')}
                  </h3>
                  <div className="grid grid-cols-3 sm:grid-cols-6 gap-2">
                    {SCRIM_TONE_OPTIONS.map((tone) => {
                      const active = (backgroundConfig.scrimTone || 'auto') === tone.id;
                      return (
                        <button
                          key={tone.id}
                          type="button"
                          onClick={() => patchBg({ scrimTone: tone.id as BackdropScrimTone })}
                          className={`p-2 rounded-xl border flex flex-col items-center gap-1 transition touch-manipulation ${
                            active
                              ? 'bg-emerald-500/20 border-emerald-300/60 text-white'
                              : 'bg-white/5 hover:bg-white/10 border-white/12 text-white/75'
                          }`}
                        >
                          <span
                            className="w-6 h-6 rounded-full border border-white/30"
                            style={{ background: tone.swatch }}
                          />
                          <span className="text-[10px] font-bold truncate max-w-full">
                            {L(tone.labelAr, tone.labelFr, tone.labelEn)}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Precision Optical Sliders */}
                <div className="p-4 rounded-2xl bg-white/5 border border-white/15 grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <label className="space-y-1.5 block">
                    <div className="flex justify-between text-xs text-white/85">
                      <span>{t.backdropModal.dimLabel}</span>
                      <span className="font-mono text-amber-200" dir="ltr">{Math.round(backgroundConfig.dim * 100)}%</span>
                    </div>
                    <input
                      type="range"
                      min={0}
                      max={80}
                      value={Math.round(backgroundConfig.dim * 100)}
                      onChange={(e) => patchBg({ dim: Number(e.target.value) / 100 })}
                      className="w-full mishkah-range"
                    />
                  </label>

                  <label className="space-y-1.5 block">
                    <div className="flex justify-between text-xs text-white/85">
                      <span>{t.backdropModal.blurLabel}</span>
                      <span className="font-mono text-sky-200" dir="ltr">{Math.round(backgroundConfig.blur * 100)}%</span>
                    </div>
                    <input
                      type="range"
                      min={0}
                      max={100}
                      value={Math.round(backgroundConfig.blur * 100)}
                      onChange={(e) => patchBg({ blur: Number(e.target.value) / 100 })}
                      className="w-full mishkah-range"
                    />
                  </label>

                  <label className="space-y-1.5 block">
                    <div className="flex justify-between text-xs text-white/85">
                      <span>{t.backdropModal.mixLabel}</span>
                      <span className="font-mono text-emerald-200" dir="ltr">{Math.round(backgroundConfig.atmosphereMix * 100)}%</span>
                    </div>
                    <input
                      type="range"
                      min={0}
                      max={85}
                      value={Math.round(backgroundConfig.atmosphereMix * 100)}
                      onChange={(e) => patchBg({ atmosphereMix: Number(e.target.value) / 100 })}
                      className="w-full mishkah-range"
                    />
                  </label>

                  <label className="space-y-1.5 block">
                    <div className="flex justify-between text-xs text-white/85">
                      <span>{L('السطوع', 'Luminosité', 'Brightness')}</span>
                      <span className="font-mono text-amber-200" dir="ltr">{Math.round((backgroundConfig.brightness ?? 1) * 100)}%</span>
                    </div>
                    <input
                      type="range"
                      min={45}
                      max={155}
                      value={Math.round((backgroundConfig.brightness ?? 1) * 100)}
                      onChange={(e) => patchBg({ brightness: Number(e.target.value) / 100 })}
                      className="w-full mishkah-range"
                    />
                  </label>

                  <label className="space-y-1.5 block">
                    <div className="flex justify-between text-xs text-white/85">
                      <span>{L('التباين', 'Contraste', 'Contrast')}</span>
                      <span className="font-mono text-amber-200" dir="ltr">{Math.round((backgroundConfig.contrast ?? 1) * 100)}%</span>
                    </div>
                    <input
                      type="range"
                      min={60}
                      max={145}
                      value={Math.round((backgroundConfig.contrast ?? 1) * 100)}
                      onChange={(e) => patchBg({ contrast: Number(e.target.value) / 100 })}
                      className="w-full mishkah-range"
                    />
                  </label>

                  <label className="space-y-1.5 block">
                    <div className="flex justify-between text-xs text-white/85">
                      <span>{L('التشبع اللوني', 'Saturation', 'Saturation')}</span>
                      <span className="font-mono text-emerald-200" dir="ltr">{Math.round((backgroundConfig.saturation ?? 1) * 100)}%</span>
                    </div>
                    <input
                      type="range"
                      min={0}
                      max={175}
                      value={Math.round((backgroundConfig.saturation ?? 1) * 100)}
                      onChange={(e) => patchBg({ saturation: Number(e.target.value) / 100 })}
                      className="w-full mishkah-range"
                    />
                  </label>

                  <label className="space-y-1.5 block">
                    <div className="flex justify-between text-xs text-white/85">
                      <span>{L('حرارة اللون (بارد ↔ ذهبي)', 'Température', 'Warmth (Cool ↔ Gold)')}</span>
                      <span className="font-mono text-amber-200" dir="ltr">{Math.round((backgroundConfig.warmth ?? 0) * 100)}</span>
                    </div>
                    <input
                      type="range"
                      min={-100}
                      max={100}
                      value={Math.round((backgroundConfig.warmth ?? 0) * 100)}
                      onChange={(e) => patchBg({ warmth: Number(e.target.value) / 100 })}
                      className="w-full mishkah-range"
                    />
                  </label>

                  <label className="space-y-1.5 block">
                    <div className="flex justify-between text-xs text-white/85">
                      <span>{L('تظليل الحواف (Vignette)', 'Vignettage', 'Edge Vignette')}</span>
                      <span className="font-mono text-sky-200" dir="ltr">{Math.round((backgroundConfig.vignette ?? 0.18) * 100)}%</span>
                    </div>
                    <input
                      type="range"
                      min={0}
                      max={85}
                      value={Math.round((backgroundConfig.vignette ?? 0.18) * 100)}
                      onChange={(e) => patchBg({ vignette: Number(e.target.value) / 100 })}
                      className="w-full mishkah-range"
                    />
                  </label>
                </div>

                {/* Framing / Fit Mode & Screen Adaptation & Save Look */}
                <div className="space-y-3 p-3.5 rounded-2xl bg-white/5 border border-white/15">
                  <div className="flex items-center justify-between gap-3">
                    <div>
                      <div className="text-xs font-extrabold text-white">
                        {L('التكيّف التلقائي مع حجم واتجاه الشاشة', 'Adaptation automatique à l’écran', 'Auto-Adapt to Screen Orientation')}
                      </div>
                      <div className="text-[10px] text-white/60">
                        {L(
                          'يختار نسخة 9:16 للهواتف و16:9 للأجهزة اللوحية والحاسوب والتلفزيون تلقائياً',
                          'Bascule entre 9:16 (mobile) et 16:9 (grand écran) automatiquement',
                          'Automatically picks 9:16 portrait on phones and 16:9 on wide screens'
                        )}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => patchBg({ autoAdaptScreen: !autoAdaptEnabled })}
                      className={`px-3.5 py-1.5 rounded-full text-[11px] font-extrabold border transition shrink-0 ${
                        autoAdaptEnabled
                          ? 'bg-emerald-500/25 border-emerald-300/55 text-emerald-100'
                          : 'bg-white/10 border-white/20 text-white/75'
                      }`}
                    >
                      {autoAdaptEnabled ? L('مفعّل', 'Actif', 'On') : L('متوقف', 'Off', 'Off')}
                    </button>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2.5 pt-2 border-t border-white/10">
                    <div className="flex items-center gap-1.5">
                      {(['smart', 'cover', 'contain'] as const).map((fm) => (
                        <button
                          key={fm}
                          type="button"
                          onClick={() => patchBg({ fitMode: fm })}
                          className={`px-3 py-1.5 rounded-xl text-[11px] font-bold border transition ${
                            (backgroundConfig.fitMode || 'smart') === fm
                              ? 'bg-sky-400/25 border-sky-300/55 text-sky-100'
                              : 'bg-white/5 border-white/15 text-white/75'
                          }`}
                        >
                          {fm === 'smart'
                            ? L('ذكي متكيّف', 'Intelligent', 'Smart Fit')
                            : fm === 'cover'
                              ? L('ملء الشاشة', 'Remplir', 'Cover')
                              : L('احتواء كامل', 'Contenir', 'Contain')}
                        </button>
                      ))}
                    </div>

                    <div className="flex items-center gap-1.5 flex-1 min-w-[200px] justify-end">
                      <input
                        type="text"
                        value={lookName}
                        onChange={(e) => setLookName(e.target.value)}
                        placeholder={L('اسم المظهر لحفظه…', 'Nom du style…', 'Save look as…')}
                        className="flex-1 max-w-[190px] rounded-xl bg-black/25 border border-white/20 px-3 py-1.5 text-xs text-white placeholder:text-white/45 focus:outline-none focus:border-amber-300"
                    />
                    <button
                      type="button"
                      onClick={handleSaveLook}
                      className="px-3 py-1.5 rounded-xl bg-emerald-500/25 hover:bg-emerald-500/35 border border-emerald-300/50 text-[11px] font-bold text-emerald-100 inline-flex items-center gap-1 shrink-0"
                    >
                      <Bookmark className="w-3.5 h-3.5" />
                      <span>{L('حفظ', 'Sauver', 'Save')}</span>
                    </button>
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* ===================== TAB 3: MOTION & SPIRITUAL EFFECTS ===================== */}
            {activeTab === 'motion' && (
              <div className="space-y-4">
                {/* Animated Atmospheric Overlays */}
                <div className="space-y-2">
                  <h3 className="text-xs font-extrabold text-white/85 flex items-center gap-1.5">
                    <Wand2 className="w-3.5 h-3.5 text-amber-300" />
                    <span>{L('طبقة الأجواء الروحانية المتحركة', 'Couche atmosphérique animée', 'Animated Spiritual Overlay')}</span>
                  </h3>
                  <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
                    {ANIMATED_OVERLAY_OPTIONS.map((opt) => {
                      const active = (backgroundConfig.animatedOverlay || 'none') === opt.id;
                      return (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => patchBg({ animatedOverlay: opt.id as BackdropAnimatedOverlay })}
                          className={`p-2.5 rounded-2xl border text-[11px] font-bold text-center transition touch-manipulation ${
                            active
                              ? 'bg-amber-400/25 border-amber-300/60 text-amber-100'
                              : 'bg-white/5 hover:bg-white/10 border-white/12 text-white/75'
                          }`}
                        >
                          {L(opt.labelAr, opt.labelFr, opt.labelEn)}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Parallax & Ken Burns Controls */}
                <div className="p-4 rounded-2xl bg-white/5 border border-white/15 space-y-4">
                  <label className="space-y-1.5 block">
                    <div className="flex justify-between text-xs text-white/85">
                      <span>{L('عمق المنظور الحركي (الجيروسكوب / المؤشر)', 'Parallaxe Gyro / Souris', 'Gyro / Pointer Parallax Depth')}</span>
                      <span className="font-mono text-sky-200" dir="ltr">
                        {Math.round((backgroundConfig.parallaxStrength ?? 0.35) * 100)}%
                      </span>
                    </div>
                    <input
                      type="range"
                      min={0}
                      max={100}
                      value={Math.round((backgroundConfig.parallaxStrength ?? 0.35) * 100)}
                      onChange={(e) => patchBg({ parallaxStrength: Number(e.target.value) / 100 })}
                      className="w-full mishkah-range"
                    />
                  </label>

                  <div className="flex items-center justify-between gap-3 pt-1">
                    <div>
                      <div className="text-xs font-extrabold text-white">
                        {L('حركة سينمائية هادئة (Ken Burns)', 'Mouvement cinématique lent', 'Subtle Ken Burns Drift')}
                      </div>
                      <div className="text-[10px] text-white/60 mt-0.5">
                        {L('تقريب وتنفس بطيء مريح للعين على معالج GPU', 'Zoom respirant ultra-fluide GPU', 'Gentle breathing camera drift on GPU')}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => patchBg({ kenBurns: !backgroundConfig.kenBurns })}
                      className={`px-3.5 py-1.5 rounded-full text-[11px] font-extrabold border transition ${
                        backgroundConfig.kenBurns
                          ? 'bg-emerald-500/25 border-emerald-300/55 text-emerald-100'
                          : 'bg-white/10 border-white/20 text-white/75'
                      }`}
                    >
                      {backgroundConfig.kenBurns ? L('مفعّل', 'Actif', 'On') : L('متوقف', 'Off', 'Off')}
                    </button>
                  </div>
                </div>

                {/* Sacred Sites Automatic Slideshow */}
                <div className="p-4 rounded-2xl bg-white/5 border border-white/15 space-y-3">
                  <div className="flex items-center justify-between gap-3">
                    <div className="flex items-center gap-2">
                      <Play className="w-4 h-4 text-emerald-300 shrink-0" />
                      <div>
                        <div className="text-xs font-extrabold text-white">
                          {L('العرض التلقائي للمقدسات (Slideshow)', 'Diaporama automatique des sanctuaires', 'Sacred Sites Auto-Slideshow')}
                        </div>
                        <div className="text-[10px] text-white/60">
                          {L('تبديل تلقائي سلس بين المقدسات المختارة', 'Rotation fluide des lieux choisis', 'Smoothly rotate through selected sacred sites')}
                        </div>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => patchBg({ slideshowEnabled: !backgroundConfig.slideshowEnabled })}
                      className={`px-3.5 py-1.5 rounded-full text-[11px] font-extrabold border transition shrink-0 ${
                        backgroundConfig.slideshowEnabled
                          ? 'bg-emerald-500/25 border-emerald-300/55 text-emerald-100'
                          : 'bg-white/10 border-white/20 text-white/75'
                      }`}
                    >
                      {backgroundConfig.slideshowEnabled ? L('نشط', 'Actif', 'Active') : L('تفعيل', 'Activer', 'Enable')}
                    </button>
                  </div>

                  <div className="flex items-center gap-1.5 flex-wrap">
                    <span className="text-[10px] text-white/65 me-1">{L('الفاصل الزمني:', 'Intervalle :', 'Interval:')}</span>
                    {[30, 60, 120, 300, 600].map((sec) => {
                      const active = (backgroundConfig.slideshowIntervalSec ?? 120) === sec;
                      return (
                        <button
                          key={sec}
                          type="button"
                          onClick={() => patchBg({ slideshowIntervalSec: sec })}
                          className={`px-2.5 py-1 rounded-full text-[10px] font-mono font-bold border transition ${
                            active
                              ? 'bg-amber-400/25 border-amber-300/55 text-amber-100'
                              : 'bg-white/5 border-white/12 text-white/70'
                          }`}
                        >
                          {sec >= 60 ? `${sec / 60}m` : `${sec}s`}
                        </button>
                      );
                    })}
                  </div>

                  <div className="flex flex-wrap gap-1.5 pt-1">
                    {SACRED_BACKDROP_TEMPLATES.filter((x) => x.kind !== 'cosmic').map((tpl) => {
                      const inPool = (backgroundConfig.slideshowPresetIds ?? []).includes(tpl.id);
                      const loc = getLocalizedSacredTemplate(tpl, locale);
                      return (
                        <button
                          key={tpl.id}
                          type="button"
                          onClick={() => handleToggleSlideshowItem(tpl.id)}
                          className={`px-2.5 py-1 rounded-full text-[10px] font-bold border transition ${
                            inPool
                              ? 'bg-emerald-500/20 border-emerald-300/50 text-emerald-100'
                              : 'bg-white/5 border-white/12 text-white/60'
                          }`}
                        >
                          {inPool ? '✓ ' : '+ '}
                          {loc.title.split('—')[0].trim()}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            )}

            {/* ===================== TAB 4: LOSSLESS UPLOAD & SAVED LOOKS ===================== */}
            {activeTab === 'upload' && (
              <div className="space-y-4">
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
                  className={`relative rounded-2xl border-2 border-dashed p-5 text-center transition ${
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

                    <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-500/15 border border-emerald-300/35 text-[11px] font-bold text-emerald-100">
                      <ShieldCheck className="w-3.5 h-3.5 text-emerald-300 shrink-0" />
                      <span>
                        {L(
                          'دقة أصلية ١٠٠٪ • تخزين محلي مشفّر بدون ضغط تماماً',
                          'Qualité originale 100% • Zéro compression',
                          '100% True Original Quality • Zero Compression'
                        )}
                      </span>
                    </span>

                    <div className="flex flex-wrap items-center justify-center gap-2 mt-1">
                      <button
                        type="button"
                        disabled={processing}
                        onClick={() => fileInputRef.current?.click()}
                        className="inline-flex items-center justify-center gap-2 px-5 py-2.5 min-h-[44px] rounded-full bg-amber-400/25 hover:bg-amber-400/35 active:scale-95 border border-amber-300/45 text-xs font-bold text-amber-50 transition touch-manipulation"
                      >
                        <ImagePlus className="w-4 h-4" />
                        <span>{t.backdropModal.uploadBtn}</span>
                      </button>
                    </div>
                    {errorMsg && <p className="text-xs text-rose-300 mt-1">{errorMsg}</p>}
                  </div>
                </div>

                {/* Active Uploaded Specs */}
                {backgroundConfig.mode === 'image' && resolvedBackgroundUrl && (
                  <div className="p-3.5 rounded-2xl bg-emerald-500/10 border border-emerald-300/30 flex items-center gap-3">
                    <img
                      src={resolvedBackgroundUrl}
                      alt={backgroundConfig.originalFileName || t.backdropModal.modeImage}
                      className="w-16 h-16 rounded-xl object-cover shrink-0 border border-white/25"
                    />
                    <div className="min-w-0 flex-1 space-y-1">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <span className="text-xs font-bold text-white truncate max-w-[180px] sm:max-w-[280px]">
                          {backgroundConfig.originalFileName || t.backdropModal.modeImage}
                        </span>
                        <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-emerald-400/20 border border-emerald-300/40 text-emerald-100">
                          {formatMimeShort(backgroundConfig.originalMimeType)}
                        </span>
                      </div>
                      <div className="flex flex-wrap items-center gap-x-2.5 text-[11px] text-white/75 font-mono" dir="ltr">
                        {backgroundConfig.originalWidth && backgroundConfig.originalHeight && (
                          <span>
                            {backgroundConfig.originalWidth} × {backgroundConfig.originalHeight} px
                          </span>
                        )}
                        {backgroundConfig.originalByteSize && (
                          <span>• {formatByteSize(backgroundConfig.originalByteSize)}</span>
                        )}
                      </div>
                    </div>
                  </div>
                )}

                {/* Saved Custom Looks Library */}
                <div className="space-y-2">
                  <h3 className="text-xs font-extrabold text-white/85 flex items-center gap-1.5">
                    <Bookmark className="w-3.5 h-3.5 text-emerald-300" />
                    <span>{L('مظاهري المحفوظة', 'Mes styles sauvegardés', 'Saved Custom Looks')}</span>
                  </h3>
                  {savedLooks.length === 0 ? (
                    <div className="p-4 rounded-2xl bg-white/5 border border-white/12 text-center text-xs text-white/60">
                      {L(
                        'لا توجد مظاهر محفوظة بعد — اضبط الألوان من تبويب «التعديل» واضغط «حفظ».',
                        'Aucun style sauvegardé — ajustez l’onglet Optique puis sauvegardez.',
                        'No saved looks yet — customize colors in the Grading tab and click Save.'
                      )}
                    </div>
                  ) : (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      {savedLooks.map((look) => (
                        <div
                          key={look.id}
                          className="p-3 rounded-2xl bg-white/5 border border-white/15 flex items-center justify-between gap-2"
                        >
                          <button
                            type="button"
                            onClick={() => handleApplySavedLook(look)}
                            className="min-w-0 flex-1 text-start"
                          >
                            <div className="text-xs font-extrabold text-white truncate">{look.name}</div>
                            <div className="text-[10px] text-white/60 font-mono mt-0.5">
                              {look.colorPreset} • dim {Math.round(look.dim * 100)}% • blur {Math.round(look.blur * 100)}%
                            </div>
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDeleteSavedLook(look.id)}
                            aria-label={L('حذف المظهر', 'Supprimer', 'Delete look')}
                            className="w-8 h-8 rounded-xl bg-rose-500/15 hover:bg-rose-500/30 border border-rose-300/30 text-rose-200 flex items-center justify-center shrink-0"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>
        </LiquidGlassSurface>
      </div>
    </div>
  );
});
