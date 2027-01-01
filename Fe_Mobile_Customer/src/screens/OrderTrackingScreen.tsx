import React, { useEffect, useRef, useState } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  ActivityIndicator,
  Alert,
  Modal,
  ScrollView,
} from 'react-native';
import { ArrowLeft, MessageCircle, CheckCircle2, Truck, X, Package, MapPin, XCircle } from 'lucide-react-native';
import { CustomerTrackingMap } from '../components/CustomerTrackingMap';
import { CancelReasonModal } from '../components/CancelReasonModal';
import { useAuth } from '../context/AuthContext';
import { customerSignalR } from '../services/signalrService';
import { customerApi } from '../services/customerApi';
import { OrderItem, ScoredShipper } from '../types';

export const OrderTrackingScreen: React.FC<any> = ({ route, navigation }) => {
  const {
    order: initialOrder,
    shipper,
    isRandomDispatch = false,
    rejectedShipperIds = [],
  }: {
    order: OrderItem;
    shipper?: ScoredShipper;
    isRandomDispatch?: boolean;
    rejectedShipperIds?: number[];
  } = route.params;

  const { customer } = useAuth();
  const [currentOrder, setCurrentOrder] = useState<OrderItem>(initialOrder);
  const [currentShipper, setCurrentShipper] = useState<ScoredShipper | undefined>(shipper);
  const [orderStatus, setOrderStatus] = useState<string>(initialOrder.status);
  const [cancelling, setCancelling] = useState(false);
  const [cancelModalOpen, setCancelModalOpen] = useState(false);
  const [bannerText, setBannerText] = useState<string>(
    initialOrder.status === 'Offered'
      ? 'Đang chờ tài xế xác nhận đơn hàng...'
      : 'Đơn hàng đã được chấp nhận • Đang theo dõi vị trí tài xế'
  );
  const [shipperPos, setShipperPos] = useState<{ lat: number; lng: number }>({
    lat: initialOrder.pickupLat,
    lng: initialOrder.pickupLng,
  });
  const [detailVisible, setDetailVisible] = useState(false);

  // Danh sách ID tài xế đã từ chối đơn hàng này (không chia sẻ lại cho họ)
  const rejectedShippersRef = useRef<number[]>(rejectedShipperIds);
  // Khóa chống gọi trùng dispatchNextRandomShipper khi SignalR bắn nhiều gói Rejected cùng lúc
  const isDispatchingRef = useRef<boolean>(false);
  const lastHandledRejectedShipperRef = useRef<number | null>(null);

  // Đồng bộ lại thông tin đơn hàng & tài xế phụ trách mới nhất (đặc biệt khi Shipper chuyển giao đơn cho bạn bè)
  const syncLatestOrderAndShipper = async (orderId: number) => {
    try {
      const freshOrder = await customerApi.getOrderById(orderId);
      setCurrentOrder(freshOrder);
      setOrderStatus(freshOrder.status);

      if (freshOrder.shipperId) {
        customerSignalR.joinShipperTrackingGroup(freshOrder.shipperId);
        const detail = await customerApi.getShipperById(freshOrder.shipperId);
        if (detail) {
          setCurrentShipper({
            shipperId: detail.id,
            fullName: detail.fullName || freshOrder.shipperName || 'Tài xế giao hàng',
            phoneNumber: detail.phoneNumber || '',
            avatarUrl: detail.avatarUrl || undefined,
            licensePlate: detail.licensePlate || '',
            vehicleType: detail.vehicleType || '',
            distanceKm: freshOrder.estimatedDistanceKm || 0,
            maxActiveOrders: 5,
            rating: detail.rating || 5,
            distanceScore: 0,
            loadScore: 0,
            timeScore: 0,
            totalScore: 0,
            isSelected: true,
          });

          if (
            typeof detail.currentLatitude === 'number' &&
            typeof detail.currentLongitude === 'number' &&
            (detail.currentLatitude !== 0 || detail.currentLongitude !== 0)
          ) {
            setShipperPos({
              lat: detail.currentLatitude,
              lng: detail.currentLongitude,
            });
          }
        }
      }
    } catch {
      // Bỏ qua nếu lỗi mạng tạm thời
    }
  };

  // Hàm tự động tìm và gán ngẫu nhiên tài xế tiếp theo
  const dispatchNextRandomShipper = async () => {
    if (isDispatchingRef.current) return;
    isDispatchingRef.current = true;
    setBannerText('⏳ Tài xế đã từ chối. Đang tìm tài xế ngẫu nhiên khác...');
    try {
      const result = await customerApi.suggestShippers(currentOrder.id);
      const allCandidates: ScoredShipper[] = result.rankedCandidates || [];

      // Lọc bỏ tất cả tài xế đã từ chối trước đó
      const availableCandidates = allCandidates.filter(
        (c) => !rejectedShippersRef.current.includes(c.shipperId)
      );

      if (availableCandidates.length === 0) {
        setBannerText('Tất cả tài xế đều bận hoặc đã từ chối đơn');
        Alert.alert(
          'Hết tài xế khả dụng',
          'Tất cả tài xế trong khu vực đều đã từ chối đơn hàng hoặc đang bận. Vui lòng thử lại sau ít phút!',
          [
            {
              text: 'Quay lại',
              onPress: () => navigation.navigate('MainTabs'),
            },
          ]
        );
        return;
      }

      // Chọn ngẫu nhiên 1 tài xế trong số còn lại
      const randomIndex = Math.floor(Math.random() * availableCandidates.length);
      const nextShipper = availableCandidates[randomIndex];

      // Gửi yêu cầu đơn hàng tới tài xế mới
      await customerApi.requestShipper(currentOrder.id, nextShipper.shipperId);

      // Cập nhật lắng nghe SignalR của tài xế mới
      customerSignalR.joinShipperTrackingGroup(nextShipper.shipperId);

      setCurrentShipper(nextShipper);
      setCurrentOrder((prev) => ({
        ...prev,
        shipperId: nextShipper.shipperId,
        shipperName: nextShipper.fullName,
        status: 'Offered',
      }));
      setOrderStatus('Offered');
      setBannerText(`Đã chuyển đơn tới tài xế ${nextShipper.fullName}. Đang chờ xác nhận...`);
    } catch (err: any) {
      Alert.alert(
        'Lỗi điều phối',
        err?.response?.data?.message || 'Không thể tự động tìm tài xế tiếp theo.',
        [
          {
            text: 'Về danh sách',
            onPress: () =>
              navigation.replace('SuggestedShippers', {
                order: currentOrder,
                rejectedShipperIds: rejectedShippersRef.current,
              }),
          },
        ]
      );
    } finally {
      isDispatchingRef.current = false;
    }
  };

  useEffect(() => {
    syncLatestOrderAndShipper(initialOrder.id);
  }, [initialOrder.id]);

  useEffect(() => {
    let active = true;
    customerSignalR.joinOrderTrackingGroup(currentOrder.id);
    const activeShipperId = currentOrder.shipperId || currentShipper?.shipperId;
    if (activeShipperId) {
      customerSignalR.joinShipperTrackingGroup(activeShipperId);
      // Lấy vị trí hiện tại thật của Shipper từ Database để hiển thị khớp với App Shipper & Admin
      customerApi.getShipperById(activeShipperId).then((detail) => {
        if (
          active &&
          detail &&
          typeof detail.currentLatitude === 'number' &&
          typeof detail.currentLongitude === 'number' &&
          (detail.currentLatitude !== 0 || detail.currentLongitude !== 0)
        ) {
          setShipperPos({
            lat: detail.currentLatitude,
            lng: detail.currentLongitude,
          });
        }
      });
    }

    const unsubStatus = customerSignalR.onStatusChanged((orderId, newStatus, msg) => {
      if (orderId !== currentOrder.id) return;
      setOrderStatus(newStatus);
      setBannerText(msg);

      if (['Accepted', 'Assigned', 'PickingUp', 'InTransit'].includes(newStatus)) {
        // Khi tài xế nhận đơn hoặc đơn được chuyển giao sang tài xế mới -> cập nhật ngay thông tin & GPS tài xế mới
        syncLatestOrderAndShipper(currentOrder.id);
      }

      if (newStatus === 'Rejected') {
        // Ghi nhận tài xế vừa từ chối vào danh sách loại trừ (không gửi lại)
        const rejectedId = currentShipper?.shipperId || currentOrder.shipperId;

        // Bỏ qua nếu gói tin Rejected này là gói trùng lặp của cùng 1 tài xế hoặc đang trong lúc chuyển đơn
        if (isDispatchingRef.current) return;
        if (rejectedId && lastHandledRejectedShipperRef.current === rejectedId) return;
        if (rejectedId) {
          lastHandledRejectedShipperRef.current = rejectedId;
          if (!rejectedShippersRef.current.includes(rejectedId)) {
            rejectedShippersRef.current.push(rejectedId);
          }
        }

        // Tự động tìm tài xế ngẫu nhiên khác
        if (isRandomDispatch) {
          dispatchNextRandomShipper();
        } else {
          Alert.alert('Tài xế từ chối', msg, [
            {
              text: 'Tìm ngẫu nhiên tài xế khác',
              onPress: () => dispatchNextRandomShipper(),
            },
            {
              text: 'Xem danh sách',
              onPress: () =>
                navigation.replace('SuggestedShippers', {
                  order: currentOrder,
                  rejectedShipperIds: rejectedShippersRef.current,
                }),
            },
          ]);
        }
      } else if (newStatus === 'ShipperCancelled') {
        const cancelledId = currentShipper?.shipperId || currentOrder.shipperId;
        if (cancelledId && !rejectedShippersRef.current.includes(cancelledId)) {
          rejectedShippersRef.current.push(cancelledId);
        }
        setOrderStatus('Pending');
        setCurrentShipper(undefined);
        setCurrentOrder((prev) => ({
          ...prev,
          status: 'Pending',
          shipperId: undefined,
          shipperName: undefined,
        }));
        Alert.alert(
          'Tài xế đã hủy chuyến',
          msg || 'Tài xế đã hủy chuyến cho đơn hàng này. Vui lòng chọn tài xế khác!',
          [
            {
              text: 'Chọn tài xế khác',
              onPress: () =>
                navigation.replace('SuggestedShippers', {
                  order: {
                    ...currentOrder,
                    status: 'Pending',
                    shipperId: undefined,
                    shipperName: undefined,
                  },
                  rejectedShipperIds: rejectedShippersRef.current,
                }),
            },
            {
              text: 'Về danh sách đơn',
              onPress: () =>
                navigation.navigate('MainTabs', {
                  initialTab: 'ACTIVE',
                  refreshAt: Date.now(),
                }),
            },
          ]
        );
      }
    });

    const unsubGps = customerSignalR.onGpsLocation((loc) => {
      const activeId = currentOrder.shipperId || currentShipper?.shipperId;
      if (activeId && loc.shipperId !== activeId) return;
      setShipperPos({ lat: loc.latitude, lng: loc.longitude });
    });

    const unsubCompleted = customerSignalR.onOrderCompleted((info) => {
      if (info.orderId !== currentOrder.id) return;
      setOrderStatus('Delivered');
      setBannerText('🎉 Đơn hàng đã hoàn thành!');
    });

    const unsubCustomerNotif = customerSignalR.onCustomerNotification((notif) => {
      if (notif.orderId === currentOrder.id) {
        syncLatestOrderAndShipper(currentOrder.id);
      }
    });

    return () => {
      active = false;
      unsubStatus();
      unsubGps();
      unsubCompleted();
      unsubCustomerNotif();
    };
  }, [currentOrder.id, currentOrder.shipperId, currentShipper?.shipperId]);

  const handleCancelOrder = () => {
    setDetailVisible(false);
    setCancelModalOpen(true);
  };

  const handleConfirmCancelOrder = async (reason: string) => {
    setCancelling(true);
    try {
      await customerApi.cancelOrderByCustomer(
        currentOrder.id,
        customer?.id || currentOrder.customerId,
        reason
      );
      setCancelModalOpen(false);
      setDetailVisible(false);
      setOrderStatus('Returned');
      Alert.alert(
        'Đã trả hàng',
        `Đơn hàng đã được hủy (${reason}) và chuyển sang trạng thái Đã trả hàng.`,
        [
          {
            text: 'OK',
            onPress: () =>
              navigation.navigate('MainTabs', {
                initialTab: 'DONE',
                refreshAt: Date.now(),
              }),
          },
        ]
      );
    } catch (err: any) {
      Alert.alert('Lỗi', err?.response?.data?.message || 'Không thể hủy đơn hàng.');
    } finally {
      setCancelling(false);
    }
  };

  const formatOrderStatusLabel = (st: string) => {
    switch (st) {
      case 'Pending':
        return 'Chờ chọn tài xế';
      case 'Offered':
        return 'Chờ tài xế xác nhận';
      case 'Assigned':
        return 'Đã phân công';
      case 'Accepted':
        return 'Tài xế đã nhận đơn';
      case 'PickingUp':
        return 'Đã lấy hàng';
      case 'InTransit':
        return 'Đang giao hàng';
      case 'Delivered':
        return 'Đã giao hàng';
      case 'Failed':
        return 'Giao thất bại';
      case 'Returned':
      case 'Cancelled':
        return 'Đã trả hàng';
      default:
        return st;
    }
  };

  return (
    <View style={styles.container}>
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity onPress={() => navigation.navigate('MainTabs')} style={{ padding: 6 }}>
          <ArrowLeft size={22} color="#0F172A" />
        </TouchableOpacity>
        <View style={{ flex: 1 }}>
          <Text style={styles.headerTitle}>Theo dõi đơn #{currentOrder.orderCode}</Text>
          <Text style={styles.headerSub}>
            Trạng thái: {formatOrderStatusLabel(orderStatus)}
          </Text>
        </View>
      </View>

      {/* Banner thông báo Real-time */}
      <View style={styles.notifyCard}>
        {orderStatus === 'Offered' ? (
          <ActivityIndicator size="small" color="#0D9488" />
        ) : (
          <CheckCircle2 size={22} color="#16A34A" />
        )}
        <View style={{ flex: 1 }}>
          <Text style={styles.notifyTitle}>
            {orderStatus === 'Offered'
              ? 'Đang gửi yêu cầu tới tài xế'
              : orderStatus === 'PickingUp'
              ? 'Tài xế đã lấy hàng'
              : orderStatus === 'InTransit'
              ? 'Đơn hàng đang được giao'
              : orderStatus === 'Delivered'
              ? 'Đơn hàng đã hoàn thành'
              : orderStatus === 'Returned' || orderStatus === 'Cancelled'
              ? 'Đơn hàng đã trả hàng'
              : 'Đơn hàng đã được chấp nhận'}
          </Text>
          <Text style={styles.notifySub}>{bannerText}</Text>
        </View>
      </View>

      {/* Bản đồ theo dõi vị trí tài xế di chuyển thời gian thực */}
      <View style={{ flex: 1 }}>
        <CustomerTrackingMap
          shipperLat={shipperPos.lat}
          shipperLng={shipperPos.lng}
          pickupLat={currentOrder.pickupLat}
          pickupLng={currentOrder.pickupLng}
          deliveryLat={currentOrder.deliveryLat}
          deliveryLng={currentOrder.deliveryLng}
        />
      </View>

      {/* Thẻ thông tin tài xế + nút Chat Real-time phía dưới (bấm vào xem chi tiết đơn hàng) */}
      <View style={styles.bottomCard}>
        <View style={styles.driverRow}>
          <TouchableOpacity
            style={styles.driverInfoTouch}
            activeOpacity={0.75}
            onPress={() => setDetailVisible(true)}
          >
            <View style={styles.driverAvatar}>
              <Truck size={22} color="#0D9488" />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.driverName}>
                {currentShipper?.fullName || currentOrder.shipperName || 'Tài xế giao hàng'}
              </Text>
              <Text style={styles.driverSub}>
                {currentShipper
                  ? `${currentShipper.licensePlate || ''} • ⭐ ${currentShipper.rating || 5}/5`
                  : 'Đang di chuyển tới bạn'}
              </Text>
              <Text style={styles.viewDetailHint}>Xem chi tiết đơn hàng ›</Text>
            </View>
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.chatBtn}
            onPress={() =>
              navigation.navigate('OrderChat', {
                orderId: currentOrder.id,
                orderCode: currentOrder.orderCode,
                partnerName: currentShipper?.fullName || currentOrder.shipperName || 'Tài xế',
              })
            }
          >
            <MessageCircle size={18} color="#FFFFFF" />
            <Text style={styles.chatBtnText}>Nhắn tin</Text>
          </TouchableOpacity>
        </View>

        {!['Delivered', 'Returned', 'Cancelled', 'Failed'].includes(orderStatus) && (
          <TouchableOpacity
            style={styles.cancelOrderBtn}
            onPress={handleCancelOrder}
            disabled={cancelling}
          >
            <XCircle size={16} color="#DC2626" />
            <Text style={styles.cancelOrderBtnText}>
              {cancelling ? 'Đang hủy đơn...' : 'Hủy đơn hàng'}
            </Text>
          </TouchableOpacity>
        )}
      </View>

      {/* Modal Chi tiết đơn hàng đang giao cho Khách hàng */}
      <Modal
        visible={detailVisible}
        transparent
        animationType="slide"
        onRequestClose={() => setDetailVisible(false)}
      >
        <View style={styles.detailOverlay}>
          <View style={styles.detailSheet}>
            <View style={styles.detailHeader}>
              <View>
                <Text style={styles.detailTitle}>Chi tiết đơn hàng</Text>
                <Text style={styles.detailCode}>
                  #{currentOrder.orderCode} • {formatOrderStatusLabel(orderStatus)}
                </Text>
              </View>
              <TouchableOpacity onPress={() => setDetailVisible(false)} style={{ padding: 6 }}>
                <X size={20} color="#64748B" />
              </TouchableOpacity>
            </View>

            <ScrollView style={{ maxHeight: 420 }} contentContainerStyle={{ gap: 12, paddingBottom: 12 }}>
              <View style={styles.detailBlock}>
                <View style={styles.detailBlockTitleRow}>
                  <MapPin size={15} color="#0D9488" />
                  <Text style={styles.detailBlockTitle}>Lộ trình giao nhận</Text>
                </View>
                <Text style={styles.detailLabel}>Điểm lấy hàng</Text>
                <Text style={styles.detailValue}>{currentOrder.pickupAddress}</Text>
                <Text style={styles.detailSubValue}>
                  Người gửi: {currentOrder.senderName} • {currentOrder.senderPhone}
                </Text>

                <View style={styles.detailDivider} />

                <Text style={styles.detailLabel}>Điểm giao hàng</Text>
                <Text style={styles.detailValue}>{currentOrder.deliveryAddress}</Text>
                <Text style={styles.detailSubValue}>
                  Người nhận: {currentOrder.receiverName} • {currentOrder.receiverPhone}
                </Text>
              </View>

              <View style={styles.detailBlock}>
                <View style={styles.detailBlockTitleRow}>
                  <Package size={15} color="#EA580C" />
                  <Text style={styles.detailBlockTitle}>Thông tin kiện hàng & Chi phí</Text>
                </View>
                <View style={styles.kvRow}>
                  <Text style={styles.kvKey}>Tên hàng hóa</Text>
                  <Text style={styles.kvVal}>{currentOrder.packageName || 'Hàng hóa tiêu chuẩn'}</Text>
                </View>
                <View style={styles.kvRow}>
                  <Text style={styles.kvKey}>Khoảng cách ước tính</Text>
                  <Text style={styles.kvVal}>
                    {currentOrder.estimatedDistanceKm ? `${currentOrder.estimatedDistanceKm} km` : '—'}
                  </Text>
                </View>
                <View style={styles.kvRow}>
                  <Text style={styles.kvKey}>Phí giao hàng</Text>
                  <Text style={[styles.kvVal, { color: '#059669' }]}>
                    {Math.round(currentOrder.shippingFee || 0).toLocaleString('vi-VN')}đ
                  </Text>
                </View>
                <View style={styles.kvRow}>
                  <Text style={styles.kvKey}>Tiền thu hộ COD</Text>
                  <Text style={[styles.kvVal, { color: '#EA580C' }]}>
                    {Math.round(currentOrder.codAmount || 0).toLocaleString('vi-VN')}đ
                  </Text>
                </View>
              </View>

              <View style={styles.detailBlock}>
                <View style={styles.detailBlockTitleRow}>
                  <Truck size={15} color="#0284C7" />
                  <Text style={styles.detailBlockTitle}>Tài xế phụ trách</Text>
                </View>
                <Text style={styles.detailValue}>
                  {currentShipper?.fullName || currentOrder.shipperName || 'Đang điều phối tài xế'}
                </Text>
                {!!currentShipper?.licensePlate && (
                  <Text style={styles.detailSubValue}>
                    Biển số: {currentShipper.licensePlate} • ⭐ {currentShipper.rating || 5}/5
                  </Text>
                )}
              </View>
            </ScrollView>

            {!['Delivered', 'Returned', 'Cancelled', 'Failed'].includes(orderStatus) && (
              <TouchableOpacity
                style={styles.cancelOrderBtn}
                onPress={handleCancelOrder}
                disabled={cancelling}
              >
                <XCircle size={16} color="#DC2626" />
                <Text style={styles.cancelOrderBtnText}>
                  {cancelling ? 'Đang hủy đơn...' : 'Hủy đơn hàng'}
                </Text>
              </TouchableOpacity>
            )}

            <TouchableOpacity
              style={styles.detailCloseBtn}
              onPress={() => setDetailVisible(false)}
            >
              <Text style={styles.detailCloseText}>Đóng</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

      {/* Modal chọn lý do hủy đơn hàng */}
      <CancelReasonModal
        visible={cancelModalOpen}
        orderCode={currentOrder.orderCode}
        submitting={cancelling}
        onClose={() => setCancelModalOpen(false)}
        onConfirm={handleConfirmCancelOrder}
      />
    </View>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#FFFFFF' },
  header: {
    height: 56,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#E2E8F0',
    gap: 8,
  },
  headerTitle: { fontSize: 15, fontWeight: '800', color: '#0F172A' },
  headerSub: { fontSize: 11, color: '#0D9488', fontWeight: '700' },
  notifyCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: '#F0FDF4',
    padding: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#BBF7D0',
  },
  notifyTitle: { fontSize: 13, fontWeight: '800', color: '#166534' },
  notifySub: { fontSize: 12, color: '#15803D', marginTop: 1 },
  bottomCard: {
    backgroundColor: '#FFFFFF',
    padding: 14,
    borderTopWidth: 1,
    borderTopColor: '#E2E8F0',
  },
  driverRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  driverInfoTouch: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 10 },
  viewDetailHint: { fontSize: 11, fontWeight: '700', color: '#0D9488', marginTop: 2 },
  driverAvatar: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: '#CCFBF1',
    alignItems: 'center',
    justifyContent: 'center',
  },
  driverName: { fontSize: 15, fontWeight: '800', color: '#0F172A' },
  driverSub: { fontSize: 12, color: '#64748B', marginTop: 2 },
  chatBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: '#0D9488',
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 20,
  },
  chatBtnText: { color: '#FFFFFF', fontSize: 13, fontWeight: '800' },
  detailOverlay: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.55)',
    justifyContent: 'flex-end',
  },
  detailSheet: {
    backgroundColor: '#FFFFFF',
    borderTopLeftRadius: 22,
    borderTopRightRadius: 22,
    padding: 16,
  },
  detailHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingBottom: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#E2E8F0',
    marginBottom: 12,
  },
  detailTitle: { fontSize: 16, fontWeight: '800', color: '#0F172A' },
  detailCode: { fontSize: 12, fontWeight: '700', color: '#0D9488', marginTop: 2 },
  detailBlock: {
    backgroundColor: '#F8FAFC',
    borderRadius: 12,
    padding: 12,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  detailBlockTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: 8,
  },
  detailBlockTitle: { fontSize: 13, fontWeight: '800', color: '#0F172A' },
  detailLabel: { fontSize: 11, fontWeight: '700', color: '#64748B' },
  detailValue: { fontSize: 13, fontWeight: '700', color: '#0F172A', marginTop: 2 },
  detailSubValue: { fontSize: 12, color: '#475569', marginTop: 2 },
  detailDivider: { height: 1, backgroundColor: '#E2E8F0', marginVertical: 8 },
  kvRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 4,
  },
  kvKey: { fontSize: 12, color: '#64748B', fontWeight: '600' },
  kvVal: { fontSize: 13, color: '#0F172A', fontWeight: '800' },
  detailCloseBtn: {
    marginTop: 10,
    backgroundColor: '#0F172A',
    borderRadius: 12,
    paddingVertical: 12,
    alignItems: 'center',
  },
  detailCloseText: { color: '#FFFFFF', fontSize: 14, fontWeight: '800' },
  cancelOrderBtn: {
    marginTop: 10,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 11,
    borderRadius: 12,
    backgroundColor: '#FEF2F2',
    borderWidth: 1,
    borderColor: '#FECACA',
  },
  cancelOrderBtnText: { color: '#DC2626', fontSize: 13, fontWeight: '800' },
});
