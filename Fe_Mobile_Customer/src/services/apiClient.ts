import axios from 'axios';
import { Platform } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';

const LAN_IP = 'localhost'; // Dùng adb reverse tcp:5122 tcp:5122 trên Android Emulator

export const BASE_URL =
  Platform.OS === 'web' ? 'http://localhost:5122' : `http://${LAN_IP}:5122`;

export const API_URL = `${BASE_URL}/api`;
export const HUB_URL = `${BASE_URL}/hubs/tracking`;

export const resolveAssetUrl = (url?: string | null): string | undefined => {
  if (!url) return undefined;
  if (/^(https?:\/\/|data:|file:)/i.test(url)) return url;
  return `${BASE_URL}${url.startsWith('/') ? '' : '/'}${url}`;
};

const apiClient = axios.create({
  baseURL: API_URL,
  timeout: 15000,
  headers: { 'Content-Type': 'application/json' },
});

apiClient.interceptors.request.use(async (config) => {
  try {
    const token = await AsyncStorage.getItem('customer_token');
    if (token && config.headers) {
      config.headers.Authorization = `Bearer ${token}`;
    }
  } catch {}
  return config;
});

export default apiClient;
