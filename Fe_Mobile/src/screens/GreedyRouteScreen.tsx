import React, { useState } from 'react';
import {View,Text,FlatList,TouchableOpacity,StyleSheet,ActivityIndicator,Alert,} from 'react-native';
import {Route,Zap,MapPin,Phone,Clock,Navigation,Cpu,CheckCircle2,ArrowLeft,Menu} from 'lucide-react-native';
import { useAuth } from '../context/AuthContext';
import { shipperService } from '../services/shipperService';
import { OptimizeRouteResultDto, OptimizedRouteStopDto } from '../types';
import { ShipperDrawerModal } from '../components/ShipperDrawerModal';

export const GreedyRouteScreen: React.FC<any> = ({ navigation }) => {
  const { shipper } = useAuth();

  // Lưu kết quả trả về từ thuật toán Greedy ở Backend
  const [routeResult, setRouteResult] = useState<OptimizeRouteResultDto | null>(
    null
  );
  const [isOptimizing, setIsOptimizing] = useState<boolean>(false);
  const [drawerOpen, setDrawerOpen] = useState<boolean>(false);

  /**
   * HÀM KÍCH HOẠT THUẬT TOÁN THAM LAM (GREEDY ALGORITHM)
   * Gọi POST /api/shippers/{shipperId}/optimize-route
   */
  const handleOptimizeRoute = async () => {
    if (!shipper) return;

    setIsOptimizing(true);
    try {
      const result = await shipperService.optimizeRoute(shipper.id);
      setRouteResult(result);

      if (result.totalOrders === 0) {
        Alert.alert(
          'Chưa có đơn hàng cần tối ưu',
          'Hiện tại bạn không có đơn hàng nào đang ở trạng thái nhận giao (Assigned, Accepted, PickingUp, InTransit).'
        );
      }
    } catch (error: any) {
      Alert.alert(
        'Lỗi tối ưu lộ trình',
        error?.response?.data?.message ||
          'Không thể chạy thuật toán Greedy lúc này. Vui lòng kiểm tra kết nối Backend!'
      );
    } finally {
      setIsOptimizing(false);
    }
  };

  /**
   * HÀM RENDER TỪNG ĐIỂM DỪNG TRONG LỘ TRÌNH (SEQUENCE 1 -> 2 -> 3...)
   */
  const renderStopItem = ({
    item,
    index,
  }: {
    item: OptimizedRouteStopDto;
    index: number;
  }) => {
    const isLastStop =
      routeResult && index === routeResult.orderedStops.length - 1;

    return (
      <View style={styles.stopCard}>
        {/* Cột bên trái: Vòng tròn số thứ tự giao hàng (1, 2, 3...) và đường kẻ nối */}
        <View style={styles.sequenceColumn}>
          <View style={styles.sequenceCircle}>
            <Text style={styles.sequenceNumber}>{item.sequenceOrder}</Text>
          </View>
          {!isLastStop && <View style={styles.verticalLine} />}
        </View>

        {/* Cột bên phải: Thông tin chi tiết điểm dừng & Khoảng cách chặng */}
        <View style={styles.stopContent}>
          {/* Dòng 1: Thứ tự chặng + Mã đơn + Khoảng cách từ điểm trước đó */}
          <View style={styles.stopHeader}>
            <View>
              <Text style={styles.stopStepTitle}>
                Điểm giao thứ #{item.sequenceOrder}
              </Text>
              <Text style={styles.orderCode}>{item.orderCode}</Text>
            </View>

            <View style={styles.legBadge}>
              <Navigation size={12} color="#1D4ED8" />
              <Text style={styles.legBadgeText}>
                +{item.distanceFromPreviousKm} km (~
                {item.durationFromPreviousMinutes} phút)
              </Text>
            </View>
          </View>

          {/* Dòng 2: Tên kiện hàng & Trạng thái hiện tại */}
          <Text style={styles.packageText}>📦 Kiện hàng: {item.packageName}</Text>

          {/* Dòng 3: Người nhận & Số điện thoại */}
          <View style={styles.infoRow}>
            <Phone size={14} color="#475569" />
            <Text style={styles.receiverText}>
              {item.receiverName} • {item.receiverPhone}
            </Text>
          </View>

          {/* Dòng 4: Địa chỉ giao hàng & Tọa độ */}
          <View style={styles.infoRow}>
            <MapPin size={14} color="#DC2626" />
            <Text style={styles.addressText}>{item.deliveryAddress}</Text>
          </View>

          {/* Dòng 5: Tổng quãng đường & thời gian cộng dồn tính từ lúc xuất phát */}
          <View style={styles.cumulativeRow}>
            <View style={styles.cumulativeItem}>
              <Clock size={13} color="#0F172A" />
              <Text style={styles.cumulativeText}>
                Cộng dồn: {item.cumulativeDistanceKm} km ({item.cumulativeDurationMinutes} phút)
              </Text>
            </View>

            <Text style={styles.codText}>
              COD: {item.codAmount.toLocaleString('vi-VN')} đ
            </Text>
          </View>
        </View>
      </View>
    );
  };

  return (
    <View style={styles.container}>
      {/* TopBar với nút Back về Bản Đồ & nút Menu */}
      <View style={styles.topBar}>
        <TouchableOpacity
          onPress={() => navigation.navigate('OnlineMap')}
          style={{ padding: 6 }}
        >
          <ArrowLeft size={22} color="#0F172A" />
        </TouchableOpacity>
        <Text style={styles.topBarTitle}>Tối Ưu Tuyến Đường</Text>
        <TouchableOpacity
          onPress={() => setDrawerOpen(true)}
          style={{ padding: 6 }}
        >
          <Menu size={22} color="#0F172A" />
        </TouchableOpacity>
      </View>

      <ShipperDrawerModal
        visible={drawerOpen}
        onClose={() => setDrawerOpen(false)}
        navigation={navigation}
        currentRoute="GreedyRoute"
      />

      {/* Phần Header & Nút bấm kích hoạt thuật toán Greedy */}
      <View style={styles.header}>
        <Text style={styles.headerTitle}>
          Lộ Trình Giao Hàng Tối Ưu (Greedy)
        </Text>
        <Text style={styles.headerSub}>
          Sắp xếp thứ tự giao các đơn hàng theo khoảng cách ngắn nhất từ vị trí
          hiện tại của bạn
        </Text>

        <TouchableOpacity
          style={[styles.optimizeBtn, isOptimizing && { opacity: 0.7 }]}
          onPress={handleOptimizeRoute}
          disabled={isOptimizing}
        >
          {isOptimizing ? (
            <ActivityIndicator color="#FFFFFF" />
          ) : (
            <>
              <Zap size={18} color="#FFFFFF" />
              <Text style={styles.optimizeBtnText}>
                TÍNH TOÁN LỘ TRÌNH TỐI ƯU NGAY
              </Text>
            </>
          )}
        </TouchableOpacity>
      </View>

      {/* Thẻ Tổng hợp Kết quả Tối ưu (Chỉ hiện sau khi chạy thuật toán) */}
      {routeResult && routeResult.totalOrders > 0 && (
        <View style={styles.summaryContainer}>
          <View style={styles.summaryBar}>
            <View style={styles.summaryItem}>
              <Text style={styles.summaryLabel}>Số điểm giao</Text>
              <Text style={styles.summaryValue}>
                {routeResult.totalOrders} đơn
              </Text>
            </View>
            <View style={styles.summaryDivider} />
            <View style={styles.summaryItem}>
              <Text style={styles.summaryLabel}>Tổng quãng đường</Text>
              <Text style={styles.summaryValue}>
                {routeResult.totalDistanceKm} km
              </Text>
            </View>
            <View style={styles.summaryDivider} />
            <View style={styles.summaryItem}>
              <Text style={styles.summaryLabel}>Tổng thời gian</Text>
              <Text style={styles.summaryValue}>
                {routeResult.totalDurationMinutes} phút
              </Text>
            </View>
          </View>

          {/* Hiển thị Điểm xuất phát & Nguồn tính toán khoảng cách */}
          <View style={styles.methodBanner}>
            <Cpu size={14} color="#2563EB" />
            <Text style={styles.methodText}>
              Phương pháp: {routeResult.distanceCalculationMethod} • Xuất phát: (
              {routeResult.startLatitude.toFixed(4)},{' '}
              {routeResult.startLongitude.toFixed(4)})
            </Text>
          </View>
        </View>
      )}

      {/* Danh sách các điểm dừng theo thứ tự 1 -> 2 -> 3... */}
      <FlatList
        data={routeResult?.orderedStops || []}
        keyExtractor={(item) => item.orderId.toString()}
        renderItem={renderStopItem}
        contentContainerStyle={styles.listContent}
        ListEmptyComponent={
          <View style={styles.emptyBox}>
            <Route size={52} color="#CBD5E1" />
            <Text style={styles.emptyTitle}>Chưa có lộ trình tối ưu</Text>
            <Text style={styles.emptyText}>
              Hãy bấm nút "TÍNH TOÁN LỘ TRÌNH TỐI ƯU NGAY" phía trên để thuật
              toán Tham lam (Greedy) tự động sắp xếp thứ tự giao hàng 1 ➔ 2 ➔
              3... tiết kiệm quãng đường nhất.
            </Text>
          </View>
        }
      />
    </View>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#F1F5F9' },
  topBar: {
    height: 54,
    backgroundColor: '#FFFFFF',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 14,
    borderBottomWidth: 1,
    borderBottomColor: '#E2E8F0',
  },
  topBarTitle: {
    fontSize: 17,
    fontWeight: '800',
    color: '#0F172A',
  },
  header: {
    backgroundColor: '#0F172A',
    paddingTop: 48,
    paddingHorizontal: 18,
    paddingBottom: 18,
  },
  headerTitle: { color: '#FFFFFF', fontSize: 18, fontWeight: '700' },
  headerSub: {
    color: '#94A3B8',
    fontSize: 13,
    marginTop: 4,
    marginBottom: 14,
  },
  optimizeBtn: {
    flexDirection: 'row',
    backgroundColor: '#2563EB',
    height: 48,
    borderRadius: 12,
    justifyContent: 'center',
    alignItems: 'center',
  },
  optimizeBtnText: {
    color: '#FFFFFF',
    fontWeight: '700',
    fontSize: 14,
    marginLeft: 8,
  },
  summaryContainer: {
    marginHorizontal: 16,
    marginTop: 12,
  },
  summaryBar: {
    flexDirection: 'row',
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    padding: 14,
    elevation: 2,
    alignItems: 'center',
  },
  summaryItem: { flex: 1, alignItems: 'center' },
  summaryDivider: {
    width: 1,
    height: 30,
    backgroundColor: '#E2E8F0',
  },
  summaryLabel: { fontSize: 11, color: '#64748B', fontWeight: '600' },
  summaryValue: {
    fontSize: 16,
    fontWeight: '800',
    color: '#0F172A',
    marginTop: 2,
  },
  methodBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#DBEAFE',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 10,
    marginTop: 8,
  },
  methodText: {
    fontSize: 12,
    color: '#1E40AF',
    fontWeight: '600',
    marginLeft: 6,
  },
  listContent: { padding: 16, paddingBottom: 32 },
  stopCard: { flexDirection: 'row', marginBottom: 14 },
  sequenceColumn: { alignItems: 'center', marginRight: 12 },
  sequenceCircle: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: '#2563EB',
    justifyContent: 'center',
    alignItems: 'center',
    elevation: 3,
  },
  sequenceNumber: { color: '#FFFFFF', fontWeight: '800', fontSize: 15 },
  verticalLine: {
    flex: 1,
    width: 2,
    backgroundColor: '#93C5FD',
    marginTop: 4,
  },
  stopContent: {
    flex: 1,
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 14,
    elevation: 2,
  },
  stopHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 8,
  },
  stopStepTitle: {
    fontSize: 11,
    fontWeight: '700',
    color: '#2563EB',
    textTransform: 'uppercase',
  },
  orderCode: { fontWeight: '800', fontSize: 16, color: '#0F172A' },
  legBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#EFF6FF',
    borderWidth: 1,
    borderColor: '#BFDBFE',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 8,
  },
  legBadgeText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#1D4ED8',
    marginLeft: 4,
  },
  packageText: {
    fontSize: 13,
    fontWeight: '600',
    color: '#334155',
    marginBottom: 8,
  },
  infoRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 5,
  },
  receiverText: {
    fontSize: 13,
    fontWeight: '600',
    color: '#1E293B',
    marginLeft: 6,
  },
  addressText: {
    fontSize: 13,
    color: '#475569',
    marginLeft: 6,
    flex: 1,
  },
  cumulativeRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 10,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: '#F1F5F9',
  },
  cumulativeItem: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  cumulativeText: {
    fontSize: 12,
    color: '#0F172A',
    fontWeight: '700',
    marginLeft: 4,
  },
  codText: { fontSize: 13, color: '#DC2626', fontWeight: '800' },
  emptyBox: {
    alignItems: 'center',
    paddingVertical: 60,
    paddingHorizontal: 32,
  },
  emptyTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: '#475569',
    marginTop: 12,
  },
  emptyText: {
    fontSize: 13,
    color: '#94A3B8',
    textAlign: 'center',
    marginTop: 6,
    lineHeight: 20,
  },
});
