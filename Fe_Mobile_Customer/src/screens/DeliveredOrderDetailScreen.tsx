import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  ScrollView,
  Image,
  TextInput,
  ActivityIndicator,
  Alert,
  Keyboard,
  KeyboardAvoidingView,
  Platform,
} from 'react-native';
import { ArrowLeft, MapPin, Star, Truck, MessageSquareQuote } from 'lucide-react-native';
import { customerApi } from '../services/customerApi';
import { resolveAssetUrl } from '../services/apiClient';
import { OrderItem, OrderReview, ShipperDetail } from '../types';

export const DeliveredOrderDetailScreen: React.FC<any> = ({ route, navigation }) => {
  const { order: initialOrder }: { order: OrderItem } = route.params;

  const [order, setOrder] = useState<OrderItem>(initialOrder);
  const [shipper, setShipper] = useState<ShipperDetail | null>(null);
  const [review, setReview] = useState<OrderReview | null>(null);
  const [loading, setLoading] = useState<boolean>(true);

  const [rating, setRating] = useState<number>(5);
  const [comment, setComment] = useState<string>('');
  const [submitting, setSubmitting] = useState<boolean>(false);
  const submittingRef = useRef<boolean>(false);

  const loadDetail = useCallback(async () => {
    setLoading(true);
    try {
      const [freshOrder, orderReview] = await Promise.all([
        customerApi.getOrderById(initialOrder.id).catch(() => initialOrder),
        customerApi.getOrderReview(initialOrder.id).catch(() => null),
      ]);

      setOrder(freshOrder);
      setReview(orderReview);

      const shipperId = freshOrder.shipperId || initialOrder.shipperId;
      if (shipperId) {
        const shipperDetail = await customerApi.getShipperById(shipperId);
        setShipper(shipperDetail);
      }
    } finally {
      setLoading(false);
    }
  }, [initialOrder]);

  useEffect(() => {
    loadDetail();
  }, [loadDetail]);

  const handleSubmitReview = async () => {
    if (submittingRef.current) return;
    Keyboard.dismiss();
    submittingRef.current = true;
    setSubmitting(true);
    try {
      const created = await customerApi.submitReview(order.id, rating, comment.trim());
      setReview(
        created || {
          id: Date.now(),
          orderId: order.id,
          customerId: order.customerId,
          shipperId: order.shipperId || 0,
          rating,
          comment: comment.trim(),
          createdAt: new Date().toISOString(),
        }
      );
      setComment('');
      if (order.shipperId) {
        const updatedShipper = await customerApi.getShipperById(order.shipperId);
        if (updatedShipper) setShipper(updatedShipper);
      }
      Alert.alert(
        'Cảm ơn bạn!',
        `Bạn đã đánh giá ${rating} sao cho tài xế ${shipper?.fullName || order.shipperName || 'giao hàng'}.`
      );
    } catch (err: any) {
      const msg =
        err?.response?.data?.message || 'Không thể gửi đánh giá lúc này. Vui lòng thử lại.';
      Alert.alert('Thông báo', msg);
    } finally {
      submittingRef.current = false;
      setSubmitting(false);
    }
  };

  const codAmount = Math.round(Number(order.codAmount || 0));
  const shippingFee = Math.round(Number(order.shippingFee || 0));
  const totalAmount = codAmount + shippingFee;
  const avatarUri = resolveAssetUrl(shipper?.avatarUrl);
  const driverName = shipper?.fullName || order.shipperName || 'Tài xế giao hàng';
  const driverRating = shipper?.rating != null ? Number(shipper.rating).toFixed(2) : '5.00';
  const displayTime = order.deliveredAt || order.createdAt;
  const statusLabel =
    order.status === 'Delivered'
      ? 'Đã giao hàng'
      : order.status === 'Returned' || order.status === 'Cancelled'
      ? 'Đã trả hàng'
      : order.status === 'Failed'
      ? 'Giao thất bại'
      : order.status === 'Pending'
      ? 'Chờ chọn tài xế'
      : order.status === 'Offered'
      ? 'Đang chờ tài xế'
      : order.status === 'Assigned'
      ? 'Đã phân công'
      : order.status === 'Accepted'
      ? 'Đã nhận đơn'
      : order.status === 'PickingUp'
      ? 'Đã lấy hàng'
      : order.status === 'InTransit'
      ? 'Đang giao hàng'
      : order.status;

  return (
    <KeyboardAvoidingView
      style={styles.container}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      {/* Top Back Bar */}
      <View style={styles.topBar}>
        <TouchableOpacity
          onPress={() => navigation.goBack()}
          style={styles.backBtn}
          activeOpacity={0.7}
        >
          <ArrowLeft size={24} color="#1E293B" />
        </TouchableOpacity>
      </View>

      <ScrollView
        style={{ flex: 1 }}
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
      >
        {/* Order Code + Date + Status Badge */}
        <Text style={styles.orderCode}>#{order.orderCode}</Text>

        <View style={styles.metaRow}>
          <Text style={styles.dateText}>
            {displayTime ? new Date(displayTime).toLocaleString('vi-VN') : '—'}
          </Text>
          <View
            style={[
              styles.statusPill,
              order.status !== 'Delivered' && styles.statusPillWarn,
            ]}
          >
            <Text
              style={[
                styles.statusPillText,
                order.status !== 'Delivered' && styles.statusPillTextWarn,
              ]}
            >
              {statusLabel}
            </Text>
          </View>
        </View>

        {/* Driver Profile Section */}
        <View style={styles.driverRow}>
          {avatarUri ? (
            <Image source={{ uri: avatarUri }} style={styles.avatarImg} />
          ) : (
            <View style={styles.avatarFallback}>
              <Truck size={26} color="#0D9488" />
            </View>
          )}
          <View style={{ flex: 1 }}>
            <Text style={styles.driverName}>{driverName}</Text>
            <Text style={styles.driverRatingLine}>
              <Text style={styles.driverRatingHighlight}>Đánh giá: {driverRating}/5</Text>
              <Text style={styles.driverRatingMuted}> Bởi khách hàng</Text>
            </Text>
            {!!shipper?.licensePlate && (
              <Text style={styles.driverPlate}>Biển số: {shipper.licensePlate}</Text>
            )}
          </View>
        </View>

        {/* Route Section */}
        <View style={styles.routeBox}>
          <View style={styles.routeRow}>
            <View style={styles.pickupDotOuter}>
              <View style={styles.pickupDotInner} />
            </View>
            <Text style={styles.addressText}>{order.pickupAddress}</Text>
          </View>

          <View style={styles.dashedConnector} />

          <View style={styles.routeRow}>
            <MapPin size={20} color="#E11D48" style={{ marginLeft: 1 }} />
            <Text style={styles.addressText}>{order.deliveryAddress}</Text>
          </View>
        </View>

        {/* Package & Fee Breakdown */}
        <View style={styles.costSection}>
          <View style={styles.costRow}>
            <Text style={styles.costLabel} numberOfLines={2}>
              1 x {order.packageName || 'Kiện hàng giao nhanh'}
            </Text>
            <Text style={styles.costValue}>{codAmount.toLocaleString('vi-VN')} vnđ</Text>
          </View>

          <View style={styles.solidDivider} />

          <View style={styles.costRow}>
            <Text style={styles.costLabel}>Phí giao hàng:</Text>
            <Text style={styles.costValue}>{shippingFee.toLocaleString('vi-VN')} vnđ</Text>
          </View>

          <View style={styles.dashedDivider} />

          <View style={styles.costRow}>
            <Text style={styles.totalLabel}>Số tiền thanh toán:</Text>
            <Text style={styles.totalValue}>{totalAmount.toLocaleString('vi-VN')} vnđ</Text>
          </View>
        </View>

        {/* Rating & Comment Section */}
        {order.status === 'Delivered' && (
          <View style={styles.reviewSection}>
            {loading ? (
              <ActivityIndicator size="small" color="#16A34A" style={{ marginVertical: 16 }} />
            ) : review ? (
              <View style={styles.reviewedCard}>
                <Text style={styles.reviewedHeading}>Đánh giá của bạn</Text>

                <View style={styles.starsRow}>
                  {[1, 2, 3, 4, 5].map((s) => (
                    <Star
                      key={s}
                      size={32}
                      color="#F59E0B"
                      fill={s <= review.rating ? '#F59E0B' : 'transparent'}
                    />
                  ))}
                </View>

                <Text style={styles.reviewedScoreText}>{review.rating} / 5 sao</Text>

                <View style={styles.commentDisplayBox}>
                  <View style={styles.commentDisplayHeader}>
                    <MessageSquareQuote size={15} color="#0D9488" />
                    <Text style={styles.commentDisplayLabel}>Bình luận của bạn</Text>
                  </View>
                  <Text style={styles.commentDisplayText}>
                    {review.comment && review.comment.trim().length > 0
                      ? review.comment
                      : 'Không có bình luận kèm theo.'}
                  </Text>
                </View>

                {!!review.createdAt && (
                  <Text style={styles.reviewDateText}>
                    Đã đánh giá lúc {new Date(review.createdAt).toLocaleString('vi-VN')}
                  </Text>
                )}
              </View>
            ) : (
              <View style={styles.rateFormBox}>
                <Text style={styles.rateFormHeading}>Đánh giá chuyến giao hàng</Text>

                <View style={styles.starsRow}>
                  {[1, 2, 3, 4, 5].map((s) => (
                    <TouchableOpacity
                      key={s}
                      onPress={() => {
                        Keyboard.dismiss();
                        setRating(s);
                      }}
                      activeOpacity={0.7}
                      style={{ padding: 4 }}
                    >
                      <Star
                        size={36}
                        color="#15803D"
                        fill={s <= rating ? '#15803D' : 'transparent'}
                      />
                    </TouchableOpacity>
                  ))}
                </View>

                <TextInput
                  style={styles.commentInput}
                  placeholder="Nhập bình luận của bạn về tài xế (tùy chọn)..."
                  placeholderTextColor="#94A3B8"
                  value={comment}
                  onChangeText={setComment}
                  multiline
                />

                <TouchableOpacity
                  style={styles.submitBtn}
                  onPress={handleSubmitReview}
                  disabled={submitting}
                  activeOpacity={0.8}
                >
                  {submitting ? (
                    <ActivityIndicator color="#FFFFFF" />
                  ) : (
                    <Text style={styles.submitBtnText}>Đánh giá</Text>
                  )}
                </TouchableOpacity>
              </View>
            )}
          </View>
        )}
      </ScrollView>
    </KeyboardAvoidingView>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#FFFFFF' },
  topBar: {
    height: 52,
    justifyContent: 'center',
    paddingHorizontal: 12,
    backgroundColor: '#FFFFFF',
  },
  backBtn: {
    width: 40,
    height: 40,
    alignItems: 'center',
    justifyContent: 'center',
  },
  content: {
    paddingHorizontal: 20,
    paddingBottom: 36,
  },
  orderCode: {
    fontSize: 18,
    fontWeight: '800',
    color: '#0F172A',
    marginTop: 4,
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 10,
    marginBottom: 20,
  },
  dateText: {
    fontSize: 13,
    color: '#475569',
    fontWeight: '500',
  },
  statusPill: {
    borderWidth: 1.5,
    borderColor: '#10B981',
    backgroundColor: '#ECFDF5',
    paddingHorizontal: 18,
    paddingVertical: 6,
    borderRadius: 8,
  },
  statusPillText: {
    fontSize: 13,
    fontWeight: '700',
    color: '#059669',
  },
  statusPillWarn: {
    borderColor: '#F59E0B',
    backgroundColor: '#FFFBEB',
  },
  statusPillTextWarn: {
    color: '#B45309',
  },
  driverRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    marginBottom: 22,
  },
  avatarImg: {
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: '#E2E8F0',
  },
  avatarFallback: {
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: '#CCFBF1',
    alignItems: 'center',
    justifyContent: 'center',
  },
  driverName: {
    fontSize: 15,
    fontWeight: '700',
    color: '#1E293B',
  },
  driverRatingLine: {
    fontSize: 13,
    marginTop: 4,
  },
  driverRatingHighlight: {
    color: '#D97706',
    fontWeight: '700',
  },
  driverRatingMuted: {
    color: '#94A3B8',
    fontWeight: '500',
  },
  driverPlate: {
    fontSize: 12,
    color: '#64748B',
    marginTop: 2,
  },
  routeBox: {
    marginBottom: 22,
  },
  routeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  pickupDotOuter: {
    width: 20,
    height: 20,
    borderRadius: 10,
    borderWidth: 2,
    borderColor: '#14B8A6',
    alignItems: 'center',
    justifyContent: 'center',
  },
  pickupDotInner: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: '#14B8A6',
  },
  dashedConnector: {
    width: 1,
    height: 22,
    borderLeftWidth: 1.5,
    borderColor: '#94A3B8',
    borderStyle: 'dashed',
    marginLeft: 9.5,
    marginVertical: 4,
  },
  addressText: {
    flex: 1,
    fontSize: 14,
    fontWeight: '700',
    color: '#0F172A',
    lineHeight: 20,
  },
  costSection: {
    marginBottom: 24,
  },
  costRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 10,
    gap: 12,
  },
  costLabel: {
    flex: 1,
    fontSize: 14,
    color: '#334155',
    fontWeight: '500',
  },
  costValue: {
    fontSize: 14,
    color: '#1E293B',
    fontWeight: '600',
  },
  solidDivider: {
    height: 1,
    backgroundColor: '#E2E8F0',
    marginVertical: 4,
  },
  dashedDivider: {
    borderBottomWidth: 1,
    borderBottomColor: '#CBD5E1',
    borderStyle: 'dashed',
    marginVertical: 4,
  },
  totalLabel: {
    fontSize: 15,
    fontWeight: '700',
    color: '#0F172A',
  },
  totalValue: {
    fontSize: 15,
    fontWeight: '800',
    color: '#0F172A',
  },
  reviewSection: {
    marginTop: 6,
  },
  rateFormBox: {
    alignItems: 'center',
    paddingTop: 8,
  },
  rateFormHeading: {
    fontSize: 14,
    fontWeight: '700',
    color: '#334155',
    marginBottom: 10,
  },
  starsRow: {
    flexDirection: 'row',
    justifyContent: 'center',
    gap: 8,
    marginVertical: 8,
  },
  commentInput: {
    width: '100%',
    borderWidth: 1,
    borderColor: '#CBD5E1',
    borderRadius: 12,
    padding: 12,
    minHeight: 74,
    textAlignVertical: 'top',
    fontSize: 13,
    color: '#0F172A',
    marginTop: 10,
    backgroundColor: '#F8FAFC',
  },
  submitBtn: {
    marginTop: 16,
    backgroundColor: '#22C55E',
    paddingVertical: 13,
    paddingHorizontal: 52,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    minWidth: 210,
  },
  submitBtnText: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '800',
  },
  reviewedCard: {
    backgroundColor: '#F8FAFC',
    borderRadius: 16,
    padding: 16,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    alignItems: 'center',
  },
  reviewedHeading: {
    fontSize: 14,
    fontWeight: '800',
    color: '#0F172A',
    marginBottom: 4,
  },
  reviewedScoreText: {
    fontSize: 13,
    fontWeight: '700',
    color: '#D97706',
    marginTop: 2,
    marginBottom: 12,
  },
  commentDisplayBox: {
    width: '100%',
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    padding: 12,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  commentDisplayHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: 6,
  },
  commentDisplayLabel: {
    fontSize: 12,
    fontWeight: '700',
    color: '#0D9488',
  },
  commentDisplayText: {
    fontSize: 13,
    color: '#1E293B',
    lineHeight: 20,
  },
  reviewDateText: {
    fontSize: 11,
    color: '#94A3B8',
    marginTop: 10,
  },
});
