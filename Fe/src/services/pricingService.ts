import apiClient from './apiClient';
import type {
  ApiResponse,
  DeliveryPricingConfig,
  UpdateDeliveryPricingConfigRequest,
} from '../types';

export const pricingService = {
  // Lấy cấu hình phí giao hàng đang áp dụng (GET /api/pricing-configs/active)
  getActiveConfig: async (): Promise<ApiResponse<DeliveryPricingConfig>> => {
    const response = await apiClient.get<ApiResponse<DeliveryPricingConfig>>(
      '/pricing-configs/active'
    );
    return response.data;
  },

  // Cập nhật cấu hình phí giao hàng - chỉ Admin (PUT /api/pricing-configs)
  updatePricingConfig: async (
    payload: UpdateDeliveryPricingConfigRequest
  ): Promise<ApiResponse<DeliveryPricingConfig>> => {
    const response = await apiClient.put<ApiResponse<DeliveryPricingConfig>>(
      '/pricing-configs',
      payload
    );
    return response.data;
  },
};
