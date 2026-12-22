import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import * as signalR from '@microsoft/signalr';
import {
  ResponsiveContainer,
  ComposedChart,
  Bar,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  PieChart,
  Pie,
  Cell,
} from 'recharts';
import {
  Package,
  Users,
  DollarSign,
  Star,
  RefreshCw,
  CheckCircle2,
  Clock,
  ArrowUpRight,
  Truck,
  TrendingUp,
  Route,
  UserCheck,
  Award,
  MessageSquareQuote,
  Radio,
  RotateCcw,
  Activity,
} from 'lucide-react';
import { orderService } from '../services/orderService';
import { shipperService } from '../services/shipperService';
import { customerService } from '../services/customerService';
import { pricingService } from '../services/pricingService';
import type {
  CustomerResponse,
  DeliveryPricingConfig,
  OrderResponse,
  OrderReviewAdmin,
  ShipperResponse,
} from '../types';

type ChartRange = '7D' | '14D' | '30D' | 'ACTIVE_DAYS';

const toLocalYmd = (dateInput: string | Date): string => {
  const d = typeof dateInput === 'string' ? new Date(dateInput) : dateInput;
  if (Number.isNaN(d.getTime())) return '';
  const yyyy = d.getFullYear();
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const dd = String(d.getDate()).padStart(2, '0');
  return `${yyyy}-${mm}-${dd}`;
};

const formatShortDay = (ymd: string): string => {
  const parts = ymd.split('-');
  if (parts.length !== 3) return ymd;
  return `${parts[2]}/${parts[1]}`;
};

const formatVND = (amount: number): string =>
  new Intl.NumberFormat('vi-VN', { style: 'currency', currency: 'VND' }).format(
    Math.round(amount || 0)
  );

const formatCompactVND = (amount: number): string => {
  if (amount >= 1_000_000) {
    return `${(amount / 1_000_000).toFixed(1)}tr`;
  }
  if (amount >= 1_000) {
    return `${Math.round(amount / 1_000)}k`;
  }
  return `${Math.round(amount)}`;
};

const formatOrderStatus = (status: string): string => {
  switch (status) {
    case 'Pending':
      return 'Chờ phân công';
    case 'Offered':
      return 'Chờ tài xế nhận';
    case 'Assigned':
      return 'Đã phân công';
    case 'Accepted':
      return 'Tài xế đã nhận';
    case 'PickingUp':
      return 'Đã lấy hàng';
    case 'InTransit':
      return 'Đang giao hàng';
    case 'Delivered':
    case 'Completed':
      return 'Đã giao hàng';
    case 'Failed':
      return 'Giao thất bại';
    case 'Returned':
    case 'Cancelled':
      return 'Đã trả hàng';
    default:
      return status;
  }
};

const getStatusBadgeClass = (status: string): string => {
  switch (status) {
    case 'Pending':
      return 'bg-amber-50 text-amber-700 border border-amber-200';
    case 'Offered':
      return 'bg-sky-50 text-sky-700 border border-sky-200';
    case 'Assigned':
    case 'Accepted':
      return 'bg-blue-50 text-blue-700 border border-blue-200';
    case 'PickingUp':
    case 'InTransit':
      return 'bg-indigo-50 text-indigo-700 border border-indigo-200';
    case 'Delivered':
    case 'Completed':
      return 'bg-emerald-50 text-emerald-700 border border-emerald-200';
    case 'Returned':
    case 'Cancelled':
      return 'bg-orange-50 text-orange-700 border border-orange-200';
    case 'Failed':
      return 'bg-red-50 text-red-700 border border-red-200';
    default:
      return 'bg-slate-100 text-slate-700 border border-slate-200';
  }
};

export const DashboardPage: React.FC = () => {
  const [orders, setOrders] = useState<OrderResponse[]>([]);
  const [totalOrdersCount, setTotalOrdersCount] = useState<number>(0);
  const [shippers, setShippers] = useState<ShipperResponse[]>([]);
  const [customers, setCustomers] = useState<CustomerResponse[]>([]);
  const [totalCustomersCount, setTotalCustomersCount] = useState<number>(0);
  const [reviews, setReviews] = useState<OrderReviewAdmin[]>([]);
  const [pricingConfig, setPricingConfig] = useState<DeliveryPricingConfig | null>(null);

  const [loading, setLoading] = useState<boolean>(true);
  const [chartRange, setChartRange] = useState<ChartRange>('ACTIVE_DAYS');
  const [hubConnected, setHubConnected] = useState<boolean>(false);
  const [lastUpdatedTime, setLastUpdatedTime] = useState<string>('');
  const [liveEventBanner, setLiveEventBanner] = useState<string | null>(null);

  const fetchDashboardData = useCallback(async (silent = false) => {
    try {
      if (!silent) setLoading(true);
      const [ordersRes, shippersRes, customersRes, reviewsRes, pricingRes] = await Promise.all([
        orderService.getOrders({ pageIndex: 1, pageSize: 500 }),
        shipperService.getShippers({ pageIndex: 1, pageSize: 100 }),
        customerService.getCustomers({ pageIndex: 1, pageSize: 200 }).catch(() => null),
        orderService.getAllReviews().catch(() => null),
        pricingService.getActiveConfig().catch(() => null),
      ]);

      if (ordersRes?.success) {
        setOrders(ordersRes.data.items || []);
        setTotalOrdersCount(ordersRes.data.totalCount ?? ordersRes.data.items.length);
      }
      if (shippersRes?.success) {
        setShippers(shippersRes.data.items || []);
      }
      if (customersRes?.success) {
        setCustomers(customersRes.data.items || []);
        setTotalCustomersCount(customersRes.data.totalCount ?? customersRes.data.items.length);
      }
      if (reviewsRes?.success && Array.isArray(reviewsRes.data)) {
        setReviews(reviewsRes.data);
      }
      if (pricingRes?.success && pricingRes.data) {
        setPricingConfig(pricingRes.data);
      }

      setLastUpdatedTime(
        new Date().toLocaleTimeString('vi-VN', {
          hour12: false,
          hour: '2-digit',
          minute: '2-digit',
          second: '2-digit',
        })
      );
    } catch (error) {
      console.error('Lỗi khi tải dữ liệu Tổng quan:', error);
    } finally {
      if (!silent) setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchDashboardData(false);
  }, [fetchDashboardData]);

  // Kết nối SignalR cập nhật trực tiếp số liệu và biểu đồ khi có biến động đơn hàng / GPS
  useEffect(() => {
    const hubUrl = import.meta.env.VITE_SIGNALR_HUB_URL || 'http://localhost:5122/hubs/tracking';
    const conn = new signalR.HubConnectionBuilder()
      .withUrl(hubUrl)
      .withAutomaticReconnect()
      .build();

    conn
      .start()
      .then(() => {
        setHubConnected(true);
        return conn.invoke('JoinAdminGroup');
      })
      .catch(() => setHubConnected(false));

    conn.onreconnected(() => {
      setHubConnected(true);
      conn.invoke('JoinAdminGroup').catch(() => {});
      fetchDashboardData(true);
    });

    conn.onclose(() => setHubConnected(false));

    conn.on('ReceiveOrderStatusChanged', (_orderId: number, _status: string, message: string) => {
      setLiveEventBanner(message);
      fetchDashboardData(true);
    });

    return () => {
      conn.stop();
    };
  }, [fetchDashboardData]);

  // ============================================================================
  // TÍNH TOÁN CÁC CHỈ SỐ THỐNG KÊ TỪ DỮ LIỆU THẬT
  // ============================================================================
  const metrics = useMemo(() => {
    const todayYmd = toLocalYmd(new Date());
    const ordersToday = orders.filter((o) => o.createdAt && toLocalYmd(o.createdAt) === todayYmd);

    const pendingOrders = orders.filter((o) => o.status === 'Pending');
    const inProgressOrders = orders.filter((o) =>
      ['Offered', 'Assigned', 'Accepted', 'PickingUp', 'InTransit'].includes(o.status)
    );
    const pickedUpOrInTransit = orders.filter((o) =>
      ['PickingUp', 'InTransit'].includes(o.status)
    );
    const waitingShipperConfirm = orders.filter((o) =>
      ['Offered', 'Assigned', 'Accepted'].includes(o.status)
    );

    const deliveredOrders = orders.filter(
      (o) => o.status === 'Delivered' || o.status === 'Completed'
    );
    const returnedOrders = orders.filter(
      (o) => o.status === 'Returned' || o.status === 'Cancelled'
    );
    const failedOrders = orders.filter((o) => o.status === 'Failed');

    const finishedCount = deliveredOrders.length + returnedOrders.length + failedOrders.length;
    const successRate =
      finishedCount > 0 ? Math.round((deliveredOrders.length / finishedCount) * 1000) / 10 : 100;

    // Tài chính
    const validCodOrders = orders.filter(
      (o) => o.status !== 'Returned' && o.status !== 'Cancelled' && o.status !== 'Failed'
    );
    const totalCod = validCodOrders.reduce((s, o) => s + (o.codAmount || 0), 0);
    const deliveredCod = deliveredOrders.reduce((s, o) => s + (o.codAmount || 0), 0);
    const avgCod = validCodOrders.length > 0 ? totalCod / validCodOrders.length : 0;

    const deliveredShippingRevenue = deliveredOrders.reduce((s, o) => s + (o.shippingFee || 0), 0);
    const todayShippingRevenue = ordersToday
      .filter((o) => o.status === 'Delivered' || o.status === 'Completed')
      .reduce((s, o) => s + (o.shippingFee || 0), 0);
    const avgShippingFee =
      deliveredOrders.length > 0 ? deliveredShippingRevenue / deliveredOrders.length : 0;

    // Quãng đường vận chuyển
    const deliveredDistanceKm = deliveredOrders.reduce(
      (s, o) => s + (o.estimatedDistanceKm || 0),
      0
    );
    const totalDistanceKm = orders.reduce((s, o) => s + (o.estimatedDistanceKm || 0), 0);
    const avgDistanceKm =
      deliveredOrders.length > 0 ? deliveredDistanceKm / deliveredOrders.length : 0;

    // Đội ngũ tài xế
    const onlineShippers = shippers.filter((s) => s.isOnline);
    const availableShippers = shippers.filter((s) => s.isOnline && s.isAvailable);
    const totalActiveSlots = shippers.reduce((s, sh) => s + (sh.currentActiveOrders || 0), 0);
    const totalMaxSlots = shippers.reduce((s, sh) => s + (sh.maxActiveOrders || 5), 0);

    // Khách hàng & đánh giá
    const activeCustomers = customers.filter((c) => c.isActive).length;
    const avgDriverRating =
      shippers.length > 0
        ? (shippers.reduce((s, sh) => s + (sh.rating || 5), 0) / shippers.length).toFixed(2)
        : '5.00';

    return {
      ordersTodayCount: ordersToday.length,
      pendingCount: pendingOrders.length,
      inProgressCount: inProgressOrders.length,
      pickedUpCount: pickedUpOrInTransit.length,
      waitingConfirmCount: waitingShipperConfirm.length,
      deliveredCount: deliveredOrders.length,
      returnedCount: returnedOrders.length,
      failedCount: failedOrders.length,
      successRate,
      totalCod,
      deliveredCod,
      avgCod,
      deliveredShippingRevenue,
      todayShippingRevenue,
      avgShippingFee,
      deliveredDistanceKm,
      totalDistanceKm,
      avgDistanceKm,
      onlineShippersCount: onlineShippers.length,
      availableShippersCount: availableShippers.length,
      totalActiveSlots,
      totalMaxSlots,
      activeCustomers,
      avgDriverRating,
    };
  }, [orders, shippers, customers]);

  // ============================================================================
  // DỮ LIỆU BIỂU ĐỒ XU HƯỚNG THEO NGÀY (CỘT ĐƠN HÀNG + ĐƯỜNG DOANH THU CƯỚC)
  // ============================================================================
  const trendChartData = useMemo(() => {
    const groupedMap = new Map<
      string,
      {
        ymd: string;
        dateLabel: string;
        totalOrders: number;
        delivered: number;
        returned: number;
        shippingRevenue: number;
        codAmount: number;
      }
    >();

    if (chartRange !== 'ACTIVE_DAYS') {
      const days = chartRange === '7D' ? 7 : chartRange === '14D' ? 14 : 30;
      const now = new Date();
      for (let i = days - 1; i >= 0; i--) {
        const d = new Date(now);
        d.setDate(now.getDate() - i);
        const ymd = toLocalYmd(d);
        groupedMap.set(ymd, {
          ymd,
          dateLabel: formatShortDay(ymd),
          totalOrders: 0,
          delivered: 0,
          returned: 0,
          shippingRevenue: 0,
          codAmount: 0,
        });
      }
    }

    for (const o of orders) {
      if (!o.createdAt) continue;
      const ymd = toLocalYmd(o.createdAt);
      if (!ymd) continue;

      if (chartRange === 'ACTIVE_DAYS' && !groupedMap.has(ymd)) {
        groupedMap.set(ymd, {
          ymd,
          dateLabel: formatShortDay(ymd),
          totalOrders: 0,
          delivered: 0,
          returned: 0,
          shippingRevenue: 0,
          codAmount: 0,
        });
      }

      const bucket = groupedMap.get(ymd);
      if (!bucket) continue;

      bucket.totalOrders += 1;
      if (o.status === 'Delivered' || o.status === 'Completed') {
        bucket.delivered += 1;
        bucket.shippingRevenue += o.shippingFee || 0;
        bucket.codAmount += o.codAmount || 0;
      } else if (o.status === 'Returned' || o.status === 'Cancelled') {
        bucket.returned += 1;
      }
    }

    return Array.from(groupedMap.values())
      .sort((a, b) => a.ymd.localeCompare(b.ymd))
      .slice(-15);
  }, [orders, chartRange]);

  // ============================================================================
  // DỮ LIỆU BIỂU ĐỒ TRÒN CƠ CẤU TRẠNG THÁI ĐƠN HÀNG
  // ============================================================================
  const statusPieData = useMemo(() => {
    const items = [
      { name: 'Đã giao hàng', value: metrics.deliveredCount, color: '#10B981' },
      { name: 'Đã trả hàng', value: metrics.returnedCount, color: '#F97316' },
      { name: 'Đang thực hiện', value: metrics.inProgressCount, color: '#3B82F6' },
      { name: 'Chờ phân công', value: metrics.pendingCount, color: '#F59E0B' },
      { name: 'Giao thất bại', value: metrics.failedCount, color: '#EF4444' },
    ];
    return items.filter((item) => item.value > 0);
  }, [metrics]);

  // ============================================================================
  // BẢNG XẾP HẠNG HIỆU SUẤT TÀI XẾ
  // ============================================================================
  const rankedShippers = useMemo(() => {
    return shippers
      .map((s) => {
        const myOrders = orders.filter((o) => o.shipperId === s.id);
        const delivered = myOrders.filter(
          (o) => o.status === 'Delivered' || o.status === 'Completed'
        );
        const returned = myOrders.filter(
          (o) => o.status === 'Returned' || o.status === 'Cancelled'
        );
        const shippingEarned = delivered.reduce((sum, o) => sum + (o.shippingFee || 0), 0);
        const distanceKm = delivered.reduce((sum, o) => sum + (o.estimatedDistanceKm || 0), 0);
        const completedCount = Math.max(delivered.length, s.totalDeliveredOrders ?? 0);

        return {
          ...s,
          completedCount,
          returnedCount: returned.length,
          shippingEarned,
          distanceKm,
        };
      })
      .sort((a, b) => {
        if (b.completedCount !== a.completedCount) return b.completedCount - a.completedCount;
        if (b.shippingEarned !== a.shippingEarned) return b.shippingEarned - a.shippingEarned;
        return (b.rating || 5) - (a.rating || 5);
      });
  }, [shippers, orders]);

  // ============================================================================
  // THỐNG KÊ PHÂN BỐ ĐÁNH GIÁ 1 - 5 SAO
  // ============================================================================
  const reviewSummary = useMemo(() => {
    const total = reviews.length;
    const avg =
      total > 0 ? reviews.reduce((sum, r) => sum + (r.rating || 0), 0) / total : 5;
    const positiveCount = reviews.filter((r) => r.rating >= 4).length;
    const positiveRate = total > 0 ? Math.round((positiveCount / total) * 100) : 100;

    const starDistribution = [5, 4, 3, 2, 1].map((star) => {
      const count = reviews.filter((r) => Math.round(r.rating) === star).length;
      const percent = total > 0 ? Math.round((count / total) * 100) : 0;
      return { star, count, percent };
    });

    return {
      total,
      avg: avg.toFixed(2),
      positiveRate,
      starDistribution,
      latestReviews: reviews.slice(0, 4),
    };
  }, [reviews]);

  const totalOrdersDisplay = Math.max(totalOrdersCount, orders.length);
  const totalCustomersDisplay = Math.max(totalCustomersCount, customers.length);

  return (
    <div className="space-y-6">
      {/* HEADER TRANG TỔNG QUAN & TRẠNG THÁI KẾT NỐI TRỰC TIẾP */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-3">
            <h1 className="text-2xl font-bold text-slate-900">Tổng Quan Điều Phối Hệ Thống</h1>
            <span
              className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold border ${
                hubConnected
                  ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                  : 'bg-slate-100 text-slate-600 border-slate-200'
              }`}
            >
              <Radio className={`w-3.5 h-3.5 ${hubConnected ? 'text-emerald-600 animate-pulse' : ''}`} />
              <span>{hubConnected ? 'Đang đồng bộ trực tiếp' : 'Chế độ tiêu chuẩn'}</span>
            </span>
          </div>
          <p className="text-sm text-slate-500 mt-1">
            Theo dõi toàn diện chỉ số đơn hàng, doanh thu vận chuyển, hiệu suất đội ngũ tài xế và phản hồi khách hàng
            {lastUpdatedTime ? ` • Cập nhật lúc ${lastUpdatedTime}` : ''}
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          <Link
            to="/live-tracking"
            className="flex items-center gap-2 px-4 py-2.5 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-sm font-semibold shadow-sm transition"
          >
            <Activity className="w-4 h-4" />
            <span>Mở bản đồ trực tiếp</span>
          </Link>
          <button
            onClick={() => fetchDashboardData(false)}
            disabled={loading}
            className="flex items-center gap-2 px-4 py-2.5 bg-white border border-slate-200 hover:bg-slate-50 rounded-xl text-sm font-medium text-slate-700 shadow-sm transition"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin text-blue-600' : ''}`} />
            <span>Làm mới dữ liệu</span>
          </button>
        </div>
      </div>

      {/* BANNER SỰ KIỆN TRỰC TIẾP KHI CÓ ĐƠN HÀNG VỪA CẬP NHẬT */}
      {liveEventBanner && (
        <div className="flex items-center justify-between px-4 py-3 rounded-xl bg-blue-50 border border-blue-200 text-blue-800 text-sm">
          <div className="flex items-center gap-2 font-medium">
            <Radio className="w-4 h-4 text-blue-600 animate-pulse" />
            <span>Biến động mới nhất: {liveEventBanner}</span>
          </div>
          <button
            onClick={() => setLiveEventBanner(null)}
            className="text-xs font-semibold text-blue-700 hover:underline"
          >
            Ẩn thông báo
          </button>
        </div>
      )}

      {/* ======================================================================== */}
      {/* PHẦN 1: 8 THẺ CHỈ SỐ VẬN HÀNH TRỌNG TÂM (2 HÀNG x 4 CỘT)                */}
      {/* ======================================================================== */}
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-5">
        {/* Thẻ 1: Tổng đơn hàng & hôm nay */}
        <div className="bg-white p-5 rounded-2xl border border-slate-200/80 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-sm font-medium text-slate-500">Đơn Hàng Hôm Nay / Tổng</span>
            <div className="w-11 h-11 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center">
              <Package className="w-5 h-5" />
            </div>
          </div>
          <div className="mt-3 flex items-baseline gap-2">
            <span className="text-3xl font-bold text-slate-900">{metrics.ordersTodayCount}</span>
            <span className="text-sm text-slate-500">/ {totalOrdersDisplay} tổng đơn</span>
          </div>
          <div className="mt-3 flex items-center justify-between text-xs">
            <span className="inline-flex items-center gap-1 font-medium text-amber-600">
              <Clock className="w-3.5 h-3.5" />
              {metrics.pendingCount} đơn chờ phân công
            </span>
            <Link to="/orders" className="font-semibold text-blue-600 hover:underline">
              Điều phối ›
            </Link>
          </div>
        </div>

        {/* Thẻ 2: Đơn đang thực hiện giao nhận */}
        <div className="bg-white p-5 rounded-2xl border border-slate-200/80 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-sm font-medium text-slate-500">Đơn Đang Thực Hiện</span>
            <div className="w-11 h-11 rounded-xl bg-indigo-50 text-indigo-600 flex items-center justify-center">
              <Truck className="w-5 h-5" />
            </div>
          </div>
          <div className="mt-3 flex items-baseline gap-2">
            <span className="text-3xl font-bold text-slate-900">{metrics.inProgressCount}</span>
            <span className="text-sm text-slate-500">chuyến đang hoạt động</span>
          </div>
          <div className="mt-3 flex items-center gap-3 text-xs text-slate-600">
            <span className="px-2 py-0.5 rounded-md bg-indigo-50 text-indigo-700 font-medium">
              Đã lấy / Đang giao: {metrics.pickedUpCount}
            </span>
            <span className="px-2 py-0.5 rounded-md bg-sky-50 text-sky-700 font-medium">
              Đã nhận / Chờ lấy: {metrics.waitingConfirmCount}
            </span>
          </div>
        </div>

        {/* Thẻ 3: Tỷ lệ giao hàng thành công vs Đã trả hàng */}
        <div className="bg-white p-5 rounded-2xl border border-slate-200/80 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-sm font-medium text-slate-500">Tỷ Lệ Giao Thành Công</span>
            <div className="w-11 h-11 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center">
              <CheckCircle2 className="w-5 h-5" />
            </div>
          </div>
          <div className="mt-3 flex items-baseline justify-between">
            <div className="flex items-baseline gap-2">
              <span className="text-3xl font-bold text-emerald-600">{metrics.successRate}%</span>
              <span className="text-xs text-slate-500">({metrics.deliveredCount} đơn hoàn tất)</span>
            </div>
          </div>
          <div className="mt-2.5 w-full h-2 bg-slate-100 rounded-full overflow-hidden">
            <div
              className="h-full bg-emerald-500 rounded-full transition-all duration-500"
              style={{ width: `${Math.min(100, metrics.successRate)}%` }}
            />
          </div>
          <div className="mt-2 flex items-center justify-between text-xs text-slate-500">
            <span className="inline-flex items-center gap-1 text-orange-600 font-medium">
              <RotateCcw className="w-3.5 h-3.5" />
              Đã trả hàng: {metrics.returnedCount}
            </span>
            <span className="text-red-600 font-medium">Thất bại: {metrics.failedCount}</span>
          </div>
        </div>

        {/* Thẻ 4: Đội ngũ tài xế trực tuyến & công suất */}
        <div className="bg-white p-5 rounded-2xl border border-slate-200/80 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-sm font-medium text-slate-500">Tài Xế Đang Trực Tuyến</span>
            <div className="w-11 h-11 rounded-xl bg-teal-50 text-teal-600 flex items-center justify-center">
              <Users className="w-5 h-5" />
            </div>
          </div>
          <div className="mt-3 flex items-baseline gap-2">
            <span className="text-3xl font-bold text-slate-900">{metrics.onlineShippersCount}</span>
            <span className="text-sm text-slate-500">/ {shippers.length} tài xế</span>
          </div>
          <div className="mt-3 flex items-center justify-between text-xs">
            <span className="text-emerald-600 font-medium">
              {metrics.availableShippersCount} tài xế sẵn sàng nhận đơn
            </span>
            <span className="text-slate-500 font-medium">
              Tải: {metrics.totalActiveSlots}/{metrics.totalMaxSlots}
            </span>
          </div>
        </div>

        {/* Thẻ 5: Tổng tiền thu hộ */}
        <div className="bg-white p-5 rounded-2xl border border-slate-200/80 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-sm font-medium text-slate-500">Tổng Tiền Thu Hộ</span>
            <div className="w-11 h-11 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center">
              <DollarSign className="w-5 h-5" />
            </div>
          </div>
          <div className="mt-3">
            <span className="text-2xl font-bold text-slate-900">{formatVND(metrics.totalCod)}</span>
          </div>
          <div className="mt-3 flex items-center justify-between text-xs text-slate-500">
            <span>
              Đã thu hoàn tất:{' '}
              <strong className="text-slate-700">{formatVND(metrics.deliveredCod)}</strong>
            </span>
            <span>TB: {formatCompactVND(metrics.avgCod)}/đơn</span>
          </div>
        </div>

        {/* Thẻ 6: Doanh thu cước phí vận chuyển */}
        <div className="bg-white p-5 rounded-2xl border border-slate-200/80 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-sm font-medium text-slate-500">Doanh Thu Cước Giao Hàng</span>
            <div className="w-11 h-11 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center">
              <TrendingUp className="w-5 h-5" />
            </div>
          </div>
          <div className="mt-3">
            <span className="text-2xl font-bold text-emerald-700">
              {formatVND(metrics.deliveredShippingRevenue)}
            </span>
          </div>
          <div className="mt-3 flex items-center justify-between text-xs text-slate-500">
            <span>
              TB cước: <strong className="text-slate-700">{formatVND(metrics.avgShippingFee)}</strong>
            </span>
            {pricingConfig ? (
              <span className="text-emerald-700 font-medium">
                Giá gốc {formatCompactVND(pricingConfig.baseFee)} + {formatCompactVND(pricingConfig.pricePerKm)}/km
              </span>
            ) : (
              <span>Hôm nay: {formatVND(metrics.todayShippingRevenue)}</span>
            )}
          </div>
        </div>

        {/* Thẻ 7: Tổng quãng đường vận chuyển */}
        <div className="bg-white p-5 rounded-2xl border border-slate-200/80 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-sm font-medium text-slate-500">Tổng Quãng Đường Giao Nhận</span>
            <div className="w-11 h-11 rounded-xl bg-sky-50 text-sky-600 flex items-center justify-center">
              <Route className="w-5 h-5" />
            </div>
          </div>
          <div className="mt-3 flex items-baseline gap-1.5">
            <span className="text-2xl font-bold text-slate-900">
              {metrics.deliveredDistanceKm.toFixed(1)} km
            </span>
            <span className="text-xs text-slate-500">đã hoàn thành</span>
          </div>
          <div className="mt-3 flex items-center justify-between text-xs text-slate-500">
            <span>Tổng lộ trình: {metrics.totalDistanceKm.toFixed(1)} km</span>
            <span className="font-medium text-sky-700">
              TB: {metrics.avgDistanceKm.toFixed(2)} km/chuyến
            </span>
          </div>
        </div>

        {/* Thẻ 8: Khách hàng & chất lượng đánh giá */}
        <div className="bg-white p-5 rounded-2xl border border-slate-200/80 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-sm font-medium text-slate-500">Khách Hàng & Điểm Đánh Giá</span>
            <div className="w-11 h-11 rounded-xl bg-purple-50 text-purple-600 flex items-center justify-center">
              <UserCheck className="w-5 h-5" />
            </div>
          </div>
          <div className="mt-3 flex items-baseline justify-between">
            <div className="flex items-baseline gap-1.5">
              <span className="text-2xl font-bold text-slate-900">{totalCustomersDisplay}</span>
              <span className="text-xs text-slate-500">khách hàng</span>
            </div>
            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-amber-50 text-amber-700 border border-amber-200 text-xs font-bold">
              ★ {metrics.avgDriverRating} / 5.0
            </span>
          </div>
          <div className="mt-3 flex items-center justify-between text-xs text-slate-500">
            <span>Đang hoạt động: {metrics.activeCustomers} tài khoản</span>
            <span className="font-medium text-purple-700">{reviews.length} lượt đánh giá</span>
          </div>
        </div>
      </div>

      {/* ======================================================================== */}
      {/* PHẦN 2: CỤM BIỂU ĐỒ PHÂN TÍCH XU HƯỚNG & CƠ CẤU TRẠNG THÁI              */}
      {/* ======================================================================== */}
      <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
        {/* Biểu đồ kết hợp Cột + Đường (2/3) */}
        <div className="xl:col-span-2 bg-white p-5 rounded-2xl border border-slate-200/80 shadow-sm flex flex-col">
          <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-slate-100">
            <div>
              <h2 className="font-bold text-slate-800 text-base">
                Biểu Đồ Xu Hướng Đơn Hàng & Doanh Thu Cước Giao
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Thống kê số lượng đơn hoàn tất, đơn trả hàng và doanh thu cước phí theo từng ngày
              </p>
            </div>

            <div className="flex items-center gap-1.5 bg-slate-100 p-1 rounded-xl">
              {(
                [
                  { key: '7D', label: '7 ngày' },
                  { key: '14D', label: '14 ngày' },
                  { key: '30D', label: '30 ngày' },
                  { key: 'ACTIVE_DAYS', label: 'Ngày phát sinh' },
                ] as { key: ChartRange; label: string }[]
              ).map((tab) => (
                <button
                  key={tab.key}
                  onClick={() => setChartRange(tab.key)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition ${
                    chartRange === tab.key
                      ? 'bg-white text-blue-600 shadow-sm'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>

          <div className="h-[310px] w-full mt-4">
            {trendChartData.length === 0 ? (
              <div className="h-full flex items-center justify-center text-sm text-slate-400">
                Chưa có dữ liệu đơn hàng trong khoảng thời gian này.
              </div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <ComposedChart
                  data={trendChartData}
                  margin={{ top: 10, right: 12, left: 0, bottom: 0 }}
                >
                  <CartesianGrid strokeDasharray="3 3" stroke="#F1F5F9" />
                  <XAxis
                    dataKey="dateLabel"
                    tick={{ fontSize: 12, fill: '#64748B' }}
                    axisLine={{ stroke: '#E2E8F0' }}
                    tickLine={false}
                  />
                  <YAxis
                    yAxisId="orders"
                    allowDecimals={false}
                    tick={{ fontSize: 12, fill: '#64748B' }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <YAxis
                    yAxisId="revenue"
                    orientation="right"
                    tickFormatter={(v) => formatCompactVND(Number(v))}
                    tick={{ fontSize: 12, fill: '#059669' }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <Tooltip
                    contentStyle={{
                      borderRadius: '12px',
                      border: '1px solid #E2E8F0',
                      boxShadow: '0 8px 24px rgba(15, 23, 42, 0.08)',
                      fontSize: '12px',
                    }}
                    formatter={(value: any, name: any) => {
                      if (name === 'Doanh thu cước') {
                        return [formatVND(Number(value || 0)), name];
                      }
                      return [`${value} đơn`, name];
                    }}
                    labelFormatter={(label) => `Ngày ${label}`}
                  />
                  <Legend wrapperStyle={{ fontSize: '12px', paddingTop: '8px' }} />
                  <Bar
                    yAxisId="orders"
                    dataKey="delivered"
                    name="Đã giao hàng"
                    fill="#3B82F6"
                    radius={[6, 6, 0, 0]}
                    maxBarSize={32}
                  />
                  <Bar
                    yAxisId="orders"
                    dataKey="returned"
                    name="Đã trả hàng"
                    fill="#FB923C"
                    radius={[6, 6, 0, 0]}
                    maxBarSize={28}
                  />
                  <Line
                    yAxisId="revenue"
                    type="monotone"
                    dataKey="shippingRevenue"
                    name="Doanh thu cước"
                    stroke="#059669"
                    strokeWidth={2.5}
                    dot={{ r: 4, fill: '#059669' }}
                    activeDot={{ r: 6 }}
                  />
                </ComposedChart>
              </ResponsiveContainer>
            )}
          </div>
        </div>

        {/* Biểu đồ Tròn Donut Cơ cấu trạng thái đơn (1/3) */}
        <div className="bg-white p-5 rounded-2xl border border-slate-200/80 shadow-sm flex flex-col">
          <div className="pb-4 border-b border-slate-100">
            <h2 className="font-bold text-slate-800 text-base">Cơ Cấu Trạng Thái Đơn Hàng</h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Tỷ trọng phân bổ trên tổng số {orders.length} đơn hàng đã ghi nhận
            </p>
          </div>

          <div className="h-[205px] w-full relative mt-2">
            {statusPieData.length === 0 ? (
              <div className="h-full flex items-center justify-center text-sm text-slate-400">
                Chưa có dữ liệu trạng thái đơn hàng.
              </div>
            ) : (
              <>
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={statusPieData}
                      dataKey="value"
                      nameKey="name"
                      cx="50%"
                      cy="50%"
                      innerRadius={56}
                      outerRadius={82}
                      paddingAngle={3}
                    >
                      {statusPieData.map((entry) => (
                        <Cell key={entry.name} fill={entry.color} />
                      ))}
                    </Pie>
                    <Tooltip
                      contentStyle={{
                        borderRadius: '10px',
                        border: '1px solid #E2E8F0',
                        fontSize: '12px',
                      }}
                      formatter={(val: any, name: any) => [`${val} đơn`, name]}
                    />
                  </PieChart>
                </ResponsiveContainer>
                <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
                  <span className="text-2xl font-extrabold text-slate-900">{orders.length}</span>
                  <span className="text-[11px] font-medium text-slate-500">Tổng số đơn</span>
                </div>
              </>
            )}
          </div>

          {/* Bảng chú thích tỷ trọng % */}
          <div className="mt-2 space-y-2 pt-3 border-t border-slate-100">
            {statusPieData.map((item) => {
              const pct = orders.length > 0 ? ((item.value / orders.length) * 100).toFixed(1) : '0';
              return (
                <div key={item.name} className="flex items-center justify-between text-xs">
                  <div className="flex items-center gap-2">
                    <span
                      className="w-2.5 h-2.5 rounded-full shrink-0"
                      style={{ backgroundColor: item.color }}
                    />
                    <span className="font-medium text-slate-700">{item.name}</span>
                  </div>
                  <div className="font-semibold text-slate-800">
                    {item.value} đơn <span className="text-slate-400 font-normal">({pct}%)</span>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* ======================================================================== */}
      {/* PHẦN 3: BẢNG XẾP HẠNG TÀI XẾ & PHÂN TÍCH ĐÁNH GIÁ KHÁCH HÀNG            */}
      {/* ======================================================================== */}
      <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
        {/* Cột trái (2/3): Bảng xếp hạng hiệu suất đội ngũ tài xế */}
        <div className="xl:col-span-2 bg-white rounded-2xl border border-slate-200/80 shadow-sm overflow-hidden">
          <div className="p-5 border-b border-slate-100 flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center">
                <Award className="w-5 h-5" />
              </div>
              <div>
                <h2 className="font-bold text-slate-800 text-base">
                  Bảng Xếp Hạng Hiệu Suất Đội Ngũ Tài Xế
                </h2>
                <p className="text-xs text-slate-500">
                  Tổng hợp số chuyến hoàn tất, doanh thu cước, tải trọng hiện tại và điểm đánh giá
                </p>
              </div>
            </div>
            <Link
              to="/shippers"
              className="text-sm font-medium text-blue-600 hover:text-blue-700 flex items-center gap-1"
            >
              <span>Quản lý tài xế</span>
              <ArrowUpRight className="w-4 h-4" />
            </Link>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50 text-slate-500 text-xs uppercase border-b border-slate-100">
                <tr>
                  <th className="py-3 px-4">Hạng</th>
                  <th className="py-3 px-4">Tài Xế / Phương Tiện</th>
                  <th className="py-3 px-4">Trạng Thái</th>
                  <th className="py-3 px-4">Đơn Hoàn Tất</th>
                  <th className="py-3 px-4">Doanh Thu Cước</th>
                  <th className="py-3 px-4">Tải Hiện Tại</th>
                  <th className="py-3 px-4 text-right">Đánh Giá</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {rankedShippers.slice(0, 6).map((s, idx) => {
                  const maxLoad = s.maxActiveOrders > 0 ? s.maxActiveOrders : 5;
                  const loadPercent = Math.min(100, Math.round((s.currentActiveOrders / maxLoad) * 100));
                  return (
                    <tr key={s.id} className="hover:bg-slate-50/80 transition">
                      <td className="py-3.5 px-4">
                        <span
                          className={`inline-flex items-center justify-center w-7 h-7 rounded-full text-xs font-bold ${
                            idx === 0
                              ? 'bg-amber-100 text-amber-800 border border-amber-300'
                              : idx === 1
                              ? 'bg-slate-200 text-slate-800'
                              : idx === 2
                              ? 'bg-orange-100 text-orange-800'
                              : 'bg-slate-100 text-slate-600'
                          }`}
                        >
                          #{idx + 1}
                        </span>
                      </td>
                      <td className="py-3.5 px-4">
                        <div className="font-semibold text-slate-800">{s.fullName}</div>
                        <div className="text-xs text-slate-500">
                          {s.licensePlate} • {s.vehicleType}
                        </div>
                      </td>
                      <td className="py-3.5 px-4">
                        <span
                          className={`px-2.5 py-1 rounded-full text-xs font-semibold ${
                            s.isOnline
                              ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                              : 'bg-slate-100 text-slate-500'
                          }`}
                        >
                          {s.isOnline ? 'Trực tuyến' : 'Ngoại tuyến'}
                        </span>
                      </td>
                      <td className="py-3.5 px-4">
                        <div className="font-bold text-slate-800">{s.completedCount} đơn</div>
                        <div className="text-xs text-slate-400">
                          {s.distanceKm.toFixed(1)} km • Trả hàng: {s.returnedCount}
                        </div>
                      </td>
                      <td className="py-3.5 px-4 font-semibold text-emerald-700">
                        {formatVND(s.shippingEarned)}
                      </td>
                      <td className="py-3.5 px-4 min-w-[120px]">
                        <div className="flex items-center justify-between text-xs mb-1">
                          <span className="font-medium text-slate-700">
                            {s.currentActiveOrders}/{maxLoad} đơn
                          </span>
                          <span className="text-slate-400">{loadPercent}%</span>
                        </div>
                        <div className="w-full h-1.5 bg-slate-100 rounded-full overflow-hidden">
                          <div
                            className={`h-full rounded-full ${
                              loadPercent >= 80 ? 'bg-amber-500' : 'bg-blue-600'
                            }`}
                            style={{ width: `${loadPercent}%` }}
                          />
                        </div>
                      </td>
                      <td className="py-3.5 px-4 text-right">
                        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-amber-50 text-amber-700 font-bold text-xs">
                          <Star className="w-3.5 h-3.5 fill-amber-400 text-amber-500" />
                          {(s.rating || 5).toFixed(2)}
                        </span>
                      </td>
                    </tr>
                  );
                })}
                {rankedShippers.length === 0 && (
                  <tr>
                    <td colSpan={7} className="py-8 text-center text-slate-400">
                      Chưa có hồ sơ tài xế nào trong hệ thống.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>

        {/* Cột phải (1/3): Phân bố sao & Nhận xét mới nhất từ khách hàng */}
        <div className="bg-white rounded-2xl border border-slate-200/80 shadow-sm p-5 flex flex-col">
          <div className="flex items-center justify-between pb-3 border-b border-slate-100">
            <div className="flex items-center gap-2">
              <MessageSquareQuote className="w-5 h-5 text-indigo-600" />
              <h2 className="font-bold text-slate-800 text-base">Đánh Giá Từ Khách Hàng</h2>
            </div>
            <Link
              to="/reviews"
              className="text-xs font-semibold text-blue-600 hover:text-blue-700 flex items-center gap-0.5"
            >
              <span>Xem tất cả</span>
              <ArrowUpRight className="w-3.5 h-3.5" />
            </Link>
          </div>

          {/* Tóm tắt điểm & phân bố 5 mức sao */}
          <div className="mt-3 p-3.5 rounded-xl bg-slate-50 border border-slate-100 flex items-center gap-4">
            <div className="text-center pr-3 border-r border-slate-200">
              <div className="text-2xl font-extrabold text-slate-900">{reviewSummary.avg}</div>
              <div className="text-xs text-amber-500 font-bold">★★★★★</div>
              <div className="text-[11px] text-slate-500 mt-0.5">
                {reviewSummary.total} đánh giá
              </div>
            </div>
            <div className="flex-1 space-y-1.5">
              {reviewSummary.starDistribution.map((row) => (
                <div key={row.star} className="flex items-center gap-2 text-[11px]">
                  <span className="w-9 font-semibold text-slate-600">{row.star} sao</span>
                  <div className="flex-1 h-1.5 bg-slate-200 rounded-full overflow-hidden">
                    <div
                      className="h-full bg-amber-400 rounded-full"
                      style={{ width: `${row.percent}%` }}
                    />
                  </div>
                  <span className="w-6 text-right text-slate-500">{row.count}</span>
                </div>
              ))}
            </div>
          </div>

          {/* Danh sách bình luận mới nhất */}
          <div className="mt-3 space-y-2.5 flex-1 overflow-y-auto max-h-[250px]">
            {reviewSummary.latestReviews.length === 0 ? (
              <div className="py-8 text-center text-xs text-slate-400">
                Chưa có nhận xét nào từ khách hàng.
              </div>
            ) : (
              reviewSummary.latestReviews.map((rev) => (
                <div
                  key={rev.id}
                  className="p-3 rounded-xl border border-slate-100 hover:border-slate-200 bg-white transition"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-bold text-blue-600">#{rev.orderCode}</span>
                    <span className="text-xs font-bold text-amber-600">★ {rev.rating}/5</span>
                  </div>
                  <div className="text-xs text-slate-700 mt-1 line-clamp-2">
                    {rev.comment && rev.comment.trim().length > 0
                      ? `“${rev.comment}”`
                      : 'Khách hàng hài lòng, không để lại bình luận thêm.'}
                  </div>
                  <div className="flex items-center justify-between text-[11px] text-slate-400 mt-1.5">
                    <span>
                      {rev.customerName} → {rev.shipperName}
                    </span>
                    <span>{new Date(rev.createdAt).toLocaleDateString('vi-VN')}</span>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      </div>

      {/* ======================================================================== */}
      {/* PHẦN 4: BẢNG ĐƠN HÀNG MỚI NHẤT TRÊN TOÀN HỆ THỐNG                        */}
      {/* ======================================================================== */}
      <div className="bg-white rounded-2xl border border-slate-200/80 shadow-sm overflow-hidden">
        <div className="p-5 border-b border-slate-100 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="font-bold text-slate-800 text-base">Đơn Hàng Mới Nhất Trên Hệ Thống</h2>
            <p className="text-xs text-slate-500">
              Danh sách 8 vận đơn gần nhất kèm lộ trình giao nhận, tài xế phụ trách và chi phí
            </p>
          </div>
          <Link
            to="/orders"
            className="text-sm font-semibold text-blue-600 hover:text-blue-700 flex items-center gap-1"
          >
            <span>Xem toàn bộ & Điều phối đơn</span>
            <ArrowUpRight className="w-4 h-4" />
          </Link>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-50 text-slate-500 text-xs uppercase border-b border-slate-100">
              <tr>
                <th className="py-3 px-4">Mã Đơn / Gói Hàng</th>
                <th className="py-3 px-4">Thời Gian Tạo</th>
                <th className="py-3 px-4">Người Gửi → Người Nhận</th>
                <th className="py-3 px-4">Tài Xế Phụ Trách</th>
                <th className="py-3 px-4">Tiền Thu Hộ / Phí Giao</th>
                <th className="py-3 px-4">Trạng Thái</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {orders.slice(0, 8).map((order) => (
                <tr key={order.id} className="hover:bg-slate-50/80 transition">
                  <td className="py-3.5 px-4">
                    <div className="font-bold text-blue-600">{order.orderCode}</div>
                    <div className="text-xs text-slate-500">
                      {order.packageName} ({order.weightKg} kg)
                    </div>
                  </td>
                  <td className="py-3.5 px-4 text-xs text-slate-600 whitespace-nowrap">
                    {new Date(order.createdAt).toLocaleString('vi-VN')}
                  </td>
                  <td className="py-3.5 px-4 max-w-[260px]">
                    <div className="font-medium text-slate-800 truncate">
                      {order.senderName} → {order.receiverName}
                    </div>
                    <div className="text-xs text-slate-400 truncate" title={order.deliveryAddress}>
                      Giao đến: {order.deliveryAddress}
                    </div>
                  </td>
                  <td className="py-3.5 px-4 text-slate-700">
                    {order.shipperName ? (
                      <div>
                        <div className="font-medium text-slate-800">{order.shipperName}</div>
                        {order.shipperPhone && (
                          <div className="text-xs text-slate-400">{order.shipperPhone}</div>
                        )}
                      </div>
                    ) : (
                      <span className="text-amber-600 text-xs italic font-medium">
                        Chưa phân công
                      </span>
                    )}
                  </td>
                  <td className="py-3.5 px-4">
                    <div className="font-semibold text-slate-800">{formatVND(order.codAmount)}</div>
                    <div className="text-xs text-emerald-700">
                      Cước: {formatVND(order.shippingFee)} • {order.estimatedDistanceKm ?? '--'} km
                    </div>
                  </td>
                  <td className="py-3.5 px-4 whitespace-nowrap">
                    <span
                      className={`inline-block px-2.5 py-1 rounded-full text-xs font-semibold ${getStatusBadgeClass(
                        order.status
                      )}`}
                    >
                      {formatOrderStatus(order.status)}
                    </span>
                  </td>
                </tr>
              ))}
              {orders.length === 0 && !loading && (
                <tr>
                  <td colSpan={6} className="py-10 text-center text-slate-400">
                    Chưa có đơn hàng nào trong hệ thống.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
