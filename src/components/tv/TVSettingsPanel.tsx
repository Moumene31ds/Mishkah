'use client';

import React from 'react';
import {
  Cpu,
  Monitor,
  ShieldCheck,
  Smartphone,
  Sparkles,
  Tablet,
  Tv,
} from 'lucide-react';
import type {
  ScreenIntelligenceResult,
  ScreenModePreference,
} from '@/lib/screenIntelligenceEngine';
import { useI18n } from '@/lib/i18n';

export interface TVRuntimeSettings {
  oledPixelShift: boolean;
  trueBlackOled: boolean;
  overscanSafeMargin: boolean;
  iqamahMinutes: number;
  soundFeedback: boolean;
}

interface TVSettingsPanelProps {
  intelligence: ScreenIntelligenceResult;
  onChangePreference: (next: ScreenModePreference) => void;
  tvSettings: TVRuntimeSettings;
  onUpdateTvSettings: (patch: Partial<TVRuntimeSettings>) => void;
}

const MODE_OPTIONS: ReadonlyArray<{
  id: ScreenModePreference;
  ar: string;
  fr: string;
  en: string;
  Icon: React.ComponentType<{ className?: string }>;
}> = [
  { id: 'auto', ar: 'تلقائي ذكي (موصى به)', fr: 'Auto Intelligent', en: 'Smart Auto', Icon: Sparkles },
  { id: 'tv', ar: 'التلفزيون الذكي (10-Foot)', fr: 'Smart TV', en: 'Smart TV Mode', Icon: Tv },
  { id: 'desktop-wide', ar: 'سطح المكتب العريض', fr: 'Bureau Large', en: 'Desktop Wide', Icon: Monitor },
  { id: 'tablet', ar: 'الجهاز اللوحي', fr: 'Tablette', en: 'Tablet', Icon: Tablet },
  { id: 'mobile', ar: 'الهاتف الذكي', fr: 'Smartphone', en: 'Mobile', Icon: Smartphone },
];

const IQAMAH_OPTIONS = [10, 15, 20, 25];

export const TVSettingsPanel = React.memo(function TVSettingsPanel({
  intelligence,
  onChangePreference,
  tvSettings,
  onUpdateTvSettings,
}: TVSettingsPanelProps) {
  const { locale } = useI18n();
  const isAr = locale === 'ar';
  const isFr = locale === 'fr';
  const L = (ar: string, fr: string, en: string) => (isAr ? ar : isFr ? fr : en);

  return (
    <div className="grid grid-cols-12 gap-5 h-full items-start overflow-y-auto pb-4">
      {/* Screen Intelligence Live Diagnostics Card */}
      <div className="mishkah-liquid-card mishkah-liquid-spec col-span-12 lg:col-span-5 rounded-[32px] border border-emerald-300/30 bg-gradient-to-br from-emerald-500/12 via-transparent to-sky-500/10 p-6 flex flex-col gap-4">
        <div className="flex items-center gap-3">
          <div className="w-12 h-12 rounded-2xl bg-emerald-400/20 border border-emerald-300/40 flex items-center justify-center">
            <Cpu className="w-6 h-6 text-emerald-200" />
          </div>
          <div>
            <div className="text-xl font-black text-white">
              {L('محرك التعرّف الذكي على الشاشة', 'Intelligence Écran', 'Screen Intelligence Engine')}
            </div>
            <div className="text-sm text-emerald-200/80">
              {L(`درجة الثقة: ${intelligence.confidence}%`, `Confiance : ${intelligence.confidence}%`, `Confidence: ${intelligence.confidence}%`)}
            </div>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3 text-sm">
          <div className="rounded-2xl bg-black/35 border border-white/10 p-3.5">
            <div className="text-white/55 text-xs">{L('النمط المكتشف', 'Profil détecté', 'Detected Profile')}</div>
            <div className="font-bold text-white mt-1">
              {L(intelligence.profileLabelAr, intelligence.profileLabelFr, intelligence.profileLabelEn)}
            </div>
          </div>
          <div className="rounded-2xl bg-black/35 border border-white/10 p-3.5">
            <div className="text-white/55 text-xs">{L('أبعاد الشاشة', 'Résolution', 'Viewport')}</div>
            <div className="font-mono font-bold text-amber-200 mt-1">
              {intelligence.viewportWidth}×{intelligence.viewportHeight} ({intelligence.aspectRatio}:1)
            </div>
          </div>
          <div className="rounded-2xl bg-black/35 border border-white/10 p-3.5">
            <div className="text-white/55 text-xs">{L('نمط الإدخال', 'Entrée', 'Input Modality')}</div>
            <div className="font-bold text-sky-200 mt-1">{intelligence.inputModality}</div>
          </div>
          <div className="rounded-2xl bg-black/35 border border-white/10 p-3.5">
            <div className="text-white/55 text-xs">{L('نقاط التلفزيون', 'Score TV', 'TV Score')}</div>
            <div className="font-mono font-bold text-emerald-200 mt-1">
              {intelligence.tvScore} pts
            </div>
          </div>
        </div>

        <div className="rounded-2xl bg-black/30 border border-white/10 p-4">
          <div className="text-xs font-bold text-white/60 mb-2">
            {L('الإشارات المرصودة:', 'Signaux détectés :', 'Detected Signals:')}
          </div>
          <div className="flex flex-wrap gap-1.5">
            {intelligence.reasons.map((r) => (
              <span
                key={r}
                className="px-2.5 py-1 rounded-full bg-white/10 border border-white/15 text-xs font-mono text-amber-100"
              >
                {r}
              </span>
            ))}
          </div>
        </div>
      </div>

      {/* Right Column: Mode Switcher + TV Hardware Protection Settings */}
      <div className="col-span-12 lg:col-span-7 flex flex-col gap-5">
        {/* Display Profile Override */}
        <div className="mishkah-liquid-card mishkah-liquid-spec rounded-[32px] border border-white/20 p-6">
          <div className="text-lg font-black text-white mb-3">
            {L('اختيار تصميم الشاشة', 'Choisir le mode d’écran', 'Select Display Profile')}
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
            {MODE_OPTIONS.map(({ id, ar, fr, en, Icon }) => {
              const selected = intelligence.preference === id;
              return (
                <button
                  key={id}
                  type="button"
                  data-tv-focusable="true"
                  data-tv-autofocus={id === 'auto' ? 'true' : undefined}
                  onClick={() => onChangePreference(id)}
                  className={`mishkah-tv-focusable rounded-2xl p-4 border text-start flex items-center gap-3 ${
                    selected
                      ? 'bg-amber-400/25 border-amber-300/70 text-white'
                      : 'bg-white/[0.04] border-white/12 text-white/80'
                  }`}
                >
                  <Icon className="w-5 h-5 shrink-0 text-amber-200" />
                  <span className="text-sm font-bold">{L(ar, fr, en)}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* TV Hardware & Masjid Controls */}
        <div className="mishkah-liquid-card mishkah-liquid-spec rounded-[32px] border border-white/20 p-6 flex flex-col gap-4">
          <div className="text-lg font-black text-white flex items-center gap-2">
            <ShieldCheck className="w-5 h-5 text-emerald-300" />
            <span>{L('حماية شاشة التلفزيون وإعدادات الإقامة', 'Protection OLED & Iqamah', 'TV Protection & Iqamah')}</span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <button
              type="button"
              data-tv-focusable="true"
              onClick={() => onUpdateTvSettings({ oledPixelShift: !tvSettings.oledPixelShift })}
              className={`mishkah-tv-focusable rounded-2xl p-4 border text-start ${
                tvSettings.oledPixelShift
                  ? 'bg-emerald-500/20 border-emerald-300/55 text-white'
                  : 'bg-white/[0.04] border-white/12 text-white/75'
              }`}
            >
              <div className="font-bold text-base">
                {L('حماية OLED (إزاحة البكسلات)', 'Protection OLED', 'OLED Pixel Shift')}
              </div>
              <div className="text-xs text-white/60 mt-1">
                {tvSettings.oledPixelShift ? L('مفعّل — آمن للتشغيل 24/7', 'Actif', 'Active — Safe 24/7') : L('متوقف', 'Désactivé', 'Off')}
              </div>
            </button>

            <button
              type="button"
              data-tv-focusable="true"
              onClick={() => onUpdateTvSettings({ trueBlackOled: !tvSettings.trueBlackOled })}
              className={`mishkah-tv-focusable rounded-2xl p-4 border text-start ${
                tvSettings.trueBlackOled
                  ? 'bg-emerald-500/20 border-emerald-300/55 text-white'
                  : 'bg-white/[0.04] border-white/12 text-white/75'
              }`}
            >
              <div className="font-bold text-base">
                {L('الوضع الأسود العميق (OLED)', 'Noir Absolu OLED', 'True Black OLED')}
              </div>
              <div className="text-xs text-white/60 mt-1">
                {tvSettings.trueBlackOled ? L('مفعّل', 'Actif', 'Enabled') : L('خلفية زجاجية سماوية', 'Fond céleste', 'Celestial glass backdrop')}
              </div>
            </button>

            <button
              type="button"
              data-tv-focusable="true"
              onClick={() =>
                onUpdateTvSettings({ overscanSafeMargin: !tvSettings.overscanSafeMargin })
              }
              className={`mishkah-tv-focusable rounded-2xl p-4 border text-start ${
                tvSettings.overscanSafeMargin
                  ? 'bg-emerald-500/20 border-emerald-300/55 text-white'
                  : 'bg-white/[0.04] border-white/12 text-white/75'
              }`}
            >
              <div className="font-bold text-base">
                {L('هامش أمان الحواف (Overscan)', 'Marge Overscan TV', 'TV Overscan Safe-Zone')}
              </div>
              <div className="text-xs text-white/60 mt-1">
                {tvSettings.overscanSafeMargin ? L('مفعّل (4%)', 'Actif (4%)', 'Active (4%)') : L('ملء الشاشة الكامل', 'Plein bord', 'Edge-to-Edge')}
              </div>
            </button>

            <button
              type="button"
              data-tv-focusable="true"
              onClick={() => onUpdateTvSettings({ soundFeedback: !tvSettings.soundFeedback })}
              className={`mishkah-tv-focusable rounded-2xl p-4 border text-start ${
                tvSettings.soundFeedback
                  ? 'bg-emerald-500/20 border-emerald-300/55 text-white'
                  : 'bg-white/[0.04] border-white/12 text-white/75'
              }`}
            >
              <div className="font-bold text-base">
                {L('أصوات تنقّل الريموت', 'Sons télécommande', 'Remote Click Audio')}
              </div>
              <div className="text-xs text-white/60 mt-1">
                {tvSettings.soundFeedback ? L('مفعّل', 'Actif', 'Enabled') : L('صامت', 'Silencieux', 'Muted')}
              </div>
            </button>
          </div>

          {/* Iqamah Offset Selector */}
          <div className="pt-2">
            <div className="text-sm font-bold text-white/75 mb-2">
              {L('مدة الانتظار بين الأذان والإقامة (دقائق):', 'Délai Iqamah (minutes) :', 'Iqamah Delay (minutes):')}
            </div>
            <div className="flex items-center gap-2.5">
              {IQAMAH_OPTIONS.map((mins) => (
                <button
                  key={mins}
                  type="button"
                  data-tv-focusable="true"
                  onClick={() => onUpdateTvSettings({ iqamahMinutes: mins })}
                  className={`mishkah-tv-focusable px-5 py-2.5 rounded-2xl border font-mono font-black text-base ${
                    tvSettings.iqamahMinutes === mins
                      ? 'bg-amber-400/25 border-amber-300/70 text-amber-100'
                      : 'bg-white/[0.05] border-white/12 text-white/75'
                  }`}
                >
                  +{mins}m
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
});
