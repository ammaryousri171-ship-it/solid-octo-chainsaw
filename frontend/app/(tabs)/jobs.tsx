import React, { useEffect, useState, useCallback } from 'react';
import { View, Text, StyleSheet, FlatList, TouchableOpacity, RefreshControl } from 'react-native';
import { useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { api, useAuth } from '@/src/auth';
import { useI18n } from '@/src/i18n';
import { COLORS, SPACE, RADIUS, SHADOW } from '@/src/theme';

const STATUS_COLORS: any = {
  pending: COLORS.text3, accepted: COLORS.info, in_progress: COLORS.warning,
  completed: COLORS.success, cancelled: COLORS.error, open: COLORS.info,
};

export default function JobsTab() {
  const { user, token } = useAuth();
  const { t } = useI18n();
  const router = useRouter();
  const [tab, setTab] = useState<'bookings' | 'jobs'>('bookings');
  const [bookings, setBookings] = useState<any[]>([]);
  const [jobs, setJobs] = useState<any[]>([]);
  const [refresh, setRefresh] = useState(false);

  const load = useCallback(async () => {
    try {
      const b = await api('/bookings', {}, token);
      setBookings(b);
      if (user?.role === 'client') {
        const j = await api(`/jobs?client_id=${user.id}`, {}, token);
        setJobs(j);
      } else if (user?.role === 'worker') {
        const j = await api(`/jobs?status_filter=open`, {}, token);
        setJobs(j);
      } else {
        const j = await api(`/jobs`, {}, token);
        setJobs(j);
      }
    } catch (e) { console.log(e); }
    setRefresh(false);
  }, [token, user]);

  useEffect(() => { load(); }, [load]);

  return (
    <SafeAreaView style={styles.bg} edges={['top']}>
      <View style={styles.header}>
        <Text style={styles.title}>{t('my_bookings')}</Text>
        {user?.role === 'client' &&
          <TouchableOpacity style={styles.postBtn} onPress={() => router.push('/job-post')} testID="post-job-btn">
            <Ionicons name="add" size={18} color="#fff" /><Text style={styles.postBtnText}>{t('post_job')}</Text>
          </TouchableOpacity>}
      </View>

      <View style={styles.tabs}>
        <TouchableOpacity style={[styles.tab, tab === 'bookings' && styles.tabActive]} onPress={() => setTab('bookings')} testID="tab-bookings">
          <Text style={[styles.tabText, tab === 'bookings' && styles.tabTextActive]}>{t('my_bookings')}</Text>
        </TouchableOpacity>
        <TouchableOpacity style={[styles.tab, tab === 'jobs' && styles.tabActive]} onPress={() => setTab('jobs')} testID="tab-jobs">
          <Text style={[styles.tabText, tab === 'jobs' && styles.tabTextActive]}>
            {user?.role === 'worker' ? t('open_jobs') : t('my_jobs')}
          </Text>
        </TouchableOpacity>
      </View>

      {tab === 'bookings' ? (
        <FlatList
          data={bookings}
          keyExtractor={(i) => i.id}
          contentContainerStyle={styles.list}
          refreshControl={<RefreshControl refreshing={refresh} onRefresh={() => { setRefresh(true); load(); }} />}
          renderItem={({ item }) => (
            <TouchableOpacity style={styles.card} onPress={() => router.push(`/booking/${item.id}`)} testID={`booking-${item.id}`}>
              <View style={{ flex: 1, gap: 4 }}>
                <Text style={styles.cardTitle} numberOfLines={1}>{item.job_title}</Text>
                <Text style={styles.cardSub}>{user?.role === 'client' ? item.worker_name : item.client_name} • {item.city}</Text>
                <View style={{ flexDirection: 'row', gap: 6, marginTop: 4 }}>
                  <View style={[styles.badge, { backgroundColor: STATUS_COLORS[item.status] + '22' }]}>
                    <Text style={[styles.badgeText, { color: STATUS_COLORS[item.status] }]}>{t(item.status)}</Text>
                  </View>
                  <View style={[styles.badge, { backgroundColor: item.payment_status === 'paid' ? COLORS.success + '22' : COLORS.error + '22' }]}>
                    <Text style={[styles.badgeText, { color: item.payment_status === 'paid' ? COLORS.success : COLORS.error }]}>
                      {item.payment_status === 'paid' ? t('paid') : t('unpaid')}
                    </Text>
                  </View>
                </View>
              </View>
              <Text style={styles.amount}>${item.amount}</Text>
            </TouchableOpacity>
          )}
          ListEmptyComponent={<Text style={styles.empty}>{t('no_bookings')}</Text>}
        />
      ) : (
        <FlatList
          data={jobs}
          keyExtractor={(i) => i.id}
          contentContainerStyle={styles.list}
          refreshControl={<RefreshControl refreshing={refresh} onRefresh={() => { setRefresh(true); load(); }} />}
          renderItem={({ item }) => (
            <TouchableOpacity style={styles.card} onPress={() => router.push(`/job/${item.id}`)} testID={`job-${item.id}`}>
              <View style={{ flex: 1, gap: 4 }}>
                <Text style={styles.cardTitle} numberOfLines={1}>{item.title}</Text>
                <Text style={styles.cardSub} numberOfLines={2}>{item.description}</Text>
                <View style={{ flexDirection: 'row', gap: 6, marginTop: 4, alignItems: 'center' }}>
                  <View style={[styles.badge, { backgroundColor: STATUS_COLORS[item.status] + '22' }]}>
                    <Text style={[styles.badgeText, { color: STATUS_COLORS[item.status] }]}>{t(item.status === 'open' ? 'pending' : item.status)}</Text>
                  </View>
                  <Text style={styles.cardSub}>{item.bids_count} {t('bids')}</Text>
                </View>
              </View>
              <Text style={styles.amount}>${item.budget}</Text>
            </TouchableOpacity>
          )}
          ListEmptyComponent={<Text style={styles.empty}>{t('no_jobs')}</Text>}
        />
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  bg: { flex: 1, backgroundColor: COLORS.bg },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', padding: SPACE.lg },
  title: { fontSize: 24, fontWeight: '800', color: COLORS.text },
  postBtn: { flexDirection: 'row', backgroundColor: COLORS.primary, paddingHorizontal: 14, paddingVertical: 9, borderRadius: 999, alignItems: 'center', gap: 4 },
  postBtnText: { color: '#fff', fontWeight: '700', fontSize: 13 },
  tabs: { flexDirection: 'row', paddingHorizontal: SPACE.lg, gap: SPACE.sm, marginBottom: SPACE.sm },
  tab: { flex: 1, paddingVertical: 10, borderBottomWidth: 2, borderBottomColor: 'transparent', alignItems: 'center' },
  tabActive: { borderBottomColor: COLORS.primary },
  tabText: { color: COLORS.text3, fontWeight: '600' },
  tabTextActive: { color: COLORS.primary, fontWeight: '800' },
  list: { padding: SPACE.lg, gap: SPACE.sm, paddingBottom: 40 },
  card: { flexDirection: 'row', backgroundColor: '#fff', padding: SPACE.md, borderRadius: RADIUS.md, ...SHADOW.card, alignItems: 'center', gap: SPACE.md },
  cardTitle: { fontWeight: '700', color: COLORS.text, fontSize: 15 },
  cardSub: { color: COLORS.text3, fontSize: 12 },
  badge: { paddingHorizontal: 8, paddingVertical: 3, borderRadius: 999 },
  badgeText: { fontSize: 11, fontWeight: '700', textTransform: 'capitalize' },
  amount: { fontWeight: '800', color: COLORS.primary, fontSize: 16 },
  empty: { textAlign: 'center', color: COLORS.text3, marginTop: 40 },
});
