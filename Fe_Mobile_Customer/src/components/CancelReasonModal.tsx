import React, { useEffect, useState } from 'react';
import {
  Modal,
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  ScrollView,
  TextInput,
  ActivityIndicator,
} from 'react-native';
import { X, AlertTriangle, CheckCircle2 } from 'lucide-react-native';

const CUSTOMER_CANCEL_REASONS = [
  'Nhập sai địa chỉ lấy hàng hoặc giao hàng',
  'Thay đổi kế hoạch, không cần giao nữa',
  'Đặt nhầm đơn hàng / tạo trùng đơn',
  'Thời gian chờ tài xế quá lâu',
  'Cần thay đổi thông tin người nhận hoặc tiền thu hộ (COD)',
  'Lý do khác',
];

interface CancelReasonModalProps {
  visible: boolean;
  orderCode?: string;
  submitting?: boolean;
  onClose: () => void;
  onConfirm: (reason: string) => void;
}

export const CancelReasonModal: React.FC<CancelReasonModalProps> = ({
  visible,
  orderCode,
  submitting = false,
  onClose,
  onConfirm,
}) => {
  const [selectedReason, setSelectedReason] = useState<string>(CUSTOMER_CANCEL_REASONS[0]);
  const [customReason, setCustomReason] = useState<string>('');

  useEffect(() => {
    if (visible) {
      setSelectedReason(CUSTOMER_CANCEL_REASONS[0]);
      setCustomReason('');
    }
  }, [visible]);

  const isOther = selectedReason === 'Lý do khác';
  const finalReason = isOther ? customReason.trim() : selectedReason;
  const canSubmit = !submitting && finalReason.length > 0;

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <View style={styles.overlay}>
        <View style={styles.sheet}>
          <View style={styles.header}>
            <View style={styles.headerLeft}>
              <AlertTriangle size={20} color="#DC2626" />
              <View>
                <Text style={styles.title}>Chọn lý do hủy đơn</Text>
                {!!orderCode && <Text style={styles.subtitle}>Đơn #{orderCode}</Text>}
              </View>
            </View>
            <TouchableOpacity onPress={onClose} style={{ padding: 4 }} disabled={submitting}>
              <X size={20} color="#64748B" />
            </TouchableOpacity>
          </View>

          <Text style={styles.hint}>
            Vui lòng chọn lý do hủy đơn hàng. Đơn hàng sẽ được chuyển sang trạng thái Đã trả hàng và thông báo ngay cho tài xế phụ trách (nếu có).
          </Text>

          <ScrollView style={{ maxHeight: 320 }} contentContainerStyle={{ gap: 8, paddingVertical: 8 }}>
            {CUSTOMER_CANCEL_REASONS.map((reason) => {
              const active = selectedReason === reason;
              return (
                <TouchableOpacity
                  key={reason}
                  style={[styles.reasonItem, active && styles.reasonItemActive]}
                  onPress={() => setSelectedReason(reason)}
                  activeOpacity={0.8}
                >
                  <View style={[styles.radioOuter, active && styles.radioOuterActive]}>
                    {active && <View style={styles.radioInner} />}
                  </View>
                  <Text style={[styles.reasonText, active && styles.reasonTextActive]}>
                    {reason}
                  </Text>
                  {active && <CheckCircle2 size={16} color="#DC2626" />}
                </TouchableOpacity>
              );
            })}

            {isOther && (
              <TextInput
                style={styles.customInput}
                placeholder="Nhập lý do hủy đơn cụ thể..."
                placeholderTextColor="#94A3B8"
                value={customReason}
                onChangeText={setCustomReason}
                multiline
                numberOfLines={3}
              />
            )}
          </ScrollView>

          <View style={styles.footer}>
            <TouchableOpacity
              style={styles.backBtn}
              onPress={onClose}
              disabled={submitting}
            >
              <Text style={styles.backBtnText}>Quay lại</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.confirmBtn, !canSubmit && { opacity: 0.5 }]}
              onPress={() => onConfirm(finalReason)}
              disabled={!canSubmit}
            >
              {submitting ? (
                <ActivityIndicator size="small" color="#FFFFFF" />
              ) : (
                <Text style={styles.confirmBtnText}>Xác nhận hủy & trả hàng</Text>
              )}
            </TouchableOpacity>
          </View>
        </View>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.5)',
    justifyContent: 'flex-end',
  },
  sheet: {
    backgroundColor: '#FFFFFF',
    borderTopLeftRadius: 22,
    borderTopRightRadius: 22,
    padding: 16,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingBottom: 10,
    borderBottomWidth: 1,
    borderBottomColor: '#E2E8F0',
  },
  headerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  title: { fontSize: 16, fontWeight: '800', color: '#0F172A' },
  subtitle: { fontSize: 12, fontWeight: '700', color: '#DC2626', marginTop: 2 },
  hint: {
    fontSize: 12,
    color: '#64748B',
    marginTop: 8,
    marginBottom: 4,
    lineHeight: 18,
  },
  reasonItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    padding: 12,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    backgroundColor: '#F8FAFC',
  },
  reasonItemActive: {
    borderColor: '#FCA5A5',
    backgroundColor: '#FEF2F2',
  },
  radioOuter: {
    width: 18,
    height: 18,
    borderRadius: 9,
    borderWidth: 2,
    borderColor: '#94A3B8',
    alignItems: 'center',
    justifyContent: 'center',
  },
  radioOuterActive: {
    borderColor: '#DC2626',
  },
  radioInner: {
    width: 9,
    height: 9,
    borderRadius: 5,
    backgroundColor: '#DC2626',
  },
  reasonText: { flex: 1, fontSize: 13, fontWeight: '600', color: '#334155' },
  reasonTextActive: { color: '#991B1B', fontWeight: '700' },
  customInput: {
    borderWidth: 1,
    borderColor: '#CBD5E1',
    borderRadius: 12,
    padding: 12,
    fontSize: 13,
    color: '#0F172A',
    backgroundColor: '#FFFFFF',
    textAlignVertical: 'top',
    minHeight: 74,
  },
  footer: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 12,
  },
  backBtn: {
    flex: 1,
    paddingVertical: 12,
    borderRadius: 12,
    backgroundColor: '#F1F5F9',
    alignItems: 'center',
  },
  backBtnText: { fontSize: 13, fontWeight: '800', color: '#475569' },
  confirmBtn: {
    flex: 1.3,
    paddingVertical: 12,
    borderRadius: 12,
    backgroundColor: '#DC2626',
    alignItems: 'center',
  },
  confirmBtnText: { fontSize: 13, fontWeight: '800', color: '#FFFFFF' },
});
