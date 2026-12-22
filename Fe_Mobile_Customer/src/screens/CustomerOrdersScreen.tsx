import React, { useCallback, useEffect, useState } from 'react';
import {
  View,
  Text,
  FlatList,
  TouchableOpacity,
  StyleSheet,
  RefreshControl,
  Image,
  Alert,
} from 'react-native';
import { Bell, ChevronRight, MapPin, Plus, Star, CheckCircle2, User, Trash2 } from 'lucide-react-native';
import { useAuth } from '../context/AuthContext';
import { resolveAssetUrl } from '../services/apiClient';
import { customerApi } from '../services/customerApi';
import { customerSignalR } from '../services/signalrService';
import { OrderItem, OrderReview } from '../types';

export const CustomerOrdersScreen: React.FC<any> = ({ navigation, route }) => {
  const { customer } = useAuth();
  const [tab, setTab] = useState<'ACTIVE' | 'DONE'>('ACTIVE');
  const [orders, setOrders] = useState<OrderItem[]>([]);
  const [reviewsMap, setReviewsMap] = useState<Record<number, OrderReview | null>>({});
  const [refreshing, setRefreshing] = useState(false);
  const [unreadNotifications, setUnreadNotifications] = useState(0);

  const loadUnreadNotifications = useCallback(async () => {
    if (!customer) return;
    try {
      const count = await customerApi.getUnreadNotificationCount(customer.id);
      setUnreadNotifications(count);
    } catch {
      // Bỏ qua lỗi mạng tạm thời khi lấy số thông báo
    }
  }, [customer]);

  const loadOrders = useCallback(async () => {
    if (!customer) return;
    setRefreshing(true);
    try {
      const data = await customerApi.getMyOrders(customer.id);
      setOrders(data);

      // Tải trạng thái đánh giá cho các đơn hàng đã giao
      const deliveredOrders = data.filter((o) => o.status === 'Delivered');
      if (deliveredOrders.length > 0) {
        const entries = await Promise.all(
          deliveredOrders.map(async (o) => {
            try {
              const rev = await customerApi.getOrderReview(o.id);
              return [o.id, rev] as const;
            } catch {
              return [o.id, null] as const;
            }
          })
        );
        const nextMap: Record<number, OrderReview | null> = {};
        for (const [orderId, rev] of entries) {
          nextMap[orderId] = rev;
        }
        setReviewsMap(nextMap);
      } else {
        setReviewsMap({});
      }
    } catch (err) {
      console.warn('Lỗi tải đơn hàng khách:', err);
    } finally {
      setRefreshing(false);
    }
  }, [customer]);

  useEffect(() => {
    if (route?.params?.initialTab === 'DONE' || route?.params?.initialTab === 'ACTIVE') {
      setTab(route.params.initialTab);
    }
    if (route?.params?.refreshAt) {
      loadOrders();
    }
  }, [route?.params?.initialTab, route?.params?.refreshAt, loadOrders]);

  useEffect(() => {
    loadOrders();
    loadUnreadNotifications();
    const unsubFocus = navigation.addListener('focus', () => {
      loadOrders();
      loadUnreadNotifications();
    });
    const unsubStatus = customerSignalR.onStatusChanged(() => loadOrders());
    const unsubCompleted = customerSignalR.onOrderCompleted(() => loadOrders());
    const unsubNotification = customerSignalR.onCustomerNotification((incoming) => {
      if (!incoming.isRead) {
        setUnreadNotifications((prev) => prev + 1);
      }
      loadOrders();
    });
    return () => {
      unsubFocus();
      unsubStatus();
      unsubCompleted();
      unsubNotification();
    };
  }, [loadOrders, loadUnreadNotifications, navigation]);

  const filtered = orders.filter((o) =>
    tab === 'ACTIVE'
      ? ['Pending', 'Offered', 'Assigned', 'Accepted', 'PickingUp', 'InTransit'].includes(o.status)
      : ['Delivered', 'Failed', 'Returned', 'Cancelled'].includes(o.status)
  );

  const handlePressOrder = (order: OrderItem) => {
    if (order.status === 'Pending') {
      navigation.navigate('SuggestedShippers', { order });
    } else if (['Delivered', 'Failed', 'Returned', 'Cancelled'].includes(order.status)) {
      navigation.navigate('DeliveredOrderDetail', { order });
    } else {
      navigation.navigate('OrderTracking', { order });
    }
  };

  const handleDeleteOrder = (order: OrderItem) => {
    if (!customer) return;
    Alert.alert(
      'Xóa đơn hàng',
      `Bạn chắc chắn muốn xóa vĩnh viễn đơn #${order.orderCode}?`,
      [
        { text: 'Không', style: 'cancel' },
        {
          text: 'Xóa đơn',
          style: 'destructive',
          onPress: async () => {
            try {
              await customerApi.deleteOrder(order.id, customer.id);
              setOrders((prev) => prev.filter((o) => o.id !== order.id));
              Alert.alert('Đã xóa', 'Đơn hàng đã được xóa khỏi danh sách.');
            } catch (err: any) {
              Alert.alert(
                'Không thể xóa đơn',
                err?.response?.data?.message || 'Đơn hàng đang có tài xế phụ trách, vui lòng hủy đơn trước khi xóa.'
              );
            }
          },
        },
      ]
    );
  };

  return (
    <View style={styles.container}>
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity
          onPress={() => navigation.navigate('CustomerProfile')}
          style={styles.profileAvatarBtn}
          activeOpacity={0.8}
        >
          {resolveAssetUrl(customer?.avatarUrl) ? (
            <Image
              source={{ uri: resolveAssetUrl(customer?.avatarUrl) }}
              style={styles.profileAvatarImg}
            />
          ) : (
            <View style={styles.profileAvatarFallback}>
              <User size={18} color="#FFFFFF" />
            </View>
          )}
        </TouchableOpacity>
        <Text style={styles.headerTitle} numberOfLines={1}>
          {tab === 'ACTIVE' ? 'Đơn hàng đang giao' : 'Đơn hoàn thành'}
        </Text>
        <View style={styles.headerActions}>
          <TouchableOpacity
            style={styles.bellBtn}
            onPress={() => navigation.navigate('CustomerNotifications')}
            activeOpacity={0.8}
          >
            <Bell size={20} color="#0F172A" />
            {unreadNotifications > 0 ? (
              <View style={styles.bellBadge}>
                <Text style={styles.bellBadgeText}>
                  {unreadNotifications > 99 ? '99+' : unreadNotifications}
                </Text>
              </View>
            ) : null}
          </TouchableOpacity>
          <TouchableOpacity
            style={styles.createHeaderBtn}
            onPress={() => navigation.navigate('CreateOrder')}
          >
            <Plus size={16} color="#FFFFFF" />
            <Text style={styles.createHeaderText}>Đặt đơn</Text>
          </TouchableOpacity>
        </View>
      </View>

      {/* 2 Tab: Đang giao | Đã giao */}
      <View style={styles.tabBar}>
        <TouchableOpacity
          style={[styles.tabBtn, tab === 'ACTIVE' && styles.tabActive]}
          onPress={() => setTab('ACTIVE')}
        >
          <Text style={[styles.tabText, tab === 'ACTIVE' && styles.tabTextActive]}>
            Đang giao
          </Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={[styles.tabBtn, tab === 'DONE' && styles.tabActive]}
          onPress={() => setTab('DONE')}
        >
          <Text style={[styles.tabText, tab === 'DONE' && styles.tabTextActive]}>
            Đã giao
          </Text>
        </TouchableOpacity>
      </View>

      <FlatList
        data={filtered}
        keyExtractor={(item) => String(item.id)}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={loadOrders} />}
        contentContainerStyle={{ padding: 14, gap: 12 }}
        renderItem={({ item }) => {
          const total = Number(item.codAmount || 0) + Number(item.shippingFee || 0);
          const review = reviewsMap[item.id];
          return (
            <TouchableOpacity
              style={styles.card}
              onPress={() => handlePressOrder(item)}
              activeOpacity={0.8}
            >
              <View style={styles.topRow}>
                <Text style={styles.dateText}>
                  {new Date(item.deliveredAt || item.createdAt).toLocaleString('vi-VN')}
                </Text>
                <Text
                  style={[
                    styles.statusTag,
                    (item.status === 'Returned' || item.status === 'Cancelled') && {
                      color: '#C2410C',
                      backgroundColor: '#FFEDD5',
                    },
                    item.status === 'Pending' && { color: '#D97706', backgroundColor: '#FEF3C7' },
                  ]}
                >
                  {item.status === 'Delivered'
                    ? 'Đã giao hàng'
                    : item.status === 'Returned' || item.status === 'Cancelled'
                    ? 'Đã trả hàng'
                    : item.status === 'Pending'
                    ? 'Chờ chọn tài xế'
                    : item.status === 'Offered'
                    ? 'Đang chờ tài xế'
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

              <View style={styles.addrBox}>
                <View style={styles.addrRow}>
                  <View style={styles.dotPickup} />
                  <Text style={styles.addrText} numberOfLines={1}>
                    {item.pickupAddress}
                  </Text>
                </View>
                <View style={styles.connector} />
                <View style={styles.addrRow}>
                  <MapPin size={15} color="#EA580C" />
                  <Text style={styles.addrText} numberOfLines={1}>
                    {item.deliveryAddress}
                  </Text>
                </View>
              </View>

              <View style={styles.bottomRow}>
                <Text style={styles.priceText}>💰 {total.toLocaleString('vi-VN')} vnđ</Text>
                {item.status === 'Delivered' ? (
                  review ? (
                    <View style={styles.ratedChip}>
                      <CheckCircle2 size={13} color="#059669" />
                      <Star size={12} color="#D97706" fill="#F59E0B" />
                      <Text style={styles.ratedChipText}>{review.rating}/5 • Xem đánh giá</Text>
                    </View>
                  ) : (
                    <View style={styles.rateChip}>
                      <Star size={13} color="#D97706" fill="#F59E0B" />
                      <Text style={styles.rateChipText}>Đánh giá sao</Text>
                    </View>
                  )
                ) : (item.status === 'Pending' && !item.shipperId) || item.status === 'Returned' || item.status === 'Cancelled' ? (
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                    <TouchableOpacity
                      style={styles.deleteChip}
                      onPress={() => handleDeleteOrder(item)}
                      activeOpacity={0.8}
                    >
                      <Trash2 size={13} color="#DC2626" />
                      <Text style={styles.deleteChipText}>Xóa đơn</Text>
                    </TouchableOpacity>
                    <ChevronRight size={18} color="#94A3B8" />
                  </View>
                ) : (
                  <ChevronRight size={18} color="#94A3B8" />
                )}
              </View>
            </TouchableOpacity>
          );
        }}
        ListEmptyComponent={
          <View style={styles.emptyBox}>
            <Text style={styles.emptyText}>Chưa có đơn hàng nào ở mục này.</Text>
            <TouchableOpacity
              style={styles.emptyBtn}
              onPress={() => navigation.navigate('CreateOrder')}
            >
              <Text style={styles.emptyBtnText}>+ Tạo đơn hàng mới ngay</Text>
            </TouchableOpacity>
          </View>
        }
      />
    </View>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#F8FAFC' },
  header: {
    height: 58,
    backgroundColor: '#FFFFFF',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 14,
    borderBottomWidth: 1,
    borderBottomColor: '#E2E8F0',
  },
  headerTitle: {
    flex: 1,
    fontSize: 15.5,
    fontWeight: '800',
    color: '#0F172A',
    marginHorizontal: 10,
  },
  headerActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  bellBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: '#F1F5F9',
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  bellBadge: {
    position: 'absolute',
    top: -3,
    right: -3,
    minWidth: 18,
    height: 18,
    borderRadius: 9,
    backgroundColor: '#EF4444',
    paddingHorizontal: 4,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1.5,
    borderColor: '#FFFFFF',
  },
  bellBadgeText: {
    color: '#FFFFFF',
    fontSize: 10,
    fontWeight: '800',
  },
  profileAvatarBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    overflow: 'hidden',
    borderWidth: 2,
    borderColor: '#CCFBF1',
  },
  profileAvatarImg: {
    width: '100%',
    height: '100%',
    backgroundColor: '#E2E8F0',
  },
  profileAvatarFallback: {
    width: '100%',
    height: '100%',
    backgroundColor: '#0D9488',
    alignItems: 'center',
    justifyContent: 'center',
  },
  createHeaderBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#0D9488',
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 18,
  },
  createHeaderText: { color: '#FFFFFF', fontSize: 12, fontWeight: '800' },
  tabBar: {
    flexDirection: 'row',
    backgroundColor: '#FFFFFF',
    borderBottomWidth: 1,
    borderBottomColor: '#E2E8F0',
  },
  tabBtn: { flex: 1, paddingVertical: 12, alignItems: 'center' },
  tabActive: { borderBottomWidth: 2.5, borderBottomColor: '#0D9488' },
  tabText: { fontSize: 14, fontWeight: '600', color: '#64748B' },
  tabTextActive: { color: '#0D9488', fontWeight: '800' },
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    padding: 14,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  topRow: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 10 },
  dateText: { fontSize: 12, color: '#64748B' },
  statusTag: {
    fontSize: 11,
    fontWeight: '700',
    color: '#0D9488',
    backgroundColor: '#CCFBF1',
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 8,
  },
  addrBox: { paddingBottom: 10, borderBottomWidth: 1, borderBottomColor: '#F1F5F9' },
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
  connector: { width: 2, height: 14, backgroundColor: '#CBD5E1', marginLeft: 6, marginVertical: 2 },
  addrText: { flex: 1, fontSize: 13, color: '#1E293B', fontWeight: '600' },
  bottomRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingTop: 10,
  },
  priceText: { fontSize: 14, fontWeight: '800', color: '#0F172A' },
  rateChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#FEF3C7',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 12,
  },
  rateChipText: { fontSize: 11, fontWeight: '700', color: '#B45309' },
  ratedChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#ECFDF5',
    borderWidth: 1,
    borderColor: '#A7F3D0',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 12,
  },
  ratedChipText: { fontSize: 11, fontWeight: '700', color: '#047857' },
  deleteChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#FEF2F2',
    borderWidth: 1,
    borderColor: '#FECACA',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 12,
  },
  deleteChipText: { fontSize: 11, fontWeight: '700', color: '#DC2626' },
  emptyBox: { alignItems: 'center', marginTop: 60 },
  emptyText: { color: '#64748B', fontSize: 14 },
  emptyBtn: {
    marginTop: 14,
    backgroundColor: '#0D9488',
    paddingHorizontal: 20,
    paddingVertical: 12,
    borderRadius: 12,
  },
  emptyBtnText: { color: '#FFFFFF', fontWeight: '800' },
});
