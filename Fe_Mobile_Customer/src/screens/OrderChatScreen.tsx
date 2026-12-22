import React, { useEffect, useRef, useState } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  FlatList,
  StyleSheet,
  KeyboardAvoidingView,
  Platform,
} from 'react-native';
import { ArrowLeft, Send } from 'lucide-react-native';
import { useAuth } from '../context/AuthContext';
import { customerApi } from '../services/customerApi';
import { customerSignalR } from '../services/signalrService';
import { ChatMessage } from '../types';

export const OrderChatScreen: React.FC<any> = ({ route, navigation }) => {
  const { orderId, orderCode, partnerName } = route.params;
  const { user } = useAuth();
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [text, setText] = useState('');
  const listRef = useRef<FlatList>(null);

  useEffect(() => {
    const loadHistory = async () => {
      try {
        const data = await customerApi.getMessages(orderId);
        setMessages(data);
      } catch {}
    };
    loadHistory();
    customerSignalR.joinOrderTrackingGroup(orderId);

    const unsub = customerSignalR.onChatMessage((msg) => {
      if (msg.orderId !== orderId) return;
      setMessages((prev) => (prev.some((m) => m.id === msg.id) ? prev : [...prev, msg]));
    });
    return () => unsub();
  }, [orderId]);

  const handleSend = async () => {
    if (!text.trim() || !user) return;
    const content = text.trim();
    setText('');
    try {
      const saved = await customerApi.sendMessage(orderId, user.userId, content);
      setMessages((prev) => (prev.some((m) => m.id === saved.id) ? prev : [...prev, saved]));
    } catch {}
  };

  return (
    <KeyboardAvoidingView
      style={styles.container}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <View style={styles.header}>
        <TouchableOpacity onPress={() => navigation.goBack()} style={{ padding: 6 }}>
          <ArrowLeft size={22} color="#0F172A" />
        </TouchableOpacity>
        <View style={{ flex: 1 }}>
          <Text style={styles.headerTitle}>{partnerName || 'Tài xế'}</Text>
          <Text style={styles.headerSub}>Đơn hàng {orderCode}</Text>
        </View>
      </View>

      <FlatList
        ref={listRef}
        data={messages}
        keyExtractor={(item) => String(item.id)}
        contentContainerStyle={{ padding: 14, gap: 10 }}
        onContentSizeChange={() => listRef.current?.scrollToEnd({ animated: true })}
        renderItem={({ item }) => {
          const isMe = item.senderUserId === user?.userId;
          return (
            <View style={[styles.wrap, isMe ? styles.meWrap : styles.otherWrap]}>
              {!isMe && <Text style={styles.sender}>{item.senderName}</Text>}
              <View style={[styles.bubble, isMe ? styles.meBubble : styles.otherBubble]}>
                <Text style={[styles.msg, isMe && { color: '#FFFFFF' }]}>{item.content}</Text>
              </View>
              <Text style={styles.time}>
                {new Date(item.sentAt).toLocaleTimeString('vi-VN', {
                  hour: '2-digit',
                  minute: '2-digit',
                })}
              </Text>
            </View>
          );
        }}
        ListEmptyComponent={
          <Text style={styles.empty}>Chưa có tin nhắn. Hãy nhắn cho tài xế ngay!</Text>
        }
      />

      <View style={styles.inputRow}>
        <TextInput
          style={styles.input}
          placeholder="Nhập tin nhắn gửi tài xế..."
          value={text}
          onChangeText={setText}
          onSubmitEditing={handleSend}
        />
        <TouchableOpacity style={styles.sendBtn} onPress={handleSend}>
          <Send size={18} color="#FFFFFF" />
        </TouchableOpacity>
      </View>
    </KeyboardAvoidingView>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#F8FAFC' },
  header: {
    height: 58,
    backgroundColor: '#FFFFFF',
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#E2E8F0',
    gap: 10,
  },
  headerTitle: { fontSize: 16, fontWeight: '800', color: '#0F172A' },
  headerSub: { fontSize: 12, color: '#64748B' },
  wrap: { maxWidth: '80%' },
  meWrap: { alignSelf: 'flex-end', alignItems: 'flex-end' },
  otherWrap: { alignSelf: 'flex-start', alignItems: 'flex-start' },
  sender: { fontSize: 11, color: '#64748B', marginBottom: 3, marginLeft: 4 },
  bubble: { paddingHorizontal: 14, paddingVertical: 10, borderRadius: 16 },
  meBubble: { backgroundColor: '#0D9488', borderBottomRightRadius: 4 },
  otherBubble: {
    backgroundColor: '#FFFFFF',
    borderBottomLeftRadius: 4,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  msg: { fontSize: 14, color: '#0F172A' },
  time: { fontSize: 10, color: '#94A3B8', marginTop: 3 },
  empty: { textAlign: 'center', color: '#94A3B8', marginTop: 40 },
  inputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 10,
    backgroundColor: '#FFFFFF',
    borderTopWidth: 1,
    borderTopColor: '#E2E8F0',
    gap: 8,
  },
  input: {
    flex: 1,
    backgroundColor: '#F1F5F9',
    borderRadius: 22,
    paddingHorizontal: 16,
    paddingVertical: 10,
    fontSize: 14,
  },
  sendBtn: {
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: '#0D9488',
    alignItems: 'center',
    justifyContent: 'center',
  },
});
