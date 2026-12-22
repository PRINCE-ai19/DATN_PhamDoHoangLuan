import apiClient from './apiClient';
import type { ApiResponse, AuthResponse, LoginRequest } from '../types/index';

export const authService = {
  // Gọi API POST /api/auth/login
  login: async (credentials: LoginRequest): Promise<ApiResponse<AuthResponse>> => {
    const response = await apiClient.post<ApiResponse<AuthResponse>>('/auth/login', credentials);
    return response.data;
  },
};