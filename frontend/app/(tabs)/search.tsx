import React, { useEffect, useState, useCallback } from 'react';
import { View, Text, TextInput, StyleSheet, FlatList, TouchableOpacity, ActivityIndicator, ScrollView } from 'react-native';
import { useRouter, useLocalSearchParams } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { api, useAuth } from '@/src/auth';
import { useI18n } from '@/src/i18n';
import { COLORS, SPACE, RADIUS, SHADOW } from '@/src/theme';
import { WorkerCard } from './home';

export default function Search() {
  const { token } = useAuth();
  const { t, lang } = useI18n();
  const router = useRouter();
  const params = useLocalSearchParams<{ category?: string }>();
  const [q, setQ] = useState('');
  const [city, setCity] = useState('');
  const [categories, setCategories] = useState<any[]>([]);
  const [activeCat, setActiveCat] = useState<string | undefined>(params.category);
  const [results, setResults] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => { api('/categories').then(setCategories); }, []);
  useEffect(() => { setActiveCat(params.category); }, [params.category]);

  const run = useCallback(async () => {
    setLoading(true);
    const qs = new URLSearchParams();
    if (q) qs.set('q', q);
    if (city) qs.set('city', city);
    if (activeCat) qs.set('category', activeCat);
    try {
      const r = await api(`/workers?${qs.toString()}`, {}, token);
      setResults(r);
    } catch {}
    setLoading(false);
  }, [q, city, activeCat, token]);

  useEffect(() => { run(); }, [run]);

  const catName = (c: any) => c[`name_${lang}`] || c.name_en;

  return (
    <SafeAreaView style={styles.bg} edges={['top']}>
      <View style={styles.header}>
        <Text style={styles.title}>{t('find_workers')}</Text>
      </View>
      <View style={styles.searchRow}>
        <View style={styles.searchBox}>
          <Ionicons name="search" size={18} color={COLORS.text3} />
          <TextInput style={styles.searchInput} placeholder={t('search')} placeholderTextColor={COLORS.text3} value={q} onChangeText={setQ} onSubmitEditing={run} testID="search-input" />
        </View>
        <View style={styles.searchBox}>
          <Ionicons name="location" size={18} color={COLORS.text3} />
          <TextInput style={styles.searchInput} placeholder={t('city')} placeholderTextColor={COLORS.text3} value={city} onChangeText={setCity} onSubmitEditing={run} testID="city-input" />
        </View>
      </View>

      <View style={{ height: 56 }}>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: SPACE.lg, gap: SPACE.sm, alignItems: 'center' }}>
          <TouchableOpacity onPress={() => setActiveCat(undefined)} style={[styles.chip, !activeCat && styles.chipActive]} testID="cat-chip-all">
            <Text style={[styles.chipText, !activeCat && styles.chipTextActive]}>{t('all')}</Text>
          </TouchableOpacity>
          {categories.map((c) => (
            <TouchableOpacity key={c.id} onPress={() => setActiveCat(c.id)} style={[styles.chip, activeCat === c.id && styles.chipActive]} testID={`cat-chip-${c.id}`}>
              <Text style={[styles.chipText, activeCat === c.id && styles.chipTextActive]} numberOfLines={1}>{catName(c)}</Text>
            </TouchableOpacity>
          ))}
        </ScrollView>
      </View>

      {loading ? <ActivityIndicator color={COLORS.primary} style={{ marginTop: 30 }} /> :
        <FlatList
          data={results}
          keyExtractor={(i) => i.id}
          contentContainerStyle={{ padding: SPACE.lg, gap: SPACE.sm, paddingBottom: 40 }}
          renderItem={({ item }) => <WorkerCard w={item} t={t} onPress={() => router.push(`/worker/${item.id}`)} />}
          ListEmptyComponent={<Text style={styles.empty}>{t('no_workers')}</Text>}
        />}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  bg: { flex: 1, backgroundColor: COLORS.bg },
  header: { padding: SPACE.lg, paddingBottom: SPACE.sm },
  title: { fontSize: 24, fontWeight: '800', color: COLORS.text },
  searchRow: { flexDirection: 'row', gap: SPACE.sm, paddingHorizontal: SPACE.lg, marginBottom: SPACE.md },
  searchBox: { flex: 1, flexDirection: 'row', alignItems: 'center', backgroundColor: '#fff', borderRadius: RADIUS.md, paddingHorizontal: 12, borderWidth: 1, borderColor: COLORS.border, gap: 8 },
  searchInput: { flex: 1, height: 44, color: COLORS.text },
  chip: { height: 36, paddingHorizontal: 16, borderRadius: 999, backgroundColor: '#fff', borderWidth: 1, borderColor: COLORS.border, alignItems: 'center', justifyContent: 'center', flexShrink: 0 },
  chipActive: { backgroundColor: COLORS.primary, borderColor: COLORS.primary },
  chipText: { color: COLORS.text2, fontWeight: '600', fontSize: 13 },
  chipTextActive: { color: '#fff' },
  empty: { textAlign: 'center', color: COLORS.text3, marginTop: 40 },
});
