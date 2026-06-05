import React, { useEffect, useState, useCallback } from 'react';
import { View, Text, TouchableOpacity, StyleSheet, ScrollView, Image, FlatList, ActivityIndicator, RefreshControl } from 'react-native';
import { useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useAuth, api } from '@/src/auth';
import { useI18n, Lang } from '@/src/i18n';
import { COLORS, SPACE, RADIUS, SHADOW } from '@/src/theme';

const HERO = 'https://images.unsplash.com/photo-1672748341520-6a839e6c05bb?crop=entropy&cs=srgb&fm=jpg&w=800&q=80';

export default function Home() {
  const { user, token } = useAuth();
  const { t, lang } = useI18n();
  const router = useRouter();
  const [categories, setCategories] = useState<any[]>([]);
  const [workers, setWorkers] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async () => {
    try {
      const [cats, ws] = await Promise.all([
        api('/categories'),
        api('/workers?limit=10', {}, token),
      ]);
      setCategories(cats);
      setWorkers(ws.sort((a: any, b: any) => (b.rating_avg || 0) - (a.rating_avg || 0)));
    } catch (e) { console.log(e); }
    setLoading(false); setRefreshing(false);
  }, [token]);

  useEffect(() => { load(); }, [load]);

  const catName = (c: any) => c[`name_${lang}`] || c.name_en;

  return (
    <SafeAreaView style={styles.bg} edges={['top']}>
      <ScrollView
        contentContainerStyle={{ paddingBottom: 40 }}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); load(); }} />}>
        <View style={styles.header}>
          <View>
            <Text style={styles.hello}>{t('welcome_back')}</Text>
            <Text style={styles.name} testID="home-username">{user?.full_name}</Text>
          </View>
          <TouchableOpacity onPress={() => router.push('/(tabs)/profile')} style={styles.avatar} testID="header-avatar-btn">
            <Ionicons name="person" size={22} color={COLORS.primary} />
          </TouchableOpacity>
        </View>

        <TouchableOpacity style={styles.heroCard} onPress={() => router.push('/(tabs)/search')} testID="hero-cta">
          <Image source={{ uri: HERO }} style={styles.heroImg} />
          <View style={styles.heroOverlay} />
          <View style={styles.heroContent}>
            <Text style={styles.heroTitle} numberOfLines={2}>{t('headline')}</Text>
            <View style={styles.heroBtn}><Text style={styles.heroBtnText}>{t('find_workers')}</Text>
              <Ionicons name="arrow-forward" size={16} color="#fff" /></View>
          </View>
        </TouchableOpacity>

        {user?.role === 'client' && (
          <View style={styles.row2}>
            <TouchableOpacity style={styles.quick} onPress={() => router.push('/job-post')} testID="quick-post-job">
              <Ionicons name="add-circle" size={24} color={COLORS.primary} />
              <Text style={styles.quickText}>{t('post_job')}</Text>
            </TouchableOpacity>
            <TouchableOpacity style={styles.quick} onPress={() => router.push('/(tabs)/jobs')} testID="quick-my-bookings">
              <Ionicons name="calendar" size={24} color={COLORS.primary} />
              <Text style={styles.quickText}>{t('my_bookings')}</Text>
            </TouchableOpacity>
          </View>
        )}

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>{t('categories')}</Text>
        </View>
        <FlatList
          data={categories}
          horizontal
          showsHorizontalScrollIndicator={false}
          keyExtractor={(c) => c.id}
          contentContainerStyle={{ paddingHorizontal: SPACE.lg, gap: SPACE.sm }}
          renderItem={({ item }) => (
            <TouchableOpacity
              style={styles.catChip}
              onPress={() => router.push({ pathname: '/(tabs)/search', params: { category: item.id } })}
              testID={`cat-${item.id}`}>
              <View style={styles.catIcon}><Ionicons name={item.icon as any} size={22} color={COLORS.primary} /></View>
              <Text style={styles.catText} numberOfLines={1}>{catName(item)}</Text>
            </TouchableOpacity>
          )}
        />

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>{t('top_workers')}</Text>
        </View>
        {loading ? <ActivityIndicator color={COLORS.primary} style={{ marginVertical: 20 }} /> :
          <View style={{ paddingHorizontal: SPACE.lg, gap: SPACE.sm }}>
            {workers.slice(0, 6).map((w) => <WorkerCard key={w.id} w={w} onPress={() => router.push(`/worker/${w.id}`)} t={t} />)}
          </View>
        }
      </ScrollView>
    </SafeAreaView>
  );
}

export function WorkerCard({ w, onPress, t }: any) {
  return (
    <TouchableOpacity style={styles.wcard} onPress={onPress} testID={`worker-card-${w.id}`}>
      <View style={styles.wavatar}><Text style={styles.wavatarText}>{w.full_name?.[0]}</Text></View>
      <View style={{ flex: 1 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
          <Text style={styles.wname} numberOfLines={1}>{w.full_name}</Text>
          <Ionicons name="checkmark-circle" size={14} color={COLORS.primary} />
        </View>
        <Text style={styles.wcat} numberOfLines={1}>{w.worker_profile?.category} • {w.worker_profile?.city}</Text>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: 4 }}>
          <Ionicons name="star" size={13} color={COLORS.star} />
          <Text style={styles.wrating}>{(w.rating_avg || 0).toFixed(1)} ({w.rating_count})</Text>
          <Text style={styles.wrate}> · ${w.worker_profile?.hourly_rate}/hr</Text>
        </View>
      </View>
      <View style={styles.wcta}><Text style={styles.wctaText}>{t('book_now')}</Text></View>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  bg: { flex: 1, backgroundColor: COLORS.bg },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', padding: SPACE.lg },
  hello: { color: COLORS.text3, fontSize: 13 },
  name: { color: COLORS.text, fontSize: 20, fontWeight: '800' },
  avatar: { width: 44, height: 44, borderRadius: 22, backgroundColor: COLORS.primaryLight, alignItems: 'center', justifyContent: 'center' },
  heroCard: { marginHorizontal: SPACE.lg, height: 170, borderRadius: RADIUS.lg, overflow: 'hidden', ...SHADOW.card },
  heroImg: { width: '100%', height: '100%' },
  heroOverlay: { ...StyleSheet.absoluteFillObject, backgroundColor: 'rgba(15,98,254,0.55)' },
  heroContent: { ...StyleSheet.absoluteFillObject, padding: SPACE.lg, justifyContent: 'flex-end' },
  heroTitle: { color: '#fff', fontWeight: '800', fontSize: 22, marginBottom: SPACE.sm, lineHeight: 28 },
  heroBtn: { flexDirection: 'row', alignSelf: 'flex-start', backgroundColor: 'rgba(255,255,255,0.2)', paddingVertical: 8, paddingHorizontal: 14, borderRadius: 999, gap: 6, alignItems: 'center', borderWidth: 1, borderColor: 'rgba(255,255,255,0.4)' },
  heroBtnText: { color: '#fff', fontWeight: '700' },
  row2: { flexDirection: 'row', gap: SPACE.sm, paddingHorizontal: SPACE.lg, marginTop: SPACE.md },
  quick: { flex: 1, backgroundColor: '#fff', padding: SPACE.lg, borderRadius: RADIUS.md, gap: 6, ...SHADOW.card },
  quickText: { fontWeight: '700', color: COLORS.text },
  section: { paddingHorizontal: SPACE.lg, paddingTop: SPACE.xl, paddingBottom: SPACE.sm },
  sectionTitle: { fontSize: 18, fontWeight: '800', color: COLORS.text },
  catChip: { width: 88, alignItems: 'center', gap: 6 },
  catIcon: { width: 64, height: 64, borderRadius: 16, backgroundColor: COLORS.primaryLight, alignItems: 'center', justifyContent: 'center' },
  catText: { fontSize: 12, fontWeight: '600', color: COLORS.text2, textAlign: 'center' },
  wcard: { flexDirection: 'row', backgroundColor: '#fff', padding: SPACE.md, borderRadius: RADIUS.md, gap: SPACE.md, alignItems: 'center', ...SHADOW.card },
  wavatar: { width: 50, height: 50, borderRadius: 25, backgroundColor: COLORS.primaryLight, alignItems: 'center', justifyContent: 'center' },
  wavatarText: { color: COLORS.primary, fontWeight: '800', fontSize: 18 },
  wname: { fontWeight: '800', color: COLORS.text, fontSize: 15 },
  wcat: { color: COLORS.text3, fontSize: 12, marginTop: 2, textTransform: 'capitalize' },
  wrating: { color: COLORS.text2, fontWeight: '600', fontSize: 12 },
  wrate: { color: COLORS.text3, fontSize: 12 },
  wcta: { backgroundColor: COLORS.primary, paddingVertical: 7, paddingHorizontal: 12, borderRadius: 999 },
  wctaText: { color: '#fff', fontWeight: '700', fontSize: 12 },
});
