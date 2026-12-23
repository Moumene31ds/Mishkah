'use client';

import React, { useMemo, useRef, useState } from 'react';
import {
  Download,
  Flame,
  Sparkles,
  TrendingUp,
  Upload,
} from 'lucide-react';
import { audioEngine } from '@/lib/audioEngine';
import { formatLocalizedNumber, useI18n } from '@/lib/i18n';
import { useIsLightMode } from '@/lib/motionSystem';
import {
  computeRamadanAnalytics,
  exportRamadanStateJson,
  parseRamadanStateJson,
  type RamadanEditionState,
} from '@/lib/ramadanEngine';

interface RamadanAnalyticsAndHeatmapPanelProps {
  ramadanState: RamadanEditionState;
  onUpdateRamadanState: (updater: (prev: RamadanEditionState) => RamadanEditionState) => void;
  selectedDay: number;
  onSelectDay: (day: number) => void;
}

export const RamadanAnalyticsAndHeatmapPanel = React.memo(function RamadanAnalyticsAndHeatmapPanel({
  ramadanState,
  onUpdateRamadanState,
  selectedDay,
  onSelectDay,
}: RamadanAnalyticsAndHeatmapPanelProps) {
  const { locale } = useI18n();
  const isLight = useIsLightMode();
  const isAr = locale === 'ar';
  const isFr = locale === 'fr';
  const L = (ar: string, fr: string, en: string) => (isAr ? ar : isFr ? fr : en);

  const analytics = useMemo(() => computeRamadanAnalytics(ramadanState), [ramadanState]);
  const [statusMsg, setStatusMsg] = useState<{ kind: 'ok' | 'err'; text: string } | null>(null);
  const [pasteText, setPasteText] = useState('');
  const [showPasteBox, setShowPasteBox] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const activeCell = analytics.heatmap.find((c) => c.day === selectedDay) ?? analytics.heatmap[0];
  const activeReflection = ramadanState.reflectionsByDay?.[selectedDay];

  const cardSurface = isLight
    ? 'bg-white/90 border-amber-600/20 text-slate-900 shadow-sm'
    : 'bg-white/[0.04] border-white/10 text-white';
  const mutedText = isLight ? 'text-slate-600' : 'text-white/65';
  const accentText = isLight ? 'text-amber-800' : 'text-amber-300';
  const emeraldText = isLight ? 'text-emerald-700' : 'text-emerald-400';
  const skyText = isLight ? 'text-sky-700' : 'text-sky-400';
  const violetText = isLight ? 'text-violet-700' : 'text-violet-300';
  const progressTrackCls = isLight ? 'bg-slate-200/90' : 'bg-white/10';
  const ghostBtnCls = isLight
    ? 'border-slate-300 bg-white/85 hover:bg-slate-100 text-slate-800'
    : 'border-white/15 bg-white/[0.06] hover:bg-white/15 text-white';

  const handleExportJson = () => {
    audioEngine.playSoftUiTap(false);
    const json = exportRamadanStateJson(ramadanState);
    const blob = new Blob([json], { type: 'application/json;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `mishkah-ramadan-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    setStatusMsg({
      kind: 'ok',
      text: L('تم تنزيل نسخة احتياطية كاملة بنجاح.', 'Sauvegarde JSON téléchargée.', 'Backup JSON downloaded.'),
    });
  };

  const applyImportedRaw = (raw: string) => {
    const parsed = parseRamadanStateJson(raw);
    if (!parsed) {
      setStatusMsg({
        kind: 'err',
        text: L(
          'تعذّر قراءة ملف النسخة الاحتياطية. تأكد أنه ملف JSON صحيح من مِشكاة.',
          'Fichier JSON invalide. Vérifiez la sauvegarde Mishkah.',
          'Invalid backup JSON. Please use a valid Mishkah Ramadan backup.'
        ),
      });
      return;
    }
    audioEngine.playSoftUiTap(false);
    onUpdateRamadanState(() => parsed);
    setPasteText('');
    setShowPasteBox(false);
    setStatusMsg({
      kind: 'ok',
      text: L('تمت استعادة جميع سجلات رمضان بنجاح!', 'Données Ramadan restaurées !', 'All Ramadan records restored!'),
    });
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      applyImportedRaw(String(reader.result || ''));
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const axes = [
    { key: 'fasting', label: L('الصيام', 'Jeûne', 'Fasting'), emoji: '🌙', value: analytics.categoryScores.fasting, color: 'from-amber-400 to-yellow-300' },
    { key: 'quran', label: L('القرآن', 'Coran', 'Quran'), emoji: '📖', value: analytics.categoryScores.quran, color: 'from-emerald-400 to-teal-300' },
    { key: 'qiyam', label: L('التراويح والقيام', 'Qiyam & Tarawih', 'Qiyam & Taraweeh'), emoji: '🕌', value: analytics.categoryScores.qiyam, color: 'from-indigo-400 to-violet-300' },
    { key: 'sadaqah', label: L('الصدقة', 'Sadaqah', 'Charity'), emoji: '🤲', value: analytics.categoryScores.sadaqah, color: 'from-rose-400 to-amber-300' },
    { key: 'adhkar', label: L('الأذكار والدعاء', 'Adhkar & Duas', 'Adhkar & Dua'), emoji: '📿', value: analytics.categoryScores.adhkar, color: 'from-sky-400 to-cyan-300' },
    { key: 'suhoor', label: L('السحور', 'Suhoor', 'Suhoor'), emoji: '🥣', value: analytics.categoryScores.suhoor, color: 'from-orange-400 to-amber-300' },
  ];

  const levelClasses = (lvl: 0 | 1 | 2 | 3 | 4) => {
    if (lvl === 0) return isLight ? 'bg-slate-200/75 border-slate-300/60' : 'bg-white/[0.04] border-white/10';
    if (lvl === 1) return 'bg-amber-500/20 border-amber-400/35';
    if (lvl === 2) return 'bg-amber-400/40 border-amber-300/50';
    if (lvl === 3) return 'bg-emerald-500/35 border-emerald-400/55';
    return 'bg-emerald-500/65 border-emerald-300/75';
  };

  return (
    <div className="space-y-4">
      {/* Spiritual Rank & Streak Summary */}
      <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
        <div className={`md:col-span-6 rounded-2xl p-4 border space-y-2.5 ${cardSurface}`}>
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2.5">
              <span className="text-3xl">{analytics.rank.emoji}</span>
              <div>
                <p className={`text-[10px] font-bold uppercase tracking-wider ${mutedText}`}>
                  {L(
                    `الرتبة الإيمانية • المستوى ${formatLocalizedNumber(analytics.rank.level, 'ar')}`,
                    `Rang Spirituel • Niveau ${analytics.rank.level}`,
                    `Spiritual Rank • Level ${analytics.rank.level}`
                  )}
                </p>
                <h3 className={`text-base font-black ${accentText}`}>
                  {L(analytics.rank.titleAr, analytics.rank.titleFr, analytics.rank.titleEn)}
                </h3>
              </div>
            </div>
            <span className={`font-mono text-sm font-black ${accentText}`}>
              {analytics.rank.progressPct}%
            </span>
          </div>
          <div className={`h-2.5 rounded-full overflow-hidden ${progressTrackCls}`}>
            <div
              className="h-full rounded-full bg-gradient-to-r from-amber-500 via-yellow-300 to-emerald-400 transition-all duration-500"
              style={{ width: `${analytics.rank.progressPct}%` }}
            />
          </div>
          <p className={`text-[11px] ${mutedText}`}>
            {analytics.rank.nextRankPoints !== null
              ? L(
                  `الهدف التالي للترقية: ${analytics.rank.nextRankPoints} نقطة خبرة روحية`,
                  `Prochain palier : ${analytics.rank.nextRankPoints} pts`,
                  `Next milestone: ${analytics.rank.nextRankPoints} spiritual XP`
                )
              : L(
                  'ما شاء الله! بلغت أعلى رتبة روحانية في رمضان.',
                  'MachaAllah ! Vous avez atteint le rang suprême.',
                  'MashaAllah! You reached the highest Ramadan rank.'
                )}
          </p>
        </div>

        <div className="md:col-span-6 grid grid-cols-2 gap-2.5">
          <div className={`rounded-2xl p-3.5 border flex flex-col justify-between ${cardSurface}`}>
            <div className={`flex items-center gap-1.5 ${accentText}`}>
              <Flame className="w-4 h-4" />
              <span className="text-[11px] font-bold">{L('سلسلة الصيام الحالية', 'Série actuelle', 'Current Streak')}</span>
            </div>
            <p className="font-mono text-2xl font-black mt-1">
              {formatLocalizedNumber(analytics.currentFastingStreak, locale)}{' '}
              <span className="text-xs font-bold opacity-70">{L('يوم', 'j', 'd')}</span>
            </p>
          </div>
          <div className={`rounded-2xl p-3.5 border flex flex-col justify-between ${cardSurface}`}>
            <div className={`flex items-center gap-1.5 ${emeraldText}`}>
              <Sparkles className="w-4 h-4" />
              <span className="text-[11px] font-bold">{L('أطول سلسلة ثبات', 'Meilleure série', 'Longest Streak')}</span>
            </div>
            <p className="font-mono text-2xl font-black mt-1">
              {formatLocalizedNumber(analytics.longestFastingStreak, locale)}{' '}
              <span className="text-xs font-bold opacity-70">{L('يوم', 'j', 'd')}</span>
            </p>
          </div>
          <div className={`rounded-2xl p-3 border text-center ${cardSurface}`}>
            <p className={`font-mono text-lg font-black ${skyText}`}>
              💧 {formatLocalizedNumber(analytics.totalHydrationCups, locale)}
            </p>
            <p className={`text-[10px] font-bold ${mutedText}`}>{L('أكواب الماء', 'Verres d’eau', 'Water Cups')}</p>
          </div>
          <div className={`rounded-2xl p-3 border text-center ${cardSurface}`}>
            <p className={`font-mono text-lg font-black ${violetText}`}>
              ✍️ {formatLocalizedNumber(analytics.totalReflections, locale)}
            </p>
            <p className={`text-[10px] font-bold ${mutedText}`}>{L('خواطر مسجّلة', 'Réflexions', 'Reflections')}</p>
          </div>
        </div>
      </div>

      {/* Interactive 30-Day Worship Heatmap */}
      <div className={`rounded-2xl p-4 border space-y-3 ${cardSurface}`}>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-sm font-black">
            {L('الخريطة الحرارية التفاعلية (30 يوماً)', 'Carte Thermique (30 jours)', 'Interactive 30-Day Heatmap')}
          </h3>
          <div className="flex items-center gap-1 text-[10px] opacity-75">
            <span>{L('أقل', 'Moins', 'Less')}</span>
            {([0, 1, 2, 3, 4] as const).map((lv) => (
              <span key={lv} className={`w-3 h-3 rounded-sm border ${levelClasses(lv)}`} />
            ))}
            <span>{L('أكثر', 'Plus', 'More')}</span>
          </div>
        </div>

        <div className="grid grid-cols-6 sm:grid-cols-10 gap-1.5">
          {analytics.heatmap.map((cell) => {
            const active = cell.day === selectedDay;
            return (
              <button
                key={cell.day}
                type="button"
                onClick={() => {
                  audioEngine.playSoftUiTap(false);
                  onSelectDay(cell.day);
                }}
                className={`rounded-xl py-2 px-1 border text-center transition ${levelClasses(cell.level)} ${
                  active ? 'ring-2 ring-amber-300 scale-[1.04]' : 'hover:brightness-110'
                }`}
              >
                <p className="font-mono text-xs font-black">{cell.day}</p>
                <p className="text-[9px] opacity-85">
                  {cell.fasted ? '🌙' : '·'} {cell.checklistCount}/9
                </p>
              </button>
            );
          })}
        </div>

        {activeCell && (
          <div
            className={`rounded-xl p-3 border text-xs flex flex-wrap items-center justify-between gap-2 ${
              isLight ? 'bg-amber-50/70 border-amber-500/25' : 'bg-slate-950/45 border-white/10'
            }`}
          >
            <div className="space-y-0.5">
              <p className="font-black">
                {L(
                  `تفاصيل اليوم ${activeCell.day} من رمضان`,
                  `Détails du Jour ${activeCell.day}`,
                  `Ramadan Day ${activeCell.day} Details`
                )}
              </p>
              <p className={mutedText}>
                {L(
                  `${activeCell.checklistCount}/9 مهام • ${activeCell.points} نقطة • ${activeCell.taraweehRakahs} ركعة تراويح • ${activeCell.hydrationCups} أكواب ماء`,
                  `${activeCell.checklistCount}/9 tâches • ${activeCell.points} pts • ${activeCell.taraweehRakahs} rak’ahs • ${activeCell.hydrationCups} verres`,
                  `${activeCell.checklistCount}/9 tasks • ${activeCell.points} pts • ${activeCell.taraweehRakahs} rak’ahs • ${activeCell.hydrationCups} cups`
                )}
              </p>
              {activeReflection?.lesson && (
                <p className="italic opacity-85 truncate max-w-md">
                  “{activeReflection.lesson}”
                </p>
              )}
            </div>
            <span
              className={`px-2.5 py-1 rounded-full font-bold border ${
                activeCell.fasted
                  ? isLight
                    ? 'bg-emerald-500/15 border-emerald-600/40 text-emerald-800'
                    : 'bg-emerald-500/20 border-emerald-400/40 text-emerald-300'
                  : isLight
                    ? 'border-slate-300 text-slate-600'
                    : 'border-white/15 opacity-70'
              }`}
            >
              {activeCell.fasted ? L('صائم ✓', 'Jeûné ✓', 'Fasted ✓') : L('غير مسجل', 'Non coché', 'Not logged')}
            </span>
          </div>
        )}
      </div>

      {/* 6-Axis Worship Balance */}
      <div className={`rounded-2xl p-4 border space-y-3 ${cardSurface}`}>
        <h3 className="text-sm font-black flex items-center gap-2">
          <TrendingUp className={`w-4 h-4 ${accentText}`} />
          {L('ميزان العبادة السداسي', 'Équilibre Spirituel (6 Axes)', '6-Axis Worship Balance')}
        </h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {axes.map((ax) => (
            <div key={ax.key} className="space-y-1">
              <div className="flex items-center justify-between text-xs font-bold">
                <span>
                  {ax.emoji} {ax.label}
                </span>
                <span className="font-mono">{ax.value}%</span>
              </div>
              <div className={`h-2 rounded-full overflow-hidden ${progressTrackCls}`}>
                <div
                  className={`h-full rounded-full bg-gradient-to-r ${ax.color} transition-all duration-500`}
                  style={{ width: `${ax.value}%` }}
                />
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* JSON Backup & Restore */}
      <div className={`rounded-2xl p-4 border space-y-3 ${cardSurface}`}>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-black">
              {L('النسخ الاحتياطي والاستعادة (JSON)', 'Sauvegarde & Restauration (JSON)', 'Backup & Restore (JSON)')}
            </h3>
            <p className={`text-[11px] ${mutedText}`}>
              {L(
                'احفظ ختمتك وصلواتك وخواطرك وجدول الصدقات محلياً أو انقلها لجهاز آخر.',
                'Exportez ou restaurez toutes vos données Ramadan localement.',
                'Export or restore all your Ramadan data safely offline.'
              )}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 text-xs">
            <button
              type="button"
              onClick={handleExportJson}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border font-bold transition ${
                isLight
                  ? 'bg-amber-500/20 hover:bg-amber-500/30 border-amber-600/45 text-amber-950'
                  : 'bg-amber-400/20 hover:bg-amber-400/30 border-amber-300/45 text-amber-100'
              }`}
            >
              <Download className="w-3.5 h-3.5" />
              {L('تصدير JSON', 'Exporter JSON', 'Export JSON')}
            </button>
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border font-bold transition ${
                isLight
                  ? 'bg-emerald-500/15 hover:bg-emerald-500/25 border-emerald-600/45 text-emerald-950'
                  : 'bg-emerald-500/20 hover:bg-emerald-500/30 border-emerald-400/45 text-emerald-100'
              }`}
            >
              <Upload className="w-3.5 h-3.5" />
              {L('استيراد ملف', 'Importer', 'Import File')}
            </button>
            <button
              type="button"
              onClick={() => setShowPasteBox((v) => !v)}
              className={`px-3 py-1.5 rounded-xl border font-bold transition ${ghostBtnCls}`}
            >
              {L('لصق يدوي', 'Coller JSON', 'Paste JSON')}
            </button>
            <input
              ref={fileInputRef}
              type="file"
              accept="application/json,.json"
              onChange={handleFileChange}
              className="hidden"
            />
          </div>
        </div>

        {showPasteBox && (
          <div className="space-y-2">
            <textarea
              rows={4}
              value={pasteText}
              onChange={(e) => setPasteText(e.target.value)}
              placeholder={L('الصق محتوى ملف النسخة الاحتياطية هنا...', 'Collez le JSON ici...', 'Paste backup JSON here...')}
              className={`w-full rounded-xl border p-2.5 text-xs font-mono ${
                isLight ? 'bg-white border-slate-300 text-slate-900' : 'bg-slate-950/75 border-white/15 text-white'
              }`}
            />
            <button
              type="button"
              onClick={() => applyImportedRaw(pasteText)}
              className={`px-4 py-1.5 rounded-xl border text-xs font-black transition ${
                isLight
                  ? 'bg-emerald-500/15 hover:bg-emerald-500/25 border-emerald-600/45 text-emerald-950'
                  : 'bg-emerald-500/25 hover:bg-emerald-500/35 border-emerald-400/45 text-emerald-100'
              }`}
            >
              {L('تطبيق الاستعادة', 'Restaurer maintenant', 'Restore Now')}
            </button>
          </div>
        )}

        {statusMsg && (
          <p
            className={`text-xs font-bold rounded-xl px-3 py-2 border ${
              statusMsg.kind === 'ok'
                ? isLight
                  ? 'bg-emerald-50 border-emerald-400/50 text-emerald-800'
                  : 'bg-emerald-500/15 border-emerald-400/40 text-emerald-300'
                : isLight
                  ? 'bg-rose-50 border-rose-400/50 text-rose-800'
                  : 'bg-rose-500/15 border-rose-400/40 text-rose-300'
            }`}
          >
            {statusMsg.text}
          </p>
        )}
      </div>
    </div>
  );
});
