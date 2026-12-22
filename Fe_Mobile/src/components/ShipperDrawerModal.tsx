import React, { useEffect, useState } from 'react';
import {
  View,
  Text,
  Modal,
  TouchableOpacity,
  StyleSheet,
  ScrollView,
  Alert,
  Image,
} from 'react-native';
import {
  Map,
  Package,
  Route,
  Navigation,
  LogOut,
  X,
  User,
  ShieldCheck,
  DollarSign,
  Calendar,
  Users,
  Bell,
} from 'lucide-react-native';
import { useAuth } from '../context/AuthContext';
import { resolveAssetUrl } from '../services/apiClient';
import { orderService } from '../services/orderService';
import { shipperFeaturesApi } from '../services/shipperFeaturesApi';

interface Props {
  visible: boolean;
  onClose: () => void;
  navigation: any;
  currentRoute?: string;
}

export const ShipperDrawerModal: React.FC<Props> = ({
  visible,
  onClose,
  navigation,
  currentRoute = 'OnlineMap',
}) => {
  const { shipper, user, logout } = useAuth();
  const [activeOrdersCount, setActiveOrdersCount] = useState<number>(0);
  const [unreadNotifCount, setUnreadNotifCount] = useState<number>(0);

  useEffect(() => {
    if (!visible || !shipper?.id) return;
    let active = true;

    const loadBadges = async () => {
      const [ordersRes, notifRes] = await Promise.allSettled([
        orderService.getOrdersByShipper(shipper.id),
        shipperFeaturesApi.getNotifications(shipper.id),
      ]);

      if (!active) return;

      if (ordersRes.status === 'fulfilled') {
        const count = (ordersRes.value || []).filter((o) =>
          ['Offered', 'Assigned', 'Accepted', 'PickingUp', 'InTransit'].includes(o.status)
        ).length;
        setActiveOrdersCount(count);
      }

      if (notifRes.status === 'fulfilled') {
        const unread = (notifRes.value || []).filter((n) => !n.isRead).length;
        setUnreadNotifCount(unread);
      }
    };

    loadBadges();
    return () => {
      active = false;
    };
  }, [visible, shipper?.id]);

  const menuItems = [
    {
      id: 'OnlineMap',
      title: 'Bản Đồ Trực Tuyến',
      desc: 'Bản đồ GPS & chỉ đường OSRM',
      icon: Map,
      color: '#0284C7',
    },
    {
      id: 'ShipperOrders',
      title: 'Quản Lý Đơn Hàng',
      desc: 'Đơn đang giao & đã giao',
      icon: Package,
      color: '#16A34A',
    },
    {
      id: 'ShipperIncome',
      title: 'Thống Kê Thu Nhập',
      desc: 'Số dư ví & đối soát COD',
      icon: DollarSign,
      color: '#0F766E',
    },
    {
      id: 'TripHistory',
      title: 'Lịch Sử Chuyến Đi',
      desc: 'Chi tiết các cuốc xe theo ngày',
      icon: Calendar,
      color: '#059669',
    },
    {
      id: 'ShipperFriends',
      title: 'Bạn Bè & Chia Sẻ Đơn',
      desc: 'Kết bạn Shipper & lịch sử chia sẻ',
      icon: Users,
      color: '#D97706',
    },
    {
      id: 'Notification',
      title: 'Thông Báo Hệ Thống',
      desc: 'Đơn mới, tiền thưởng, chia sẻ',
      icon: Bell,
      color: '#EA580C',
    },
    {
      id: 'GreedyRoute',
      title: 'Tối Ưu Tuyến Đường',
      desc: 'Thuật toán Greedy điểm gần nhất',
      icon: Route,
      color: '#2563EB',
    },
    {
      id: 'ShipperProfile',
      title: 'Hồ Sơ & Đổi Mật Khẩu',
      desc: 'Thông tin tài xế & phương tiện',
      icon: User,
      color: '#475569',
    },
    {
      id: 'GpsSimulator',
      title: 'Mô Phỏng GPS Lộ Trình',
      desc: 'Chạy giả lập GPS gửi Web Admin',
      icon: Navigation,
      color: '#8B5CF6',
    },
  ];

  const handleNavigate = (routeId: string) => {
    onClose();
    if (routeId !== currentRoute) {
      navigation.navigate(routeId);
    }
  };

  const handleLogoutPress = () => {
    onClose();
    Alert.alert('Đăng xuất', 'Bạn có chắc chắn muốn đăng xuất tài khoản Shipper?', [
      { text: 'Hủy', style: 'cancel' },
      {
        text: 'Đăng xuất',
        style: 'destructive',
        onPress: logout,
      },
    ]);
  };

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={onClose}
    >
      <View style={styles.overlay}>
        {/* Nền mờ bấm ra ngoài để đóng */}
        <TouchableOpacity
          style={styles.backdrop}
          activeOpacity={1}
          onPress={onClose}
        />

        {/* Panel Drawer trượt từ bên trái */}
        <View style={styles.drawerContainer}>
          {/* Header Thông tin Shipper */}
          <TouchableOpacity
            style={styles.drawerHeader}
            activeOpacity={0.9}
            onPress={() => handleNavigate('ShipperProfile')}
          >
            <View style={styles.profileRow}>
              <View style={styles.avatarCircle}>
                {resolveAssetUrl(shipper?.avatarUrl) ? (
                  <Image
                    source={{ uri: resolveAssetUrl(shipper?.avatarUrl) }}
                    style={styles.avatarImg}
                  />
                ) : (
                  <User size={26} color="#FFFFFF" />
                )}
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.shipperName} numberOfLines={1}>
                  {shipper?.fullName || user?.fullName || 'Tài xế Shipper'}
                </Text>
                <View style={styles.plateRow}>
                  <ShieldCheck size={14} color="#38BDF8" />
                  <Text style={styles.licensePlate}>
                    {shipper?.licensePlate || 'Tài xế giao hàng'}
                  </Text>
                </View>
              </View>
              <TouchableOpacity onPress={onClose} style={styles.closeBtn}>
                <X size={20} color="#94A3B8" />
              </TouchableOpacity>
            </View>

            <View style={styles.statusBadge}>
              <View
                style={[
                  styles.statusDot,
                  { backgroundColor: shipper?.isOnline ? '#22C55E' : '#94A3B8' },
                ]}
              />
              <Text style={styles.statusText}>
                {shipper?.isOnline ? 'Đang hoạt động (Online)' : 'Đang tạm nghỉ (Offline)'}
              </Text>
            </View>
          </TouchableOpacity>

          {/* Danh sách các mục điều hướng */}
          <ScrollView
            style={styles.menuList}
            contentContainerStyle={{ paddingVertical: 10, paddingHorizontal: 10 }}
          >
            <Text style={styles.menuSectionTitle}>CHỨC NĂNG HỆ THỐNG</Text>

            {menuItems.map((item) => {
              const IconComp = item.icon;
              const isActive = currentRoute === item.id;
              const badgeCount =
                item.id === 'ShipperOrders'
                  ? activeOrdersCount
                  : item.id === 'Notification'
                  ? unreadNotifCount
                  : 0;
              const badgeBg = item.id === 'ShipperOrders' ? '#16A34A' : '#EF4444';

              return (
                <TouchableOpacity
                  key={item.id}
                  style={[styles.menuItem, isActive && styles.menuItemActive]}
                  onPress={() => handleNavigate(item.id)}
                  activeOpacity={0.7}
                >
                  <View
                    style={[
                      styles.iconBox,
                      { backgroundColor: isActive ? item.color : '#F1F5F9' },
                    ]}
                  >
                    <IconComp
                      size={18}
                      color={isActive ? '#FFFFFF' : item.color}
                    />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text
                      style={[
                        styles.menuTitle,
                        isActive && { color: item.color, fontWeight: '800' },
                      ]}
                    >
                      {item.title}
                    </Text>
                    <Text style={styles.menuDesc}>{item.desc}</Text>
                  </View>
                  {badgeCount > 0 ? (
                    <View style={[styles.countBadge, { backgroundColor: badgeBg }]}>
                      <Text style={styles.countBadgeText}>
                        {badgeCount > 99 ? '99+' : badgeCount}
                      </Text>
                    </View>
                  ) : (
                    isActive && <View style={[styles.activeDot, { backgroundColor: item.color }]} />
                  )}
                </TouchableOpacity>
              );
            })}
          </ScrollView>

          {/* Dưới cùng: Nút Đăng Xuất */}
          <View style={styles.drawerFooter}>
            <TouchableOpacity
              style={styles.logoutBtn}
              onPress={handleLogoutPress}
              activeOpacity={0.8}
            >
              <LogOut size={18} color="#EF4444" />
              <Text style={styles.logoutText}>Đăng xuất tài khoản</Text>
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
    flexDirection: 'row',
    backgroundColor: 'rgba(15, 23, 42, 0.45)',
  },
  backdrop: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
  },
  drawerContainer: {
    width: '82%',
    maxWidth: 330,
    height: '100%',
    backgroundColor: '#FFFFFF',
    elevation: 20,
    shadowColor: '#000000',
    shadowOffset: { width: 4, height: 0 },
    shadowOpacity: 0.25,
    shadowRadius: 10,
    zIndex: 10,
  },
  drawerHeader: {
    paddingTop: 48,
    paddingBottom: 14,
    paddingHorizontal: 16,
    backgroundColor: '#0F172A',
  },
  profileRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  avatarCircle: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: '#0F766E',
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  avatarImg: {
    width: '100%',
    height: '100%',
  },
  shipperName: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '800',
  },
  plateRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    marginTop: 2,
  },
  licensePlate: {
    color: '#94A3B8',
    fontSize: 12,
    fontWeight: '600',
  },
  closeBtn: {
    padding: 6,
  },
  statusBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: 'rgba(255, 255, 255, 0.08)',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 14,
    alignSelf: 'flex-start',
    marginTop: 10,
  },
  statusDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  statusText: {
    color: '#E2E8F0',
    fontSize: 11,
    fontWeight: '600',
  },
  menuList: {
    flex: 1,
  },
  menuSectionTitle: {
    fontSize: 11,
    fontWeight: '800',
    color: '#94A3B8',
    letterSpacing: 0.6,
    marginBottom: 6,
    marginLeft: 6,
    marginTop: 4,
  },
  menuItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingVertical: 10,
    paddingHorizontal: 10,
    borderRadius: 12,
    marginBottom: 2,
  },
  menuItemActive: {
    backgroundColor: '#F0FDFA',
  },
  iconBox: {
    width: 34,
    height: 34,
    borderRadius: 9,
    alignItems: 'center',
    justifyContent: 'center',
  },
  menuTitle: {
    fontSize: 13,
    fontWeight: '700',
    color: '#1E293B',
  },
  menuDesc: {
    fontSize: 11,
    color: '#64748B',
    marginTop: 1,
  },
  activeDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
  },
  countBadge: {
    minWidth: 22,
    height: 22,
    borderRadius: 11,
    paddingHorizontal: 6,
    alignItems: 'center',
    justifyContent: 'center',
  },
  countBadgeText: {
    color: '#FFFFFF',
    fontSize: 11,
    fontWeight: '800',
  },
  drawerFooter: {
    padding: 14,
    borderTopWidth: 1,
    borderTopColor: '#F1F5F9',
  },
  logoutBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 11,
    backgroundColor: '#FEF2F2',
    borderRadius: 12,
  },
  logoutText: {
    color: '#EF4444',
    fontSize: 13,
    fontWeight: '700',
  },
});
