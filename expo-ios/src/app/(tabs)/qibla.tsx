import React, { useEffect, useRef, useState } from 'react';
import { Alert, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Magnetometer } from 'expo-sensors';
import Svg, { Circle, Line, Path, Text as SvgText } from 'react-native-svg';
import { Compass, MapPin, RefreshCw, Sparkles } from 'lucide-react-native';
import { useMishkah } from '@/context/MishkahContext';
import { GlassCard } from '@/components/GlassCard';
import { hapticLight, hapticSuccess } from '@/lib/haptics';

const COMPASS_SIZE = 280;
const C = COMPASS_SIZE / 2;

export default function QiblaScreen() {
  const insets = useSafeAreaInsets();
  const { schedule, settings, palette, setLocationGps } = useMishkah();

  const [heading, setHeading] = useState(0);
  const [sensorAvailable, setSensorAvailable] = useState(true);
  const smoothedRef = useRef<number | null>(null);
  const lockedRef = useRef(false);

  useEffect(() => {
    let sub: { remove: () => void } | null = null;
    let active = true;

    (async () => {
      const available = await Magnetometer.isAvailableAsync().catch(() => false);
      if (!active) return;
      setSensorAvailable(available);
      if (!available) return;

      Magnetometer.setUpdateInterval(60);
      sub = Magnetometer.addListener((data) => {
        // Compute compass heading in degrees (0 = North, 90 = East)
        let angle = (Math.atan2(data.y, data.x) * 180) / Math.PI;
        angle = (angle + 360 - 90) % 360;
        const magHeading = (360 - angle) % 360;

        // Low-pass shortest-arc smoothing prevents compass needle jitter
        if (smoothedRef.current === null) {
          smoothedRef.current = magHeading;
        } else {
          let diff = magHeading - smoothedRef.current;
          while (diff > 180) diff -= 360;
          while (diff < -180) diff += 360;
          smoothedRef.current = (smoothedRef.current + diff * 0.18 + 360) % 360;
        }
        setHeading(smoothedRef.current);
      });
    })();

    return () => {
      active = false;
      sub?.remove();
    };
  }, []);

  const qiblaBearing = schedule.qiblaBearing;
  let relativeAngle = qiblaBearing - heading;
  while (relativeAngle > 180) relativeAngle -= 360;
  while (relativeAngle < -180) relativeAngle += 360;
  const isAligned = Math.abs(relativeAngle) <= 5;

  useEffect(() => {
    if (isAligned && !lockedRef.current && sensorAvailable) {
      lockedRef.current = true;
      void hapticSuccess();
    } else if (!isAligned) {
      lockedRef.current = false;
    }
  }, [isAligned, sensorAvailable]);

  const handleRefreshLocation = async () => {
    void hapticLight();
    const res = await setLocationGps();
    Alert.alert(res.ok ? 'تحديث الموقع' : 'تنبيه', res.message);
  };

  return (
    <LinearGradient colors={palette.bgGradient} style={styles.flex}>
      <ScrollView
        contentContainerStyle={[
          styles.content,
          { paddingTop: insets.top + 12, paddingBottom: insets.bottom + 108 },
        ]}
      >
        <Text style={[styles.title, { color: palette.textPrimary }]}>بوصلة القبلة</Text>
        <Text style={[styles.sub, { color: palette.textMuted }]}>
          اتجاه الكعبة المشرفة بالبوصلة الحية والاهتزاز المغناطيسي Taptic
        </Text>

        {/* Compass Dial */}
        <View style={[styles.dialWrap, isAligned && styles.dialAligned]}>
          <Svg width={COMPASS_SIZE} height={COMPASS_SIZE}>
            <Circle
              cx={C}
              cy={C}
              r={C - 12}
              stroke={isAligned ? '#34d399' : 'rgba(255,255,255,0.2)'}
              strokeWidth={isAligned ? 4 : 2}
              fill="rgba(4,8,18,0.62)"
            />
            <Circle
              cx={C}
              cy={C}
              r={C - 34}
              stroke="rgba(253,230,138,0.16)"
              strokeWidth={1}
              fill="none"
            />
            {/* Rotating Cardinal Ring */}
            <SvgText
              x={C}
              y={32}
              fill="#fde68a"
              fontSize="14"
              fontWeight="800"
              textAnchor="middle"
              transform={`rotate(${-heading} ${C} ${C})`}
            >
              N
            </SvgText>
            <SvgText
              x={COMPASS_SIZE - 26}
              y={C + 5}
              fill="#94a3b8"
              fontSize="12"
              fontWeight="700"
              textAnchor="middle"
              transform={`rotate(${-heading} ${C} ${C})`}
            >
              E
            </SvgText>
            <SvgText
              x={C}
              y={COMPASS_SIZE - 22}
              fill="#94a3b8"
              fontSize="12"
              fontWeight="700"
              textAnchor="middle"
              transform={`rotate(${-heading} ${C} ${C})`}
            >
              S
            </SvgText>
            <SvgText
              x={26}
              y={C + 5}
              fill="#94a3b8"
              fontSize="12"
              fontWeight="700"
              textAnchor="middle"
              transform={`rotate(${-heading} ${C} ${C})`}
            >
              W
            </SvgText>

            {/* Rotating Qibla Pointer Arrow */}
            <Path
              d={`M ${C} ${42} L ${C - 13} ${C - 10} L ${C} ${C - 26} L ${C + 13} ${C - 10} Z`}
              fill={isAligned ? '#34d399' : '#fde68a'}
              transform={`rotate(${relativeAngle} ${C} ${C})`}
            />
            <Line
              x1={C}
              y1={C}
              x2={C}
              y2={52}
              stroke={isAligned ? '#34d399' : '#fde68a'}
              strokeWidth={3}
              strokeLinecap="round"
              transform={`rotate(${relativeAngle} ${C} ${C})`}
            />
            <Circle cx={C} cy={C} r={8} fill="#fde68a" />
          </Svg>
        </View>

        <View style={[styles.statusPill, isAligned && styles.statusAligned]}>
          {isAligned ? <Sparkles size={16} color="#05070e" /> : <Compass size={16} color="#fde68a" />}
          <Text style={[styles.statusText, isAligned && { color: '#05070e' }]}>
            {!sensorAvailable
              ? `زاوية القبلة: ${qiblaBearing.toFixed(1)}° (لا يوجد مستشعر مغناطيسي)`
              : isAligned
                ? 'أنت متجه مباشرة نحو الكعبة المشرفة ✓'
                : relativeAngle > 0
                  ? `استدر يمينًا بمقدار ${Math.round(Math.abs(relativeAngle))}°`
                  : `استدر يسارًا بمقدار ${Math.round(Math.abs(relativeAngle))}°`}
          </Text>
        </View>

        {/* Telemetry Cards */}
        <View style={styles.row}>
          <GlassCard style={styles.half} borderColor={palette.glassBorder} tintColor={palette.glassBg}>
            <Text style={styles.cardLbl}>زاوية القبلة</Text>
            <Text style={styles.cardVal}>{qiblaBearing.toFixed(1)}°</Text>
            <Text style={styles.cardSub}>من الشمال الجغرافي</Text>
          </GlassCard>
          <GlassCard style={styles.half} borderColor={palette.glassBorder} tintColor={palette.glassBg}>
            <Text style={styles.cardLbl}>المسافة للكعبة</Text>
            <Text style={styles.cardVal}>{schedule.kaabaDistanceKm.toLocaleString()} كم</Text>
            <Text style={styles.cardSub}>{settings.location.cityAr}</Text>
          </GlassCard>
        </View>

        <Pressable onPress={() => void handleRefreshLocation()} style={styles.gpsBtn}>
          <MapPin size={16} color="#05070e" />
          <Text style={styles.gpsText}>تحديث الموقع الجغرافي GPS</Text>
          <RefreshCw size={14} color="#05070e" />
        </Pressable>

        <GlassCard borderColor="rgba(255,255,255,0.12)" tintColor="rgba(255,255,255,0.03)">
          <Text style={styles.tipTitle}>💡 نصيحة لدقة أعلى على iPhone</Text>
          <Text style={styles.tipBody}>
            حرّك الآيفون بشكل رقم ٨ (∞) لمعايرة البوصلة المغناطيسية، وأبعده عن حافظات MagSafe المعدنية أثناء القياس.
          </Text>
        </GlassCard>
      </ScrollView>
    </LinearGradient>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  content: { paddingHorizontal: 16, gap: 16, alignItems: 'center' },
  title: { fontSize: 26, fontWeight: '900', alignSelf: 'stretch', textAlign: 'right' },
  sub: { fontSize: 12.5, alignSelf: 'stretch', textAlign: 'right', marginTop: -10 },
  dialWrap: {
    width: COMPASS_SIZE,
    height: COMPASS_SIZE,
    borderRadius: COMPASS_SIZE / 2,
    alignItems: 'center',
    justifyContent: 'center',
    marginVertical: 8,
  },
  dialAligned: {
    shadowColor: '#34d399',
    shadowOpacity: 0.45,
    shadowRadius: 28,
    shadowOffset: { width: 0, height: 0 },
  },
  statusPill: {
    flexDirection: 'row-reverse',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 18,
    paddingVertical: 10,
    borderRadius: 999,
    backgroundColor: 'rgba(253,230,138,0.14)',
    borderWidth: 1,
    borderColor: 'rgba(253,230,138,0.35)',
  },
  statusAligned: {
    backgroundColor: '#34d399',
    borderColor: '#6ee7b7',
  },
  statusText: { color: '#fef3c7', fontSize: 13.5, fontWeight: '800' },
  row: { flexDirection: 'row-reverse', gap: 10, width: '100%' },
  half: { flex: 1, alignItems: 'center', gap: 4 },
  cardLbl: { color: '#94a3b8', fontSize: 11.5, fontWeight: '700' },
  cardVal: { color: '#fde68a', fontSize: 22, fontWeight: '900', fontVariant: ['tabular-nums'] },
  cardSub: { color: '#cbd5e1', fontSize: 11 },
  gpsBtn: {
    flexDirection: 'row-reverse',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    width: '100%',
    paddingVertical: 14,
    borderRadius: 18,
    backgroundColor: '#fde68a',
  },
  gpsText: { color: '#05070e', fontSize: 14, fontWeight: '800' },
  tipTitle: { color: '#fde68a', fontSize: 13, fontWeight: '800', textAlign: 'right', marginBottom: 4 },
  tipBody: { color: '#cbd5e1', fontSize: 12.5, textAlign: 'right', lineHeight: 20 },
});
