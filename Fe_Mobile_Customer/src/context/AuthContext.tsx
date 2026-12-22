import React, { createContext, useContext, useEffect, useState } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { AuthUser, CustomerProfile } from '../types';
import { customerApi } from '../services/customerApi';
import { customerSignalR } from '../services/signalrService';

interface AuthContextType {
  user: AuthUser | null;
  customer: CustomerProfile | null;
  isLoading: boolean;
  login: (username: string, password: string) => Promise<void>;
  logout: () => Promise<void>;
  refreshCustomerProfile: () => Promise<CustomerProfile | null>;
}

const AuthContext = createContext<AuthContextType>({} as AuthContextType);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [customer, setCustomer] = useState<CustomerProfile | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    const restore = async () => {
      try {
        const savedUser = await AsyncStorage.getItem('customer_user');
        const savedProfile = await AsyncStorage.getItem('customer_profile');
        if (savedUser && savedProfile) {
          setUser(JSON.parse(savedUser));
          setCustomer(JSON.parse(savedProfile));
        }
      } finally {
        setIsLoading(false);
      }
    };
    restore();
  }, []);

  const login = async (username: string, password: string) => {
    const authUser = await customerApi.login(username, password);
    await AsyncStorage.setItem('customer_token', authUser.token);
    await AsyncStorage.setItem('customer_user', JSON.stringify(authUser));

    const profile = await customerApi.getCustomerProfileByUserId(authUser.userId);
    await AsyncStorage.setItem('customer_profile', JSON.stringify(profile));

    setUser(authUser);
    setCustomer(profile);
  };

  const logout = async () => {
    await customerSignalR.disconnect();
    await AsyncStorage.multiRemove(['customer_token', 'customer_user', 'customer_profile']);
    setUser(null);
    setCustomer(null);
  };

  const refreshCustomerProfile = async (): Promise<CustomerProfile | null> => {
    if (!customer?.id) return null;
    try {
      const fresh = await customerApi.getCustomerById(customer.id);
      await AsyncStorage.setItem('customer_profile', JSON.stringify(fresh));
      setCustomer(fresh);
      if (user) {
        const updatedUser: AuthUser = {
          ...user,
          fullName: fresh.fullName || user.fullName,
          email: fresh.email ?? user.email,
        };
        await AsyncStorage.setItem('customer_user', JSON.stringify(updatedUser));
        setUser(updatedUser);
      }
      return fresh;
    } catch {
      return null;
    }
  };

  return (
    <AuthContext.Provider
      value={{ user, customer, isLoading, login, logout, refreshCustomerProfile }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => useContext(AuthContext);
