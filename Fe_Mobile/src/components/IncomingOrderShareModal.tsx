import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Modal,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import {
  Check,
  Clock,
  DollarSign,
  MapPin,
  Navigation,
  Share2,
  X,
} from 'lucide-react-native';
import { OrderShareItemDto } from '../services/orderShareApi';

interface Props {
  share: OrderShareItemDto | null;
  submitting?: boolean;
  onAccept: (share: OrderShareItemDto) => void;
  onReject: (share: OrderShareItemDto) => void;
  onExpired: (share: OrderShareItemDto) => void;
}

export const IncomingOrderShareModal: React.FC<Props> = ({
  share,
  submitting = false,
  onAccept,
  onReject,
  onExpired,
}) => {
  const [remainingSeconds, setRemainingSeconds] = useState<number>(30);

  useEffect(() => {
    if (!share) return;

    const calcRemaining = () => {
      const expireMs = new Date(share.expiredAt).getTime();
      if (!Number.isNaN(expireMs)) {
        return Math.max(0, Math.ceil((expireMs - Date.now()) / 1000));
      }
      return Math.max(0, share.remainingSeconds || 30);
    };

    const initial = calcRemaining();
    setRemainingSeconds(initial);

    if (initial <= 0) {
      onExpired(share);
      return;
    }

    const timer = setInterval(() => {
      const next = calcRemaining();
      setRemainingSeconds(next);
      if (next <= 0) {
        clearInterval(timer);
        onExpired(share);
      }
    }, 1000);

    return () => clearInterval(timer);
  }, [share?.id, share?.expiredAt]);

  if (!share) return null;

  const isFallback = share.shareType === 'AutomaticFallback';
  const feeFormatted = `${Math.round(share.estimatedShippingFee).toLocaleString('vi-VN')} đ`;

  return (
    <Modal visible transparent animationType="fade" statusBarTranslucent>
      <View style={styles.overlay}>
        <View style={styles.card}>
          {/* Header */}
          <View style={[styles.header, isFallback && styles.headerFallback]}>
            <View style={styles.headerBadge}>
              <Share2 size={18} color="#FFFFFF" />
              <Text style={styles.headerBadgeText}>
                {isFallback ? 'ĐƠN HÀNG TỰ ĐỘNG TỪ HỆ THỐNG' : 'CHIA SẺ ĐƠN TỪ BẠN BÈ'}
              </Text>
            </View>
            <View style={styles.countdownPill}>
              <Clock size={14} color={remainingSeconds <= 10 ? '#FCA5A5' : '#FEF08A'} />
              <Text
                style={[
                  styles.countdownText,
                  remainingSeconds <= 10 && { color: '#FCA5A5' },
                ]}
              >
                {remainingSeconds}s
              </Text>
            </View>
          </View>

          <View style={styles.body}>
            <Text style={styles.title}>{share.message}</Text>
            <Text style={styles.orderCode}>Mã đơn: {share.orderCode}</Text>

            {/* Metric chips */}
            <View style={styles.metricsRow}>
              <View style={styles.metricBox}>
                <DollarSign size={16} color="#059669" />
                <Text style={styles.metricLabel}>Phí dự kiến</Text>
                <Text style={styles.metricValue}>{feeFormatted}</Text>
              </View>
              <View style={styles.metricBox}>
                <Navigation size={16} color="#0284C7" />
                <Text style={styles.metricLabel}>Khoảng cách</Text>
                <Text style={styles.metricValue}>{share.estimatedDistanceKm} km</Text>
              </View>
            </View>

            {/* Khu vực lấy & giao (không lộ thông tin cá nhân khách hàng trước khi nhận) */}
            <View style={styles.areaCard}>
              <View style={styles.areaRow}>
                <View style={[styles.dot, { backgroundColor: '#0284C7' }]} />
                <View style={{ flex: 1 }}>
                  <Text style={styles.areaLabel}>Khu vực lấy hàng</Text>
                  <Text style={styles.areaValue}>{share.pickupArea}</Text>
                </View>
              </View>
              <View style={styles.divider} />
              <View style={styles.areaRow}>
                <View style={[styles.dot, { backgroundColor: '#16A34A' }]} />
                <View style={{ flex: 1 }}>
                  <Text style={styles.areaLabel}>Khu vực giao hàng</Text>
                  <Text style={styles.areaValue}>{share.deliveryArea}</Text>
                </View>
              </View>
            </View>

            {!!share.reason && (
              <View style={styles.reasonBox}>
                <Text style={styles.reasonLabel}>Ghi chú từ {share.fromShipperName}:</Text>
                <Text style={styles.reasonText}>"{share.reason}"</Text>
              </View>
            )}

            <Text style={styles.privacyNote}>
              Thông tin chi tiết khách hàng sẽ được hiển thị sau khi bạn xác nhận nhận đơn.
            </Text>

            {/* Action buttons */}
            <View style={styles.actionsRow}>
              <TouchableOpacity
                style={[styles.btn, styles.rejectBtn]}
                onPress={() => onReject(share)}
                disabled={submitting}
              >
                <X size={18} color="#DC2626" />
                <Text style={styles.rejectText}>Từ chối</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={[styles.btn, styles.acceptBtn]}
                onPress={() => onAccept(share)}
                disabled={submitting || remainingSeconds <= 0}
              >
                {submitting ? (
                  <ActivityIndicator size="small" color="#FFFFFF" />
                ) : (
                  <>
                    <Check size={18} color="#FFFFFF" />
                    <Text style={styles.acceptText}>Chấp nhận</Text>
                  </>
                )}
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.65)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 18,
  },
  card: {
    width: '100%',
    maxWidth: 400,
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    overflow: 'hidden',
    elevation: 16,
  },
  header: {
    backgroundColor: '#0F766E',
    paddingHorizontal: 16,
    paddingVertical: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  headerFallback: {
    backgroundColor: '#1D4ED8',
  },
  headerBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    flex: 1,
  },
  headerBadgeText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '800',
    letterSpacing: 0.4,
  },
  countdownPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: 'rgba(15, 23, 42, 0.35)',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
  },
  countdownText: {
    color: '#FEF08A',
    fontSize: 13,
    fontWeight: '800',
  },
  body: {
    padding: 16,
  },
  title: {
    fontSize: 15,
    fontWeight: '700',
    color: '#0F172A',
    lineHeight: 21,
  },
  orderCode: {
    marginTop: 4,
    fontSize: 13,
    fontWeight: '700',
    color: '#0284C7',
  },
  metricsRow: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 14,
  },
  metricBox: {
    flex: 1,
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderRadius: 12,
    padding: 10,
    alignItems: 'center',
  },
  metricLabel: {
    fontSize: 11,
    color: '#64748B',
    marginTop: 4,
  },
  metricValue: {
    fontSize: 15,
    fontWeight: '800',
    color: '#0F172A',
    marginTop: 2,
  },
  areaCard: {
    marginTop: 14,
    backgroundColor: '#F8FAFC',
    borderRadius: 12,
    padding: 12,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  areaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  dot: {
    width: 10,
    height: 10,
    borderRadius: 5,
  },
  areaLabel: {
    fontSize: 11,
    color: '#64748B',
    fontWeight: '600',
  },
  areaValue: {
    fontSize: 13,
    color: '#0F172A',
    fontWeight: '700',
    marginTop: 1,
  },
  divider: {
    height: 1,
    backgroundColor: '#E2E8F0',
    marginVertical: 10,
  },
  reasonBox: {
    marginTop: 12,
    backgroundColor: '#FFFBEB',
    borderRadius: 10,
    padding: 10,
    borderWidth: 1,
    borderColor: '#FDE68A',
  },
  reasonLabel: {
    fontSize: 11,
    fontWeight: '700',
    color: '#92400E',
  },
  reasonText: {
    fontSize: 12,
    color: '#78350F',
    marginTop: 2,
    fontStyle: 'italic',
  },
  privacyNote: {
    marginTop: 10,
    fontSize: 11,
    color: '#64748B',
    textAlign: 'center',
  },
  actionsRow: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 16,
  },
  btn: {
    flex: 1,
    height: 46,
    borderRadius: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  rejectBtn: {
    backgroundColor: '#FEF2F2',
    borderWidth: 1,
    borderColor: '#FECACA',
  },
  rejectText: {
    color: '#DC2626',
    fontSize: 14,
    fontWeight: '800',
  },
  acceptBtn: {
    backgroundColor: '#16A34A',
  },
  acceptText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '800',
  },
});
