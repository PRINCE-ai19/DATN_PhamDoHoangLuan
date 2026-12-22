import apiClient from './apiClient';
import {
  ApiResponse,
  OrderResponseDto,
  OrderReviewDto,
  PagedResult,
  UpdateOrderStatusDto,
} from '../types';
import { ChatMessageDto } from './signalrService';

export const orderService = {
  getOrdersByShipper: async (
    shipperId: number,
    status?: string
  ): Promise<OrderResponseDto[]> => {
    const params: Record<string, any> = {
      shipperId,
      pageIndex: 1,
      pageSize: 50,
    };
    if (status && status !== 'ALL') {
      params.status = status;
    }

    const response = await apiClient.get<ApiResponse<PagedResult<OrderResponseDto>>>(
      '/orders',
      { params }
    );
    return response.data.data.items || [];
  },

  getOrderById: async (orderId: number): Promise<OrderResponseDto> => {
    const response = await apiClient.get<ApiResponse<OrderResponseDto>>(
      `/orders/${orderId}`
    );
    return response.data.data;
  },

  updateOrderStatus: async (
    orderId: number,
    payload: UpdateOrderStatusDto
  ): Promise<OrderResponseDto> => {
    const response = await apiClient.put<ApiResponse<OrderResponseDto>>(
      `/orders/${orderId}/status`,
      payload
    );
    return response.data.data;
  },

  acceptOrder: async (orderId: number, shipperId: number): Promise<void> => {
    await apiClient.post(`/orders/${orderId}/accept`, { shipperId });
  },

  rejectOrder: async (orderId: number, shipperId: number): Promise<void> => {
    await apiClient.post(`/orders/${orderId}/reject`, { shipperId });
  },

  cancelOrderByShipper: async (
    orderId: number,
    shipperId: number,
    reason?: string
  ): Promise<void> => {
    await apiClient.post(`/orders/${orderId}/shipper-cancel`, { shipperId, reason });
  },

  completeOrder: async (orderId: number, shipperId: number): Promise<void> => {
    await apiClient.post(`/orders/${orderId}/complete`, { shipperId });
  },

  getMessages: async (orderId: number): Promise<ChatMessageDto[]> => {
    const response = await apiClient.get<ApiResponse<ChatMessageDto[]>>(
      `/orders/${orderId}/messages`
    );
    return response.data.data || [];
  },

  sendMessage: async (
    orderId: number,
    senderUserId: number,
    content: string
  ): Promise<ChatMessageDto> => {
    const response = await apiClient.post<ApiResponse<ChatMessageDto>>(
      `/orders/${orderId}/messages`,
      { senderUserId, receiverUserId: 0, content }
    );
    return response.data.data;
  },

  getOrderReview: async (orderId: number): Promise<OrderReviewDto | null> => {
    const response = await apiClient.get<ApiResponse<OrderReviewDto | null>>(
      `/orders/${orderId}/review`
    );
    return response.data.data ?? null;
  },
};
