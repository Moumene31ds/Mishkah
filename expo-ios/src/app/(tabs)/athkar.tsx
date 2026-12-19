import React, { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { CheckCircle2, RotateCcw } from 'lucide-react-native';
import { useMishkah } from '@/context/MishkahContext';
import { GlassCard } from '@/components/GlassCard';
import {
  ATHKAR_CATEGORIES,
  ATHKAR_LIST,
  TASBIH_PRESETS,
  type ThikrCategory,
} from '@/data/athkarData';
import { ASMA_UL_HUSNA } from '@/data/seerahData';
import { hapticLight, hapticMilestone } from '@/lib/haptics';

type Mode = 'tasbih' | 'athkar' | 'asma';

export default function AthkarScreen() {
  const insets = useSafeAreaInsets();
  const { palette, settings, tasbihCount, dailyTasbih, incrementTasbih, resetTasbih, updateSettings } =
    useMishkah();

  const [mode, setMode] = useState<Mode>('tasbih');
  const [presetIdx, setPresetIdx] = useState(0);
  const [category, setCategory] = useState<ThikrCategory>('morning');
  const [itemCounts, setItemCounts] = useState<Record<string, number>>({});

  const target = settings.tasbihTarget;
  const cycleCount = target > 0 ? tasbihCount % target : tasbihCount;
  const progressPct = target > 0 ? Math.min(100, (cycleCount / target) * 100) : 100;

  const filteredAthkar = ATHKAR_LIST.filter((item) => item.category === category);

  const handleThikrTap = (id: string, maxCount: number) => {
    setItemCounts((prev) => {
      const cur = prev[id] ?? 0;
      if (cur >= maxCount) return prev;
      const next = cur + 1;
      if (next >= maxCount) void hapticMilestone();
      else void hapticLight();
      return { ...prev, [id]: next };
    });
  };

  return (
    <LinearGradient colors={palette.bgGradient} style={styles.flex}>
      <ScrollView
        contentContainerStyle={[
          styles.content,
          { paddingTop: insets.top + 12, paddingBottom: insets.bottom + 108 },
        ]}
        showsVerticalScrollIndicator={false}
      >
        <Text style={[styles.title, { color: palette.textPrimary }]}>الأذكار والمسبحة</Text>

        {/* Segmented Control */}
        <View style={styles.segment}>
          {(
            [
              { id: 'tasbih', label: 'المسبحة الذكية' },
              { id: 'athkar', label: 'الأذكار اليومية' },
              { id: 'asma', label: 'أسماء الله' },
            ] as const
          ).map((tab) => (
            <Pressable
              key={tab.id}
              onPress={() => {
                void hapticLight();
                setMode(tab.id);
              }}
              style={[styles.segBtn, mode === tab.id && styles.segActive]}
            >
              <Text style={[styles.segText, mode === tab.id && styles.segTextActive]}>
                {tab.label}
              </Text>
            </Pressable>
          ))}
        </View>

        {mode === 'tasbih' && (
          <>
            {/* Dhikr Presets */}
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chipsRow}>
              {TASBIH_PRESETS.map((p, idx) => (
                <Pressable
                  key={p.label}
                  onPress={() => {
                    void hapticLight();
                    setPresetIdx(idx);
                  }}
                  style={[styles.chip, presetIdx === idx && styles.chipActive]}
                >
                  <Text style={[styles.chipText, presetIdx === idx && styles.chipTextActive]}>
                    {p.label}
                  </Text>
                </Pressable>
              ))}
            </ScrollView>

            {/* Giant Tactile Tasbih Orb */}
            <Pressable onPress={incrementTasbih} style={styles.orbWrap}>
              <View style={styles.orbOuter}>
                <Text style={styles.orbDhikr}>{TASBIH_PRESETS[presetIdx].label}</Text>
                <Text style={styles.orbCount}>{tasbihCount}</Text>
                <Text style={styles.orbSub}>
                  {target > 0 ? `الدورة: ${cycleCount} / ${target}` : 'عدّ مفتوح'}
                </Text>
                <View style={styles.barTrack}>
                  <View style={[styles.barFill, { width: `${progressPct}%` }]} />
                </View>
              </View>
            </Pressable>

            {/* Cycle Targets & Reset */}
            <View style={styles.controlsRow}>
              {([33, 99, 100, 0] as const).map((t) => (
                <Pressable
                  key={t}
                  onPress={() => void updateSettings({ tasbihTarget: t })}
                  style={[styles.targetBtn, target === t && styles.chipActive]}
                >
                  <Text style={[styles.targetText, target === t && styles.chipTextActive]}>
                    {t === 0 ? 'مفتوح' : t}
                  </Text>
                </Pressable>
              ))}
              <Pressable onPress={resetTasbih} style={styles.resetBtn}>
                <RotateCcw size={16} color="#fda4af" />
              </Pressable>
            </View>

            <GlassCard borderColor={palette.glassBorder} tintColor={palette.glassBg}>
              <View style={styles.statRow}>
                <Text style={styles.statLbl}>إجمالي تسبيح اليوم</Text>
                <Text style={styles.statVal}>{dailyTasbih}</Text>
              </View>
              <Text style={styles.statHint}>الهدف اليومي: {settings.tasbihTotalGoal} تسبيحة</Text>
            </GlassCard>
          </>
        )}

        {mode === 'athkar' && (
          <>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chipsRow}>
              {ATHKAR_CATEGORIES.map((c) => (
                <Pressable
                  key={c.id}
                  onPress={() => {
                    void hapticLight();
                    setCategory(c.id);
                  }}
                  style={[styles.chip, category === c.id && styles.chipActive]}
                >
                  <Text style={[styles.chipText, category === c.id && styles.chipTextActive]}>
                    {c.labelAr}
                  </Text>
                </Pressable>
              ))}
            </ScrollView>

            <View style={{ gap: 10 }}>
              {filteredAthkar.map((item) => {
                const count = itemCounts[item.id] ?? 0;
                const done = count >= item.targetCount;
                return (
                  <Pressable key={item.id} onPress={() => handleThikrTap(item.id, item.targetCount)}>
                    <GlassCard
                      borderColor={done ? '#34d399' : palette.glassBorder}
                      tintColor={done ? 'rgba(52,211,153,0.12)' : palette.glassBg}
                    >
                      <View style={styles.thikrHeader}>
                        <Text style={styles.thikrTitle}>{item.title}</Text>
                        <View style={styles.countBadge}>
                          {done && <CheckCircle2 size={13} color="#34d399" />}
                          <Text style={[styles.countText, done && { color: '#6ee7b7' }]}>
                            {count} / {item.targetCount}
                          </Text>
                        </View>
                      </View>
                      <Text style={styles.thikrArabic}>{item.arabicText}</Text>
                      <Text style={styles.thikrVirtue}>
                        {item.virtue} · ({item.source})
                      </Text>
                    </GlassCard>
                  </Pressable>
                );
              })}
            </View>
          </>
        )}

        {mode === 'asma' && (
          <View style={styles.asmaGrid}>
            {ASMA_UL_HUSNA.map((item) => (
              <GlassCard
                key={item.name}
                style={styles.asmaCard}
                borderColor="rgba(253,230,138,0.22)"
                tintColor="rgba(10,16,32,0.55)"
              >
                <Text style={styles.asmaName}>{item.name}</Text>
                <Text style={styles.asmaMeaning}>{item.meaning}</Text>
              </GlassCard>
            ))}
          </View>
        )}
      </ScrollView>
    </LinearGradient>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  content: { paddingHorizontal: 16, gap: 14 },
  title: { fontSize: 26, fontWeight: '900', textAlign: 'right' },
  segment: {
    flexDirection: 'row-reverse',
    backgroundColor: 'rgba(255,255,255,0.08)',
    borderRadius: 16,
    padding: 4,
    gap: 4,
  },
  segBtn: { flex: 1, paddingVertical: 9, borderRadius: 12, alignItems: 'center' },
  segActive: { backgroundColor: '#fde68a' },
  segText: { color: '#cbd5e1', fontSize: 12, fontWeight: '700' },
  segTextActive: { color: '#05070e' },
  chipsRow: { flexDirection: 'row-reverse', gap: 8, paddingVertical: 2 },
  chip: {
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: 999,
    backgroundColor: 'rgba(255,255,255,0.08)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.14)',
  },
  chipActive: { backgroundColor: 'rgba(253,230,138,0.2)', borderColor: '#fde68a' },
  chipText: { color: '#cbd5e1', fontSize: 12.5, fontWeight: '700' },
  chipTextActive: { color: '#fef3c7' },
  orbWrap: { alignItems: 'center', marginVertical: 8 },
  orbOuter: {
    width: 248,
    height: 248,
    borderRadius: 124,
    backgroundColor: 'rgba(12, 22, 42, 0.85)',
    borderWidth: 2,
    borderColor: 'rgba(253, 230, 138, 0.45)',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 20,
    gap: 6,
    shadowColor: '#fde68a',
    shadowOpacity: 0.25,
    shadowRadius: 30,
    shadowOffset: { width: 0, height: 0 },
  },
  orbDhikr: { color: '#fef3c7', fontSize: 14, fontWeight: '700', textAlign: 'center' },
  orbCount: { color: '#fde68a', fontSize: 60, fontWeight: '900', fontVariant: ['tabular-nums'] },
  orbSub: { color: '#6ee7b7', fontSize: 12.5, fontWeight: '700' },
  barTrack: { width: '72%', height: 5, borderRadius: 99, backgroundColor: 'rgba(255,255,255,0.12)', overflow: 'hidden', marginTop: 4 },
  barFill: { height: '100%', backgroundColor: '#34d399' },
  controlsRow: { flexDirection: 'row-reverse', justifyContent: 'center', gap: 8 },
  targetBtn: {
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.16)',
    backgroundColor: 'rgba(255,255,255,0.06)',
  },
  targetText: { color: '#cbd5e1', fontSize: 12.5, fontWeight: '800' },
  resetBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: 'rgba(244,63,94,0.16)',
    borderWidth: 1,
    borderColor: 'rgba(244,63,94,0.35)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  statRow: { flexDirection: 'row-reverse', justifyContent: 'space-between', alignItems: 'center' },
  statLbl: { color: '#cbd5e1', fontSize: 14, fontWeight: '700' },
  statVal: { color: '#fde68a', fontSize: 22, fontWeight: '900', fontVariant: ['tabular-nums'] },
  statHint: { color: '#94a3b8', fontSize: 12, textAlign: 'right', marginTop: 4 },
  thikrHeader: { flexDirection: 'row-reverse', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 },
  thikrTitle: { color: '#fde68a', fontSize: 14, fontWeight: '800' },
  countBadge: {
    flexDirection: 'row-reverse',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 3,
    borderRadius: 999,
    backgroundColor: 'rgba(255,255,255,0.08)',
  },
  countText: { color: '#e2e8f0', fontSize: 12, fontWeight: '800' },
  thikrArabic: { color: '#f8fafc', fontSize: 18.5, lineHeight: 33, textAlign: 'right', marginBottom: 8 },
  thikrVirtue: { color: '#94a3b8', fontSize: 11.5, textAlign: 'right', lineHeight: 19 },
  asmaGrid: { flexDirection: 'row-reverse', flexWrap: 'wrap', gap: 10 },
  asmaCard: { width: '48%' },
  asmaName: { color: '#fde68a', fontSize: 20, fontWeight: '800', textAlign: 'center', marginBottom: 4 },
  asmaMeaning: { color: '#cbd5e1', fontSize: 11.5, textAlign: 'center', lineHeight: 17 },
});
