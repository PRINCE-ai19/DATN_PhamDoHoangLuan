import React, { useEffect, useRef } from 'react';
import {
  Animated,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import {
  Bell,
  CheckCircle2,
  Clock,
  Package,
  Truck,
  X,
  XCircle,
} from 'lucide-react-native';
import { CustomerNotification } from '../types';

interface Props {
  notification: CustomerNotification | null;
  onPress: (notification: CustomerNotification) => void;
  onDismiss: () => void;
}

const getStatusStyle = (status?: string | null) => {
  switch (status) {
    case 'Delivered':
      return { bg: '#ECFDF5', border: '#10B981', iconColor: '#059669', Icon: CheckCircle2 };
    case 'Returned':
    case 'Cancelled':
    case 'ShipperCancelled':
    case 'Rejected':
    case 'Failed':
      return { bg: '#FEF2F2', border: '#EF4444', iconColor: '#DC2626', Icon: XCircle };
    case 'InTransit':
    case 'PickingUp':
      return { bg: '#F0FDFA', border: '#0D9488', iconColor: '#0D9488', Icon: Truck };
    case 'Accepted':
    case 'Assigned':
      return { bg: '#EFF6FF', border: '#3B82F6', iconColor: '#2563EB', Icon: Package };
    case 'Pending':
      return { bg: '#FFFBEB', border: '#F59E0B', iconColor: '#D97706', Icon: Clock };
    default:
      return { bg: '#F0FDFA', border: '#0D9488', iconColor: '#0D9488', Icon: Bell };
  }
};

export const NotificationBanner: React.FC<Props> = ({
  notification,
  onPress,
  onDismiss,
}) => {
  const translateY = useRef(new Animated.Value(-140)).current;
  const opacity = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (!notification) return;

    translateY.setValue(-140);
    opacity.setValue(0);

    Animated.parallel([
      Animated.spring(translateY, {
        toValue: 0,
        useNativeDriver: true,
        tension: 70,
        friction: 10,
      }),
      Animated.timing(opacity, {
        toValue: 1,
        duration: 200,
        useNativeDriver: true,
      }),
    ]).start();

    const timer = setTimeout(() => {
      Animated.parallel([
        Animated.timing(translateY, {
          toValue: -140,
          duration: 220,
          useNativeDriver: true,
        }),
        Animated.timing(opacity, {
          toValue: 0,
          duration: 200,
          useNativeDriver: true,
        }),
      ]).start(() => onDismiss());
    }, 4500);

    return () => clearTimeout(timer);
  }, [notification?.id]);

  if (!notification) return null;

  const { bg, border, iconColor, Icon } = getStatusStyle(notification.orderStatus);

  return (
    <Animated.View
      style={[
        styles.wrapper,
        {
          transform: [{ translateY }],
          opacity,
        },
      ]}
      pointerEvents="box-none"
    >
      <TouchableOpacity
        activeOpacity={0.92}
        onPress={() => onPress(notification)}
        style={[styles.card, { borderLeftColor: border }]}
      >
        <View style={[styles.iconWrap, { backgroundColor: bg }]}>
          <Icon size={20} color={iconColor} />
        </View>
        <View style={styles.body}>
          <View style={styles.titleRow}>
            <Text style={styles.title} numberOfLines={1}>
              {notification.title}
            </Text>
            {notification.orderCode ? (
              <Text style={styles.code}>#{notification.orderCode}</Text>
            ) : null}
          </View>
          <Text style={styles.content} numberOfLines={2}>
            {notification.content}
          </Text>
          <Text style={styles.hint}>Chạm để xem chi tiết đơn hàng</Text>
        </View>
        <TouchableOpacity
          onPress={onDismiss}
          hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
          style={styles.closeBtn}
        >
          <X size={16} color="#64748B" />
        </TouchableOpacity>
      </TouchableOpacity>
    </Animated.View>
  );
};

const styles = StyleSheet.create({
  wrapper: {
    position: 'absolute',
    top: 46,
    left: 12,
    right: 12,
    zIndex: 9999,
    elevation: 12,
  },
  card: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    padding: 12,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderLeftWidth: 4,
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.14,
    shadowRadius: 12,
    elevation: 8,
    gap: 10,
  },
  iconWrap: {
    width: 38,
    height: 38,
    borderRadius: 19,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 2,
  },
  body: {
    flex: 1,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: 2,
  },
  title: {
    fontSize: 13,
    fontWeight: '800',
    color: '#0F172A',
    flexShrink: 1,
  },
  code: {
    fontSize: 11,
    fontWeight: '700',
    color: '#0D9488',
    backgroundColor: '#CCFBF1',
    paddingHorizontal: 6,
    paddingVertical: 1,
    borderRadius: 6,
  },
  content: {
    fontSize: 12.5,
    color: '#334155',
    lineHeight: 17,
  },
  hint: {
    fontSize: 11,
    color: '#0D9488',
    fontWeight: '600',
    marginTop: 4,
  },
  closeBtn: {
    padding: 2,
  },
});
