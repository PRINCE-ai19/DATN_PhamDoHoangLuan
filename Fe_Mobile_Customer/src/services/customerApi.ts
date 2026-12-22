import AsyncStorage from '@react-native-async-storage/async-storage';
import { Platform } from 'react-native';
import apiClient, { API_URL } from './apiClient';
import {
  ApiResponse,
  AuthUser,
  ChatMessage,
  CustomerNotification,
  CustomerProfile,
  OrderItem,
  OrderReview,
  PagedResult,
  ShipperDetail,
  SuggestShippersResult,
} from '../types';

export const customerApi = {
  login: async (username: string, password: string): Promise<AuthUser> => {
    const res = await apiClient.post<ApiResponse<AuthUser>>('/auth/login', {
      username,
      password,
    });
    return res.data.data;
  },

  registerCustomer: async (payload: {
    username: string;
    password: string;
    fullName: string;
    phoneNumber: string;
    email?: string;
    defaultAddress?: string;
  }): Promise<CustomerProfile> => {
    const res = await apiClient.post<ApiResponse<CustomerProfile>>(
      '/customers/register',
      payload
    );
    return res.data.data;
  },

  getCustomerProfileByUserId: async (userId: number): Promise<CustomerProfile> => {
    const res = await apiClient.get<ApiResponse<PagedResult<CustomerProfile>>>('/customers', {
      params: { pageIndex: 1, pageSize: 50 },
    });
    const list = res.data.data?.items || [];
    const found = list.find((c) => c.userId === userId) || list[0];
    if (!found) {
      return { id: 1, userId, fullName: 'Khách hàng', phoneNumber: '' };
    }
    return found;
  },

  calculateDeliveryFee: async (payload: {
    pickupLatitude: number;
    pickupLongitude: number;
    deliveryLatitude: number;
    deliveryLongitude: number;
  }): Promise<{
    distanceKm: number;
    baseFee: number;
    pricePerKm: number;
    deliveryFee: number;
    distanceCalculationMethod: string;
  }> => {
    const res = await apiClient.post('/orders/calculate-delivery-fee', payload);
    return res.data?.data ?? res.data;
  },

  createOrder: async (payload: {
    customerId: number;
    senderName: string;
    senderPhone: string;
    pickupAddress: string;
    pickupLat: number;
    pickupLng: number;
    receiverName: string;
    receiverPhone: string;
    deliveryAddress: string;
    deliveryLat: number;
    deliveryLng: number;
    packageName: string;
    weightKg: number;
    codAmount: number;
    shippingFee: number;
    estimatedDistanceKm?: number;
  }): Promise<OrderItem> => {
    const res = await apiClient.post<ApiResponse<OrderItem>>('/orders', payload);
    return res.data.data;
  },

  suggestShippers: async (orderId: number): Promise<SuggestShippersResult> => {
    const res = await apiClient.post<ApiResponse<SuggestShippersResult>>(
      `/orders/${orderId}/suggest-shippers`
    );
    return res.data.data;
  },

  requestShipper: async (orderId: number, shipperId: number): Promise<void> => {
    await apiClient.post(`/orders/${orderId}/request-shipper`, { shipperId });
  },

  cancelOrderByCustomer: async (
    orderId: number,
    customerId: number,
    reason?: string
  ): Promise<void> => {
    await apiClient.post(`/orders/${orderId}/customer-cancel`, { customerId, reason });
  },

  deleteOrder: async (orderId: number, customerId: number): Promise<void> => {
    await apiClient.delete(`/orders/${orderId}`, { params: { customerId } });
  },

  getMyOrders: async (customerId: number): Promise<OrderItem[]> => {
    const res = await apiClient.get<ApiResponse<PagedResult<OrderItem>>>('/orders', {
      params: { customerId, pageIndex: 1, pageSize: 50 },
    });
    return res.data.data?.items || [];
  },

  getOrderById: async (orderId: number): Promise<OrderItem> => {
    const res = await apiClient.get<ApiResponse<OrderItem>>(`/orders/${orderId}`);
    return res.data.data;
  },

  getMessages: async (orderId: number): Promise<ChatMessage[]> => {
    const res = await apiClient.get<ApiResponse<ChatMessage[]>>(`/orders/${orderId}/messages`);
    return res.data.data || [];
  },

  sendMessage: async (orderId: number, senderUserId: number, content: string): Promise<ChatMessage> => {
    const res = await apiClient.post<ApiResponse<ChatMessage>>(`/orders/${orderId}/messages`, {
      senderUserId,
      receiverUserId: 0,
      content,
    });
    return res.data.data;
  },

  submitReview: async (orderId: number, rating: number, comment: string): Promise<OrderReview> => {
    const res = await apiClient.post<ApiResponse<OrderReview>>(`/orders/${orderId}/review`, {
      rating,
      comment,
    });
    return res.data.data;
  },

  getOrderReview: async (orderId: number): Promise<OrderReview | null> => {
    const res = await apiClient.get<ApiResponse<OrderReview | null>>(`/orders/${orderId}/review`);
    return res.data.data ?? null;
  },

  getCustomerById: async (customerId: number): Promise<CustomerProfile> => {
    const res = await apiClient.get<ApiResponse<CustomerProfile>>(`/customers/${customerId}`);
    return res.data.data;
  },

  updateCustomerProfile: async (
    customerId: number,
    payload: {
      fullName: string;
      phoneNumber: string;
      email?: string;
      defaultAddress?: string;
      defaultLatitude?: number | null;
      defaultLongitude?: number | null;
    }
  ): Promise<CustomerProfile> => {
    const res = await apiClient.put<ApiResponse<CustomerProfile>>(
      `/customers/${customerId}`,
      payload
    );
    return res.data.data;
  },

  uploadAvatar: async (
    customerId: number,
    asset: { uri: string; fileName?: string | null; mimeType?: string | null }
  ): Promise<{ message: string; avatarUrl: string }> => {
    const formData = new FormData();
    const mimeType = asset.mimeType || 'image/jpeg';
    const ext = mimeType.includes('png') ? 'png' : mimeType.includes('webp') ? 'webp' : 'jpg';
    const fileName = asset.fileName || `customer_${customerId}_${Date.now()}.${ext}`;
    const token = await AsyncStorage.getItem('customer_token');

    if (Platform.OS === 'web') {
      const response = await fetch(asset.uri);
      const blob = await response.blob();
      formData.append('file', blob, fileName);

      const headers: Record<string, string> = {};
      if (token) headers.Authorization = `Bearer ${token}`;

      const res = await fetch(`${API_URL}/customers/${customerId}/avatar`, {
        method: 'POST',
        headers,
        body: formData,
      });

      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data?.message || 'Không thể tải ảnh đại diện lên máy chủ!');
      }
      return {
        message: data?.message || 'Cập nhật ảnh đại diện thành công!',
        avatarUrl: data?.avatarUrl || data?.data?.avatarUrl,
      };
    }

    // Native (Android/iOS): Dùng XMLHttpRequest để tránh lỗi "Unsupported FormDataPart implementation" của expo/fetch
    formData.append('file', {
      uri: asset.uri,
      name: fileName,
      type: mimeType,
    } as any);

    return new Promise((resolve, reject) => {
      const xhr = new XMLHttpRequest();
      xhr.open('POST', `${API_URL}/customers/${customerId}/avatar`);
      if (token) {
        xhr.setRequestHeader('Authorization', `Bearer ${token}`);
      }
      xhr.onload = () => {
        let data: any = {};
        try {
          data = JSON.parse(xhr.responseText || '{}');
        } catch {}

        if (xhr.status >= 200 && xhr.status < 300) {
          resolve({
            message: data?.message || 'Cập nhật ảnh đại diện thành công!',
            avatarUrl: data?.avatarUrl || data?.data?.avatarUrl,
          });
        } else {
          reject(new Error(data?.message || `Tải ảnh thất bại (HTTP ${xhr.status}).`));
        }
      };
      xhr.onerror = () => {
        reject(new Error('Lỗi kết nối mạng khi tải ảnh đại diện lên máy chủ!'));
      };
      xhr.send(formData);
    });
  },

  changePassword: async (
    customerId: number,
    oldPassword: string,
    newPassword: string
  ): Promise<void> => {
    await apiClient.put(`/customers/${customerId}/change-password`, {
      oldPassword,
      newPassword,
    });
  },

  getShipperById: async (shipperId: number): Promise<ShipperDetail | null> => {
    try {
      const res = await apiClient.get<ApiResponse<ShipperDetail>>(`/shippers/${shipperId}`);
      return res.data.data ?? null;
    } catch {
      return null;
    }
  },

  getNotifications: async (
    customerId: number,
    limit = 50
  ): Promise<{ items: CustomerNotification[]; unreadCount: number }> => {
    const res = await apiClient.get<{
      success: boolean;
      unreadCount: number;
      data: CustomerNotification[];
    }>(`/customers/${customerId}/notifications`, {
      params: { limit },
    });
    return {
      items: res.data.data || [],
      unreadCount: res.data.unreadCount ?? 0,
    };
  },

  getUnreadNotificationCount: async (customerId: number): Promise<number> => {
    const res = await apiClient.get<{ success: boolean; unreadCount: number }>(
      `/customers/${customerId}/notifications/unread-count`
    );
    return res.data.unreadCount ?? 0;
  },

  markNotificationAsRead: async (customerId: number, notificationId: number): Promise<void> => {
    await apiClient.put(`/customers/${customerId}/notifications/${notificationId}/read`);
  },

  markAllNotificationsAsRead: async (customerId: number): Promise<void> => {
    await apiClient.put(`/customers/${customerId}/notifications/read-all`);
  },
};
