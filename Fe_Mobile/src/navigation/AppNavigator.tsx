import React, { useEffect, useState } from 'react';
import { View, ActivityIndicator, Alert } from 'react-native';
import {
  NavigationContainer,
  createNavigationContainerRef,
} from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { Map, Package, Route, Navigation, DollarSign, Calendar, Users, Bell, User } from 'lucide-react-native';

import { useAuth } from '../context/AuthContext';
import { LoginScreen } from '../screens/LoginScreen';
import { RegisterScreen } from '../screens/RegisterScreen';
import { ShipperOnlineMapScreen } from '../screens/ShipperOnlineMapScreen';
import { ShipperOrdersScreen } from '../screens/ShipperOrdersScreen';
import { GreedyRouteScreen } from '../screens/GreedyRouteScreen';
import { GpsSimulatorScreen } from '../screens/GpsSimulatorScreen';
import { ShipperIncomeScreen } from '../screens/ShipperIncomeScreen';
import { TripHistoryScreen } from '../screens/TripHistoryScreen';
import { ShipperFriendsScreen } from '../screens/ShipperFriendsScreen';
import { OrderShareHistoryScreen } from '../screens/OrderShareHistoryScreen';
import { ShipperProfileScreen } from '../screens/ShipperProfileScreen';
import { NotificationScreen } from '../screens/NotificationScreen';
import { OrderChatScreen } from '../screens/OrderChatScreen';
import { EarningDetailScreen } from '../screens/EarningDetailScreen';
import { IncomingOrderModal } from '../components/IncomingOrderModal';
import { IncomingOrderShareModal } from '../components/IncomingOrderShareModal';
import {
  OrderOfferNotificationDto,
  signalrService,
} from '../services/signalrService';
import { orderService } from '../services/orderService';
import { OrderShareItemDto, orderShareApi } from '../services/orderShareApi';
import { shipperFriendApi } from '../services/shipperFriendApi';

const Stack = createNativeStackNavigator();
const Tab = createBottomTabNavigator();
const navigationRef = createNavigationContainerRef<any>();

const ShipperMainTabs = () => {
  return (
    <Tab.Navigator
      screenOptions={{
        headerShown: false,
        tabBarStyle: { display: 'none' },
      }}
    >
      <Tab.Screen
        name="OnlineMap"
        component={ShipperOnlineMapScreen}
        options={{
          tabBarLabel: 'Bản Đồ',
          tabBarIcon: ({ color, size }) => <Map color={color} size={size} />,
        }}
      />
      <Tab.Screen
        name="ShipperOrders"
        component={ShipperOrdersScreen}
        options={{
          tabBarLabel: 'Đơn Hàng',
          tabBarIcon: ({ color, size }) => <Package color={color} size={size} />,
        }}
      />
      <Tab.Screen
        name="GreedyRoute"
        component={GreedyRouteScreen}
        options={{
          tabBarLabel: 'Tối Ưu Greedy',
          tabBarIcon: ({ color, size }) => <Route color={color} size={size} />,
        }}
      />
      <Tab.Screen
        name="GpsSimulator"
        component={GpsSimulatorScreen}
        options={{
          tabBarLabel: 'Mô Phỏng GPS',
          tabBarIcon: ({ color, size }) => <Navigation color={color} size={size} />,
        }}
      />
      <Tab.Screen
        name="ShipperIncome"
        component={ShipperIncomeScreen}
        options={{
          tabBarLabel: 'Thống Kê Thu Nhập',
          tabBarIcon: ({ color, size }) => <DollarSign color={color} size={size} />,
        }}
      />
      <Tab.Screen
        name="TripHistory"
        component={TripHistoryScreen}
        options={{
          tabBarLabel: 'Lịch Sử Chuyến Đi',
          tabBarIcon: ({ color, size }) => <Calendar color={color} size={size} />,
        }}
      />
      <Tab.Screen
        name="ShipperFriends"
        component={ShipperFriendsScreen}
        options={{
          tabBarLabel: 'Bạn Bè & Chia Sẻ Đơn',
          tabBarIcon: ({ color, size }) => <Users color={color} size={size} />,
        }}
      />
      <Tab.Screen
        name="ShipperProfile"
        component={ShipperProfileScreen}
        options={{
          tabBarLabel: 'Hồ Sơ Tài Xế',
          tabBarIcon: ({ color, size }) => <User color={color} size={size} />,
        }}
      />
      <Tab.Screen
        name="Notification"
        component={NotificationScreen}
        options={{
          tabBarLabel: 'Thông Báo',
          tabBarIcon: ({ color, size }) => <Bell color={color} size={size} />,
        }}
      />
    </Tab.Navigator>
  );
};

export const AppNavigator: React.FC = () => {
  const { user, shipper, isLoading } = useAuth();
  const [incomingOffer, setIncomingOffer] = useState<OrderOfferNotificationDto | null>(null);
  const [incomingShare, setIncomingShare] = useState<OrderShareItemDto | null>(null);
  const [shareSubmitting, setShareSubmitting] = useState(false);

  const triggerOfferAlert = (offer: OrderOfferNotificationDto) => {
    setIncomingOffer(offer);
  };

  // Đồng bộ các lời mời chia sẻ còn hiệu lực qua API (khi mở app hoặc reconnect SignalR)
  const syncPendingOrderShares = async () => {
    try {
      const received = await orderShareApi.getReceivedShares();
      const activePending = received.find(
        (s) => s.status === 'Pending' && s.remainingSeconds > 0
      );
      if (activePending) {
        setIncomingShare((prev) =>
          prev && prev.id === activePending.id ? prev : activePending
        );
      }
    } catch {
      // Bỏ qua nếu chưa online
    }
  };

  // Kết nối SignalR vào phòng Shipper_{id} + lắng nghe các sự kiện Real-time
  useEffect(() => {
    if (!shipper) return;
    signalrService.joinShipperGroup(shipper.id);
    syncPendingOrderShares();

    const unsubOffer = signalrService.onNewOrderOffer((offer) => {
      triggerOfferAlert(offer);
    });

    const unsubStatusChanged = signalrService.onOrderStatusChanged((orderId, newStatus, message) => {
      if (newStatus === 'OfferRevoked') {
        setIncomingOffer((prev) => (prev && prev.orderId === orderId ? null : prev));
        return;
      }
      if (newStatus === 'Returned' || newStatus === 'Cancelled') {
        setIncomingOffer((prev) => (prev && prev.orderId === orderId ? null : prev));
        Alert.alert('Đơn hàng đã trả hàng', message || 'Khách hàng đã hủy đơn — trạng thái chuyển sang Đã trả hàng.');
      }
    });

    const unsubReceiveShare = signalrService.onReceiveOrderShare((share) => {
      setIncomingShare(share);
    });

    const unsubShareExpired = signalrService.onOrderShareExpired((share) => {
      setIncomingShare((prev) => (prev && prev.id === share.id ? null : prev));
    });

    const unsubShareRejected = signalrService.onOrderShareRejected(async (share) => {
      if (share.fromShipperId === shipper.id) {
        try {
          const remaining = await shipperFriendApi.getOnlineAvailableFriends(share.orderId);
          if (remaining.length === 0) {
            Alert.alert(
              'Không còn Shipper để chia sẻ',
              `Shipper ${share.toShipperName} đã từ chối đơn ${share.orderCode}. Hiện không còn Shipper nào khả dụng để chia sẻ — bạn chỉ có thể tự mình giao hoặc từ chối đơn hàng.`
            );
            return;
          }
        } catch {
          // Nếu lỗi mạng thì fallback về thông báo chuẩn
        }
        Alert.alert(
          'Bạn bè đã từ chối đơn chia sẻ',
          `Shipper ${share.toShipperName} đã từ chối đơn ${share.orderCode}. Bạn có thể chọn chia sẻ cho bạn bè tiếp theo.`
        );
      }
    });

    const unsubFriendReq = signalrService.onFriendRequest((req) => {
      Alert.alert(
        'Lời mời kết bạn mới',
        `Shipper ${req.fullName} (${req.shipperCode}) đã gửi lời mời kết bạn cho bạn.`
      );
    });

    const unsubFriendAccepted = signalrService.onFriendRequestAccepted((friend) => {
      Alert.alert(
        'Kết bạn thành công',
        `Shipper ${friend.fullName} đã chấp nhận lời mời kết bạn của bạn.`
      );
    });

    const unsubReconnected = signalrService.onReconnected(() => {
      syncPendingOrderShares();
    });

    // Polling fallback mỗi 4 giây cho đơn Offered và lời mời OrderShare nếu SignalR bị gián đoạn
    const interval = setInterval(async () => {
      try {
        const myOrders = await orderService.getOrdersByShipper(shipper.id);
        const offered = myOrders.find((o) => (o.status as string) === 'Offered');
        if (offered && (!incomingOffer || incomingOffer.orderId !== offered.id)) {
          triggerOfferAlert({
            orderId: offered.id,
            orderCode: offered.orderCode,
            customerId: offered.customerId,
            senderName: offered.senderName,
            senderPhone: offered.senderPhone,
            pickupAddress: offered.pickupAddress,
            pickupLat: offered.pickupLat,
            pickupLng: offered.pickupLng,
            receiverName: offered.receiverName,
            receiverPhone: offered.receiverPhone,
            deliveryAddress: offered.deliveryAddress,
            deliveryLat: offered.deliveryLat,
            deliveryLng: offered.deliveryLng,
            packageName: offered.packageName,
            codAmount: offered.codAmount,
            shippingFee: offered.shippingFee,
            estimatedDistanceKm: offered.estimatedDistanceKm,
            createdAt: offered.createdAt,
          });
        } else if (!offered && incomingOffer) {
          // Nếu đơn hàng không còn Offered cho tài xế này nữa (đã gán sang tài xế khác hoặc khách hủy) -> đóng ngay Popup
          setIncomingOffer(null);
        }
        await syncPendingOrderShares();
      } catch {}
    }, 4000);

    return () => {
      unsubOffer();
      unsubStatusChanged();
      unsubReceiveShare();
      unsubShareExpired();
      unsubShareRejected();
      unsubFriendReq();
      unsubFriendAccepted();
      unsubReconnected();
      clearInterval(interval);
    };
  }, [shipper?.id, incomingOffer?.orderId]);

  const handleAcceptOffer = async (offer: OrderOfferNotificationDto) => {
    if (!shipper) return;
    try {
      await orderService.acceptOrder(offer.orderId, shipper.id);
      setIncomingOffer(null);
      if (navigationRef.isReady()) {
        navigationRef.navigate('MainTabs', {
          screen: 'ShipperOrders',
          params: { openOrderId: offer.orderId, refreshTs: Date.now() },
        });
      }
    } catch (err: any) {
      setIncomingOffer(null);
      Alert.alert(
        'Thông báo',
        err?.response?.data?.message || 'Đơn hàng này đã được chuyển sang tài xế khác hoặc không còn khả dụng.'
      );
    }
  };

  const handleRejectOffer = async (offer: OrderOfferNotificationDto) => {
    if (!shipper) return;
    try {
      await orderService.rejectOrder(offer.orderId, shipper.id);
    } finally {
      setIncomingOffer(null);
    }
  };

  const handleAcceptSharedOrder = async (share: OrderShareItemDto) => {
    setShareSubmitting(true);
    try {
      await orderShareApi.acceptOrderShare(share.id);
      setIncomingShare(null);
      if (navigationRef.isReady()) {
        navigationRef.navigate('MainTabs', {
          screen: 'ShipperOrders',
          params: { openOrderId: share.orderId, refreshTs: Date.now() },
        });
      }
    } catch (err: any) {
      setIncomingShare(null);
      Alert.alert(
        'Không thể nhận đơn',
        err?.response?.data?.message || 'Lời mời đã hết hạn hoặc đơn đã có Shipper khác nhận.'
      );
    } finally {
      setShareSubmitting(false);
    }
  };

  const handleRejectSharedOrder = async (share: OrderShareItemDto) => {
    setShareSubmitting(true);
    try {
      await orderShareApi.rejectOrderShare(share.id);
    } catch {
      // Bỏ qua nếu đã hết hạn trước đó
    } finally {
      setShareSubmitting(false);
      setIncomingShare(null);
    }
  };

  const handleShareExpired = (share: OrderShareItemDto) => {
    setIncomingShare((prev) => (prev && prev.id === share.id ? null : prev));
  };

  if (isLoading) {
    return (
      <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center' }}>
        <ActivityIndicator size="large" color="#0284C7" />
      </View>
    );
  }

  return (
    <>
      <NavigationContainer ref={navigationRef}>
        <Stack.Navigator screenOptions={{ headerShown: false }}>
          {user && shipper ? (
            <>
              <Stack.Screen name="MainTabs" component={ShipperMainTabs} />
              <Stack.Screen name="OrderChat" component={OrderChatScreen} />
              <Stack.Screen name="EarningDetail" component={EarningDetailScreen} />
              <Stack.Screen name="OrderShareHistory" component={OrderShareHistoryScreen} />
            </>
          ) : (
            <>
              <Stack.Screen name="Login" component={LoginScreen} />
              <Stack.Screen name="Register" component={RegisterScreen} />
            </>
          )}
        </Stack.Navigator>
      </NavigationContainer>

      {/* Popup thông báo có đơn hàng mới từ hệ thống */}
      <IncomingOrderModal
        offer={incomingOffer}
        onAccept={handleAcceptOffer}
        onReject={handleRejectOffer}
      />

      {/* Popup nhận lời mời chia sẻ đơn hàng từ bạn bè / tự động fallback */}
      <IncomingOrderShareModal
        share={incomingShare}
        submitting={shareSubmitting}
        onAccept={handleAcceptSharedOrder}
        onReject={handleRejectSharedOrder}
        onExpired={handleShareExpired}
      />
    </>
  );
};
