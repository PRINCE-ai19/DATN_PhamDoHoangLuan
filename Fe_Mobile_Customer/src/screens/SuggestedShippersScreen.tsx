import React, { useEffect, useState } from 'react';
import {
  View,
  Text,
  FlatList,
  TouchableOpacity,
  StyleSheet,
  ActivityIndicator,
  Alert,
  Image,
} from 'react-native';
import { ArrowLeft, User, Star, Award, Shuffle } from 'lucide-react-native';
import { resolveAssetUrl } from '../services/apiClient';
import { customerApi } from '../services/customerApi';
import { OrderItem, ScoredShipper } from '../types';

export const SuggestedShippersScreen: React.FC<any> = ({ route, navigation }) => {
  const { order }: { order: OrderItem } = route.params;
  const rejectedShipperIds: number[] = route.params?.rejectedShipperIds || [];
  const [candidates, setCandidates] = useState<ScoredShipper[]>([]);
  const [loading, setLoading] = useState(true);
  const [requestingId, setRequestingId] = useState<number | null>(null);

  useEffect(() => {
    const loadSuggestions = async () => {
      try {
        const result = await customerApi.suggestShippers(order.id);
        const allCandidates = result.rankedCandidates || [];
        // Lọc bỏ những tài xế đã từ chối đơn hàng này
        const availableCandidates = allCandidates.filter(
          (c: ScoredShipper) => !rejectedShipperIds.includes(c.shipperId)
        );
        setCandidates(availableCandidates);
      } catch (err: any) {
        Alert.alert('Thông báo', err?.response?.data?.message || 'Chưa tìm thấy tài xế Online phù hợp.');
      } finally {
        setLoading(false);
      }
    };
    loadSuggestions();
  }, [order.id]);

  const handleChooseShipper = async (shipper: ScoredShipper, isRandom: boolean = false) => {
    setRequestingId(shipper.shipperId);
    try {
      await customerApi.requestShipper(order.id, shipper.shipperId);
      // Chuyển ngay sang màn hình theo dõi (chờ Shipper bấm Nhận đơn Real-time!)
      navigation.replace('OrderTracking', {
        order: { ...order, shipperId: shipper.shipperId, shipperName: shipper.fullName, status: 'Offered' },
        shipper,
        isRandomDispatch: isRandom,
        rejectedShipperIds: [...rejectedShipperIds],
      });
    } catch (err: any) {
      Alert.alert('Lỗi', err?.response?.data?.message || 'Không thể gửi yêu cầu cho tài xế.');
    } finally {
      setRequestingId(null);
    }
  };

  // Chọn ngẫu nhiên một tài xế trong danh sách khả dụng
  const handleRandomPick = () => {
    if (candidates.length === 0 || requestingId !== null) return;
    const randomIndex = Math.floor(Math.random() * candidates.length);
    handleChooseShipper(candidates[randomIndex], true);
  };

  return (
    <View style={styles.container}>
      {/* Header: ← | Tài xế | Nút Ngẫu nhiên */}
      <View style={styles.header}>
        <TouchableOpacity onPress={() => navigation.goBack()} style={{ padding: 6 }}>
          <ArrowLeft size={22} color="#0F172A" />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Tài xế gợi ý</Text>
        <TouchableOpacity
          style={styles.randomBtn}
          onPress={handleRandomPick}
          disabled={candidates.length === 0 || requestingId !== null}
        >
          <Shuffle size={14} color="#0D9488" style={{ marginRight: 4 }} />
          <Text style={styles.randomText}>Ngẫu nhiên</Text>
        </TouchableOpacity>
      </View>

      <View style={styles.infoBanner}>
        <Award size={16} color="#0D9488" />
        <Text style={styles.infoText}>
          Hệ thống sắp xếp theo thứ tự ưu tiên (Thuật toán Weighted Scoring)
        </Text>
      </View>

      {loading ? (
        <View style={styles.center}>
          <ActivityIndicator size="large" color="#0D9488" />
          <Text style={{ marginTop: 10, color: '#64748B' }}>
            Đang chạy Weighted Scoring tìm tài xế tốt nhất...
          </Text>
        </View>
      ) : (
        <FlatList
          data={candidates}
          keyExtractor={(item) => String(item.shipperId)}
          contentContainerStyle={{ padding: 14, gap: 12 }}
          renderItem={({ item, index }) => {
            const avatarUri = resolveAssetUrl(item.avatarUrl);
            const activeOrders = item.currentActiveOrders ?? item.currentLoad ?? 0;
            const ratingValue = item.rating != null ? item.rating.toFixed(1) : '5.0';
            return (
              <TouchableOpacity
                style={[styles.card, index === 0 && styles.topCard]}
                onPress={() => handleChooseShipper(item)}
                disabled={requestingId !== null}
                activeOpacity={0.8}
              >
                <View style={styles.avatarBox}>
                  {avatarUri ? (
                    <Image source={{ uri: avatarUri }} style={styles.avatarImg} />
                  ) : (
                    <User size={28} color={index === 0 ? '#0D9488' : '#475569'} />
                  )}
                </View>

                <View style={{ flex: 1 }}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                    <Text style={styles.name}>{item.fullName}</Text>
                    {index === 0 && (
                      <View style={styles.topBadge}>
                        <Text style={styles.topBadgeText}>Top 1 • {item.totalScore}đ</Text>
                      </View>
                    )}
                  </View>

                  <Text style={styles.meta}>Biển số: {item.licensePlate} ({item.vehicleType})</Text>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: 2 }}>
                    <Star size={13} color="#F59E0B" fill="#F59E0B" />
                    <Text style={styles.meta}>Đánh giá: {ratingValue}/5</Text>
                  </View>
                  <Text style={styles.meta}>
                    Khoảng cách: {item.distanceKm.toFixed(2)} km • Đang giao: {activeOrders} đơn
                  </Text>
                </View>

                {requestingId === item.shipperId && (
                  <ActivityIndicator color="#0D9488" />
                )}
              </TouchableOpacity>
            );
          }}
          ListEmptyComponent={
            <Text style={styles.emptyText}>
              Hiện chưa có tài xế nào đang Online. Hãy bật Online ở App Shipper rồi thử lại!
            </Text>
          }
        />
      )}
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
    paddingHorizontal: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#E2E8F0',
  },
  headerTitle: { fontSize: 17, fontWeight: '800', color: '#0F172A' },
  randomBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F0FDFA',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#99F6E4',
  },
  randomText: { fontSize: 13, fontWeight: '700', color: '#0D9488' },
  infoBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#CCFBF1',
    paddingHorizontal: 14,
    paddingVertical: 10,
  },
  infoText: { fontSize: 12, color: '#0F766E', fontWeight: '700', flex: 1 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    padding: 14,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    elevation: 2,
  },
  topCard: { borderColor: '#0D9488', borderWidth: 1.5 },
  avatarBox: {
    width: 58,
    height: 58,
    borderRadius: 29,
    backgroundColor: '#F1F5F9',
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  avatarImg: {
    width: '100%',
    height: '100%',
  },
  name: { fontSize: 15, fontWeight: '800', color: '#0F172A' },
  topBadge: {
    backgroundColor: '#0D9488',
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 8,
  },
  topBadgeText: { color: '#FFFFFF', fontSize: 10, fontWeight: '800' },
  meta: { fontSize: 12, color: '#64748B', marginTop: 2 },
  emptyText: { textAlign: 'center', color: '#64748B', marginTop: 50, paddingHorizontal: 24 },
});
