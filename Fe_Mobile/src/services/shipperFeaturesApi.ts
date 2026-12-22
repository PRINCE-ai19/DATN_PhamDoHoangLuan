import AsyncStorage from '@react-native-async-storage/async-storage';
import { Platform } from 'react-native';
import apiClient, { API_URL } from './apiClient';

export interface RegisterShipperPayload {
  username: string;
  password: string;
  fullName: string;
  phone: string;
  email?: string;
  avatarUrl?: string;
  vehicleType: string;
  licensePlate: string;
}

export interface ShipperProfileDetail {
  shipperId: number;
  userId: number;
  username: string;
  fullName: string;
  phone: string;
  email?: string;
  avatarUrl?: string;
  vehicleType: string;
  licensePlate: string;
  rating: number;
  isOnline: boolean;
  isAvailable: boolean;
  totalCompletedOrders: number;
  totalEarnings: number;
}

export interface ShipperIncomeSummary {
  todayEarnings: number;
  todayTrips: number;
  todayDistanceKm: number;
  weekEarnings: number;
  weekTrips: number;
  monthEarnings: number;
  monthTrips: number;
  walletBalance: number;
  totalCodHolding: number;
}

export interface ShipperIncomeHistoryItem {
  id: number;
  orderId: number;
  orderCode: string;
  packageName: string;
  pickupAddress: string;
  deliveryAddress: string;
  deliveryFeeEarning: number;
  codCollected: number;
  totalEarned: number;
  distanceKm: number;
  createdAt: string;
}

export interface ShipperNotificationItem {
  id: number;
  shipperId: number;
  title: string;
  content: string;
  type: string;
  referenceId?: number;
  isRead: boolean;
  createdAt: string;
}

export const shipperFeaturesApi = {
  // 1. Tài khoản & Hồ sơ cá nhân
  registerShipper: async (payload: RegisterShipperPayload) => {
    const res = await apiClient.post('/ShipperFeatures/register', payload);
    return res.data;
  },

  getProfileDetail: async (shipperId: number): Promise<ShipperProfileDetail> => {
    const res = await apiClient.get<ShipperProfileDetail>(`/ShipperFeatures/${shipperId}/profile`);
    return res.data;
  },

  updateProfile: async (shipperId: number, payload: { fullName: string; phone: string; licensePlate: string; vehicleType: string; avatarUrl?: string }) => {
    const res = await apiClient.put(`/ShipperFeatures/${shipperId}/profile`, payload);
    return res.data;
  },

  uploadAvatar: async (
    shipperId: number,
    asset: { uri: string; fileName?: string | null; mimeType?: string | null }
  ): Promise<{ message: string; avatarUrl: string }> => {
    const formData = new FormData();
    const mimeType = asset.mimeType || 'image/jpeg';
    const ext = mimeType.includes('png') ? 'png' : mimeType.includes('webp') ? 'webp' : 'jpg';
    const fileName = asset.fileName || `avatar_${shipperId}_${Date.now()}.${ext}`;

    if (Platform.OS === 'web') {
      const response = await fetch(asset.uri);
      const blob = await response.blob();
      formData.append('file', blob, fileName);
    } else {
      formData.append('file', {
        uri: asset.uri,
        name: fileName,
        type: mimeType,
      } as any);
    }

    const token = await AsyncStorage.getItem('shipper_token');
    const headers: Record<string, string> = {};
    if (token) headers.Authorization = `Bearer ${token}`;

    const res = await fetch(`${API_URL}/ShipperFeatures/${shipperId}/avatar`, {
      method: 'POST',
      headers,
      body: formData,
    });

    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      throw new Error(data?.message || 'Không thể tải ảnh đại diện lên máy chủ!');
    }
    return data;
  },

  changePassword: async (shipperId: number, payload: { oldPassword: string; newPassword: string }) => {
    const res = await apiClient.put(`/ShipperFeatures/${shipperId}/change-password`, payload);
    return res.data;
  },

  // 2. Thống kê thu nhập & Lịch sử cuốc xe
  getIncomeSummary: async (shipperId: number): Promise<ShipperIncomeSummary> => {
    const res = await apiClient.get<ShipperIncomeSummary>(`/ShipperFeatures/${shipperId}/incomes/summary`);
    return res.data;
  },

  getIncomeHistory: async (shipperId: number, fromDate?: string, toDate?: string): Promise<ShipperIncomeHistoryItem[]> => {
    const res = await apiClient.get<ShipperIncomeHistoryItem[]>(`/ShipperFeatures/${shipperId}/incomes/history`, {
      params: { fromDate, toDate }
    });
    return res.data;
  },

  // 5. Thông báo hệ thống
  getNotifications: async (shipperId: number): Promise<ShipperNotificationItem[]> => {
    const res = await apiClient.get<ShipperNotificationItem[]>(`/ShipperFeatures/${shipperId}/notifications`);
    return res.data;
  },

  markNotificationRead: async (notificationId: number) => {
    const res = await apiClient.put(`/ShipperFeatures/notifications/${notificationId}/read`);
    return res.data;
  }
};
