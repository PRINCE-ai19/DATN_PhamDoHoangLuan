import apiClient from './apiClient';
import { ApiResponse, AuthResponseDto, LoginRequestDto } from '../types';

export const authService = {

  login: async (credentials: LoginRequestDto): Promise<AuthResponseDto> => {
    const response = await apiClient.post<ApiResponse<AuthResponseDto>>(
      '/auth/login',
      credentials
    );
    return response.data.data;
  },
};
