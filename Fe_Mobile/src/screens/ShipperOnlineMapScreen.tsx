import React, { useEffect, useRef, useState } from 'react';
import {
  View,
  Text,
  Switch,
  StyleSheet,
  TouchableOpacity,
  Alert,
  Modal,
  ScrollView,
  Linking,
  ActivityIndicator,
} from 'react-native';
import * as Location from 'expo-location';
import {
  CheckCircle2,
  Menu,
  MessageCircle,
  Navigation,
  Package,
  PackageCheck,
  Phone,
  Share2,
  X,
  XCircle,
} from 'lucide-react-native';
import { useAuth } from '../context/AuthContext';
import { shipperService } from '../services/shipperService';
import { signalrService } from '../services/signalrService';
import { orderService } from '../services/orderService';
import { OsrmNavigationMap, NavDestination } from '../components/OsrmNavigationMap';
import { FIXED_SHIPPER_START } from '../services/gpsSimulatorService';
import { ShipperDrawerModal } from '../components/ShipperDrawerModal';
import { ShareOrderModal } from '../components/ShareOrderModal';
import { CancelReasonModal } from '../components/CancelReasonModal';
import { OrderResponseDto } from '../types';

// Tọa độ dự phòng (chỉ dùng khi Database chưa có currentLatitude/currentLongitude)
export const SHIPPER_BASE_LOCATIONS: Record<number, { lat: number; lng: number; district: string }> = {
  1: { lat: 10.7972905, lng: 106.6642293, district: '324-328 Lê Văn Sỹ, Phường Tân Sơn Hòa, Tân Bình' },
  2: { lat: 10.79560, lng: 106.66710, district: 'Gần 236 Lê Văn Sỹ, Tân Bình' },
  3: { lat: 10.79540, lng: 106.66690, district: 'Gần 236 Lê Văn Sỹ, Tân Bình' },
  4: { lat: 10.79565, lng: 106.66685, district: 'Gần 236 Lê Văn Sỹ, Tân Bình' },
};

const resolveInitialLocation = (
  shipper: { id?: number; currentLatitude?: number | null; currentLongitude?: number | null } | null
) => {
  const hasDbCoords =
    typeof shipper?.currentLatitude === 'number' &&
    typeof shipper?.currentLongitude === 'number' &&
    (shipper.currentLatitude !== 0 || shipper.currentLongitude !== 0);

  if (hasDbCoords) {
    return {
      lat: shipper!.currentLatitude!,
      lng: shipper!.currentLongitude!,
      district: 'Vị trí hiện tại (DB)',
    };
  }

  return (
    (shipper?.id && SHIPPER_BASE_LOCATIONS[shipper.id]) || {
      lat: FIXED_SHIPPER_START.lat,
      lng: FIXED_SHIPPER_START.lng,
      district: '236 Lê Văn Sỹ, Tân Bình',
    }
  );
};

export const ShipperOnlineMapScreen: React.FC<any> = ({ route, navigation }) => {
  const { shipper, user, refreshShipperProfile, setShipper } = useAuth();
  const [isOnline, setIsOnline] = useState<boolean>(shipper?.isOnline ?? true);

  const baseLoc = resolveInitialLocation(shipper);

  const [coords, setCoords] = useState<{ lat: number; lng: number }>({
    lat: baseLoc.lat,
    lng: baseLoc.lng,
  });
  const [gpsStatus, setGpsStatus] = useState<string>(
    `📍 ${baseLoc.district}: ${baseLoc.lat.toFixed(5)}, ${baseLoc.lng.toFixed(5)}`
  );
  const [activeDest, setActiveDest] = useState<NavDestination | null>(null);
  const prevCoordRef = useRef<{ lat: number; lng: number } | null>(null);
  const [drawerOpen, setDrawerOpen] = useState<boolean>(false);
  const watchSubRef = useRef<Location.LocationSubscription | null>(null);

  // Modal chi tiết đơn hàng mở ngay trên nền bản đồ (không rời khỏi trang bản đồ)
  const [detailVisible, setDetailVisible] = useState(false);
  const [loadingDetail, setLoadingDetail] = useState(false);
  const [detailOrder, setDetailOrder] = useState<OrderResponseDto | null>(null);
  const [updatingOrder, setUpdatingOrder] = useState(false);
  const [shareModalOpen, setShareModalOpen] = useState(false);
  const [cancelModalOpen, setCancelModalOpen] = useState(false);

  // Nhận đơn hàng cần vẽ tuyến đường khi Shipper bấm nút "Chỉ đường" ở Chi tiết đơn
  useEffect(() => {
    if (route?.params?.destination) {
      setActiveDest(route.params.destination);
    }
  }, [route?.params?.destination]);

  // Tự động làm mới tọa độ Shipper từ Database khi mở hoặc quay lại màn hình bản đồ
  useEffect(() => {
    refreshShipperProfile();
    const unsubscribe = navigation?.addListener?.('focus', () => {
      refreshShipperProfile();
    });
    return () => {
      if (typeof unsubscribe === 'function') unsubscribe();
    };
  }, [navigation, shipper?.id]);

  // Đồng bộ tọa độ ban đầu từ Database của tài xế khi đăng nhập / đổi tài khoản / cập nhật DB
  useEffect(() => {
    if (shipper) {
      const myLoc = resolveInitialLocation(shipper);
      prevCoordRef.current = null;
      setCoords({ lat: myLoc.lat, lng: myLoc.lng });
      setGpsStatus(`📍 ${myLoc.district}: ${myLoc.lat.toFixed(5)}, ${myLoc.lng.toFixed(5)}`);
    }
  }, [shipper?.id, shipper?.currentLatitude, shipper?.currentLongitude]);

  // Theo dõi GPS / Mock Location (Mock App hoặc Android Emulator Extended Controls)
  useEffect(() => {
    let mounted = true;

    const startWatchingLocation = async () => {
      if (!isOnline || !shipper) return;

      try {
        const { status } = await Location.requestForegroundPermissionsAsync();
        if (status !== 'granted') {
          setGpsStatus('⚠️ Chưa cấp quyền Vị trí (GPS) cho Expo Go');
          Alert.alert(
            'Chưa cấp quyền Vị trí',
            'Vui lòng cấp quyền Vị trí (Precise Location) cho ứng dụng Expo Go để nhận tín hiệu di chuyển Mock GPS.'
          );
          return;
        }

        await Location.enableNetworkProviderAsync().catch(() => {});

        watchSubRef.current = await Location.watchPositionAsync(
          {
            accuracy: Location.Accuracy.BestForNavigation,
            timeInterval: 1000,
            distanceInterval: 2,
          },
          async (loc) => {
            if (!mounted) return;
            const lat = loc.coords.latitude;
            const lng = loc.coords.longitude;
            const speedKmh = Math.round(Math.max(0, (loc.coords.speed || 0) * 3.6));

            if (!prevCoordRef.current) {
              prevCoordRef.current = { lat, lng };
              return;
            }

            const isPositionChanged =
              Math.abs(prevCoordRef.current.lat - lat) > 0.00005 ||
              Math.abs(prevCoordRef.current.lng - lng) > 0.00005;

            // CHỈ cập nhật & gửi GPS lên Backend khi vị trí thực sự dịch chuyển
            if (isPositionChanged) {
              prevCoordRef.current = { lat, lng };
              setCoords({ lat, lng });
              const displaySpeed = speedKmh > 0 ? speedKmh : 30;
              setGpsStatus(`📡 Mock GPS: ${lat.toFixed(5)}, ${lng.toFixed(5)} • ${displaySpeed} km/h`);

              await signalrService.sendGpsLocation({
                shipperId: shipper.id,
                latitude: lat,
                longitude: lng,
                speed: displaySpeed,
                heading: Math.round(loc.coords.heading || 0),
                timestamp: new Date().toISOString(),
              });
            }
          }
        );
      } catch (err) {
        console.warn('Lỗi đọc GPS expo-location:', err);
      }
    };

    startWatchingLocation();

    return () => {
      mounted = false;
      if (watchSubRef.current) {
        watchSubRef.current.remove();
        watchSubRef.current = null;
      }
    };
  }, [isOnline, shipper?.id]);

  // Bấm vào thanh tọa độ trên đầu bản đồ để đồng bộ lại ngay vị trí mới nhất từ Database (tiện khi reset SQL demo)
  const handleSyncLocationFromDb = async () => {
    if (!shipper) return;
    try {
      const fresh = await shipperService.getShipperById(shipper.id);
      setShipper(fresh);
      const myLoc = resolveInitialLocation(fresh);
      prevCoordRef.current = null;
      setCoords({ lat: myLoc.lat, lng: myLoc.lng });
      setGpsStatus(`📍 ${myLoc.district}: ${myLoc.lat.toFixed(5)}, ${myLoc.lng.toFixed(5)}`);
      setActiveDest((prev) => (prev ? { ...prev, syncKey: Date.now() } : prev));
      await signalrService
        .sendGpsLocation({
          shipperId: fresh.id,
          latitude: myLoc.lat,
          longitude: myLoc.lng,
          speed: 0,
          heading: 0,
          timestamp: new Date().toISOString(),
        })
        .catch(() => {});
    } catch {
      Alert.alert('Lỗi', 'Không thể đồng bộ vị trí từ Database.');
    }
  };

  const handleToggleOnline = async (val: boolean) => {
    setIsOnline(val);
    if (!shipper) return;
    try {
      await shipperService.updateStatus(shipper.id, {
        isOnline: val,
        isAvailable: val,
      });
      await refreshShipperProfile();
    } catch {
      Alert.alert('Lỗi', 'Không thể cập nhật trạng thái hoạt động.');
    }
  };

  // Mở Modal Chi tiết đơn hàng ngay trên trang bản đồ
  const handleOpenOrderDetailOverlay = async () => {
    if (!shipper || !activeDest?.orderId) return;
    setDetailVisible(true);
    setLoadingDetail(true);
    try {
      const list = await orderService.getOrdersByShipper(shipper.id);
      const found = list.find((o) => o.id === activeDest.orderId) || null;
      setDetailOrder(found);
    } catch {
      Alert.alert('Lỗi', 'Không thể tải thông tin chi tiết đơn hàng.');
    } finally {
      setLoadingDetail(false);
    }
  };

  const handlePickupOrder = async () => {
    if (!detailOrder || !shipper) return;
    setUpdatingOrder(true);
    try {
      const updated = await orderService.updateOrderStatus(detailOrder.id, {
        status: 'PickingUp',
        updatedByUserId: user?.userId || shipper.userId,
        shipperId: shipper.id,
        notes: 'Tài xế xác nhận đã lấy hàng từ người gửi.',
        currentLat: coords.lat,
        currentLng: coords.lng,
      });
      setDetailOrder(updated);
      setActiveDest((prev) => (prev ? { ...prev, hasPickedUp: true, syncKey: Date.now() } : prev));
      Alert.alert('Đã lấy hàng', `Đơn #${detailOrder.orderCode} đã chuyển sang trạng thái Đã lấy hàng!`);
    } catch (err: any) {
      Alert.alert('Lỗi', err?.response?.data?.message || 'Không thể cập nhật trạng thái Đã lấy hàng.');
    } finally {
      setUpdatingOrder(false);
    }
  };

  const handleCompleteOrder = () => {
    if (!detailOrder || !shipper) return;
    Alert.alert('Kết thúc chuyến', `Xác nhận đã giao xong đơn ${detailOrder.orderCode}?`, [
      { text: 'Huỷ', style: 'cancel' },
      {
        text: 'Kết thúc chuyến',
        onPress: async () => {
          setUpdatingOrder(true);
          try {
            await orderService.completeOrder(detailOrder.id, shipper.id);
            setDetailVisible(false);
            setDetailOrder(null);
            setActiveDest(null);
            navigation.setParams({ destination: undefined });
            Alert.alert('Thành công', 'Đã kết thúc chuyến giao hàng! Khách hàng đã nhận thông báo.');
          } catch {
            Alert.alert('Lỗi', 'Không thể hoàn thành đơn hàng.');
          } finally {
            setUpdatingOrder(false);
          }
        },
      },
    ]);
  };

  // Tự động đóng đơn trên bản đồ nếu khách hàng hủy đơn (trạng thái chuyển sang Returned)
  useEffect(() => {
    const unsub = signalrService.onOrderStatusChanged((orderId, newStatus) => {
      if (newStatus === 'Returned' || newStatus === 'Cancelled') {
        if (activeDest?.orderId === orderId || detailOrder?.id === orderId) {
          setDetailVisible(false);
          setDetailOrder(null);
          setActiveDest(null);
          navigation.setParams({ destination: undefined });
        }
      }
    });
    return () => unsub();
  }, [activeDest?.orderId, detailOrder?.id, navigation]);

  const handleCancelOrder = () => {
    if (!detailOrder || !shipper) return;
    setDetailVisible(false);
    setCancelModalOpen(true);
  };

  const handleConfirmCancelOrder = async (reason: string) => {
    if (!detailOrder || !shipper) return;
    setUpdatingOrder(true);
    try {
      await orderService.cancelOrderByShipper(detailOrder.id, shipper.id, reason);
      setCancelModalOpen(false);
      setDetailVisible(false);
      setDetailOrder(null);
      setActiveDest(null);
      navigation.setParams({ destination: undefined });
      Alert.alert('Đã hủy chuyến', `Đã hủy chuyến (${reason}) và gửi thông báo tới khách hàng.`);
    } catch (err: any) {
      Alert.alert('Lỗi', err?.response?.data?.message || 'Không thể hủy chuyến.');
    } finally {
      setUpdatingOrder(false);
    }
  };

  return (
    <View style={styles.container}>
      {/* Thanh Header: Menu | Online | Switch */}
      <View style={styles.header}>
        <TouchableOpacity
          onPress={() => setDrawerOpen(true)}
          style={styles.iconBtn}
        >
          <Menu size={22} color="#0F172A" />
        </TouchableOpacity>

        <Text style={styles.headerTitle}>{isOnline ? 'Online' : 'Offline'}</Text>

        <Switch
          value={isOnline}
          onValueChange={handleToggleOnline}
          trackColor={{ false: '#CBD5E1', true: '#86EFAC' }}
          thumbColor={isOnline ? '#16A34A' : '#64748B'}
        />
      </View>

      <ShipperDrawerModal
        visible={drawerOpen}
        onClose={() => setDrawerOpen(false)}
        navigation={navigation}
        currentRoute="OnlineMap"
      />

      {/* Bản đồ Full-screen OpenStreetMap + OSRM Chỉ đường */}
      <View style={{ flex: 1 }}>
        <OsrmNavigationMap
          shipperLat={coords.lat}
          shipperLng={coords.lng}
          destination={activeDest}
          isNavigating={false}
          isSimulating={false}
        />

        {/* Thanh trạng thái GPS / Mock Location (chạm để đồng bộ lại tọa độ từ DB sau khi chạy SQL) */}
        <TouchableOpacity
          style={styles.gpsPill}
          activeOpacity={0.8}
          onPress={handleSyncLocationFromDb}
        >
          <Text style={styles.gpsPillText} numberOfLines={1}>
            {gpsStatus}
          </Text>
        </TouchableOpacity>

        {/* Thẻ tuyến đường gọn gàng - bấm vào mở Bottom Sheet chi tiết đơn ngay trên bản đồ */}
        {activeDest && (
          <View style={styles.navCard}>
            <TouchableOpacity
              style={{ flex: 1, marginRight: 10 }}
              activeOpacity={0.75}
              onPress={handleOpenOrderDetailOverlay}
            >
              <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                  <Navigation size={15} color="#0284C7" />
                  <Text style={styles.navTitle}>
                    {activeDest.orderCode ? `Đơn #${activeDest.orderCode}` : 'Tuyến đường giao hàng'}
                  </Text>
                </View>
                <Text style={styles.navDetailLink}>Xem chi tiết ›</Text>
              </View>
              <Text style={styles.navAddr} numberOfLines={1}>
                📦 Lấy: {activeDest.pickupAddress}
              </Text>
              <Text style={styles.navAddr} numberOfLines={1}>
                📍 Giao: {activeDest.deliveryAddress}
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              onPress={() => {
                setActiveDest(null);
                navigation.setParams({ destination: undefined });
              }}
              style={styles.closeNavBtn}
            >
              <X size={18} color="#475569" />
            </TouchableOpacity>
          </View>
        )}
      </View>

      {/* BOTTOM SHEET CHI TIẾT ĐƠN HÀNG NGAY TRÊN TRANG BẢN ĐỒ */}
      <Modal
        visible={detailVisible}
        transparent
        animationType="slide"
        onRequestClose={() => setDetailVisible(false)}
      >
        <View style={styles.sheetOverlay}>
          <TouchableOpacity
            style={styles.sheetBackdrop}
            activeOpacity={1}
            onPress={() => setDetailVisible(false)}
          />
          <View style={styles.sheetCard}>
            <View style={styles.sheetHandle} />
            <View style={styles.sheetHeader}>
              <View>
                <Text style={styles.sheetTitle}>Chi tiết đơn đang giao</Text>
                <Text style={styles.sheetCode}>
                  #{detailOrder?.orderCode || activeDest?.orderCode || ''}
                  {detailOrder?.status
                    ? ` • ${
                        detailOrder.status === 'Pending'
                          ? 'Chờ phân công'
                          : detailOrder.status === 'Offered'
                          ? 'Chờ tài xế nhận'
                          : detailOrder.status === 'Assigned'
                          ? 'Đã phân công'
                          : detailOrder.status === 'Accepted'
                          ? 'Đã nhận đơn'
                          : detailOrder.status === 'PickingUp'
                          ? 'Đã lấy hàng'
                          : detailOrder.status === 'InTransit'
                          ? 'Đang giao hàng'
                          : detailOrder.status === 'Delivered'
                          ? 'Đã giao hàng'
                          : detailOrder.status === 'Failed'
                          ? 'Giao thất bại'
                          : detailOrder.status === 'Returned' || detailOrder.status === 'Cancelled'
                          ? 'Đã trả hàng'
                          : detailOrder.status
                      }`
                    : ''}
                </Text>
              </View>
              <TouchableOpacity onPress={() => setDetailVisible(false)} style={{ padding: 6 }}>
                <X size={20} color="#64748B" />
              </TouchableOpacity>
            </View>

            {loadingDetail ? (
              <View style={{ paddingVertical: 36, alignItems: 'center' }}>
                <ActivityIndicator size="large" color="#0D9488" />
                <Text style={{ marginTop: 8, fontSize: 12, color: '#64748B' }}>
                  Đang tải chi tiết đơn hàng...
                </Text>
              </View>
            ) : detailOrder ? (
              <ScrollView style={{ maxHeight: 430 }} contentContainerStyle={{ gap: 10, paddingBottom: 8 }}>
                {/* Người gửi / Người nhận + Chat / Gọi */}
                <View style={styles.infoBox}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                    <View style={styles.pkgCircle}>
                      <Package size={20} color="#0D9488" />
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.senderName}>{detailOrder.senderName}</Text>
                      <Text style={styles.receiverSub}>
                        Người nhận: {detailOrder.receiverName} • {detailOrder.receiverPhone}
                      </Text>
                    </View>
                    <TouchableOpacity
                      style={styles.circleAction}
                      onPress={() => {
                        setDetailVisible(false);
                        navigation.navigate('OrderChat', {
                          orderId: detailOrder.id,
                          orderCode: detailOrder.orderCode,
                          partnerName: detailOrder.senderName,
                        });
                      }}
                    >
                      <MessageCircle size={17} color="#FFFFFF" />
                    </TouchableOpacity>
                    <TouchableOpacity
                      style={styles.circleAction}
                      onPress={() => Linking.openURL(`tel:${detailOrder.receiverPhone}`)}
                    >
                      <Phone size={17} color="#FFFFFF" />
                    </TouchableOpacity>
                  </View>
                </View>

                {/* Địa chỉ */}
                <View style={styles.infoBox}>
                  <Text style={styles.infoLabel}>Nhận hàng</Text>
                  <Text style={styles.infoVal}>{detailOrder.pickupAddress}</Text>
                  <View style={styles.infoDivider} />
                  <Text style={styles.infoLabel}>Giao hàng</Text>
                  <Text style={styles.infoVal}>{detailOrder.deliveryAddress}</Text>
                </View>

                {/* Gói hàng & Tiền */}
                <View style={styles.infoBox}>
                  <View style={styles.kvRow}>
                    <Text style={styles.kvKey}>Gói hàng</Text>
                    <Text style={styles.kvVal}>{detailOrder.packageName}</Text>
                  </View>
                  <View style={styles.kvRow}>
                    <Text style={styles.kvKey}>Tiền thu hộ (COD)</Text>
                    <Text style={styles.kvVal}>{detailOrder.codAmount.toLocaleString('vi-VN')} vnđ</Text>
                  </View>
                  <View style={styles.kvRow}>
                    <Text style={styles.kvKey}>Phí giao hàng</Text>
                    <Text style={styles.kvVal}>{detailOrder.shippingFee.toLocaleString('vi-VN')} vnđ</Text>
                  </View>
                  <View style={[styles.kvRow, { borderTopWidth: 1, borderTopColor: '#E2E8F0', paddingTop: 6, marginTop: 4 }]}>
                    <Text style={[styles.kvKey, { fontWeight: '800', color: '#0F172A' }]}>Tổng thanh toán</Text>
                    <Text style={[styles.kvVal, { fontSize: 15, color: '#059669' }]}>
                      {(detailOrder.codAmount + detailOrder.shippingFee).toLocaleString('vi-VN')} vnđ
                    </Text>
                  </View>
                </View>

                {/* Nút Chia sẻ đơn cho bạn bè */}
                {!['Delivered', 'Returned', 'Cancelled', 'Failed'].includes(detailOrder.status) && (
                  <TouchableOpacity
                    style={styles.shareBtn}
                    onPress={() => {
                      setDetailVisible(false);
                      setShareModalOpen(true);
                    }}
                  >
                    <Share2 size={16} color="#0F766E" />
                    <Text style={styles.shareBtnText}>Chia sẻ đơn cho bạn bè</Text>
                  </TouchableOpacity>
                )}

                {/* Nút Đã lấy hàng, Kết thúc chuyến & Hủy chuyến */}
                {!['Delivered', 'Returned', 'Cancelled', 'Failed'].includes(detailOrder.status) && (
                  <View style={{ gap: 8 }}>
                    {['Accepted', 'Assigned', 'Offered'].includes(detailOrder.status) && (
                      <TouchableOpacity
                        style={[styles.stepBtn, { backgroundColor: '#0284C7' }]}
                        onPress={handlePickupOrder}
                        disabled={updatingOrder}
                      >
                        <PackageCheck size={16} color="#FFFFFF" />
                        <Text style={styles.stepBtnText}>Đã lấy hàng</Text>
                      </TouchableOpacity>
                    )}
                    <TouchableOpacity
                      style={[styles.stepBtn, { backgroundColor: '#15803D' }]}
                      onPress={handleCompleteOrder}
                      disabled={updatingOrder}
                    >
                      <CheckCircle2 size={16} color="#FFFFFF" />
                      <Text style={styles.stepBtnText}>Kết thúc chuyến</Text>
                    </TouchableOpacity>
                    <TouchableOpacity
                      style={styles.cancelTripBtn}
                      onPress={handleCancelOrder}
                      disabled={updatingOrder}
                    >
                      <XCircle size={16} color="#DC2626" />
                      <Text style={styles.cancelTripBtnText}>Hủy chuyến</Text>
                    </TouchableOpacity>
                  </View>
                )}
              </ScrollView>
            ) : (
              <Text style={{ textAlign: 'center', color: '#64748B', paddingVertical: 20 }}>
                Không tìm thấy thông tin đơn hàng.
              </Text>
            )}
          </View>
        </View>
      </Modal>

      {/* Modal chia sẻ đơn cho bạn bè ngay từ trang bản đồ */}
      <ShareOrderModal
        visible={shareModalOpen}
        order={detailOrder}
        onClose={() => setShareModalOpen(false)}
        onOrderTransferred={() => {
          setDetailOrder(null);
          setActiveDest(null);
          navigation.setParams({ destination: undefined });
        }}
      />

      {/* Modal chọn lý do hủy chuyến */}
      <CancelReasonModal
        visible={cancelModalOpen}
        orderCode={detailOrder?.orderCode}
        submitting={updatingOrder}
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
    backgroundColor: '#FFFFFF',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#E2E8F0',
  },
  iconBtn: { padding: 6 },
  headerTitle: { fontSize: 17, fontWeight: '800', color: '#0F172A' },
  gpsPill: {
    position: 'absolute',
    top: 12,
    left: 14,
    right: 14,
    backgroundColor: 'rgba(15, 23, 42, 0.82)',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 12,
  },
  gpsPillText: { color: '#FFFFFF', fontSize: 12, fontWeight: '600', textAlign: 'center' },
  navCard: {
    position: 'absolute',
    bottom: 14,
    left: 14,
    right: 14,
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    padding: 12,
    flexDirection: 'row',
    alignItems: 'center',
    elevation: 6,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  navTitle: { fontSize: 13, fontWeight: '800', color: '#0284C7' },
  navDetailLink: { fontSize: 11, fontWeight: '700', color: '#0D9488' },
  navAddr: { fontSize: 12, color: '#334155', marginTop: 3 },
  closeNavBtn: { padding: 6 },
  sheetOverlay: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.4)',
    justifyContent: 'flex-end',
  },
  sheetBackdrop: {
    flex: 1,
  },
  sheetCard: {
    backgroundColor: '#FFFFFF',
    borderTopLeftRadius: 22,
    borderTopRightRadius: 22,
    paddingHorizontal: 16,
    paddingTop: 10,
    paddingBottom: 18,
    elevation: 16,
  },
  sheetHandle: {
    width: 40,
    height: 4,
    borderRadius: 2,
    backgroundColor: '#CBD5E1',
    alignSelf: 'center',
    marginBottom: 10,
  },
  sheetHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingBottom: 10,
    borderBottomWidth: 1,
    borderBottomColor: '#E2E8F0',
    marginBottom: 10,
  },
  sheetTitle: { fontSize: 16, fontWeight: '800', color: '#0F172A' },
  sheetCode: { fontSize: 12, fontWeight: '700', color: '#0D9488', marginTop: 2 },
  infoBox: {
    backgroundColor: '#F8FAFC',
    borderRadius: 12,
    padding: 12,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  pkgCircle: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: '#CCFBF1',
    alignItems: 'center',
    justifyContent: 'center',
  },
  senderName: { fontSize: 14, fontWeight: '800', color: '#0F172A' },
  receiverSub: { fontSize: 12, color: '#475569', marginTop: 2 },
  circleAction: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: '#0D9488',
    alignItems: 'center',
    justifyContent: 'center',
  },
  infoLabel: { fontSize: 11, fontWeight: '700', color: '#64748B' },
  infoVal: { fontSize: 13, fontWeight: '700', color: '#0F172A', marginTop: 2 },
  infoDivider: { height: 1, backgroundColor: '#E2E8F0', marginVertical: 8 },
  kvRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 3,
  },
  kvKey: { fontSize: 12, color: '#64748B', fontWeight: '600' },
  kvVal: { fontSize: 13, color: '#0F172A', fontWeight: '800' },
  shareBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: '#CCFBF1',
    paddingVertical: 11,
    borderRadius: 12,
  },
  shareBtnText: { fontSize: 13, fontWeight: '800', color: '#0F766E' },
  stepBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 12,
    borderRadius: 12,
  },
  stepBtnText: { color: '#FFFFFF', fontSize: 13, fontWeight: '800' },
  cancelTripBtn: {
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
  cancelTripBtnText: { color: '#DC2626', fontSize: 13, fontWeight: '800' },
});
