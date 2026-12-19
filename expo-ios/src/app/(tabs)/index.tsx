import React, { useState } from 'react';
import {
  Alert,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import {
  BellOff,
  BookOpen,
  CalendarPlus,
  CheckCircle2,
  Circle,
  Compass,
  MapPin,
  Moon,
  MoonStar,
  Sparkles,
  Sun,
} from 'lucide-react-native';
import { useMishkah } from '@/context/MishkahContext';
import { GlassCard, GlassPillContainer } from '@/components/GlassCard';
import { FloatingIslandBanner } from '@/components/FloatingIslandBanner';
import { PrayerCountdownHero } from '@/components/PrayerCountdownHero';
import {
  formatClock,
  formatCountdown,
  formatHijri,
  getPrayerName,
  type PrayerKey,
} from '@/lib/prayerService';
import type { FivePrayerKey } from '@/lib/storage';
import { syncPrayersToAppleCalendar } from '@/lib/calendarSync';
import { hapticLight, hapticSuccess } from '@/lib/haptics';

const PRAYER_LIST: PrayerKey[] = ['fajr', 'sunrise', 'dhuhr', 'asr', 'maghrib', 'isha'];

export default function HomeScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const {
    settings,
    schedule,
    palette,
    todayLog,
    khatmah,
    dailyTasbih,
    mosqueQuietActive,
    togglePrayerLogged,
    toggleMosqueQuiet,
    setStandbyOpen,
    setLocationGps,
  } = useMishkah();

  const [syncingCal, setSyncingCal] = useState(false);

  const handleQuickCalendarSync = async () => {
    setSyncingCal(true);
    void hapticLight();
    const res = await syncPrayersToAppleCalendar(settings, 14);
    setSyncingCal(false);
    Alert.alert(res.ok ? 'تمت المزامنة' : 'تنبيه', res.message);
  };

  const handleGpsRefresh = async () => {
    void hapticLight();
    const res = await setLocationGps();
    if (res.ok) void hapticSuccess();
    Alert.alert(res.ok ? 'تحديث الموقع' : 'تعذر تحديد الموقع', res.message);
  };

  const completedCount = (['fajr', 'dhuhr', 'asr', 'maghrib', 'isha'] as FivePrayerKey[]).filter(
    (k) => Boolean(todayLog[k])
  ).length;
  const khatmahPct = Math.min(100, Math.round((khatmah.pageNumber / 604) * 100));

  return (
    <LinearGradient colors={palette.bgGradient} style={styles.flex}>
      <ScrollView
        contentContainerStyle={[
          styles.content,
          { paddingTop: insets.top + 10, paddingBottom: insets.bottom + 108 },
        ]}
        showsVerticalScrollIndicator={false}
      >
        <FloatingIslandBanner />

        {/* Header Row: City + Hijri + Phase */}
        <View style={styles.headerRow}>
          <Pressable onPress={() => void handleGpsRefresh()} style={styles.cityChip}>
            <MapPin size={14} color={palette.accent} />
            <Text style={[styles.cityText, { color: palette.textPrimary }]}>
              {settings.location.cityAr}
            </Text>
          </Pressable>
          <Text style={[styles.hijriText, { color: palette.textSecondary }]}>
            {formatHijri(schedule.hijri, settings.locale)}
          </Text>
        </View>

        <Text style={[styles.phaseTag, { color: palette.accent }]}>{palette.labelAr}</Text>

        {/* Hero Circular Ring Countdown */}
        <PrayerCountdownHero />

        {/* Occasion / Ramadan Banner */}
        {(schedule.ramadan.active || schedule.occasionBadgeAr) && (
          <GlassCard
            borderColor={palette.glassBorder}
            tintColor={palette.accentSoft}
            contentStyle={styles.occasionBody}
          >
            <Sparkles size={16} color={palette.accent} />
            <Text style={[styles.occasionText, { color: palette.textPrimary }]}>
              {schedule.ramadan.active
                ? `${schedule.ramadan.isFastingWindow ? 'المتبقي على الإفطار' : 'المتبقي على الإمساك'}: ${formatCountdown(
                    schedule.ramadan.targetTime.getTime() - schedule.now.getTime()
                  )}`
                : schedule.occasionBadgeAr}
            </Text>
          </GlassCard>
        )}

        {/* Quick Native Action Grid with Official Liquid Glass Merging */}
        <GlassPillContainer spacing={8} style={styles.quickGrid}>
          <Pressable
            onPress={() => {
              void hapticLight();
              setStandbyOpen(true);
            }}
            style={styles.quickBtn}
          >
            <GlassCard interactive glassStyle="clear" contentStyle={styles.quickInner} borderColor="rgba(255,69,58,0.38)" borderRadius={20}>
              <MoonStar size={20} color="#ff6961" />
              <Text style={styles.quickLabel}>StandBy</Text>
            </GlassCard>
          </Pressable>

          <Pressable
            onPress={() => void toggleMosqueQuiet()}
            style={styles.quickBtn}
          >
            <GlassCard
              interactive
              glassStyle="clear"
              borderRadius={20}
              contentStyle={styles.quickInner}
              borderColor={mosqueQuietActive ? 'rgba(253,230,138,0.58)' : palette.glassBorder}
              tintColor={mosqueQuietActive ? 'rgba(253,230,138,0.22)' : palette.glassBg}
            >
              <BellOff size={20} color={mosqueQuietActive ? '#fde68a' : '#cbd5e1'} />
              <Text style={styles.quickLabel}>{mosqueQuietActive ? 'صامت ●' : 'المسجد'}</Text>
            </GlassCard>
          </Pressable>

          <Pressable
            onPress={() => router.push('/(tabs)/qibla')}
            style={styles.quickBtn}
          >
            <GlassCard interactive glassStyle="clear" contentStyle={styles.quickInner} borderColor={palette.glassBorder} borderRadius={20}>
              <Compass size={20} color="#6ee7b7" />
              <Text style={styles.quickLabel}>القبلة</Text>
            </GlassCard>
          </Pressable>

          <Pressable
            onPress={() => void handleQuickCalendarSync()}
            disabled={syncingCal}
            style={styles.quickBtn}
          >
            <GlassCard interactive glassStyle="clear" contentStyle={styles.quickInner} borderColor={palette.glassBorder} borderRadius={20}>
              <CalendarPlus size={20} color="#93c5fd" />
              <Text style={styles.quickLabel}>{syncingCal ? '...' : 'التقويم'}</Text>
            </GlassCard>
          </Pressable>
        </GlassPillContainer>

        {/* Daily 5+1 Prayers Schedule & Check-in Tracker */}
        <GlassCard borderColor={palette.glassBorder} tintColor={palette.glassBg}>
          <View style={styles.sectionHeader}>
            <Text style={[styles.sectionTitle, { color: palette.textPrimary }]}>مواقيت اليوم</Text>
            <Text style={[styles.sectionBadge, { color: palette.emerald }]}>
              {completedCount}/5 مسجّلة
            </Text>
          </View>

          <View style={styles.prayerRows}>
            {PRAYER_LIST.map((pk) => {
              const isNext = schedule.nextKey === pk;
              const isTrackable = pk !== 'sunrise';
              const isLogged = isTrackable && Boolean(todayLog[pk as FivePrayerKey]);
              const timeStr = formatClock(schedule.prayers[pk], settings.location.timeZone);
              return (
                <Pressable
                  key={pk}
                  onPress={() => {
                    if (isTrackable) void togglePrayerLogged(pk as FivePrayerKey);
                  }}
                  style={[
                    styles.prayerRow,
                    isNext && {
                      backgroundColor: palette.accentSoft,
                      borderColor: palette.accent,
                    },
                  ]}
                >
                  <View style={styles.prayerRight}>
                    {isTrackable ? (
                      isLogged ? (
                        <CheckCircle2 size={18} color={palette.emerald} />
                      ) : (
                        <Circle size={18} color="rgba(255,255,255,0.28)" />
                      )
                    ) : (
                      <Sun size={18} color="#fbbf24" />
                    )}
                    <Text
                      style={[
                        styles.prayerName,
                        { color: isNext ? palette.accent : palette.textPrimary },
                      ]}
                    >
                      {getPrayerName(pk, settings.locale)}
                    </Text>
                    {isNext && <Text style={styles.nextTag}>القادمة</Text>}
                  </View>
                  <Text
                    style={[
                      styles.prayerTime,
                      { color: isNext ? palette.emerald : palette.textSecondary },
                    ]}
                  >
                    {timeStr}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </GlassCard>

        {/* Night Qiyam & Moon Phase Card */}
        <View style={styles.dualRow}>
          <GlassCard style={styles.halfCard} borderColor={palette.glassBorder} tintColor={palette.glassBg}>
            <Moon size={18} color={palette.accent} />
            <Text style={[styles.miniTitle, { color: palette.textMuted }]}>الثلث الأخير</Text>
            <Text style={[styles.miniValue, { color: palette.textPrimary }]}>
              {formatClock(schedule.sunnah.lastThirdOfTheNight, settings.location.timeZone)}
            </Text>
            <Text style={[styles.miniSub, { color: palette.textMuted }]}>
              منتصف الليل: {formatClock(schedule.sunnah.middleOfTheNight, settings.location.timeZone)}
            </Text>
          </GlassCard>

          <GlassCard style={styles.halfCard} borderColor={palette.glassBorder} tintColor={palette.glassBg}>
            <Sparkles size={18} color="#93c5fd" />
            <Text style={[styles.miniTitle, { color: palette.textMuted }]}>طور القمر</Text>
            <Text style={[styles.miniValue, { color: palette.textPrimary }]}>
              {schedule.moon.phaseNameAr}
            </Text>
            <Text style={[styles.miniSub, { color: palette.emerald }]}>
              إضاءة {schedule.moon.illuminationPct}% · عمر {schedule.moon.lunarAgeDays}ي
            </Text>
          </GlassCard>
        </View>

        {/* Khatmah & Daily Dhikr Progress */}
        <View style={styles.dualRow}>
          <Pressable
            style={styles.halfCard}
            onPress={() =>
              router.push({
                pathname: '/modals/surah-reader',
                params: { surahId: String(khatmah.surahId) },
              })
            }
          >
            <GlassCard borderColor={palette.glassBorder} tintColor={palette.glassBg}>
              <BookOpen size={18} color={palette.accent} />
              <Text style={[styles.miniTitle, { color: palette.textMuted }]}>ختمة المصحف</Text>
              <Text style={[styles.miniValue, { color: palette.textPrimary }]}>
                صفحة {khatmah.pageNumber} / 604
              </Text>
              <Text style={[styles.miniSub, { color: palette.emerald }]}>{khatmahPct}% مكتمل · أكمل ←</Text>
            </GlassCard>
          </Pressable>

          <Pressable style={styles.halfCard} onPress={() => router.push('/(tabs)/athkar')}>
            <GlassCard borderColor={palette.glassBorder} tintColor={palette.glassBg}>
              <Sparkles size={18} color={palette.emerald} />
              <Text style={[styles.miniTitle, { color: palette.textMuted }]}>تسبيح اليوم</Text>
              <Text style={[styles.miniValue, { color: palette.textPrimary }]}>{dailyTasbih}</Text>
              <Text style={[styles.miniSub, { color: palette.textMuted }]}>
                الهدف: {settings.tasbihTotalGoal} تسبيحة
              </Text>
            </GlassCard>
          </Pressable>
        </View>
      </ScrollView>
    </LinearGradient>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  content: { paddingHorizontal: 16, gap: 14 },
  headerRow: {
    flexDirection: 'row-reverse',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 4,
  },
  cityChip: {
    flexDirection: 'row-reverse',
    alignItems: 'center',
    gap: 5,
    backgroundColor: 'rgba(255,255,255,0.08)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.14)',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 999,
  },
  cityText: { fontSize: 13, fontWeight: '700' },
  hijriText: { fontSize: 12.5, fontWeight: '600' },
  phaseTag: { textAlign: 'center', fontSize: 12, fontWeight: '700', opacity: 0.9 },
  occasionBody: { flexDirection: 'row-reverse', alignItems: 'center', gap: 8, paddingVertical: 12 },
  occasionText: { fontSize: 13, fontWeight: '700', flexShrink: 1, textAlign: 'right' },
  quickGrid: { flexDirection: 'row-reverse', gap: 8 },
  quickBtn: { flex: 1 },
  quickInner: { paddingVertical: 12, paddingHorizontal: 6, alignItems: 'center', gap: 6 },
  quickLabel: { color: '#f8fafc', fontSize: 11.5, fontWeight: '700' },
  sectionHeader: {
    flexDirection: 'row-reverse',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  sectionTitle: { fontSize: 17, fontWeight: '800' },
  sectionBadge: { fontSize: 12, fontWeight: '700' },
  prayerRows: { gap: 8 },
  prayerRow: {
    flexDirection: 'row-reverse',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.08)',
    backgroundColor: 'rgba(255,255,255,0.03)',
  },
  prayerRight: { flexDirection: 'row-reverse', alignItems: 'center', gap: 10 },
  prayerName: { fontSize: 15.5, fontWeight: '700' },
  nextTag: {
    fontSize: 10,
    fontWeight: '800',
    color: '#05070e',
    backgroundColor: '#fde68a',
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 999,
    overflow: 'hidden',
  },
  prayerTime: { fontSize: 16, fontWeight: '800', fontVariant: ['tabular-nums'] },
  dualRow: { flexDirection: 'row-reverse', gap: 10 },
  halfCard: { flex: 1, gap: 4 },
  miniTitle: { fontSize: 11.5, fontWeight: '600', textAlign: 'right', marginTop: 4 },
  miniValue: { fontSize: 17, fontWeight: '800', textAlign: 'right', fontVariant: ['tabular-nums'] },
  miniSub: { fontSize: 11, textAlign: 'right' },
});
