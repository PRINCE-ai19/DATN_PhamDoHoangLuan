import React, { useCallback, useState } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  FlatList,
  RefreshControl,
  ActivityIndicator,
  TextInput,
} from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import {
  Menu,
  ArrowLeft,
  Calendar,
  CheckCircle2,
  ChevronRight,
  AlertCircle,
  Inbox,
  Filter,
} from 'lucide-react-native';
import { shipperEarningApi, ShipperEarningItem } from '../services/shipperEarningApi';
import { ShipperDrawerModal } from '../components/ShipperDrawerModal';

type QuickFilter = 'ALL' | 'TODAY' | 'WEEK' | 'MONTH' | 'CUSTOM';

const formatVnd = (amount: number) => `${Math.round(amount || 0).toLocaleString('vi-VN')}đ`;

const toYmd = (d: Date) => {
  const yyyy = d.getFullYear();
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const dd = String(d.getDate()).padStart(2, '0');
  return `${yyyy}-${mm}-${dd}`;
};

export const TripHistoryScreen: React.FC<any> = ({ navigation }) => {
  const [items, setItems] = useState<ShipperEarningItem[]>([]);
  const [totalCount, setTotalCount] = useState(0);
  const [pageIndex, setPageIndex] = useState(1);
  const pageSize = 10;

  const [quickFilter, setQuickFilter] = useState<QuickFilter>('ALL');
  const [customStart, setCustomStart] = useState('');
  const [customEnd, setCustomEnd] = useState('');

  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [drawerOpen, setDrawerOpen] = useState(false);

  const buildDateRange = (filter: QuickFilter): { startDate?: string; endDate?: string } => {
    const now = new Date();
    if (filter === 'TODAY') {
      const today = toYmd(now);
      return { startDate: today, endDate: today };
    }
    if (filter === 'WEEK') {
      const start = new Date(now);
      start.setDate(now.getDate() - 6);
      return { startDate: toYmd(start), endDate: toYmd(now) };
    }
    if (filter === 'MONTH') {
      const start = new Date(now.getFullYear(), now.getMonth(), 1);
      return { startDate: toYmd(start), endDate: toYmd(now) };
    }
    if (filter === 'CUSTOM') {
      return {
        startDate: customStart.trim() || undefined,
        endDate: customEnd.trim() || undefined,
      };
    }
    return {};
  };

  const fetchHistory = async (
    targetPage: number,
    filter: QuickFilter,
    append = false,
    isRefresh = false
  ) => {
    if (append) setLoadingMore(true);
    else if (isRefresh) setRefreshing(true);
    else setLoading(true);
    setError(null);

    try {
      const { startDate, endDate } = buildDateRange(filter);
      const res = await shipperEarningApi.getHistory({
        pageIndex: targetPage,
        pageSize,
        startDate,
        endDate,
      });

      setTotalCount(res.totalCount);
      setPageIndex(res.pageIndex);
      setItems((prev) => (append ? [...prev, ...res.items] : res.items));
    } catch (err: any) {
      setError(err?.response?.data?.message || 'Không thể tải lịch sử thu nhập.');
    } finally {
      setLoading(false);
      setLoadingMore(false);
      setRefreshing(false);
    }
  };

  useFocusEffect(
    useCallback(() => {
      fetchHistory(1, quickFilter, false, false);
    }, [quickFilter])
  );

  const handleApplyFilter = (nextFilter: QuickFilter) => {
    setQuickFilter(nextFilter);
    if (nextFilter !== 'CUSTOM') {
      fetchHistory(1, nextFilter, false, false);
    }
  };

  const handleLoadMore = () => {
    if (loadingMore || items.length >= totalCount) return;
    fetchHistory(pageIndex + 1, quickFilter, true, false);
  };

  const displayedSum = items.reduce((acc, cur) => acc + cur.shipperEarning, 0);

  return (
    <View style={styles.container}>
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity style={styles.iconBtn} onPress={() => setDrawerOpen(true)}>
          <Menu size={24} color="#0F172A" />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Lịch sử thu nhập</Text>
        <TouchableOpacity
          style={styles.iconBtn}
          onPress={() => navigation.navigate('ShipperIncome')}
        >
          <ArrowLeft size={22} color="#475569" />
        </TouchableOpacity>
      </View>

      {/* Bộ lọc nhanh theo ngày */}
      <View style={styles.filterBar}>
        <View style={styles.filterChipsRow}>
          {(
            [
              { key: 'ALL', label: 'Tất cả' },
              { key: 'TODAY', label: 'Hôm nay' },
              { key: 'WEEK', label: '7 ngày' },
              { key: 'MONTH', label: 'Tháng này' },
              { key: 'CUSTOM', label: 'Tùy chọn' },
            ] as { key: QuickFilter; label: string }[]
          ).map((f) => (
            <TouchableOpacity
              key={f.key}
              style={[styles.chip, quickFilter === f.key && styles.chipActive]}
              onPress={() => handleApplyFilter(f.key)}
            >
              <Text style={[styles.chipText, quickFilter === f.key && styles.chipTextActive]}>
                {f.label}
              </Text>
            </TouchableOpacity>
          ))}
        </View>

        {quickFilter === 'CUSTOM' && (
          <View style={styles.customDateRow}>
            <TextInput
              style={styles.dateInput}
              placeholder="Từ (YYYY-MM-DD)"
              placeholderTextColor="#94A3B8"
              value={customStart}
              onChangeText={setCustomStart}
            />
            <TextInput
              style={styles.dateInput}
              placeholder="Đến (YYYY-MM-DD)"
              placeholderTextColor="#94A3B8"
              value={customEnd}
              onChangeText={setCustomEnd}
            />
            <TouchableOpacity
              style={styles.applyDateBtn}
              onPress={() => fetchHistory(1, 'CUSTOM', false, false)}
            >
              <Filter size={16} color="#FFFFFF" />
            </TouchableOpacity>
          </View>
        )}
      </View>

      {/* Thanh tóm tắt kết quả lọc */}
      <View style={styles.summaryStrip}>
        <Text style={styles.summaryStripText}>
          Tổng <Text style={{ fontWeight: '900', color: '#0F172A' }}>{totalCount}</Text> đơn đã ghi nhận
        </Text>
        <Text style={styles.summaryStripAmount}>+{formatVnd(displayedSum)}</Text>
      </View>

      {/* Danh sách lịch sử thu nhập */}
      {loading ? (
        <View style={styles.centerBox}>
          <ActivityIndicator size="large" color="#0F766E" />
          <Text style={styles.stateText}>Đang tải lịch sử thu nhập...</Text>
        </View>
      ) : error ? (
        <View style={styles.centerBox}>
          <AlertCircle size={40} color="#DC2626" />
          <Text style={styles.errorText}>{error}</Text>
          <TouchableOpacity
            style={styles.retryBtn}
            onPress={() => fetchHistory(1, quickFilter, false, false)}
          >
            <Text style={styles.retryBtnText}>Thử lại</Text>
          </TouchableOpacity>
        </View>
      ) : (
        <FlatList
          data={items}
          keyExtractor={(item) => String(item.id)}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={() => fetchHistory(1, quickFilter, false, true)}
            />
          }
          contentContainerStyle={{ padding: 14, gap: 12, flexGrow: 1 }}
          ListEmptyComponent={
            <View style={styles.centerBox}>
              <Inbox size={44} color="#94A3B8" />
              <Text style={styles.emptyTitle}>Chưa có khoản thu nhập nào</Text>
              <Text style={styles.stateText}>
                Thu nhập sẽ tự động được ghi nhận ngay khi bạn hoàn thành đơn giao hàng.
              </Text>
            </View>
          }
          renderItem={({ item }) => (
            <TouchableOpacity
              style={styles.earningCard}
              activeOpacity={0.75}
              onPress={() => navigation.navigate('EarningDetail', { earningId: item.id })}
            >
              <View style={styles.cardHeaderRow}>
                <Text style={styles.orderCodeTitle}>Đơn hàng {item.orderCode}</Text>
                <View style={styles.statusPill}>
                  <CheckCircle2 size={13} color="#059669" />
                  <Text style={styles.statusPillText}>
                    {item.status === 'Completed' || item.status === 'Delivered'
                      ? 'Hoàn thành'
                      : item.status === 'Paid'
                      ? 'Đã thanh toán'
                      : item.status === 'Pending'
                      ? 'Đang xử lý'
                      : item.status}
                  </Text>
                </View>
              </View>

              <View style={styles.metaRow}>
                <Calendar size={13} color="#64748B" />
                <Text style={styles.metaTime}>
                  {new Date(item.createdAt).toLocaleString('vi-VN')}
                </Text>
              </View>

              <View style={styles.detailsGrid}>
                <View style={styles.detailRow}>
                  <Text style={styles.detailLabel}>Phí giao hàng:</Text>
                  <Text style={styles.detailValue}>{formatVnd(item.deliveryFee)}</Text>
                </View>
                <View style={styles.detailRow}>
                  <Text style={styles.detailLabel}>Khoảng cách:</Text>
                  <Text style={styles.detailValue}>{item.distanceKm} km</Text>
                </View>
              </View>

              <View style={styles.cardFooter}>
                <View>
                  <Text style={styles.earningLabel}>Thu nhập Shipper</Text>
                  <Text style={styles.earningAmount}>+{formatVnd(item.shipperEarning)}</Text>
                </View>
                <View style={styles.viewMoreRow}>
                  <Text style={styles.viewMoreText}>Chi tiết</Text>
                  <ChevronRight size={16} color="#0F766E" />
                </View>
              </View>
            </TouchableOpacity>
          )}
          ListFooterComponent={
            items.length < totalCount ? (
              <TouchableOpacity
                style={styles.loadMoreBtn}
                onPress={handleLoadMore}
                disabled={loadingMore}
              >
                {loadingMore ? (
                  <ActivityIndicator size="small" color="#0F766E" />
                ) : (
                  <Text style={styles.loadMoreText}>
                    Tải thêm ({items.length}/{totalCount})
                  </Text>
                )}
              </TouchableOpacity>
            ) : undefined
          }
        />
      )}

      <ShipperDrawerModal
        visible={drawerOpen}
        onClose={() => setDrawerOpen(false)}
        navigation={navigation}
        currentRoute="TripHistory"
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
  filterBar: {
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: '#E2E8F0',
    gap: 10,
  },
  filterChipsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
  chip: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 999,
    backgroundColor: '#F1F5F9',
  },
  chipActive: { backgroundColor: '#0F766E' },
  chipText: { fontSize: 12, fontWeight: '700', color: '#475569' },
  chipTextActive: { color: '#FFFFFF' },
  customDateRow: { flexDirection: 'row', gap: 8, alignItems: 'center' },
  dateInput: {
    flex: 1,
    borderWidth: 1,
    borderColor: '#CBD5E1',
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 7,
    fontSize: 12,
    color: '#0F172A',
    backgroundColor: '#F8FAFC',
  },
  applyDateBtn: {
    backgroundColor: '#0F766E',
    padding: 10,
    borderRadius: 8,
  },
  summaryStrip: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 10,
    backgroundColor: '#ECFDF5',
    borderBottomWidth: 1,
    borderBottomColor: '#D1FAE5',
  },
  summaryStripText: { fontSize: 12, color: '#334155', fontWeight: '600' },
  summaryStripAmount: { fontSize: 14, color: '#059669', fontWeight: '900' },
  centerBox: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 28, gap: 10 },
  emptyTitle: { fontSize: 16, fontWeight: '800', color: '#0F172A' },
  stateText: { fontSize: 13, color: '#64748B', textAlign: 'center', fontWeight: '500' },
  errorText: { fontSize: 14, color: '#DC2626', textAlign: 'center', fontWeight: '600' },
  retryBtn: {
    marginTop: 6,
    backgroundColor: '#0F766E',
    paddingHorizontal: 18,
    paddingVertical: 10,
    borderRadius: 10,
  },
  retryBtnText: { color: '#FFFFFF', fontWeight: '700', fontSize: 13 },
  earningCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 15,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    elevation: 2,
  },
  cardHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  orderCodeTitle: { fontSize: 15, fontWeight: '800', color: '#0F172A' },
  statusPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#ECFDF5',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 999,
  },
  statusPillText: { fontSize: 11, fontWeight: '700', color: '#059669' },
  metaRow: { flexDirection: 'row', alignItems: 'center', gap: 5, marginTop: 4 },
  metaTime: { fontSize: 12, color: '#64748B', fontWeight: '500' },
  detailsGrid: {
    marginTop: 10,
    paddingVertical: 8,
    borderTopWidth: 1,
    borderBottomWidth: 1,
    borderColor: '#F1F5F9',
    gap: 4,
  },
  detailRow: { flexDirection: 'row', justifyContent: 'space-between' },
  detailLabel: { fontSize: 13, color: '#64748B', fontWeight: '600' },
  detailValue: { fontSize: 13, color: '#0F172A', fontWeight: '700' },
  cardFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 10,
  },
  earningLabel: { fontSize: 11, color: '#64748B', fontWeight: '600' },
  earningAmount: { fontSize: 18, fontWeight: '900', color: '#059669', marginTop: 1 },
  viewMoreRow: { flexDirection: 'row', alignItems: 'center', gap: 2 },
  viewMoreText: { fontSize: 13, fontWeight: '700', color: '#0F766E' },
  loadMoreBtn: {
    marginVertical: 8,
    paddingVertical: 12,
    borderRadius: 12,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#0F766E',
    alignItems: 'center',
  },
  loadMoreText: { fontSize: 13, fontWeight: '800', color: '#0F766E' },
});
