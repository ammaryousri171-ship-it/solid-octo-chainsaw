import React, { useEffect, useState } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, ActivityIndicator, Modal, TextInput } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { api, useAuth } from '@/src/auth';
import { useI18n } from '@/src/i18n';
import { COLORS, SPACE, RADIUS, SHADOW } from '@/src/theme';

const METHODS = [
  { id: 'card', label: 'Credit Card', icon: 'card' },
  { id: 'apple_pay', label: 'Apple Pay', icon: 'logo-apple' },
  { id: 'google_pay', label: 'Google Pay', icon: 'logo-google' },
  { id: 'stripe', label: 'Stripe', icon: 'card-outline' },
  { id: 'paypal', label: 'PayPal', icon: 'logo-paypal' },
  { id: 'bank_transfer', label: 'Bank Transfer', icon: 'business' },
];

export default function BookingDetail() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { token, user } = useAuth();
  const { t } = useI18n();
  const router = useRouter();
  const [b, setB] = useState<any>(null);
  const [showPay, setShowPay] = useState(false);
  const [showRate, setShowRate] = useState(false);
  const [method, setMethod] = useState('card');
  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState('');

  const load = async () => {
    if (!token) return;
    try {
      const list = await api('/bookings', {}, token);
      setB(list.find((x: any) => x.id === id));
    } catch {}
  };
  useEffect(() => { load(); }, [id, token]);

  if (!b) return <SafeAreaView style={styles.bg}><ActivityIndicator color={COLORS.primary} style={{ marginTop: 60 }} /></SafeAreaView>;

  const pay = async () => {
    try {
      await api('/payments', { method: 'POST', body: JSON.stringify({ booking_id: b.id, amount: b.amount, method }) }, token);
      setShowPay(false); load();
    } catch (e: any) { alert(e.message); }
  };

  const updateStatus = async (s: string) => {
    try { await api(`/bookings/${b.id}/status?status_val=${s}`, { method: 'POST' }, token); load(); }
    catch (e: any) { alert(e.message); }
  };

  const submitReview = async () => {
    try {
      await api('/reviews', { method: 'POST', body: JSON.stringify({ worker_id: b.worker_id, booking_id: b.id, rating, comment }) }, token);
      setShowRate(false);
    } catch (e: any) { alert(e.message); }
  };

  const isClient = user?.id === b.client_id;
  const isWorker = user?.id === b.worker_id;

  return (
    <SafeAreaView style={styles.bg} edges={['top']}>
      <View style={styles.headerBar}>
        <TouchableOpacity onPress={() => router.back()} testID="back-btn"><Ionicons name="chevron-back" size={26} color={COLORS.text} /></TouchableOpacity>
        <Text style={styles.headerTitle}>{t('my_bookings')}</Text>
      </View>
      <ScrollView contentContainerStyle={{ padding: SPACE.lg, gap: SPACE.md }}>
        <View style={styles.card}>
          <Text style={styles.title}>{b.job_title}</Text>
          <Text style={styles.sub}>{isClient ? b.worker_name : b.client_name} • {b.city}</Text>
          <View style={{ flexDirection: 'row', gap: 6 }}>
            <View style={styles.badge}><Text style={{ color: COLORS.primary, fontWeight: '700' }}>{t(b.status)}</Text></View>
            <View style={[styles.badge, { backgroundColor: b.payment_status === 'paid' ? COLORS.success + '22' : COLORS.error + '22' }]}>
              <Text style={{ color: b.payment_status === 'paid' ? COLORS.success : COLORS.error, fontWeight: '700' }}>
                {b.payment_status === 'paid' ? t('paid') : t('unpaid')}
              </Text>
            </View>
          </View>
          <Text style={styles.body}>{b.description}</Text>
          <View style={styles.invoice}>
            <Text style={{ color: COLORS.text3 }}>{t('amount')}</Text>
            <Text style={styles.amount}>${b.amount}</Text>
          </View>
        </View>

        <View style={{ gap: SPACE.sm }}>
          {isClient && b.payment_status !== 'paid' && (
            <TouchableOpacity style={styles.cta} onPress={() => setShowPay(true)} testID="pay-now-btn"><Text style={styles.ctaText}>{t('pay_now')}</Text></TouchableOpacity>
          )}
          {isWorker && b.status === 'accepted' && (
            <TouchableOpacity style={[styles.cta, { backgroundColor: COLORS.warning }]} onPress={() => updateStatus('in_progress')} testID="start-work-btn">
              <Text style={styles.ctaText}>Start Work</Text>
            </TouchableOpacity>
          )}
          {(isClient || isWorker) && ['accepted', 'in_progress'].includes(b.status) && (
            <TouchableOpacity style={[styles.cta, { backgroundColor: COLORS.success }]} onPress={() => updateStatus('completed')} testID="complete-btn">
              <Text style={styles.ctaText}>{t('mark_complete')}</Text>
            </TouchableOpacity>
          )}
          {isClient && b.status === 'completed' && (
            <TouchableOpacity style={[styles.cta, { backgroundColor: COLORS.star }]} onPress={() => setShowRate(true)} testID="rate-btn">
              <Text style={styles.ctaText}>{t('leave_review')}</Text>
            </TouchableOpacity>
          )}
          <TouchableOpacity style={[styles.cta, { backgroundColor: COLORS.primaryLight }]} onPress={() => router.push(`/chat/${isClient ? b.worker_id : b.client_id}?name=${encodeURIComponent(isClient ? b.worker_name : b.client_name)}`)} testID="chat-btn">
            <Text style={[styles.ctaText, { color: COLORS.primary }]}>{t('chat_now')}</Text>
          </TouchableOpacity>
        </View>
      </ScrollView>

      <Modal visible={showPay} animationType="slide" transparent onRequestClose={() => setShowPay(false)}>
        <View style={styles.modalBg}><ScrollView style={styles.modal} contentContainerStyle={{ gap: SPACE.sm, paddingBottom: SPACE.lg }} keyboardShouldPersistTaps="handled">
          <Text style={styles.modalTitle}>{t('payment_method')}</Text>
          {METHODS.map((m) => (
            <TouchableOpacity key={m.id} style={[styles.payRow, method === m.id && { borderColor: COLORS.primary, backgroundColor: COLORS.primaryLight }]} onPress={() => setMethod(m.id)} testID={`pay-${m.id}`}>
              <Ionicons name={m.icon as any} size={22} color={COLORS.text} />
              <Text style={{ flex: 1, fontWeight: '600' }}>{m.label}</Text>
              {method === m.id && <Ionicons name="checkmark-circle" size={22} color={COLORS.primary} />}
            </TouchableOpacity>
          ))}
          <TouchableOpacity style={styles.cta} onPress={pay} testID="confirm-payment-btn"><Text style={styles.ctaText}>{t('pay_now')} ${b.amount}</Text></TouchableOpacity>
        </ScrollView></View>
      </Modal>

      <Modal visible={showRate} animationType="slide" transparent onRequestClose={() => setShowRate(false)}>
        <View style={styles.modalBg}><ScrollView style={styles.modal} contentContainerStyle={{ gap: SPACE.sm, paddingBottom: SPACE.lg }} keyboardShouldPersistTaps="handled">
          <Text style={styles.modalTitle}>{t('rate_worker')}</Text>
          <View style={{ flexDirection: 'row', justifyContent: 'center', gap: 6 }}>
            {[1, 2, 3, 4, 5].map((n) => (
              <TouchableOpacity key={n} onPress={() => setRating(n)} testID={`star-${n}`}>
                <Ionicons name="star" size={36} color={n <= rating ? COLORS.star : COLORS.border} />
              </TouchableOpacity>
            ))}
          </View>
          <TextInput style={[styles.input, { height: 100 }]} multiline placeholder={t('your_review')} value={comment} onChangeText={setComment} testID="review-input" />
          <TouchableOpacity style={styles.cta} onPress={submitReview} testID="submit-review-btn"><Text style={styles.ctaText}>{t('submit_review')}</Text></TouchableOpacity>
        </ScrollView></View>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  bg: { flex: 1, backgroundColor: COLORS.bg },
  headerBar: { flexDirection: 'row', alignItems: 'center', gap: SPACE.sm, padding: SPACE.md },
  headerTitle: { fontSize: 18, fontWeight: '800', color: COLORS.text },
  card: { backgroundColor: '#fff', padding: SPACE.lg, borderRadius: RADIUS.md, gap: 8, ...SHADOW.card },
  title: { fontSize: 20, fontWeight: '800', color: COLORS.text },
  sub: { color: COLORS.text3 },
  body: { color: COLORS.text2, lineHeight: 22 },
  badge: { backgroundColor: COLORS.primaryLight, paddingHorizontal: 10, paddingVertical: 4, borderRadius: 999 },
  invoice: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', borderTopWidth: 1, borderTopColor: COLORS.border, paddingTop: SPACE.md, marginTop: 4 },
  amount: { fontSize: 24, fontWeight: '800', color: COLORS.primary },
  cta: { padding: 16, borderRadius: RADIUS.md, alignItems: 'center', backgroundColor: COLORS.primary },
  ctaText: { color: '#fff', fontWeight: '800', fontSize: 15 },
  modalBg: { flex: 1, backgroundColor: 'rgba(0,0,0,0.5)', justifyContent: 'flex-end' },
  modal: { backgroundColor: '#fff', padding: SPACE.lg, borderTopLeftRadius: 24, borderTopRightRadius: 24, maxHeight: '88%' },
  modalTitle: { fontSize: 20, fontWeight: '800', color: COLORS.text, marginBottom: 4 },
  payRow: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 14, borderRadius: RADIUS.md, borderWidth: 1.5, borderColor: COLORS.border },
  input: { borderWidth: 1, borderColor: COLORS.border, borderRadius: RADIUS.md, padding: 12, color: COLORS.text },
});
