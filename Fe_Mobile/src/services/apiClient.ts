import axios from 'axios';
import { Platform } from 'react-native';
import Constants from 'expo-constants';
import AsyncStorage from '@react-native-async-storage/async-storage';

// IPv4 dự phòng của máy tính (dùng khi chạy `npx expo start --tunnel` không tự lấy được IP LAN).
// Nếu đổi mạng Wi-Fi và dùng --tunnel, kiểm tra lại bằng lệnh `ipconfig`.
const FALLBACK_LAN_IP = '192.168.1.46';
const BACKEND_PORT = 5122;

// Nhận diện máy ảo Android (AVD / Google Emulator / Genymotion...)
const isAndroidEmulator = (): boolean => {
  if (Platform.OS !== 'android') return false;
  const constants = Platform.constants as Record<string, unknown> | undefined;
  const fingerprint = String(constants?.Fingerprint ?? '').toLowerCase();
  const model = String(constants?.Model ?? '').toLowerCase();
  const brand = String(constants?.Brand ?? '').toLowerCase();
  const manufacturer = String(constants?.Manufacturer ?? '').toLowerCase();

  return (
    fingerprint.includes('generic') ||
    fingerprint.includes('emulator') ||
    fingerprint.includes('sdk_gphone') ||
    fingerprint.includes('vbox') ||
    model.includes('emulator') ||
    model.includes('android sdk') ||
    model.includes('sdk_gphone') ||
    manufacturer.includes('genymotion') ||
    (brand.startsWith('generic') && fingerprint.startsWith('generic'))
  );
};

// Tự động lấy IP LAN của máy tính từ Expo Metro Bundler (ví dụ "192.168.1.46:8081" -> "192.168.1.46")
const getLanIpFromExpo = (): string | null => {
  const hostUri =
    Constants.expoConfig?.hostUri ??
    (Constants as unknown as { expoGoConfig?: { debuggerHost?: string } }).expoGoConfig?.debuggerHost;

  if (!hostUri) return null;
  const host = hostUri.split(':')[0];
  // Chỉ lấy nếu là IPv4 hợp lệ (bỏ qua domain *.exp.direct khi dùng --tunnel)
  return /^\d{1,3}(\.\d{1,3}){3}$/.test(host) ? host : null;
};

const resolveBackendHost = (): string => {
  // 1. Cho phép ghi đè qua biến môi trường nếu cần
  if (process.env.EXPO_PUBLIC_API_HOST) {
    return process.env.EXPO_PUBLIC_API_HOST;
  }

  // 2. Web hoặc Máy ảo Android (dùng kèm `adb reverse tcp:5122 tcp:5122`) -> giữ nguyên localhost
  if (Platform.OS === 'web' || isAndroidEmulator()) {
    return 'localhost';
  }

  // 3. Điện thoại thật (iPhone 13 / Android thật): tự động bắt IP LAN của máy tính
  return getLanIpFromExpo() ?? FALLBACK_LAN_IP;
};

const LAN_IP = resolveBackendHost();

export const BASE_URL = `http://${LAN_IP}:${BACKEND_PORT}`;

if (__DEV__) {
  console.log(`[apiClient] Platform=${Platform.OS} -> BASE_URL=${BASE_URL}`);
}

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
