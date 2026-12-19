import React, { useEffect, useMemo, useState } from 'react';
import {
  Alert,
  FlatList,
  Modal,
  Pressable,
  Share,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useAudioPlayer, setAudioModeAsync } from 'expo-audio';
import * as Clipboard from 'expo-clipboard';
import {
  Bookmark,
  BookOpen,
  Copy,
  Minus,
  Pause,
  Play,
  Plus,
  Share2,
  X,
} from 'lucide-react-native';
import { ALL_SURAHS } from '@/data/surahs';
import { QURAN_RECITERS } from '@/data/muezzins';
import { getAyahAudioUrl, getSurahAyahs, getTafsirMuyassar, type QuranAyah } from '@/lib/quranService';
import { tokenizeAyahTajweed } from '@/lib/tajweed';
import { TAJWEED_COLORS } from '@/theme/glassTheme';
import { useMishkah } from '@/context/MishkahContext';
import { hapticLight, hapticSuccess } from '@/lib/haptics';
import { toArabicDigits } from '@/lib/i18n';

export default function SurahReaderModal() {
  const { surahId: rawId } = useLocalSearchParams<{ surahId?: string }>();
  const surahId = Math.min(114, Math.max(1, Number(rawId) || 1));
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { settings, updateSettings, updateKhatmah, favorites, toggleFavorite } = useMishkah();

  const surah = ALL_SURAHS.find((s) => s.id === surahId) ?? ALL_SURAHS[0];
  const ayahs = useMemo(() => getSurahAyahs(surah.id), [surah.id]);
  const reciter = QURAN_RECITERS.find((r) => r.id === settings.reciterId) ?? QURAN_RECITERS[0];

  const [selectedTafsirAyah, setSelectedTafsirAyah] = useState<QuranAyah | null>(null);
  const [playingGlobalNum, setPlayingGlobalNum] = useState<number | null>(null);
  const [audioUrl, setAudioUrl] = useState<string | null>(null);
  const player = useAudioPlayer(audioUrl ?? undefined);

  useEffect(() => {
    void setAudioModeAsync({ playsInSilentMode: true, shouldPlayInBackground: true }).catch(() => {});
    if (ayahs.length > 0) {
      updateKhatmah({
        surahId: surah.id,
        ayahNumber: 1,
        pageNumber: ayahs[0].pageNumber,
        updatedAt: Date.now(),
      });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [surah.id]);

  const handlePlayAyah = (ayah: QuranAyah) => {
    void hapticLight();
    if (playingGlobalNum === ayah.globalNumber) {
      player.pause();
      setPlayingGlobalNum(null);
      return;
    }
    const url = getAyahAudioUrl(reciter.id, ayah.globalNumber, reciter.bitrate);
    setAudioUrl(url);
    setPlayingGlobalNum(ayah.globalNumber);
    setTimeout(() => {
      try {
        player.play();
      } catch {
        // Ignore transient playback setup errors
      }
    }, 80);
  };

  const handleCopy = async (ayah: QuranAyah) => {
    await Clipboard.setStringAsync(`${ayah.textUthmani} ﴿${toArabicDigits(ayah.ayahNumber)}﴾ — سورة ${surah.nameArabic}`);
    void hapticSuccess();
    Alert.alert('تم النسخ', 'نُسخت الآية الكريمة إلى الحافظة.');
  };

  const handleShare = async (ayah: QuranAyah) => {
    await Share.share({
      message: `${ayah.textUthmani}\n﴿سورة ${surah.nameArabic} · آية ${toArabicDigits(ayah.ayahNumber)}﴾\n— عبر تطبيق مِشكاة`,
    });
  };

  const handleCycleReciter = () => {
    const idx = QURAN_RECITERS.findIndex((r) => r.id === settings.reciterId);
    const next = QURAN_RECITERS[(idx + 1) % QURAN_RECITERS.length];
    void hapticLight();
    void updateSettings({ reciterId: next.id });
  };

  const renderAyahText = (text: string) => {
    if (!settings.tajweedEnabled) {
      return text;
    }
    const segs = tokenizeAyahTajweed(text);
    return segs.map((seg, i) => (
      <Text key={i} style={{ color: TAJWEED_COLORS[seg.rule] }}>
        {seg.text}
      </Text>
    ));
  };

  return (
    <View style={[styles.root, { paddingTop: insets.top + 8 }]}>
      {/* Top Reader Toolbar */}
      <View style={styles.header}>
        <Pressable onPress={() => router.back()} style={styles.iconBtn}>
          <X size={20} color="#e2e8f0" />
        </Pressable>
        <View style={styles.headerCenter}>
          <Text style={styles.surahTitle}>سورة {surah.nameArabic}</Text>
          <Text style={styles.surahSub}>
            {surah.revelationPlace === 'makkah' ? 'مكية' : 'مدنية'} · {surah.versesCount} آية · ص {surah.startPage}
          </Text>
        </View>
        <Pressable
          onPress={() => void updateSettings({ tajweedEnabled: !settings.tajweedEnabled })}
          style={[styles.chipBtn, settings.tajweedEnabled && styles.chipActive]}
        >
          <Text style={[styles.chipText, settings.tajweedEnabled && styles.chipTextActive]}>تجويد</Text>
        </Pressable>
      </View>

      {/* Controls Bar: Font size + Reciter */}
      <View style={styles.controlsBar}>
        <Pressable onPress={handleCycleReciter} style={styles.reciterPill}>
          <Play size={12} color="#6ee7b7" />
          <Text style={styles.reciterText} numberOfLines={1}>{reciter.nameAr}</Text>
        </Pressable>
        <View style={styles.fontControls}>
          <Pressable
            onPress={() => void updateSettings({ quranFontSize: Math.max(20, settings.quranFontSize - 2) })}
            style={styles.iconBtnSmall}
          >
            <Minus size={14} color="#cbd5e1" />
          </Pressable>
          <Text style={styles.fontSizeLbl}>{settings.quranFontSize}</Text>
          <Pressable
            onPress={() => void updateSettings({ quranFontSize: Math.min(42, settings.quranFontSize + 2) })}
            style={styles.iconBtnSmall}
          >
            <Plus size={14} color="#cbd5e1" />
          </Pressable>
        </View>
      </View>

      {/* Tajweed Legend */}
      {settings.tajweedEnabled && (
        <View style={styles.legend}>
          <Text style={[styles.legendItem, { color: TAJWEED_COLORS.ghunnah }]}>● غنة</Text>
          <Text style={[styles.legendItem, { color: TAJWEED_COLORS.ikhfa }]}>● إخفاء/إقلاب</Text>
          <Text style={[styles.legendItem, { color: TAJWEED_COLORS.qalqalah }]}>● قلقلة</Text>
          <Text style={[styles.legendItem, { color: TAJWEED_COLORS.madd }]}>● مد</Text>
        </View>
      )}

      <FlatList
        data={ayahs}
        keyExtractor={(item) => String(item.globalNumber)}
        contentContainerStyle={{ padding: 16, paddingBottom: insets.bottom + 48, gap: 14 }}
        ListHeaderComponent={
          surah.id !== 9 && surah.id !== 1 ? (
            <Text style={styles.bismillah}>بِسْمِ ٱللَّهِ ٱلرَّحْمَٰنِ ٱلرَّحِيمِ</Text>
          ) : null
        }
        renderItem={({ item }) => {
          const vKey = `${item.surahId}:${item.ayahNumber}`;
          const isFav = favorites.includes(vKey);
          const isPlaying = playingGlobalNum === item.globalNumber;
          return (
            <View style={[styles.ayahCard, isPlaying && styles.ayahCardActive]}>
              <Text style={[styles.ayahText, { fontSize: settings.quranFontSize, lineHeight: settings.quranFontSize * 1.9 }]}>
                {renderAyahText(item.textUthmani)}{' '}
                <Text style={styles.ayahNumBadge}>﴿{toArabicDigits(item.ayahNumber)}﴾</Text>
              </Text>

              <View style={styles.ayahFooter}>
                <Text style={styles.pageTag}>
                  جزء {item.juzNumber} · ص {item.pageNumber}
                  {item.isSajda ? ' · ۩ سجدة' : ''}
                </Text>
                <View style={styles.ayahActions}>
                  <Pressable onPress={() => handlePlayAyah(item)} style={styles.actionIcon}>
                    {isPlaying ? <Pause size={15} color="#fde68a" /> : <Play size={15} color="#6ee7b7" />}
                  </Pressable>
                  <Pressable
                    onPress={() => {
                      void hapticLight();
                      setSelectedTafsirAyah(item);
                    }}
                    style={styles.actionIcon}
                  >
                    <BookOpen size={15} color="#93c5fd" />
                  </Pressable>
                  <Pressable
                    onPress={() => {
                      toggleFavorite(vKey);
                      updateKhatmah({
                        surahId: item.surahId,
                        ayahNumber: item.ayahNumber,
                        pageNumber: item.pageNumber,
                        updatedAt: Date.now(),
                      });
                    }}
                    style={styles.actionIcon}
                  >
                    <Bookmark size={15} color={isFav ? '#fde68a' : '#94a3b8'} fill={isFav ? '#fde68a' : 'none'} />
                  </Pressable>
                  <Pressable onPress={() => void handleCopy(item)} style={styles.actionIcon}>
                    <Copy size={15} color="#cbd5e1" />
                  </Pressable>
                  <Pressable onPress={() => void handleShare(item)} style={styles.actionIcon}>
                    <Share2 size={15} color="#cbd5e1" />
                  </Pressable>
                </View>
              </View>
            </View>
          );
        }}
      />

      {/* Tafsir Muyassar Modal */}
      <Modal
        visible={Boolean(selectedTafsirAyah)}
        transparent
        animationType="slide"
        onRequestClose={() => setSelectedTafsirAyah(null)}
      >
        <View style={styles.tafsirBackdrop}>
          <View style={[styles.tafsirSheet, { paddingBottom: insets.bottom + 20 }]}>
            <View style={styles.tafsirHeader}>
              <Text style={styles.tafsirTitle}>
                التفسير الميسر · آية {selectedTafsirAyah ? toArabicDigits(selectedTafsirAyah.ayahNumber) : ''}
              </Text>
              <Pressable onPress={() => setSelectedTafsirAyah(null)}>
                <X size={20} color="#cbd5e1" />
              </Pressable>
            </View>
            {selectedTafsirAyah && (
              <>
                <Text style={styles.tafsirAyahPreview}>{selectedTafsirAyah.textUthmani}</Text>
                <Text style={styles.tafsirBody}>{getTafsirMuyassar(selectedTafsirAyah.globalNumber)}</Text>
              </>
            )}
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#050811' },
  header: {
    flexDirection: 'row-reverse',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingBottom: 10,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: 'rgba(255,255,255,0.12)',
  },
  headerCenter: { alignItems: 'center' },
  surahTitle: { color: '#fde68a', fontSize: 19, fontWeight: '800' },
  surahSub: { color: '#94a3b8', fontSize: 11.5 },
  iconBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: 'rgba(255,255,255,0.08)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  chipBtn: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.18)',
  },
  chipActive: { backgroundColor: 'rgba(52,211,153,0.18)', borderColor: '#34d399' },
  chipText: { color: '#cbd5e1', fontSize: 12, fontWeight: '700' },
  chipTextActive: { color: '#6ee7b7' },
  controlsBar: {
    flexDirection: 'row-reverse',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 10,
  },
  reciterPill: {
    flexDirection: 'row-reverse',
    alignItems: 'center',
    gap: 6,
    backgroundColor: 'rgba(110,231,183,0.1)',
    borderWidth: 1,
    borderColor: 'rgba(110,231,183,0.3)',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 999,
    maxWidth: '62%',
  },
  reciterText: { color: '#d1fae5', fontSize: 12, fontWeight: '700' },
  fontControls: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  iconBtnSmall: {
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: 'rgba(255,255,255,0.08)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  fontSizeLbl: { color: '#fde68a', fontSize: 12.5, fontWeight: '800', minWidth: 22, textAlign: 'center' },
  legend: { flexDirection: 'row-reverse', justifyContent: 'center', gap: 14, paddingBottom: 8 },
  legendItem: { fontSize: 11, fontWeight: '700' },
  bismillah: {
    color: '#fde68a',
    fontSize: 24,
    textAlign: 'center',
    marginBottom: 14,
    fontWeight: '700',
  },
  ayahCard: {
    padding: 16,
    borderRadius: 20,
    backgroundColor: 'rgba(255,255,255,0.035)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.1)',
    gap: 12,
  },
  ayahCardActive: {
    borderColor: '#fde68a',
    backgroundColor: 'rgba(253,230,138,0.07)',
  },
  ayahText: { color: '#f8fafc', textAlign: 'right', fontWeight: '500' },
  ayahNumBadge: { color: '#fde68a', fontSize: 18, fontWeight: '700' },
  ayahFooter: {
    flexDirection: 'row-reverse',
    justifyContent: 'space-between',
    alignItems: 'center',
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: 'rgba(255,255,255,0.08)',
    paddingTop: 10,
  },
  pageTag: { color: '#64748b', fontSize: 11, fontWeight: '600' },
  ayahActions: { flexDirection: 'row-reverse', gap: 8 },
  actionIcon: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: 'rgba(255,255,255,0.06)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  tafsirBackdrop: { flex: 1, backgroundColor: 'rgba(0,0,0,0.72)', justifyContent: 'flex-end' },
  tafsirSheet: {
    backgroundColor: '#0b1224',
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    borderTopWidth: 1,
    borderColor: 'rgba(253,230,138,0.3)',
    padding: 22,
    gap: 14,
    maxHeight: '72%',
  },
  tafsirHeader: { flexDirection: 'row-reverse', justifyContent: 'space-between', alignItems: 'center' },
  tafsirTitle: { color: '#fde68a', fontSize: 17, fontWeight: '800' },
  tafsirAyahPreview: { color: '#e2e8f0', fontSize: 18, textAlign: 'right', lineHeight: 32 },
  tafsirBody: { color: '#cbd5e1', fontSize: 15, textAlign: 'right', lineHeight: 26 },
});
