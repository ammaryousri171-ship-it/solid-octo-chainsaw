import React, { useState } from 'react';
import { View, Text, TextInput, TouchableOpacity, StyleSheet, ScrollView, KeyboardAvoidingView, Platform, ActivityIndicator } from 'react-native';
import { useRouter, Link } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useAuth } from '@/src/auth';
import { useI18n } from '@/src/i18n';
import { COLORS, SPACE, RADIUS } from '@/src/theme';

export default function Login() {
  const { login } = useAuth();
  const { t } = useI18n();
  const router = useRouter();
  const [email, setEmail] = useState('client@worklink.com');
  const [password, setPassword] = useState('Client@123');
  const [err, setErr] = useState('');
  const [loading, setLoading] = useState(false);

  const onSubmit = async () => {
    setErr(''); setLoading(true);
    try {
      await login(email.trim(), password);
      router.replace('/(tabs)/home');
    } catch (e: any) { setErr(e.message); }
    setLoading(false);
  };

  return (
    <SafeAreaView style={styles.bg} edges={['top', 'bottom']}>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1 }}>
        <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
          <TouchableOpacity onPress={() => router.back()} style={styles.back} testID="back-btn">
            <Ionicons name="chevron-back" size={26} color={COLORS.text} />
          </TouchableOpacity>
          <Text style={styles.h1}>{t('welcome_back')}</Text>
          <Text style={styles.sub}>{t('app_name')}</Text>

          <View style={styles.field}>
            <Text style={styles.label}>{t('email')}</Text>
            <TextInput style={styles.input} value={email} onChangeText={setEmail} autoCapitalize="none" keyboardType="email-address" testID="email-input" />
          </View>
          <View style={styles.field}>
            <Text style={styles.label}>{t('password')}</Text>
            <TextInput style={styles.input} value={password} onChangeText={setPassword} secureTextEntry testID="password-input" />
          </View>

          {err ? <Text style={styles.err} testID="login-error">{err}</Text> : null}

          <TouchableOpacity style={styles.cta} onPress={onSubmit} disabled={loading} testID="login-submit-btn">
            {loading ? <ActivityIndicator color="#fff" /> : <Text style={styles.ctaText}>{t('login')}</Text>}
          </TouchableOpacity>

          <View style={{ flexDirection: 'row', justifyContent: 'center', marginTop: SPACE.lg, gap: 6 }}>
            <Text style={{ color: COLORS.text3 }}>{t('no_account')}</Text>
            <Link href="/(auth)/register" asChild>
              <TouchableOpacity testID="goto-register-btn"><Text style={{ color: COLORS.primary, fontWeight: '700' }}>{t('sign_up')}</Text></TouchableOpacity>
            </Link>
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
  h1: { fontSize: 28, fontWeight: '800', color: COLORS.text, marginTop: SPACE.md },
  sub: { fontSize: 16, color: COLORS.text3, marginBottom: SPACE.lg },
  field: { gap: 6 },
  label: { fontWeight: '600', color: COLORS.text2, fontSize: 13 },
  input: { backgroundColor: COLORS.card, borderWidth: 1, borderColor: COLORS.border, borderRadius: RADIUS.md, padding: 14, fontSize: 15, color: COLORS.text },
  err: { color: COLORS.error, fontWeight: '600' },
  cta: { backgroundColor: COLORS.primary, padding: 16, borderRadius: RADIUS.md, alignItems: 'center', marginTop: SPACE.md },
  ctaText: { color: '#fff', fontWeight: '800', fontSize: 16 },
});
