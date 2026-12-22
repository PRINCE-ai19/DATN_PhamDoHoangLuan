import React, { useEffect, useState } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  ActivityIndicator,
} from 'react-native';
import { Package } from 'lucide-react-native';
import { useAuth } from '../context/AuthContext';
import { BASE_URL } from '../services/apiClient';

export const LoginScreen: React.FC<any> = ({ navigation, route }) => {
  const { login } = useAuth();
  const [username, setUsername] = useState('LuanPham');
  const [password, setPassword] = useState('123456');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (route?.params?.prefillUsername) {
      setUsername(route.params.prefillUsername);
      setPassword('');
    }
  }, [route?.params?.prefillUsername]);

  const handleLogin = async () => {
    setError(null);
    setLoading(true);
    try {
      await login(username.trim(), password);
    } catch (err: any) {
      setError(err?.response?.data?.message || err?.message || 'Đăng nhập thất bại.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <View style={styles.container}>
      <View style={styles.logoCircle}>
        <Package size={36} color="#FFFFFF" />
      </View>
      <Text style={styles.title}>DELIVERY CUSTOMER</Text>
      <Text style={styles.subtitle}>Đặt giao hàng nhanh & Theo dõi thời gian thực</Text>

      <View style={styles.card}>
        <Text style={styles.cardTitle}>Đăng Nhập Khách Hàng</Text>
        {error && <Text style={styles.errorText}>{error}</Text>}

        <Text style={styles.label}>Tài khoản</Text>
        <TextInput
          style={styles.input}
          value={username}
          onChangeText={setUsername}
          autoCapitalize="none"
          placeholder="Nhập tên tài khoản"
        />

        <Text style={styles.label}>Mật khẩu</Text>
        <TextInput
          style={styles.input}
          value={password}
          onChangeText={setPassword}
          secureTextEntry
          placeholder="Nhập mật khẩu"
        />

        <TouchableOpacity style={styles.btn} onPress={handleLogin} disabled={loading}>
          {loading ? (
            <ActivityIndicator color="#FFFFFF" />
          ) : (
            <Text style={styles.btnText}>ĐĂNG NHẬP</Text>
          )}
        </TouchableOpacity>

        <TouchableOpacity
          style={styles.registerLinkRow}
          onPress={() => navigation.navigate('Register')}
        >
          <Text style={styles.registerLinkMuted}>Chưa có tài khoản? </Text>
          <Text style={styles.registerLinkAction}>Đăng ký ngay</Text>
        </TouchableOpacity>
      </View>

      <Text style={styles.footer}>Backend API: {BASE_URL}</Text>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#0F172A',
    justifyContent: 'center',
    padding: 20,
  },
  logoCircle: {
    width: 70,
    height: 70,
    borderRadius: 35,
    backgroundColor: '#0D9488',
    alignSelf: 'center',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 12,
  },
  title: { color: '#FFFFFF', fontSize: 22, fontWeight: '900', textAlign: 'center' },
  subtitle: { color: '#94A3B8', fontSize: 12, textAlign: 'center', marginBottom: 24 },
  card: { backgroundColor: '#FFFFFF', borderRadius: 20, padding: 20 },
  cardTitle: { fontSize: 17, fontWeight: '800', color: '#0F172A', textAlign: 'center', marginBottom: 14 },
  errorText: {
    backgroundColor: '#FEE2E2',
    color: '#B91C1C',
    padding: 10,
    borderRadius: 10,
    fontSize: 12,
    marginBottom: 12,
  },
  label: { fontSize: 12, fontWeight: '700', color: '#475569', marginBottom: 4, marginTop: 8 },
  input: {
    borderWidth: 1,
    borderColor: '#CBD5E1',
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 14,
  },
  btn: {
    backgroundColor: '#0D9488',
    borderRadius: 12,
    paddingVertical: 14,
    alignItems: 'center',
    marginTop: 18,
  },
  btnText: { color: '#FFFFFF', fontSize: 15, fontWeight: '800' },
  registerLinkRow: {
    flexDirection: 'row',
    justifyContent: 'center',
    marginTop: 14,
  },
  registerLinkMuted: { fontSize: 13, color: '#64748B' },
  registerLinkAction: { fontSize: 13, color: '#0D9488', fontWeight: '800' },
  footer: { color: '#64748B', fontSize: 11, textAlign: 'center', marginTop: 20 },
});
