import React, { useMemo, useState } from 'react';
import { FlatList, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { Bookmark, BookOpen, Search } from 'lucide-react-native';
import { useMishkah } from '@/context/MishkahContext';
import { ALL_SURAHS, QUICK_SURAHS } from '@/data/surahs';
import { GlassCard } from '@/components/GlassCard';
import { normalizeArabicSearch } from '@/lib/quranService';
import { hapticLight } from '@/lib/haptics';

export default function QuranScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { palette, khatmah, favorites } = useMishkah();
  const [query, setQuery] = useState('');

  const filtered = useMemo(() => {
    const q = normalizeArabicSearch(query);
    if (!q) return ALL_SURAHS;
    return ALL_SURAHS.filter(
      (s) =>
        normalizeArabicSearch(s.nameArabic).includes(q) ||
        s.nameTranslit.toLowerCase().includes(q) ||
        String(s.id) === q
    );
  }, [query]);

  const khatmahSurah = ALL_SURAHS.find((s) => s.id === khatmah.surahId) ?? ALL_SURAHS[0];
  const pct = Math.min(100, Math.round((khatmah.pageNumber / 604) * 100));

  const openSurah = (id: number) => {
    void hapticLight();
    router.push({ pathname: '/modals/surah-reader', params: { surahId: String(id) } });
  };

  return (
    <LinearGradient colors={palette.bgGradient} style={styles.flex}>
      <View style={[styles.container, { paddingTop: insets.top + 12 }]}>
        <Text style={[styles.title, { color: palette.textPrimary }]}>المصحف الشريف</Text>
        <Text style={[styles.subtitle, { color: palette.textMuted }]}>
          بالرسم العثماني والتجويد الملون والتفسير الميسر (١٠٠٪ أوفلاين)
        </Text>

        {/* Continue Khatmah Hero Card */}
        <Pressable onPress={() => openSurah(khatmah.surahId)}>
          <GlassCard borderColor="rgba(253,230,138,0.35)" tintColor="rgba(253,230,138,0.08)">
            <View style={styles.resumeRow}>
              <View style={styles.resumeRight}>
                <BookOpen size={22} color="#fde68a" />
                <View>
                  <Text style={styles.resumeLabel}>متابعة الختمة</Text>
                  <Text style={styles.resumeTitle}>
                    سورة {khatmahSurah.nameArabic} · صفحة {khatmah.pageNumber}
                  </Text>
                </View>
              </View>
              <Text style={styles.resumePct}>{pct}%</Text>
            </View>
            <View style={styles.progressTrack}>
              <View style={[styles.progressFill, { width: `${Math.max(4, pct)}%` }]} />
            </View>
          </GlassCard>
        </Pressable>

        {/* Search Input */}
        <View style={styles.searchWrap}>
          <Search size={16} color="#94a3b8" />
          <TextInput
            value={query}
            onChangeText={setQuery}
            placeholder="ابحث باسم السورة أو رقمها..."
            placeholderTextColor="#64748b"
            style={styles.searchInput}
            textAlign="right"
          />
          {favorites.length > 0 && (
            <View style={styles.favBadge}>
              <Bookmark size={12} color="#fde68a" />
              <Text style={styles.favText}>{favorites.length}</Text>
            </View>
          )}
        </View>

        {/* Quick Surah Shortcuts */}
        {!query && (
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.quickRow}>
            {QUICK_SURAHS.map((id) => {
              const s = ALL_SURAHS.find((x) => x.id === id);
              if (!s) return null;
              return (
                <Pressable key={id} onPress={() => openSurah(id)} style={styles.quickChip}>
                  <Text style={styles.quickChipText}>{s.nameArabic}</Text>
                </Pressable>
              );
            })}
          </ScrollView>
        )}

        {/* Full 114 Surahs List */}
        <FlatList
          data={filtered}
          keyExtractor={(item) => String(item.id)}
          contentContainerStyle={{ paddingBottom: insets.bottom + 108, gap: 8 }}
          showsVerticalScrollIndicator={false}
          renderItem={({ item }) => (
            <Pressable onPress={() => openSurah(item.id)} style={styles.surahRow}>
              <View style={styles.surahRight}>
                <View style={styles.numBadge}>
                  <Text style={styles.numText}>{item.id}</Text>
                </View>
                <View>
                  <Text style={styles.surahName}>سورة {item.nameArabic}</Text>
                  <Text style={styles.surahMeta}>
                    {item.revelationPlace === 'makkah' ? 'مكية' : 'مدنية'} · {item.versesCount} آية · جزء {item.juzStart}
                  </Text>
                </View>
              </View>
              <Text style={styles.pageNum}>ص {item.startPage}</Text>
            </Pressable>
          )}
        />
      </View>
    </LinearGradient>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  container: { flex: 1, paddingHorizontal: 16, gap: 12 },
  title: { fontSize: 26, fontWeight: '900', textAlign: 'right' },
  subtitle: { fontSize: 12.5, textAlign: 'right', marginTop: -6 },
  resumeRow: { flexDirection: 'row-reverse', justifyContent: 'space-between', alignItems: 'center' },
  resumeRight: { flexDirection: 'row-reverse', alignItems: 'center', gap: 12 },
  resumeLabel: { color: '#fde68a', fontSize: 11.5, fontWeight: '700', textAlign: 'right' },
  resumeTitle: { color: '#fff', fontSize: 17, fontWeight: '800', textAlign: 'right' },
  resumePct: { color: '#6ee7b7', fontSize: 22, fontWeight: '900', fontVariant: ['tabular-nums'] },
  progressTrack: { height: 5, backgroundColor: 'rgba(255,255,255,0.12)', borderRadius: 99, marginTop: 12, overflow: 'hidden' },
  progressFill: { height: '100%', backgroundColor: '#fde68a', borderRadius: 99 },
  searchWrap: {
    flexDirection: 'row-reverse',
    alignItems: 'center',
    gap: 8,
    backgroundColor: 'rgba(255,255,255,0.08)',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.14)',
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  searchInput: { flex: 1, color: '#fff', fontSize: 14 },
  favBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 999,
    backgroundColor: 'rgba(253,230,138,0.16)',
  },
  favText: { color: '#fde68a', fontSize: 11, fontWeight: '800' },
  quickRow: { gap: 8, flexDirection: 'row-reverse', paddingVertical: 2 },
  quickChip: {
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: 999,
    backgroundColor: 'rgba(253,230,138,0.12)',
    borderWidth: 1,
    borderColor: 'rgba(253,230,138,0.3)',
  },
  quickChipText: { color: '#fef3c7', fontSize: 12.5, fontWeight: '700' },
  surahRow: {
    flexDirection: 'row-reverse',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: 13,
    borderRadius: 18,
    backgroundColor: 'rgba(10,16,32,0.52)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.12)',
  },
  surahRight: { flexDirection: 'row-reverse', alignItems: 'center', gap: 12 },
  numBadge: {
    width: 36,
    height: 36,
    borderRadius: 12,
    backgroundColor: 'rgba(253,230,138,0.14)',
    borderWidth: 1,
    borderColor: 'rgba(253,230,138,0.32)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  numText: { color: '#fde68a', fontWeight: '800', fontSize: 13 },
  surahName: { color: '#f8fafc', fontSize: 16, fontWeight: '800', textAlign: 'right' },
  surahMeta: { color: '#94a3b8', fontSize: 11.5, textAlign: 'right', marginTop: 2 },
  pageNum: { color: '#cbd5e1', fontSize: 12, fontWeight: '700' },
});
