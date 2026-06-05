import React, { useEffect, useState } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, TextInput, ActivityIndicator, Modal } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { api, useAuth } from '@/src/auth';
import { useI18n } from '@/src/i18n';
import { COLORS, SPACE, RADIUS, SHADOW } from '@/src/theme';

export default function WorkerDetail() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { token, user } = useAuth();
  const { t } = useI18n();
  const router = useRouter();
  const [w, setW] = useState<any>(null);
  const [showBook, setShowBook] = useState(false);
  const [form, setForm] = useState({ job_title: '', description: '', estimated_amount: '', city: '' });

  useEffect(() => { api(`/workers/${id}`, {}, token).then((d) => { setW(d); setForm((f) => ({ ...f, city: d.worker_profile?.city || '' })); }); }, [id, token]);

  if (!w) return <SafeAreaView style={styles.bg}><ActivityIndicator color={COLORS.primary} style={{ marginTop: 60 }} /></SafeAreaView>;
  const wp = w.worker_profile || {};

  const book = async () => {
    try {
      const b = await api('/bookings', {
        method: 'POST',
        body: JSON.stringify({
          worker_id: w.id, job_title: form.job_title, description: form.description,
          scheduled_date: new Date().toISOString(), city: form.city,
          estimated_amount: parseFloat(form.estimated_amount) || 0,
        }),
      }, token);
      setShowBook(false);
      router.push(`/booking/${b.id}`);
    } catch (e: any) { alert(e.message); }
  };

  return (
    <SafeAreaView style={styles.bg} edges={['top']}>
      <ScrollView contentContainerStyle={{ paddingBottom: 100 }}>
        <View style={styles.head}>
          <TouchableOpacity onPress={() => router.back()} style={styles.back}><Ionicons name="chevron-back" size={26} color={COLORS.text} /></TouchableOpacity>
          <View style={styles.avatar}><Text style={styles.avatarText}>{(w.full_name || '?')[0]}</Text></View>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
            <Text style={styles.name}>{w.full_name}</Text>
            <Ionicons name="checkmark-circle" size={18} color={COLORS.primary} />
          </View>
          <Text style={styles.cat}>{wp.category} • {wp.city}</Text>
          <View style={{ flexDirection: 'row', gap: 6, marginTop: 6 }}>
            <Ionicons name="star" size={16} color={COLORS.star} />
            <Text style={styles.rating}>{(w.rating_avg || 0).toFixed(1)} ({w.rating_count || 0} {t('reviews')})</Text>
          </View>
        </View>

        <View style={styles.statsRow}>
          <Stat label={t('experience')} value={`${wp.experience_years || 0} ${t('years')}`} />
          <Stat label={t('hourly_rate')} value={`$${wp.hourly_rate || 0}`} />
          <Stat label={t('available') } value={wp.available ? '✓' : '✗'} />
        </View>

        <Section title={t('bio')}><Text style={styles.body}>{wp.bio || '-'}</Text></Section>
        <Section title={t('skills')}>
          <View style={styles.tags}>
            {(wp.skills || []).map((s: string) => <View key={s} style={styles.tag}><Text style={styles.tagText}>{s}</Text></View>)}
          </View>
        </Section>
        <Section title={t('reviews')}>
          {(w.reviews || []).length === 0 ? <Text style={styles.body}>—</Text> :
            (w.reviews || []).map((r: any) => (
              <View key={r.id} style={styles.review}>
                <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                  <Text style={{ fontWeight: '700' }}>{r.client_name}</Text>
                  <View style={{ flexDirection: 'row', gap: 2 }}>
                    {[1, 2, 3, 4, 5].map((n) => <Ionicons key={n} name="star" size={12} color={n <= r.rating ? COLORS.star : COLORS.border} />)}
                  </View>
                </View>
                <Text style={styles.body}>{r.comment}</Text>
              </View>
            ))
          }
        </Section>
      </ScrollView>

      {user?.role === 'client' && (
        <View style={styles.bottom}>
          <TouchableOpacity style={styles.chatBtn} onPress={() => router.push(`/chat/${w.id}?name=${encodeURIComponent(w.full_name)}`)} testID="message-worker-btn">
            <Ionicons name="chatbubble-outline" size={20} color={COLORS.primary} />
            <Text style={{ color: COLORS.primary, fontWeight: '700' }}>{t('chat_now')}</Text>
          </TouchableOpacity>
          <TouchableOpacity style={styles.bookBtn} onPress={() => setShowBook(true)} testID="book-now-btn">
            <Text style={{ color: '#fff', fontWeight: '800' }}>{t('book_now')}</Text>
          </TouchableOpacity>
        </View>
      )}

      <Modal visible={showBook} animationType="slide" transparent onRequestClose={() => setShowBook(false)}>
        <View style={styles.modalBg}>
          <ScrollView style={styles.modal} contentContainerStyle={{ gap: SPACE.sm, paddingBottom: SPACE.lg }} keyboardShouldPersistTaps="handled">
            <Text style={styles.modalTitle}>{t('new_booking')}</Text>
            <TextInput style={styles.input} placeholder={t('job_title')} value={form.job_title} onChangeText={(v) => setForm({ ...form, job_title: v })} testID="booking-title-input" />
            <TextInput style={[styles.input, { height: 80 }]} placeholder={t('description')} multiline value={form.description} onChangeText={(v) => setForm({ ...form, description: v })} testID="booking-desc-input" />
            <TextInput style={styles.input} placeholder={t('city')} value={form.city} onChangeText={(v) => setForm({ ...form, city: v })} testID="booking-city-input" />
            <TextInput style={styles.input} placeholder={t('estimated_amount')} keyboardType="numeric" value={form.estimated_amount} onChangeText={(v) => setForm({ ...form, estimated_amount: v })} testID="booking-amount-input" />
            <View style={{ flexDirection: 'row', gap: SPACE.sm, marginTop: SPACE.sm }}>
              <TouchableOpacity style={[styles.modalBtn, { backgroundColor: COLORS.border }]} onPress={() => setShowBook(false)}><Text style={{ fontWeight: '700' }}>{t('cancel')}</Text></TouchableOpacity>
              <TouchableOpacity style={[styles.modalBtn, { backgroundColor: COLORS.primary }]} onPress={book} testID="confirm-booking-btn"><Text style={{ color: '#fff', fontWeight: '800' }}>{t('confirm_booking')}</Text></TouchableOpacity>
            </View>
          </ScrollView>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const Stat = ({ label, value }: any) => (
  <View style={styles.stat}><Text style={styles.statValue}>{value}</Text><Text style={styles.statLabel}>{label}</Text></View>
);
const Section = ({ title, children }: any) => (
  <View style={{ padding: SPACE.lg, paddingTop: SPACE.md }}>
    <Text style={styles.sectionTitle}>{title}</Text>
    {children}
  </View>
);

const styles = StyleSheet.create({
  bg: { flex: 1, backgroundColor: COLORS.bg },
  head: { alignItems: 'center', padding: SPACE.lg, backgroundColor: '#fff', gap: 4 },
  back: { position: 'absolute', top: SPACE.lg, left: SPACE.lg, zIndex: 10 },
  avatar: { width: 90, height: 90, borderRadius: 45, backgroundColor: COLORS.primaryLight, alignItems: 'center', justifyContent: 'center', marginTop: 30 },
  avatarText: { color: COLORS.primary, fontWeight: '800', fontSize: 34 },
  name: { fontSize: 22, fontWeight: '800', color: COLORS.text },
  cat: { color: COLORS.text3, textTransform: 'capitalize' },
  rating: { color: COLORS.text2, fontWeight: '600' },
  statsRow: { flexDirection: 'row', backgroundColor: '#fff', marginTop: 8, paddingVertical: SPACE.md, justifyContent: 'space-around' },
  stat: { alignItems: 'center', gap: 2 },
  statValue: { fontWeight: '800', color: COLORS.text, fontSize: 16 },
  statLabel: { color: COLORS.text3, fontSize: 11 },
  sectionTitle: { fontWeight: '800', color: COLORS.text, fontSize: 16, marginBottom: 8 },
  body: { color: COLORS.text2, lineHeight: 22 },
  tags: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  tag: { backgroundColor: COLORS.primaryLight, paddingHorizontal: 10, paddingVertical: 5, borderRadius: 999 },
  tagText: { color: COLORS.primary, fontWeight: '600', fontSize: 12 },
  review: { backgroundColor: '#fff', padding: SPACE.md, borderRadius: RADIUS.md, marginBottom: 8, gap: 4 },
  bottom: { position: 'absolute', bottom: 0, left: 0, right: 0, padding: SPACE.lg, flexDirection: 'row', gap: SPACE.sm, backgroundColor: '#fff', borderTopWidth: 1, borderTopColor: COLORS.border },
  chatBtn: { flex: 1, flexDirection: 'row', backgroundColor: COLORS.primaryLight, padding: 14, borderRadius: RADIUS.md, alignItems: 'center', justifyContent: 'center', gap: 6 },
  bookBtn: { flex: 1, backgroundColor: COLORS.primary, padding: 14, borderRadius: RADIUS.md, alignItems: 'center' },
  modalBg: { flex: 1, backgroundColor: 'rgba(0,0,0,0.5)', justifyContent: 'flex-end' },
  modal: { backgroundColor: '#fff', padding: SPACE.lg, borderTopLeftRadius: 24, borderTopRightRadius: 24, maxHeight: '88%' },
  modalTitle: { fontSize: 20, fontWeight: '800', color: COLORS.text, marginBottom: 4 },
  input: { borderWidth: 1, borderColor: COLORS.border, borderRadius: RADIUS.md, padding: 12, color: COLORS.text },
  modalBtn: { flex: 1, padding: 14, borderRadius: RADIUS.md, alignItems: 'center' },
});
