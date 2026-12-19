import React, { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { BellOff, CheckCircle2, MoonStar, Sparkles } from 'lucide-react-native';
import { GlassView } from 'expo-glass-effect';
import { formatCountdown, getPrayerName } from '@/lib/prayerService';
import { useMishkah } from '@/context/MishkahContext';
import type { FivePrayerKey } from '@/lib/storage';
import { hapticLight } from '@/lib/haptics';
import { checkOfficialLiquidGlass, GlassPillContainer } from '@/components/GlassCard';

export function FloatingIslandBanner() {
  const {
    schedule,
    settings,
    tasbihCount,
    todayLog,
    mosqueQuietActive,
    incrementTasbih,
    togglePrayerLogged,
    toggleMosqueQuiet,
    setStandbyOpen,
  } = useMishkah();
  const [expanded, setExpanded] = useState(false);

  const trackableKey: FivePrayerKey =
    schedule.phase === 'fajr' ||
    schedule.phase === 'dhuhr' ||
    schedule.phase === 'asr' ||
    schedule.phase === 'maghrib' ||
    schedule.phase === 'isha'
      ? schedule.phase
      : 'isha';
  const logged = Boolean(todayLog[trackableKey]);
  const useNativeGlass = checkOfficialLiquidGlass();

  const innerContent = (
    <>
      <Pressable
        onPress={() => {
          void hapticLight();
          setExpanded((v) => !v);
        }}
        style={styles.compactRow}
      >
        <View style={styles.leading}>
          <MoonStar size={14} color="#fde68a" />
          <Text style={styles.title} numberOfLines={1}>
            {getPrayerName(schedule.nextKey, settings.locale)} · {settings.location.cityAr}
          </Text>
          {mosqueQuietActive && <BellOff size={12} color="#fbbf24" />}
        </View>
        <Text style={styles.timer}>-{formatCountdown(schedule.remainingMs)}</Text>
      </Pressable>

      {expanded && (
        <GlassPillContainer spacing={6} style={styles.actionsRow}>
          <Pressable onPress={incrementTasbih} style={[styles.pill, styles.pillGold]}>
            <Sparkles size={13} color="#fde68a" />
            <Text style={styles.pillText}>سبّح ({tasbihCount})</Text>
          </Pressable>

          <Pressable
            onPress={() => void togglePrayerLogged(trackableKey)}
            style={[styles.pill, logged ? styles.pillEmeraldActive : styles.pillNeutral]}
          >
            <CheckCircle2 size={13} color="#6ee7b7" />
            <Text style={styles.pillText}>
              {logged ? 'مسجّلة ✓' : `صليتُ ${getPrayerName(trackableKey, 'ar')}`}
            </Text>
          </Pressable>

          <Pressable
            onPress={() => void toggleMosqueQuiet()}
            style={[styles.pill, mosqueQuietActive ? styles.pillGold : styles.pillNeutral]}
          >
            <BellOff size={13} color="#fde68a" />
            <Text style={styles.pillText}>{mosqueQuietActive ? 'صامت' : 'المسجد'}</Text>
          </Pressable>

          <Pressable
            onPress={() => {
              setExpanded(false);
              setStandbyOpen(true);
            }}
            style={[styles.pill, styles.pillRed]}
          >
            <Text style={[styles.pillText, { color: '#ff8a80' }]}>StandBy</Text>
          </Pressable>
        </GlassPillContainer>
      )}
    </>
  );

  if (useNativeGlass) {
    return (
      <GlassView
        glassEffectStyle="regular"
        isInteractive
        tintColor="rgba(5, 8, 18, 0.56)"
        style={[styles.island, styles.nativeIsland, expanded && styles.islandExpanded]}
      >
        {innerContent}
      </GlassView>
    );
  }

  return (
    <View style={[styles.island, expanded && styles.islandExpanded]}>
      {innerContent}
    </View>
  );
}

const styles = StyleSheet.create({
  island: {
    alignSelf: 'center',
    width: '94%',
    backgroundColor: 'rgba(6, 10, 22, 0.78)',
    borderRadius: 999,
    borderWidth: 0.75,
    borderColor: 'rgba(255,255,255,0.24)',
    overflow: 'hidden',
    shadowColor: '#000',
    shadowOpacity: 0.55,
    shadowRadius: 18,
    shadowOffset: { width: 0, height: 8 },
  },
  nativeIsland: {
    backgroundColor: 'transparent',
  },
  islandExpanded: {
    borderRadius: 28,
    borderColor: 'rgba(253,230,138,0.42)',
  },
  compactRow: {
    flexDirection: 'row-reverse',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 11,
    gap: 10,
  },
  leading: {
    flexDirection: 'row-reverse',
    alignItems: 'center',
    gap: 6,
    flex: 1,
  },
  title: {
    color: '#fff',
    fontSize: 12.5,
    fontWeight: '700',
    flexShrink: 1,
  },
  timer: {
    color: '#6ee7b7',
    fontSize: 12.5,
    fontWeight: '800',
    fontVariant: ['tabular-nums'],
  },
  actionsRow: {
    flexDirection: 'row-reverse',
    flexWrap: 'wrap',
    gap: 6,
    paddingHorizontal: 12,
    paddingBottom: 12,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: 'rgba(255,255,255,0.14)',
    paddingTop: 10,
  },
  pill: {
    flexDirection: 'row-reverse',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 999,
    borderWidth: 0.75,
  },
  pillGold: {
    backgroundColor: 'rgba(253,230,138,0.16)',
    borderColor: 'rgba(253,230,138,0.38)',
  },
  pillEmeraldActive: {
    backgroundColor: 'rgba(52,211,153,0.24)',
    borderColor: 'rgba(110,231,183,0.52)',
  },
  pillNeutral: {
    backgroundColor: 'rgba(255,255,255,0.09)',
    borderColor: 'rgba(255,255,255,0.18)',
  },
  pillRed: {
    backgroundColor: 'rgba(255,69,58,0.18)',
    borderColor: 'rgba(255,69,58,0.44)',
  },
  pillText: {
    color: '#fff',
    fontSize: 11,
    fontWeight: '700',
  },
});
