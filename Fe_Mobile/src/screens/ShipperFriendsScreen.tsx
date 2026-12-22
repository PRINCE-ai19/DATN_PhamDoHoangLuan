import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  FlatList,
  RefreshControl,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import {
  Check,
  History,
  Menu,
  Search,
  Star,
  UserMinus,
  UserPlus,
  Users,
  X,
} from 'lucide-react-native';
import {
  ShipperFriendDto,
  ShipperFriendRequestDto,
  ShipperSearchItemDto,
  shipperFriendApi,
} from '../services/shipperFriendApi';
import { signalrService } from '../services/signalrService';
import { ShipperDrawerModal } from '../components/ShipperDrawerModal';

type TabKey = 'FRIENDS' | 'REQUESTS' | 'SEARCH';

export const ShipperFriendsScreen: React.FC<any> = ({ navigation }) => {
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [tab, setTab] = useState<TabKey>('FRIENDS');

  const [friends, setFriends] = useState<ShipperFriendDto[]>([]);
  const [incomingRequests, setIncomingRequests] = useState<ShipperFriendRequestDto[]>([]);
  const [sentRequests, setSentRequests] = useState<ShipperFriendRequestDto[]>([]);
  const [searchResults, setSearchResults] = useState<ShipperSearchItemDto[]>([]);
  const [keyword, setKeyword] = useState('');

  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [searching, setSearching] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<number | null>(null);

  const loadFriendsOverview = useCallback(async (showSpinner = false) => {
    if (showSpinner) setLoading(true);
    setError(null);
    try {
      const overview = await shipperFriendApi.getFriendsOverview();
      setFriends(overview.friends || []);
      setIncomingRequests(overview.incomingRequests || []);
      setSentRequests(overview.sentRequests || []);
    } catch (err: any) {
      setError(err?.response?.data?.message || 'Không thể tải danh sách bạn bè Shipper.');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  const performSearch = useCallback(async (q: string) => {
    setSearching(true);
    setError(null);
    try {
      const list = await shipperFriendApi.searchShippers(q);
      setSearchResults(list);
    } catch (err: any) {
      setError(err?.response?.data?.message || 'Không thể tìm kiếm Shipper.');
    } finally {
      setSearching(false);
    }
  }, []);

  useEffect(() => {
    loadFriendsOverview(true);
  }, [loadFriendsOverview]);

  useEffect(() => {
    if (tab === 'SEARCH') {
      performSearch(keyword);
    }
  }, [tab]);

  // Lắng nghe SignalR kết bạn real-time
  useEffect(() => {
    const unsubReq = signalrService.onFriendRequest(() => {
      loadFriendsOverview(false);
    });
    const unsubAcc = signalrService.onFriendRequestAccepted(() => {
      loadFriendsOverview(false);
    });
    const unsubRecon = signalrService.onReconnected(() => {
      loadFriendsOverview(false);
    });
    return () => {
      unsubReq();
      unsubAcc();
      unsubRecon();
    };
  }, [loadFriendsOverview]);

  const handleSendRequest = async (shipperId: number) => {
    setBusyId(shipperId);
    try {
      await shipperFriendApi.sendFriendRequest(shipperId);
      Alert.alert('Đã gửi lời mời', 'Lời mời kết bạn đã được gửi đến Shipper.');
      await Promise.all([loadFriendsOverview(false), performSearch(keyword)]);
    } catch (err: any) {
      Alert.alert('Thông báo', err?.response?.data?.message || 'Không thể gửi lời mời kết bạn.');
    } finally {
      setBusyId(null);
    }
  };

  const handleAccept = async (friendshipId: number) => {
    setBusyId(friendshipId);
    try {
      await shipperFriendApi.acceptFriendRequest(friendshipId);
      Alert.alert('Thành công', 'Đã chấp nhận lời mời kết bạn! Giờ các bạn có thể chia sẻ đơn hàng cho nhau.');
      await loadFriendsOverview(false);
    } catch (err: any) {
      Alert.alert('Lỗi', err?.response?.data?.message || 'Không thể chấp nhận lời mời.');
    } finally {
      setBusyId(null);
    }
  };

  const handleReject = async (friendshipId: number) => {
    setBusyId(friendshipId);
    try {
      await shipperFriendApi.rejectFriendRequest(friendshipId);
      await loadFriendsOverview(false);
    } catch (err: any) {
      Alert.alert('Lỗi', err?.response?.data?.message || 'Không thể từ chối lời mời.');
    } finally {
      setBusyId(null);
    }
  };

  const handleRemove = (friendshipId: number, name: string, isFriend: boolean) => {
    Alert.alert(
      isFriend ? 'Hủy kết bạn' : 'Hủy lời mời kết bạn',
      isFriend
        ? `Bạn có chắc muốn hủy kết bạn với ${name}?`
        : `Hủy lời mời kết bạn đã gửi cho ${name}?`,
      [
        { text: 'Không', style: 'cancel' },
        {
          text: 'Xác nhận',
          style: 'destructive',
          onPress: async () => {
            setBusyId(friendshipId);
            try {
              await shipperFriendApi.removeFriendship(friendshipId);
              await loadFriendsOverview(false);
              if (tab === 'SEARCH') await performSearch(keyword);
            } catch (err: any) {
              Alert.alert('Lỗi', err?.response?.data?.message || 'Thao tác thất bại.');
            } finally {
              setBusyId(null);
            }
          },
        },
      ]
    );
  };

  const renderFriendCard = ({ item }: { item: ShipperFriendDto }) => (
    <View style={styles.card}>
      <View style={styles.avatarWrap}>
        <Text style={styles.avatarLetter}>{(item.fullName || 'S').charAt(0).toUpperCase()}</Text>
        <View
          style={[
            styles.statusDot,
            { backgroundColor: item.isOnline ? '#22C55E' : '#94A3B8' },
          ]}
        />
      </View>

      <View style={{ flex: 1 }}>
        <View style={styles.nameRow}>
          <Text style={styles.name} numberOfLines={1}>
            {item.fullName}
          </Text>
          <View style={styles.ratingChip}>
            <Star size={11} color="#D97706" />
            <Text style={styles.ratingText}>{item.rating.toFixed(1)}</Text>
          </View>
        </View>

        <Text style={styles.subText}>
          {item.shipperCode} • {item.vehicleType} ({item.licensePlate})
        </Text>

        <View style={styles.badgesRow}>
          <View
            style={[
              styles.badge,
              { backgroundColor: item.isOnline ? '#DCFCE7' : '#F1F5F9' },
            ]}
          >
            <Text
              style={[
                styles.badgeText,
                { color: item.isOnline ? '#15803D' : '#64748B' },
              ]}
            >
              {item.isOnline ? 'Online' : 'Offline'}
            </Text>
          </View>

          <View
            style={[
              styles.badge,
              {
                backgroundColor: item.canReceiveOrder
                  ? '#E0F2FE'
                  : item.isOnline
                  ? '#FEF3C7'
                  : '#F1F5F9',
              },
            ]}
          >
            <Text
              style={[
                styles.badgeText,
                {
                  color: item.canReceiveOrder
                    ? '#0369A1'
                    : item.isOnline
                    ? '#B45309'
                    : '#64748B',
                },
              ]}
            >
              {item.canReceiveOrder
                ? `Sẵn sàng (${item.currentActiveOrders}/${item.maxActiveOrders})`
                : item.isOnline
                ? 'Đang bận'
                : 'Không sẵn sàng'}
            </Text>
          </View>
        </View>
      </View>

      <TouchableOpacity
        style={styles.unfriendBtn}
        onPress={() => handleRemove(item.friendshipId, item.fullName, true)}
        disabled={busyId === item.friendshipId}
      >
        <UserMinus size={17} color="#DC2626" />
      </TouchableOpacity>
    </View>
  );

  const renderSearchCard = ({ item }: { item: ShipperSearchItemDto }) => {
    const isBusy =
      busyId !== null &&
      (busyId === item.shipperId ||
        (item.friendshipId != null && busyId === item.friendshipId));
    return (
      <View style={styles.card}>
        <View style={styles.avatarWrap}>
          <Text style={styles.avatarLetter}>{(item.fullName || 'S').charAt(0).toUpperCase()}</Text>
          <View
            style={[
              styles.statusDot,
              { backgroundColor: item.isOnline ? '#22C55E' : '#94A3B8' },
            ]}
          />
        </View>

        <View style={{ flex: 1 }}>
          <Text style={styles.name} numberOfLines={1}>
            {item.fullName}
          </Text>
          <Text style={styles.subText}>
            {item.shipperCode} • @{item.username}
          </Text>
          <Text style={styles.subText}>
            {item.isOnline ? (item.isAvailable ? 'Online • Sẵn sàng' : 'Online • Bận') : 'Offline'} •{' '}
            {item.licensePlate}
          </Text>
        </View>

        {item.relationshipStatus === 'Accepted' ? (
          <View style={styles.friendTag}>
            <Text style={styles.friendTagText}>Bạn bè</Text>
          </View>
        ) : item.relationshipStatus === 'PendingSent' ? (
          <View style={styles.pendingTag}>
            <Text style={styles.pendingTagText}>Đã gửi</Text>
          </View>
        ) : item.relationshipStatus === 'PendingReceived' && item.friendshipId ? (
          <TouchableOpacity
            style={styles.addBtn}
            onPress={() => handleAccept(item.friendshipId!)}
            disabled={isBusy}
          >
            <Check size={15} color="#FFFFFF" />
            <Text style={styles.addBtnText}>Chấp nhận</Text>
          </TouchableOpacity>
        ) : (
          <TouchableOpacity
            style={styles.addBtn}
            onPress={() => handleSendRequest(item.shipperId)}
            disabled={isBusy}
          >
            {isBusy ? (
              <ActivityIndicator size="small" color="#FFFFFF" />
            ) : (
              <>
                <UserPlus size={15} color="#FFFFFF" />
                <Text style={styles.addBtnText}>Kết bạn</Text>
              </>
            )}
          </TouchableOpacity>
        )}
      </View>
    );
  };

  return (
    <View style={styles.container}>
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity onPress={() => setDrawerOpen(true)} style={styles.menuBtn}>
          <Menu size={22} color="#FFFFFF" />
        </TouchableOpacity>
        <View style={{ flex: 1 }}>
          <Text style={styles.headerTitle}>Bạn Bè Shipper</Text>
          <Text style={styles.headerSub}>Kết nối đồng nghiệp & chia sẻ đơn hàng</Text>
        </View>
        <TouchableOpacity
          style={styles.historyBtn}
          onPress={() => navigation.navigate('OrderShareHistory')}
        >
          <History size={18} color="#FFFFFF" />
          <Text style={styles.historyBtnText}>Lịch sử</Text>
        </TouchableOpacity>
      </View>

      {/* Tabs */}
      <View style={styles.tabs}>
        <TouchableOpacity
          style={[styles.tabBtn, tab === 'FRIENDS' && styles.tabBtnActive]}
          onPress={() => setTab('FRIENDS')}
        >
          <Text style={[styles.tabText, tab === 'FRIENDS' && styles.tabTextActive]}>
            Bạn bè ({friends.length})
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={[styles.tabBtn, tab === 'REQUESTS' && styles.tabBtnActive]}
          onPress={() => setTab('REQUESTS')}
        >
          <Text style={[styles.tabText, tab === 'REQUESTS' && styles.tabTextActive]}>
            Lời mời ({incomingRequests.length})
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={[styles.tabBtn, tab === 'SEARCH' && styles.tabBtnActive]}
          onPress={() => setTab('SEARCH')}
        >
          <Text style={[styles.tabText, tab === 'SEARCH' && styles.tabTextActive]}>
            Tìm Shipper
          </Text>
        </TouchableOpacity>
      </View>

      {error && (
        <View style={styles.errorBanner}>
          <Text style={styles.errorBannerText}>{error}</Text>
        </View>
      )}

      {/* Tab 1: Danh sách bạn bè */}
      {tab === 'FRIENDS' &&
        (loading ? (
          <View style={styles.centerBox}>
            <ActivityIndicator size="large" color="#0F766E" />
          </View>
        ) : (
          <FlatList
            data={friends}
            keyExtractor={(item) => String(item.friendshipId)}
            renderItem={renderFriendCard}
            contentContainerStyle={styles.listContent}
            refreshControl={
              <RefreshControl
                refreshing={refreshing}
                onRefresh={() => {
                  setRefreshing(true);
                  loadFriendsOverview(false);
                }}
              />
            }
            ListEmptyComponent={
              <View style={styles.emptyBox}>
                <Users size={42} color="#94A3B8" />
                <Text style={styles.emptyTitle}>Chưa có bạn bè Shipper nào</Text>
                <Text style={styles.emptyDesc}>
                  Chuyển sang tab "Tìm Shipper" để kết bạn và chia sẻ đơn hàng khi cần hỗ trợ.
                </Text>
                <TouchableOpacity
                  style={styles.primaryBtn}
                  onPress={() => setTab('SEARCH')}
                >
                  <Text style={styles.primaryBtnText}>Tìm kiếm Shipper ngay</Text>
                </TouchableOpacity>
              </View>
            }
          />
        ))}

      {/* Tab 2: Lời mời kết bạn */}
      {tab === 'REQUESTS' && (
        <FlatList
          data={[
            ...incomingRequests.map((r) => ({ ...r, section: 'INCOMING' as const })),
            ...sentRequests.map((r) => ({ ...r, section: 'SENT' as const })),
          ]}
          keyExtractor={(item) => `${item.section}-${item.friendshipId}`}
          contentContainerStyle={styles.listContent}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={() => {
                setRefreshing(true);
                loadFriendsOverview(false);
              }}
            />
          }
          renderItem={({ item }) => (
            <View style={styles.card}>
              <View style={styles.avatarWrap}>
                <Text style={styles.avatarLetter}>
                  {(item.fullName || 'S').charAt(0).toUpperCase()}
                </Text>
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.name}>{item.fullName}</Text>
                <Text style={styles.subText}>
                  {item.shipperCode} • {item.licensePlate}
                </Text>
                <Text style={styles.requestTag}>
                  {item.isIncoming ? 'Lời mời kết bạn đến' : 'Lời mời bạn đã gửi'}
                </Text>
              </View>

              {item.isIncoming ? (
                <View style={styles.reqActions}>
                  <TouchableOpacity
                    style={styles.acceptIconBtn}
                    onPress={() => handleAccept(item.friendshipId)}
                    disabled={busyId === item.friendshipId}
                  >
                    <Check size={18} color="#FFFFFF" />
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={styles.rejectIconBtn}
                    onPress={() => handleReject(item.friendshipId)}
                    disabled={busyId === item.friendshipId}
                  >
                    <X size={18} color="#DC2626" />
                  </TouchableOpacity>
                </View>
              ) : (
                <TouchableOpacity
                  style={styles.cancelReqBtn}
                  onPress={() => handleRemove(item.friendshipId, item.fullName, false)}
                >
                  <Text style={styles.cancelReqText}>Hủy</Text>
                </TouchableOpacity>
              )}
            </View>
          )}
          ListEmptyComponent={
            <View style={styles.emptyBox}>
              <Users size={42} color="#94A3B8" />
              <Text style={styles.emptyTitle}>Không có lời mời đang chờ</Text>
              <Text style={styles.emptyDesc}>
                Các lời mời kết bạn mới sẽ hiển thị tại đây theo thời gian thực.
              </Text>
            </View>
          }
        />
      )}

      {/* Tab 3: Tìm kiếm Shipper */}
      {tab === 'SEARCH' && (
        <View style={{ flex: 1 }}>
          <View style={styles.searchBar}>
            <Search size={18} color="#64748B" />
            <TextInput
              style={styles.searchInput}
              value={keyword}
              onChangeText={setKeyword}
              placeholder="Tìm theo tên, tài khoản hoặc mã SHP-0001..."
              placeholderTextColor="#94A3B8"
              returnKeyType="search"
              onSubmitEditing={() => performSearch(keyword)}
            />
            <TouchableOpacity
              style={styles.searchBtn}
              onPress={() => performSearch(keyword)}
            >
              <Text style={styles.searchBtnText}>Tìm</Text>
            </TouchableOpacity>
          </View>

          {searching ? (
            <View style={styles.centerBox}>
              <ActivityIndicator size="large" color="#0F766E" />
            </View>
          ) : (
            <FlatList
              data={searchResults}
              keyExtractor={(item) => String(item.shipperId)}
              renderItem={renderSearchCard}
              contentContainerStyle={styles.listContent}
              ListEmptyComponent={
                <View style={styles.emptyBox}>
                  <Search size={38} color="#94A3B8" />
                  <Text style={styles.emptyTitle}>Không tìm thấy Shipper phù hợp</Text>
                  <Text style={styles.emptyDesc}>
                    Thử tìm theo tên đầy đủ, tên đăng nhập hoặc mã tài khoản (ví dụ: SHP-0002).
                  </Text>
                </View>
              }
            />
          )}
        </View>
      )}

      <ShipperDrawerModal
        visible={drawerOpen}
        onClose={() => setDrawerOpen(false)}
        navigation={navigation}
        currentRoute="ShipperFriends"
      />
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
  menuBtn: { padding: 6 },
  headerTitle: { color: '#FFFFFF', fontSize: 17, fontWeight: '800' },
  headerSub: { color: '#94A3B8', fontSize: 11, marginTop: 2 },
  historyBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: '#0F766E',
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderRadius: 10,
  },
  historyBtnText: { color: '#FFFFFF', fontSize: 12, fontWeight: '700' },
  tabs: {
    flexDirection: 'row',
    backgroundColor: '#FFFFFF',
    borderBottomWidth: 1,
    borderBottomColor: '#E2E8F0',
    paddingHorizontal: 8,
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
  errorBanner: {
    backgroundColor: '#FEF2F2',
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderBottomWidth: 1,
    borderBottomColor: '#FECACA',
  },
  errorBannerText: { color: '#DC2626', fontSize: 12, fontWeight: '600' },
  listContent: { padding: 14, gap: 10, paddingBottom: 32 },
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    padding: 12,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  avatarWrap: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: '#0F766E',
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  avatarLetter: { color: '#FFFFFF', fontSize: 17, fontWeight: '800' },
  statusDot: {
    position: 'absolute',
    bottom: 0,
    right: 0,
    width: 12,
    height: 12,
    borderRadius: 6,
    borderWidth: 2,
    borderColor: '#FFFFFF',
  },
  nameRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  name: { fontSize: 14, fontWeight: '800', color: '#0F172A', flexShrink: 1 },
  ratingChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
    backgroundColor: '#FEF3C7',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 6,
  },
  ratingText: { fontSize: 10, fontWeight: '700', color: '#B45309' },
  subText: { fontSize: 12, color: '#64748B', marginTop: 2 },
  badgesRow: { flexDirection: 'row', gap: 6, marginTop: 6 },
  badge: { paddingHorizontal: 8, paddingVertical: 3, borderRadius: 6 },
  badgeText: { fontSize: 11, fontWeight: '700' },
  unfriendBtn: {
    padding: 8,
    backgroundColor: '#FEF2F2',
    borderRadius: 10,
  },
  requestTag: {
    marginTop: 4,
    fontSize: 11,
    fontWeight: '700',
    color: '#0284C7',
  },
  reqActions: { flexDirection: 'row', gap: 8 },
  acceptIconBtn: {
    width: 36,
    height: 36,
    borderRadius: 10,
    backgroundColor: '#16A34A',
    alignItems: 'center',
    justifyContent: 'center',
  },
  rejectIconBtn: {
    width: 36,
    height: 36,
    borderRadius: 10,
    backgroundColor: '#FEF2F2',
    borderWidth: 1,
    borderColor: '#FECACA',
    alignItems: 'center',
    justifyContent: 'center',
  },
  cancelReqBtn: {
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 8,
    backgroundColor: '#F1F5F9',
  },
  cancelReqText: { fontSize: 12, fontWeight: '700', color: '#475569' },
  searchBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    margin: 14,
    marginBottom: 4,
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    paddingHorizontal: 12,
    paddingVertical: 6,
  },
  searchInput: { flex: 1, fontSize: 13, color: '#0F172A', paddingVertical: 6 },
  searchBtn: {
    backgroundColor: '#0F766E',
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 8,
  },
  searchBtnText: { color: '#FFFFFF', fontSize: 12, fontWeight: '800' },
  addBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: '#0284C7',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 10,
  },
  addBtnText: { color: '#FFFFFF', fontSize: 12, fontWeight: '800' },
  friendTag: {
    backgroundColor: '#DCFCE7',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
  },
  friendTagText: { color: '#15803D', fontSize: 11, fontWeight: '800' },
  pendingTag: {
    backgroundColor: '#FEF3C7',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
  },
  pendingTagText: { color: '#B45309', fontSize: 11, fontWeight: '800' },
  centerBox: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24 },
  emptyBox: { alignItems: 'center', paddingVertical: 48, paddingHorizontal: 24 },
  emptyTitle: { marginTop: 12, fontSize: 15, fontWeight: '800', color: '#334155' },
  emptyDesc: {
    marginTop: 6,
    fontSize: 13,
    color: '#64748B',
    textAlign: 'center',
    lineHeight: 19,
  },
  primaryBtn: {
    marginTop: 16,
    backgroundColor: '#0F766E',
    paddingHorizontal: 18,
    paddingVertical: 11,
    borderRadius: 10,
  },
  primaryBtnText: { color: '#FFFFFF', fontSize: 13, fontWeight: '800' },
});
