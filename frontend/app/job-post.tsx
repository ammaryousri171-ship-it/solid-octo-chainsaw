import React, { useState, useEffect } from 'react';
import { View, Text, TextInput, TouchableOpacity, StyleSheet, ScrollView, ActivityIndicator } from 'react-native';
import { useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { api, useAuth } from '@/src/auth';
import { useI18n } from '@/src/i18n';
import { COLORS, SPACE, RADIUS, SHADOW } from '@/src/theme';

export default function JobPost() {
  const { token } = useAuth();
  const { t, lang } = useI18n();
  const router = useRouter();
  const [cats, setCats] = useState<any[]>([]);
  const [form, setForm] = useState({ title: '', description: '', category: '', budget: '', city: '', urgency: 'normal' });
  const [ai, setAi] = useState<any>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => { api('/categories').then(setCats); }, []);

  const fetchAI = async () => {
    if (!form.description || !form.category) return;
    setLoading(true); setAi(null);
    try {
      const r = await api('/ai/recommend-workers', {
        method: 'POST',
        body: JSON.stringify({ job_description: form.description, category: form.category, city: form.city }),
      }, token);
      setAi(r);
    } catch (e: any) { console.log(e); }
    setLoading(false);
  };

  const submit = async () => {
    try {
      const j = await api('/jobs', {
        method: 'POST',
        body: JSON.stringify({ ...form, budget: parseFloat(form.budget) || 0 }),
      }, token);
      router.replace(`/job/${j.id}`);
    } catch (e: any) { alert(e.message); }
  };

  const catName = (c: any) => c[`name_${lang}`] || c.name_en;

  return (
    <SafeAreaView style={styles.bg} edges={['top']}>
      <ScrollView contentContainerStyle={{ padding: SPACE.lg, gap: SPACE.md, paddingBottom: 60 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: SPACE.sm }}>
          <TouchableOpacity onPress={() => router.back()} testID="back-btn"><Ionicons name="chevron-back" size={26} color={COLORS.text} /></TouchableOpacity>
          <Text style={styles.title}>{t('post_job')}</Text>
        </View>

        <TextInput style={styles.input} placeholder={t('job_title')} value={form.title} onChangeText={(v) => setForm({ ...form, title: v })} testID="job-title-input" />
        <TextInput style={[styles.input, { height: 100 }]} multiline placeholder={t('description')} value={form.description} onChangeText={(v) => setForm({ ...form, description: v })} testID="job-desc-input" />

        <Text style={styles.label}>{t('category')}</Text>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6 }}>
          {cats.map((c) => (
            <TouchableOpacity key={c.id} style={[styles.chip, form.category === c.id && styles.chipActive]} onPress={() => setForm({ ...form, category: c.id })} testID={`job-cat-${c.id}`}>
              <Text style={[styles.chipText, form.category === c.id && { color: '#fff' }]}>{catName(c)}</Text>
            </TouchableOpacity>
          ))}
        </ScrollView>

        <TextInput style={styles.input} placeholder={t('budget')} keyboardType="numeric" value={form.budget} onChangeText={(v) => setForm({ ...form, budget: v })} testID="job-budget-input" />
        <TextInput style={styles.input} placeholder={t('city')} value={form.city} onChangeText={(v) => setForm({ ...form, city: v })} testID="job-city-input" />

        <TouchableOpacity style={styles.aiBtn} onPress={fetchAI} disabled={loading} testID="ai-recommend-btn">
          {loading ? <ActivityIndicator color="#fff" /> :
            <><Ionicons name="sparkles" size={18} color="#fff" /><Text style={{ color: '#fff', fontWeight: '800' }}>{t('ai_recommended')}</Text></>}
        </TouchableOpacity>

        {ai && (
          <View style={styles.aiBox}>
            <Text style={styles.aiTitle}>{t('ai_recommended')}</Text>
            {ai.rationale ? <Text style={{ color: COLORS.text3, marginBottom: 6 }}>{ai.rationale}</Text> : null}
            {(ai.recommendations || []).map((w: any) => (
              <TouchableOpacity key={w.id} style={styles.aiRow} onPress={() => router.push(`/worker/${w.id}`)} testID={`ai-worker-${w.id}`}>
                <View style={styles.aiAvatar}><Text style={{ color: COLORS.primary, fontWeight: '800' }}>{w.full_name[0]}</Text></View>
                <View style={{ flex: 1 }}>
                  <Text style={{ fontWeight: '700' }}>{w.full_name}</Text>
                  <Text style={{ color: COLORS.text3, fontSize: 12 }} numberOfLines={2}>{w.ai_reason}</Text>
                </View>
                <View style={styles.scoreBadge}><Text style={{ color: COLORS.primary, fontWeight: '800' }}>{w.ai_score}</Text></View>
              </TouchableOpacity>
            ))}
          </View>
        )}

        <TouchableOpacity style={styles.cta} onPress={submit} testID="job-submit-btn">
          <Text style={{ color: '#fff', fontWeight: '800', fontSize: 16 }}>{t('submit')}</Text>
        </TouchableOpacity>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  bg: { flex: 1, backgroundColor: COLORS.bg },
  title: { fontSize: 22, fontWeight: '800', color: COLORS.text },
  input: { backgroundColor: '#fff', borderWidth: 1, borderColor: COLORS.border, borderRadius: RADIUS.md, padding: 14, fontSize: 15, color: COLORS.text },
  label: { fontWeight: '700', color: COLORS.text2, marginTop: 4 },
  chip: { paddingHorizontal: 14, paddingVertical: 8, borderRadius: 999, borderWidth: 1, borderColor: COLORS.border, backgroundColor: '#fff', flexShrink: 0 },
  chipActive: { backgroundColor: COLORS.primary, borderColor: COLORS.primary },
  chipText: { color: COLORS.text2, fontWeight: '600' },
  aiBtn: { flexDirection: 'row', backgroundColor: '#8B5CF6', padding: 14, borderRadius: RADIUS.md, alignItems: 'center', justifyContent: 'center', gap: 6 },
  aiBox: { backgroundColor: '#fff', padding: SPACE.md, borderRadius: RADIUS.md, gap: 8, ...SHADOW.card },
  aiTitle: { fontWeight: '800', color: COLORS.text, fontSize: 15 },
  aiRow: { flexDirection: 'row', alignItems: 'center', gap: 10, padding: 8, borderRadius: RADIUS.sm, backgroundColor: COLORS.bg },
  aiAvatar: { width: 36, height: 36, borderRadius: 18, backgroundColor: COLORS.primaryLight, alignItems: 'center', justifyContent: 'center' },
  scoreBadge: { width: 38, height: 38, borderRadius: 19, backgroundColor: COLORS.primaryLight, alignItems: 'center', justifyContent: 'center' },
  cta: { backgroundColor: COLORS.primary, padding: 16, borderRadius: RADIUS.md, alignItems: 'center', marginTop: SPACE.md },
});
