import React, { useEffect, useState } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  ScrollView,
  ActivityIndicator,
} from 'react-native';
import {
  ArrowLeft,
  CheckCircle2,
  MapPin,
  Package,
  Clock,
  Route,
  DollarSign,
  AlertCircle,
} from 'lucide-react-native';
import { shipperEarningApi, ShipperEarningDetail } from '../services/shipperEarningApi';

const formatVnd = (amount: number) => `${Math.round(amount || 0).toLocaleString('vi-VN')}đ`;

export const EarningDetailScreen: React.FC<any> = ({ route, navigation }) => {
  const earningId: number = route.params?.earningId;
  const [detail, setDetail] = useState<ShipperEarningDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadDetail = async () => {
    if (!earningId) {
      setError('Không tìm thấy mã giao dịch thu nhập.');
      setLoading(false);
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const data = await shipperEarningApi.getDetail(earningId);
      setDetail(data);
    } catch (err: any) {
      setError(err?.response?.data?.message || 'Không thể tải chi tiết thu nhập đơn hàng.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadDetail();
  }, [earningId]);

  return (
    <View style={styles.container}>
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity style={styles.backBtn} onPress={() => navigation.goBack()}>
          <ArrowLeft size={22} color="#0F172A" />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Chi tiết thu nhập</Text>
        <View style={{ width: 34 }} />
      </View>

      {loading ? (
        <View style={styles.centerBox}>
          <ActivityIndicator size="large" color="#0F766E" />
          <Text style={styles.stateText}>Đang tải chi tiết giao dịch...</Text>
        </View>
      ) : error ? (
        <View style={styles.centerBox}>
          <AlertCircle size={40} color="#DC2626" />
          <Text style={styles.errorText}>{error}</Text>
          <TouchableOpacity style={styles.retryBtn} onPress={loadDetail}>
            <Text style={styles.retryBtnText}>Thử lại</Text>
          </TouchableOpacity>
        </View>
      ) : detail ? (
        <ScrollView contentContainerStyle={styles.scrollContent}>
          {/* Hero Card: Thu nhập thực nhận */}
          <View style={styles.heroCard}>
            <View style={styles.statusBadge}>
              <CheckCircle2 size={15} color="#059669" />
              <Text style={styles.statusBadgeText}>
                {detail.status === 'Completed' || detail.status === 'Delivered'
                  ? 'Hoàn thành'
                  : detail.status === 'Paid'
                  ? 'Đã thanh toán'
                  : detail.status === 'Pending'
                  ? 'Đang xử lý'
                  : detail.status}
              </Text>
            </View>
            <Text style={styles.heroLabel}>Thu nhập thực tế Shipper nhận được</Text>
            <Text style={styles.heroAmount}>+{formatVnd(detail.shipperEarning)}</Text>
            <Text style={styles.orderCodeText}>Đơn hàng {detail.orderCode}</Text>
          </View>

          {/* Thông tin lộ trình */}
          <View style={styles.card}>
            <Text style={styles.sectionTitle}>Thông tin chuyến giao</Text>

            <View style={styles.infoRow}>
              <Clock size={16} color="#64748B" />
              <Text style={styles.infoLabel}>Thời gian hoàn thành</Text>
              <Text style={styles.infoValue}>
                {new Date(detail.completedAt).toLocaleString('vi-VN')}
              </Text>
            </View>

            {!!detail.packageName && (
              <View style={styles.infoRow}>
                <Package size={16} color="#64748B" />
                <Text style={styles.infoLabel}>Gói hàng</Text>
                <Text style={styles.infoValue} numberOfLines={1}>
                  {detail.packageName}
                </Text>
              </View>
            )}

            <View style={styles.infoRow}>
              <Route size={16} color="#64748B" />
              <Text style={styles.infoLabel}>Khoảng cách giao hàng</Text>
              <Text style={styles.infoValue}>{detail.distanceKm} km</Text>
            </View>

            <View style={styles.divider} />

            <View style={styles.addressBlock}>
              <View style={styles.addrRow}>
                <View style={styles.pickupDot} />
                <View style={{ flex: 1 }}>
                  <Text style={styles.addrLabel}>Điểm lấy hàng</Text>
                  <Text style={styles.addrValue}>{detail.pickupAddress || 'Chưa cập nhật'}</Text>
                </View>
              </View>

              <View style={styles.connector} />

              <View style={styles.addrRow}>
                <MapPin size={16} color="#EA580C" />
                <View style={{ flex: 1 }}>
                  <Text style={styles.addrLabel}>Điểm giao hàng</Text>
                  <Text style={styles.addrValue}>{detail.deliveryAddress || 'Chưa cập nhật'}</Text>
                </View>
              </View>
            </View>
          </View>

          {/* Chi tiết tài chính */}
          <View style={styles.card}>
            <View style={styles.sectionHeaderRow}>
              <DollarSign size={18} color="#0F766E" />
              <Text style={styles.sectionTitle}>Chi tiết tính thu nhập</Text>
            </View>

            <View style={styles.financeRow}>
              <Text style={styles.financeLabel}>Phí giao hàng</Text>
              <Text style={styles.financeValue}>{formatVnd(detail.deliveryFee)}</Text>
            </View>

            <View style={styles.financeRow}>
              <Text style={styles.financeLabel}>Phí nền tảng</Text>
              <Text style={[styles.financeValue, { color: '#64748B' }]}>
                -{formatVnd(detail.platformFee)}
              </Text>
            </View>

            <View style={styles.divider} />

            <View style={styles.financeRow}>
              <Text style={styles.totalLabel}>Thu nhập Shipper</Text>
              <Text style={styles.totalValue}>+{formatVnd(detail.shipperEarning)}</Text>
            </View>
          </View>
        </ScrollView>
      ) : null}
    </View>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#F8FAFC' },
  header: {
    height: 56,
    marginTop: 40,
    backgroundColor: '#FFFFFF',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 14,
    borderBottomWidth: 1,
    borderBottomColor: '#E2E8F0',
  },
  backBtn: { padding: 6 },
  headerTitle: { fontSize: 17, fontWeight: '800', color: '#0F172A' },
  scrollContent: { padding: 14, gap: 14, paddingBottom: 32 },
  centerBox: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24, gap: 10 },
  stateText: { fontSize: 14, color: '#64748B', fontWeight: '600' },
  errorText: { fontSize: 14, color: '#DC2626', textAlign: 'center', fontWeight: '600' },
  retryBtn: {
    marginTop: 6,
    backgroundColor: '#0F766E',
    paddingHorizontal: 18,
    paddingVertical: 10,
    borderRadius: 10,
  },
  retryBtnText: { color: '#FFFFFF', fontWeight: '700', fontSize: 13 },
  heroCard: {
    backgroundColor: '#0F766E',
    borderRadius: 18,
    padding: 20,
    alignItems: 'center',
    elevation: 4,
  },
  statusBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: '#ECFDF5',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
    marginBottom: 12,
  },
  statusBadgeText: { fontSize: 12, fontWeight: '700', color: '#059669' },
  heroLabel: { fontSize: 13, color: '#CCFBF1', fontWeight: '600' },
  heroAmount: { fontSize: 30, fontWeight: '900', color: '#FFFFFF', marginTop: 6 },
  orderCodeText: { fontSize: 13, color: '#99F6E4', fontWeight: '700', marginTop: 6 },
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 16,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    elevation: 2,
  },
  sectionHeaderRow: { flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 12 },
  sectionTitle: { fontSize: 15, fontWeight: '800', color: '#0F172A', marginBottom: 10 },
  infoRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingVertical: 6,
  },
  infoLabel: { fontSize: 13, color: '#64748B', flex: 1 },
  infoValue: { fontSize: 13, fontWeight: '700', color: '#0F172A', maxWidth: '52%', textAlign: 'right' },
  divider: { height: 1, backgroundColor: '#F1F5F9', marginVertical: 12 },
  addressBlock: { gap: 4 },
  addrRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 10 },
  pickupDot: {
    width: 12,
    height: 12,
    borderRadius: 6,
    backgroundColor: '#0F766E',
    marginTop: 4,
    marginLeft: 2,
  },
  connector: { width: 2, height: 18, backgroundColor: '#CBD5E1', marginLeft: 7, marginVertical: 2 },
  addrLabel: { fontSize: 11, color: '#64748B', fontWeight: '600' },
  addrValue: { fontSize: 13, color: '#0F172A', fontWeight: '600', marginTop: 2 },
  financeRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 6,
  },
  financeLabel: { fontSize: 13, color: '#475569', fontWeight: '600' },
  financeValue: { fontSize: 14, color: '#0F172A', fontWeight: '700' },
  totalLabel: { fontSize: 15, color: '#0F172A', fontWeight: '800' },
  totalValue: { fontSize: 18, color: '#059669', fontWeight: '900' },
});
