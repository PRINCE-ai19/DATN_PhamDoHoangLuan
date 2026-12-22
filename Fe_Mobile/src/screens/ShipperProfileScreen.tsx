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
} from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import {
  Menu,
  ArrowLeft,
  User,
  Star,
  Package,
  ShieldCheck,
  Lock,
  Save,
  Camera,
} from 'lucide-react-native';
import { useAuth } from '../context/AuthContext';
import { resolveAssetUrl } from '../services/apiClient';
import { shipperFeaturesApi, ShipperProfileDetail } from '../services/shipperFeaturesApi';
import { ShipperDrawerModal } from '../components/ShipperDrawerModal';

export const ShipperProfileScreen: React.FC<any> = ({ navigation }) => {
  const { shipper, refreshShipperProfile } = useAuth();
  const [profile, setProfile] = useState<ShipperProfileDetail | null>(null);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [uploadingAvatar, setUploadingAvatar] = useState(false);
  const [drawerOpen, setDrawerOpen] = useState(false);

  // Form Profile
  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [licensePlate, setLicensePlate] = useState('');
  const [vehicleType, setVehicleType] = useState('');

  // Form Đổi mật khẩu
  const [oldPassword, setOldPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [changingPass, setChangingPass] = useState(false);

  const loadProfile = async () => {
    if (!shipper) return;
    setLoading(true);
    try {
      const data = await shipperFeaturesApi.getProfileDetail(shipper.id);
      setProfile(data);
      setFullName(data.fullName);
      setPhone(data.phone);
      setLicensePlate(data.licensePlate);
      setVehicleType(data.vehicleType);
    } catch {
      // Bỏ qua
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadProfile();
  }, [shipper?.id]);

  const pickAndUploadAvatar = async (source: 'library' | 'camera') => {
    if (!shipper) return;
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
          Alert.alert('Thiếu quyền', 'Vui lòng cấp quyền truy cập Thư viện ảnh để chọn ảnh đại diện.');
          return;
        }
      }

      const pickerOptions: ImagePicker.ImagePickerOptions = {
        mediaTypes: ['images'],
        allowsEditing: true,
        aspect: [1, 1],
        quality: 0.7,
      };

      const result =
        source === 'camera'
          ? await ImagePicker.launchCameraAsync(pickerOptions)
          : await ImagePicker.launchImageLibraryAsync(pickerOptions);

      if (result.canceled || !result.assets?.[0]) return;

      setUploadingAvatar(true);
      const res = await shipperFeaturesApi.uploadAvatar(shipper.id, result.assets[0]);
      setProfile((prev) => (prev ? { ...prev, avatarUrl: res.avatarUrl } : prev));
      await refreshShipperProfile();
      Alert.alert('Thành công', 'Đã cập nhật ảnh đại diện tài xế!');
    } catch (err: any) {
      Alert.alert('Lỗi', err?.message || 'Không thể tải ảnh đại diện lên máy chủ.');
    } finally {
      setUploadingAvatar(false);
    }
  };

  const handleAvatarPress = () => {
    if (uploadingAvatar) return;
    if (Platform.OS === 'web') {
      pickAndUploadAvatar('library');
      return;
    }
    Alert.alert('Đổi ảnh đại diện', 'Chọn ảnh giao diện cho tài xế', [
      { text: 'Chọn từ thư viện', onPress: () => pickAndUploadAvatar('library') },
      { text: 'Chụp ảnh mới', onPress: () => pickAndUploadAvatar('camera') },
      { text: 'Hủy', style: 'cancel' },
    ]);
  };

  const avatarUri = resolveAssetUrl(profile?.avatarUrl || shipper?.avatarUrl);

  const handleUpdateProfile = async () => {
    if (!fullName.trim() || !phone.trim()) {
      Alert.alert('Lỗi', 'Họ tên và Số điện thoại không được để trống!');
      return;
    }
    setSaving(true);
    try {
      await shipperFeaturesApi.updateProfile(shipper!.id, {
        fullName: fullName.trim(),
        phone: phone.trim(),
        licensePlate: licensePlate.trim(),
        vehicleType: vehicleType.trim(),
      });
      await refreshShipperProfile();
      Alert.alert('Thành công', 'Đã cập nhật hồ sơ cá nhân!');
      loadProfile();
    } catch (err: any) {
      Alert.alert('Lỗi', err?.response?.data?.message || 'Không thể cập nhật hồ sơ');
    } finally {
      setSaving(false);
    }
  };

  const handleChangePassword = async () => {
    if (!oldPassword || !newPassword) {
      Alert.alert('Lỗi', 'Vui lòng nhập mật khẩu cũ và mới!');
      return;
    }
    setChangingPass(true);
    try {
      await shipperFeaturesApi.changePassword(shipper!.id, {
        oldPassword,
        newPassword,
      });
      setOldPassword('');
      setNewPassword('');
      Alert.alert('Thành công', 'Đổi mật khẩu thành công!');
    } catch (err: any) {
      Alert.alert('Lỗi', err?.response?.data?.message || 'Mật khẩu cũ không chính xác');
    } finally {
      setChangingPass(false);
    }
  };

  return (
    <View style={styles.container}>
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity style={styles.iconBtn} onPress={() => setDrawerOpen(true)}>
          <Menu size={24} color="#0F172A" />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Hồ Sơ Tài Xế</Text>
        <TouchableOpacity style={styles.iconBtn} onPress={() => navigation.navigate('OnlineMap')}>
          <ArrowLeft size={22} color="#475569" />
        </TouchableOpacity>
      </View>

      <ScrollView style={{ flex: 1, padding: 14 }}>
        {/* Thẻ Avatar & Thống kê tài xế */}
        <View style={styles.card}>
          <View style={styles.profileTop}>
            <TouchableOpacity
              style={styles.avatarWrapper}
              onPress={handleAvatarPress}
              activeOpacity={0.8}
              disabled={uploadingAvatar}
            >
              <View style={styles.avatar}>
                {avatarUri ? (
                  <Image source={{ uri: avatarUri }} style={styles.avatarImg} />
                ) : (
                  <User size={36} color="#FFFFFF" />
                )}
                {uploadingAvatar && (
                  <View style={styles.avatarLoadingOverlay}>
                    <ActivityIndicator color="#FFFFFF" size="small" />
                  </View>
                )}
              </View>
              <View style={styles.cameraBadge}>
                <Camera size={12} color="#FFFFFF" />
              </View>
            </TouchableOpacity>
            <View style={{ flex: 1, marginLeft: 14 }}>
              <Text style={styles.name}>{profile?.fullName || 'Tài xế Shipper'}</Text>
              <Text style={styles.username}>@{profile?.username}</Text>
              <TouchableOpacity onPress={handleAvatarPress} disabled={uploadingAvatar}>
                <Text style={styles.changeAvatarLink}>
                  {uploadingAvatar ? 'Đang tải ảnh lên...' : 'Đổi ảnh đại diện'}
                </Text>
              </TouchableOpacity>
              <View style={styles.badgeRow}>
                <View style={styles.ratingBadge}>
                  <Star size={13} color="#D97706" fill="#F59E0B" />
                  <Text style={styles.ratingText}>{profile?.rating.toFixed(1) || '5.0'}</Text>
                </View>
                <View style={styles.orderBadge}>
                  <Package size={13} color="#0F766E" />
                  <Text style={styles.orderBadgeText}>{profile?.totalCompletedOrders || 0} đơn</Text>
                </View>
              </View>
            </View>
          </View>
        </View>

        {/* Form Cập nhật thông tin */}
        <View style={[styles.card, { marginTop: 14 }]}>
          <Text style={styles.sectionTitle}>Thông Tin Cá Nhân & Phương Tiện</Text>

          <Text style={styles.label}>Họ và tên</Text>
          <TextInput
            style={styles.input}
            value={fullName}
            onChangeText={setFullName}
            placeholder="Họ tên tài xế"
          />

          <Text style={styles.label}>Số điện thoại</Text>
          <TextInput
            style={styles.input}
            value={phone}
            onChangeText={setPhone}
            placeholder="Số điện thoại"
            keyboardType="phone-pad"
          />

          <Text style={styles.label}>Biển số xe</Text>
          <TextInput
            style={styles.input}
            value={licensePlate}
            onChangeText={setLicensePlate}
            placeholder="VD: 59-X1 123.45"
          />

          <Text style={styles.label}>Loại phương tiện</Text>
          <TextInput
            style={styles.input}
            value={vehicleType}
            onChangeText={setVehicleType}
            placeholder="VD: Xe máy Honda Wave"
          />

          <TouchableOpacity
            style={styles.saveBtn}
            onPress={handleUpdateProfile}
            disabled={saving}
          >
            {saving ? (
              <ActivityIndicator color="#FFFFFF" />
            ) : (
              <>
                <Save size={16} color="#FFFFFF" />
                <Text style={styles.saveBtnText}>LƯU THAY ĐỔI</Text>
              </>
            )}
          </TouchableOpacity>
        </View>

        {/* Form Đổi mật khẩu */}
        <View style={[styles.card, { marginTop: 14, marginBottom: 30 }]}>
          <Text style={styles.sectionTitle}>Bảo Mật & Đổi Mật Khẩu</Text>

          <Text style={styles.label}>Mật khẩu hiện tại</Text>
          <TextInput
            style={styles.input}
            value={oldPassword}
            onChangeText={setOldPassword}
            placeholder="Nhập mật khẩu hiện tại"
            secureTextEntry
          />

          <Text style={styles.label}>Mật khẩu mới</Text>
          <TextInput
            style={styles.input}
            value={newPassword}
            onChangeText={setNewPassword}
            placeholder="Nhập mật khẩu mới"
            secureTextEntry
          />

          <TouchableOpacity
            style={[styles.saveBtn, { backgroundColor: '#334155' }]}
            onPress={handleChangePassword}
            disabled={changingPass}
          >
            {changingPass ? (
              <ActivityIndicator color="#FFFFFF" />
            ) : (
              <>
                <Lock size={16} color="#FFFFFF" />
                <Text style={styles.saveBtnText}>ĐỔI MẬT KHẨU</Text>
              </>
            )}
          </TouchableOpacity>
        </View>
      </ScrollView>

      <ShipperDrawerModal
        visible={drawerOpen}
        onClose={() => setDrawerOpen(false)}
        navigation={navigation}
        currentRoute="ShipperProfile"
      />
    </View>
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
    paddingHorizontal: 14,
    borderBottomWidth: 1,
    borderBottomColor: '#E2E8F0',
    marginTop: 40,
  },
  iconBtn: { padding: 6 },
  headerTitle: { fontSize: 17, fontWeight: '800', color: '#0F172A' },
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 16,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  profileTop: { flexDirection: 'row', alignItems: 'center' },
  avatarWrapper: {
    position: 'relative',
  },
  avatar: {
    width: 68,
    height: 68,
    borderRadius: 34,
    backgroundColor: '#0F766E',
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  avatarImg: {
    width: '100%',
    height: '100%',
  },
  avatarLoadingOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'rgba(15, 23, 42, 0.5)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  cameraBadge: {
    position: 'absolute',
    right: -2,
    bottom: -2,
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: '#0284C7',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderColor: '#FFFFFF',
  },
  changeAvatarLink: {
    fontSize: 12,
    fontWeight: '700',
    color: '#0284C7',
    marginTop: 4,
  },
  name: { fontSize: 18, fontWeight: '900', color: '#0F172A' },
  username: { fontSize: 13, color: '#64748B', marginTop: 2 },
  badgeRow: { flexDirection: 'row', gap: 8, marginTop: 8 },
  ratingBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#FEF3C7',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 8,
  },
  ratingText: { fontSize: 12, fontWeight: '800', color: '#B45309' },
  orderBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#CCFBF1',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 8,
  },
  orderBadgeText: { fontSize: 12, fontWeight: '800', color: '#0F766E' },
  sectionTitle: { fontSize: 15, fontWeight: '800', color: '#0F172A', marginBottom: 10 },
  label: { fontSize: 12, fontWeight: '700', color: '#475569', marginTop: 8, marginBottom: 4 },
  input: {
    borderWidth: 1,
    borderColor: '#CBD5E1',
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 9,
    fontSize: 14,
  },
  saveBtn: {
    backgroundColor: '#0F766E',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 12,
    borderRadius: 12,
    marginTop: 16,
  },
  saveBtnText: { color: '#FFFFFF', fontSize: 13, fontWeight: '800' },
});
