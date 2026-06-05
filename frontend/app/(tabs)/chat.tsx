import React, { useEffect, useState, useCallback } from 'react';
import { View, Text, StyleSheet, FlatList, TouchableOpacity } from 'react-native';
import { useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { api, useAuth } from '@/src/auth';
import { useI18n } from '@/src/i18n';
import { COLORS, SPACE, RADIUS, SHADOW } from '@/src/theme';

export default function ChatList() {
  const { token } = useAuth();
  const { t } = useI18n();
  const router = useRouter();
  const [convs, setConvs] = useState<any[]>([]);

  const load = useCallback(async () => {
    try { setConvs(await api('/conversations', {}, token)); } catch {}
  }, [token]);

  useEffect(() => { const i = setInterval(load, 5000); load(); return () => clearInterval(i); }, [load]);

  return (
    <SafeAreaView style={styles.bg} edges={['top']}>
      <View style={styles.header}><Text style={styles.title}>{t('chat')}</Text></View>
      <FlatList
        data={convs}
        keyExtractor={(c) => c.conversation_id}
        contentContainerStyle={{ padding: SPACE.lg, gap: SPACE.sm }}
        renderItem={({ item }) => (
          <TouchableOpacity style={styles.card} onPress={() => router.push(`/chat/${item.other_id}?name=${encodeURIComponent(item.other_name)}`)} testID={`conv-${item.other_id}`}>
            <View style={styles.avatar}><Text style={styles.avatarText}>{item.other_name?.[0]}</Text></View>
            <View style={{ flex: 1 }}>
              <Text style={styles.name}>{item.other_name}</Text>
              <Text style={styles.last} numberOfLines={1}>{item.last_message}</Text>
            </View>
            <Ionicons name="chevron-forward" size={20} color={COLORS.text3} />
          </TouchableOpacity>
        )}
        ListEmptyComponent={<Text style={styles.empty}>{t('no_chats')}</Text>}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  bg: { flex: 1, backgroundColor: COLORS.bg },
  header: { padding: SPACE.lg },
  title: { fontSize: 24, fontWeight: '800', color: COLORS.text },
  card: { flexDirection: 'row', backgroundColor: '#fff', padding: SPACE.md, borderRadius: RADIUS.md, alignItems: 'center', gap: SPACE.md, ...SHADOW.card },
  avatar: { width: 48, height: 48, borderRadius: 24, backgroundColor: COLORS.primaryLight, alignItems: 'center', justifyContent: 'center' },
  avatarText: { color: COLORS.primary, fontWeight: '800', fontSize: 18 },
  name: { fontWeight: '700', color: COLORS.text, fontSize: 15 },
  last: { color: COLORS.text3, fontSize: 12, marginTop: 2 },
  empty: { textAlign: 'center', color: COLORS.text3, marginTop: 40 },
});
