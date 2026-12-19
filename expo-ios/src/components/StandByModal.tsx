import React from 'react';
import { Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import { useKeepAwake } from 'expo-keep-awake';
import { Moon, RotateCcw, X } from 'lucide-react-native';
import { useMishkah } from '@/context/MishkahContext';
import { STANDBY_THEMES, type StandByThemeId } from '@/theme/glassTheme';
import { formatClock, formatCountdown, formatHijri, getPrayerName, type PrayerKey } from '@/lib/prayerService';
import { hapticLight } from '@/lib/haptics';

function StandByContent() {
  useKeepAwake();
  const {
    schedule,
    settings,
    tasbihCount,
    incrementTasbih,
    resetTasbih,
    updateSettings,
    setStandbyOpen,
  } = useMishkah();

  const t = STANDBY_THEMES[settings.standbyTheme];
  const five: PrayerKey[] = ['fajr', 'dhuhr', 'asr', 'maghrib', 'isha'];

  return (
    <View style={styles.root}>
      <View style={styles.topBar}>
        <View style={styles.brand}>
          <Moon size={16} color={t.secondary} />
          <Text style={[styles.brandText, { color: t.secondary }]}>
            StandBy · {settings.location.cityAr}
          </Text>
        </View>

        <View style={styles.controls}>
          {(['red', 'amber', 'emerald'] as StandByThemeId[]).map((id) => (
            <Pressable
              key={id}
              onPress={() => {
                void hapticLight();
                void updateSettings({ standbyTheme: id });
              }}
              style={[
                styles.themeChip,
                {
                  borderColor: settings.standbyTheme === id ? t.primary : 'rgba(255,255,255,0.18)',
                  backgroundColor: settings.standbyTheme === id ? t.pillActiveBg : 'transparent',
                },
              ]}
            >
              <Text style={[styles.themeChipText, { color: settings.standbyTheme === id ? t.secondary : '#94a3b8' }]}>
                {id === 'red' ? 'أحمر' : id === 'amber' ? 'ذهبي' : 'زمردي'}
              </Text>
            </Pressable>
          ))}
          <Pressable
            onPress={() => {
              void hapticLight();
              setStandbyOpen(false);
            }}
            style={styles.closeBtn}
          >
            <X size={18} color="#cbd5e1" />
          </Pressable>
        </View>
      </View>

      <View style={[styles.clockCard, { backgroundColor: t.cardBg, borderColor: t.border }]}>
        <Text style={[styles.bigClock, { color: t.primary }]}>
          {formatClock(schedule.now, settings.location.timeZone)}
        </Text>
        <Text style={[styles.hijri, { color: t.muted }]}>
          {formatHijri(schedule.hijri, settings.locale)} · إضاءة القمر {schedule.moon.illuminationPct}%
        </Text>

        <View style={[styles.nextRow, { borderTopColor: t.border }]}>
          <View>
            <Text style={[styles.nextLabel, { color: t.muted }]}>الصلاة القادمة</Text>
            <Text style={[styles.nextName, { color: t.secondary }]}>
              {getPrayerName(schedule.nextKey, settings.locale)} · {formatClock(schedule.nextTime, settings.location.timeZone)}
            </Text>
          </View>
          <Text style={[styles.countdown, { color: t.primary }]}>
            -{formatCountdown(schedule.remainingMs)}
          </Text>
        </View>

        <View style={styles.strip}>
          {five.map((pk) => {
            const active = schedule.nextKey === pk;
            return (
              <View
                key={pk}
                style={[
                  styles.stripCell,
                  {
                    borderColor: active ? t.primary : 'rgba(255,255,255,0.1)',
                    backgroundColor: active ? t.pillActiveBg : 'rgba(255,255,255,0.03)',
                  },
                ]}
              >
                <Text style={[styles.stripName, { color: active ? t.secondary : '#94a3b8' }]}>
                  {getPrayerName(pk, 'ar')}
                </Text>
                <Text style={[styles.stripTime, { color: active ? t.primary : '#cbd5e1' }]}>
                  {formatClock(schedule.prayers[pk], settings.location.timeZone)}
                </Text>
              </View>
            );
          })}
        </View>
      </View>

      <Pressable
        onPress={incrementTasbih}
        style={[styles.tasbihCard, { backgroundColor: t.cardBg, borderColor: t.border }]}
      >
        <View style={styles.tasbihHeader}>
          <Text style={[styles.tasbihLabel, { color: t.secondary }]}>مسبحة السحر الليلية</Text>
          <Pressable onPress={resetTasbih} hitSlop={12}>
            <RotateCcw size={16} color={t.muted} />
          </Pressable>
        </View>
        <Text style={[styles.tasbihNum, { color: t.primary }]}>{tasbihCount}</Text>
        <Text style={[styles.tasbihHint, { color: t.muted }]}>
          المس في أي مكان للتسبيح بنبضة Taptic · الشاشة نشطة
        </Text>
      </Pressable>
    </View>
  );
}

export function StandByModal() {
  const { standbyOpen, setStandbyOpen } = useMishkah();
  return (
    <Modal visible={standbyOpen} animationType="fade" presentationStyle="fullScreen" onRequestClose={() => setStandbyOpen(false)}>
      {standbyOpen ? <StandByContent /> : null}
    </Modal>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: '#000000',
    paddingHorizontal: 18,
    paddingVertical: 48,
    justifyContent: 'space-between',
    gap: 16,
  },
  topBar: {
    flexDirection: 'row-reverse',
    alignItems: 'center',
    justifyContent: 'space-between',
    flexWrap: 'wrap',
    gap: 8,
  },
  brand: { flexDirection: 'row-reverse', alignItems: 'center', gap: 6 },
  brandText: { fontSize: 13, fontWeight: '800' },
  controls: { flexDirection: 'row-reverse', alignItems: 'center', gap: 6 },
  themeChip: { paddingHorizontal: 10, paddingVertical: 5, borderRadius: 999, borderWidth: 1 },
  themeChipText: { fontSize: 11, fontWeight: '700' },
  closeBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: 'rgba(255,255,255,0.1)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  clockCard: {
    borderRadius: 32,
    borderWidth: 1,
    padding: 22,
    gap: 14,
  },
  bigClock: {
    fontSize: 64,
    fontWeight: '900',
    textAlign: 'center',
    fontVariant: ['tabular-nums'],
  },
  hijri: {
    fontSize: 13,
    textAlign: 'center',
    fontWeight: '600',
  },
  nextRow: {
    borderTopWidth: 1,
    paddingTop: 14,
    flexDirection: 'row-reverse',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  nextLabel: { fontSize: 11, fontWeight: '700', textAlign: 'right' },
  nextName: { fontSize: 20, fontWeight: '800', textAlign: 'right' },
  countdown: { fontSize: 28, fontWeight: '900', fontVariant: ['tabular-nums'] },
  strip: { flexDirection: 'row-reverse', gap: 6 },
  stripCell: { flex: 1, paddingVertical: 8, borderRadius: 14, borderWidth: 1, alignItems: 'center', gap: 2 },
  stripName: { fontSize: 10, fontWeight: '700' },
  stripTime: { fontSize: 11, fontWeight: '800', fontVariant: ['tabular-nums'] },
  tasbihCard: {
    borderRadius: 32,
    borderWidth: 1,
    padding: 22,
    alignItems: 'center',
    gap: 8,
  },
  tasbihHeader: {
    width: '100%',
    flexDirection: 'row-reverse',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  tasbihLabel: { fontSize: 13, fontWeight: '800' },
  tasbihNum: { fontSize: 52, fontWeight: '900', fontVariant: ['tabular-nums'] },
  tasbihHint: { fontSize: 11.5, textAlign: 'center' },
});
