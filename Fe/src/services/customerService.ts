import apiClient from './apiClient';
import type {
  ApiResponse,
  CustomerFilter,
  CustomerResponse,
  PagedResult,
  UpdateCustomerRequest,
} from '../types';

export const customerService = {
  // Lấy danh sách khách hàng có lọc & phân trang (GET /api/customers)
  getCustomers: async (
    filter: CustomerFilter = {}
  ): Promise<ApiResponse<PagedResult<CustomerResponse>>> => {
    const response = await apiClient.get<ApiResponse<PagedResult<CustomerResponse>>>(
      '/customers',
      { params: filter }
    );
    return response.data;
  },

  // Xem chi tiết 1 khách hàng (GET /api/customers/{id})
  getCustomerById: async (id: number): Promise<ApiResponse<CustomerResponse>> => {
    const response = await apiClient.get<ApiResponse<CustomerResponse>>(`/customers/${id}`);
    return response.data;
  },

  // Cập nhật thông tin khách hàng (PUT /api/customers/{id})
  updateCustomer: async (
    id: number,
    payload: UpdateCustomerRequest
  ): Promise<ApiResponse<CustomerResponse>> => {
    const response = await apiClient.put<ApiResponse<CustomerResponse>>(
      `/customers/${id}`,
      payload
    );
    return response.data;
  },

  // Khóa / Mở khóa tài khoản khách hàng (PUT /api/customers/{id}/active)
  toggleCustomerActive: async (
    id: number,
    isActive: boolean
  ): Promise<ApiResponse<CustomerResponse>> => {
    const response = await apiClient.put<ApiResponse<CustomerResponse>>(
      `/customers/${id}/active`,
      { isActive }
    );
    return response.data;
  },
};
