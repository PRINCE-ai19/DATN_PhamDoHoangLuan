import apiClient from './apiClient';
import { ApiEnvelope } from './shipperFriendApi';

export interface OrderShareItemDto {
  id: number;
  orderId: number;
  orderCode: string;
  fromShipperId: number;
  fromShipperCode: string;
  fromShipperName: string;
  toShipperId: number;
  toShipperCode: string;
  toShipperName: string;
  shareType: 'FriendSharing' | 'AutomaticFallback' | string;
  status: 'Pending' | 'Accepted' | 'Rejected' | 'Expired' | 'Cancelled' | string;
  reason?: string | null;
  estimatedDistanceKm: number;
  estimatedShippingFee: number;
  pickupArea: string;
  deliveryArea: string;
  message: string;
  sharedAt: string;
  respondedAt?: string | null;
  expiredAt: string;
  remainingSeconds: number;
}

export interface OrderShareActionResultDto {
  shareId: number;
  orderId: number;
  orderCode: string;
  status: string;
  message: string;
  newShipperId?: number | null;
  newShipperName?: string | null;
  fallbackTriggered: boolean;
  fallbackShare?: OrderShareItemDto | null;
  needsReassignment: boolean;
}

export interface OrderTransferredNotificationDto {
  shareId: number;
  orderId: number;
  orderCode: string;
  previousShipperId: number;
  previousShipperName: string;
  newShipperId: number;
  newShipperName: string;
  assignmentType: string;
  message: string;
  transferredAt: string;
}

export interface OrderAssignmentFailedNotificationDto {
  orderId: number;
  orderCode: string;
  currentShipperId: number;
  currentShipperName: string;
  reason: string;
  needsReassignment: boolean;
  occurredAt: string;
}

export const orderShareApi = {
  createOrderShare: async (payload: {
    orderId: number;
    toShipperId: number;
    reason?: string;
  }): Promise<OrderShareItemDto> => {
    const res = await apiClient.post<ApiEnvelope<OrderShareItemDto>>('/order-shares', payload);
    return res.data.data;
  },

  getReceivedShares: async (): Promise<OrderShareItemDto[]> => {
    const res = await apiClient.get<ApiEnvelope<OrderShareItemDto[]>>('/order-shares/received');
    return res.data.data;
  },

  getSentShares: async (): Promise<OrderShareItemDto[]> => {
    const res = await apiClient.get<ApiEnvelope<OrderShareItemDto[]>>('/order-shares/sent');
    return res.data.data;
  },

  acceptOrderShare: async (shareId: number): Promise<OrderShareActionResultDto> => {
    const res = await apiClient.put<ApiEnvelope<OrderShareActionResultDto>>(`/order-shares/${shareId}/accept`);
    return res.data.data;
  },

  rejectOrderShare: async (shareId: number): Promise<OrderShareActionResultDto> => {
    const res = await apiClient.put<ApiEnvelope<OrderShareActionResultDto>>(`/order-shares/${shareId}/reject`);
    return res.data.data;
  },

  cancelOrderShare: async (shareId: number): Promise<OrderShareActionResultDto> => {
    const res = await apiClient.post<ApiEnvelope<OrderShareActionResultDto>>(`/order-shares/${shareId}/cancel`);
    return res.data.data;
  },
};
