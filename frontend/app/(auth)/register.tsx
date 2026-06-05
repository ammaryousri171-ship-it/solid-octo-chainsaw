import React, { useState } from 'react';
import { View, Text, TextInput, TouchableOpacity, StyleSheet, ScrollView, KeyboardAvoidingView, Platform, ActivityIndicator } from 'react-native';
import { useRouter, Link } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useAuth } from '@/src/auth';
import { useI18n } from '@/src/i18n';
import { COLORS, SPACE, RADIUS } from '@/src/theme';

export default function Register() {
  const { register } = useAuth();
  const { t, lang } = useI18n();
  const router = useRouter();
  const [form, setForm] = useState({ full_name: '', email: '', password: '', phone: '', role: 'client' as 'client' | 'worker' });
  const [err, setErr] = useState('');
  const [loading, setLoading] = useState(false);

  const onChange = (k: string, v: any) => setForm({ ...form, [k]: v });

  const onSubmit = async () => {
    setErr(''); setLoading(true);
    try {
      await register({ ...form, language: lang });
      router.replace('/(tabs)/home');
    } catch (e: any) { setErr(e.message); }
    setLoading(false);
  };

  return (
    <SafeAreaView style={styles.bg} edges={['top', 'bottom']}>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1 }}>
        <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
          <TouchableOpacity onPress={() => router.back()} style={styles.back} testID="register-back-btn"><Ionicons name="chevron-back" size={26} color={COLORS.text} /></TouchableOpacity>
          <Text style={styles.h1}>{t('create_account')}</Text>

          <Text style={styles.label}>{t('select_role')}</Text>
          <View style={styles.roleRow}>
            {(['client', 'worker'] as const).map((r) => (
              <TouchableOpacity key={r} style={[styles.role, form.role === r && styles.roleActive]} onPress={() => onChange('role', r)} testID={`role-${r}`}>
                <Ionicons name={r === 'client' ? 'home-outline' : 'hammer-outline'} size={22} color={form.role === r ? COLORS.primary : COLORS.text3} />
                <Text style={[styles.roleText, form.role === r && { color: COLORS.primary, fontWeight: '800' }]}>{t(r === 'client' ? 'role_client' : 'role_worker')}</Text>
              </TouchableOpacity>
            ))}
          </View>

          <View style={styles.field}><Text style={styles.label}>{t('full_name')}</Text>
            <TextInput style={styles.input} value={form.full_name} onChangeText={(v) => onChange('full_name', v)} testID="register-name-input" /></View>
          <View style={styles.field}><Text style={styles.label}>{t('email')}</Text>
            <TextInput style={styles.input} value={form.email} onChangeText={(v) => onChange('email', v)} autoCapitalize="none" keyboardType="email-address" testID="register-email-input" /></View>
          <View style={styles.field}><Text style={styles.label}>{t('phone')}</Text>
            <TextInput style={styles.input} value={form.phone} onChangeText={(v) => onChange('phone', v)} keyboardType="phone-pad" testID="register-phone-input" /></View>
          <View style={styles.field}><Text style={styles.label}>{t('password')}</Text>
            <TextInput style={styles.input} value={form.password} onChangeText={(v) => onChange('password', v)} secureTextEntry testID="register-password-input" /></View>

          {err ? <Text style={styles.err}>{err}</Text> : null}

          <TouchableOpacity style={styles.cta} onPress={onSubmit} disabled={loading} testID="register-submit-btn">
            {loading ? <ActivityIndicator color="#fff" /> : <Text style={styles.ctaText}>{t('register')}</Text>}
          </TouchableOpacity>

          <View style={{ flexDirection: 'row', justifyContent: 'center', marginTop: SPACE.lg, gap: 6 }}>
            <Text style={{ color: COLORS.text3 }}>{t('have_account')}</Text>
            <Link href="/(auth)/login" asChild><TouchableOpacity><Text style={{ color: COLORS.primary, fontWeight: '700' }}>{t('sign_in')}</Text></TouchableOpacity></Link>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  bg: { flex: 1, backgroundColor: COLORS.bg },
  scroll: { padding: SPACE.xl, gap: SPACE.md },
  back: { width: 40, height: 40, justifyContent: 'center' },
  h1: { fontSize: 28, fontWeight: '800', color: COLORS.text, marginTop: SPACE.md, marginBottom: SPACE.md },
  field: { gap: 6 },
  label: { fontWeight: '600', color: COLORS.text2, fontSize: 13 },
  input: { backgroundColor: COLORS.card, borderWidth: 1, borderColor: COLORS.border, borderRadius: RADIUS.md, padding: 14, fontSize: 15, color: COLORS.text },
  roleRow: { flexDirection: 'row', gap: SPACE.sm, marginBottom: SPACE.sm },
  role: { flex: 1, padding: 16, borderRadius: RADIUS.md, borderWidth: 1.5, borderColor: COLORS.border, backgroundColor: COLORS.card, alignItems: 'center', gap: 6 },
  roleActive: { borderColor: COLORS.primary, backgroundColor: COLORS.primaryLight },
  roleText: { color: COLORS.text2, fontWeight: '600' },
  err: { color: COLORS.error, fontWeight: '600' },
  cta: { backgroundColor: COLORS.primary, padding: 16, borderRadius: RADIUS.md, alignItems: 'center', marginTop: SPACE.md },
  ctaText: { color: '#fff', fontWeight: '800', fontSize: 16 },
});
