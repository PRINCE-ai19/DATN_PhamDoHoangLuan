import axios from 'axios';
import { Platform } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';


// Địa chỉ IP kết nối Backend:
// Dùng localhost kết hợp `adb reverse tcp:5122 tcp:5122` trên Android Emulator (đồng bộ với Fe_Mobile_Customer, tránh bị Windows Firewall chặn 10.0.2.2)
const LAN_IP = 'localhost';

export const BASE_URL = `http://${LAN_IP}:5122`;

export const API_URL = `${BASE_URL}/api`;
export const HUB_URL = `${BASE_URL}/hubs/tracking`;

export const resolveAssetUrl = (url?: string | null): string | undefined => {
  if (!url) return undefined;
  if (/^(https?:\/\/|data:|file:)/i.test(url)) return url;
  return `${BASE_URL}${url.startsWith('/') ? '' : '/'}${url}`;
};

// Khởi tạo đối tượng Axios dùng chung cho toàn bộ ứng dụng Mobile
const apiClient = axios.create({
  baseURL: API_URL,
  timeout: 15000,
  headers: {
    'Content-Type': 'application/json',
  },
});

apiClient.interceptors.request.use(
  async (config) => {
    try {
      const token = await AsyncStorage.getItem('shipper_token');
      if (token && config.headers) {
        config.headers.Authorization = `Bearer ${token}`;
      }
    } catch (error) {
      console.error('Lỗi khi đọc token từ AsyncStorage:', error);
    }
    return config;
  },
  (error) => Promise.reject(error)
);

export default apiClient;
