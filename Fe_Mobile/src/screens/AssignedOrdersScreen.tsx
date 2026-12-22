import React, { useState, useEffect, useCallback } from 'react';
import {View,Text,FlatList,TouchableOpacity,StyleSheet,RefreshControl,Switch,Alert, ActivityIndicator,Modal,TextInput,Image,ScrollView,} from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import {Package,Navigation,CheckCircle2,XCircle,LogOut,Sparkles,Camera,Image as ImageIcon,FileText,X,} from 'lucide-react-native';
import { useAuth } from '../context/AuthContext';
import { orderService } from '../services/orderService';
import { shipperService } from '../services/shipperService';
import { signalrService } from '../services/signalrService';
import { OrderResponseDto, OrderStatus } from '../types';

type FilterTab = 'ACTIVE' | 'COMPLETED' | 'ALL';

export const AssignedOrdersScreen: React.FC = () => {
  const { user, shipper, setShipper, refreshShipperProfile, logout } = useAuth();

  const [orders, setOrders] = useState<OrderResponseDto[]>([]);
  const [activeTab, setActiveTab] = useState<FilterTab>('ACTIVE');
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [isRefreshing, setIsRefreshing] = useState<boolean>(false);
  const [updatingOrderId, setUpdatingOrderId] = useState<number | null>(null);
  const [isTogglingStatus, setIsTogglingStatus] = useState<boolean>(false);

  // --------------------------------------------------------------------------
  // STATE QUẢN LÝ MODAL CHỤP ẢNH XÁC NHẬN GIAO HÀNG (PROOF OF DELIVERY - POD)
  // --------------------------------------------------------------------------
  const [podModalVisible, setPodModalVisible] = useState<boolean>(false);
  const [selectedOrderForPod, setSelectedOrderForPod] =
    useState<OrderResponseDto | null>(null);
  const [targetPodStatus, setTargetPodStatus] =
    useState<OrderStatus>('Delivered');
  const [podNotes, setPodNotes] = useState<string>('');
  const [podImageUri, setPodImageUri] = useState<string | null>(null);
  const [isSubmittingPod, setIsSubmittingPod] = useState<boolean>(false);

  // Tải danh sách đơn hàng đã phân công cho Shipper
  const fetchAssignedOrders = useCallback(async () => {
    if (!shipper) return;
    try {
      const data = await orderService.getOrdersByShipper(shipper.id);
      const sorted = [...data].sort((a, b) => {
        if (a.deliverySequenceOrder && b.deliverySequenceOrder) {
          return a.deliverySequenceOrder - b.deliverySequenceOrder;
        }
        return b.id - a.id;
      });
      setOrders(sorted);
    } catch (error) {
      console.error('Lỗi khi tải danh sách đơn nhận giao:', error);
    } finally {
      setIsLoading(false);
      setIsRefreshing(false);
    }
  }, [shipper]);

  useEffect(() => {
    fetchAssignedOrders();
  }, [fetchAssignedOrders]);

  const handleRefresh = async () => {
    setIsRefreshing(true);
    await Promise.all([fetchAssignedOrders(), refreshShipperProfile()]);
  };

  // Bật/Tắt trạng thái Trực tuyến (IsOnline)
  const handleToggleOnline = async (newOnlineValue: boolean) => {
    if (!shipper) return;
    setIsTogglingStatus(true);
    try {
      const updated = await shipperService.updateStatus(shipper.id, {
        isOnline: newOnlineValue,
        isAvailable: newOnlineValue,
      });
      setShipper(updated);
    } catch (error: any) {
      Alert.alert(
        'Lỗi cập nhật trạng thái',
        error?.response?.data?.message || 'Không thể cập nhật trạng thái làm việc.'
      );
    } finally {
      setIsTogglingStatus(false);
    }
  };

  /**
   * HÀM CẬP NHẬT TRẠNG THÁI NHANH (Dành cho bước Nhận đơn & Đi lấy hàng)
   */
  const handleQuickUpdateStatus = async (
    order: OrderResponseDto,
    nextStatus: OrderStatus,
    defaultNote: string
  ) => {
    if (!user || !shipper) return;

    setUpdatingOrderId(order.id);
    try {
      await orderService.updateOrderStatus(order.id, {
        status: nextStatus,
        updatedByUserId: user.userId,
        shipperId: shipper.id,
        notes: defaultNote,
        currentLat: shipper.currentLatitude || order.pickupLat,
        currentLng: shipper.currentLongitude || order.pickupLng,
      });

      await signalrService.notifyOrderStatusChanged(order.id, nextStatus);
      await Promise.all([fetchAssignedOrders(), refreshShipperProfile()]);
    } catch (error: any) {
      Alert.alert(
        'Cập nhật thất bại',
        error?.response?.data?.message ||
          'Có lỗi xảy ra khi cập nhật trạng thái đơn!'
      );
    } finally {
      setUpdatingOrderId(null);
    }
  };

  /**
   * MỞ MODAL CHỤP ẢNH XÁC NHẬN (PROOF OF DELIVERY)
   * Áp dụng khi Shipper bấm: "Đã lấy hàng (InTransit)", "Giao thành công (Delivered)", hoặc "Giao thất bại (Failed)"
   */
  const openProofOfDeliveryModal = (
    order: OrderResponseDto,
    status: OrderStatus
  ) => {
    setSelectedOrderForPod(order);
    setTargetPodStatus(status);
    setPodImageUri(null);

    if (status === 'InTransit') {
      setPodNotes('Shipper đã nhận kiện hàng từ người gửi và bắt đầu đi giao');
    } else if (status === 'Delivered') {
      setPodNotes('Đã giao hàng tận tay người nhận và thu đủ COD');
    } else if (status === 'Failed') {
      setPodNotes('Khách hàng không nghe máy / Hẹn giao lại ca sau');
    }
    setPodModalVisible(true);
  };

  /**
   * CHỨC NĂNG 1: CHỤP ẢNH BẰNG CAMERA ĐIỆN THOẠI (expo-image-picker)
   */
  const handleTakePhoto = async () => {
    const permission = await ImagePicker.requestCameraPermissionsAsync();
    if (!permission.granted) {
      Alert.alert(
        'Cần quyền truy cập Camera',
        'Vui lòng cấp quyền Camera để chụp ảnh xác nhận giao hàng!'
      );
      return;
    }

    const result = await ImagePicker.launchCameraAsync({
      mediaTypes: ['images'],
      allowsEditing: true,
      aspect: [4, 3],
      quality: 0.7,
    });

    if (!result.canceled && result.assets.length > 0) {
      setPodImageUri(result.assets[0].uri);
    }
  };

  /**
   * CHỨC NĂNG 2: CHỌN ẢNH TỪ THƯ VIỆN MÁY (Rất tiện khi test trên Máy ảo Android Studio)
   */
  const handlePickImageFromGallery = async () => {
    const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!permission.granted) {
      Alert.alert(
        'Cần quyền truy cập Thư viện ảnh',
        'Vui lòng cấp quyền Thư viện ảnh để tải ảnh xác nhận!'
      );
      return;
    }

    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      allowsEditing: true,
      aspect: [4, 3],
      quality: 0.7,
    });

    if (!result.canceled && result.assets.length > 0) {
      setPodImageUri(result.assets[0].uri);
    }
  };

  /**
   * GỬI XÁC NHẬN PROOF OF DELIVERY (ẢNH + GHI CHÚ + TỌA ĐỘ GPS) LÊN BACKEND
   */
  const handleSubmitProofOfDelivery = async () => {
    if (!selectedOrderForPod || !user || !shipper) return;

    // Khuyến khích có ảnh khi giao thành công (hoặc dùng đường dẫn ảnh minh họa nếu trên máy ảo chưa có ảnh)
    const finalProofUrl =
      podImageUri ||
      (targetPodStatus === 'Delivered'
        ? `https://placehold.co/600x400/16a34a/ffffff?text=POD+${selectedOrderForPod.orderCode}`
        : undefined);

    setIsSubmittingPod(true);
    try {
      await orderService.updateOrderStatus(selectedOrderForPod.id, {
        status: targetPodStatus,
        updatedByUserId: user.userId,
        shipperId: shipper.id,
        notes: podNotes.trim() || `Cập nhật trạng thái: ${targetPodStatus}`,
        proofImageUrl: finalProofUrl,
        currentLat:
          shipper.currentLatitude || selectedOrderForPod.deliveryLat,
        currentLng:
          shipper.currentLongitude || selectedOrderForPod.deliveryLng,
      });

      // Thông báo qua SignalR cho Web Admin
      await signalrService.notifyOrderStatusChanged(
        selectedOrderForPod.id,
        targetPodStatus
      );

      setPodModalVisible(false);
      await Promise.all([fetchAssignedOrders(), refreshShipperProfile()]);

      if (targetPodStatus === 'Delivered') {
        Alert.alert(
          '🎉 Giao hàng thành công!',
          `Đơn hàng ${selectedOrderForPod.orderCode} đã hoàn tất. Hệ thống Backend đã tự động ghi nhận thời gian thực tế và cập nhật sai số MAE/RMSE cho mô hình AI!`
        );
      }
    } catch (error: any) {
      Alert.alert(
        'Lỗi cập nhật',
        error?.response?.data?.message || 'Không thể gửi xác nhận đơn hàng.'
      );
    } finally {
      setIsSubmittingPod(false);
    }
  };

  // Lọc danh sách đơn theo Tab
  const filteredOrders = orders.filter((o) => {
    if (activeTab === 'ACTIVE') {
      return ['Assigned', 'Accepted', 'PickingUp', 'InTransit'].includes(
        o.status
      );
    }
    if (activeTab === 'COMPLETED') {
      return ['Delivered', 'Failed', 'Returned', 'Cancelled'].includes(o.status);
    }
    return true;
  });

  const getStatusBadge = (status: OrderStatus) => {
    switch (status) {
      case 'Assigned':
        return { label: 'Mới phân công', bg: '#DBEAFE', color: '#1D4ED8' };
      case 'Accepted':
        return { label: 'Đã nhận đơn', bg: '#E0E7FF', color: '#4338CA' };
      case 'PickingUp':
        return { label: 'Đã lấy hàng', bg: '#FEF3C7', color: '#B45309' };
      case 'InTransit':
        return { label: 'Đang giao hàng', bg: '#FFEDD5', color: '#C2410C' };
      case 'Delivered':
        return { label: 'Giao thành công', bg: '#DCFCE7', color: '#15803D' };
      case 'Returned':
      case 'Cancelled':
        return { label: 'Đã trả hàng', bg: '#FFEDD5', color: '#C2410C' };
      case 'Failed':
        return { label: 'Giao thất bại', bg: '#FEE2E2', color: '#B91C1C' };
      default:
        return { label: status, bg: '#F1F5F9', color: '#475569' };
    }
  };

  const renderOrderItem = ({ item }: { item: OrderResponseDto }) => {
    const badge = getStatusBadge(item.status);
    const isProcessing = updatingOrderId === item.id;

    return (
      <View style={styles.orderCard}>
        {/* Header Thẻ đơn */}
        <View style={styles.cardHeader}>
          <View style={styles.orderCodeRow}>
            {item.deliverySequenceOrder ? (
              <View style={styles.sequenceBadge}>
                <Text style={styles.sequenceText}>
                  #{item.deliverySequenceOrder}
                </Text>
              </View>
            ) : null}
            <Text style={styles.orderCode}>{item.orderCode}</Text>
          </View>

          <View style={[styles.statusBadge, { backgroundColor: badge.bg }]}>
            <Text style={[styles.statusText, { color: badge.color }]}>
              {badge.label}
            </Text>
          </View>
        </View>

        {/* Thông tin kiện hàng & COD */}
        <View style={styles.packageRow}>
          <Package size={16} color="#475569" />
          <Text style={styles.packageName}>
            {item.packageName} ({item.weightKg} kg)
          </Text>
          <Text style={styles.codAmount}>
            COD: {item.codAmount.toLocaleString('vi-VN')} đ
          </Text>
        </View>

        {/* Địa chỉ Lấy hàng & Giao hàng */}
        <View style={styles.addressBox}>
          <View style={styles.addressLine}>
            <View style={[styles.dot, { backgroundColor: '#2563EB' }]} />
            <View style={styles.addressTextContainer}>
              <Text style={styles.addressLabel}>
                LẤY HÀNG: {item.senderName} ({item.senderPhone})
              </Text>
              <Text style={styles.addressValue}>{item.pickupAddress}</Text>
            </View>
          </View>

          <View style={[styles.addressLine, { marginTop: 10 }]}>
            <View style={[styles.dot, { backgroundColor: '#16A34A' }]} />
            <View style={styles.addressTextContainer}>
              <Text style={styles.addressLabel}>
                GIAO ĐẾN: {item.receiverName} ({item.receiverPhone})
              </Text>
              <Text style={styles.addressValue}>{item.deliveryAddress}</Text>
            </View>
          </View>
        </View>

        {/* Khoảng cách & Cước phí vận chuyển */}
        <View style={styles.metricsRow}>
          <View style={styles.metricItem}>
            <Navigation size={14} color="#64748B" />
            <Text style={styles.metricText}>
              Quãng đường: {item.estimatedDistanceKm ?? '--'} km
            </Text>
          </View>
          <View style={styles.metricItem}>
            <Text
              style={[
                styles.metricText,
                { color: '#059669', fontWeight: '600' },
              ]}
            >
              Phí giao: {(item.shippingFee || 0).toLocaleString('vi-VN')} đ
            </Text>
          </View>
        </View>

        {/* Cụm Nút Bấm Chuyển Trạng Thái & Chụp Ảnh Xác Nhận (POD) */}
        {isProcessing ? (
          <View style={styles.loadingAction}>
            <ActivityIndicator size="small" color="#2563EB" />
            <Text style={styles.loadingActionText}>
              Đang cập nhật trạng thái...
            </Text>
          </View>
        ) : (
          <View style={styles.actionRow}>
            {item.status === 'Assigned' && (
              <TouchableOpacity
                style={[styles.actionBtn, { backgroundColor: '#2563EB' }]}
                onPress={() =>
                  handleQuickUpdateStatus(
                    item,
                    'Accepted',
                    'Shipper đã xác nhận nhận đơn trên Mobile App'
                  )
                }
              >
                <CheckCircle2 size={18} color="#FFFFFF" />
                <Text style={styles.actionBtnText}>Xác Nhận Nhận Đơn</Text>
              </TouchableOpacity>
            )}

            {item.status === 'Accepted' && (
              <TouchableOpacity
                style={[styles.actionBtn, { backgroundColor: '#D97706' }]}
                onPress={() =>
                  handleQuickUpdateStatus(
                    item,
                    'PickingUp',
                    'Shipper đang di chuyển đến điểm lấy hàng'
                  )
                }
              >
                <Navigation size={18} color="#FFFFFF" />
                <Text style={styles.actionBtnText}>Bắt Đầu Đi Lấy Hàng</Text>
              </TouchableOpacity>
            )}

            {item.status === 'PickingUp' && (
              <TouchableOpacity
                style={[styles.actionBtn, { backgroundColor: '#EA580C' }]}
                onPress={() => openProofOfDeliveryModal(item, 'InTransit')}
              >
                <Camera size={18} color="#FFFFFF" />
                <Text style={styles.actionBtnText}>
                  Đã Lấy Hàng - Chụp Ảnh & Đi Giao
                </Text>
              </TouchableOpacity>
            )}

            {item.status === 'InTransit' && (
              <View style={styles.dualActionRow}>
                <TouchableOpacity
                  style={[
                    styles.actionBtn,
                    { backgroundColor: '#16A34A', flex: 2, marginRight: 8 },
                  ]}
                  onPress={() => openProofOfDeliveryModal(item, 'Delivered')}
                >
                  <Camera size={18} color="#FFFFFF" />
                  <Text style={styles.actionBtnText}>
                    Giao Thành Công (Chụp POD)
                  </Text>
                </TouchableOpacity>

                <TouchableOpacity
                  style={[
                    styles.actionBtn,
                    { backgroundColor: '#DC2626', flex: 1 },
                  ]}
                  onPress={() => openProofOfDeliveryModal(item, 'Failed')}
                >
                  <XCircle size={18} color="#FFFFFF" />
                  <Text style={styles.actionBtnText}>Thất Bại</Text>
                </TouchableOpacity>
              </View>
            )}
          </View>
        )}
      </View>
    );
  };

  return (
    <View style={styles.container}>
      {/* Thanh Header Thông tin Shipper & Công tắc Online */}
      <View style={styles.shipperHeader}>
        <View style={styles.shipperTopRow}>
          <View>
            <Text style={styles.shipperName}>
              {shipper?.fullName || user?.fullName}
            </Text>
            <Text style={styles.shipperSub}>
              Biển số: {shipper?.licensePlate} • Đang giao:{' '}
              {shipper?.currentActiveOrders}/{shipper?.maxActiveOrders} đơn
            </Text>
          </View>

          <TouchableOpacity style={styles.logoutBtn} onPress={logout}>
            <LogOut size={20} color="#F87171" />
          </TouchableOpacity>
        </View>

        <View style={styles.onlineBar}>
          <View style={styles.onlineIndicatorRow}>
            <View
              style={[
                styles.statusDot,
                { backgroundColor: shipper?.isOnline ? '#22C55E' : '#94A3B8' },
              ]}
            />
            <Text style={styles.onlineText}>
              {shipper?.isOnline
                ? 'Đang Trực Tuyến (Sẵn sàng nhận đơn)'
                : 'Đang Ngoại Tuyến (Tạm nghỉ)'}
            </Text>
          </View>
          <Switch
            value={shipper?.isOnline ?? false}
            onValueChange={handleToggleOnline}
            disabled={isTogglingStatus}
            trackColor={{ false: '#475569', true: '#16A34A' }}
            thumbColor="#FFFFFF"
          />
        </View>
      </View>

      {/* Thanh Tabs Lọc Đơn Hàng */}
      <View style={styles.tabContainer}>
        <TouchableOpacity
          style={[styles.tabButton, activeTab === 'ACTIVE' && styles.tabActive]}
          onPress={() => setActiveTab('ACTIVE')}
        >
          <Text
            style={[
              styles.tabText,
              activeTab === 'ACTIVE' && styles.tabTextActive,
            ]}
          >
            Cần giao (
            {
              orders.filter((o) =>
                ['Assigned', 'Accepted', 'PickingUp', 'InTransit'].includes(
                  o.status
                )
              ).length
            }
            )
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={[
            styles.tabButton,
            activeTab === 'COMPLETED' && styles.tabActive,
          ]}
          onPress={() => setActiveTab('COMPLETED')}
        >
          <Text
            style={[
              styles.tabText,
              activeTab === 'COMPLETED' && styles.tabTextActive,
            ]}
          >
            Hoàn thành (
            {
              orders.filter((o) =>
                ['Delivered', 'Failed', 'Returned', 'Cancelled'].includes(o.status)
              ).length
            }
            )
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={[styles.tabButton, activeTab === 'ALL' && styles.tabActive]}
          onPress={() => setActiveTab('ALL')}
        >
          <Text
            style={[styles.tabText, activeTab === 'ALL' && styles.tabTextActive]}
          >
            Tất cả ({orders.length})
          </Text>
        </TouchableOpacity>
      </View>

      {/* Danh sách Đơn hàng */}
      {isLoading ? (
        <View style={styles.centerBox}>
          <ActivityIndicator size="large" color="#2563EB" />
          <Text style={styles.emptyText}>
            Đang tải danh sách đơn nhận giao...
          </Text>
        </View>
      ) : (
        <FlatList
          data={filteredOrders}
          keyExtractor={(item) => item.id.toString()}
          renderItem={renderOrderItem}
          contentContainerStyle={styles.listContent}
          refreshControl={
            <RefreshControl
              refreshing={isRefreshing}
              onRefresh={handleRefresh}
              colors={['#2563EB']}
            />
          }
          ListEmptyComponent={
            <View style={styles.centerBox}>
              <Package size={48} color="#CBD5E1" />
              <Text style={styles.emptyTitle}>Chưa có đơn hàng nào</Text>
              <Text style={styles.emptyText}>
                Hãy bật trạng thái Trực tuyến và kéo xuống để làm mới khi Admin
                phân công đơn.
              </Text>
            </View>
          }
        />
      )}

      {/* ===================================================================== */}
      {/* MODAL CẬP NHẬT TRẠNG THÁI & CHỤP ẢNH XÁC NHẬN (PROOF OF DELIVERY)      */}
      {/* ===================================================================== */}
      <Modal
        visible={podModalVisible}
        transparent
        animationType="slide"
        onRequestClose={() => setPodModalVisible(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalCard}>
            {/* Header Modal */}
            <View style={styles.modalHeader}>
              <View>
                <Text style={styles.modalTitle}>
                  {targetPodStatus === 'InTransit'
                    ? '📦 Xác Nhận Đã Lấy Hàng'
                    : targetPodStatus === 'Delivered'
                    ? '✅ Xác Nhận Giao Thành Công (POD)'
                    : '⚠️ Báo Cáo Giao Hàng Thất Bại'}
                </Text>
                <Text style={styles.modalSubtitle}>
                  Mã đơn: {selectedOrderForPod?.orderCode} • Người nhận:{' '}
                  {selectedOrderForPod?.receiverName}
                </Text>
              </View>

              <TouchableOpacity
                onPress={() => setPodModalVisible(false)}
                style={styles.closeModalBtn}
              >
                <X size={20} color="#64748B" />
              </TouchableOpacity>
            </View>

            <ScrollView showsVerticalScrollIndicator={false}>
              {/* Khu vực Chụp ảnh / Tải ảnh bằng chứng (Proof of Delivery) */}
              <Text style={styles.sectionLabel}>
                1. Ảnh chụp xác nhận (Proof of Delivery)
              </Text>

              <View style={styles.photoButtonRow}>
                <TouchableOpacity
                  style={styles.photoPickerBtn}
                  onPress={handleTakePhoto}
                >
                  <Camera size={20} color="#2563EB" />
                  <Text style={styles.photoPickerText}>Chụp Ảnh Camera</Text>
                </TouchableOpacity>

                <TouchableOpacity
                  style={styles.photoPickerBtn}
                  onPress={handlePickImageFromGallery}
                >
                  <ImageIcon size={20} color="#16A34A" />
                  <Text style={[styles.photoPickerText, { color: '#16A34A' }]}>
                    Chọn Từ Thư Viện
                  </Text>
                </TouchableOpacity>
              </View>

              {/* Xem trước ảnh đã chụp/chọn */}
              {podImageUri ? (
                <View style={styles.previewContainer}>
                  <Image
                    source={{ uri: podImageUri }}
                    style={styles.previewImage}
                  />
                  <TouchableOpacity
                    style={styles.removePhotoBtn}
                    onPress={() => setPodImageUri(null)}
                  >
                    <Text style={styles.removePhotoText}>Xóa ảnh</Text>
                  </TouchableOpacity>
                </View>
              ) : (
                <View style={styles.noPhotoBox}>
                  <Text style={styles.noPhotoText}>
                    Chưa có ảnh chụp (Nếu dùng máy ảo không có ảnh, hệ thống sẽ
                    tự tạo ảnh POD mẫu khi xác nhận)
                  </Text>
                </View>
              )}

              {/* Khu vực Ghi chú cập nhật */}
              <Text style={styles.sectionLabel}>
                2. Ghi chú cập nhật (Lưu vào OrderLogs)
              </Text>
              <TextInput
                style={styles.notesInput}
                multiline
                numberOfLines={3}
                value={podNotes}
                onChangeText={setPodNotes}
                placeholder="Nhập ghi chú giao hàng..."
              />

              {/* Nút Xác nhận Gửi lên Server */}
              <TouchableOpacity
                style={[
                  styles.submitPodBtn,
                  targetPodStatus === 'Failed' && { backgroundColor: '#DC2626' },
                  targetPodStatus === 'InTransit' && {
                    backgroundColor: '#EA580C',
                  },
                ]}
                onPress={handleSubmitProofOfDelivery}
                disabled={isSubmittingPod}
              >
                {isSubmittingPod ? (
                  <ActivityIndicator color="#FFFFFF" />
                ) : (
                  <Text style={styles.submitPodText}>
                    XÁC NHẬN & CẬP NHẬT LÊN HỆ THỐNG
                  </Text>
                )}
              </TouchableOpacity>
            </ScrollView>
          </View>
        </View>
      </Modal>
    </View>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#F1F5F9' },
  shipperHeader: {
    backgroundColor: '#0F172A',
    paddingTop: 48,
    paddingHorizontal: 18,
    paddingBottom: 16,
  },
  shipperTopRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  shipperName: { color: '#FFFFFF', fontSize: 18, fontWeight: '700' },
  shipperSub: { color: '#94A3B8', fontSize: 13, marginTop: 2 },
  logoutBtn: { padding: 8, backgroundColor: '#1E293B', borderRadius: 10 },
  onlineBar: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: '#1E293B',
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 12,
  },
  onlineIndicatorRow: { flexDirection: 'row', alignItems: 'center' },
  statusDot: { width: 10, height: 10, borderRadius: 5, marginRight: 8 },
  onlineText: { color: '#E2E8F0', fontSize: 13, fontWeight: '600' },
  tabContainer: {
    flexDirection: 'row',
    backgroundColor: '#FFFFFF',
    padding: 6,
    marginHorizontal: 16,
    marginTop: 12,
    borderRadius: 12,
    elevation: 2,
  },
  tabButton: {
    flex: 1,
    paddingVertical: 8,
    alignItems: 'center',
    borderRadius: 8,
  },
  tabActive: { backgroundColor: '#2563EB' },
  tabText: { fontSize: 13, fontWeight: '600', color: '#64748B' },
  tabTextActive: { color: '#FFFFFF' },
  listContent: { padding: 16, paddingBottom: 32 },
  orderCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 16,
    marginBottom: 14,
    elevation: 2,
  },
  cardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 10,
  },
  orderCodeRow: { flexDirection: 'row', alignItems: 'center' },
  sequenceBadge: {
    backgroundColor: '#1D4ED8',
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 6,
    marginRight: 8,
  },
  sequenceText: { color: '#FFFFFF', fontWeight: '700', fontSize: 12 },
  orderCode: { fontSize: 16, fontWeight: '700', color: '#0F172A' },
  statusBadge: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 20 },
  statusText: { fontSize: 12, fontWeight: '700' },
  packageRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F8FAFC',
    padding: 10,
    borderRadius: 10,
    marginBottom: 12,
  },
  packageName: {
    flex: 1,
    fontSize: 13,
    color: '#334155',
    fontWeight: '600',
    marginLeft: 8,
  },
  codAmount: { fontSize: 13, fontWeight: '700', color: '#DC2626' },
  addressBox: {
    borderLeftWidth: 2,
    borderLeftColor: '#E2E8F0',
    paddingLeft: 10,
    marginBottom: 12,
  },
  addressLine: { flexDirection: 'row', alignItems: 'flex-start' },
  dot: { width: 8, height: 8, borderRadius: 4, marginTop: 5, marginRight: 8 },
  addressTextContainer: { flex: 1 },
  addressLabel: { fontSize: 11, fontWeight: '700', color: '#64748B' },
  addressValue: { fontSize: 13, color: '#1E293B', marginTop: 2 },
  metricsRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    borderTopWidth: 1,
    borderTopColor: '#F1F5F9',
    paddingTop: 10,
    marginBottom: 12,
  },
  metricItem: { flexDirection: 'row', alignItems: 'center' },
  metricText: { fontSize: 12, color: '#64748B', marginLeft: 4 },
  actionRow: { marginTop: 4 },
  dualActionRow: { flexDirection: 'row' },
  actionBtn: {
    flexDirection: 'row',
    height: 44,
    borderRadius: 10,
    justifyContent: 'center',
    alignItems: 'center',
  },
  actionBtnText: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '700',
    marginLeft: 6,
  },
  loadingAction: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    paddingVertical: 10,
  },
  loadingActionText: { fontSize: 13, color: '#2563EB', marginLeft: 8 },
  centerBox: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 60,
    paddingHorizontal: 32,
  },
  emptyTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: '#475569',
    marginTop: 12,
  },
  emptyText: {
    fontSize: 13,
    color: '#94A3B8',
    textAlign: 'center',
    marginTop: 6,
  },
  // Styles cho Modal Proof of Delivery
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.65)',
    justifyContent: 'flex-end',
  },
  modalCard: {
    backgroundColor: '#FFFFFF',
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    padding: 20,
    maxHeight: '85%',
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 16,
  },
  modalTitle: { fontSize: 17, fontWeight: '800', color: '#0F172A' },
  modalSubtitle: { fontSize: 12, color: '#64748B', marginTop: 2 },
  closeModalBtn: {
    padding: 6,
    backgroundColor: '#F1F5F9',
    borderRadius: 20,
  },
  sectionLabel: {
    fontSize: 13,
    fontWeight: '700',
    color: '#334155',
    marginBottom: 8,
    marginTop: 6,
  },
  photoButtonRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 12,
  },
  photoPickerBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#CBD5E1',
    borderRadius: 12,
    paddingVertical: 12,
    marginHorizontal: 4,
  },
  photoPickerText: {
    fontSize: 13,
    fontWeight: '700',
    color: '#2563EB',
    marginLeft: 6,
  },
  previewContainer: {
    alignItems: 'center',
    marginBottom: 12,
  },
  previewImage: {
    width: '100%',
    height: 180,
    borderRadius: 12,
    resizeMode: 'cover',
  },
  removePhotoBtn: {
    marginTop: 6,
    paddingHorizontal: 12,
    paddingVertical: 4,
    backgroundColor: '#FEE2E2',
    borderRadius: 8,
  },
  removePhotoText: { color: '#DC2626', fontSize: 12, fontWeight: '700' },
  noPhotoBox: {
    backgroundColor: '#F8FAFC',
    borderRadius: 10,
    padding: 12,
    marginBottom: 12,
    borderWidth: 1,
    borderStyle: 'dashed',
    borderColor: '#CBD5E1',
  },
  noPhotoText: {
    fontSize: 12,
    color: '#64748B',
    textAlign: 'center',
  },
  notesInput: {
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#CBD5E1',
    borderRadius: 12,
    padding: 12,
    fontSize: 14,
    color: '#0F172A',
    textAlignVertical: 'top',
    marginBottom: 16,
  },
  submitPodBtn: {
    backgroundColor: '#16A34A',
    height: 50,
    borderRadius: 12,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 10,
  },
  submitPodText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '800',
  },
});
