import React, { useEffect, useState } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, TextInput, ActivityIndicator, Modal } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { api, useAuth } from '@/src/auth';
import { useI18n } from '@/src/i18n';
import { COLORS, SPACE, RADIUS, SHADOW } from '@/src/theme';

export default function JobDetail() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { token, user } = useAuth();
  const { t } = useI18n();
  const router = useRouter();
  const [job, setJob] = useState<any>(null);
  const [showBid, setShowBid] = useState(false);
  const [bidForm, setBidForm] = useState({ amount: '', message: '', estimated_days: '1' });

  const load = async () => { try { setJob(await api(`/jobs/${id}`, {}, token)); } catch {} };
  useEffect(() => { load(); }, [id]);

  if (!job) return <SafeAreaView style={styles.bg}><ActivityIndicator color={COLORS.primary} style={{ marginTop: 60 }} /></SafeAreaView>;

  const placeBid = async () => {
    try {
      await api(`/jobs/${id}/bid`, { method: 'POST', body: JSON.stringify({
        job_id: id, amount: parseFloat(bidForm.amount) || 0,
        message: bidForm.message, estimated_days: parseInt(bidForm.estimated_days) || 1,
      }) }, token);
      setShowBid(false); load();
    } catch (e: any) { alert(e.message); }
  };

  const acceptBid = async (bidId: string) => {
    try { await api(`/jobs/${id}/accept-bid/${bidId}`, { method: 'POST' }, token); load(); }
    catch (e: any) { alert(e.message); }
  };

  const isOwner = user?.id === job.client_id;
  const canBid = user?.role === 'worker' && job.status === 'open';

  return (
    <SafeAreaView style={styles.bg} edges={['top']}>
      <View style={styles.headerBar}>
        <TouchableOpacity onPress={() => router.back()} testID="back-btn"><Ionicons name="chevron-back" size={26} color={COLORS.text} /></TouchableOpacity>
        <Text style={styles.headerTitle}>{t('job_details')}</Text>
      </View>
      <ScrollView contentContainerStyle={{ padding: SPACE.lg, gap: SPACE.md, paddingBottom: 100 }}>
        <View style={styles.card}>
          <Text style={styles.title}>{job.title}</Text>
          <Text style={styles.sub}>{job.category} • {job.city}</Text>
          <Text style={styles.budget}>${job.budget}</Text>
          <Text style={styles.body}>{job.description}</Text>
          <View style={[styles.statusBadge, { backgroundColor: COLORS.primaryLight }]}>
            <Text style={{ color: COLORS.primary, fontWeight: '700' }}>{job.status}</Text>
          </View>
        </View>

        <Text style={styles.sectionTitle}>{t('bids')} ({job.bids?.length || 0})</Text>
        {(job.bids || []).map((b: any) => (
          <View key={b.id} style={styles.bid}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
              <View style={styles.avatar}><Text style={{ color: COLORS.primary, fontWeight: '800' }}>{b.worker_name[0]}</Text></View>
              <View style={{ flex: 1 }}>
                <Text style={{ fontWeight: '700' }}>{b.worker_name}</Text>
                <Text style={{ color: COLORS.text3, fontSize: 12 }}>⭐ {b.worker_rating?.toFixed(1) || '—'} · {b.estimated_days} {t('days')}</Text>
              </View>
              <Text style={{ fontWeight: '800', color: COLORS.primary, fontSize: 16 }}>${b.amount}</Text>
            </View>
            {b.message ? <Text style={{ color: COLORS.text2, marginTop: 6 }}>{b.message}</Text> : null}
            {isOwner && job.status === 'open' && (
              <TouchableOpacity style={styles.acceptBtn} onPress={() => acceptBid(b.id)} testID={`accept-bid-${b.id}`}>
                <Text style={{ color: '#fff', fontWeight: '700' }}>{t('accept_bid')}</Text>
              </TouchableOpacity>
            )}
          </View>
        ))}
      </ScrollView>

      {canBid && (
        <View style={styles.bottom}>
          <TouchableOpacity style={styles.cta} onPress={() => setShowBid(true)} testID="place-bid-btn">
            <Text style={{ color: '#fff', fontWeight: '800', fontSize: 16 }}>{t('place_bid')}</Text>
          </TouchableOpacity>
        </View>
      )}

      <Modal visible={showBid} animationType="slide" transparent onRequestClose={() => setShowBid(false)}>
        <View style={styles.modalBg}>
          <ScrollView style={styles.modal} contentContainerStyle={{ gap: SPACE.sm, paddingBottom: SPACE.lg }} keyboardShouldPersistTaps="handled">
            <Text style={styles.modalTitle}>{t('place_bid')}</Text>
            <TextInput style={styles.input} placeholder={t('bid_amount')} keyboardType="numeric" value={bidForm.amount} onChangeText={(v) => setBidForm({ ...bidForm, amount: v })} testID="bid-amount-input" />
            <TextInput style={styles.input} placeholder={t('estimated_days')} keyboardType="numeric" value={bidForm.estimated_days} onChangeText={(v) => setBidForm({ ...bidForm, estimated_days: v })} testID="bid-days-input" />
            <TextInput style={[styles.input, { height: 80 }]} multiline placeholder={t('bid_message')} value={bidForm.message} onChangeText={(v) => setBidForm({ ...bidForm, message: v })} testID="bid-message-input" />
            <View style={{ flexDirection: 'row', gap: SPACE.sm }}>
              <TouchableOpacity style={[styles.modalBtn, { backgroundColor: COLORS.border }]} onPress={() => setShowBid(false)}><Text style={{ fontWeight: '700' }}>{t('cancel')}</Text></TouchableOpacity>
              <TouchableOpacity style={[styles.modalBtn, { backgroundColor: COLORS.primary }]} onPress={placeBid} testID="bid-submit-btn"><Text style={{ color: '#fff', fontWeight: '800' }}>{t('submit')}</Text></TouchableOpacity>
            </View>
          </ScrollView>
        </View>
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
  sub: { color: COLORS.text3, textTransform: 'capitalize' },
  budget: { fontSize: 28, fontWeight: '800', color: COLORS.primary },
  body: { color: COLORS.text2, lineHeight: 22 },
  statusBadge: { alignSelf: 'flex-start', paddingHorizontal: 12, paddingVertical: 4, borderRadius: 999 },
  sectionTitle: { fontSize: 18, fontWeight: '800', color: COLORS.text },
  bid: { backgroundColor: '#fff', padding: SPACE.md, borderRadius: RADIUS.md, ...SHADOW.card },
  avatar: { width: 40, height: 40, borderRadius: 20, backgroundColor: COLORS.primaryLight, alignItems: 'center', justifyContent: 'center' },
  acceptBtn: { backgroundColor: COLORS.success, padding: 10, borderRadius: RADIUS.sm, alignItems: 'center', marginTop: 8 },
  bottom: { position: 'absolute', bottom: 0, left: 0, right: 0, padding: SPACE.lg, backgroundColor: '#fff', borderTopWidth: 1, borderTopColor: COLORS.border },
  cta: { backgroundColor: COLORS.primary, padding: 16, borderRadius: RADIUS.md, alignItems: 'center' },
  modalBg: { flex: 1, backgroundColor: 'rgba(0,0,0,0.5)', justifyContent: 'flex-end' },
  modal: { backgroundColor: '#fff', padding: SPACE.lg, borderTopLeftRadius: 24, borderTopRightRadius: 24, maxHeight: '88%' },
  modalTitle: { fontSize: 20, fontWeight: '800', color: COLORS.text, marginBottom: 4 },
  input: { borderWidth: 1, borderColor: COLORS.border, borderRadius: RADIUS.md, padding: 12, color: COLORS.text },
  modalBtn: { flex: 1, padding: 14, borderRadius: RADIUS.md, alignItems: 'center', marginTop: 4 },
});
