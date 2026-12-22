import axios from 'axios';

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || 'http://localhost:5122/api';


const apiClient = axios.create({
  baseURL: API_BASE_URL,
  headers: {
    'Content-Type': 'application/json',
  },
  timeout: 15000, 
});

// REQUEST INTERCEPTOR: Tự động gắn JWT Token vào Header trước khi gửi Request đi
apiClient.interceptors.request.use(
  (config) => {
    const token = localStorage.getItem('delivery_admin_token');
    if (token && config.headers) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error) => Promise.reject(error)
);

// RESPONSE INTERCEPTOR: Tự động bắt lỗi 401 (Hết hạn Token hoặc chưa đăng nhập)
apiClient.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response && error.response.status === 401) {
      localStorage.removeItem('delivery_admin_token');
      localStorage.removeItem('delivery_admin_user');
      // Nếu đang không ở trang login thì đẩy về trang login
      if (window.location.pathname !== '/login') {
        window.location.href = '/login';
      }
    }
    return Promise.reject(error);
  }
);

export default apiClient;