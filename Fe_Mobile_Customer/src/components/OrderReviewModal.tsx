import React, { useEffect, useRef, useState } from 'react';
import {
  Modal,
  View,
  Text,
  TouchableOpacity,
  TextInput,
  StyleSheet,
  ActivityIndicator,
  Alert,
  Keyboard,
  KeyboardAvoidingView,
  Platform,
} from 'react-native';
import { Star, CheckCircle2 } from 'lucide-react-native';
import { customerApi } from '../services/customerApi';

interface OrderReviewModalProps {
  visible: boolean;
  orderId: number;
  orderCode: string;
  shipperName: string;
  onClose: (submitted?: boolean) => void;
}

export const OrderReviewModal: React.FC<OrderReviewModalProps> = ({
  visible,
  orderId,
  orderCode,
  shipperName,
  onClose,
}) => {
  const [rating, setRating] = useState<number>(5);
  const [comment, setComment] = useState<string>('');
  const [submitting, setSubmitting] = useState(false);
  const submittingRef = useRef(false);

  useEffect(() => {
    if (visible) {
      setRating(5);
      setComment('');
      setSubmitting(false);
      submittingRef.current = false;
    }
  }, [visible, orderId]);

  const handleSkip = () => {
    if (submittingRef.current) return;
    Keyboard.dismiss();
    onClose(false);
  };

  const handleSubmit = async () => {
    if (submittingRef.current) return;
    Keyboard.dismiss();
    submittingRef.current = true;
    setSubmitting(true);
    try {
      await customerApi.submitReview(orderId, rating, comment.trim());
      setComment('');
      onClose(true);
      Alert.alert('Cảm ơn bạn!', `Bạn đã đánh giá ${rating} sao cho tài xế ${shipperName}.`);
    } catch (err: any) {
      const msg =
        err?.response?.data?.message || 'Không thể gửi đánh giá lúc này. Vui lòng thử lại.';
      Alert.alert('Thông báo', msg);
    } finally {
      submittingRef.current = false;
      setSubmitting(false);
    }
  };

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={handleSkip}
    >
      <KeyboardAvoidingView
        style={styles.overlay}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <View style={styles.card}>
          <CheckCircle2 size={46} color="#16A34A" style={{ alignSelf: 'center' }} />
          <Text style={styles.title}>Đơn hàng đã hoàn thành!</Text>
          <Text style={styles.sub}>
            Mã đơn {orderCode} • Tài xế: {shipperName}
          </Text>

          <Text style={styles.label}>Hãy đánh giá chất lượng giao hàng:</Text>
          <View style={styles.starsRow}>
            {[1, 2, 3, 4, 5].map((s) => (
              <TouchableOpacity
                key={s}
                onPress={() => {
                  Keyboard.dismiss();
                  setRating(s);
                }}
                activeOpacity={0.7}
                style={{ padding: 4 }}
              >
                <Star
                  size={34}
                  color="#F59E0B"
                  fill={s <= rating ? '#F59E0B' : 'transparent'}
                />
              </TouchableOpacity>
            ))}
          </View>

          <TextInput
            style={styles.input}
            placeholder="Nhập nhận xét của bạn (tùy chọn)..."
            placeholderTextColor="#94A3B8"
            value={comment}
            onChangeText={setComment}
            multiline
          />

          <View style={styles.btnRow}>
            <TouchableOpacity
              style={styles.skipBtn}
              onPress={handleSkip}
              disabled={submitting}
              activeOpacity={0.75}
            >
              <Text style={styles.skipText}>Để sau</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={styles.submitBtn}
              onPress={handleSubmit}
              disabled={submitting}
              activeOpacity={0.75}
            >
              {submitting ? (
                <ActivityIndicator color="#FFFFFF" />
              ) : (
                <Text style={styles.submitText}>Gửi đánh giá</Text>
              )}
            </TouchableOpacity>
          </View>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
};

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(15,23,42,0.55)',
    justifyContent: 'center',
    padding: 20,
  },
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    padding: 20,
  },
  title: { fontSize: 18, fontWeight: '800', color: '#0F172A', textAlign: 'center', marginTop: 10 },
  sub: { fontSize: 13, color: '#64748B', textAlign: 'center', marginTop: 4 },
  label: { fontSize: 13, fontWeight: '700', color: '#334155', textAlign: 'center', marginTop: 16 },
  starsRow: { flexDirection: 'row', justifyContent: 'center', gap: 6, marginVertical: 12 },
  input: {
    borderWidth: 1,
    borderColor: '#CBD5E1',
    borderRadius: 12,
    padding: 12,
    minHeight: 72,
    textAlignVertical: 'top',
    fontSize: 13,
    color: '#0F172A',
  },
  btnRow: { flexDirection: 'row', gap: 10, marginTop: 16 },
  skipBtn: {
    flex: 1,
    paddingVertical: 12,
    borderRadius: 12,
    backgroundColor: '#F1F5F9',
    alignItems: 'center',
  },
  skipText: { color: '#475569', fontWeight: '700' },
  submitBtn: {
    flex: 1.5,
    paddingVertical: 12,
    borderRadius: 12,
    backgroundColor: '#16A34A',
    alignItems: 'center',
  },
  submitText: { color: '#FFFFFF', fontWeight: '800' },
});
