import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity, ScrollView, Image } from 'react-native';
import { useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useAuth } from '@/src/auth';
import { useI18n, Lang } from '@/src/i18n';
import { COLORS, SPACE, RADIUS, SHADOW } from '@/src/theme';

export default function ProfileTab() {
  const { user, logout } = useAuth();
  const { t, lang, setLang } = useI18n();
  const router = useRouter();

  const langs: { id: Lang; label: string }[] = [
    { id: 'en', label: 'English' },
    { id: 'ar', label: 'العربية' },
    { id: 'ur', label: 'اردو' },
  ];

  const doLogout = async () => { await logout(); router.replace('/'); };

  return (
    <SafeAreaView style={styles.bg} edges={['top']}>
      <ScrollView contentContainerStyle={{ paddingBottom: 40 }}>
        <View style={styles.header}>
          <View style={styles.avatar}><Text style={styles.avatarText}>{user?.full_name?.[0]}</Text></View>
          <Text style={styles.name}>{user?.full_name}</Text>
          <Text style={styles.sub}>{user?.email}</Text>
          <View style={styles.roleBadge}><Text style={styles.roleBadgeText}>{user?.role}</Text></View>
        </View>

        {user?.role === 'worker' && (
          <TouchableOpacity style={styles.row} onPress={() => router.push('/worker-edit')} testID="edit-worker-profile">
            <Ionicons name="briefcase-outline" size={20} color={COLORS.primary} />
            <Text style={styles.rowText}>{t('edit_profile')}</Text>
            <Ionicons name="chevron-forward" size={20} color={COLORS.text3} />
          </TouchableOpacity>
        )}

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>{t('language')}</Text>
          <View style={styles.langRow}>
            {langs.map((l) => (
              <TouchableOpacity key={l.id} style={[styles.langBtn, lang === l.id && styles.langActive]} onPress={() => setLang(l.id)} testID={`profile-lang-${l.id}`}>
                <Text style={[styles.langText, lang === l.id && styles.langTextActive]}>{l.label}</Text>
              </TouchableOpacity>
            ))}
          </View>
        </View>

        <TouchableOpacity style={[styles.row, { borderColor: COLORS.error + '33' }]} onPress={doLogout} testID="logout-btn">
          <Ionicons name="log-out-outline" size={20} color={COLORS.error} />
          <Text style={[styles.rowText, { color: COLORS.error }]}>{t('logout')}</Text>
        </TouchableOpacity>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  bg: { flex: 1, backgroundColor: COLORS.bg },
  header: { alignItems: 'center', padding: SPACE.xl, gap: 8 },
  avatar: { width: 96, height: 96, borderRadius: 48, backgroundColor: COLORS.primaryLight, alignItems: 'center', justifyContent: 'center' },
  avatarText: { color: COLORS.primary, fontWeight: '800', fontSize: 38 },
  name: { fontSize: 22, fontWeight: '800', color: COLORS.text },
  sub: { color: COLORS.text3 },
  roleBadge: { backgroundColor: COLORS.primaryLight, paddingHorizontal: 12, paddingVertical: 4, borderRadius: 999, marginTop: 4 },
  roleBadgeText: { color: COLORS.primary, fontWeight: '700', textTransform: 'capitalize' },
  row: { flexDirection: 'row', alignItems: 'center', backgroundColor: '#fff', padding: SPACE.md, borderRadius: RADIUS.md, gap: SPACE.md, marginHorizontal: SPACE.lg, marginBottom: SPACE.sm, borderWidth: 1, borderColor: COLORS.border },
  rowText: { flex: 1, fontWeight: '600', color: COLORS.text, fontSize: 15 },
  section: { padding: SPACE.lg, gap: SPACE.sm },
  sectionTitle: { fontWeight: '800', color: COLORS.text, fontSize: 16, marginBottom: SPACE.xs },
  langRow: { flexDirection: 'row', gap: SPACE.sm },
  langBtn: { flex: 1, padding: 12, borderRadius: RADIUS.md, borderWidth: 1.5, borderColor: COLORS.border, backgroundColor: '#fff', alignItems: 'center' },
  langActive: { borderColor: COLORS.primary, backgroundColor: COLORS.primaryLight },
  langText: { color: COLORS.text2, fontWeight: '600' },
  langTextActive: { color: COLORS.primary, fontWeight: '800' },
});
