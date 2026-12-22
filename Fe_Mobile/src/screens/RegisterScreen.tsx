import React, { useState } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  ScrollView,
  Alert,
  ActivityIndicator,
} from 'react-native';
import { Bike, ArrowLeft } from 'lucide-react-native';
import { shipperFeaturesApi } from '../services/shipperFeaturesApi';

export const RegisterScreen: React.FC<any> = ({ navigation }) => {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [vehicleType, setVehicleType] = useState('Xe máy Honda Wave');
  const [licensePlate, setLicensePlate] = useState('');
  const [loading, setLoading] = useState(false);

  const handleRegister = async () => {
    if (!username.trim() || !password || !fullName.trim() || !phone.trim() || !licensePlate.trim()) {
      Alert.alert('Thiếu thông tin', 'Vui lòng điền đầy đủ các mục bắt buộc!');
      return;
    }

    setLoading(true);
    try {
      await shipperFeaturesApi.registerShipper({
        username: username.trim(),
        password,
        fullName: fullName.trim(),
        phone: phone.trim(),
        email: email.trim() || undefined,
        vehicleType: vehicleType.trim(),
        licensePlate: licensePlate.trim(),
      });

      Alert.alert('Đăng ký thành công', 'Tài khoản tài xế của bạn đã được tạo! Vui lòng đăng nhập.', [
        { text: 'Đăng nhập ngay', onPress: () => navigation.navigate('Login') },
      ]);
    } catch (err: any) {
      Alert.alert('Đăng ký thất bại', err?.response?.data?.message || err?.message || 'Có lỗi xảy ra');
    } finally {
      setLoading(false);
    }
  };

  return (
    <ScrollView style={styles.container} contentContainerStyle={{ paddingBottom: 40 }}>
      <TouchableOpacity
        style={styles.backBtn}
        onPress={() => navigation.navigate('Login')}
      >
        <ArrowLeft size={22} color="#FFFFFF" />
      </TouchableOpacity>

      <View style={styles.logoCircle}>
        <Bike size={36} color="#FFFFFF" />
      </View>
      <Text style={styles.title}>ĐĂNG KÝ TÀI XẾ</Text>
      <Text style={styles.subtitle}>Gia nhập đội ngũ giao hàng DAWN Driver</Text>

      <View style={styles.card}>
        <Text style={styles.label}>Tên đăng nhập *</Text>
        <TextInput
          style={styles.input}
          placeholder="Nhập tên đăng nhập"
          value={username}
          onChangeText={setUsername}
          autoCapitalize="none"
        />

        <Text style={styles.label}>Mật khẩu *</Text>
        <TextInput
          style={styles.input}
          placeholder="Nhập mật khẩu"
          value={password}
          onChangeText={setPassword}
          secureTextEntry
        />

        <Text style={styles.label}>Họ và tên *</Text>
        <TextInput
          style={styles.input}
          placeholder="Họ tên đầy đủ"
          value={fullName}
          onChangeText={setFullName}
        />

        <Text style={styles.label}>Số điện thoại *</Text>
        <TextInput
          style={styles.input}
          placeholder="Số điện thoại nhận cuốc"
          value={phone}
          onChangeText={setPhone}
          keyboardType="phone-pad"
        />

        <Text style={styles.label}>Email (không bắt buộc)</Text>
        <TextInput
          style={styles.input}
          placeholder="Email liên hệ"
          value={email}
          onChangeText={setEmail}
          keyboardType="email-address"
          autoCapitalize="none"
        />

        <Text style={styles.label}>Loại phương tiện *</Text>
        <TextInput
          style={styles.input}
          placeholder="VD: Xe máy Honda Wave"
          value={vehicleType}
          onChangeText={setVehicleType}
        />

        <Text style={styles.label}>Biển số xe *</Text>
        <TextInput
          style={styles.input}
          placeholder="VD: 59-X1 123.45"
          value={licensePlate}
          onChangeText={setLicensePlate}
        />

        <TouchableOpacity style={styles.btn} onPress={handleRegister} disabled={loading}>
          {loading ? (
            <ActivityIndicator color="#FFFFFF" />
          ) : (
            <Text style={styles.btnText}>ĐĂNG KÝ TÀI KHOẢN</Text>
          )}
        </TouchableOpacity>

        <TouchableOpacity
          style={styles.loginLink}
          onPress={() => navigation.navigate('Login')}
        >
          <Text style={styles.loginLinkText}>
            Đã có tài khoản? <Text style={{ color: '#0F766E', fontWeight: '800' }}>Đăng nhập ngay</Text>
          </Text>
        </TouchableOpacity>
      </View>
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#0F172A', padding: 20 },
  backBtn: { marginTop: 30, marginBottom: 10, width: 40, height: 40, justifyContent: 'center' },
  logoCircle: {
    width: 68,
    height: 68,
    borderRadius: 34,
    backgroundColor: '#0F766E',
    alignSelf: 'center',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 8,
  },
  title: { color: '#FFFFFF', fontSize: 20, fontWeight: '900', textAlign: 'center' },
  subtitle: { color: '#94A3B8', fontSize: 12, textAlign: 'center', marginBottom: 18 },
  card: { backgroundColor: '#FFFFFF', borderRadius: 20, padding: 20 },
  label: { fontSize: 12, fontWeight: '700', color: '#475569', marginTop: 10, marginBottom: 4 },
  input: {
    borderWidth: 1,
    borderColor: '#CBD5E1',
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 9,
    fontSize: 14,
  },
  btn: {
    backgroundColor: '#0F766E',
    borderRadius: 12,
    paddingVertical: 14,
    alignItems: 'center',
    marginTop: 20,
  },
  btnText: { color: '#FFFFFF', fontSize: 14, fontWeight: '800' },
  loginLink: { marginTop: 16, alignItems: 'center' },
  loginLinkText: { fontSize: 13, color: '#64748B' },
});
