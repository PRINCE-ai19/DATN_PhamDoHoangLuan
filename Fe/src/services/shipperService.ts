import apiClient from './apiClient';
import type {
  ApiResponse,
  CreateShipperAdminRequest,
  OptimizeRouteResult,
  PagedResult,
  ShipperResponse,
  UpdateShipperAdminRequest,
} from '../types';

export const shipperService = {
  // Lấy danh sách Shipper (GET /api/shippers)
  getShippers: async (params?: {
    isOnline?: boolean;
    isAvailable?: boolean;
    isActive?: boolean;
    vehicleType?: string;
    searchTerm?: string;
    pageIndex?: number;
    pageSize?: number;
  }): Promise<ApiResponse<PagedResult<ShipperResponse>>> => {
    const response = await apiClient.get<ApiResponse<PagedResult<ShipperResponse>>>('/shippers', {
      params,
    });
    return response.data;
  },

  // Lấy chi tiết Shipper (GET /api/shippers/{id})
  getShipperById: async (id: number): Promise<ApiResponse<ShipperResponse>> => {
    const response = await apiClient.get<ApiResponse<ShipperResponse>>(`/shippers/${id}`);
    return response.data;
  },

  // Admin thêm mới tài xế (POST /api/shippers)
  createShipper: async (
    payload: CreateShipperAdminRequest
  ): Promise<ApiResponse<ShipperResponse>> => {
    const response = await apiClient.post<ApiResponse<ShipperResponse>>('/shippers', payload);
    return response.data;
  },

  // Admin cập nhật thông tin tài xế (PUT /api/shippers/{id})
  updateShipper: async (
    id: number,
    payload: UpdateShipperAdminRequest
  ): Promise<ApiResponse<ShipperResponse>> => {
    const response = await apiClient.put<ApiResponse<ShipperResponse>>(`/shippers/${id}`, payload);
    return response.data;
  },

  // Admin khóa / mở khóa tài khoản tài xế (PUT /api/shippers/{id}/active)
  toggleShipperActive: async (
    id: number,
    isActive: boolean
  ): Promise<ApiResponse<ShipperResponse>> => {
    const response = await apiClient.put<ApiResponse<ShipperResponse>>(
      `/shippers/${id}/active`,
      { isActive }
    );
    return response.data;
  },

  // THUẬT TOÁN GREEDY: Tối ưu thứ tự giao hàng cho Shipper (POST /api/shippers/{shipperId}/optimize-route)
  optimizeRoute: async (shipperId: number): Promise<ApiResponse<OptimizeRouteResult>> => {
    const response = await apiClient.post<ApiResponse<OptimizeRouteResult>>(
      `/shippers/${shipperId}/optimize-route`
    );
    return response.data;
  },
};
