import React, { createContext, useContext, useState, useEffect } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { AuthResponseDto, ShipperResponseDto } from '../types';
import { authService } from '../services/authService';
import { shipperService } from '../services/shipperService';
import { signalrService } from '../services/signalrService';

interface AuthContextType {
  user: AuthResponseDto | null;
  shipper: ShipperResponseDto | null;
  isLoading: boolean;
  login: (username: string, password: string) => Promise<void>;
  logout: () => Promise<void>;
  refreshShipperProfile: () => Promise<void>;
  setShipper: React.Dispatch<React.SetStateAction<ShipperResponseDto | null>>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({
  children,
}) => {
  const [user, setUser] = useState<AuthResponseDto | null>(null);
  const [shipper, setShipper] = useState<ShipperResponseDto | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(true);

  // Khôi phục phiên đăng nhập khi mở lại ứng dụng
  useEffect(() => {
    const loadStoredAuth = async () => {
      try {
        const storedUserJson = await AsyncStorage.getItem('shipper_user');
        const storedToken = await AsyncStorage.getItem('shipper_token');

        if (storedUserJson && storedToken) {
          const parsedUser: AuthResponseDto = JSON.parse(storedUserJson);
          setUser(parsedUser);

          // Tải hồ sơ ShipperProfile tương ứng với UserId
          const profile = await shipperService.getShipperProfileByUserId(
            parsedUser.userId
          );
          setShipper(profile);
        }
      } catch (error) {
        console.warn('Không thể khôi phục phiên đăng nhập:', error);
      } finally {
        setIsLoading(false);
      }
    };

    loadStoredAuth();
  }, []);

  // Hàm xử lý Đăng nhập
  const login = async (username: string, password: string) => {
    // 1. Gọi API đăng nhập lấy JWT Token
    const authData = await authService.login({ username, password });

    // 2. Lưu Token và User vào bộ nhớ máy điện thoại
    await AsyncStorage.setItem('shipper_token', authData.token);
    await AsyncStorage.setItem('shipper_user', JSON.stringify(authData));

    // 3. Lấy hồ sơ ShipperProfile từ bảng ShipperProfiles
    const profile = await shipperService.getShipperProfileByUserId(
      authData.userId
    );
    if (!profile) {
      // Nếu tài khoản này chưa có hồ sơ trong bảng ShipperProfiles thì xóa token và báo lỗi rõ ràng
      await AsyncStorage.multiRemove(['shipper_token', 'shipper_user']);
      throw new Error(
        `Tài khoản "${authData.username}" chưa có hồ sơ trong bảng ShipperProfiles! Vui lòng kiểm tra dữ liệu bảng ShipperProfiles.`
      );
    }

    setUser(authData);
    setShipper(profile);

    // 4. Mở kết nối SignalR ngầm
    signalrService.connect();
  };

  // Hàm làm mới thông tin ShipperProfile từ Server
  const refreshShipperProfile = async () => {
    if (!shipper) return;
    try {
      const updated = await shipperService.getShipperById(shipper.id);
      setShipper(updated);
    } catch (error) {
      console.warn('Lỗi khi làm mới hồ sơ Shipper:', error);
    }
  };

  // Hàm xử lý Đăng xuất
  const logout = async () => {
    await signalrService.disconnect();
    await AsyncStorage.multiRemove(['shipper_token', 'shipper_user']);
    setUser(null);
    setShipper(null);
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        shipper,
        isLoading,
        login,
        logout,
        refreshShipperProfile,
        setShipper,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = (): AuthContextType => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth phải được sử dụng bên trong AuthProvider');
  }
  return context;
};
