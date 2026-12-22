import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  FlatList,
  RefreshControl,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import {
  ArrowLeft,
  Bell,
  CheckCheck,
  CheckCircle2,
  ChevronRight,
  Clock,
  Package,
  Truck,
  XCircle,
} from 'lucide-react-native';
import { useAuth } from '../context/AuthContext';
import { customerApi } from '../services/customerApi';
import { customerSignalR } from '../services/signalrService';
import { CustomerNotification } from '../types';

const getNotificationMeta = (status?: string | null) => {
  switch (status) {
    case 'Delivered':
      return { bg: '#ECFDF5', color: '#059669', Icon: CheckCircle2 };
    case 'Returned':
    case 'Cancelled':
    case 'ShipperCancelled':
    case 'Rejected':
    case 'Failed':
      return { bg: '#FEF2F2', color: '#DC2626', Icon: XCircle };
    case 'InTransit':
    case 'PickingUp':
      return { bg: '#F0FDFA', color: '#0D9488', Icon: Truck };
    case 'Accepted':
    case 'Assigned':
      return { bg: '#EFF6FF', color: '#2563EB', Icon: Package };
    case 'Pending':
      return { bg: '#FFFBEB', color: '#D97706', Icon: Clock };
    default:
      return { bg: '#F1F5F9', color: '#475569', Icon: Bell };
  }
};

const formatRelativeTime = (isoDate: string) => {
  const date = new Date(isoDate);
  if (Number.isNaN(date.getTime())) return '';
  const diffSec = Math.floor((Date.now() - date.getTime()) / 1000);
  if (diffSec < 60) return 'Vừa xong';
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin} phút trước`;
  const diffHour = Math.floor(diffMin / 60);
  if (diffHour < 24) return `${diffHour} giờ trước`;
  return date.toLocaleString('vi-VN', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
};

export const CustomerNotificationsScreen: React.FC<any> = ({ navigation }) => {
  const { customer } = useAuth();
  const [items, setItems] = useState<CustomerNotification[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [markingAll, setMarkingAll] = useState(false);

  const loadNotifications = useCallback(async (isRefresh = false) => {
    if (!customer) return;
    if (isRefresh) setRefreshing(true);
    try {
      const res = await customerApi.getNotifications(customer.id, 50);
      setItems(res.items);
      setUnreadCount(res.unreadCount);
    } catch (err) {
      console.warn('Lỗi tải thông báo khách hàng:', err);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [customer]);

  useEffect(() => {
    loadNotifications(false);
    const unsubFocus = navigation.addListener('focus', () => loadNotifications(false));
    const unsubRealtime = customerSignalR.onCustomerNotification((incoming) => {
      setItems((prev) => {
        if (prev.some((x) => x.id === incoming.id)) return prev;
        return [incoming, ...prev];
      });
      setUnreadCount((prev) => prev + (incoming.isRead ? 0 : 1));
    });
    return () => {
      unsubFocus();
      unsubRealtime();
    };
  }, [loadNotifications, navigation]);

  const handleMarkAllRead = async () => {
    if (!customer || unreadCount === 0 || markingAll) return;
    setMarkingAll(true);
    try {
      await customerApi.markAllNotificationsAsRead(customer.id);
      setItems((prev) => prev.map((n) => ({ ...n, isRead: true })));
      setUnreadCount(0);
    } catch {
      Alert.alert('Lỗi', 'Không thể đánh dấu tất cả đã đọc lúc này.');
    } finally {
      setMarkingAll(false);
    }
  };

  const handlePressItem = async (item: CustomerNotification) => {
    if (!customer) return;

    if (!item.isRead) {
      setItems((prev) =>
        prev.map((n) => (n.id === item.id ? { ...n, isRead: true } : n))
      );
      setUnreadCount((prev) => Math.max(0, prev - 1));
      customerApi.markNotificationAsRead(customer.id, item.id).catch(() => {});
    }

    if (!item.orderId) return;

    try {
      const order = await customerApi.getOrderById(item.orderId);
      if (order.status === 'Pending') {
        navigation.navigate('SuggestedShippers', { order });
      } else if (['Delivered', 'Failed', 'Returned', 'Cancelled'].includes(order.status)) {
        navigation.navigate('DeliveredOrderDetail', { order });
      } else {
        navigation.navigate('OrderTracking', { order });
      }
    } catch {
      Alert.alert('Thông báo', 'Đơn hàng này không còn tồn tại hoặc đã bị xóa.');
    }
  };

  return (
    <View style={styles.container}>
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity
          onPress={() => navigation.goBack()}
          style={styles.backBtn}
          activeOpacity={0.7}
        >
          <ArrowLeft size={22} color="#0F172A" />
        </TouchableOpacity>
        <View style={styles.headerCenter}>
          <Text style={styles.headerTitle}>Thông báo đơn hàng</Text>
          {unreadCount > 0 ? (
            <Text style={styles.headerSub}>{unreadCount} thông báo chưa đọc</Text>
          ) : null}
        </View>
        {unreadCount > 0 ? (
          <TouchableOpacity
            onPress={handleMarkAllRead}
            style={styles.readAllBtn}
            disabled={markingAll}
          >
            <CheckCheck size={15} color="#0D9488" />
            <Text style={styles.readAllText}>Đọc hết</Text>
          </TouchableOpacity>
        ) : (
          <View style={{ width: 64 }} />
        )}
      </View>

      {loading ? (
        <View style={styles.centerBox}>
          <ActivityIndicator size="large" color="#0D9488" />
        </View>
      ) : (
        <FlatList
          data={items}
          keyExtractor={(item) => String(item.id)}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={() => loadNotifications(true)}
              colors={['#0D9488']}
            />
          }
          contentContainerStyle={styles.listContent}
          renderItem={({ item }) => {
            const { bg, color, Icon } = getNotificationMeta(item.orderStatus);
            return (
              <TouchableOpacity
                style={[styles.card, !item.isRead && styles.cardUnread]}
                onPress={() => handlePressItem(item)}
                activeOpacity={0.82}
              >
                <View style={[styles.iconWrap, { backgroundColor: bg }]}>
                  <Icon size={20} color={color} />
                </View>

                <View style={styles.cardBody}>
                  <View style={styles.cardTopRow}>
                    <Text
                      style={[styles.cardTitle, !item.isRead && styles.cardTitleUnread]}
                      numberOfLines={1}
                    >
                      {item.title}
                    </Text>
                    {!item.isRead ? <View style={styles.unreadDot} /> : null}
                  </View>

                  <Text style={styles.cardContent}>{item.content}</Text>

                  <View style={styles.cardFooter}>
                    <View style={styles.metaLeft}>
                      {item.orderCode ? (
                        <Text style={styles.orderCodeChip}>#{item.orderCode}</Text>
                      ) : null}
                      <Text style={styles.timeText}>{formatRelativeTime(item.createdAt)}</Text>
                    </View>
                    {item.orderId ? <ChevronRight size={15} color="#94A3B8" /> : null}
                  </View>
                </View>
              </TouchableOpacity>
            );
          }}
          ListEmptyComponent={
            <View style={styles.emptyBox}>
              <View style={styles.emptyIconWrap}>
                <Bell size={32} color="#94A3B8" />
              </View>
              <Text style={styles.emptyTitle}>Chưa có thông báo nào</Text>
              <Text style={styles.emptySub}>
                Mọi cập nhật về đơn hàng của bạn sẽ hiển thị tại đây.
              </Text>
            </View>
          }
        />
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#F8FAFC' },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#FFFFFF',
    paddingTop: 48,
    paddingBottom: 14,
    paddingHorizontal: 14,
    borderBottomWidth: 1,
    borderBottomColor: '#E2E8F0',
  },
  backBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: '#F1F5F9',
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerCenter: {
    flex: 1,
    alignItems: 'center',
    paddingHorizontal: 8,
  },
  headerTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: '#0F172A',
  },
  headerSub: {
    fontSize: 11,
    fontWeight: '600',
    color: '#0D9488',
    marginTop: 2,
  },
  readAllBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#F0FDFA',
    borderWidth: 1,
    borderColor: '#99F6E4',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 14,
  },
  readAllText: {
    fontSize: 11.5,
    fontWeight: '700',
    color: '#0D9488',
  },
  centerBox: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  listContent: {
    padding: 14,
    gap: 10,
    flexGrow: 1,
  },
  card: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    padding: 13,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    gap: 12,
  },
  cardUnread: {
    backgroundColor: '#F0FDFA',
    borderColor: '#99F6E4',
  },
  iconWrap: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 2,
  },
  cardBody: {
    flex: 1,
  },
  cardTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    marginBottom: 4,
  },
  cardTitle: {
    flex: 1,
    fontSize: 14,
    fontWeight: '700',
    color: '#1E293B',
  },
  cardTitleUnread: {
    fontWeight: '800',
    color: '#0F172A',
  },
  unreadDot: {
    width: 9,
    height: 9,
    borderRadius: 4.5,
    backgroundColor: '#0D9488',
  },
  cardContent: {
    fontSize: 13,
    color: '#475569',
    lineHeight: 19,
  },
  cardFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 8,
  },
  metaLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  orderCodeChip: {
    fontSize: 11,
    fontWeight: '700',
    color: '#0D9488',
    backgroundColor: '#CCFBF1',
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 6,
  },
  timeText: {
    fontSize: 11.5,
    color: '#64748B',
  },
  emptyBox: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingTop: 90,
    paddingHorizontal: 32,
  },
  emptyIconWrap: {
    width: 68,
    height: 68,
    borderRadius: 34,
    backgroundColor: '#E2E8F0',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 14,
  },
  emptyTitle: {
    fontSize: 15,
    fontWeight: '800',
    color: '#334155',
  },
  emptySub: {
    fontSize: 13,
    color: '#64748B',
    textAlign: 'center',
    marginTop: 6,
    lineHeight: 19,
  },
});
