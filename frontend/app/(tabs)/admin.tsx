import React, { useEffect, useState } from 'react';
import { View, Text, StyleSheet, ScrollView, ActivityIndicator } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { api, useAuth } from '@/src/auth';
import { useI18n } from '@/src/i18n';
import { COLORS, SPACE, RADIUS, SHADOW } from '@/src/theme';

export default function AdminTab() {
  const { token } = useAuth();
  const { t } = useI18n();
  const [stats, setStats] = useState<any>(null);

  useEffect(() => { api('/admin/stats', {}, token).then(setStats).catch(() => {}); }, [token]);

  if (!stats) return <SafeAreaView style={styles.bg}><ActivityIndicator color={COLORS.primary} style={{ marginTop: 60 }} /></SafeAreaView>;

  const cards = [
    { label: t('total_users'), value: stats.users, icon: 'people', color: COLORS.primary },
    { label: 'Workers', value: stats.workers, icon: 'hammer', color: COLORS.warning },
    { label: 'Clients', value: stats.clients, icon: 'home', color: COLORS.info },
    { label: t('total_jobs'), value: stats.jobs, icon: 'briefcase', color: COLORS.success },
    { label: t('total_bookings'), value: stats.bookings, icon: 'calendar', color: '#8B5CF6' },
    { label: t('revenue'), value: `$${stats.revenue.toFixed(2)}`, icon: 'cash', color: COLORS.success },
  ];

  return (
    <SafeAreaView style={styles.bg} edges={['top']}>
      <ScrollView contentContainerStyle={{ padding: SPACE.lg, paddingBottom: 40 }}>
        <Text style={styles.title}>{t('admin_dashboard')}</Text>
        <View style={styles.grid}>
          {cards.map((c) => (
            <View key={c.label} style={styles.card}>
              <View style={[styles.cardIcon, { backgroundColor: c.color + '22' }]}>
                <Ionicons name={c.icon as any} size={20} color={c.color} />
              </View>
              <Text style={styles.cardLabel}>{c.label}</Text>
              <Text style={styles.cardValue}>{c.value}</Text>
            </View>
          ))}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  bg: { flex: 1, backgroundColor: COLORS.bg },
  title: { fontSize: 24, fontWeight: '800', color: COLORS.text, marginBottom: SPACE.lg },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: SPACE.md },
  card: { width: '47%', backgroundColor: '#fff', padding: SPACE.lg, borderRadius: RADIUS.md, gap: 6, ...SHADOW.card },
  cardIcon: { width: 36, height: 36, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  cardLabel: { color: COLORS.text3, fontSize: 13, marginTop: 4 },
  cardValue: { color: COLORS.text, fontWeight: '800', fontSize: 22 },
});
