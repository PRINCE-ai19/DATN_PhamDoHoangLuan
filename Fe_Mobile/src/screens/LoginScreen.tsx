import React, { useState } from 'react';
import {View,Text,TextInput,TouchableOpacity,StyleSheet,ActivityIndicator,KeyboardAvoidingView,Platform,ScrollView,} from 'react-native';
import { Truck, Lock, User, AlertCircle, Server } from 'lucide-react-native';
import { useAuth } from '../context/AuthContext';
import { BASE_URL } from '../services/apiClient';

export const LoginScreen: React.FC<any> = ({ navigation }) => {
  const { login } = useAuth();

  // Gợi ý sẵn tài khoản mẫu shipper01 để tiện test khi Demo Đồ án
  const [username, setUsername] = useState<string>('shipper01');
  const [password, setPassword] = useState<string>('');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);

  const handleLogin = async () => {
    if (!username.trim() || !password.trim()) {
      setErrorMessage('Vui lòng nhập đầy đủ Tên đăng nhập và Mật khẩu!');
      return;
    }

    setErrorMessage(null);
    setIsSubmitting(true);

    try {
      await login(username.trim(), password);
    } catch (error: any) {
      const serverMsg =
        error?.response?.data?.message ||
        error?.message ||
        'Không thể kết nối tới máy chủ Backend. Hãy kiểm tra lại địa chỉ IP!';
      setErrorMessage(serverMsg);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <KeyboardAvoidingView
      style={styles.container}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <ScrollView
        contentContainerStyle={styles.scrollContent}
        keyboardShouldPersistTaps="handled"
      >
        {/* Phần Header & Logo Ứng dụng Shipper */}
        <View style={styles.headerContainer}>
          <View style={styles.logoCircle}>
            <Truck size={42} color="#FFFFFF" />
          </View>
          <Text style={styles.appTitle}>DELIVERY SHIPPER</Text>
          <Text style={styles.appSubtitle}>
            Ứng dụng Nhận đơn & Tối ưu Lộ trình Giao hàng
          </Text>
        </View>

        {/* Thẻ Form Đăng nhập */}
        <View style={styles.card}>
          <Text style={styles.cardTitle}>Đăng Nhập Hệ Thống</Text>

          {errorMessage && (
            <View style={styles.errorBox}>
              <AlertCircle size={18} color="#DC2626" />
              <Text style={styles.errorText}>{errorMessage}</Text>
            </View>
          )}

          {/* Ô nhập Username */}
          <Text style={styles.label}>Tài khoản Shipper</Text>
          <View style={styles.inputWrapper}>
            <User size={20} color="#64748B" style={styles.inputIcon} />
            <TextInput
              style={styles.input}
              placeholder="Ví dụ: shipper01"
              placeholderTextColor="#94A3B8"
              autoCapitalize="none"
              value={username}
              onChangeText={setUsername}
            />
          </View>

          {/* Ô nhập Password */}
          <Text style={styles.label}>Mật khẩu</Text>
          <View style={styles.inputWrapper}>
            <Lock size={20} color="#64748B" style={styles.inputIcon} />
            <TextInput
              style={styles.input}
              placeholder="Nhập mật khẩu..."
              placeholderTextColor="#94A3B8"
              secureTextEntry
              value={password}
              onChangeText={setPassword}
            />
          </View>

          {/* Nút bấm Đăng nhập */}
          <TouchableOpacity
            style={[styles.loginButton, isSubmitting && styles.buttonDisabled]}
            onPress={handleLogin}
            disabled={isSubmitting}
          >
            {isSubmitting ? (
              <ActivityIndicator color="#FFFFFF" />
            ) : (
              <Text style={styles.loginButtonText}>ĐĂNG NHẬP NHẬN ĐƠN</Text>
            )}
          </TouchableOpacity>

          <TouchableOpacity
            style={{ marginTop: 16, alignItems: 'center' }}
            onPress={() => navigation.navigate('Register')}
          >
            <Text style={{ color: '#64748B', fontSize: 13 }}>
              Chưa có tài khoản? <Text style={{ color: '#0EA5E9', fontWeight: '800' }}>Đăng ký tài xế ngay</Text>
            </Text>
          </TouchableOpacity>
        </View>

        {/* Thông tin Server kết nối giúp dễ kiểm tra khi Demo */}
        <View style={styles.footerInfo}>
          <Server size={14} color="#94A3B8" />
          <Text style={styles.footerText}>Backend API: {BASE_URL}</Text>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#0F172A', // Xanh đen Slate đậm hiện đại
  },
  scrollContent: {
    flexGrow: 1,
    justifyContent: 'center',
    padding: 24,
  },
  headerContainer: {
    alignItems: 'center',
    marginBottom: 32,
  },
  logoCircle: {
    width: 84,
    height: 84,
    borderRadius: 42,
    backgroundColor: '#2563EB',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 16,
    elevation: 8,
  },
  appTitle: {
    fontSize: 26,
    fontWeight: '800',
    color: '#FFFFFF',
    letterSpacing: 1,
  },
  appSubtitle: {
    fontSize: 14,
    color: '#94A3B8',
    marginTop: 6,
    textAlign: 'center',
  },
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    padding: 24,
    elevation: 5,
  },
  cardTitle: {
    fontSize: 20,
    fontWeight: '700',
    color: '#1E293B',
    marginBottom: 20,
    textAlign: 'center',
  },
  errorBox: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FEF2F2',
    borderWidth: 1,
    borderColor: '#FECACA',
    borderRadius: 10,
    padding: 12,
    marginBottom: 16,
  },
  errorText: {
    color: '#DC2626',
    fontSize: 13,
    marginLeft: 8,
    flex: 1,
  },
  label: {
    fontSize: 13,
    fontWeight: '600',
    color: '#475569',
    marginBottom: 6,
  },
  inputWrapper: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderRadius: 12,
    paddingHorizontal: 14,
    marginBottom: 16,
    height: 50,
  },
  inputIcon: {
    marginRight: 10,
  },
  input: {
    flex: 1,
    fontSize: 15,
    color: '#0F172A',
  },
  loginButton: {
    backgroundColor: '#2563EB',
    borderRadius: 12,
    height: 52,
    justifyContent: 'center',
    alignItems: 'center',
    marginTop: 8,
  },
  buttonDisabled: {
    opacity: 0.6,
  },
  loginButtonText: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '700',
    letterSpacing: 0.5,
  },
  footerInfo: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    marginTop: 28,
  },
  footerText: {
    color: '#94A3B8',
    fontSize: 12,
    marginLeft: 6,
  },
});

