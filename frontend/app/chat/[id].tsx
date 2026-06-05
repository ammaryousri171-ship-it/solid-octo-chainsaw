import React, { useEffect, useState, useRef, useCallback } from 'react';
import { View, Text, TextInput, TouchableOpacity, FlatList, StyleSheet, KeyboardAvoidingView, Platform } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { api, useAuth, WS_BASE } from '@/src/auth';
import { useI18n } from '@/src/i18n';
import { COLORS, SPACE, RADIUS } from '@/src/theme';

export default function ChatRoom() {
  const { id, name } = useLocalSearchParams<{ id: string; name?: string }>();
  const { token, user } = useAuth();
  const { t } = useI18n();
  const router = useRouter();
  const [msgs, setMsgs] = useState<any[]>([]);
  const [text, setText] = useState('');
  const wsRef = useRef<WebSocket | null>(null);
  const listRef = useRef<FlatList>(null);

  const load = useCallback(async () => {
    try { setMsgs(await api(`/messages/${id}`, {}, token)); } catch {}
  }, [id, token]);

  useEffect(() => { load(); }, [load]);

  useEffect(() => {
    if (!token) return;
    const ws = new WebSocket(`${WS_BASE}/ws/chat?token=${encodeURIComponent(token)}&other=${id}`);
    ws.onmessage = (e) => {
      try {
        const m = JSON.parse(e.data);
        setMsgs((prev) => prev.some(p => p.id === m.id) ? prev : [...prev, m]);
        setTimeout(() => listRef.current?.scrollToEnd(), 100);
      } catch {}
    };
    wsRef.current = ws;
    return () => ws.close();
  }, [token, id]);

  const send = () => {
    if (!text.trim() || !wsRef.current) return;
    wsRef.current.send(JSON.stringify({ content: text, type: 'text' }));
    setText('');
  };

  return (
    <SafeAreaView style={styles.bg} edges={['top']}>
      <View style={styles.header}>
        <TouchableOpacity onPress={() => router.back()} testID="back-btn"><Ionicons name="chevron-back" size={26} color={COLORS.text} /></TouchableOpacity>
        <View style={styles.avatar}><Text style={{ color: COLORS.primary, fontWeight: '800' }}>{name?.[0]}</Text></View>
        <Text style={styles.name}>{name}</Text>
      </View>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1 }} keyboardVerticalOffset={80}>
        <FlatList
          ref={listRef}
          data={msgs}
          keyExtractor={(m) => m.id}
          contentContainerStyle={{ padding: SPACE.md, gap: 6 }}
          onContentSizeChange={() => listRef.current?.scrollToEnd({ animated: false })}
          renderItem={({ item }) => {
            const mine = item.sender_id === user?.id;
            return (
              <View style={[styles.bubble, mine ? styles.bubbleMine : styles.bubbleTheirs]}>
                <Text style={[styles.bubbleText, mine && { color: '#fff' }]}>{item.content}</Text>
              </View>
            );
          }}
        />
        <View style={styles.inputRow}>
          <TextInput style={styles.input} placeholder={t('type_message')} value={text} onChangeText={setText} testID="message-input" />
          <TouchableOpacity style={styles.sendBtn} onPress={send} testID="send-btn"><Ionicons name="send" size={20} color="#fff" /></TouchableOpacity>
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  bg: { flex: 1, backgroundColor: COLORS.bg },
  header: { flexDirection: 'row', alignItems: 'center', padding: SPACE.md, gap: SPACE.sm, backgroundColor: '#fff', borderBottomWidth: 1, borderBottomColor: COLORS.border },
  avatar: { width: 36, height: 36, borderRadius: 18, backgroundColor: COLORS.primaryLight, alignItems: 'center', justifyContent: 'center' },
  name: { fontWeight: '800', color: COLORS.text, fontSize: 16 },
  bubble: { maxWidth: '78%', padding: 10, borderRadius: 14 },
  bubbleMine: { backgroundColor: COLORS.primary, alignSelf: 'flex-end', borderBottomRightRadius: 4 },
  bubbleTheirs: { backgroundColor: '#fff', alignSelf: 'flex-start', borderBottomLeftRadius: 4, borderWidth: 1, borderColor: COLORS.border },
  bubbleText: { color: COLORS.text },
  inputRow: { flexDirection: 'row', padding: SPACE.sm, gap: SPACE.sm, backgroundColor: '#fff', borderTopWidth: 1, borderTopColor: COLORS.border, alignItems: 'center' },
  input: { flex: 1, backgroundColor: COLORS.bg, borderRadius: 999, paddingHorizontal: 16, height: 42 },
  sendBtn: { width: 42, height: 42, borderRadius: 21, backgroundColor: COLORS.primary, alignItems: 'center', justifyContent: 'center' },
});
