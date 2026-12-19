import React, { useMemo, useState } from 'react';
import {
  Alert,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  Share,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  View,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as AppleAuthentication from 'expo-apple-authentication';
import * as FileSystem from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import {
  Bell,
  Calculator,
  CalendarDays,
  CalendarPlus,
  Download,
  History,
  MapPin,
  MoonStar,
  ShieldCheck,
  Sliders,
  X,
} from 'lucide-react-native';
import { useMishkah } from '@/context/MishkahContext';
import { GlassCard } from '@/components/GlassCard';
import { WORLD_CITIES } from '@/data/cities';
import { SEERAH_MILESTONES } from '@/data/seerahData';
import {
  CALCULATION_METHODS,
  formatClock,
  generateMonthlyTimetable,
} from '@/lib/prayerService';
import { calculateZakat } from '@/lib/zakatMirath';
import { syncPrayersToAppleCalendar } from '@/lib/calendarSync';
import { exportFullBackupJson } from '@/lib/storage';
import { hapticLight, hapticSuccess } from '@/lib/haptics';

type ToolSheet = null | 'cities' | 'methods' | 'zakat' | 'timetable' | 'seerah';

export default function ToolsScreen() {
  const insets = useSafeAreaInsets();
  const {
    settings,
    palette,
    appleUser,
    updateSettings,
    setLocationPreset,
    setLocationGps,
    setStandbyOpen,
    setAppleUserInfo,
    rescheduleAllNotifications,
  } = useMishkah();

  const [sheet, setSheet] = useState<ToolSheet>(null);
  const [cityFilter, setCityFilter] = useState('');

  // Zakat state
  const [cash, setCash] = useState('0');
  const [goldG, setGoldG] = useState('0');
  const [goldPrice, setGoldPrice] = useState('85');
  const [debts, setDebts] = useState('0');

  const zakatRes = useMemo(
    () =>
      calculateZakat({
        cash: Number(cash) || 0,
        goldGrams: Number(goldG) || 0,
        silverGrams: 0,
        goldPricePerGram: Number(goldPrice) || 85,
        silverPricePerGram: 1.1,
        investments: 0,
        businessInventory: 0,
        debts: Number(debts) || 0,
        nisabBasis: 'gold',
      }),
    [cash, goldG, goldPrice, debts]
  );

  const monthlyRows = useMemo(
    () =>
      generateMonthlyTimetable({
        latitude: settings.location.latitude,
        longitude: settings.location.longitude,
        method: settings.method,
        madhab: settings.madhab,
        highLatitudeRule: settings.highLatitudeRule,
        adjustments: settings.adjustments,
        hijriOffsetDays: settings.hijriOffsetDays,
        days: 30,
      }),
    [settings]
  );

  const handleReschedule = async () => {
    void hapticLight();
    const count = await rescheduleAllNotifications();
    void hapticSuccess();
    Alert.alert('تنبيهات iOS', `تمت جدولة ${count} تنبيهاً دقيقًا (Time-Sensitive) ✓`);
  };

  const handleExportBackup = async () => {
    try {
      const json = await exportFullBackupJson();
      const fileUri = `${FileSystem.documentDirectory ?? ''}mishkah-ios-backup.json`;
      if (fileUri && (await Sharing.isAvailableAsync())) {
        await FileSystem.writeAsStringAsync(fileUri, json);
        await Sharing.shareAsync(fileUri, { mimeType: 'application/json' });
      } else {
        await Share.share({ message: json });
      }
    } catch {
      Alert.alert('خطأ', 'تعذر تصدير النسخة الاحتياطية.');
    }
  };

  const handleAppleSignIn = async () => {
    try {
      const cred = await AppleAuthentication.signInAsync({
        requestedScopes: [
          AppleAuthentication.AppleAuthenticationScope.FULL_NAME,
          AppleAuthentication.AppleAuthenticationScope.EMAIL,
        ],
      });
      const fullName = [cred.fullName?.givenName, cred.fullName?.familyName].filter(Boolean).join(' ') || null;
      await setAppleUserInfo({
        userId: cred.user,
        email: cred.email ?? null,
        fullName,
      });
      void hapticSuccess();
      Alert.alert('أهلاً بك', 'تم تسجيل الدخول عبر Apple بنجاح ✓');
    } catch (err) {
      if ((err as { code?: string })?.code !== 'ERR_REQUEST_CANCELED') {
        Alert.alert('تنبيه', 'تسجيل الدخول بـ Apple متاح على أجهزة iOS الفعلية.');
      }
    }
  };

  const filteredCities = WORLD_CITIES.filter(
    (c) =>
      !cityFilter.trim() ||
      c.cityAr.includes(cityFilter.trim()) ||
      c.cityEn.toLowerCase().includes(cityFilter.trim().toLowerCase()) ||
      c.countryAr.includes(cityFilter.trim())
  );

  const curMethodLabel =
    CALCULATION_METHODS.find((m) => m.id === settings.method)?.labelAr ?? settings.method;

  return (
    <LinearGradient colors={palette.bgGradient} style={styles.flex}>
      <ScrollView
        contentContainerStyle={[
          styles.content,
          { paddingTop: insets.top + 12, paddingBottom: insets.bottom + 108 },
        ]}
        showsVerticalScrollIndicator={false}
      >
        <Text style={[styles.title, { color: palette.textPrimary }]}>الأدوات وإعدادات iOS</Text>

        {/* Feature Tiles */}
        <View style={styles.grid}>
          <Pressable style={styles.tile} onPress={() => setSheet('zakat')}>
            <GlassCard borderColor={palette.glassBorder} tintColor={palette.glassBg}>
              <Calculator size={20} color="#fde68a" />
              <Text style={styles.tileTitle}>حاسبة الزكاة</Text>
              <Text style={styles.tileSub}>النصاب والديون بدقة</Text>
            </GlassCard>
          </Pressable>
          <Pressable style={styles.tile} onPress={() => setSheet('timetable')}>
            <GlassCard borderColor={palette.glassBorder} tintColor={palette.glassBg}>
              <CalendarDays size={20} color="#6ee7b7" />
              <Text style={styles.tileTitle}>إمساكية ٣٠ يومًا</Text>
              <Text style={styles.tileSub}>جدول الصلاة الشهري</Text>
            </GlassCard>
          </Pressable>
          <Pressable style={styles.tile} onPress={() => setSheet('seerah')}>
            <GlassCard borderColor={palette.glassBorder} tintColor={palette.glassBg}>
              <History size={20} color="#93c5fd" />
              <Text style={styles.tileTitle}>السيرة النبوية</Text>
              <Text style={styles.tileSub}>محطات مضيئة</Text>
            </GlassCard>
          </Pressable>
          <Pressable style={styles.tile} onPress={() => setStandbyOpen(true)}>
            <GlassCard borderColor="rgba(255,69,58,0.35)" tintColor="rgba(255,69,58,0.08)">
              <MoonStar size={20} color="#ff6961" />
              <Text style={styles.tileTitle}>وضع StandBy</Text>
              <Text style={styles.tileSub}>ساعة ليلية حمراء</Text>
            </GlassCard>
          </Pressable>
        </View>

        {/* Location & Astronomy Settings */}
        <GlassCard borderColor={palette.glassBorder} tintColor={palette.glassBg}>
          <Text style={styles.sectionTitle}>الموقع والحساب الفلكي</Text>

          <Pressable onPress={() => setSheet('cities')} style={styles.settingRow}>
            <View style={styles.rowRight}>
              <MapPin size={17} color="#fde68a" />
              <Text style={styles.rowLabel}>المدينة الحالية</Text>
            </View>
            <Text style={styles.rowVal}>{settings.location.cityAr} ←</Text>
          </Pressable>

          <Pressable onPress={() => setSheet('methods')} style={styles.settingRow}>
            <View style={styles.rowRight}>
              <Sliders size={17} color="#6ee7b7" />
              <Text style={styles.rowLabel}>طريقة الحساب</Text>
            </View>
            <Text style={[styles.rowVal, { maxWidth: 160 }]} numberOfLines={1}>
              {curMethodLabel}
            </Text>
          </Pressable>

          <View style={styles.settingRow}>
            <Text style={styles.rowLabel}>المذهب الفقهي (العصر)</Text>
            <View style={styles.miniSeg}>
              {(['shafi', 'hanafi'] as const).map((m) => (
                <Pressable
                  key={m}
                  onPress={() => void updateSettings({ madhab: m })}
                  style={[styles.miniBtn, settings.madhab === m && styles.miniBtnActive]}
                >
                  <Text style={[styles.miniBtnText, settings.madhab === m && { color: '#05070e' }]}>
                    {m === 'shafi' ? 'الجمهور' : 'حنفي'}
                  </Text>
                </Pressable>
              ))}
            </View>
          </View>

          <View style={styles.settingRow}>
            <Text style={styles.rowLabel}>تصحيح الهجري ({settings.hijriOffsetDays} يوم)</Text>
            <View style={styles.miniSeg}>
              {[-2, -1, 0, 1, 2].map((off) => (
                <Pressable
                  key={off}
                  onPress={() => void updateSettings({ hijriOffsetDays: off })}
                  style={[styles.miniBtn, settings.hijriOffsetDays === off && styles.miniBtnActive]}
                >
                  <Text style={[styles.miniBtnText, settings.hijriOffsetDays === off && { color: '#05070e' }]}>
                    {off > 0 ? `+${off}` : off}
                  </Text>
                </Pressable>
              ))}
            </View>
          </View>
        </GlassCard>

        {/* Native iOS Notifications & Apple Calendar */}
        <GlassCard borderColor={palette.glassBorder} tintColor={palette.glassBg}>
          <Text style={styles.sectionTitle}>إشعارات وتقويم iOS</Text>

          <View style={styles.settingRow}>
            <View style={styles.rowRight}>
              <Bell size={17} color="#fde68a" />
              <Text style={styles.rowLabel}>تنبيهات الصلاة (Time-Sensitive)</Text>
            </View>
            <Switch
              value={settings.notificationsEnabled}
              onValueChange={(v) => void updateSettings({ notificationsEnabled: v })}
              trackColor={{ false: '#334155', true: '#34d399' }}
            />
          </View>

          <View style={styles.settingRow}>
            <Text style={styles.rowLabel}>تذكير الثلث الأخير (قيام الليل)</Text>
            <Switch
              value={settings.notifyLastThird}
              onValueChange={(v) => void updateSettings({ notifyLastThird: v })}
              trackColor={{ false: '#334155', true: '#34d399' }}
            />
          </View>

          <View style={styles.settingRow}>
            <Text style={styles.rowLabel}>سورة الكهف يوم الجمعة</Text>
            <Switch
              value={settings.notifyFridayKahf}
              onValueChange={(v) => void updateSettings({ notifyFridayKahf: v })}
              trackColor={{ false: '#334155', true: '#34d399' }}
            />
          </View>

          <View style={styles.btnPair}>
            <Pressable onPress={() => void handleReschedule()} style={styles.actionBtn}>
              <Bell size={15} color="#05070e" />
              <Text style={styles.actionBtnText}>إعادة جدولة التنبيهات</Text>
            </Pressable>
            <Pressable
              onPress={async () => {
                const res = await syncPrayersToAppleCalendar(settings, 14);
                Alert.alert(res.ok ? 'تقويم آبل' : 'تنبيه', res.message);
              }}
              style={[styles.actionBtn, styles.actionBtnSecondary]}
            >
              <CalendarPlus size={15} color="#fde68a" />
              <Text style={[styles.actionBtnText, { color: '#fde68a' }]}>مزامنة تقويم آبل</Text>
            </Pressable>
          </View>
        </GlassCard>

        {/* Privacy, Face ID, Sign in with Apple & Backup */}
        <GlassCard borderColor={palette.glassBorder} tintColor={palette.glassBg}>
          <Text style={styles.sectionTitle}>الأمان والحساب</Text>

          <View style={styles.settingRow}>
            <View style={styles.rowRight}>
              <ShieldCheck size={17} color="#6ee7b7" />
              <Text style={styles.rowLabel}>قفل التطبيق ببصمة الوجه Face ID</Text>
            </View>
            <Switch
              value={settings.biometricLockEnabled}
              onValueChange={(v) => void updateSettings({ biometricLockEnabled: v })}
              trackColor={{ false: '#334155', true: '#34d399' }}
            />
          </View>

          {Platform.OS === 'ios' && !appleUser && (
            <AppleAuthentication.AppleAuthenticationButton
              buttonType={AppleAuthentication.AppleAuthenticationButtonType.SIGN_IN}
              buttonStyle={AppleAuthentication.AppleAuthenticationButtonStyle.WHITE}
              cornerRadius={14}
              style={{ width: '100%', height: 46, marginTop: 10 }}
              onPress={() => void handleAppleSignIn()}
            />
          )}

          {appleUser && (
            <View style={styles.userBanner}>
              <Text style={styles.userText}>مسجّل الدخول: {appleUser.fullName || appleUser.email || 'Apple ID'}</Text>
              <Pressable onPress={() => void setAppleUserInfo(null)}>
                <Text style={styles.signOutText}>خروج</Text>
              </Pressable>
            </View>
          )}

          <Pressable onPress={() => void handleExportBackup()} style={styles.backupBtn}>
            <Download size={16} color="#93c5fd" />
            <Text style={styles.backupText}>تصدير نسخة احتياطية JSON</Text>
          </Pressable>
        </GlassCard>

        <Text style={styles.version}>مِشكاة iOS · الإصدار 7.4.0 (Expo SDK 58 · Official Liquid Glass)</Text>
      </ScrollView>

      {/* Modals */}
      <Modal visible={sheet !== null} transparent animationType="slide" onRequestClose={() => setSheet(null)}>
        <View style={styles.modalBackdrop}>
          <View style={[styles.modalSheet, { paddingBottom: insets.bottom + 18 }]}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>
                {sheet === 'cities'
                  ? 'اختر المدينة'
                  : sheet === 'methods'
                    ? 'طريقة الحساب الفلكي'
                    : sheet === 'zakat'
                      ? 'حاسبة الزكاة الشرعية'
                      : sheet === 'timetable'
                        ? 'إمساكية ٣٠ يومًا'
                        : 'محطات السيرة النبوية'}
              </Text>
              <Pressable onPress={() => setSheet(null)}>
                <X size={20} color="#cbd5e1" />
              </Pressable>
            </View>

            {sheet === 'cities' && (
              <>
                <Pressable
                  onPress={async () => {
                    const res = await setLocationGps();
                    Alert.alert(res.ok ? 'GPS' : 'تنبيه', res.message);
                    if (res.ok) setSheet(null);
                  }}
                  style={styles.gpsInline}
                >
                  <MapPin size={15} color="#05070e" />
                  <Text style={styles.gpsInlineText}>تحديد موقعي تلقائياً عبر GPS</Text>
                </Pressable>
                <TextInput
                  value={cityFilter}
                  onChangeText={setCityFilter}
                  placeholder="ابحث عن مدينة..."
                  placeholderTextColor="#64748b"
                  style={styles.input}
                  textAlign="right"
                />
                <ScrollView style={{ maxHeight: 360 }}>
                  {filteredCities.map((c) => (
                    <Pressable
                      key={c.id}
                      onPress={() => {
                        void setLocationPreset(c);
                        setSheet(null);
                      }}
                      style={styles.listItem}
                    >
                      <Text style={styles.listTitle}>{c.cityAr}</Text>
                      <Text style={styles.listSub}>{c.countryAr}</Text>
                    </Pressable>
                  ))}
                </ScrollView>
              </>
            )}

            {sheet === 'methods' && (
              <ScrollView style={{ maxHeight: 420 }}>
                {CALCULATION_METHODS.map((m) => (
                  <Pressable
                    key={m.id}
                    onPress={() => {
                      void updateSettings({ method: m.id });
                      void handleReschedule();
                      setSheet(null);
                    }}
                    style={[
                      styles.listItem,
                      settings.method === m.id && { backgroundColor: 'rgba(253,230,138,0.14)' },
                    ]}
                  >
                    <Text style={styles.listTitle}>{m.labelAr}</Text>
                    <Text style={styles.listSub}>{m.labelEn}</Text>
                  </Pressable>
                ))}
              </ScrollView>
            )}

            {sheet === 'zakat' && (
              <ScrollView contentContainerStyle={{ gap: 10 }}>
                <Text style={styles.inputLbl}>السيولة النقدية والمدخرات</Text>
                <TextInput value={cash} onChangeText={setCash} keyboardType="numeric" style={styles.input} textAlign="right" />
                <Text style={styles.inputLbl}>وزن الذهب (غرام)</Text>
                <TextInput value={goldG} onChangeText={setGoldG} keyboardType="numeric" style={styles.input} textAlign="right" />
                <Text style={styles.inputLbl}>سعر غرام الذهب الحالي</Text>
                <TextInput value={goldPrice} onChangeText={setGoldPrice} keyboardType="numeric" style={styles.input} textAlign="right" />
                <Text style={styles.inputLbl}>الديون المستحقة عليك</Text>
                <TextInput value={debts} onChangeText={setDebts} keyboardType="numeric" style={styles.input} textAlign="right" />

                <GlassCard borderColor={zakatRes.isDue ? '#34d399' : '#64748b'} tintColor="rgba(52,211,153,0.1)">
                  <Text style={styles.zakatSub}>النصاب الشرعي (85غ ذهب): {zakatRes.nisabAmount.toLocaleString()}</Text>
                  <Text style={styles.zakatSub}>صافي الوعاء الزكوي: {zakatRes.netZakatable.toLocaleString()}</Text>
                  <Text style={styles.zakatDue}>
                    {zakatRes.isDue
                      ? `الزكاة الواجبة (2.5%): ${zakatRes.zakatDue.toLocaleString()}`
                      : 'لم يبلغ المال النصاب الشرعي بعد'}
                  </Text>
                </GlassCard>
              </ScrollView>
            )}

            {sheet === 'timetable' && (
              <ScrollView style={{ maxHeight: 440 }}>
                <View style={styles.ttHead}>
                  <Text style={styles.ttCellHead}>اليوم</Text>
                  <Text style={styles.ttCellHead}>فجر</Text>
                  <Text style={styles.ttCellHead}>ظهر</Text>
                  <Text style={styles.ttCellHead}>عصر</Text>
                  <Text style={styles.ttCellHead}>مغرب</Text>
                  <Text style={styles.ttCellHead}>عشاء</Text>
                </View>
                {monthlyRows.map((row) => (
                  <View key={row.dateKey} style={styles.ttRow}>
                    <Text style={styles.ttDay}>{row.dayNumber}</Text>
                    <Text style={styles.ttCell}>{formatClock(row.fajr, settings.location.timeZone)}</Text>
                    <Text style={styles.ttCell}>{formatClock(row.dhuhr, settings.location.timeZone)}</Text>
                    <Text style={styles.ttCell}>{formatClock(row.asr, settings.location.timeZone)}</Text>
                    <Text style={styles.ttCell}>{formatClock(row.maghrib, settings.location.timeZone)}</Text>
                    <Text style={styles.ttCell}>{formatClock(row.isha, settings.location.timeZone)}</Text>
                  </View>
                ))}
              </ScrollView>
            )}

            {sheet === 'seerah' && (
              <ScrollView style={{ maxHeight: 440 }} contentContainerStyle={{ gap: 10 }}>
                {SEERAH_MILESTONES.map((ev) => (
                  <View key={ev.titleAr} style={styles.seerahCard}>
                    <Text style={styles.seerahYear}>{ev.year}</Text>
                    <Text style={styles.seerahTitle}>{ev.titleAr}</Text>
                    <Text style={styles.seerahBody}>{ev.summaryAr}</Text>
                  </View>
                ))}
              </ScrollView>
            )}
          </View>
        </View>
      </Modal>
    </LinearGradient>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  content: { paddingHorizontal: 16, gap: 14 },
  title: { fontSize: 26, fontWeight: '900', textAlign: 'right' },
  grid: { flexDirection: 'row-reverse', flexWrap: 'wrap', gap: 10 },
  tile: { width: '48%' },
  tileTitle: { color: '#f8fafc', fontSize: 14.5, fontWeight: '800', textAlign: 'right', marginTop: 8 },
  tileSub: { color: '#94a3b8', fontSize: 11.5, textAlign: 'right', marginTop: 2 },
  sectionTitle: { color: '#fde68a', fontSize: 14, fontWeight: '800', textAlign: 'right', marginBottom: 10 },
  settingRow: {
    flexDirection: 'row-reverse',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 10,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: 'rgba(255,255,255,0.08)',
  },
  rowRight: { flexDirection: 'row-reverse', alignItems: 'center', gap: 8, flexShrink: 1 },
  rowLabel: { color: '#e2e8f0', fontSize: 13.5, fontWeight: '600' },
  rowVal: { color: '#fde68a', fontSize: 13, fontWeight: '700' },
  miniSeg: { flexDirection: 'row-reverse', gap: 4 },
  miniBtn: { paddingHorizontal: 9, paddingVertical: 5, borderRadius: 10, backgroundColor: 'rgba(255,255,255,0.08)' },
  miniBtnActive: { backgroundColor: '#fde68a' },
  miniBtnText: { color: '#cbd5e1', fontSize: 11.5, fontWeight: '700' },
  btnPair: { flexDirection: 'row-reverse', gap: 8, marginTop: 12 },
  actionBtn: {
    flex: 1,
    flexDirection: 'row-reverse',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 11,
    borderRadius: 14,
    backgroundColor: '#fde68a',
  },
  actionBtnSecondary: {
    backgroundColor: 'rgba(253,230,138,0.12)',
    borderWidth: 1,
    borderColor: 'rgba(253,230,138,0.35)',
  },
  actionBtnText: { color: '#05070e', fontSize: 12, fontWeight: '800' },
  userBanner: {
    flexDirection: 'row-reverse',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 10,
    padding: 10,
    borderRadius: 12,
    backgroundColor: 'rgba(52,211,153,0.12)',
  },
  userText: { color: '#d1fae5', fontSize: 12.5, fontWeight: '700' },
  signOutText: { color: '#fda4af', fontSize: 12, fontWeight: '800' },
  backupBtn: {
    marginTop: 10,
    flexDirection: 'row-reverse',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 11,
    borderRadius: 14,
    backgroundColor: 'rgba(147,197,253,0.14)',
    borderWidth: 1,
    borderColor: 'rgba(147,197,253,0.32)',
  },
  backupText: { color: '#dbeafe', fontSize: 13, fontWeight: '700' },
  version: { color: '#64748b', fontSize: 11.5, textAlign: 'center', marginTop: 4 },
  modalBackdrop: { flex: 1, backgroundColor: 'rgba(0,0,0,0.72)', justifyContent: 'flex-end' },
  modalSheet: {
    backgroundColor: '#0b1224',
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    borderTopWidth: 1,
    borderColor: 'rgba(253,230,138,0.28)',
    padding: 20,
    gap: 12,
    maxHeight: '84%',
  },
  modalHeader: { flexDirection: 'row-reverse', justifyContent: 'space-between', alignItems: 'center' },
  modalTitle: { color: '#fde68a', fontSize: 18, fontWeight: '800' },
  gpsInline: {
    flexDirection: 'row-reverse',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: '#fde68a',
    paddingVertical: 11,
    borderRadius: 14,
  },
  gpsInlineText: { color: '#05070e', fontSize: 13, fontWeight: '800' },
  input: {
    backgroundColor: 'rgba(255,255,255,0.08)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.14)',
    borderRadius: 14,
    paddingHorizontal: 14,
    paddingVertical: 10,
    color: '#fff',
    fontSize: 14,
  },
  inputLbl: { color: '#cbd5e1', fontSize: 12.5, fontWeight: '700', textAlign: 'right' },
  listItem: {
    flexDirection: 'row-reverse',
    justifyContent: 'space-between',
    paddingVertical: 12,
    paddingHorizontal: 10,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: 'rgba(255,255,255,0.08)',
  },
  listTitle: { color: '#f8fafc', fontSize: 14.5, fontWeight: '700' },
  listSub: { color: '#94a3b8', fontSize: 12 },
  zakatSub: { color: '#cbd5e1', fontSize: 13, textAlign: 'right', marginBottom: 4 },
  zakatDue: { color: '#6ee7b7', fontSize: 17, fontWeight: '900', textAlign: 'right', marginTop: 4 },
  ttHead: { flexDirection: 'row-reverse', paddingVertical: 8, borderBottomWidth: 1, borderBottomColor: 'rgba(253,230,138,0.3)' },
  ttCellHead: { flex: 1, color: '#fde68a', fontSize: 11.5, fontWeight: '800', textAlign: 'center' },
  ttRow: { flexDirection: 'row-reverse', paddingVertical: 8, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: 'rgba(255,255,255,0.08)' },
  ttDay: { flex: 1, color: '#fde68a', fontSize: 12, fontWeight: '800', textAlign: 'center' },
  ttCell: { flex: 1, color: '#e2e8f0', fontSize: 11, textAlign: 'center', fontVariant: ['tabular-nums'] },
  seerahCard: {
    padding: 14,
    borderRadius: 16,
    backgroundColor: 'rgba(255,255,255,0.05)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.1)',
    gap: 4,
  },
  seerahYear: { color: '#fde68a', fontSize: 12, fontWeight: '800', textAlign: 'right' },
  seerahTitle: { color: '#fff', fontSize: 15, fontWeight: '800', textAlign: 'right' },
  seerahBody: { color: '#cbd5e1', fontSize: 13, textAlign: 'right', lineHeight: 21 },
});
