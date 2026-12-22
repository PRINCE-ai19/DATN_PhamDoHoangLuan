import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  ScrollView,
  Alert,
  ActivityIndicator,
} from 'react-native';
import {
  Radio,
  Play,
  Square,
  MapPin,
  Compass,
  Gauge,
  RefreshCw,
  RotateCcw,
  Navigation,
  ArrowLeft,
  Menu,
} from 'lucide-react-native';
import { useAuth } from '../context/AuthContext';
import { orderService } from '../services/orderService';
import {
  gpsSimulatorService,
  DEFAULT_HCM_STOPS,
  DEFAULT_HCM_WAYPOINTS,
  FIXED_SHIPPER_START,
  RoutePlan,
  SimulatorState,
} from '../services/gpsSimulatorService';
import { LiveRouteMap } from '../components/LiveRouteMap';
import { ShipperDrawerModal } from '../components/ShipperDrawerModal';

export const GpsSimulatorScreen: React.FC<any> = ({ navigation }) => {
  const { shipper } = useAuth();
  const [drawerOpen, setDrawerOpen] = useState<boolean>(false);
  const [simState, setSimState] = useState<SimulatorState>(
    gpsSimulatorService.getState()
  );
  const [routePlan, setRoutePlan] = useState<RoutePlan>({
    stops: DEFAULT_HCM_STOPS,
    waypoints: DEFAULT_HCM_WAYPOINTS,
  });
  const [activeOrderCount, setActiveOrderCount] = useState<number>(0);
  const [loadingRoute, setLoadingRoute] = useState<boolean>(false);

  // Lắng nghe trạng thái từ gpsSimulatorService
  useEffect(() => {
    const unsubscribe = gpsSimulatorService.subscribe((newState) => {
      setSimState(newState);
    });
    return () => unsubscribe();
  }, []);

  // Tải danh sách đơn đang nhận giao & dựng tuyến đường từ Tọa độ xuất phát cố định
  const loadRouteFromActiveOrders = useCallback(async () => {
    if (!shipper) return;
    setLoadingRoute(true);
    try {
      const allOrders = await orderService.getOrdersByShipper(shipper.id);
      const activeOrders = allOrders
        .filter((o) =>
          ['Assigned', 'Accepted', 'PickingUp', 'InTransit'].includes(o.status)
        )
        .sort(
          (a, b) =>
            (a.deliverySequenceOrder || 99) - (b.deliverySequenceOrder || 99)
        );

      setActiveOrderCount(activeOrders.length);
      const plan = gpsSimulatorService.buildRoutePlanFromOrders(activeOrders);
      setRoutePlan(plan);
      gpsSimulatorService.previewRoute(plan.waypoints);
    } catch (error) {
      console.error('Lỗi khi tải tuyến đơn hàng:', error);
      setRoutePlan({
        stops: DEFAULT_HCM_STOPS,
        waypoints: DEFAULT_HCM_WAYPOINTS,
      });
    } finally {
      setLoadingRoute(false);
    }
  }, [shipper]);

  // Tự động tải tuyến đường ngay khi mở màn hình
  useEffect(() => {
    loadRouteFromActiveOrders();
  }, [loadRouteFromActiveOrders]);

  // Bắt đầu di chuyển: Điểm xuất phát cố định -> Lấy hàng -> Giao hàng 1, 2, 3
  const handleStartTrip = async () => {
    if (!shipper) return;
    if (activeOrderCount === 0) {
      Alert.alert(
        'Đang chạy tuyến mẫu TP.HCM',
        'Hiện bạn chưa có đơn hàng đang giao, hệ thống sẽ mô phỏng di chuyển trên tuyến mẫu (Xuất phát ➔ Lấy hàng ➔ Giao hàng).'
      );
    }
    await gpsSimulatorService.start(shipper.id, routePlan.waypoints, 2000);
  };

  // Tạm dừng di chuyển
  const handleStopTrip = () => {
    gpsSimulatorService.stop();
  };

  // Reset xe về lại vị trí xuất phát cố định
  const handleResetTrip = () => {
    gpsSimulatorService.reset(routePlan.waypoints);
  };

  const progressPercent =
    simState.totalSteps > 1
      ? Math.round((simState.stepIndex / (simState.totalSteps - 1)) * 100)
      : 0;

  return (
    <View style={{ flex: 1, backgroundColor: '#F8FAFC' }}>
      {/* TopBar với nút Back về Bản Đồ & nút Menu */}
      <View style={styles.topBar}>
        <TouchableOpacity
          onPress={() => navigation.navigate('OnlineMap')}
          style={{ padding: 6 }}
        >
          <ArrowLeft size={22} color="#0F172A" />
        </TouchableOpacity>
        <Text style={styles.topBarTitle}>Mô Phỏng Tuyến GPS</Text>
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
        currentRoute="GpsSimulator"
      />

      <ScrollView
        style={styles.container}
        contentContainerStyle={{ paddingBottom: 36 }}
      >
      {/* Header */}
      <View style={styles.header}>
        <View style={styles.headerTopRow}>
          <View style={{ flex: 1 }}>
            <Text style={styles.headerTitle}>Bản Đồ Lộ Trình & Di Chuyển</Text>
            <Text style={styles.headerSub}>
              {activeOrderCount > 0
                ? `Tuyến của ${activeOrderCount} đơn hàng đang giao • Đồng bộ Realtime lên Web Admin`
                : 'Chưa có đơn hàng đang giao (Hiển thị tuyến mẫu TP.HCM)'}
            </Text>
          </View>
          <TouchableOpacity
            style={styles.refreshBtn}
            onPress={loadRouteFromActiveOrders}
            disabled={simState.isRunning || loadingRoute}
          >
            {loadingRoute ? (
              <ActivityIndicator size="small" color="#FFFFFF" />
            ) : (
              <RefreshCw size={18} color="#FFFFFF" />
            )}
          </TouchableOpacity>
        </View>
      </View>

      {/* 1. BẢN ĐỒ TRỰC QUAN OPENSTREETMAP (LEAFLET) */}
      <View style={styles.mapWrapper}>
        <LiveRouteMap
          stops={routePlan.stops}
          currentLat={simState.currentWaypoint.lat}
          currentLng={simState.currentWaypoint.lng}
          currentLabel={simState.currentWaypoint.label}
          height={310}
        />
      </View>

      {/* 2. THANH TRẠNG THÁI HÀNH TRÌNH & NÚT BẮT ĐẦU ĐI */}
      <View style={styles.card}>
        <View style={styles.statusRow}>
          <Radio
            size={20}
            color={
              simState.isCompleted
                ? '#2563EB'
                : simState.isRunning
                ? '#16A34A'
                : '#64748B'
            }
          />
          <Text
            style={[
              styles.statusTitle,
              {
                color: simState.isCompleted
                  ? '#2563EB'
                  : simState.isRunning
                  ? '#16A34A'
                  : '#334155',
              },
            ]}
          >
            {simState.isCompleted
              ? 'ĐÃ HOÀN TẤT TOÀN BỘ TUYẾN GIAO HÀNG'
              : simState.isRunning
              ? 'ĐANG DI CHUYỂN & PHÁT GPS REALTIME'
              : 'SẴN SÀNG XUẤT PHÁT'}
          </Text>
        </View>

        {/* Thanh tiến độ */}
        <View style={styles.progressBarBg}>
          <View
            style={[styles.progressBarFill, { width: `${progressPercent}%` }]}
          />
        </View>

        {/* Địa điểm / Chặng hiện tại */}
        <View style={styles.coordBox}>
          <View style={styles.stepHeaderRow}>
            <Text style={styles.stepBadge}>
              Chặng {simState.stepIndex + 1} / {simState.totalSteps} ({progressPercent}%)
            </Text>
            <Text style={styles.packetBadge}>
              SignalR: {simState.sentPacketsCount} gói
            </Text>
          </View>
          <Text style={styles.locationLabel}>
            {simState.currentWaypoint.label}
          </Text>
          <Text style={styles.coordText}>
            📍 {simState.currentWaypoint.lat.toFixed(5)},{' '}
            {simState.currentWaypoint.lng.toFixed(5)}
          </Text>
        </View>

        {/* Thông số tốc độ & hướng */}
        <View style={styles.metricsRow}>
          <View style={styles.metricItem}>
            <Gauge size={16} color="#2563EB" />
            <Text style={styles.metricValue}>
              {simState.isRunning ? `${simState.currentSpeedKmh} km/h` : '0 km/h'}
            </Text>
            <Text style={styles.metricLabel}>Tốc độ</Text>
          </View>

          <View style={styles.metricItem}>
            <Compass size={16} color="#7C3AED" />
            <Text style={styles.metricValue}>{simState.currentHeading}°</Text>
            <Text style={styles.metricLabel}>Hướng đi</Text>
          </View>

          <View style={styles.metricItem}>
            <Navigation size={16} color="#059669" />
            <Text style={styles.metricValue}>{routePlan.stops.length} điểm</Text>
            <Text style={styles.metricLabel}>Tổng mốc</Text>
          </View>
        </View>

        {/* Cụm nút điều khiển: Bắt đầu đi / Tạm dừng / Reset */}
        <View style={styles.actionRow}>
          <TouchableOpacity
            style={[
              styles.mainBtn,
              simState.isRunning ? styles.btnStop : styles.btnStart,
            ]}
            onPress={simState.isRunning ? handleStopTrip : handleStartTrip}
          >
            {simState.isRunning ? (
              <>
                <Square size={18} color="#FFFFFF" />
                <Text style={styles.mainBtnText}>Tạm Dừng</Text>
              </>
            ) : (
              <>
                <Play size={18} color="#FFFFFF" />
                <Text style={styles.mainBtnText}>
                  {simState.isCompleted
                    ? 'Chạy Lại Tuyến Đường'
                    : simState.stepIndex > 0
                    ? 'Tiếp Tục Di Chuyển'
                    : 'Bắt Đầu Đi'}
                </Text>
              </>
            )}
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.resetBtn}
            onPress={handleResetTrip}
            disabled={simState.isRunning}
          >
            <RotateCcw
              size={18}
              color={simState.isRunning ? '#94A3B8' : '#334155'}
            />
          </TouchableOpacity>
        </View>
      </View>

      {/* 3. DANH SÁCH CÁC ĐIỂM TRONG TUYẾN ĐƯỜNG (XUẤT PHÁT -> LẤY HÀNG -> GIAO HÀNG) */}
      <View style={styles.card}>
        <Text style={styles.sectionTitle}>
          Chi Tiết Tuyến Đường (Tọa độ xuất phát cố định)
        </Text>
        <Text style={styles.fixedStartNote}>
          Điểm xuất phát set cứng: ({FIXED_SHIPPER_START.lat}, {FIXED_SHIPPER_START.lng})
        </Text>

        {routePlan.stops.map((stop, idx) => {
          const isLast = idx === routePlan.stops.length - 1;
          const badgeBg =
            stop.type === 'START'
              ? '#0F172A'
              : stop.type === 'PICKUP'
              ? '#EA580C'
              : '#2563EB';
          const badgeText =
            stop.type === 'START'
              ? '🏠'
              : stop.type === 'PICKUP'
              ? '📦'
              : `${stop.sequenceNumber || idx}`;

          return (
            <View key={stop.id} style={styles.stopRow}>
              <View style={styles.timelineCol}>
                <View style={[styles.stopBadge, { backgroundColor: badgeBg }]}>
                  <Text style={styles.stopBadgeText}>{badgeText}</Text>
                </View>
                {!isLast && <View style={styles.timelineLine} />}
              </View>

              <View style={styles.stopInfo}>
                <Text style={styles.stopTitle}>{stop.title}</Text>
                <Text style={styles.stopSub} numberOfLines={2}>
                  {stop.subtitle}
                </Text>
                <Text style={styles.stopCoord}>
                  <MapPin size={10} color="#64748B" /> {stop.lat.toFixed(4)},{' '}
                  {stop.lng.toFixed(4)}
                </Text>
              </View>
            </View>
          );
        })}
      </View>
    </ScrollView>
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
    paddingHorizontal: 16,
    paddingTop: 14,
    paddingBottom: 16,
  },
  headerTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  headerTitle: { fontSize: 18, fontWeight: '800', color: '#FFFFFF' },
  headerSub: { fontSize: 12, color: '#94A3B8', marginTop: 3 },
  refreshBtn: {
    width: 38,
    height: 38,
    borderRadius: 10,
    backgroundColor: '#1E293B',
    alignItems: 'center',
    justifyContent: 'center',
  },
  mapWrapper: {
    marginHorizontal: 14,
    marginTop: 12,
  },
  card: {
    backgroundColor: '#FFFFFF',
    marginHorizontal: 14,
    marginTop: 12,
    borderRadius: 16,
    padding: 14,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  statusRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 10,
  },
  statusTitle: { fontSize: 13, fontWeight: '800', flex: 1 },
  progressBarBg: {
    height: 6,
    backgroundColor: '#E2E8F0',
    borderRadius: 999,
    overflow: 'hidden',
    marginBottom: 12,
  },
  progressBarFill: {
    height: '100%',
    backgroundColor: '#16A34A',
    borderRadius: 999,
  },
  coordBox: {
    backgroundColor: '#F8FAFC',
    borderRadius: 12,
    padding: 12,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    marginBottom: 12,
  },
  stepHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 4,
  },
  stepBadge: {
    fontSize: 11,
    fontWeight: '700',
    color: '#2563EB',
  },
  packetBadge: {
    fontSize: 11,
    fontWeight: '600',
    color: '#059669',
  },
  locationLabel: {
    fontSize: 13,
    fontWeight: '700',
    color: '#0F172A',
    marginBottom: 4,
  },
  coordText: { fontSize: 11, color: '#64748B' },
  metricsRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 8,
    marginBottom: 14,
  },
  metricItem: {
    flex: 1,
    backgroundColor: '#F8FAFC',
    paddingVertical: 10,
    borderRadius: 10,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  metricValue: {
    fontSize: 13,
    fontWeight: '800',
    color: '#0F172A',
    marginTop: 4,
  },
  metricLabel: { fontSize: 11, color: '#64748B', marginTop: 1 },
  actionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  mainBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 13,
    borderRadius: 12,
  },
  btnStart: { backgroundColor: '#16A34A' },
  btnStop: { backgroundColor: '#DC2626' },
  mainBtnText: { color: '#FFFFFF', fontSize: 14, fontWeight: '800' },
  resetBtn: {
    width: 48,
    height: 48,
    borderRadius: 12,
    backgroundColor: '#F1F5F9',
    borderWidth: 1,
    borderColor: '#CBD5E1',
    alignItems: 'center',
    justifyContent: 'center',
  },
  sectionTitle: {
    fontSize: 14,
    fontWeight: '800',
    color: '#0F172A',
  },
  fixedStartNote: {
    fontSize: 11,
    color: '#64748B',
    marginTop: 2,
    marginBottom: 12,
  },
  stopRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
  },
  timelineCol: {
    alignItems: 'center',
    width: 32,
    marginRight: 10,
  },
  stopBadge: {
    width: 26,
    height: 26,
    borderRadius: 13,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stopBadgeText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '800',
  },
  timelineLine: {
    width: 2,
    height: 36,
    backgroundColor: '#CBD5E1',
    marginVertical: 2,
  },
  stopInfo: {
    flex: 1,
    paddingBottom: 12,
  },
  stopTitle: {
    fontSize: 13,
    fontWeight: '700',
    color: '#1E293B',
  },
  stopSub: {
    fontSize: 12,
    color: '#475569',
    marginTop: 2,
  },
  stopCoord: {
    fontSize: 11,
    color: '#64748B',
    marginTop: 2,
  },
});
