import React, { useEffect, useRef, useState } from 'react';
import { View, ActivityIndicator, Alert } from 'react-native';
import {
  NavigationContainer,
  createNavigationContainerRef,
} from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';

import { useAuth } from '../context/AuthContext';
import { LoginScreen } from '../screens/LoginScreen';
import { RegisterScreen } from '../screens/RegisterScreen';
import { CustomerOrdersScreen } from '../screens/CustomerOrdersScreen';
import { CreateOrderScreen } from '../screens/CreateOrderScreen';
import { SuggestedShippersScreen } from '../screens/SuggestedShippersScreen';
import { OrderTrackingScreen } from '../screens/OrderTrackingScreen';
import { OrderChatScreen } from '../screens/OrderChatScreen';
import { DeliveredOrderDetailScreen } from '../screens/DeliveredOrderDetailScreen';
import { CustomerProfileScreen } from '../screens/CustomerProfileScreen';
import { CustomerNotificationsScreen } from '../screens/CustomerNotificationsScreen';
import { OrderReviewModal } from '../components/OrderReviewModal';
import { NotificationBanner } from '../components/NotificationBanner';
import { customerApi } from '../services/customerApi';
import { customerSignalR } from '../services/signalrService';
import { CustomerNotification, OrderCompletedNotification } from '../types';

const Stack = createNativeStackNavigator();
const navigationRef = createNavigationContainerRef<any>();

export const AppNavigator: React.FC = () => {
  const { user, customer, isLoading } = useAuth();
  const [completedAlert, setCompletedAlert] = useState<OrderCompletedNotification | null>(null);
  const [bannerNotification, setBannerNotification] = useState<CustomerNotification | null>(null);
  const handledCompletedOrderIdsRef = useRef<Set<number>>(new Set());

  useEffect(() => {
    if (!customer) return;
    customerSignalR.joinCustomerGroup(customer.id);

    const unsub = customerSignalR.onOrderCompleted((info) => {
      if (handledCompletedOrderIdsRef.current.has(info.orderId)) {
        return;
      }
      handledCompletedOrderIdsRef.current.add(info.orderId);
      setCompletedAlert(info);
    });

    const unsubStatus = customerSignalR.onStatusChanged((_orderId, newStatus, msg) => {
      if (newStatus === 'ShipperCancelled') {
        const currentRoute = navigationRef.isReady()
          ? navigationRef.getCurrentRoute()?.name
          : undefined;
        // Nếu đang ở OrderTracking thì OrderTrackingScreen đã hiện Alert chi tiết
        if (currentRoute !== 'OrderTracking') {
          Alert.alert(
            'Tài xế đã hủy chuyến',
            msg || 'Tài xế đã hủy chuyến cho đơn hàng của bạn. Vui lòng chọn tài xế khác!'
          );
        }
      }
    });

    const unsubNotification = customerSignalR.onCustomerNotification((notification) => {
      setBannerNotification(notification);
    });

    return () => {
      unsub();
      unsubStatus();
      unsubNotification();
    };
  }, [customer?.id]);

  const handlePressBanner = async (notification: CustomerNotification) => {
    setBannerNotification(null);
    if (customer && !notification.isRead) {
      customerApi.markNotificationAsRead(customer.id, notification.id).catch(() => {});
    }
    if (!navigationRef.isReady()) return;

    if (!notification.orderId) {
      navigationRef.navigate('CustomerNotifications');
      return;
    }

    try {
      const order = await customerApi.getOrderById(notification.orderId);
      if (order.status === 'Pending') {
        navigationRef.navigate('SuggestedShippers', { order });
      } else if (['Delivered', 'Failed', 'Returned', 'Cancelled'].includes(order.status)) {
        navigationRef.navigate('DeliveredOrderDetail', { order });
      } else {
        navigationRef.navigate('OrderTracking', { order });
      }
    } catch {
      navigationRef.navigate('CustomerNotifications');
    }
  };

  const handleCloseReviewModal = () => {
    setCompletedAlert(null);
    if (navigationRef.isReady()) {
      navigationRef.navigate('MainTabs', {
        initialTab: 'DONE',
        refreshAt: Date.now(),
      });
    }
  };

  if (isLoading) {
    return (
      <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center' }}>
        <ActivityIndicator size="large" color="#0D9488" />
      </View>
    );
  }

  return (
    <>
      <NavigationContainer ref={navigationRef}>
        <Stack.Navigator screenOptions={{ headerShown: false }}>
          {user && customer ? (
            <>
              <Stack.Screen name="MainTabs" component={CustomerOrdersScreen} />
              <Stack.Screen name="CreateOrder" component={CreateOrderScreen} />
              <Stack.Screen name="SuggestedShippers" component={SuggestedShippersScreen} />
              <Stack.Screen name="OrderTracking" component={OrderTrackingScreen} />
              <Stack.Screen name="OrderChat" component={OrderChatScreen} />
              <Stack.Screen name="DeliveredOrderDetail" component={DeliveredOrderDetailScreen} />
              <Stack.Screen name="CustomerProfile" component={CustomerProfileScreen} />
              <Stack.Screen name="CustomerNotifications" component={CustomerNotificationsScreen} />
            </>
          ) : (
            <>
              <Stack.Screen name="Login" component={LoginScreen} />
              <Stack.Screen name="Register" component={RegisterScreen} />
            </>
          )}
        </Stack.Navigator>
      </NavigationContainer>

      {/* Banner thông báo đơn hàng Real-time */}
      <NotificationBanner
        notification={bannerNotification}
        onPress={handlePressBanner}
        onDismiss={() => setBannerNotification(null)}
      />

      {/* Thông báo Real-time duy nhất khi đơn hoàn thành & Đánh giá sao */}
      {completedAlert && (
        <OrderReviewModal
          visible={!!completedAlert}
          orderId={completedAlert.orderId}
          orderCode={completedAlert.orderCode}
          shipperName={completedAlert.shipperName}
          onClose={handleCloseReviewModal}
        />
      )}
    </>
  );
};
