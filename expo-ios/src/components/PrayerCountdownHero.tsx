import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Svg, { Circle, Defs, LinearGradient, Stop } from 'react-native-svg';
import { formatClock, formatCountdown, getPrayerName } from '@/lib/prayerService';
import { useMishkah } from '@/context/MishkahContext';

const SIZE = 216;
const STROKE = 10;
const RADIUS = (SIZE - STROKE) / 2;
const CIRC = 2 * Math.PI * RADIUS;

export function PrayerCountdownHero() {
  const { schedule, palette, settings } = useMishkah();
  const isAr = settings.locale === 'ar';

  const ratio = Math.min(1, Math.max(0.03, schedule.progressRatio));
  const strokeDashoffset = CIRC * (1 - ratio);

  const nextName = getPrayerName(schedule.nextKey, settings.locale);
  const nextClock = formatClock(schedule.nextTime, settings.location.timeZone);
  const countdown = formatCountdown(schedule.remainingMs);

  return (
    <View style={styles.container}>
      <Svg width={SIZE} height={SIZE} style={styles.svg}>
        <Defs>
          <LinearGradient id="ringGrad" x1="0%" y1="0%" x2="100%" y2="100%">
            <Stop offset="0%" stopColor={palette.accent} />
            <Stop offset="100%" stopColor={palette.emerald} />
          </LinearGradient>
        </Defs>
        <Circle
          cx={SIZE / 2}
          cy={SIZE / 2}
          r={RADIUS}
          stroke="rgba(255,255,255,0.1)"
          strokeWidth={STROKE}
          fill="rgba(4,8,18,0.45)"
        />
        <Circle
          cx={SIZE / 2}
          cy={SIZE / 2}
          r={RADIUS}
          stroke="url(#ringGrad)"
          strokeWidth={STROKE}
          strokeLinecap="round"
          strokeDasharray={`${CIRC} ${CIRC}`}
          strokeDashoffset={strokeDashoffset}
          fill="none"
          transform={`rotate(-90 ${SIZE / 2} ${SIZE / 2})`}
        />
      </Svg>

      <View style={styles.center}>
        <Text style={[styles.label, { color: palette.textMuted }]}>
          {isAr ? 'الصلاة القادمة' : 'Next Prayer'}
        </Text>
        <Text style={[styles.prayerName, { color: palette.accent }]}>{nextName}</Text>
        <Text style={[styles.countdown, { color: palette.emerald }]}>-{countdown}</Text>
        <View style={[styles.timePill, { borderColor: palette.glassBorder }]}>
          <Text style={[styles.clock, { color: palette.textPrimary }]}>{nextClock}</Text>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    width: SIZE,
    height: SIZE,
    alignSelf: 'center',
    alignItems: 'center',
    justifyContent: 'center',
    marginVertical: 6,
  },
  svg: {
    position: 'absolute',
  },
  center: {
    alignItems: 'center',
    gap: 4,
  },
  label: {
    fontSize: 12,
    fontWeight: '600',
  },
  prayerName: {
    fontSize: 28,
    fontWeight: '800',
  },
  countdown: {
    fontSize: 24,
    fontWeight: '800',
    fontVariant: ['tabular-nums'],
  },
  timePill: {
    marginTop: 4,
    paddingHorizontal: 12,
    paddingVertical: 4,
    borderRadius: 999,
    borderWidth: 1,
    backgroundColor: 'rgba(255,255,255,0.06)',
  },
  clock: {
    fontSize: 13,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
  },
});
