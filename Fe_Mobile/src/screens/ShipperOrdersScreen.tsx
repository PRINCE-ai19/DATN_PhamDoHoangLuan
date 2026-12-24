import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  View,
  Text,
  FlatList,
  TouchableOpacity,
  StyleSheet,
  RefreshControl,
  Modal,
  ScrollView,
  Alert,
  Linking,
  TextInput,
  ActivityIndicator,
} from 'react-native';
import {
  ArrowLeft,
  ChevronRight,
  MapPin,
  MessageCircle,
  Phone,
  Navigation,
  CheckCircle2,
  Package,
  PackageCheck,
  Menu,
  Share2,
  Star,
  MessageSquareQuote,
  XCircle,
} from 'lucide-react-native';
import { useAuth } from '../context/AuthContext';
import { orderService } from '../services/orderService';
import { OrderResponseDto, OrderReviewDto } from '../types';
import { ShipperDrawerModal } from '../components/ShipperDrawerModal';
import { ShareOrderModal } from '../components/ShareOrderModal';
import { CancelReasonModal } from '../components/CancelReasonModal';
import { signalrService } from '../services/signalrService';

export const ShipperOrdersScreen: React.FC<any> = ({ navigation, route }) => {
  const { shipper, user } = useAuth();
  const [tab, setTab] = useState<'ACTIVE' | 'DONE'>('ACTIVE');
  const [orders, setOrders] = useState<OrderResponseDto[]>([]);
  const [reviewsMap, setReviewsMap] = useState<Record<number, OrderReviewDto | null>>({});
  const [refreshing, setRefreshing] = useState(false);
  const [selectedOrder, setSelectedOrder] = useState<OrderResponseDto | null>(null);
  const [selectedReview, setSelectedReview] = useState<OrderReviewDto | null>(null);
  const [loadingReview, setLoadingReview] = useState(false);
  const [openedFromAccept, setOpenedFromAccept] = useState(false);
  const [updating, setUpdating] = useState(false);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [shareModalOpen, setShareModalOpen] = useState(false);
  const [cancelTargetOrder, setCancelTargetOrder] = useState<OrderResponseDto | null>(null);
  const lastHandledAcceptKeyRef = useRef<string | null>(null);

  const loadOrders = useCallback(async (openOrderId?: number) => {
    if (!shipper) return;
    setRefreshing(true);
    try {
      const data = await orderService.getOrdersByShipper(shipper.id);
      setOrders(data);

      // Tải đánh giá của khách hàng cho các đơn đã giao
      const deliveredOrders = data.filter((o) => o.status === 'Delivered');
      if (deliveredOrders.length > 0) {
        const entries = await Promise.all(
          deliveredOrders.map(async (o) => {
            try {
              const rev = await orderService.getOrderReview(o.id);
              return [o.id, rev] as const;
            } catch {
              return [o.id, null] as const;
            }
          })
        );
        const nextMap: Record<number, OrderReviewDto | null> = {};
        for (const [orderId, rev] of entries) {
          nextMap[orderId] = rev;
        }
        setReviewsMap(nextMap);
      } else {
        setReviewsMap({});
      }

      if (openOrderId) {
        const target = data.find((o) => o.id === openOrderId);
        if (target) {
          setTab('ACTIVE');
          setOpenedFromAccept(true);
          setSelectedOrder(target);
        }
      }
    } catch (err) {
      console.warn('Lỗi tải đơn hàng Shipper:', err);
    } finally {
      setRefreshing(false);
    }
  }, [shipper]);

  // Tự động tải lại đơn mỗi khi mở màn hình hoặc nhận sự kiện SignalR mới (không cần đăng xuất đăng nhập lại)
  useEffect(() => {
    loadOrders();
    const unsubFocus = navigation.addListener('focus', () => {
      // Chỉ tải lại danh sách, không tự động bật Modal chi tiết đơn khi vào mục Đơn hàng đang giao
      loadOrders();
    });
    const unsubOffer = signalrService.onNewOrderOffer(() => loadOrders());
    const unsubStatus = signalrService.onOrderStatusChanged((orderId, newStatus) => {
      if (newStatus === 'Returned' || newStatus === 'Cancelled') {
        setSelectedOrder((prev) => (prev && prev.id === orderId ? null : prev));
        loadOrders();
      }
    });
    const unsubTransfer = signalrService.onOrderTransferred(() => loadOrders());
    const unsubShareAcc = signalrService.onOrderShareAccepted(() => loadOrders());
    const unsubReconnect = signalrService.onReconnected(() => loadOrders());
    return () => {
      unsubFocus();
      unsubOffer();
      unsubStatus();
      unsubTransfer();
      unsubShareAcc();
      unsubReconnect();
    };
  }, [loadOrders, navigation]);

  // Chỉ tự mở Chi tiết đơn 1 lần duy nhất ngay khi Shipper vừa bấm Chấp nhận đơn trên Popup
  useEffect(() => {
    const openOrderId = route?.params?.openOrderId;
    const refreshTs = route?.params?.refreshTs;
    if (openOrderId) {
      const acceptKey = `${openOrderId}_${refreshTs ?? ''}`;
      if (lastHandledAcceptKeyRef.current !== acceptKey) {
        lastHandledAcceptKeyRef.current = acceptKey;
        loadOrders(openOrderId);
      }
      navigation.setParams({ openOrderId: undefined, refreshTs: undefined });
    }
  }, [route?.params?.openOrderId, route?.params?.refreshTs, loadOrders, navigation]);

  // Tải đánh giá mới nhất mỗi khi mở Chi tiết đơn đã giao
  useEffect(() => {
    let active = true;
    if (!selectedOrder || selectedOrder.status !== 'Delivered') {
      setSelectedReview(null);
      setLoadingReview(false);
      return;
    }

    const cached = reviewsMap[selectedOrder.id];
    if (cached !== undefined) {
      setSelectedReview(cached);
    }

    const fetchReview = async () => {
      setLoadingReview(true);
      try {
        const rev = await orderService.getOrderReview(selectedOrder.id);
        if (active) {
          setSelectedReview(rev);
          setReviewsMap((prev) => ({ ...prev, [selectedOrder.id]: rev }));
        }
      } catch {
        if (active && cached === undefined) {
          setSelectedReview(null);
        }
      } finally {
        if (active) setLoadingReview(false);
      }
    };

    fetchReview();
    return () => {
      active = false;
    };
  }, [selectedOrder?.id, selectedOrder?.status]);

  const filteredOrders = orders.filter((o) =>
    tab === 'ACTIVE'
      ? ['Offered', 'Assigned', 'Accepted', 'PickingUp', 'InTransit'].includes(o.status)
      : ['Delivered', 'Failed', 'Returned', 'Cancelled'].includes(o.status)
  );

  const handlePickupTrip = async (order: OrderResponseDto) => {
    if (!shipper) return;
    setUpdating(true);
    try {
      const updated = await orderService.updateOrderStatus(order.id, {
        status: 'PickingUp',
        updatedByUserId: user?.userId || shipper.userId,
        shipperId: shipper.id,
        notes: 'Tài xế xác nhận đã lấy hàng từ người gửi.',
      });
      setSelectedOrder(updated);
      Alert.alert('Đã lấy hàng', `Đơn #${order.orderCode} đã chuyển sang trạng thái Đã lấy hàng!`);
      await loadOrders();
    } catch (err: any) {
      Alert.alert('Lỗi', err?.response?.data?.message || 'Không thể cập nhật trạng thái Đã lấy hàng.');
    } finally {
      setUpdating(false);
    }
  };

  const handleCompleteTrip = async (order: OrderResponseDto) => {
    if (!shipper) return;
    Alert.alert('Kết thúc chuyến', `Xác nhận đã giao xong đơn ${order.orderCode}?`, [
      { text: 'Huỷ', style: 'cancel' },
      {
        text: 'Kết thúc chuyến',
        onPress: async () => {
          setUpdating(true);
          try {
            await orderService.completeOrder(order.id, shipper.id);
            Alert.alert('Thành công', 'Đã kết thúc chuyến giao hàng! Khách hàng đã nhận thông báo.');
            setSelectedOrder(null);
            await loadOrders();
          } catch {
            Alert.alert('Lỗi', 'Không thể hoàn thành đơn hàng.');
          } finally {
            setUpdating(false);
          }
        },
      },
    ]);
  };

  const handleCancelTrip = (order: OrderResponseDto) => {
    if (!shipper) return;
    setSelectedOrder(null);
    setOpenedFromAccept(false);
    setCancelTargetOrder(order);
  };

  const handleConfirmCancelTrip = async (reason: string) => {
    if (!shipper || !cancelTargetOrder) return;
    setUpdating(true);
    try {
      await orderService.cancelOrderByShipper(cancelTargetOrder.id, shipper.id, reason);
      setCancelTargetOrder(null);
      Alert.alert('Đã hủy chuyến', `Đã hủy chuyến (${reason}) và gửi thông báo tới khách hàng.`);
      await loadOrders();
    } catch (err: any) {
      Alert.alert('Lỗi', err?.response?.data?.message || 'Không thể hủy chuyến.');
    } finally {
      setUpdating(false);
    }
  };

  const handleOpenDirections = (order: OrderResponseDto) => {
    setSelectedOrder(null);
    setOpenedFromAccept(false);
    navigation.navigate('OnlineMap', {
      destination: {
        orderId: order.id,
        orderCode: order.orderCode,
        pickupLat: order.pickupLat,
        pickupLng: order.pickupLng,
        pickupAddress: order.pickupAddress,
        deliveryLat: order.deliveryLat,
        deliveryLng: order.deliveryLng,
        deliveryAddress: order.deliveryAddress,
        hasPickedUp: ['PickingUp', 'InTransit'].includes(order.status),
      },
    });
  };

  const handleOpenChat = (order: OrderResponseDto) => {
    setSelectedOrder(null);
    setOpenedFromAccept(false);
    navigation.navigate('OrderChat', {
      orderId: order.id,
      orderCode: order.orderCode,
      partnerName: order.senderName || order.receiverName,
    });
  };

  return (
    <View style={styles.container}>
      {/* Header có nút Back về Bản Đồ & nút Menu */}
      <View style={styles.header}>
        <TouchableOpacity
          onPress={() => navigation.navigate('OnlineMap')}
          style={{ padding: 6 }}
        >
          <ArrowLeft size={22} color="#0F172A" />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>
          {tab === 'ACTIVE' ? 'Đơn hàng đang giao' : 'Đơn hoàn thành'}
        </Text>
        <TouchableOpacity
          onPress={() => setDrawerOpen(true)}
          style={{ padding: 6 }}
        >
          <Menu size={22} color="#0F172A" />
        </TouchableOpacity>
      </View>

      <ShipperDrawerModal
        visible={drawerOpen}
        onClose={() => setDrawerOpen(false)}
        navigation={navigation}
        currentRoute="ShipperOrders"
      />

      {/* 2 Tab nhỏ: Đang giao | Đã giao */}
      <View style={styles.tabBar}>
        <TouchableOpacity
          style={[styles.tabBtn, tab === 'ACTIVE' && styles.tabBtnActive]}
          onPress={() => setTab('ACTIVE')}
        >
          <Text style={[styles.tabText, tab === 'ACTIVE' && styles.tabTextActive]}>
            Đang giao
          </Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={[styles.tabBtn, tab === 'DONE' && styles.tabBtnActive]}
          onPress={() => setTab('DONE')}
        >
          <Text style={[styles.tabText, tab === 'DONE' && styles.tabTextActive]}>
            Đã giao
          </Text>
        </TouchableOpacity>
      </View>

      {/* Danh sách thẻ đơn hàng giống Ảnh 2 */}
      <FlatList
        data={filteredOrders}
        keyExtractor={(item) => String(item.id)}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => loadOrders()} />}
        contentContainerStyle={{ padding: 14, gap: 12 }}
        renderItem={({ item }) => {
          const total = Number(item.codAmount || 0) + Number(item.shippingFee || 0);
          return (
            <TouchableOpacity
              style={styles.orderCard}
              onPress={() => {
                setOpenedFromAccept(false);
                setSelectedOrder(item);
              }}
              activeOpacity={0.8}
            >
              <View style={styles.cardTopRow}>
                <Text style={styles.dateText}>
                  {new Date(item.createdAt).toLocaleString('vi-VN')}
                </Text>
                <Text
                  style={[
                    styles.statusPill,
                    item.status === 'Delivered' && {
                      color: '#15803D',
                      backgroundColor: '#DCFCE7',
                    },
                    (item.status === 'Returned' || item.status === 'Cancelled') && {
                      color: '#C2410C',
                      backgroundColor: '#FFEDD5',
                    },
                    item.status === 'Failed' && {
                      color: '#B91C1C',
                      backgroundColor: '#FEE2E2',
                    },
                  ]}
                >
                  {item.status === 'Returned' || item.status === 'Cancelled'
                    ? 'Đã trả hàng'
                    : item.status === 'Delivered'
                    ? 'Đã giao hàng'
                    : item.status === 'Pending'
                    ? 'Chờ phân công'
                    : item.status === 'Offered'
                    ? 'Chờ tài xế nhận'
                    : item.status === 'Assigned'
                    ? 'Đã phân công'
                    : item.status === 'Accepted'
                    ? 'Đã nhận đơn'
                    : item.status === 'PickingUp'
                    ? 'Đã lấy hàng'
                    : item.status === 'InTransit'
                    ? 'Đang giao hàng'
                    : item.status === 'Failed'
                    ? 'Giao thất bại'
                    : item.status}
                </Text>
              </View>

              <View style={styles.addrBlock}>
                <View style={styles.addrRow}>
                  <View style={styles.dotPickup} />
                  <Text style={styles.addrText} numberOfLines={1}>
                    {item.pickupAddress}
                  </Text>
                </View>
                <View style={styles.vertConnector} />
                <View style={styles.addrRow}>
                  <MapPin size={15} color="#EA580C" />
                  <Text style={styles.addrText} numberOfLines={1}>
                    {item.deliveryAddress}
                  </Text>
                </View>
              </View>

              <View style={styles.cardBottomRow}>
                <Text style={styles.moneyText}>💰 {total.toLocaleString('vi-VN')} vnđ</Text>
                {item.status === 'Delivered' && reviewsMap[item.id] ? (
                  <View style={styles.reviewBadge}>
                    <Star size={13} color="#D97706" fill="#F59E0B" />
                    <Text style={styles.reviewBadgeText}>
                      {reviewsMap[item.id]!.rating}/5 sao
                    </Text>
                  </View>
                ) : (
                  <ChevronRight size={18} color="#94A3B8" />
                )}
              </View>
            </TouchableOpacity>
          );
        }}
        ListEmptyComponent={
          <Text style={styles.emptyText}>
            {tab === 'ACTIVE' ? 'Chưa có đơn hàng nào đang giao.' : 'Chưa có đơn hàng hoàn thành.'}
          </Text>
        }
      />

      {/* MODAL CHI TIẾT ĐƠN HÀNG (Giống Ảnh 6) */}
      <Modal
        visible={!!selectedOrder}
        animationType="slide"
        onRequestClose={() => {
          setSelectedOrder(null);
          setOpenedFromAccept(false);
        }}
      >
        {selectedOrder && (
          <View style={styles.detailContainer}>
            <View style={styles.detailHeader}>
              <TouchableOpacity
                onPress={() => {
                  setSelectedOrder(null);
                  setOpenedFromAccept(false);
                }}
                style={{ padding: 6 }}
              >
                <ArrowLeft size={22} color="#0F172A" />
              </TouchableOpacity>
              <Text style={styles.detailHeaderTitle}>Chi tiết đơn</Text>
              <View style={{ width: 32 }} />
            </View>

            <ScrollView contentContainerStyle={{ padding: 16, gap: 14 }}>
              <View style={styles.detailTopRow}>
                <Text style={styles.orderCodeText}>#{selectedOrder.orderCode}</Text>
                <View style={styles.cashTag}>
                  <Text style={styles.cashTagText}>Tiền mặt</Text>
                </View>
              </View>

              {/* Thông tin khách hàng + 2 nút tròn 💬 Chat & 📞 Gọi (giống Ảnh 6) */}
              <View style={styles.customerBox}>
                <View style={styles.avatarCircle}>
                  <Package size={22} color="#0D9488" />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.customerName}>{selectedOrder.senderName}</Text>
                  <Text style={styles.customerSub}>
                    Người nhận: {selectedOrder.receiverName} • {selectedOrder.receiverPhone}
                  </Text>
                </View>

                <TouchableOpacity
                  style={styles.circleGreenBtn}
                  onPress={() => handleOpenChat(selectedOrder)}
                >
                  <MessageCircle size={18} color="#FFFFFF" />
                </TouchableOpacity>
                <TouchableOpacity
                  style={styles.circleGreenBtn}
                  onPress={() => Linking.openURL(`tel:${selectedOrder.receiverPhone}`)}
                >
                  <Phone size={18} color="#FFFFFF" />
                </TouchableOpacity>
              </View>

              {/* Địa chỉ Nhận hàng -> Giao hàng */}
              <View style={styles.sectionBox}>
                <Text style={styles.smallLabel}>Nhận hàng</Text>
                <Text style={styles.boldAddr}>{selectedOrder.pickupAddress}</Text>
                <View style={{ height: 12 }} />
                <Text style={styles.smallLabel}>Giao hàng</Text>
                <Text style={styles.boldAddr}>{selectedOrder.deliveryAddress}</Text>
              </View>

              {/* Bảng tiền */}
              <View style={styles.sectionBox}>
                <View style={styles.feeRow}>
                  <Text style={styles.feeLabel}>Gói hàng</Text>
                  <Text style={styles.feeVal}>{selectedOrder.packageName}</Text>
                </View>
                <View style={styles.feeRow}>
                  <Text style={styles.feeLabel}>Tiền thu hộ (COD)</Text>
                  <Text style={styles.feeVal}>
                    {Number(selectedOrder.codAmount || 0).toLocaleString('vi-VN')} vnđ
                  </Text>
                </View>
                <View style={styles.feeRow}>
                  <Text style={styles.feeLabel}>Phí giao hàng</Text>
                  <Text style={styles.feeVal}>
                    {Number(selectedOrder.shippingFee || 0).toLocaleString('vi-VN')} vnđ
                  </Text>
                </View>
                <View style={[styles.feeRow, { borderTopWidth: 1, borderTopColor: '#E2E8F0', paddingTop: 10 }]}>
                  <Text style={[styles.feeLabel, { fontWeight: '800', color: '#0F172A' }]}>
                    Tổng thanh toán
                  </Text>
                  <Text style={[styles.feeVal, { fontWeight: '800', color: '#15803D', fontSize: 16 }]}>
                    {(Number(selectedOrder.codAmount || 0) + Number(selectedOrder.shippingFee || 0)).toLocaleString('vi-VN')} vnđ
                  </Text>
                </View>
              </View>

              {/* Đánh giá & Bình luận của khách hàng (chỉ hiện khi đơn Đã giao) */}
              {selectedOrder.status === 'Delivered' && (
                <View style={styles.reviewBox}>
                  <View style={styles.reviewHeaderRow}>
                    <Star size={16} color="#D97706" fill="#F59E0B" />
                    <Text style={styles.reviewTitle}>Đánh giá từ khách hàng</Text>
                  </View>

                  {loadingReview && !selectedReview ? (
                    <ActivityIndicator size="small" color="#0D9488" style={{ marginVertical: 12 }} />
                  ) : selectedReview ? (
                    <>
                      <View style={styles.reviewStarsRow}>
                        {[1, 2, 3, 4, 5].map((s) => (
                          <Star
                            key={s}
                            size={24}
                            color="#F59E0B"
                            fill={s <= selectedReview.rating ? '#F59E0B' : 'transparent'}
                          />
                        ))}
                        <Text style={styles.reviewScoreText}>
                          {selectedReview.rating} / 5 sao
                        </Text>
                      </View>

                      <View style={styles.reviewCommentCard}>
                        <View style={styles.reviewCommentHeader}>
                          <MessageSquareQuote size={14} color="#0D9488" />
                          <Text style={styles.reviewCommentLabel}>Nhận xét của khách</Text>
                        </View>
                        <Text style={styles.reviewCommentText}>
                          {selectedReview.comment && selectedReview.comment.trim().length > 0
                            ? selectedReview.comment
                            : 'Khách hàng không để lại bình luận.'}
                        </Text>
                      </View>

                      {!!selectedReview.createdAt && (
                        <Text style={styles.reviewDateText}>
                          Đánh giá lúc {new Date(selectedReview.createdAt).toLocaleString('vi-VN')}
                        </Text>
                      )}
                    </>
                  ) : (
                    <Text style={styles.noReviewText}>
                      Khách hàng chưa đánh giá đơn hàng này.
                    </Text>
                  )}
                </View>
              )}

              {/* Nút xanh dương lớn "Chỉ đường" giống Ảnh 6 */}
              {!['Delivered', 'Returned', 'Cancelled', 'Failed'].includes(selectedOrder.status) && (
                <>
                  <TouchableOpacity
                    style={styles.shareOrderBtn}
                    onPress={() => setShareModalOpen(true)}
                  >
                    <Share2 size={16} color="#0F766E" />
                    <Text style={styles.shareOrderBtnText}>Chia sẻ đơn cho đồng đội</Text>
                  </TouchableOpacity>

                  <TouchableOpacity
                    style={styles.directionBtn}
                    onPress={() => handleOpenDirections(selectedOrder)}
                  >
                    <Navigation size={18} color="#FFFFFF" />
                    <Text style={styles.directionBtnText}>Chỉ đường</Text>
                  </TouchableOpacity>

                  {/* Chỉ hiện nút Đã lấy hàng, Kết thúc chuyến & Hủy chuyến khi Shipper mở từ danh sách Đang giao */}
                  {!openedFromAccept && (
                    <View style={{ gap: 10 }}>
                      {['Accepted', 'Assigned', 'Offered'].includes(selectedOrder.status) && (
                        <TouchableOpacity
                          style={[styles.stepBtn, { backgroundColor: '#0284C7' }]}
                          onPress={() => handlePickupTrip(selectedOrder)}
                          disabled={updating}
                        >
                          <PackageCheck size={16} color="#FFFFFF" />
                          <Text style={styles.stepBtnText}>Đã lấy hàng</Text>
                        </TouchableOpacity>
                      )}
                      <TouchableOpacity
                        style={[styles.stepBtn, { backgroundColor: '#15803D' }]}
                        onPress={() => handleCompleteTrip(selectedOrder)}
                        disabled={updating}
                      >
                        <CheckCircle2 size={16} color="#FFFFFF" />
                        <Text style={styles.stepBtnText}>Kết thúc chuyến</Text>
                      </TouchableOpacity>
                      <TouchableOpacity
                        style={styles.cancelTripBtn}
                        onPress={() => handleCancelTrip(selectedOrder)}
                        disabled={updating}
                      >
                        <XCircle size={16} color="#DC2626" />
                        <Text style={styles.cancelTripBtnText}>Hủy chuyến</Text>
                      </TouchableOpacity>
                    </View>
                  )}
                </>
              )}
            </ScrollView>
          </View>
        )}
      </Modal>

      {/* MODAL CHIA SẺ ĐƠN HÀNG CHO BẠN BÈ ONLINE */}
      <ShareOrderModal
        visible={shareModalOpen}
        order={selectedOrder}
        onClose={() => setShareModalOpen(false)}
        onOrderTransferred={() => {
          setSelectedOrder(null);
          setOpenedFromAccept(false);
          loadOrders();
        }}
        onCancelOrder={(o) => {
          setShareModalOpen(false);
          handleCancelTrip(o);
        }}
      />

      {/* MODAL CHỌN LÝ DO HỦY CHUYẾN */}
      <CancelReasonModal
        visible={!!cancelTargetOrder}
        orderCode={cancelTargetOrder?.orderCode}
        submitting={updating}
        onClose={() => setCancelTargetOrder(null)}
        onConfirm={handleConfirmCancelTrip}
      />
    </View>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#F8FAFC' },
  header: {
    height: 54,
    backgroundColor: '#FFFFFF',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 14,
    borderBottomWidth: 1,
    borderBottomColor: '#E2E8F0',
  },
  headerTitle: { fontSize: 17, fontWeight: '800', color: '#0F172A' },
  tabBar: {
    flexDirection: 'row',
    backgroundColor: '#FFFFFF',
    borderBottomWidth: 1,
    borderBottomColor: '#E2E8F0',
  },
  tabBtn: { flex: 1, paddingVertical: 12, alignItems: 'center' },
  tabBtnActive: { borderBottomWidth: 2.5, borderBottomColor: '#0284C7' },
  tabText: { fontSize: 14, fontWeight: '600', color: '#64748B' },
  tabTextActive: { color: '#0284C7', fontWeight: '800' },
  orderCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    padding: 14,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  cardTopRow: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 10 },
  dateText: { fontSize: 12, color: '#64748B' },
  statusPill: {
    fontSize: 11,
    fontWeight: '700',
    color: '#0284C7',
    backgroundColor: '#E0F2FE',
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 8,
  },
  addrBlock: { paddingBottom: 10, borderBottomWidth: 1, borderBottomColor: '#F1F5F9' },
  addrRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  dotPickup: {
    width: 12,
    height: 12,
    borderRadius: 6,
    backgroundColor: '#14B8A6',
    borderWidth: 2,
    borderColor: '#CCFBF1',
    marginLeft: 1,
  },
  vertConnector: {
    width: 2,
    height: 14,
    backgroundColor: '#CBD5E1',
    marginLeft: 6,
    marginVertical: 2,
  },
  addrText: { flex: 1, fontSize: 13, color: '#1E293B', fontWeight: '600' },
  cardBottomRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingTop: 10,
  },
  moneyText: { fontSize: 14, fontWeight: '800', color: '#0F172A' },
  emptyText: { textAlign: 'center', color: '#94A3B8', marginTop: 40, fontSize: 13 },
  detailContainer: { flex: 1, backgroundColor: '#FFFFFF' },
  detailHeader: {
    height: 56,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#E2E8F0',
  },
  detailHeaderTitle: { fontSize: 17, fontWeight: '800', color: '#0F172A' },
  detailTopRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  orderCodeText: { fontSize: 16, fontWeight: '800', color: '#0F172A' },
  cashTag: { backgroundColor: '#F59E0B', paddingHorizontal: 10, paddingVertical: 3, borderRadius: 10 },
  cashTagText: { color: '#FFFFFF', fontSize: 11, fontWeight: '700' },
  customerBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    padding: 12,
    backgroundColor: '#F8FAFC',
    borderRadius: 14,
  },
  avatarCircle: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: '#CCFBF1',
    alignItems: 'center',
    justifyContent: 'center',
  },
  customerName: { fontSize: 15, fontWeight: '800', color: '#0F172A' },
  customerSub: { fontSize: 12, color: '#64748B', marginTop: 2 },
  circleGreenBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: '#0D9488',
    alignItems: 'center',
    justifyContent: 'center',
  },
  sectionBox: {
    backgroundColor: '#F8FAFC',
    borderRadius: 14,
    padding: 14,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  smallLabel: { fontSize: 11, color: '#94A3B8', fontWeight: '700' },
  boldAddr: { fontSize: 14, color: '#0F172A', fontWeight: '600', marginTop: 3 },
  feeRow: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 8 },
  feeLabel: { fontSize: 13, color: '#475569' },
  feeVal: { fontSize: 13, color: '#0F172A', fontWeight: '600' },
  directionBtn: {
    backgroundColor: '#0EA5E9',
    paddingVertical: 14,
    borderRadius: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  directionBtnText: { color: '#FFFFFF', fontSize: 16, fontWeight: '800' },
  stepBtn: {
    flex: 1,
    paddingVertical: 13,
    borderRadius: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  stepBtnText: { color: '#FFFFFF', fontSize: 14, fontWeight: '800' },
  shareOrderBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: '#CCFBF1',
    paddingVertical: 12,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#99F6E4',
  },
  shareOrderBtnText: { color: '#0F766E', fontSize: 14, fontWeight: '800' },
  modalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.5)', justifyContent: 'center', padding: 20 },
  modalCard: { backgroundColor: '#FFFFFF', borderRadius: 16, padding: 20 },
  modalTitle: { fontSize: 17, fontWeight: '900', color: '#0F172A', textAlign: 'center' },
  modalSub: { fontSize: 12, color: '#64748B', textAlign: 'center', marginTop: 4, marginBottom: 12 },
  inputLabel: { fontSize: 12, fontWeight: '700', color: '#475569', marginBottom: 4 },
  input: { borderWidth: 1, borderColor: '#CBD5E1', borderRadius: 10, paddingHorizontal: 12, paddingVertical: 9, fontSize: 14 },
  modalBtns: { flexDirection: 'row', gap: 10, marginTop: 18 },
  modalCancel: { flex: 1, paddingVertical: 12, alignItems: 'center', borderRadius: 10, backgroundColor: '#F1F5F9' },
  modalCancelText: { color: '#475569', fontWeight: '700' },
  modalConfirm: { flex: 1, paddingVertical: 12, alignItems: 'center', borderRadius: 10, backgroundColor: '#0F766E' },
  modalConfirmText: { color: '#FFFFFF', fontWeight: '800' },
  reviewBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#FEF3C7',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 12,
  },
  reviewBadgeText: { fontSize: 11, fontWeight: '700', color: '#B45309' },
  reviewBox: {
    backgroundColor: '#FFFBEB',
    borderRadius: 14,
    padding: 14,
    borderWidth: 1,
    borderColor: '#FDE68A',
  },
  reviewHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: 10,
  },
  reviewTitle: { fontSize: 14, fontWeight: '800', color: '#92400E' },
  reviewStarsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: 10,
  },
  reviewScoreText: {
    marginLeft: 6,
    fontSize: 14,
    fontWeight: '800',
    color: '#B45309',
  },
  reviewCommentCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 10,
    padding: 12,
    borderWidth: 1,
    borderColor: '#FDE68A',
  },
  reviewCommentHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    marginBottom: 4,
  },
  reviewCommentLabel: { fontSize: 11, fontWeight: '700', color: '#0D9488' },
  reviewCommentText: { fontSize: 13, color: '#1E293B', lineHeight: 19 },
  reviewDateText: { fontSize: 11, color: '#92400E', marginTop: 8, textAlign: 'right' },
  noReviewText: { fontSize: 13, color: '#78716C', fontStyle: 'italic' },
  cancelTripBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 12,
    borderRadius: 12,
    backgroundColor: '#FEF2F2',
    borderWidth: 1,
    borderColor: '#FECACA',
  },
  cancelTripBtnText: { color: '#DC2626', fontSize: 14, fontWeight: '800' },
});
