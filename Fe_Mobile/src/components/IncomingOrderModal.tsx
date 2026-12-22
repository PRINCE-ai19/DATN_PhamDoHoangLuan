import React, { useState } from 'react';
import {
  Modal,
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  ActivityIndicator,
} from 'react-native';
import { Bell, MapPin, Package } from 'lucide-react-native';
import { OrderOfferNotificationDto } from '../services/signalrService';

interface IncomingOrderModalProps {
  offer: OrderOfferNotificationDto | null;
  onAccept: (offer: OrderOfferNotificationDto) => Promise<void>;
  onReject: (offer: OrderOfferNotificationDto) => Promise<void>;
}

export const IncomingOrderModal: React.FC<IncomingOrderModalProps> = ({
  offer,
  onAccept,
  onReject,
}) => {
  const [submitting, setSubmitting] = useState<'accept' | 'reject' | null>(null);

  if (!offer) return null;

  const totalMoney = Number(offer.codAmount || 0) + Number(offer.shippingFee || 0);

  const handleAccept = async () => {
    setSubmitting('accept');
    try {
      await onAccept(offer);
    } finally {
      setSubmitting(null);
    }
  };

  const handleReject = async () => {
    setSubmitting('reject');
    try {
      await onReject(offer);
    } finally {
      setSubmitting(null);
    }
  };

  return (
    <Modal visible={!!offer} animationType="slide" transparent>
      <View style={styles.overlay}>
        <View style={styles.sheet}>
          {/* Banner thông báo tối trên cùng (giống ảnh mẫu) */}
          <View style={styles.notifyBanner}>
            <View style={{ flex: 1 }}>
              <Text style={styles.notifyTitle}>Thông báo hệ thống</Text>
              <Text style={styles.notifySub}>Có đơn hàng mới vừa gửi tới bạn!</Text>
            </View>
            <View style={styles.notifyIconBox}>
              <Bell size={20} color="#FFFFFF" />
            </View>
          </View>

          {/* Thông tin người gửi & Tiền */}
          <View style={styles.customerRow}>
            <View style={styles.avatarBox}>
              <Package size={24} color="#0D9488" />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.senderName}>{offer.senderName}</Text>
              <View style={styles.badgeRow}>
                <View style={styles.cashBadge}>
                  <Text style={styles.cashBadgeText}>Tiền mặt</Text>
                </View>
                <View style={styles.codeBadge}>
                  <Text style={styles.codeBadgeText}>{offer.orderCode}</Text>
                </View>
              </View>
            </View>
            <View style={{ alignItems: 'flex-end' }}>
              <Text style={styles.priceText}>
                {totalMoney.toLocaleString('vi-VN')} vnđ
              </Text>
              <Text style={styles.feeSub}>
                Phí: {Number(offer.shippingFee || 0).toLocaleString('vi-VN')}đ
              </Text>
            </View>
          </View>

          {/* Địa chỉ Nhận hàng -> Giao hàng */}
          <View style={styles.addressCard}>
            <View style={styles.addrRow}>
              <View style={styles.dotCol}>
                <View style={styles.dotPickup} />
                <View style={styles.dashedLine} />
              </View>
              <View style={{ flex: 1, paddingBottom: 14 }}>
                <Text style={styles.addrLabel}>Nhận hàng</Text>
                <Text style={styles.addrText}>{offer.pickupAddress}</Text>
              </View>
            </View>

            <View style={styles.addrRow}>
              <View style={styles.dotCol}>
                <MapPin size={18} color="#EA580C" />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.addrLabel}>Giao hàng ({offer.receiverName})</Text>
                <Text style={styles.addrText}>{offer.deliveryAddress}</Text>
              </View>
            </View>
          </View>

          {/* 2 nút lớn ngang hàng: Từ chối (Đỏ) & Nhận đơn (Xanh lá đậm) */}
          <View style={styles.btnRow}>
            <TouchableOpacity
              style={[styles.actionBtn, styles.rejectBtn]}
              onPress={handleReject}
              disabled={submitting !== null}
            >
              {submitting === 'reject' ? (
                <ActivityIndicator color="#FFFFFF" />
              ) : (
                <Text style={styles.btnText}>Từ chối</Text>
              )}
            </TouchableOpacity>

            <TouchableOpacity
              style={[styles.actionBtn, styles.acceptBtn]}
              onPress={handleAccept}
              disabled={submitting !== null}
            >
              {submitting === 'accept' ? (
                <ActivityIndicator color="#FFFFFF" />
              ) : (
                <Text style={styles.btnText}>Nhận đơn</Text>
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
    backgroundColor: 'rgba(15, 23, 42, 0.55)',
    justifyContent: 'center',
    padding: 16,
  },
  sheet: {
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    padding: 16,
    elevation: 8,
  },
  notifyBanner: {
    backgroundColor: '#1E293B',
    borderRadius: 14,
    padding: 14,
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 16,
  },
  notifyTitle: { color: '#FFFFFF', fontSize: 15, fontWeight: '800' },
  notifySub: { color: '#CBD5E1', fontSize: 12, marginTop: 2 },
  notifyIconBox: {
    width: 38,
    height: 38,
    borderRadius: 10,
    backgroundColor: '#0D9488',
    alignItems: 'center',
    justifyContent: 'center',
  },
  customerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingBottom: 14,
    borderBottomWidth: 1,
    borderBottomColor: '#F1F5F9',
  },
  avatarBox: {
    width: 46,
    height: 46,
    borderRadius: 23,
    backgroundColor: '#CCFBF1',
    alignItems: 'center',
    justifyContent: 'center',
  },
  senderName: { fontSize: 15, fontWeight: '800', color: '#0F172A' },
  badgeRow: { flexDirection: 'row', gap: 6, marginTop: 4 },
  cashBadge: {
    backgroundColor: '#F59E0B',
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 8,
  },
  cashBadgeText: { color: '#FFFFFF', fontSize: 11, fontWeight: '700' },
  codeBadge: {
    backgroundColor: '#E2E8F0',
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 8,
  },
  codeBadgeText: { color: '#334155', fontSize: 11, fontWeight: '700' },
  priceText: { fontSize: 16, fontWeight: '800', color: '#15803D' },
  feeSub: { fontSize: 11, color: '#64748B', marginTop: 2 },
  addressCard: {
    paddingVertical: 16,
  },
  addrRow: { flexDirection: 'row', alignItems: 'flex-start' },
  dotCol: { width: 26, alignItems: 'center', marginTop: 2 },
  dotPickup: {
    width: 14,
    height: 14,
    borderRadius: 7,
    backgroundColor: '#14B8A6',
    borderWidth: 3,
    borderColor: '#CCFBF1',
  },
  dashedLine: {
    width: 2,
    height: 34,
    backgroundColor: '#CBD5E1',
    marginVertical: 3,
  },
  addrLabel: { fontSize: 12, color: '#94A3B8', fontWeight: '600' },
  addrText: { fontSize: 13, color: '#0F172A', fontWeight: '600', marginTop: 2 },
  btnRow: { flexDirection: 'row', gap: 12, marginTop: 8 },
  actionBtn: {
    flex: 1,
    paddingVertical: 14,
    borderRadius: 28,
    alignItems: 'center',
    justifyContent: 'center',
  },
  rejectBtn: { backgroundColor: '#EF4444' },
  acceptBtn: { backgroundColor: '#15803D' },
  btnText: { color: '#FFFFFF', fontSize: 15, fontWeight: '800' },
});
