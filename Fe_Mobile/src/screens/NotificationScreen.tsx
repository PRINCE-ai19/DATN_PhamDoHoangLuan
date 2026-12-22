import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  FlatList,
  RefreshControl,
  ScrollView,
} from 'react-native';
import {
  Menu,
  ArrowLeft,
  Bell,
  Share2,
  DollarSign,
  Info,
  Package,
  PackageCheck,
  CheckCircle2,
  UserPlus,
  RotateCcw,
  XCircle,
} from 'lucide-react-native';
import { useAuth } from '../context/AuthContext';
import { shipperFeaturesApi, ShipperNotificationItem } from '../services/shipperFeaturesApi';
import { ShipperDrawerModal } from '../components/ShipperDrawerModal';
import { signalrService } from '../services/signalrService';

type FilterKey = 'ALL' | 'OFFER' | 'ACCEPTED' | 'COMPLETED' | 'SHARED' | 'FRIEND';

const FILTER_TABS: { key: FilterKey; label: string }[] = [
  { key: 'ALL', label: 'Tất cả' },
  { key: 'OFFER', label: 'Đơn mới' },
  { key: 'ACCEPTED', label: 'Nhận đơn' },
  { key: 'COMPLETED', label: 'Hoàn thành' },
  { key: 'SHARED', label: 'Chia sẻ đơn' },
  { key: 'FRIEND', label: 'Kết bạn' },
];

const matchesFilter = (type: string, filter: FilterKey): boolean => {
  switch (filter) {
    case 'ALL':
      return true;
    case 'OFFER':
      return type === 'OrderOffer';
    case 'ACCEPTED':
      return type === 'OrderAccepted';
    case 'COMPLETED':
      return type === 'OrderCompleted';
    case 'SHARED':
      return ['OrderShared', 'OrderTransferred', 'OrderAssignmentFailed'].includes(type);
    case 'FRIEND':
      return ['FriendRequest', 'FriendAccepted'].includes(type);
    default:
      return true;
  }
};

const getTypeMeta = (type: string) => {
  switch (type) {
    case 'OrderOffer':
      return {
        label: 'Đơn mới',
        bg: '#FEF3C7',
        color: '#D97706',
        icon: <Package size={18} color="#D97706" />,
      };
    case 'OrderAccepted':
      return {
        label: 'Đã nhận đơn',
        bg: '#DBEAFE',
        color: '#2563EB',
        icon: <PackageCheck size={18} color="#2563EB" />,
      };
    case 'OrderCompleted':
      return {
        label: 'Hoàn thành',
        bg: '#DCFCE7',
        color: '#16A34A',
        icon: <CheckCircle2 size={18} color="#16A34A" />,
      };
    case 'OrderReturned':
    case 'OrderCancelled':
      return {
        label: 'Đã trả hàng',
        bg: '#FFEDD5',
        color: '#C2410C',
        icon: <RotateCcw size={18} color="#C2410C" />,
      };
    case 'ShipperCancelled':
      return {
        label: 'Đã hủy chuyến',
        bg: '#FEE2E2',
        color: '#DC2626',
        icon: <XCircle size={18} color="#DC2626" />,
      };
    case 'OrderShared':
    case 'OrderTransferred':
    case 'OrderAssignmentFailed':
      return {
        label: 'Chia sẻ đơn',
        bg: '#CCFBF1',
        color: '#0F766E',
        icon: <Share2 size={18} color="#0F766E" />,
      };
    case 'FriendRequest':
    case 'FriendAccepted':
      return {
        label: 'Kết bạn',
        bg: '#F3E8FF',
        color: '#7C3AED',
        icon: <UserPlus size={18} color="#7C3AED" />,
      };
    case 'Income':
      return {
        label: 'Thu nhập',
        bg: '#DCFCE7',
        color: '#16A34A',
        icon: <DollarSign size={18} color="#16A34A" />,
      };
    default:
      return {
        label: 'Hệ thống',
        bg: '#E0F2FE',
        color: '#0284C7',
        icon: <Info size={18} color="#0284C7" />,
      };
  }
};

export const NotificationScreen: React.FC<any> = ({ navigation }) => {
  const { shipper } = useAuth();
  const [notifications, setNotifications] = useState<ShipperNotificationItem[]>([]);
  const [activeFilter, setActiveFilter] = useState<FilterKey>('ALL');
  const [refreshing, setRefreshing] = useState(false);
  const [drawerOpen, setDrawerOpen] = useState(false);

  const loadNotifications = useCallback(async () => {
    if (!shipper) return;
    setRefreshing(true);
    try {
      const data = await shipperFeaturesApi.getNotifications(shipper.id);
      setNotifications(data);
    } catch {
      // Bỏ qua
    } finally {
      setRefreshing(false);
    }
  }, [shipper]);

  useEffect(() => {
    loadNotifications();
    const unsubFocus = navigation.addListener('focus', () => {
      loadNotifications();
    });
    const unsubOffer = signalrService.onNewOrderOffer(() => loadNotifications());
    const unsubStatus = signalrService.onOrderStatusChanged(() => loadNotifications());
    const unsubShareRecv = signalrService.onReceiveOrderShare(() => loadNotifications());
    const unsubShareAcc = signalrService.onOrderShareAccepted(() => loadNotifications());
    const unsubTransfer = signalrService.onOrderTransferred(() => loadNotifications());
    const unsubFriendReq = signalrService.onFriendRequest(() => loadNotifications());
    const unsubFriendAcc = signalrService.onFriendRequestAccepted(() => loadNotifications());

    return () => {
      unsubFocus();
      unsubOffer();
      unsubStatus();
      unsubShareRecv();
      unsubShareAcc();
      unsubTransfer();
      unsubFriendReq();
      unsubFriendAcc();
    };
  }, [loadNotifications, navigation]);

  const filteredNotifications = useMemo(
    () => notifications.filter((n) => matchesFilter(n.type, activeFilter)),
    [notifications, activeFilter]
  );

  const handlePressItem = async (item: ShipperNotificationItem) => {
    if (!item.isRead) {
      try {
        await shipperFeaturesApi.markNotificationRead(item.id);
        setNotifications((prev) =>
          prev.map((n) => (n.id === item.id ? { ...n, isRead: true } : n))
        );
      } catch {
        // Bỏ qua
      }
    }

    // Điều hướng đến màn hình tương ứng với loại thông báo
    if (['OrderOffer', 'OrderAccepted', 'OrderCompleted', 'OrderReturned', 'OrderCancelled', 'ShipperCancelled'].includes(item.type)) {
      navigation.navigate('ShipperOrders');
    } else if (['OrderShared', 'OrderTransferred', 'OrderAssignmentFailed'].includes(item.type)) {
      navigation.navigate('OrderShareHistory');
    } else if (['FriendRequest', 'FriendAccepted'].includes(item.type)) {
      navigation.navigate('ShipperFriends');
    } else if (item.type === 'Income') {
      navigation.navigate('ShipperIncome');
    }
  };

  return (
    <View style={styles.container}>
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity style={styles.iconBtn} onPress={() => setDrawerOpen(true)}>
          <Menu size={24} color="#0F172A" />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Thông Báo</Text>
        <TouchableOpacity style={styles.iconBtn} onPress={() => navigation.navigate('OnlineMap')}>
          <ArrowLeft size={22} color="#475569" />
        </TouchableOpacity>
      </View>

      {/* Thanh lọc loại thông báo */}
      <View style={styles.filterBarWrap}>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.filterBarContent}
        >
          {FILTER_TABS.map((tab) => {
            const isActive = activeFilter === tab.key;
            const count =
              tab.key === 'ALL'
                ? notifications.length
                : notifications.filter((n) => matchesFilter(n.type, tab.key)).length;
            return (
              <TouchableOpacity
                key={tab.key}
                style={[styles.filterChip, isActive && styles.filterChipActive]}
                onPress={() => setActiveFilter(tab.key)}
                activeOpacity={0.8}
              >
                <Text style={[styles.filterChipText, isActive && styles.filterChipTextActive]}>
                  {tab.label}
                  {count > 0 ? ` (${count})` : ''}
                </Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>
      </View>

      <FlatList
        data={filteredNotifications}
        keyExtractor={(item) => String(item.id)}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={loadNotifications} />}
        contentContainerStyle={{ padding: 14, gap: 10, flexGrow: 1 }}
        renderItem={({ item }) => {
          const meta = getTypeMeta(item.type);
          return (
            <TouchableOpacity
              style={[styles.itemCard, !item.isRead && styles.unreadCard]}
              onPress={() => handlePressItem(item)}
              activeOpacity={0.8}
            >
              <View style={[styles.iconBox, { backgroundColor: meta.bg }]}>{meta.icon}</View>
              <View style={{ flex: 1 }}>
                <View style={styles.itemTopRow}>
                  <Text
                    style={[styles.itemTitle, !item.isRead && { fontWeight: '900' }]}
                    numberOfLines={1}
                  >
                    {item.title}
                  </Text>
                  <View style={styles.itemRightMeta}>
                    <View style={[styles.typeBadge, { backgroundColor: meta.bg }]}>
                      <Text style={[styles.typeBadgeText, { color: meta.color }]}>
                        {meta.label}
                      </Text>
                    </View>
                    {!item.isRead && <View style={styles.unreadDot} />}
                  </View>
                </View>
                <Text style={styles.itemContent}>{item.content}</Text>
                <Text style={styles.itemTime}>
                  {new Date(item.createdAt).toLocaleString('vi-VN')}
                </Text>
              </View>
            </TouchableOpacity>
          );
        }}
        ListEmptyComponent={
          <View style={styles.emptyBox}>
            <Bell size={48} color="#94A3B8" />
            <Text style={styles.emptyTitle}>Chưa có thông báo nào</Text>
            <Text style={styles.emptySub}>
              Các thông báo về đơn hàng mới, nhận đơn, hoàn thành đơn, chia sẻ đơn và lời mời kết
              bạn sẽ hiển thị tại đây.
            </Text>
          </View>
        }
      />

      <ShipperDrawerModal
        visible={drawerOpen}
        onClose={() => setDrawerOpen(false)}
        navigation={navigation}
        currentRoute="Notification"
      />
    </View>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#F8FAFC' },
  header: {
    height: 56,
    backgroundColor: '#FFFFFF',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 14,
    borderBottomWidth: 1,
    borderBottomColor: '#E2E8F0',
    marginTop: 40,
  },
  iconBtn: { padding: 6 },
  headerTitle: { fontSize: 17, fontWeight: '800', color: '#0F172A' },
  filterBarWrap: {
    backgroundColor: '#FFFFFF',
    borderBottomWidth: 1,
    borderBottomColor: '#E2E8F0',
  },
  filterBarContent: {
    paddingHorizontal: 12,
    paddingVertical: 10,
    gap: 8,
    alignItems: 'center',
  },
  filterChip: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 999,
    backgroundColor: '#F1F5F9',
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  filterChipActive: {
    backgroundColor: '#0F766E',
    borderColor: '#0F766E',
  },
  filterChipText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#475569',
  },
  filterChipTextActive: {
    color: '#FFFFFF',
  },
  itemCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    padding: 14,
    flexDirection: 'row',
    gap: 12,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  unreadCard: {
    backgroundColor: '#F0FDFA',
    borderColor: '#99F6E4',
  },
  iconBox: {
    width: 38,
    height: 38,
    borderRadius: 19,
    alignItems: 'center',
    justifyContent: 'center',
  },
  itemTopRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 8,
  },
  itemRightMeta: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  typeBadge: {
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 999,
  },
  typeBadgeText: {
    fontSize: 10,
    fontWeight: '800',
  },
  itemTitle: { fontSize: 14, fontWeight: '700', color: '#0F172A', flex: 1 },
  itemContent: { fontSize: 13, color: '#475569', marginTop: 4, lineHeight: 18 },
  itemTime: { fontSize: 11, color: '#94A3B8', marginTop: 6 },
  unreadDot: { width: 8, height: 8, borderRadius: 4, backgroundColor: '#0F766E' },
  emptyBox: { alignItems: 'center', marginTop: 60, paddingHorizontal: 20 },
  emptyTitle: { fontSize: 16, fontWeight: '800', color: '#475569', marginTop: 12 },
  emptySub: { fontSize: 13, color: '#94A3B8', textAlign: 'center', marginTop: 6 },
});
