import React, { createContext, useContext, useState, useEffect } from 'react';
import type { AuthResponse, LoginRequest } from '../types';
import { authService } from '../services/authService';

interface AuthContextType {
  user: AuthResponse | null;
  token: string | null;
  isAuthenticated: boolean;
  isLoading: boolean;
  login: (credentials: LoginRequest) => Promise<void>;
  logout: () => void;
}


const AuthContext = createContext<AuthContextType | undefined>(undefined);

const TOKEN_KEY = 'delivery_admin_token';
const USER_KEY = 'delivery_admin_user';

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<AuthResponse | null>(null);
  const [token, setToken] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(true);

  useEffect(() => {
    const savedToken = localStorage.getItem(TOKEN_KEY);
    const savedUser = localStorage.getItem(USER_KEY);

    if (savedToken && savedUser) {
      try {
        setToken(savedToken);
        setUser(JSON.parse(savedUser));
      } catch {
        localStorage.removeItem(TOKEN_KEY);
        localStorage.removeItem(USER_KEY);
      }
    }
    setIsLoading(false);
  }, []);

 // Hàm xử lý Đăng nhập
  const login = async (credentials: LoginRequest) => {
    const result = await authService.login(credentials);

    if (!result.success || !result.data.token) {
      throw new Error(result.message || 'Đăng nhập thất bại!');
    }

    const authData = result.data;

    // Kiểm tra quyền: Chỉ cho phép tài khoản có vai trò Admin truy cập Web Admin
    if (authData.role && authData.role !== 'Admin') {
      throw new Error(
        `Tài khoản của bạn thuộc vai trò "${authData.role}". Chỉ Quản trị viên (Admin) mới được phép đăng nhập vào hệ thống điều phối!`
      );
    }

    //  Lưu xuống LocalStorage (để giữ phiên đăng nhập khi F5 trình duyệt)
    localStorage.setItem(TOKEN_KEY, authData.token);
    localStorage.setItem(USER_KEY, JSON.stringify(authData));

    //  Lưu vào React State của Context (để giao diện tự động render lại ngay lập tức)
    setToken(authData.token);
    setUser(authData);
  };

    // Hàm xử lý Đăng xuất
    const logout = () => {
    localStorage.removeItem(TOKEN_KEY);
    localStorage.removeItem(USER_KEY);
    setToken(null);
    setUser(null);
  };
 return (
    <AuthContext.Provider
      value={{
        user,
        token,
        isAuthenticated: !!token,
        isLoading,
        login,
        logout,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

// Custom Hook giúp lấy thông tin đăng nhập ở bất kỳ trang nào chỉ bằng 1 dòng: const { user, logout } = useAuth();
export const useAuth = (): AuthContextType => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth phải được sử dụng bên trong AuthProvider!');
  }
  return context;
};
