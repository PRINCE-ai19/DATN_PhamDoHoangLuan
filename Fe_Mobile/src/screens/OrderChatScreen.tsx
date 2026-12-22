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
import { orderService } from '../services/orderService';
import { ChatMessageDto, signalrService } from '../services/signalrService';

export const OrderChatScreen: React.FC<any> = ({ route, navigation }) => {
  const { orderId, orderCode, partnerName } = route.params;
  const { user } = useAuth();
  const [messages, setMessages] = useState<ChatMessageDto[]>([]);
  const [text, setText] = useState('');
  const listRef = useRef<FlatList>(null);

  useEffect(() => {
    const loadHistory = async () => {
      try {
        const data = await orderService.getMessages(orderId);
        setMessages(data);
      } catch (err) {
        console.warn('Lỗi tải tin nhắn:', err);
      }
    };

    loadHistory();
    signalrService.joinOrderTrackingGroup(orderId);

    const unsub = signalrService.onChatMessage((msg) => {
      if (msg.orderId !== orderId) return;
      setMessages((prev) => {
        if (prev.some((m) => m.id === msg.id)) return prev;
        return [...prev, msg];
      });
    });

    return () => unsub();
  }, [orderId]);

  const handleSend = async () => {
    if (!text.trim() || !user) return;
    const content = text.trim();
    setText('');
    try {
      const saved = await orderService.sendMessage(orderId, user.userId, content);
      setMessages((prev) => (prev.some((m) => m.id === saved.id) ? prev : [...prev, saved]));
    } catch (err) {
      console.warn('Không gửi được tin nhắn:', err);
    }
  };

  return (
    <KeyboardAvoidingView
      style={styles.container}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      {/* Header Chat */}
      <View style={styles.header}>
        <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backBtn}>
          <ArrowLeft size={22} color="#0F172A" />
        </TouchableOpacity>
        <View style={{ flex: 1 }}>
          <Text style={styles.headerTitle}>{partnerName || 'Khách hàng'}</Text>
          <Text style={styles.headerSub}>Đơn hàng {orderCode}</Text>
        </View>
      </View>

      {/* Danh sách tin nhắn */}
      <FlatList
        ref={listRef}
        data={messages}
        keyExtractor={(item) => String(item.id)}
        contentContainerStyle={{ padding: 14, gap: 10 }}
        onContentSizeChange={() => listRef.current?.scrollToEnd({ animated: true })}
        renderItem={({ item }) => {
          const isMe = item.senderUserId === user?.userId;
          return (
            <View style={[styles.bubbleWrap, isMe ? styles.meWrap : styles.otherWrap]}>
              {!isMe && <Text style={styles.senderLabel}>{item.senderName}</Text>}
              <View style={[styles.bubble, isMe ? styles.meBubble : styles.otherBubble]}>
                <Text style={[styles.msgText, isMe && { color: '#FFFFFF' }]}>
                  {item.content}
                </Text>
              </View>
              <Text style={styles.timeText}>
                {new Date(item.sentAt).toLocaleTimeString('vi-VN', {
                  hour: '2-digit',
                  minute: '2-digit',
                })}
              </Text>
            </View>
          );
        }}
        ListEmptyComponent={
          <Text style={styles.emptyText}>Chưa có tin nhắn nào. Hãy bắt đầu trò chuyện!</Text>
        }
      />

      {/* Thanh nhập tin nhắn */}
      <View style={styles.inputRow}>
        <TextInput
          style={styles.input}
          placeholder="Nhập tin nhắn..."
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
  backBtn: { padding: 6 },
  headerTitle: { fontSize: 16, fontWeight: '800', color: '#0F172A' },
  headerSub: { fontSize: 12, color: '#64748B' },
  bubbleWrap: { maxWidth: '80%' },
  meWrap: { alignSelf: 'flex-end', alignItems: 'flex-end' },
  otherWrap: { alignSelf: 'flex-start', alignItems: 'flex-start' },
  senderLabel: { fontSize: 11, color: '#64748B', marginBottom: 3, marginLeft: 4 },
  bubble: { paddingHorizontal: 14, paddingVertical: 10, borderRadius: 16 },
  meBubble: { backgroundColor: '#0D9488', borderBottomRightRadius: 4 },
  otherBubble: {
    backgroundColor: '#FFFFFF',
    borderBottomLeftRadius: 4,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  msgText: { fontSize: 14, color: '#0F172A' },
  timeText: { fontSize: 10, color: '#94A3B8', marginTop: 3 },
  emptyText: { textAlign: 'center', color: '#94A3B8', marginTop: 40, fontSize: 13 },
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
