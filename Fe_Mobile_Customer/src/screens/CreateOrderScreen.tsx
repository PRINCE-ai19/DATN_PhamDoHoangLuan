import React, { useEffect, useRef, useState } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  ScrollView,
  ActivityIndicator,
  Alert,
} from 'react-native';
import { ArrowLeft, ArrowUpDown, MapPin, Search } from 'lucide-react-native';
import { useAuth } from '../context/AuthContext';
import { customerApi } from '../services/customerApi';

interface GeocodeSuggestion {
  displayName: string;
  lat: number;
  lng: number;
}

const formatPhotonFeature = (f: any): GeocodeSuggestion | null => {
  const p = f?.properties || {};
  const coords = f?.geometry?.coordinates;
  if (!Array.isArray(coords) || coords.length < 2) return null;
  const lng = Number(coords[0]);
  const lat = Number(coords[1]);
  if (Number.isNaN(lat) || Number.isNaN(lng)) return null;

  const parts = [
    p.name,
    p.housenumber && p.street ? `${p.housenumber} ${p.street}` : p.street,
    p.district,
    p.city || p.state,
  ].filter((v, i, arr) => Boolean(v) && arr.indexOf(v) === i);

  const displayName = parts.join(', ');
  if (!displayName) return null;
  return { displayName, lat, lng };
};

const queryPhoton = async (q: string): Promise<GeocodeSuggestion[]> => {
  const url =
    `https://photon.komoot.io/api/?q=${encodeURIComponent(q)}` +
    `&lat=10.7769&lon=106.7009&bbox=106.35,10.37,107.02,11.16&limit=5`;
  const res = await fetch(url, {
    headers: { 'User-Agent': 'DeliveryCustomerApp/1.0', Accept: 'application/json' },
  });
  if (!res.ok) return [];
  const data = await res.json();
  if (!Array.isArray(data?.features)) return [];
  return data.features
    .map(formatPhotonFeature)
    .filter((item: GeocodeSuggestion | null): item is GeocodeSuggestion => item !== null);
};

const searchNominatim = async (query: string): Promise<GeocodeSuggestion[]> => {
  const trimmed = query.trim();
  if (trimmed.length < 3) return [];
  try {
    // 1. Ưu tiên Photon (OpenStreetMap) trong phạm vi TP.HCM
    // Nếu người dùng nhập kèm tên quận cũ sau dấu phẩy (VD: "Landmark 81, Bình Thạnh")
    // thì thử tìm phần tên địa điểm trước dấu phẩy trước để tránh lệch sau đợt sáp nhập phường OSM
    const primaryPart = trimmed.includes(',') ? trimmed.split(',')[0].trim() : '';
    let results = await queryPhoton(primaryPart.length >= 3 ? primaryPart : trimmed);
    if (results.length === 0 && primaryPart) {
      results = await queryPhoton(trimmed);
    }
    if (results.length > 0) return results;

    // 2. Fallback sang Nominatim nếu Photon không có kết quả
    const url =
      `https://nominatim.openstreetmap.org/search?format=jsonv2&limit=5&countrycodes=vn` +
      `&bounded=1&viewbox=106.35,11.16,107.02,10.37&accept-language=vi&q=${encodeURIComponent(
        primaryPart.length >= 3 ? primaryPart : trimmed
      )}`;
    const res = await fetch(url, {
      headers: {
        'User-Agent': 'DeliveryCustomerApp/1.0',
        Accept: 'application/json',
      },
    });
    if (!res.ok) return [];
    const data = await res.json();
    if (!Array.isArray(data)) return [];
    return data
      .map((item: any) => ({
        displayName: String(item.display_name || ''),
        lat: parseFloat(item.lat),
        lng: parseFloat(item.lon),
      }))
      .filter((s) => s.displayName && !Number.isNaN(s.lat) && !Number.isNaN(s.lng));
  } catch {
    return [];
  }
};

const PRESET_PICKUPS = [
  {
    name: '236A/6 Lê Văn Sỹ (Tân Bình)',
    address: '236A/6 Lê Văn Sỹ, Phường Tân Sơn Hòa, Tân Bình, TP.HCM',
    lat: 10.7954,
    lng: 106.6669,
  },
  {
    name: '324 Lê Văn Sỹ (Tân Bình)',
    address: '324-328 Lê Văn Sỹ, Phường Tân Sơn Hòa, Tân Bình, TP.HCM',
    lat: 10.7972905,
    lng: 106.6642293,
  },
  {
    name: '128 Trần Quang Diệu (Q.3)',
    address: '128 Trần Quang Diệu, Nhiêu Lộc, Hồ Chí Minh 72112, Vietnam',
    lat: 10.7901,
    lng: 106.6781,
  },
  {
    name: 'Chợ Bến Thành (Q.1)',
    address: 'Công trường Quách Thị Trang, Phường Bến Thành, Quận 1, TP.HCM',
    lat: 10.772,
    lng: 106.6987,
  },
];

const PRESET_DESTINATIONS = [
  {
    name: 'Gần đây (CV Hoàng Văn Thụ)',
    address: 'RM28+C2 Hoang Van Thu Park, Đường Hoàng Văn Thụ, Tân Bình, TP.HCM',
    lat: 10.80038,
    lng: 106.66510,
    distKm: 0.5,
  },
  {
    name: 'Hòa Hưng (CMT8)',
    address: '120 Cách Mạng Tháng Tám, Hòa Hưng, Hồ Chí Minh, Vietnam',
    lat: 10.7845,
    lng: 106.6695,
    distKm: 1.8,
  },
  {
    name: 'Quận 1 (Lê Lợi)',
    address: '45 Lê Lợi, Sài Gòn, Hồ Chí Minh, Vietnam',
    lat: 10.7741,
    lng: 106.7005,
    distKm: 4.5,
  },
  {
    name: 'Phú Nhuận (Phan Xích Long)',
    address: '180 Phan Xích Long, Phường 2, Phú Nhuận, TP.HCM',
    lat: 10.7979,
    lng: 106.6889,
    distKm: 2.5,
  },
];

export const CreateOrderScreen: React.FC<any> = ({ navigation }) => {
  const { customer, user } = useAuth();
  const [pickupAddress, setPickupAddress] = useState(PRESET_PICKUPS[0].address);
  const [pickupLat, setPickupLat] = useState(PRESET_PICKUPS[0].lat);
  const [pickupLng, setPickupLng] = useState(PRESET_PICKUPS[0].lng);

  const [deliveryAddress, setDeliveryAddress] = useState(PRESET_DESTINATIONS[0].address);
  const [deliveryLat, setDeliveryLat] = useState(PRESET_DESTINATIONS[0].lat);
  const [deliveryLng, setDeliveryLng] = useState(PRESET_DESTINATIONS[0].lng);
  const [estimatedDist, setEstimatedDist] = useState(PRESET_DESTINATIONS[0].distKm);

  // Autocomplete & Geocoding (OpenStreetMap Nominatim) khi người dùng tự gõ địa chỉ
  const [activeSearchField, setActiveSearchField] = useState<'pickup' | 'delivery' | null>(null);
  const [suggestions, setSuggestions] = useState<GeocodeSuggestion[]>([]);
  const [searchingAddr, setSearchingAddr] = useState(false);
  const [pickupSynced, setPickupSynced] = useState(true);
  const [deliverySynced, setDeliverySynced] = useState(true);
  const searchTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const triggerAddressSearch = (field: 'pickup' | 'delivery', text: string) => {
    setActiveSearchField(field);
    if (searchTimerRef.current) clearTimeout(searchTimerRef.current);

    if (text.trim().length < 3) {
      setSuggestions([]);
      setSearchingAddr(false);
      return;
    }

    setSearchingAddr(true);
    searchTimerRef.current = setTimeout(async () => {
      const results = await searchNominatim(text);
      setSuggestions(results);
      setSearchingAddr(false);
    }, 500);
  };

  useEffect(() => {
    return () => {
      if (searchTimerRef.current) clearTimeout(searchTimerRef.current);
    };
  }, []);

  const handleSelectSuggestion = (field: 'pickup' | 'delivery', item: GeocodeSuggestion) => {
    if (field === 'pickup') {
      setPickupAddress(item.displayName);
      setPickupLat(item.lat);
      setPickupLng(item.lng);
      setPickupSynced(true);
    } else {
      setDeliveryAddress(item.displayName);
      setDeliveryLat(item.lat);
      setDeliveryLng(item.lng);
      setDeliverySynced(true);
    }
    setSuggestions([]);
    setActiveSearchField(null);
  };

  const handleSwapAddresses = () => {
    const prevPickupAddr = pickupAddress;
    const prevPickupLat = pickupLat;
    const prevPickupLng = pickupLng;
    const prevPickupSynced = pickupSynced;

    setPickupAddress(deliveryAddress);
    setPickupLat(deliveryLat);
    setPickupLng(deliveryLng);
    setPickupSynced(deliverySynced);

    setDeliveryAddress(prevPickupAddr);
    setDeliveryLat(prevPickupLat);
    setDeliveryLng(prevPickupLng);
    setDeliverySynced(prevPickupSynced);
    setSuggestions([]);
    setActiveSearchField(null);
  };

  const [receiverName, setReceiverName] = useState('');
  const [receiverPhone, setReceiverPhone] = useState('');
  const [phoneError, setPhoneError] = useState('');
  const [packageName, setPackageName] = useState('');
  const [codAmount, setCodAmount] = useState('');

  const isValidVietnamPhone = (phone: string) => /^0(3|5|7|8|9)\d{8}$/.test(phone);

  const handleChangePhone = (text: string) => {
    const digitsOnly = text.replace(/\D/g, '').slice(0, 10);
    setReceiverPhone(digitsOnly);
    if (phoneError) {
      setPhoneError('');
    }
  };

  const handleBlurPhone = () => {
    const trimmed = receiverPhone.trim();
    if (!trimmed) {
      setPhoneError('');
      return;
    }
    if (!isValidVietnamPhone(trimmed)) {
      setPhoneError('Số điện thoại không hợp lệ.');
    } else {
      setPhoneError('');
    }
  };

  const handleChangeCodAmount = (text: string) => {
    const digitsOnly = text.replace(/\D/g, '');
    if (!digitsOnly) {
      setCodAmount('');
      return;
    }
    const normalized = digitsOnly.replace(/^0+(?=\d)/, '');
    const formatted = normalized.replace(/\B(?=(\d{3})+(?!\d))/g, ',');
    setCodAmount(formatted);
  };
  const [feeQuote, setFeeQuote] = useState<{
    distanceKm: number;
    baseFee: number;
    pricePerKm: number;
    deliveryFee: number;
  } | null>(null);
  const [calculatingFee, setCalculatingFee] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    let active = true;
    const fetchQuote = async () => {
      setCalculatingFee(true);
      try {
        const res = await customerApi.calculateDeliveryFee({
          pickupLatitude: pickupLat,
          pickupLongitude: pickupLng,
          deliveryLatitude: deliveryLat,
          deliveryLongitude: deliveryLng,
        });
        if (active) {
          setFeeQuote(res);
          setEstimatedDist(res.distanceKm);
        }
      } catch {
        // Backend vẫn sẽ tự tính lại chính xác khi tạo đơn
      } finally {
        if (active) setCalculatingFee(false);
      }
    };
    fetchQuote();
    return () => {
      active = false;
    };
  }, [pickupLat, pickupLng, deliveryLat, deliveryLng]);

  const handleCreateAndFindShippers = async () => {
    if (!customer || !user) return;
    if (!pickupAddress.trim() || !deliveryAddress.trim() || !receiverName.trim() || !receiverPhone.trim()) {
      Alert.alert('Thiếu thông tin', 'Vui lòng nhập đầy đủ địa chỉ và thông tin người nhận.');
      return;
    }

    if (!isValidVietnamPhone(receiverPhone.trim())) {
      const msg = 'Số điện thoại không hợp lệ.';
      setPhoneError(msg);
      Alert.alert('Số điện thoại không hợp lệ', 'Vui lòng kiểm tra lại số điện thoại người nhận.');
      return;
    }

    setSubmitting(true);
    try {
      // Nếu người dùng gõ tay địa chỉ mà chưa bấm chọn từ danh sách gợi ý -> tự động tìm tọa độ thật
      let finalPickupLat = pickupLat;
      let finalPickupLng = pickupLng;
      let finalDeliveryLat = deliveryLat;
      let finalDeliveryLng = deliveryLng;

      if (!pickupSynced) {
        const res = await searchNominatim(pickupAddress);
        if (res.length > 0) {
          finalPickupLat = res[0].lat;
          finalPickupLng = res[0].lng;
          setPickupLat(finalPickupLat);
          setPickupLng(finalPickupLng);
          setPickupSynced(true);
        }
      }

      if (!deliverySynced) {
        const res = await searchNominatim(deliveryAddress);
        if (res.length > 0) {
          finalDeliveryLat = res[0].lat;
          finalDeliveryLng = res[0].lng;
          setDeliveryLat(finalDeliveryLat);
          setDeliveryLng(finalDeliveryLng);
          setDeliverySynced(true);
        }
      }

      const shippingFee = feeQuote?.deliveryFee ?? 0;
      const created = await customerApi.createOrder({
        customerId: customer.id,
        senderName: user.fullName || customer.fullName,
        senderPhone: customer.phoneNumber || '0901112233',
        pickupAddress: pickupAddress.trim(),
        pickupLat: finalPickupLat,
        pickupLng: finalPickupLng,
        receiverName: receiverName.trim(),
        receiverPhone: receiverPhone.trim(),
        deliveryAddress: deliveryAddress.trim(),
        deliveryLat: finalDeliveryLat,
        deliveryLng: finalDeliveryLng,
        packageName: packageName.trim() || 'Hàng hóa tiêu chuẩn',
        weightKg: 1.5,
        codAmount: Number(codAmount.replace(/,/g, '')) || 0,
        shippingFee,
        estimatedDistanceKm: feeQuote?.distanceKm ?? estimatedDist,
      });

      // Chuyển thẳng sang màn hình Gợi ý Shipper ưu tiên (Weighted Scoring) giống Ảnh 4!
      navigation.replace('SuggestedShippers', { order: created });
    } catch (err: any) {
      Alert.alert('Lỗi tạo đơn', err?.response?.data?.message || err?.message || 'Không thể tạo đơn hàng.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <View style={styles.container}>
      {/* Header giống Ảnh 3: ← | Tạo đơn hàng | Huỷ */}
      <View style={styles.header}>
        <TouchableOpacity onPress={() => navigation.goBack()} style={{ padding: 6 }}>
          <ArrowLeft size={22} color="#0F172A" />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Tạo đơn hàng</Text>
        <TouchableOpacity onPress={() => navigation.goBack()} style={{ padding: 6 }}>
          <Text style={styles.cancelText}>Huỷ</Text>
        </TouchableOpacity>
      </View>

      <ScrollView
        contentContainerStyle={{ padding: 16, gap: 14 }}
        keyboardShouldPersistTaps="handled"
      >
        {/* Khối Điểm nhận hàng & Điểm giao hàng giống Ảnh 3 */}
        <View style={styles.addressCard}>
          <View style={styles.addrBlockWrap}>
            <View style={{ flex: 1 }}>
              <View style={styles.addrRow}>
                <View style={styles.dotPickup} />
                <View style={{ flex: 1 }}>
                  <Text style={styles.addrLabel}>Điểm nhận hàng</Text>
                  <TextInput
                    style={styles.addrInput}
                    value={pickupAddress}
                    onChangeText={(text) => {
                      setPickupAddress(text);
                      setPickupSynced(false);
                      triggerAddressSearch('pickup', text);
                    }}
                    placeholder="Nhập địa chỉ lấy hàng (tự động tìm tọa độ)"
                  />
                </View>
              </View>

              <View style={styles.divider} />

              <View style={styles.addrRow}>
                <MapPin size={18} color="#EA580C" />
                <View style={{ flex: 1 }}>
                  <Text style={styles.addrLabel}>Điểm giao hàng</Text>
                  <TextInput
                    style={styles.addrInput}
                    value={deliveryAddress}
                    onChangeText={(text) => {
                      setDeliveryAddress(text);
                      setDeliverySynced(false);
                      triggerAddressSearch('delivery', text);
                    }}
                    placeholder="Nhập địa chỉ giao hàng (tự động tìm tọa độ)"
                  />
                </View>
              </View>
            </View>

            <TouchableOpacity
              style={styles.swapBtn}
              onPress={handleSwapAddresses}
              activeOpacity={0.75}
              accessibilityLabel="Đổi điểm nhận và điểm giao hàng"
            >
              <ArrowUpDown size={18} color="#0D9488" />
            </TouchableOpacity>
          </View>

          {/* Danh sách gợi ý địa chỉ thực tế từ OpenStreetMap khi người dùng gõ tay */}
          {activeSearchField && (searchingAddr || suggestions.length > 0) && (
            <View style={styles.suggestionBox}>
              <View style={styles.suggestionHeader}>
                <Search size={13} color="#0D9488" />
                <Text style={styles.suggestionHeaderText}>
                  {searchingAddr
                    ? 'Đang tìm địa chỉ...'
                    : `Chọn ${activeSearchField === 'pickup' ? 'điểm nhận' : 'điểm giao'} chính xác:`}
                </Text>
                <TouchableOpacity
                  onPress={() => {
                    setSuggestions([]);
                    setActiveSearchField(null);
                  }}
                >
                  <Text style={styles.suggestionCloseText}>Đóng</Text>
                </TouchableOpacity>
              </View>
              {suggestions.map((item, idx) => (
                <TouchableOpacity
                  key={`${item.lat}-${item.lng}-${idx}`}
                  style={styles.suggestionItem}
                  onPress={() => handleSelectSuggestion(activeSearchField, item)}
                >
                  <MapPin
                    size={14}
                    color={activeSearchField === 'pickup' ? '#0D9488' : '#EA580C'}
                  />
                  <Text style={styles.suggestionItemText} numberOfLines={2}>
                    {item.displayName}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>
          )}

          {/* Chọn nhanh điểm nhận hàng (theo vị trí 4 Shipper) */}
          <Text style={styles.presetSectionLabel}>Gợi ý điểm nhận hàng:</Text>
          <View style={styles.presetRow}>
            {PRESET_PICKUPS.map((p) => (
              <TouchableOpacity
                key={p.name}
                style={[
                  styles.presetChip,
                  pickupAddress === p.address && styles.presetChipActive,
                ]}
                onPress={() => {
                  setPickupAddress(p.address);
                  setPickupLat(p.lat);
                  setPickupLng(p.lng);
                  setPickupSynced(true);
                  setSuggestions([]);
                  setActiveSearchField(null);
                }}
              >
                <Text
                  style={[
                    styles.presetChipText,
                    pickupAddress === p.address && { color: '#FFFFFF' },
                  ]}
                >
                  {p.name}
                </Text>
              </TouchableOpacity>
            ))}
          </View>

          {/* Chọn nhanh điểm giao mẫu tại TP.HCM cho tiện Demo */}
          <Text style={styles.presetSectionLabel}>Gợi ý điểm giao hàng:</Text>
          <View style={styles.presetRow}>
            {PRESET_DESTINATIONS.map((p) => (
              <TouchableOpacity
                key={p.name}
                style={[
                  styles.presetChip,
                  deliveryAddress === p.address && styles.presetChipDeliveryActive,
                ]}
                onPress={() => {
                  setDeliveryAddress(p.address);
                  setDeliveryLat(p.lat);
                  setDeliveryLng(p.lng);
                  setEstimatedDist(p.distKm);
                  setDeliverySynced(true);
                  setSuggestions([]);
                  setActiveSearchField(null);
                }}
              >
                <Text
                  style={[
                    styles.presetChipText,
                    deliveryAddress === p.address && { color: '#FFFFFF' },
                  ]}
                >
                  {p.name}
                </Text>
              </TouchableOpacity>
            ))}
          </View>
        </View>

        {/* Các ô nhập thông tin người nhận viền bo tròn sạch sẽ giống Ảnh 3 */}
        <View style={styles.fieldBox}>
          <Text style={styles.fieldLabel}>Người nhận</Text>
          <TextInput
            style={styles.fieldInput}
            value={receiverName}
            onChangeText={setReceiverName}
            placeholder="Nhập tên người nhận"
          />
        </View>

        <View style={[styles.fieldBox, phoneError ? { borderColor: '#EF4444' } : null]}>
          <Text style={[styles.fieldLabel, phoneError ? { color: '#DC2626' } : null]}>
            Số điện thoại người nhận
          </Text>
          <TextInput
            style={styles.fieldInput}
            value={receiverPhone}
            onChangeText={handleChangePhone}
            onBlur={handleBlurPhone}
            keyboardType="phone-pad"
            maxLength={10}
            placeholder="Nhập số điện thoại"
          />
          {phoneError ? (
            <Text style={{ color: '#DC2626', fontSize: 11.5, marginTop: 4, fontWeight: '600' }}>
              {phoneError}
            </Text>
          ) : null}
        </View>

        <View style={styles.fieldBox}>
          <Text style={styles.fieldLabel}>Tên hàng hóa</Text>
          <TextInput
            style={styles.fieldInput}
            value={packageName}
            onChangeText={setPackageName}
            placeholder="Ví dụ: Quần áo, tài liệu..."
          />
        </View>

        <View style={styles.fieldBox}>
          <Text style={styles.fieldLabel}>Tiền thu hộ COD (VNĐ)</Text>
          <TextInput
            style={styles.fieldInput}
            value={codAmount}
            onChangeText={handleChangeCodAmount}
            keyboardType="numeric"
            placeholder="0"
          />
        </View>

        <View style={{
          backgroundColor: '#ECFDF5',
          borderRadius: 12,
          padding: 12,
          borderWidth: 1,
          borderColor: '#A7F3D0',
          marginTop: 6,
          marginBottom: 12,
        }}>
          <Text style={{ fontSize: 12, fontWeight: '700', color: '#065F46' }}>
            Ước tính phí giao hàng (từ hệ thống)
          </Text>
          {calculatingFee ? (
            <Text style={{ fontSize: 13, color: '#047857', marginTop: 4 }}>Đang tính khoảng cách & phí...</Text>
          ) : feeQuote ? (
            <View style={{ marginTop: 4, gap: 2 }}>
              <Text style={{ fontSize: 12, color: '#047857' }}>
                Khoảng cách: {feeQuote.distanceKm} km ({feeQuote.baseFee.toLocaleString('vi-VN')}đ + {feeQuote.pricePerKm.toLocaleString('vi-VN')}đ/km)
              </Text>
              <Text style={{ fontSize: 16, fontWeight: '900', color: '#059669' }}>
                Phí giao hàng: {feeQuote.deliveryFee.toLocaleString('vi-VN')}đ
              </Text>
            </View>
          ) : (
            <Text style={{ fontSize: 12, color: '#64748B', marginTop: 4 }}>
              Phí giao hàng sẽ được hệ thống tự động tính khi tạo đơn.
            </Text>
          )}
        </View>

        <TouchableOpacity
          style={styles.submitBtn}
          onPress={handleCreateAndFindShippers}
          disabled={submitting}
        >
          {submitting ? (
            <ActivityIndicator color="#FFFFFF" />
          ) : (
            <Text style={styles.submitText}>Tiếp tục • Tìm Tài Xế Gợi Ý</Text>
          )}
        </TouchableOpacity>
      </ScrollView>
    </View>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#FFFFFF' },
  header: {
    height: 56,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#E2E8F0',
  },
  headerTitle: { fontSize: 17, fontWeight: '800', color: '#0F172A' },
  cancelText: { fontSize: 14, fontWeight: '700', color: '#D97706' },
  addressCard: {
    backgroundColor: '#F8FAFC',
    borderRadius: 14,
    padding: 14,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  addrRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  addrBlockWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  swapBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: '#FFFFFF',
    borderWidth: 1.5,
    borderColor: '#CCFBF1',
    alignItems: 'center',
    justifyContent: 'center',
    elevation: 2,
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.1,
    shadowRadius: 3,
  },
  dotPickup: {
    width: 14,
    height: 14,
    borderRadius: 7,
    backgroundColor: '#14B8A6',
    borderWidth: 3,
    borderColor: '#CCFBF1',
    marginLeft: 2,
  },
  addrLabel: { fontSize: 11, color: '#94A3B8', fontWeight: '600' },
  addrInput: { fontSize: 14, color: '#0F172A', fontWeight: '600', paddingVertical: 4 },
  divider: { height: 1, backgroundColor: '#E2E8F0', marginVertical: 10, marginLeft: 26 },
  presetSectionLabel: {
    fontSize: 11,
    fontWeight: '700',
    color: '#64748B',
    marginTop: 10,
    marginBottom: 4,
  },
  presetRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  presetChip: {
    backgroundColor: '#E2E8F0',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 12,
  },
  presetChipActive: { backgroundColor: '#0D9488' },
  presetChipDeliveryActive: { backgroundColor: '#EA580C' },
  presetChipText: { fontSize: 11, fontWeight: '700', color: '#334155' },
  suggestionBox: {
    marginTop: 10,
    backgroundColor: '#FFFFFF',
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#CBD5E1',
    overflow: 'hidden',
  },
  suggestionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 7,
    backgroundColor: '#F1F5F9',
    borderBottomWidth: 1,
    borderBottomColor: '#E2E8F0',
  },
  suggestionHeaderText: {
    flex: 1,
    fontSize: 11,
    fontWeight: '700',
    color: '#475569',
  },
  suggestionCloseText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#0D9488',
  },
  suggestionItem: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8,
    paddingHorizontal: 10,
    paddingVertical: 9,
    borderBottomWidth: 1,
    borderBottomColor: '#F1F5F9',
  },
  suggestionItemText: {
    flex: 1,
    fontSize: 12,
    color: '#0F172A',
    lineHeight: 17,
  },
  fieldBox: {
    borderWidth: 1.5,
    borderColor: '#0D9488',
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingTop: 6,
    paddingBottom: 8,
  },
  fieldLabel: { fontSize: 11, color: '#0D9488', fontWeight: '700' },
  fieldInput: { fontSize: 14, color: '#0F172A', paddingVertical: 4 },
  submitBtn: {
    backgroundColor: '#0D9488',
    borderRadius: 12,
    paddingVertical: 15,
    alignItems: 'center',
    marginTop: 8,
  },
  submitText: { color: '#FFFFFF', fontSize: 15, fontWeight: '800' },
});
