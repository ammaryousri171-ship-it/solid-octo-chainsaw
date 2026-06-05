import React, { useState, useEffect } from 'react';
import { View, Text, TextInput, TouchableOpacity, StyleSheet, ScrollView, ActivityIndicator } from 'react-native';
import { useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { api, useAuth } from '@/src/auth';
import { useI18n } from '@/src/i18n';
import { COLORS, SPACE, RADIUS } from '@/src/theme';

export default function WorkerEdit() {
  const { user, token, refreshUser } = useAuth();
  const { t, lang } = useI18n();
  const router = useRouter();
  const wp = user?.worker_profile || {};
  const [form, setForm] = useState({
    category: wp.category || 'general',
    skills: (wp.skills || []).join(', '),
    experience_years: String(wp.experience_years || 0),
    bio: wp.bio || '',
    hourly_rate: String(wp.hourly_rate || 0),
    city: wp.city || '',
    available: wp.available !== false,
  });
  const [cats, setCats] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => { api('/categories').then(setCats); }, []);

  const save = async () => {
    setLoading(true);
    try {
      await api('/auth/me', {
        method: 'PUT',
        body: JSON.stringify({
          worker_profile: {
            ...wp,
            category: form.category,
            skills: form.skills.split(',').map((s) => s.trim()).filter(Boolean),
            experience_years: parseInt(form.experience_years) || 0,
            bio: form.bio,
            hourly_rate: parseFloat(form.hourly_rate) || 0,
            city: form.city,
            available: form.available,
          },
        }),
      }, token);
      await refreshUser();
      router.back();
    } catch (e: any) { alert(e.message); }
    setLoading(false);
  };

  const catName = (c: any) => c[`name_${lang}`] || c.name_en;

  return (
    <SafeAreaView style={styles.bg} edges={['top']}>
      <View style={styles.header}>
        <TouchableOpacity onPress={() => router.back()} testID="back-btn"><Ionicons name="chevron-back" size={26} color={COLORS.text} /></TouchableOpacity>
        <Text style={styles.title}>{t('edit_profile')}</Text>
      </View>
      <ScrollView contentContainerStyle={{ padding: SPACE.lg, gap: SPACE.md, paddingBottom: 60 }}>
        <Text style={styles.label}>{t('category')}</Text>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6 }}>
          {cats.map((c) => (
            <TouchableOpacity key={c.id} style={[styles.chip, form.category === c.id && styles.chipActive]} onPress={() => setForm({ ...form, category: c.id })}>
              <Text style={[styles.chipText, form.category === c.id && { color: '#fff' }]}>{catName(c)}</Text>
            </TouchableOpacity>
          ))}
        </ScrollView>
        <TextInput style={styles.input} placeholder={t('city')} value={form.city} onChangeText={(v) => setForm({ ...form, city: v })} />
        <TextInput style={styles.input} placeholder="Skills (comma separated)" value={form.skills} onChangeText={(v) => setForm({ ...form, skills: v })} />
        <TextInput style={styles.input} placeholder={`${t('experience')} (${t('years')})`} keyboardType="numeric" value={form.experience_years} onChangeText={(v) => setForm({ ...form, experience_years: v })} />
        <TextInput style={styles.input} placeholder={t('hourly_rate')} keyboardType="numeric" value={form.hourly_rate} onChangeText={(v) => setForm({ ...form, hourly_rate: v })} />
        <TextInput style={[styles.input, { height: 100 }]} multiline placeholder={t('bio')} value={form.bio} onChangeText={(v) => setForm({ ...form, bio: v })} />

        <TouchableOpacity style={[styles.row, form.available && { borderColor: COLORS.success, backgroundColor: COLORS.success + '11' }]} onPress={() => setForm({ ...form, available: !form.available })}>
          <Ionicons name={form.available ? 'checkmark-circle' : 'close-circle'} size={22} color={form.available ? COLORS.success : COLORS.text3} />
          <Text style={{ fontWeight: '700' }}>{form.available ? t('available') : t('unavailable')}</Text>
        </TouchableOpacity>

        <TouchableOpacity style={styles.cta} onPress={save} disabled={loading} testID="save-profile-btn">
          {loading ? <ActivityIndicator color="#fff" /> : <Text style={{ color: '#fff', fontWeight: '800', fontSize: 16 }}>{t('save')}</Text>}
        </TouchableOpacity>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  bg: { flex: 1, backgroundColor: COLORS.bg },
  header: { flexDirection: 'row', alignItems: 'center', gap: SPACE.sm, padding: SPACE.md },
  title: { fontSize: 20, fontWeight: '800', color: COLORS.text },
  label: { fontWeight: '700', color: COLORS.text2 },
  input: { backgroundColor: '#fff', borderWidth: 1, borderColor: COLORS.border, borderRadius: RADIUS.md, padding: 14, fontSize: 15, color: COLORS.text },
  chip: { paddingHorizontal: 14, paddingVertical: 8, borderRadius: 999, borderWidth: 1, borderColor: COLORS.border, backgroundColor: '#fff', flexShrink: 0 },
  chipActive: { backgroundColor: COLORS.primary, borderColor: COLORS.primary },
  chipText: { color: COLORS.text2, fontWeight: '600' },
  row: { flexDirection: 'row', alignItems: 'center', gap: 8, padding: 14, borderRadius: RADIUS.md, borderWidth: 1.5, borderColor: COLORS.border, backgroundColor: '#fff' },
  cta: { backgroundColor: COLORS.primary, padding: 16, borderRadius: RADIUS.md, alignItems: 'center', marginTop: SPACE.sm },
});
