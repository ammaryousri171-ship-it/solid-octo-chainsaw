import React, { useState } from 'react';
import { View, Text, TouchableOpacity, StyleSheet, Image, ScrollView } from 'react-native';
import { useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useI18n, Lang } from '@/src/i18n';
import { useAuth } from '@/src/auth';
import { COLORS, SPACE, RADIUS } from '@/src/theme';

const HERO = 'https://images.unsplash.com/photo-1672748341520-6a839e6c05bb?crop=entropy&cs=srgb&fm=jpg&w=1200&q=80';

export default function Welcome() {
  const { t, lang, setLang } = useI18n();
  const { user, loading } = useAuth();
  const router = useRouter();
  const [chosen, setChosen] = useState<Lang>(lang);

  if (loading) return <View style={styles.bg} />;
  if (user) return <View style={styles.bg} />;

  const langs: { id: Lang; label: string }[] = [
    { id: 'en', label: 'English' },
    { id: 'ar', label: 'العربية' },
    { id: 'ur', label: 'اردو' },
  ];

  const onContinue = async () => {
    await setLang(chosen);
    router.push('/(auth)/login');
  };

  return (
    <SafeAreaView style={styles.bg} edges={['top', 'bottom']}>
      <ScrollView contentContainerStyle={{ flexGrow: 1 }}>
        <View style={styles.heroWrap}>
          <Image source={{ uri: HERO }} style={styles.hero} />
          <View style={styles.heroOverlay} />
          <View style={styles.heroContent}>
            <Text style={styles.brand} testID="brand-name">WorkLink</Text>
          </View>
        </View>
        <View style={styles.body}>
          <Text style={styles.h1} testID="hero-headline">{t('headline')}</Text>
          <Text style={styles.sub}>{t('subheadline')}</Text>

          <Text style={styles.langTitle}>{t('pick_language')}</Text>
          <View style={styles.langs}>
            {langs.map((l) => (
              <TouchableOpacity
                key={l.id}
                style={[styles.langBtn, chosen === l.id && styles.langBtnActive]}
                onPress={() => setChosen(l.id)}
                testID={`lang-${l.id}`}
              >
                <Text style={[styles.langText, chosen === l.id && styles.langTextActive]}>{l.label}</Text>
              </TouchableOpacity>
            ))}
          </View>

          <TouchableOpacity style={styles.cta} onPress={onContinue} testID="get-started-btn">
            <Text style={styles.ctaText}>{t('get_started')}</Text>
          </TouchableOpacity>
          <TouchableOpacity onPress={() => router.push('/(auth)/login')} testID="have-account-link">
            <Text style={styles.link}>{t('have_account')} <Text style={{ color: COLORS.primary, fontWeight: '700' }}>{t('sign_in')}</Text></Text>
          </TouchableOpacity>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  bg: { flex: 1, backgroundColor: COLORS.bg },
  heroWrap: { height: 320, position: 'relative' },
  hero: { width: '100%', height: '100%' },
  heroOverlay: { ...StyleSheet.absoluteFillObject, backgroundColor: 'rgba(17,24,39,0.45)' },
  heroContent: { position: 'absolute', bottom: 24, left: 24, right: 24 },
  brand: { color: '#fff', fontSize: 36, fontWeight: '800', letterSpacing: -1 },
  body: { padding: SPACE.xl, gap: SPACE.lg },
  h1: { fontSize: 28, fontWeight: '800', color: COLORS.text, lineHeight: 36 },
  sub: { fontSize: 15, color: COLORS.text3, lineHeight: 22 },
  langTitle: { fontSize: 14, fontWeight: '700', color: COLORS.text2, marginTop: SPACE.md },
  langs: { flexDirection: 'row', gap: SPACE.sm, flexWrap: 'wrap' },
  langBtn: { flex: 1, minWidth: 90, paddingVertical: 14, paddingHorizontal: 12, borderRadius: RADIUS.md, borderWidth: 1.5, borderColor: COLORS.border, backgroundColor: COLORS.card, alignItems: 'center' },
  langBtnActive: { borderColor: COLORS.primary, backgroundColor: COLORS.primaryLight },
  langText: { color: COLORS.text2, fontWeight: '600' },
  langTextActive: { color: COLORS.primary, fontWeight: '800' },
  cta: { backgroundColor: COLORS.primary, padding: 16, borderRadius: RADIUS.md, alignItems: 'center', marginTop: SPACE.md },
  ctaText: { color: '#fff', fontWeight: '800', fontSize: 16 },
  link: { textAlign: 'center', color: COLORS.text3, marginTop: 8 },
});
