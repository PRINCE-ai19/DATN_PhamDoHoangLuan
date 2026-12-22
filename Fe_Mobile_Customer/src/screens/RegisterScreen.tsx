import React, { useState } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  ActivityIndicator,
  ScrollView,
  KeyboardAvoidingView,
  Platform,
  Alert,
  Keyboard,
} from 'react-native';
import { ArrowLeft, UserPlus } from 'lucide-react-native';
import { customerApi } from '../services/customerApi';

export const RegisterScreen: React.FC<any> = ({ navigation }) => {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [fullName, setFullName] = useState('');
  const [phoneNumber, setPhoneNumber] = useState('');
  const [email, setEmail] = useState('');

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleRegister = async () => {
    Keyboard.dismiss();
    setError(null);

    const u = username.trim();
    const fn = fullName.trim();
    const ph = phoneNumber.trim();
    const em = email.trim();

    if (u.length < 3) {
      setError('Tên đăng nhập phải có ít nhất 3 ký tự.');
      return;
    }
    if (password.length < 6) {
      setError('Mật khẩu phải có ít nhất 6 ký tự.');
      return;
    }
    if (password !== confirmPassword) {
      setError('Mật khẩu xác nhận không khớp.');
      return;
    }
    if (!fn) {
      setError('Vui lòng nhập họ và tên.');
      return;
    }
    if (!ph || ph.length < 9) {
      setError('Vui lòng nhập số điện thoại hợp lệ.');
      return;
    }

    setLoading(true);
    try {
      await customerApi.registerCustomer({
        username: u,
        password,
        fullName: fn,
        phoneNumber: ph,
        email: em || undefined,
      });

      Alert.alert(
        'Đăng ký thành công!',
        `Tài khoản "${u}" đã được tạo. Bạn có thể đăng nhập ngay bây giờ.`,
        [
          {
            text: 'Đăng nhập ngay',
            onPress: () => navigation.navigate('Login', { prefillUsername: u }),
          },
        ]
      );
    } catch (err: any) {
      const msg =
        err?.response?.data?.message ||
        err?.message ||
        'Đăng ký thất bại. Vui lòng thử lại.';
      setError(msg);
    } finally {
      setLoading(false);
    }
  };

  return (
    <KeyboardAvoidingView
      style={styles.container}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <View style={styles.topBar}>
        <TouchableOpacity
          onPress={() => navigation.goBack()}
          style={styles.backBtn}
          activeOpacity={0.7}
        >
          <ArrowLeft size={22} color="#FFFFFF" />
        </TouchableOpacity>
        <Text style={styles.topBarTitle}>Đăng ký tài khoản</Text>
        <View style={{ width: 36 }} />
      </View>

      <ScrollView
        contentContainerStyle={styles.scrollContent}
        keyboardShouldPersistTaps="handled"
      >
        <View style={styles.logoCircle}>
          <UserPlus size={30} color="#FFFFFF" />
        </View>
        <Text style={styles.title}>Tạo Tài Khoản Khách Hàng</Text>
        <Text style={styles.subtitle}>
          Đặt giao hàng nhanh chóng & theo dõi tài xế trực tiếp
        </Text>

        <View style={styles.card}>
          {error && <Text style={styles.errorText}>{error}</Text>}

          <Text style={styles.label}>Tên đăng nhập *</Text>
          <TextInput
            style={styles.input}
            value={username}
            onChangeText={setUsername}
            autoCapitalize="none"
            placeholder="Ví dụ: khachhang01"
            placeholderTextColor="#94A3B8"
          />

          <Text style={styles.label}>Mật khẩu *</Text>
          <TextInput
            style={styles.input}
            value={password}
            onChangeText={setPassword}
            secureTextEntry
            placeholder="Ít nhất 6 ký tự"
            placeholderTextColor="#94A3B8"
          />

          <Text style={styles.label}>Xác nhận mật khẩu *</Text>
          <TextInput
            style={styles.input}
            value={confirmPassword}
            onChangeText={setConfirmPassword}
            secureTextEntry
            placeholder="Nhập lại mật khẩu"
            placeholderTextColor="#94A3B8"
          />

          <Text style={styles.label}>Họ và tên *</Text>
          <TextInput
            style={styles.input}
            value={fullName}
            onChangeText={setFullName}
            placeholder="Ví dụ: Nguyễn Văn An"
            placeholderTextColor="#94A3B8"
          />

          <Text style={styles.label}>Số điện thoại *</Text>
          <TextInput
            style={styles.input}
            value={phoneNumber}
            onChangeText={setPhoneNumber}
            keyboardType="phone-pad"
            placeholder="Ví dụ: 0909123456"
            placeholderTextColor="#94A3B8"
          />

          <Text style={styles.label}>Email (tùy chọn)</Text>
          <TextInput
            style={styles.input}
            value={email}
            onChangeText={setEmail}
            autoCapitalize="none"
            keyboardType="email-address"
            placeholder="Ví dụ: an.nguyen@gmail.com"
            placeholderTextColor="#94A3B8"
          />

          <TouchableOpacity
            style={styles.btn}
            onPress={handleRegister}
            disabled={loading}
            activeOpacity={0.8}
          >
            {loading ? (
              <ActivityIndicator color="#FFFFFF" />
            ) : (
              <Text style={styles.btnText}>ĐĂNG KÝ TÀI KHOẢN</Text>
            )}
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.loginLinkRow}
            onPress={() => navigation.navigate('Login')}
          >
            <Text style={styles.loginLinkMuted}>Đã có tài khoản? </Text>
            <Text style={styles.loginLinkAction}>Đăng nhập ngay</Text>
          </TouchableOpacity>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#0F172A' },
  topBar: {
    height: 54,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 14,
  },
  backBtn: {
    width: 36,
    height: 36,
    alignItems: 'center',
    justifyContent: 'center',
  },
  topBarTitle: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '800',
  },
  scrollContent: {
    paddingHorizontal: 20,
    paddingBottom: 32,
    paddingTop: 6,
  },
  logoCircle: {
    width: 60,
    height: 60,
    borderRadius: 30,
    backgroundColor: '#0D9488',
    alignSelf: 'center',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 10,
  },
  title: { color: '#FFFFFF', fontSize: 20, fontWeight: '900', textAlign: 'center' },
  subtitle: { color: '#94A3B8', fontSize: 12, textAlign: 'center', marginBottom: 18, marginTop: 2 },
  card: { backgroundColor: '#FFFFFF', borderRadius: 20, padding: 20 },
  errorText: {
    backgroundColor: '#FEE2E2',
    color: '#B91C1C',
    padding: 10,
    borderRadius: 10,
    fontSize: 12,
    marginBottom: 10,
  },
  label: { fontSize: 12, fontWeight: '700', color: '#475569', marginBottom: 4, marginTop: 8 },
  input: {
    borderWidth: 1,
    borderColor: '#CBD5E1',
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 14,
    color: '#0F172A',
  },
  btn: {
    backgroundColor: '#0D9488',
    borderRadius: 12,
    paddingVertical: 14,
    alignItems: 'center',
    marginTop: 18,
  },
  btnText: { color: '#FFFFFF', fontSize: 15, fontWeight: '800' },
  loginLinkRow: {
    flexDirection: 'row',
    justifyContent: 'center',
    marginTop: 14,
  },
  loginLinkMuted: { fontSize: 13, color: '#64748B' },
  loginLinkAction: { fontSize: 13, color: '#0D9488', fontWeight: '800' },
});
