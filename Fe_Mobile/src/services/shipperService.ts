import apiClient from './apiClient';
import {ApiResponse,OptimizeRouteResultDto,PagedResult,ShipperResponseDto,UpdateShipperStatusDto,} from '../types';

export const shipperService = {
  /**
   * Tìm hồ sơ ShipperProfile tương ứng với UserId vừa đăng nhập
   */
  getShipperProfileByUserId: async (userId: number): Promise<ShipperResponseDto | null> => {
    const response = await apiClient.get<ApiResponse<PagedResult<ShipperResponseDto>>>(
      '/shippers',
      { params: { pageIndex: 1, pageSize: 100 } }
    );
    const shippers = response.data.data.items || [];
    const matched = shippers.find((s) => s.userId === userId);
    return matched || null;
  },

  /**
   * Lấy thông tin mới nhất của Shipper theo ShipperId
   */
  getShipperById: async (shipperId: number): Promise<ShipperResponseDto> => {
    const response = await apiClient.get<ApiResponse<ShipperResponseDto>>(
      `/shippers/${shipperId}`
    );
    return response.data.data;
  },

  /**
   * Cập nhật trạng thái làm việc (IsOnline: Trực tuyến, IsAvailable: Sẵn sàng nhận đơn)
   * Liên kết: PUT /api/shippers/{id}/status
   */
  updateStatus: async (
    shipperId: number,
    payload: UpdateShipperStatusDto
  ): Promise<ShipperResponseDto> => {
    const response = await apiClient.put<ApiResponse<ShipperResponseDto>>(
      `/shippers/${shipperId}/status`,
      payload
    );
    return response.data.data;
  },

  /**
   * Kích hoạt Thuật toán Tham lam (Greedy Algorithm) để sắp xếp thứ tự giao hàng tối ưu
   * Liên kết: POST /api/shippers/{shipperId}/optimize-route
   */
  optimizeRoute: async (shipperId: number): Promise<OptimizeRouteResultDto> => {
    const response = await apiClient.post<ApiResponse<OptimizeRouteResultDto>>(
      `/shippers/${shipperId}/optimize-route`
    );
    return response.data.data;
  },
};
