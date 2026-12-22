import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  FlatList,
  RefreshControl,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { ArrowLeft, Check, Clock, Share2, X } from 'lucide-react-native';
import { OrderShareItemDto, orderShareApi } from '../services/orderShareApi';
import { signalrService } from '../services/signalrService';

type HistoryTab = 'SENT' | 'RECEIVED';

const STATUS_META: Record<string, { label: string; bg: string; color: string }> = {
  Pending: { label: 'Đang chờ', bg: '#FEF3C7', color: '#B45309' },
  Accepted: { label: 'Đã chấp nhận', bg: '#DCFCE7', color: '#15803D' },
  Rejected: { label: 'Đã từ chối', bg: '#FEE2E2', color: '#DC2626' },
  Expired: { label: 'Hết thời gian', bg: '#F1F5F9', color: '#475569' },
  Cancelled: { label: 'Đã hủy', bg: '#F1F5F9', color: '#64748B' },
};

export const OrderShareHistoryScreen: React.FC<any> = ({ navigation }) => {
  const [tab, setTab] = useState<HistoryTab>('SENT');
  const [sentList, setSentList] = useState<OrderShareItemDto[]>([]);
  const [receivedList, setReceivedList] = useState<OrderShareItemDto[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<number | null>(null);

  const loadData = useCallback(async (showSpinner = false) => {
    if (showSpinner) setLoading(true);
    setError(null);
    try {
      const [sent, received] = await Promise.all([
        orderShareApi.getSentShares(),
        orderShareApi.getReceivedShares(),
      ]);
      setSentList(sent);
      setReceivedList(received);
    } catch (err: any) {
      setError(err?.response?.data?.message || 'Không thể tải lịch sử chia sẻ đơn hàng.');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    loadData(true);
  }, [loadData]);

  useEffect(() => {
    const u1 = signalrService.onReceiveOrderShare(() => loadData(false));
    const u2 = signalrService.onOrderShareAccepted(() => loadData(false));
    const u3 = signalrService.onOrderShareRejected(() => loadData(false));
    const u4 = signalrService.onOrderShareExpired(() => loadData(false));
    const u5 = signalrService.onOrderTransferred(() => loadData(false));
    return () => {
      u1();
      u2();
      u3();
      u4();
      u5();
    };
  }, [loadData]);

  const handleAccept = async (item: OrderShareItemDto) => {
    setBusyId(item.id);
    try {
      await orderShareApi.acceptOrderShare(item.id);
      Alert.alert('Nhận đơn thành công!', `Đơn ${item.orderCode} đã chuyển sang danh sách đơn của bạn.`);
      await loadData(false);
      navigation.navigate('MainTabs', { screen: 'ShipperOrders' });
    } catch (err: any) {
      Alert.alert('Không thể nhận đơn', err?.response?.data?.message || 'Lời mời đã hết hạn hoặc không còn hợp lệ.');
      await loadData(false);
    } finally {
      setBusyId(null);
    }
  };

  const handleReject = async (item: OrderShareItemDto) => {
    setBusyId(item.id);
    try {
      await orderShareApi.rejectOrderShare(item.id);
      await loadData(false);
    } catch (err: any) {
      Alert.alert('Thông báo', err?.response?.data?.message || 'Không thể từ chối lời mời.');
    } finally {
      setBusyId(null);
    }
  };

  const handleCancel = async (item: OrderShareItemDto) => {
    setBusyId(item.id);
    try {
      await orderShareApi.cancelOrderShare(item.id);
      await loadData(false);
    } catch (err: any) {
      Alert.alert('Thông báo', err?.response?.data?.message || 'Không thể hủy lời mời.');
    } finally {
      setBusyId(null);
    }
  };

  const items = tab === 'SENT' ? sentList : receivedList;

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backBtn}>
          <ArrowLeft size={22} color="#FFFFFF" />
        </TouchableOpacity>
        <View style={{ flex: 1 }}>
          <Text style={styles.headerTitle}>Lịch Sử Chia Sẻ Đơn Hàng</Text>
          <Text style={styles.headerSub}>Theo dõi trạng thái & kết quả chuyển giao</Text>
        </View>
      </View>

      <View style={styles.tabs}>
        <TouchableOpacity
          style={[styles.tabBtn, tab === 'SENT' && styles.tabBtnActive]}
          onPress={() => setTab('SENT')}
        >
          <Text style={[styles.tabText, tab === 'SENT' && styles.tabTextActive]}>
            Đã chia sẻ ({sentList.length})
          </Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={[styles.tabBtn, tab === 'RECEIVED' && styles.tabBtnActive]}
          onPress={() => setTab('RECEIVED')}
        >
          <Text style={[styles.tabText, tab === 'RECEIVED' && styles.tabTextActive]}>
            Được chia sẻ ({receivedList.length})
          </Text>
        </TouchableOpacity>
      </View>

      {error && (
        <View style={styles.errorBanner}>
          <Text style={styles.errorText}>{error}</Text>
        </View>
      )}

      {loading ? (
        <View style={styles.centerBox}>
          <ActivityIndicator size="large" color="#0F766E" />
        </View>
      ) : (
        <FlatList
          data={items}
          keyExtractor={(item) => String(item.id)}
          contentContainerStyle={styles.listContent}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={() => {
                setRefreshing(true);
                loadData(false);
              }}
            />
          }
          renderItem={({ item }) => {
            const meta = STATUS_META[item.status] || {
              label: item.status,
              bg: '#F1F5F9',
              color: '#475569',
            };
            const timeText = new Date(item.sharedAt).toLocaleString('vi-VN');
            const isPending = item.status === 'Pending' && item.remainingSeconds > 0;

            return (
              <View style={styles.card}>
                <View style={styles.cardTop}>
                  <Text style={styles.orderCode}>{item.orderCode}</Text>
                  <View style={[styles.statusBadge, { backgroundColor: meta.bg }]}>
                    <Text style={[styles.statusText, { color: meta.color }]}>
                      {meta.label}
                    </Text>
                  </View>
                </View>

                <Text style={styles.partnerText}>
                  {tab === 'SENT'
                    ? `Người nhận: ${item.toShipperName} (${item.toShipperCode})`
                    : `Người chia sẻ: ${item.fromShipperName} (${item.fromShipperCode})`}
                </Text>

                <Text style={styles.metaText}>
                  Loại: {item.shareType === 'AutomaticFallback' ? 'Tự động tìm Shipper' : 'Chia sẻ bạn bè'} •{' '}
                  {Math.round(item.estimatedShippingFee).toLocaleString('vi-VN')} đ • {item.estimatedDistanceKm} km
                </Text>

                <Text style={styles.metaText}>
                  Khu vực: {item.pickupArea} → {item.deliveryArea}
                </Text>

                <View style={styles.timeRow}>
                  <Clock size={12} color="#64748B" />
                  <Text style={styles.timeText}>{timeText}</Text>
                </View>

                {isPending && tab === 'RECEIVED' && (
                  <View style={styles.actionsRow}>
                    <TouchableOpacity
                      style={styles.rejectBtn}
                      onPress={() => handleReject(item)}
                      disabled={busyId === item.id}
                    >
                      <X size={15} color="#DC2626" />
                      <Text style={styles.rejectBtnText}>Từ chối</Text>
                    </TouchableOpacity>
                    <TouchableOpacity
                      style={styles.acceptBtn}
                      onPress={() => handleAccept(item)}
                      disabled={busyId === item.id}
                    >
                      <Check size={15} color="#FFFFFF" />
                      <Text style={styles.acceptBtnText}>Chấp nhận ({item.remainingSeconds}s)</Text>
                    </TouchableOpacity>
                  </View>
                )}

                {isPending && tab === 'SENT' && (
                  <TouchableOpacity
                    style={styles.cancelBtn}
                    onPress={() => handleCancel(item)}
                    disabled={busyId === item.id}
                  >
                    <Text style={styles.cancelBtnText}>Hủy lời mời đang chờ</Text>
                  </TouchableOpacity>
                )}
              </View>
            );
          }}
          ListEmptyComponent={
            <View style={styles.emptyBox}>
              <Share2 size={40} color="#94A3B8" />
              <Text style={styles.emptyTitle}>Chưa có lịch sử chia sẻ</Text>
              <Text style={styles.emptyDesc}>
                Mọi lượt chia sẻ đơn hàng và kết quả chuyển giao sẽ được lưu tại đây.
              </Text>
            </View>
          }
        />
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#F8FAFC' },
  header: {
    backgroundColor: '#0F172A',
    paddingTop: 48,
    paddingBottom: 14,
    paddingHorizontal: 16,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  backBtn: { padding: 6 },
  headerTitle: { color: '#FFFFFF', fontSize: 17, fontWeight: '800' },
  headerSub: { color: '#94A3B8', fontSize: 11, marginTop: 2 },
  tabs: {
    flexDirection: 'row',
    backgroundColor: '#FFFFFF',
    borderBottomWidth: 1,
    borderBottomColor: '#E2E8F0',
  },
  tabBtn: {
    flex: 1,
    paddingVertical: 12,
    alignItems: 'center',
    borderBottomWidth: 2,
    borderBottomColor: 'transparent',
  },
  tabBtnActive: { borderBottomColor: '#0F766E' },
  tabText: { fontSize: 13, fontWeight: '700', color: '#64748B' },
  tabTextActive: { color: '#0F766E' },
  errorBanner: { backgroundColor: '#FEF2F2', padding: 10 },
  errorText: { color: '#DC2626', fontSize: 12, fontWeight: '600' },
  listContent: { padding: 14, gap: 10, paddingBottom: 32 },
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    padding: 14,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  cardTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  orderCode: { fontSize: 15, fontWeight: '800', color: '#0284C7' },
  statusBadge: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 999 },
  statusText: { fontSize: 11, fontWeight: '800' },
  partnerText: { marginTop: 6, fontSize: 13, fontWeight: '700', color: '#0F172A' },
  metaText: { marginTop: 4, fontSize: 12, color: '#475569' },
  timeRow: { flexDirection: 'row', alignItems: 'center', gap: 5, marginTop: 8 },
  timeText: { fontSize: 11, color: '#64748B' },
  actionsRow: { flexDirection: 'row', gap: 8, marginTop: 12 },
  rejectBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    paddingVertical: 10,
    borderRadius: 10,
    backgroundColor: '#FEF2F2',
    borderWidth: 1,
    borderColor: '#FECACA',
  },
  rejectBtnText: { color: '#DC2626', fontSize: 12, fontWeight: '800' },
  acceptBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    paddingVertical: 10,
    borderRadius: 10,
    backgroundColor: '#16A34A',
  },
  acceptBtnText: { color: '#FFFFFF', fontSize: 12, fontWeight: '800' },
  cancelBtn: {
    marginTop: 10,
    paddingVertical: 9,
    borderRadius: 10,
    backgroundColor: '#FEF2F2',
    alignItems: 'center',
  },
  cancelBtnText: { color: '#DC2626', fontSize: 12, fontWeight: '800' },
  centerBox: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  emptyBox: { alignItems: 'center', paddingVertical: 56, paddingHorizontal: 24 },
  emptyTitle: { marginTop: 12, fontSize: 15, fontWeight: '800', color: '#334155' },
  emptyDesc: { marginTop: 6, fontSize: 13, color: '#64748B', textAlign: 'center' },
});
