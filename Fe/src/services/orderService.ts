import apiClient from './apiClient';
import type { ApiResponse, CreateOrderRequest, OrderFilter, OrderResponse, OrderReviewAdmin, PagedResult, SuggestShippersResult } from '../types';


export const orderService = {
  //  Lấy danh sách đơn hàng có phân trang & lọc theo trạng thái (GET /api/orders)
  getOrders: async (filter: OrderFilter): Promise<ApiResponse<PagedResult<OrderResponse>>> => {
    const response = await apiClient.get<ApiResponse<PagedResult<OrderResponse>>>('/orders', {
      params: filter,
    });
    return response.data;
  },
  //  Xem chi tiết 1 đơn hàng kèm lịch sử OrderLogs (GET /api/orders/{id})
  getOrderById: async (id: number): Promise<ApiResponse<OrderResponse>> => {
    const response = await apiClient.get<ApiResponse<OrderResponse>>(`/orders/${id}`);
    return response.data;
  },
   //  Tạo đơn hàng mới (POST /api/orders)
  createOrder: async (payload: CreateOrderRequest): Promise<ApiResponse<OrderResponse>> => {
    const response = await apiClient.post<ApiResponse<OrderResponse>>('/orders', payload);
    return response.data;
  },

  // Cập nhật trạng thái đơn hàng (PUT /api/orders/{id}/status)
  updateOrderStatus: async (id: number, payload: { status: string; updatedByUserId: number; notes?: string }): Promise<ApiResponse<OrderResponse>> => {
    const response = await apiClient.put<ApiResponse<OrderResponse>>(`/orders/${id}/status`, payload);
    return response.data;
  },
 
  //  THUẬT TOÁN WEIGHTED SCORING: Gợi ý & chấm điểm các Shipper cho đơn hàng (POST /api/orders/{id}/suggest-shippers)
  suggestShippers: async (orderId: number): Promise<ApiResponse<SuggestShippersResult>> => {
    const response = await apiClient.post<ApiResponse<SuggestShippersResult>>(
      `/orders/${orderId}/suggest-shippers`
    );
    return response.data;
  },
   //  Phân công đơn hàng cho Shipper được chọn hoặc Top 1 đề xuất (POST /api/orders/{id}/assign-suggested)
  assignSuggestedShipper: async (orderId: number, shipperId?: number, updatedByUserId?: number
  ): Promise<ApiResponse<{ order: OrderResponse; scoringSummary: SuggestShippersResult }>> => {
    const response = await apiClient.post<
      ApiResponse<{ order: OrderResponse; scoringSummary: SuggestShippersResult }>
    >(`/orders/${orderId}/assign-suggested`, {
      shipperId: shipperId ?? null,
      updatedByUserId: updatedByUserId ?? 1,
    });
    return response.data;
  },

  // Lấy toàn bộ danh sách đánh giá & bình luận đơn hàng (GET /api/orders/reviews)
  getAllReviews: async (): Promise<ApiResponse<OrderReviewAdmin[]>> => {
    const response = await apiClient.get<ApiResponse<OrderReviewAdmin[]>>('/orders/reviews');
    return response.data;
  },
};




