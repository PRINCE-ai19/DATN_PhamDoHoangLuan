import React, { useCallback, useState } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  ScrollView,
  RefreshControl,
  ActivityIndicator,
  Dimensions,
} from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import Svg, { Rect, Text as SvgText, Line } from 'react-native-svg';
import {
  Menu,
  TrendingUp,
  PackageCheck,
  Calendar,
  ChevronRight,
  AlertCircle,
  BarChart3,
  Route,
} from 'lucide-react-native';
import {
  shipperEarningApi,
  ShipperEarningsSummary,
  DailyEarningPoint,
} from '../services/shipperEarningApi';
import { ShipperDrawerModal } from '../components/ShipperDrawerModal';

type PeriodTab = 'TODAY' | 'WEEK' | 'MONTH';

const formatVnd = (amount: number) => `${Math.round(amount || 0).toLocaleString('vi-VN')}đ`;

const formatShortMoney = (amount: number) => {
  if (amount >= 1000000) return `${(amount / 1000000).toFixed(1)}tr`;
  if (amount >= 1000) return `${Math.round(amount / 1000)}k`;
  return `${Math.round(amount)}`;
};

const DailyBarChart: React.FC<{ data: DailyEarningPoint[] }> = ({ data }) => {
  const screenWidth = Dimensions.get('window').width;
  const chartWidth = Math.max(260, screenWidth - 64);
  const chartHeight = 165;
  const topPad = 24;
  const bottomPad = 28;
  const plotHeight = chartHeight - topPad - bottomPad;

  // Nếu tháng có nhiều ngày, lấy tối đa 10 ngày gần nhất để biểu đồ thoáng, dễ đọc
  const points = data.length > 10 ? data.slice(data.length - 10) : data;
  const maxVal = Math.max(...points.map((p) => p.earnings), 1);
  const hasAnyValue = points.some((p) => p.earnings > 0);

  if (!points.length || !hasAnyValue) {
    return (
      <View style={styles.emptyChartBox}>
        <BarChart3 size={30} color="#94A3B8" />
        <Text style={styles.emptyChartText}>Chưa có doanh thu phát sinh trong giai đoạn này</Text>
      </View>
    );
  }

  const slotWidth = chartWidth / points.length;
  const barWidth = Math.min(28, Math.max(12, slotWidth * 0.55));

  return (
    <Svg width={chartWidth} height={chartHeight}>
      {/* Đường lưới ngang */}
      <Line
        x1={0}
        y1={topPad}
        x2={chartWidth}
        y2={topPad}
        stroke="#E2E8F0"
        strokeDasharray="4,4"
        strokeWidth={1}
      />
      <Line
        x1={0}
        y1={topPad + plotHeight / 2}
        x2={chartWidth}
        y2={topPad + plotHeight / 2}
        stroke="#E2E8F0"
        strokeDasharray="4,4"
        strokeWidth={1}
      />
      <Line
        x1={0}
        y1={topPad + plotHeight}
        x2={chartWidth}
        y2={topPad + plotHeight}
        stroke="#CBD5E1"
        strokeWidth={1}
      />

      {points.map((p, idx) => {
        const ratio = p.earnings / maxVal;
        const barH = p.earnings > 0 ? Math.max(6, ratio * plotHeight) : 2;
        const x = idx * slotWidth + (slotWidth - barWidth) / 2;
        const y = topPad + (plotHeight - barH);
        const centerX = x + barWidth / 2;

        return (
          <React.Fragment key={p.date}>
            {p.earnings > 0 && (
              <SvgText
                x={centerX}
                y={y - 6}
                fontSize={10}
                fontWeight="700"
                fill="#0F766E"
                textAnchor="middle"
              >
                {formatShortMoney(p.earnings)}
              </SvgText>
            )}
            <Rect
              x={x}
              y={y}
              width={barWidth}
              height={barH}
              rx={5}
              ry={5}
              fill={p.earnings > 0 ? '#0F766E' : '#E2E8F0'}
            />
            <SvgText
              x={centerX}
              y={chartHeight - 8}
              fontSize={10}
              fontWeight="600"
              fill="#64748B"
              textAnchor="middle"
            >
              {p.label}
            </SvgText>
          </React.Fragment>
        );
      })}
    </Svg>
  );
};

export const ShipperIncomeScreen: React.FC<any> = ({ navigation }) => {
  const [period, setPeriod] = useState<PeriodTab>('WEEK');
  const [summary, setSummary] = useState<ShipperEarningsSummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [drawerOpen, setDrawerOpen] = useState(false);

  const loadSummary = async (isRefresh = false) => {
    if (isRefresh) setRefreshing(true);
    else setLoading(true);
    setError(null);

    try {
      const data = await shipperEarningApi.getSummary();
      setSummary(data);
    } catch (err: any) {
      setError(err?.response?.data?.message || 'Không thể tải dữ liệu doanh thu từ máy chủ.');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useFocusEffect(
    useCallback(() => {
      loadSummary();
    }, [])
  );

  const activeAmount =
    period === 'TODAY'
      ? summary?.todayEarnings ?? 0
      : period === 'WEEK'
      ? summary?.weekEarnings ?? 0
      : summary?.monthEarnings ?? 0;

  const activeOrders =
    period === 'TODAY'
      ? summary?.todayCompletedOrders ?? 0
      : period === 'WEEK'
      ? summary?.weekCompletedOrders ?? 0
      : summary?.monthCompletedOrders ?? 0;

  const activePeriodLabel =
    period === 'TODAY' ? 'Hôm nay' : period === 'WEEK' ? '7 ngày qua' : 'Tháng này';

  const chartData: DailyEarningPoint[] =
    period === 'TODAY'
      ? (summary?.last7DaysChart ?? []).slice(-1)
      : period === 'WEEK'
      ? summary?.last7DaysChart ?? []
      : summary?.monthDailyChart ?? [];

  return (
    <View style={styles.container}>
      {/* Header xanh lá hiện đại */}
      <View style={styles.header}>
        <View style={styles.headerTop}>
          <TouchableOpacity style={styles.menuBtn} onPress={() => setDrawerOpen(true)}>
            <Menu size={24} color="#FFFFFF" />
          </TouchableOpacity>
          <Text style={styles.headerTitle}>Doanh thu của tôi</Text>
          <View style={{ width: 28 }} />
        </View>

        {/* Bộ chuyển đổi: Hôm nay | 7 ngày qua | Tháng này */}
        <View style={styles.toggleContainer}>
          {(
            [
              { key: 'TODAY', label: 'Hôm nay' },
              { key: 'WEEK', label: '7 ngày qua' },
              { key: 'MONTH', label: 'Tháng này' },
            ] as { key: PeriodTab; label: string }[]
          ).map((item) => (
            <TouchableOpacity
              key={item.key}
              style={[styles.toggleBtn, period === item.key && styles.toggleBtnActive]}
              onPress={() => setPeriod(item.key)}
            >
              <Text style={[styles.toggleText, period === item.key && styles.toggleTextActive]}>
                {item.label}
              </Text>
            </TouchableOpacity>
          ))}
        </View>

        {/* Tổng thu nhập theo tab đang chọn */}
        <Text style={styles.heroCaption}>Tổng thu nhập ({activePeriodLabel})</Text>
        <Text style={styles.bigAmount}>{formatVnd(activeAmount)}</Text>
        <Text style={styles.heroSub}>{activeOrders} đơn hàng hoàn thành</Text>
      </View>

      {loading && !summary ? (
        <View style={styles.centerBox}>
          <ActivityIndicator size="large" color="#0F766E" />
          <Text style={styles.stateText}>Đang tải thống kê doanh thu...</Text>
        </View>
      ) : error && !summary ? (
        <View style={styles.centerBox}>
          <AlertCircle size={40} color="#DC2626" />
          <Text style={styles.errorText}>{error}</Text>
          <TouchableOpacity style={styles.retryBtn} onPress={() => loadSummary()}>
            <Text style={styles.retryBtnText}>Thử lại</Text>
          </TouchableOpacity>
        </View>
      ) : (
        <ScrollView
          style={styles.content}
          contentContainerStyle={{ paddingBottom: 32, gap: 14 }}
          refreshControl={
            <RefreshControl refreshing={refreshing} onRefresh={() => loadSummary(true)} />
          }
        >
          {/* 3 thẻ tóm tắt Hôm nay / Tuần này / Tháng này */}
          <View style={styles.periodGrid}>
            <View style={styles.periodCard}>
              <Text style={styles.periodCardLabel}>Hôm nay</Text>
              <Text style={styles.periodCardValue}>{formatVnd(summary?.todayEarnings ?? 0)}</Text>
              <Text style={styles.periodCardSub}>{summary?.todayCompletedOrders ?? 0} đơn</Text>
            </View>
            <View style={styles.periodCard}>
              <Text style={styles.periodCardLabel}>Tuần này</Text>
              <Text style={styles.periodCardValue}>{formatVnd(summary?.weekEarnings ?? 0)}</Text>
              <Text style={styles.periodCardSub}>{summary?.weekCompletedOrders ?? 0} đơn</Text>
            </View>
            <View style={styles.periodCard}>
              <Text style={styles.periodCardLabel}>Tháng này</Text>
              <Text style={styles.periodCardValue}>{formatVnd(summary?.monthEarnings ?? 0)}</Text>
              <Text style={styles.periodCardSub}>{summary?.monthCompletedOrders ?? 0} đơn</Text>
            </View>
          </View>

          {/* Chỉ số hiệu suất tổng */}
          <View style={styles.card}>
            <Text style={styles.cardTitle}>Chỉ số tổng quan</Text>
            <View style={styles.kpiRow}>
              <View style={styles.kpiItem}>
                <View style={[styles.kpiIconWrap, { backgroundColor: '#CCFBF1' }]}>
                  <PackageCheck size={20} color="#0F766E" />
                </View>
                <Text style={styles.kpiNumber}>{summary?.totalCompletedOrders ?? 0}</Text>
                <Text style={styles.kpiLabel}>Tổng đơn hoàn thành</Text>
              </View>

              <View style={styles.kpiDivider} />

              <View style={styles.kpiItem}>
                <View style={[styles.kpiIconWrap, { backgroundColor: '#DBEAFE' }]}>
                  <TrendingUp size={20} color="#0284C7" />
                </View>
                <Text style={styles.kpiNumber}>
                  {formatVnd(summary?.averageEarningPerOrder ?? 0)}
                </Text>
                <Text style={styles.kpiLabel}>Trung bình / đơn</Text>
              </View>

              <View style={styles.kpiDivider} />

              <View style={styles.kpiItem}>
                <View style={[styles.kpiIconWrap, { backgroundColor: '#FEF3C7' }]}>
                  <Route size={20} color="#D97706" />
                </View>
                <Text style={styles.kpiNumber}>{summary?.totalDistanceKm ?? 0} km</Text>
                <Text style={styles.kpiLabel}>Tổng quãng đường</Text>
              </View>
            </View>
          </View>

          {/* Biểu đồ doanh thu theo ngày */}
          <View style={styles.card}>
            <View style={styles.chartHeader}>
              <Text style={styles.cardTitle}>Biểu đồ doanh thu theo ngày</Text>
              <Text style={styles.chartSubtitle}>{activePeriodLabel}</Text>
            </View>
            <View style={{ alignItems: 'center', marginTop: 6 }}>
              <DailyBarChart data={chartData} />
            </View>
          </View>

          {/* Nút xem lịch sử thu nhập */}
          <TouchableOpacity
            style={styles.historyBtn}
            onPress={() => navigation.navigate('TripHistory')}
          >
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
              <Calendar size={20} color="#0F766E" />
              <View>
                <Text style={styles.historyBtnTitle}>Lịch sử thu nhập từng đơn</Text>
                <Text style={styles.historyBtnSub}>Lọc theo ngày và xem chi tiết từng giao dịch</Text>
              </View>
            </View>
            <ChevronRight size={20} color="#0F766E" />
          </TouchableOpacity>
        </ScrollView>
      )}

      <ShipperDrawerModal
        visible={drawerOpen}
        onClose={() => setDrawerOpen(false)}
        navigation={navigation}
        currentRoute="ShipperIncome"
      />
    </View>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#F8FAFC' },
  header: {
    backgroundColor: '#0F766E',
    paddingTop: 46,
    paddingHorizontal: 16,
    paddingBottom: 24,
    borderBottomLeftRadius: 24,
    borderBottomRightRadius: 24,
    elevation: 4,
  },
  headerTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  menuBtn: { padding: 4 },
  headerTitle: { color: '#FFFFFF', fontSize: 18, fontWeight: '800' },
  toggleContainer: {
    flexDirection: 'row',
    backgroundColor: '#0D5E56',
    borderRadius: 10,
    marginTop: 16,
    padding: 3,
  },
  toggleBtn: { flex: 1, paddingVertical: 8, alignItems: 'center', borderRadius: 8 },
  toggleBtnActive: { backgroundColor: '#FFFFFF' },
  toggleText: { color: '#CCFBF1', fontSize: 12, fontWeight: '700' },
  toggleTextActive: { color: '#0F766E', fontWeight: '800' },
  heroCaption: {
    color: '#CCFBF1',
    fontSize: 12,
    fontWeight: '600',
    textAlign: 'center',
    marginTop: 16,
  },
  bigAmount: {
    color: '#FFFFFF',
    fontSize: 32,
    fontWeight: '900',
    textAlign: 'center',
    marginTop: 4,
  },
  heroSub: {
    color: '#99F6E4',
    fontSize: 13,
    fontWeight: '600',
    textAlign: 'center',
    marginTop: 4,
  },
  content: { flex: 1, padding: 14 },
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
  periodGrid: { flexDirection: 'row', gap: 10 },
  periodCard: {
    flex: 1,
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    padding: 12,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    elevation: 2,
  },
  periodCardLabel: { fontSize: 11, color: '#64748B', fontWeight: '700' },
  periodCardValue: { fontSize: 14, color: '#0F172A', fontWeight: '900', marginTop: 4 },
  periodCardSub: { fontSize: 11, color: '#0F766E', fontWeight: '600', marginTop: 2 },
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 16,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    elevation: 2,
  },
  cardTitle: { fontSize: 15, fontWeight: '800', color: '#0F172A', marginBottom: 12 },
  kpiRow: { flexDirection: 'row', alignItems: 'center' },
  kpiItem: { flex: 1, alignItems: 'center', paddingHorizontal: 4 },
  kpiIconWrap: {
    width: 38,
    height: 38,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 8,
  },
  kpiNumber: { fontSize: 15, fontWeight: '900', color: '#0F172A', textAlign: 'center' },
  kpiLabel: { fontSize: 11, color: '#64748B', marginTop: 3, textAlign: 'center' },
  kpiDivider: { width: 1, height: 52, backgroundColor: '#F1F5F9' },
  chartHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  chartSubtitle: { fontSize: 12, color: '#0F766E', fontWeight: '700', marginBottom: 12 },
  emptyChartBox: {
    paddingVertical: 28,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  emptyChartText: { fontSize: 13, color: '#94A3B8', fontWeight: '600', textAlign: 'center' },
  historyBtn: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 16,
    borderWidth: 1,
    borderColor: '#99F6E4',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    elevation: 2,
  },
  historyBtnTitle: { fontSize: 14, fontWeight: '800', color: '#0F172A' },
  historyBtnSub: { fontSize: 12, color: '#64748B', marginTop: 2 },
});
