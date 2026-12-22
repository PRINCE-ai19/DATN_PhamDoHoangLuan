import React, { useEffect, useState } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  ScrollView,
  Alert,
  ActivityIndicator,
  Image,
  Platform,
  Keyboard,
  KeyboardAvoidingView,
} from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import {
  ArrowLeft,
  Camera,
  User,
  Save,
  Lock,
  LogOut,
  Package,
} from 'lucide-react-native';
import { useAuth } from '../context/AuthContext';
import { resolveAssetUrl } from '../services/apiClient';
import { customerApi } from '../services/customerApi';

export const CustomerProfileScreen: React.FC<any> = ({ navigation }) => {
  const { customer, user, logout, refreshCustomerProfile } = useAuth();

  const [fullName, setFullName] = useState(customer?.fullName || user?.fullName || '');
  const [phoneNumber, setPhoneNumber] = useState(customer?.phoneNumber || '');
  const [email, setEmail] = useState(customer?.email || user?.email || '');
  const [defaultAddress, setDefaultAddress] = useState(customer?.defaultAddress || '');
  const [avatarUrl, setAvatarUrl] = useState<string | null | undefined>(customer?.avatarUrl);
  const [totalOrders, setTotalOrders] = useState<number>(customer?.totalOrdersPlaced || 0);

  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [uploadingAvatar, setUploadingAvatar] = useState(false);

  // Đổi mật khẩu
  const [oldPassword, setOldPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [changingPass, setChangingPass] = useState(false);

  useEffect(() => {
    let active = true;
    const loadLatest = async () => {
      if (!customer?.id) return;
      setLoading(true);
      try {
        const fresh = await customerApi.getCustomerById(customer.id);
        if (!active) return;
        setFullName(fresh.fullName || '');
        setPhoneNumber(fresh.phoneNumber || '');
        setEmail(fresh.email || '');
        setDefaultAddress(fresh.defaultAddress || '');
        setAvatarUrl(fresh.avatarUrl);
        setTotalOrders(fresh.totalOrdersPlaced || 0);
      } catch {
        // Giữ dữ liệu hiện có trong context
      } finally {
        if (active) setLoading(false);
      }
    };
    loadLatest();
    return () => {
      active = false;
    };
  }, [customer?.id]);

  const pickAndUploadAvatar = async (source: 'library' | 'camera') => {
    if (!customer?.id) return;
    try {
      if (source === 'camera') {
        const perm = await ImagePicker.requestCameraPermissionsAsync();
        if (!perm.granted) {
          Alert.alert('Thiếu quyền', 'Vui lòng cấp quyền truy cập Camera để chụp ảnh đại diện.');
          return;
        }
      } else {
        const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
        if (!perm.granted) {
          Alert.alert('Thiếu quyền', 'Vui lòng cấp quyền truy cập Thư viện ảnh để chọn ảnh.');
          return;
        }
      }

      const options: ImagePicker.ImagePickerOptions = {
        mediaTypes: ['images'],
        allowsEditing: true,
        aspect: [1, 1],
        quality: 0.7,
      };

      const result =
        source === 'camera'
          ? await ImagePicker.launchCameraAsync(options)
          : await ImagePicker.launchImageLibraryAsync(options);

      if (result.canceled || !result.assets?.[0]) return;

      const asset = result.assets[0];
      setUploadingAvatar(true);
      const uploaded = await customerApi.uploadAvatar(customer.id, {
        uri: asset.uri,
        fileName: asset.fileName,
        mimeType: asset.mimeType,
      });

      setAvatarUrl(uploaded.avatarUrl);
      await refreshCustomerProfile();
      Alert.alert('Thành công', 'Đã cập nhật ảnh đại diện mới!');
    } catch (err: any) {
      Alert.alert('Lỗi', err?.message || 'Không thể tải ảnh đại diện lên máy chủ.');
    } finally {
      setUploadingAvatar(false);
    }
  };

  const handleChooseAvatar = () => {
    if (Platform.OS === 'web') {
      pickAndUploadAvatar('library');
      return;
    }
    Alert.alert('Đổi ảnh đại diện', 'Chọn nguồn ảnh của bạn', [
      { text: 'Chọn từ thư viện', onPress: () => pickAndUploadAvatar('library') },
      { text: 'Chụp ảnh mới', onPress: () => pickAndUploadAvatar('camera') },
      { text: 'Hủy', style: 'cancel' },
    ]);
  };

  const handleSaveProfile = async () => {
    if (!customer?.id) return;
    Keyboard.dismiss();

    const fn = fullName.trim();
    const ph = phoneNumber.trim();
    const em = email.trim();
    const addr = defaultAddress.trim();

    if (!fn) {
      Alert.alert('Thiếu thông tin', 'Họ và tên không được để trống.');
      return;
    }
    if (!ph || ph.length < 9) {
      Alert.alert('Thiếu thông tin', 'Vui lòng nhập số điện thoại hợp lệ.');
      return;
    }

    setSaving(true);
    try {
      await customerApi.updateCustomerProfile(customer.id, {
        fullName: fn,
        phoneNumber: ph,
        email: em || undefined,
        defaultAddress: addr || undefined,
        defaultLatitude: customer.defaultLatitude ?? null,
        defaultLongitude: customer.defaultLongitude ?? null,
      });
      await refreshCustomerProfile();
      Alert.alert('Thành công', 'Đã cập nhật thông tin cá nhân!');
    } catch (err: any) {
      const msg = err?.response?.data?.message || 'Không thể cập nhật thông tin.';
      Alert.alert('Lỗi', msg);
    } finally {
      setSaving(false);
    }
  };

  const handleChangePassword = async () => {
    if (!customer?.id) return;
    Keyboard.dismiss();

    if (!oldPassword || !newPassword) {
      Alert.alert('Thiếu thông tin', 'Vui lòng nhập mật khẩu hiện tại và mật khẩu mới.');
      return;
    }
    if (newPassword.length < 6) {
      Alert.alert('Mật khẩu yếu', 'Mật khẩu mới phải có ít nhất 6 ký tự.');
      return;
    }

    setChangingPass(true);
    try {
      await customerApi.changePassword(customer.id, oldPassword, newPassword);
      setOldPassword('');
      setNewPassword('');
      Alert.alert('Thành công', 'Đổi mật khẩu thành công!');
    } catch (err: any) {
      const msg = err?.response?.data?.message || 'Đổi mật khẩu thất bại.';
      Alert.alert('Lỗi', msg);
    } finally {
      setChangingPass(false);
    }
  };

  const handleLogoutPress = () => {
    Alert.alert('Đăng xuất', 'Bạn có chắc chắn muốn đăng xuất tài khoản?', [
      { text: 'Hủy', style: 'cancel' },
      { text: 'Đăng xuất', style: 'destructive', onPress: logout },
    ]);
  };

  const resolvedAvatar = resolveAssetUrl(avatarUrl);

  return (
    <KeyboardAvoidingView
      style={styles.container}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity onPress={() => navigation.goBack()} style={{ padding: 6 }}>
          <ArrowLeft size={22} color="#0F172A" />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Hồ sơ cá nhân</Text>
        <View style={{ width: 34 }} />
      </View>

      <ScrollView
        contentContainerStyle={styles.scrollContent}
        keyboardShouldPersistTaps="handled"
      >
        {/* Hero Avatar Card */}
        <View style={styles.heroCard}>
          <TouchableOpacity
            onPress={handleChooseAvatar}
            disabled={uploadingAvatar}
            activeOpacity={0.85}
            style={styles.avatarWrap}
          >
            {resolvedAvatar ? (
              <Image source={{ uri: resolvedAvatar }} style={styles.avatarImg} />
            ) : (
              <View style={styles.avatarFallback}>
                <User size={38} color="#FFFFFF" />
              </View>
            )}
            <View style={styles.cameraBadge}>
              {uploadingAvatar ? (
                <ActivityIndicator size="small" color="#FFFFFF" />
              ) : (
                <Camera size={15} color="#FFFFFF" />
              )}
            </View>
          </TouchableOpacity>

          <Text style={styles.heroName}>{fullName || user?.fullName || 'Khách hàng'}</Text>
          <Text style={styles.heroUsername}>@{customer?.username || user?.username}</Text>

          <View style={styles.statsPill}>
            <Package size={14} color="#0D9488" />
            <Text style={styles.statsPillText}>{totalOrders} đơn hàng đã đặt</Text>
          </View>

          <TouchableOpacity
            onPress={handleChooseAvatar}
            disabled={uploadingAvatar}
            style={styles.changeAvatarTextBtn}
          >
            <Text style={styles.changeAvatarText}>
              {uploadingAvatar ? 'Đang tải ảnh lên...' : 'Chạm để đổi ảnh đại diện'}
            </Text>
          </TouchableOpacity>
        </View>

        {loading && (
          <ActivityIndicator size="small" color="#0D9488" style={{ marginBottom: 12 }} />
        )}

        {/* Form Thông tin cá nhân */}
        <View style={styles.sectionCard}>
          <Text style={styles.sectionTitle}>Thông tin tài khoản</Text>

          <Text style={styles.label}>Họ và tên *</Text>
          <TextInput
            style={styles.input}
            value={fullName}
            onChangeText={setFullName}
            placeholder="Nhập họ và tên"
            placeholderTextColor="#94A3B8"
          />

          <Text style={styles.label}>Số điện thoại *</Text>
          <TextInput
            style={styles.input}
            value={phoneNumber}
            onChangeText={setPhoneNumber}
            keyboardType="phone-pad"
            placeholder="Nhập số điện thoại"
            placeholderTextColor="#94A3B8"
          />

          <Text style={styles.label}>Email</Text>
          <TextInput
            style={styles.input}
            value={email}
            onChangeText={setEmail}
            autoCapitalize="none"
            keyboardType="email-address"
            placeholder="Nhập email (tùy chọn)"
            placeholderTextColor="#94A3B8"
          />

          <Text style={styles.label}>Địa chỉ mặc định</Text>
          <TextInput
            style={styles.input}
            value={defaultAddress}
            onChangeText={setDefaultAddress}
            placeholder="Nhập địa chỉ mặc định (tùy chọn)"
            placeholderTextColor="#94A3B8"
          />

          <TouchableOpacity
            style={styles.saveBtn}
            onPress={handleSaveProfile}
            disabled={saving}
            activeOpacity={0.8}
          >
            {saving ? (
              <ActivityIndicator color="#FFFFFF" />
            ) : (
              <>
                <Save size={16} color="#FFFFFF" />
                <Text style={styles.saveBtnText}>Lưu thông tin</Text>
              </>
            )}
          </TouchableOpacity>
        </View>

        {/* Form Đổi mật khẩu */}
        <View style={styles.sectionCard}>
          <View style={styles.sectionTitleRow}>
            <Lock size={16} color="#0F172A" />
            <Text style={styles.sectionTitle}>Đổi mật khẩu</Text>
          </View>

          <Text style={styles.label}>Mật khẩu hiện tại</Text>
          <TextInput
            style={styles.input}
            value={oldPassword}
            onChangeText={setOldPassword}
            secureTextEntry
            placeholder="Nhập mật khẩu hiện tại"
            placeholderTextColor="#94A3B8"
          />

          <Text style={styles.label}>Mật khẩu mới</Text>
          <TextInput
            style={styles.input}
            value={newPassword}
            onChangeText={setNewPassword}
            secureTextEntry
            placeholder="Ít nhất 6 ký tự"
            placeholderTextColor="#94A3B8"
          />

          <TouchableOpacity
            style={styles.passBtn}
            onPress={handleChangePassword}
            disabled={changingPass}
            activeOpacity={0.8}
          >
            {changingPass ? (
              <ActivityIndicator color="#FFFFFF" />
            ) : (
              <Text style={styles.passBtnText}>Cập nhật mật khẩu</Text>
            )}
          </TouchableOpacity>
        </View>

        {/* Nút Đăng xuất */}
        <TouchableOpacity
          style={styles.logoutBtn}
          onPress={handleLogoutPress}
          activeOpacity={0.8}
        >
          <LogOut size={18} color="#EF4444" />
          <Text style={styles.logoutText}>Đăng xuất tài khoản</Text>
        </TouchableOpacity>
      </ScrollView>
    </KeyboardAvoidingView>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#F8FAFC' },
  header: {
    height: 56,
    backgroundColor: '#FFFFFF',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#E2E8F0',
  },
  headerTitle: { fontSize: 16, fontWeight: '800', color: '#0F172A' },
  scrollContent: { padding: 16, gap: 16, paddingBottom: 36 },
  heroCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    padding: 20,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  avatarWrap: {
    width: 92,
    height: 92,
    borderRadius: 46,
    position: 'relative',
    marginBottom: 12,
  },
  avatarImg: {
    width: 92,
    height: 92,
    borderRadius: 46,
    backgroundColor: '#E2E8F0',
    borderWidth: 3,
    borderColor: '#CCFBF1',
  },
  avatarFallback: {
    width: 92,
    height: 92,
    borderRadius: 46,
    backgroundColor: '#0D9488',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 3,
    borderColor: '#CCFBF1',
  },
  cameraBadge: {
    position: 'absolute',
    right: 0,
    bottom: 0,
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: '#0F172A',
    borderWidth: 2,
    borderColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  heroName: { fontSize: 18, fontWeight: '800', color: '#0F172A' },
  heroUsername: { fontSize: 13, color: '#64748B', marginTop: 2 },
  statsPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: 10,
    backgroundColor: '#F0FDFA',
    borderWidth: 1,
    borderColor: '#99F6E4',
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: 14,
  },
  statsPillText: { fontSize: 12, fontWeight: '700', color: '#0F766E' },
  changeAvatarTextBtn: { marginTop: 10 },
  changeAvatarText: { fontSize: 12, fontWeight: '700', color: '#0D9488' },
  sectionCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 16,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  sectionTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: 4,
  },
  sectionTitle: { fontSize: 15, fontWeight: '800', color: '#0F172A', marginBottom: 6 },
  label: { fontSize: 12, fontWeight: '700', color: '#475569', marginTop: 10, marginBottom: 4 },
  input: {
    borderWidth: 1,
    borderColor: '#CBD5E1',
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 14,
    color: '#0F172A',
    backgroundColor: '#F8FAFC',
  },
  saveBtn: {
    marginTop: 16,
    backgroundColor: '#0D9488',
    borderRadius: 12,
    paddingVertical: 13,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  saveBtnText: { color: '#FFFFFF', fontSize: 14, fontWeight: '800' },
  passBtn: {
    marginTop: 16,
    backgroundColor: '#0F172A',
    borderRadius: 12,
    paddingVertical: 13,
    alignItems: 'center',
    justifyContent: 'center',
  },
  passBtnText: { color: '#FFFFFF', fontSize: 14, fontWeight: '800' },
  logoutBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 14,
    backgroundColor: '#FEF2F2',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#FECACA',
  },
  logoutText: { color: '#EF4444', fontSize: 14, fontWeight: '800' },
});
