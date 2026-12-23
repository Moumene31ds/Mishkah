'use client';

import React, { useMemo, useState } from 'react';
import {
  Check,
  CheckCircle2,
  Copy,
  HandHeart,
  Lock,
  Plus,
  RotateCcw,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { audioEngine } from '@/lib/audioEngine';
import { formatLocalizedNumber, useI18n } from '@/lib/i18n';
import { useIsLightMode } from '@/lib/motionSystem';
import {
  RAMADAN_EID_CHECKLIST,
  RAMADAN_EID_TAKBEERAT,
  RAMADAN_SADAQAH_CATEGORIES,
  type RamadanSadaqahCategoryId,
} from '@/data/ramadanData';
import type {
  RamadanEditionState,
  RamadanSadaqahEntry,
} from '@/lib/ramadanEngine';

interface RamadanEidAndSunnahPanelProps {
  ramadanState: RamadanEditionState;
  onUpdateRamadanState: (updater: (prev: RamadanEditionState) => RamadanEditionState) => void;
  selectedDay: number;
}

export const RamadanEidAndSunnahPanel = React.memo(function RamadanEidAndSunnahPanel({
  ramadanState,
  onUpdateRamadanState,
  selectedDay,
}: RamadanEidAndSunnahPanelProps) {
  const { locale } = useI18n();
  const isLight = useIsLightMode();
  const isAr = locale === 'ar';
  const isFr = locale === 'fr';
  const L = (ar: string, fr: string, en: string) => (isAr ? ar : isFr ? fr : en);

  const [category, setCategory] = useState<RamadanSadaqahCategoryId>('iftar');
  const [amount, setAmount] = useState('');
  const [note, setNote] = useState('');
  const [secret, setSecret] = useState(true);
  const [takbeerCount, setTakbeerCount] = useState(0);
  const [copiedTakbeer, setCopiedTakbeer] = useState(false);

  const ledger = ramadanState.sadaqahLedger || [];
  const totalAmount = useMemo(
    () => Math.round(ledger.reduce((sum, e) => sum + (Number(e.amount) || 0), 0) * 100) / 100,
    [ledger]
  );

  const currency = ramadanState.zakatFitr.currencyCode || 'DZD';

  const cardSurface = isLight
    ? 'bg-white/90 border-amber-600/20 text-slate-900 shadow-sm'
    : 'bg-white/[0.04] border-white/10 text-white';
  const mutedText = isLight ? 'text-slate-600' : 'text-white/65';
  const accentText = isLight ? 'text-amber-800' : 'text-amber-300';
  const emeraldText = isLight ? 'text-emerald-700' : 'text-emerald-400';
  const ghostBtnCls = isLight
    ? 'border-slate-300 bg-white/85 hover:bg-slate-100 text-slate-800'
    : 'border-white/15 bg-white/10 hover:bg-white/20 text-white';
  const pillActiveCls = isLight
    ? 'bg-amber-500/20 border-amber-600/50 text-amber-950 shadow-sm'
    : 'bg-amber-400/25 border-amber-300/60 text-amber-100';
  const emeraldActiveCls = isLight
    ? 'bg-emerald-500/15 border-emerald-600/45 text-emerald-950'
    : 'bg-emerald-500/20 border-emerald-400/45 text-emerald-100';
  const inputCls = isLight
    ? 'bg-white border-slate-300 text-slate-900 placeholder:text-slate-400'
    : 'bg-slate-950/75 border-white/15 text-white placeholder:text-white/40';

  const addSadaqahEntry = () => {
    const num = Math.max(0, Number(amount) || 0);
    if (num <= 0 && !note.trim()) return;
    audioEngine.playSoftUiTap(false);
    const entry: RamadanSadaqahEntry = {
      id: `sad_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      day: selectedDay,
      category,
      amount: Math.round(num * 100) / 100,
      note: note.trim(),
      secret,
    };
    onUpdateRamadanState((prev) => ({
      ...prev,
      sadaqahLedger: [entry, ...(prev.sadaqahLedger || [])],
      sadaqahDays: Array.from(new Set([...(prev.sadaqahDays || []), selectedDay])).sort((a, b) => a - b),
    }));
    setAmount('');
    setNote('');
  };

  const removeEntry = (id: string) => {
    audioEngine.playSoftUiTap(false);
    onUpdateRamadanState((prev) => ({
      ...prev,
      sadaqahLedger: (prev.sadaqahLedger || []).filter((e) => e.id !== id),
    }));
  };

  const toggleEidItem = (id: string) => {
    audioEngine.playSoftUiTap(false);
    onUpdateRamadanState((prev) => {
      const done = prev.eidChecklistDone || [];
      const has = done.includes(id);
      return {
        ...prev,
        eidChecklistDone: has ? done.filter((x) => x !== id) : [...done, id],
      };
    });
  };

  const toggleShawwalDay = (day: number) => {
    audioEngine.playSoftUiTap(false);
    onUpdateRamadanState((prev) => {
      const done = prev.shawwalFastedDays || [];
      const has = done.includes(day);
      return {
        ...prev,
        shawwalFastedDays: has ? done.filter((d) => d !== day) : [...done, day].sort((a, b) => a - b),
      };
    });
  };

  const copyTakbeerat = () => {
    audioEngine.playSoftUiTap(false);
    try {
      void navigator.clipboard?.writeText(RAMADAN_EID_TAKBEERAT.arabic);
    } catch {
      // ignore
    }
    setCopiedTakbeer(true);
    window.setTimeout(() => setCopiedTakbeer(false), 1800);
  };

  const catMeta = (id: RamadanSadaqahCategoryId) =>
    RAMADAN_SADAQAH_CATEGORIES.find((c) => c.id === id) ?? RAMADAN_SADAQAH_CATEGORIES[0];

  return (
    <div className="space-y-4">
      {/* Sadaqah & Charity Ledger */}
      <div className={`rounded-2xl p-4 border space-y-3 ${cardSurface}`}>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-sm font-black flex items-center gap-2">
            <HandHeart className={`w-4 h-4 ${accentText}`} />
            {L('دفتر الصدقات السري', 'Carnet de Sadaqah Privé', 'Private Sadaqah Ledger')}
          </h3>
          <span className={`font-mono text-sm font-black ${accentText}`}>
            {formatLocalizedNumber(totalAmount, locale)} {currency}
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-12 gap-2 text-xs">
          <select
            value={category}
            onChange={(e) => setCategory(e.target.value as RamadanSadaqahCategoryId)}
            className={`sm:col-span-3 rounded-xl border px-2.5 py-2 font-bold ${inputCls}`}
          >
            {RAMADAN_SADAQAH_CATEGORIES.map((c) => (
              <option key={c.id} value={c.id}>
                {c.emoji} {L(c.labelAr, c.labelFr, c.labelEn)}
              </option>
            ))}
          </select>
          <input
            type="number"
            min="0"
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
            placeholder={L(`المبلغ (${currency})`, `Montant (${currency})`, `Amount (${currency})`)}
            className={`sm:col-span-3 rounded-xl border px-3 py-2 font-mono ${inputCls}`}
          />
          <input
            type="text"
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder={L('ملاحظة اختيارية...', 'Note...', 'Optional note...')}
            className={`sm:col-span-4 rounded-xl border px-3 py-2 ${inputCls}`}
          />
          <button
            type="button"
            onClick={addSadaqahEntry}
            className={`sm:col-span-2 inline-flex items-center justify-center gap-1 px-3 py-2 rounded-xl border font-black transition ${pillActiveCls}`}
          >
            <Plus className="w-3.5 h-3.5" />
            {L('تسجيل', 'Ajouter', 'Add')}
          </button>
        </div>

        <label className="inline-flex items-center gap-2 text-[11px] font-bold cursor-pointer">
          <input
            type="checkbox"
            checked={secret}
            onChange={(e) => setSecret(e.target.checked)}
            className="rounded"
          />
          <Lock className="w-3 h-3 opacity-75" />
          <span>{L('صدقة سرية (محفوظة محلياً فقط)', 'Aumône discrète (locale)', 'Keep marked as secret charity')}</span>
        </label>

        {ledger.length > 0 && (
          <div className="space-y-1.5 max-h-48 overflow-y-auto pr-1">
            {ledger.slice(0, 20).map((entry) => {
              const cm = catMeta(entry.category);
              return (
                <div
                  key={entry.id}
                  className={`flex items-center justify-between gap-2 px-3 py-2 rounded-xl border text-xs ${
                    isLight ? 'bg-amber-50/60 border-amber-500/20' : 'bg-slate-950/40 border-white/10'
                  }`}
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <span>{cm.emoji}</span>
                    <div className="min-w-0">
                      <p className="font-bold truncate">
                        {L(cm.labelAr, cm.labelFr, cm.labelEn)}{' '}
                        <span className={`font-normal ${mutedText}`}>• {L(`يوم ${entry.day}`, `J${entry.day}`, `D${entry.day}`)}</span>
                        {entry.secret && <span className="ms-1 opacity-60">🔒</span>}
                      </p>
                      {entry.note && <p className={`text-[10px] truncate ${mutedText}`}>{entry.note}</p>}
                    </div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <span className={`font-mono font-black ${emeraldText}`}>
                      {entry.amount > 0 ? `${entry.amount} ${currency}` : '✓'}
                    </span>
                    <button
                      type="button"
                      onClick={() => removeEntry(entry.id)}
                      className="p-1 rounded hover:bg-rose-500/20 opacity-60 hover:opacity-100"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Eid Takbeerat Reciter & Counter */}
      <div className={`rounded-2xl p-4 border space-y-3 text-center ${cardSurface}`}>
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-black flex items-center gap-2">
            <Sparkles className={`w-4 h-4 ${accentText}`} />
            {L('تكبيرات عيد الفطر المبارك', 'Takbeerat de l’Aïd', 'Eid al-Fitr Takbeerat')}
          </h3>
          <button
            type="button"
            onClick={copyTakbeerat}
            className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full border text-[11px] font-bold transition ${ghostBtnCls}`}
          >
            {copiedTakbeer ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
            {copiedTakbeer ? L('تم النسخ', 'Copié', 'Copied') : L('نسخ', 'Copier', 'Copy')}
          </button>
        </div>

        <p className="font-serif text-lg sm:text-xl leading-loose font-bold text-amber-200 px-2" style={isLight ? { color: '#92400e' } : undefined}>
          {RAMADAN_EID_TAKBEERAT.arabic}
        </p>
        {!isAr && (
          <p className={`text-xs ${mutedText}`}>
            {isFr ? RAMADAN_EID_TAKBEERAT.fr : RAMADAN_EID_TAKBEERAT.en}
          </p>
        )}

        <div className="flex items-center justify-center gap-3 pt-1">
          <button
            type="button"
            onClick={() => {
              audioEngine.playSoftUiTap(false);
              setTakbeerCount((c) => c + 1);
            }}
            className="px-6 py-2.5 rounded-full bg-gradient-to-r from-amber-500 to-yellow-400 text-slate-950 font-black text-sm shadow-lg active:scale-95 transition"
          >
            {L('كبّر الآن', 'Takbeer', 'Recite')} ({formatLocalizedNumber(takbeerCount, locale)})
          </button>
          <button
            type="button"
            onClick={() => setTakbeerCount(0)}
            className={`p-2 rounded-full border transition ${ghostBtnCls}`}
            aria-label={L('تصفير', 'Réinitialiser', 'Reset')}
          >
            <RotateCcw className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Eid al-Fitr Sunnah Checklist */}
      <div className={`rounded-2xl p-4 border space-y-3 ${cardSurface}`}>
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-black">
            {L('سنن يوم عيد الفطر المبارك', 'Sounnahs du jour de l’Aïd', 'Eid al-Fitr Sunnah Checklist')}
          </h3>
          <span className={`font-mono text-xs font-bold ${accentText}`}>
            {(ramadanState.eidChecklistDone || []).length}/{RAMADAN_EID_CHECKLIST.length}
          </span>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
          {RAMADAN_EID_CHECKLIST.map((item) => {
            const done = (ramadanState.eidChecklistDone || []).includes(item.id);
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => toggleEidItem(item.id)}
                className={`flex items-center justify-between gap-2 p-2.5 rounded-xl border text-start transition ${
                  done
                    ? emeraldActiveCls
                    : isLight
                      ? 'bg-white/80 border-slate-200'
                      : 'bg-white/[0.03] border-white/10'
                }`}
              >
                <span className="flex items-center gap-2 text-xs font-bold min-w-0">
                  <span>{item.emoji}</span>
                  <span className="truncate">{L(item.labelAr, item.labelFr, item.labelEn)}</span>
                </span>
                {done ? (
                  <CheckCircle2 className={`w-4 h-4 shrink-0 ${emeraldText}`} />
                ) : (
                  <span className="w-4 h-4 rounded-full border border-current opacity-35 shrink-0" />
                )}
              </button>
            );
          })}
        </div>
      </div>

      {/* 6 Days of Shawwal Tracker */}
      <div className={`rounded-2xl p-4 border space-y-3 ${cardSurface}`}>
        <div className="flex items-center justify-between">
          <div>
            <h3 className="text-sm font-black">
              {L('متتبع الستّ من شوال', 'Les 6 jours de Chawwal', 'Six Days of Shawwal Tracker')}
            </h3>
            <p className={`text-[11px] ${mutedText}`}>
              {L(
                '«من صام رمضان ثم أتبعه ستاً من شوال كان كصيام الدهر»',
                'Suivre Ramadan de 6 jours de Chawwal équivaut à une année de jeûne.',
                'Fasting Ramadan + 6 days of Shawwal equals fasting the entire year.'
              )}
            </p>
          </div>
          <span className={`font-mono text-sm font-black ${accentText}`}>
            {(ramadanState.shawwalFastedDays || []).length}/6
          </span>
        </div>

        <div className="grid grid-cols-3 sm:grid-cols-6 gap-2">
          {[1, 2, 3, 4, 5, 6].map((d) => {
            const done = (ramadanState.shawwalFastedDays || []).includes(d);
            return (
              <button
                key={d}
                type="button"
                onClick={() => toggleShawwalDay(d)}
                className={`py-3 rounded-2xl border text-center transition font-bold ${
                  done
                    ? isLight
                      ? 'bg-emerald-500/15 border-emerald-600/45 text-emerald-950 shadow-sm'
                      : 'bg-emerald-500/25 border-emerald-400/55 shadow'
                    : isLight
                      ? 'bg-white/80 border-slate-300/70'
                      : 'bg-white/[0.04] border-white/10'
                }`}
              >
                <span className="block text-xl mb-0.5">{done ? '🌟' : '🌙'}</span>
                <span className="text-xs">{L(`يوم ${d}`, `J${d}`, `Day ${d}`)}</span>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
});
