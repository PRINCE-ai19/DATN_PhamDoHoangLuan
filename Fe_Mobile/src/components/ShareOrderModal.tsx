import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  FlatList,
  Modal,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import {
  Clock,
  RefreshCw,
  Share2,
  Star,
  UserCheck,
  Users,
  X,
} from 'lucide-react-native';
import { OrderResponseDto } from '../types';
import { ShipperFriendDto, shipperFriendApi } from '../services/shipperFriendApi';
import { OrderShareItemDto, orderShareApi } from '../services/orderShareApi';
import { signalrService } from '../services/signalrService';

interface Props {
  visible: boolean;
  order: OrderResponseDto | null;
  onClose: () => void;
  onOrderTransferred: () => void;
  onCancelOrder?: (order: OrderResponseDto) => void;
}

export const ShareOrderModal: React.FC<Props> = ({
  visible,
  order,
  onClose,
  onOrderTransferred,
  onCancelOrder,
}) => {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [onlineFriends, setOnlineFriends] = useState<ShipperFriendDto[]>([]);
  const [reason, setReason] = useState('Cần hỗ trợ giao đơn giúp');
  const [submittingId, setSubmittingId] = useState<number | null>(null);

  // Trạng thái đang chờ phản hồi sau khi gửi lời mời
  const [pendingShare, setPendingShare] = useState<OrderShareItemDto | null>(null);
  const [countdown, setCountdown] = useState<number>(30);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [rejectedNotice, setRejectedNotice] = useState<string | null>(null);

  const loadOnlineFriends = async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await shipperFriendApi.getOnlineAvailableFriends(order?.id);
      setOnlineFriends(data);
    } catch (err: any) {
      setError(err?.response?.data?.message || 'Không thể tải danh sách bạn bè đang Online.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (visible && order) {
      setPendingShare(null);
      setStatusMessage(null);
      setRejectedNotice(null);
      loadOnlineFriends();
    }
  }, [visible, order?.id]);

  // Đồng hồ đếm ngược 30 giây khi đang chờ bạn bè phản hồi
  useEffect(() => {
    if (!pendingShare) return;

    const calc = () => {
      const ms = new Date(pendingShare.expiredAt).getTime();
      return Math.max(0, Math.ceil((ms - Date.now()) / 1000));
    };

    setCountdown(calc());
    const timer = setInterval(() => {
      const next = calc();
      setCountdown(next);
      if (next <= 0) {
        clearInterval(timer);
        setPendingShare(null);
        setRejectedNotice(
          `${pendingShare.toShipperName} không phản hồi lời mời. Bạn có thể chọn chia sẻ cho bạn bè khác bên dưới.`
        );
        loadOnlineFriends();
      }
    }, 1000);

    return () => clearInterval(timer);
  }, [pendingShare?.id, pendingShare?.expiredAt]);

  // Lắng nghe kết quả real-time qua SignalR
  useEffect(() => {
    if (!visible || !order) return;

    const unsubTransferred = signalrService.onOrderTransferred((transfer) => {
      if (transfer.orderId === order.id) {
        setPendingShare(null);
        Alert.alert(
          'Chuyển giao thành công!',
          `Đơn ${transfer.orderCode} đã được chuyển cho Shipper ${transfer.newShipperName}.`
        );
        onOrderTransferred();
        onClose();
      }
    });

    const unsubRejected = signalrService.onOrderShareRejected((share) => {
      if (share.orderId === order.id) {
        setPendingShare(null);
        setStatusMessage(null);
        setRejectedNotice(
          `${share.toShipperName} đã từ chối nhận đơn. Bạn có thể chọn chia sẻ cho bạn bè tiếp theo bên dưới.`
        );
        setOnlineFriends((prev) => prev.filter((f) => f.shipperId !== share.toShipperId));
        loadOnlineFriends();
      }
    });

    const unsubExpired = signalrService.onOrderShareExpired((share) => {
      if (share.orderId === order.id) {
        setPendingShare(null);
        setStatusMessage(null);
        setRejectedNotice(
          `${share.toShipperName} không phản hồi lời mời. Bạn có thể chọn chia sẻ cho bạn bè khác bên dưới.`
        );
        loadOnlineFriends();
      }
    });

    const unsubFailed = signalrService.onOrderAssignmentFailed((failure) => {
      if (failure.orderId === order.id) {
        setPendingShare(null);
        Alert.alert(
          'Không tìm thấy Shipper phù hợp',
          failure.reason
        );
        onOrderTransferred();
        onClose();
      }
    });

    return () => {
      unsubTransferred();
      unsubRejected();
      unsubExpired();
      unsubFailed();
    };
  }, [visible, order?.id]);

  const handleConfirmShare = (friend: ShipperFriendDto) => {
    if (!order) return;
    Alert.alert(
      'Xác nhận chia sẻ đơn hàng',
      `Gửi lời mời chia sẻ đơn ${order.orderCode} cho ${friend.fullName} (${friend.shipperCode})?`,
      [
        { text: 'Hủy', style: 'cancel' },
        {
          text: 'Chia sẻ ngay',
          onPress: async () => {
            setSubmittingId(friend.shipperId);
            try {
              const created = await orderShareApi.createOrderShare({
                orderId: order.id,
                toShipperId: friend.shipperId,
                reason: reason.trim() || undefined,
              });
              setPendingShare(created);
              setStatusMessage(`Đang chờ ${friend.fullName} phản hồi...`);
            } catch (err: any) {
              Alert.alert(
                'Không thể chia sẻ đơn',
                err?.response?.data?.message || 'Đã xảy ra lỗi khi gửi lời mời chia sẻ.'
              );
            } finally {
              setSubmittingId(null);
            }
          },
        },
      ]
    );
  };

  const handleCancelShare = async () => {
    if (!pendingShare) return;
    try {
      await orderShareApi.cancelOrderShare(pendingShare.id);
      setPendingShare(null);
      setStatusMessage(null);
      Alert.alert('Đã hủy lời mời', 'Đơn hàng vẫn thuộc quyền phụ trách của bạn.');
    } catch (err: any) {
      Alert.alert('Thông báo', err?.response?.data?.message || 'Không thể hủy lời mời này.');
    }
  };

  if (!order) return null;

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <View style={styles.overlay}>
        <View style={styles.sheet}>
          {/* Header */}
          <View style={styles.header}>
            <View style={styles.headerLeft}>
              <Share2 size={20} color="#0F766E" />
              <View>
                <Text style={styles.headerTitle}>Chia sẻ đơn hàng</Text>
                <Text style={styles.headerSub}>
                  {order.orderCode} • {Math.round(order.shippingFee).toLocaleString('vi-VN')} đ
                </Text>
              </View>
            </View>
            <TouchableOpacity onPress={onClose} style={styles.closeBtn}>
              <X size={20} color="#64748B" />
            </TouchableOpacity>
          </View>

          {pendingShare ? (
            /* Trạng thái đang chờ phản hồi kèm đếm ngược 30 giây */
            <View style={styles.waitingBox}>
              <View style={styles.timerCircle}>
                <Clock size={22} color="#0F766E" />
                <Text style={styles.timerNumber}>{countdown}s</Text>
              </View>
              <Text style={styles.waitingTitle}>
                Đã gửi tới {pendingShare.toShipperName}
              </Text>
              <Text style={styles.waitingDesc}>
                {statusMessage ||
                  'Trong thời gian chờ, bạn vẫn là người phụ trách đơn hàng. Nếu bạn bè từ chối hoặc hết 30 giây, hệ thống sẽ báo lại để bạn chọn bạn bè khác.'}
              </Text>

              <View style={styles.waitingActions}>
                <TouchableOpacity style={styles.cancelShareBtn} onPress={handleCancelShare}>
                  <Text style={styles.cancelShareText}>Hủy lời mời</Text>
                </TouchableOpacity>
                <TouchableOpacity style={styles.minimizeBtn} onPress={onClose}>
                  <Text style={styles.minimizeText}>Đóng hộp thoại</Text>
                </TouchableOpacity>
              </View>
            </View>
          ) : (
            <>
              {rejectedNotice ? (
                <View style={styles.rejectedBanner}>
                  <Text style={styles.rejectedBannerText}>{rejectedNotice}</Text>
                </View>
              ) : null}

              {/* Lý do chia sẻ */}
              <View style={styles.reasonWrap}>
                <Text style={styles.label}>Ghi chú chia sẻ (tùy chọn)</Text>
                <TextInput
                  style={styles.input}
                  value={reason}
                  onChangeText={setReason}
                  placeholder="Nhập lý do cần hỗ trợ..."
                  placeholderTextColor="#94A3B8"
                />
              </View>

              {/* Danh sách bạn bè Online & Available */}
              <View style={styles.sectionHeader}>
                <Text style={styles.sectionTitle}>
                  Bạn bè đang Online & Sẵn sàng ({onlineFriends.length})
                </Text>
                <TouchableOpacity onPress={loadOnlineFriends} style={styles.refreshBtn}>
                  <RefreshCw size={14} color="#0284C7" />
                  <Text style={styles.refreshText}>Làm mới</Text>
                </TouchableOpacity>
              </View>

              {loading ? (
                <View style={styles.centerBox}>
                  <ActivityIndicator size="large" color="#0F766E" />
                  <Text style={styles.centerText}>Đang tải danh sách bạn bè...</Text>
                </View>
              ) : error ? (
                <View style={styles.centerBox}>
                  <Text style={styles.errorText}>{error}</Text>
                  <TouchableOpacity style={styles.retryBtn} onPress={loadOnlineFriends}>
                    <Text style={styles.retryText}>Thử lại</Text>
                  </TouchableOpacity>
                </View>
              ) : onlineFriends.length === 0 ? (
                <View style={styles.centerBox}>
                  <Users size={36} color="#DC2626" />
                  <Text style={styles.emptyTitle}>Không còn Shipper nào để chia sẻ</Text>
                  <Text style={styles.emptyDesc}>
                    Hiện không còn bạn bè nào đang rảnh hoặc tất cả đã từ chối đơn hàng này. Bạn chỉ có thể tự mình giao hoặc từ chối đơn hàng.
                  </Text>
                  <View style={styles.noShipperActions}>
                    <TouchableOpacity
                      style={styles.selfDeliverBtn}
                      onPress={onClose}
                      activeOpacity={0.85}
                    >
                      <Text style={styles.selfDeliverText}>Tự mình giao</Text>
                    </TouchableOpacity>
                    {onCancelOrder ? (
                      <TouchableOpacity
                        style={styles.rejectOrderBtn}
                        onPress={() => {
                          onClose();
                          onCancelOrder(order);
                        }}
                        activeOpacity={0.85}
                      >
                        <Text style={styles.rejectOrderText}>Từ chối đơn hàng</Text>
                      </TouchableOpacity>
                    ) : null}
                  </View>
                </View>
              ) : (
                <FlatList
                  data={onlineFriends}
                  keyExtractor={(item) => String(item.shipperId)}
                  style={{ maxHeight: 320 }}
                  contentContainerStyle={{ gap: 10, paddingBottom: 12 }}
                  renderItem={({ item }) => (
                    <View style={styles.friendRow}>
                      <View style={styles.avatar}>
                        <Text style={styles.avatarText}>
                          {(item.fullName || 'S').charAt(0).toUpperCase()}
                        </Text>
                        <View style={styles.onlineDot} />
                      </View>
                      <View style={{ flex: 1 }}>
                        <Text style={styles.friendName} numberOfLines={1}>
                          {item.fullName}
                        </Text>
                        <Text style={styles.friendMeta}>
                          {item.shipperCode} • {item.licensePlate}
                        </Text>
                        <View style={styles.badgeRow}>
                          <View style={styles.availableBadge}>
                            <UserCheck size={11} color="#15803D" />
                            <Text style={styles.availableBadgeText}>
                              Sẵn sàng ({item.currentActiveOrders}/{item.maxActiveOrders} đơn)
                            </Text>
                          </View>
                          <View style={styles.ratingBadge}>
                            <Star size={11} color="#D97706" />
                            <Text style={styles.ratingText}>{item.rating.toFixed(1)}</Text>
                          </View>
                        </View>
                      </View>
                      <TouchableOpacity
                        style={styles.shareBtn}
                        onPress={() => handleConfirmShare(item)}
                        disabled={submittingId !== null}
                      >
                        {submittingId === item.shipperId ? (
                          <ActivityIndicator size="small" color="#FFFFFF" />
                        ) : (
                          <Text style={styles.shareBtnText}>Chia sẻ</Text>
                        )}
                      </TouchableOpacity>
                    </View>
                  )}
                />
              )}
            </>
          )}
        </View>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.55)',
    justifyContent: 'flex-end',
  },
  sheet: {
    backgroundColor: '#FFFFFF',
    borderTopLeftRadius: 22,
    borderTopRightRadius: 22,
    padding: 16,
    maxHeight: '85%',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingBottom: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#F1F5F9',
  },
  headerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  headerTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: '#0F172A',
  },
  headerSub: {
    fontSize: 12,
    color: '#64748B',
    fontWeight: '600',
  },
  closeBtn: {
    padding: 6,
  },
  reasonWrap: {
    marginTop: 12,
  },
  label: {
    fontSize: 12,
    fontWeight: '700',
    color: '#475569',
    marginBottom: 6,
  },
  input: {
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 13,
    color: '#0F172A',
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 14,
    marginBottom: 10,
  },
  sectionTitle: {
    fontSize: 13,
    fontWeight: '800',
    color: '#0F172A',
  },
  refreshBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  refreshText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#0284C7',
  },
  centerBox: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 28,
    paddingHorizontal: 16,
  },
  centerText: {
    marginTop: 8,
    fontSize: 13,
    color: '#64748B',
  },
  errorText: {
    fontSize: 13,
    color: '#DC2626',
    textAlign: 'center',
  },
  retryBtn: {
    marginTop: 10,
    backgroundColor: '#0284C7',
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 8,
  },
  retryText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '700',
  },
  emptyTitle: {
    marginTop: 10,
    fontSize: 14,
    fontWeight: '700',
    color: '#334155',
  },
  emptyDesc: {
    marginTop: 4,
    fontSize: 12,
    color: '#64748B',
    textAlign: 'center',
    lineHeight: 18,
  },
  friendRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderRadius: 14,
    padding: 10,
  },
  avatar: {
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: '#0F766E',
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  avatarText: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '800',
  },
  onlineDot: {
    position: 'absolute',
    bottom: 0,
    right: 0,
    width: 12,
    height: 12,
    borderRadius: 6,
    backgroundColor: '#22C55E',
    borderWidth: 2,
    borderColor: '#FFFFFF',
  },
  friendName: {
    fontSize: 14,
    fontWeight: '800',
    color: '#0F172A',
  },
  friendMeta: {
    fontSize: 11,
    color: '#64748B',
    marginTop: 1,
  },
  badgeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: 4,
  },
  availableBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    backgroundColor: '#DCFCE7',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 6,
  },
  availableBadgeText: {
    fontSize: 10,
    fontWeight: '700',
    color: '#15803D',
  },
  ratingBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
    backgroundColor: '#FEF3C7',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 6,
  },
  ratingText: {
    fontSize: 10,
    fontWeight: '700',
    color: '#B45309',
  },
  shareBtn: {
    backgroundColor: '#0F766E',
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderRadius: 10,
    minWidth: 74,
    alignItems: 'center',
  },
  shareBtnText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '800',
  },
  waitingBox: {
    alignItems: 'center',
    paddingVertical: 20,
    paddingHorizontal: 10,
  },
  timerCircle: {
    width: 84,
    height: 84,
    borderRadius: 42,
    backgroundColor: '#F0FDFA',
    borderWidth: 3,
    borderColor: '#0F766E',
    alignItems: 'center',
    justifyContent: 'center',
  },
  timerNumber: {
    fontSize: 20,
    fontWeight: '900',
    color: '#0F766E',
    marginTop: 2,
  },
  waitingTitle: {
    marginTop: 14,
    fontSize: 16,
    fontWeight: '800',
    color: '#0F172A',
  },
  waitingDesc: {
    marginTop: 6,
    fontSize: 13,
    color: '#475569',
    textAlign: 'center',
    lineHeight: 19,
  },
  waitingActions: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 18,
    width: '100%',
  },
  cancelShareBtn: {
    flex: 1,
    paddingVertical: 12,
    borderRadius: 12,
    backgroundColor: '#FEF2F2',
    borderWidth: 1,
    borderColor: '#FECACA',
    alignItems: 'center',
  },
  cancelShareText: {
    color: '#DC2626',
    fontSize: 13,
    fontWeight: '800',
  },
  minimizeBtn: {
    flex: 1,
    paddingVertical: 12,
    borderRadius: 12,
    backgroundColor: '#F1F5F9',
    alignItems: 'center',
  },
  minimizeText: {
    color: '#334155',
    fontSize: 13,
    fontWeight: '700',
  },
  rejectedBanner: {
    backgroundColor: '#FEF2F2',
    borderWidth: 1,
    borderColor: '#FECACA',
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
    marginBottom: 12,
  },
  rejectedBannerText: {
    fontSize: 12.5,
    fontWeight: '600',
    color: '#B91C1C',
    lineHeight: 18,
  },
  noShipperActions: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 16,
    width: '100%',
  },
  selfDeliverBtn: {
    flex: 1,
    paddingVertical: 12,
    borderRadius: 12,
    backgroundColor: '#0F766E',
    alignItems: 'center',
  },
  selfDeliverText: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '800',
  },
  rejectOrderBtn: {
    flex: 1,
    paddingVertical: 12,
    borderRadius: 12,
    backgroundColor: '#FEF2F2',
    borderWidth: 1,
    borderColor: '#FECACA',
    alignItems: 'center',
  },
  rejectOrderText: {
    color: '#DC2626',
    fontSize: 13,
    fontWeight: '800',
  },
});
