import React, { useEffect, useState } from 'react';
import * as signalR from '@microsoft/signalr';
import { orderService } from '../services/orderService';
import type { OrderResponse, ScoredShipper, SuggestShippersResult } from '../types';
import { useAuth } from '../context/AuthContext';
import { Search, Sparkles, Eye, CheckCircle, Award, MapPin, Clock, Truck, X, RefreshCw, } from 'lucide-react';

const STATUS_TABS = [
  { value: '', label: 'Tất cả' },
  { value: 'Pending', label: 'Chờ phân công' },
  { value: 'Offered', label: 'Chờ tài xế nhận' },
  { value: 'Accepted', label: 'Tài xế đã nhận' },
  { value: 'Assigned', label: 'Đã phân công' },
  { value: 'PickingUp', label: 'Đã lấy hàng' },
  { value: 'InTransit', label: 'Đang giao hàng' },
  { value: 'Delivered', label: 'Đã giao hàng' },
  { value: 'Failed', label: 'Giao thất bại' },
  { value: 'Returned', label: 'Đã trả hàng' },
];

export const OrdersPage: React.FC = () => {
  const { user } = useAuth();

  // State danh sách đơn hàng & bộ lọc
  const [orders, setOrders] = useState<OrderResponse[]>([]);
  const [totalCount, setTotalCount] = useState(0);
  const [statusFilter, setStatusFilter] = useState<string>('');
  const [searchTerm, setSearchTerm] = useState<string>('');
  const [pageIndex, setPageIndex] = useState<number>(1);
  const [loading, setLoading] = useState<boolean>(false);

  // State Modal Xem chi tiết đơn hàng
  const [selectedOrder, setSelectedOrder] = useState<OrderResponse | null>(null);

  // State Modal Thuật toán Gợi ý phân công Shipper (Weighted Scoring)
  const [suggestModalOpen, setSuggestModalOpen] = useState<boolean>(false);
  const [suggestLoading, setSuggestLoading] = useState<boolean>(false);
  const [suggestResult, setSuggestResult] = useState<SuggestShippersResult | null>(null);
  const [assigningShipperId, setAssigningShipperId] = useState<number | null>(null);
  const [bannerMessage, setBannerMessage] = useState<string | null>(null);

  // Hàm tải danh sách đơn hàng từ Backend
  const loadOrders = async () => {
    try {
      setLoading(true);
      const res = await orderService.getOrders({
        status: statusFilter || undefined,
        searchTerm: searchTerm.trim() || undefined,
        pageIndex,
        pageSize: 10,
      });
      if (res.success) {
        setOrders(res.data.items);
        setTotalCount(res.data.totalCount);
      }
    } catch (error) {
      console.error('Lỗi khi tải danh sách đơn hàng:', error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadOrders();
  }, [statusFilter, pageIndex]);

  // Lắng nghe cập nhật trạng thái đơn hàng Real-time từ SignalR TrackingHub
  useEffect(() => {
    const hubUrl = import.meta.env.VITE_SIGNALR_HUB_URL || 'http://localhost:5122/hubs/tracking';
    const conn = new signalR.HubConnectionBuilder()
      .withUrl(hubUrl)
      .withAutomaticReconnect()
      .build();

    conn.start().then(() => conn.invoke('JoinAdminGroup')).catch(() => {});

    conn.on('ReceiveOrderStatusChanged', (_orderId: number, _status: string, message: string) => {
      setBannerMessage(`📡 Cập nhật trực tiếp: ${message}`);
      loadOrders();
    });

    return () => {
      conn.stop();
    };
  }, []);

  // Hàm bấm xem chi tiết 1 đơn hàng (gọi GET /api/orders/{id} để lấy đầy đủ OrderLogs)
  const handleViewDetail = async (orderId: number) => {
    try {
      const res = await orderService.getOrderById(orderId);
      if (res.success) {
        setSelectedOrder(res.data);
      }
    } catch (error: any) {
      alert(error?.response?.data?.message || 'Không thể tải chi tiết đơn hàng!');
    }
  };

  // HÀM TRỌNG TÂM: Gọi API Thuật toán Weighted Scoring (POST /api/orders/{id}/suggest-shippers)
  const handleOpenSuggestModal = async (orderId: number) => {
    try {
      setSuggestModalOpen(true);
      setSuggestLoading(true);
      setSuggestResult(null);

      const res = await orderService.suggestShippers(orderId);
      if (res.success) {
        setSuggestResult(res.data);
      }
    } catch (error: any) {
      alert(
        error?.response?.data?.message ||
          'Có lỗi xảy ra khi chạy thuật toán gợi ý Shipper!'
      );
      setSuggestModalOpen(false);
    } finally {
      setSuggestLoading(false);
    }
  };

  // Hàm xác nhận phân công đơn hàng cho Shipper được đề xuất (POST /api/orders/{id}/assign-suggested)
  const handleAssignShipper = async (orderId: number, shipper?: ScoredShipper) => {
    try {
      setAssigningShipperId(shipper ? shipper.shipperId : -1);
      const res = await orderService.assignSuggestedShipper(
        orderId,
        shipper?.shipperId,
        user?.userId || 1
      );

      if (res.success) {
        setBannerMessage(res.message);
        setSuggestModalOpen(false);
        await loadOrders(); // Tải lại bảng đơn hàng để cập nhật tên Shipper & trạng thái Assigned
      }
    } catch (error: any) {
      alert(error?.response?.data?.message || 'Phân công đơn hàng thất bại!');
    } finally {
      setAssigningShipperId(null);
    }
  };

  const formatVND = (amount: number) =>
    new Intl.NumberFormat('vi-VN', { style: 'currency', currency: 'VND' }).format(amount);

  const getStatusBadgeClass = (status: string) => {
    switch (status) {
      case 'Pending':
        return 'bg-amber-50 text-amber-700 border-amber-200';
      case 'Offered':
        return 'bg-sky-50 text-sky-700 border-sky-200';
      case 'Assigned':
      case 'Accepted':
        return 'bg-blue-50 text-blue-700 border-blue-200';
      case 'PickingUp':
      case 'InTransit':
        return 'bg-indigo-50 text-indigo-700 border-indigo-200';
      case 'Delivered':
      case 'Completed':
        return 'bg-emerald-50 text-emerald-700 border-emerald-200';
      case 'Returned':
      case 'Cancelled':
        return 'bg-orange-50 text-orange-700 border-orange-200';
      case 'Failed':
        return 'bg-red-50 text-red-700 border-red-200';
      default:
        return 'bg-slate-100 text-slate-700 border-slate-200';
    }
  };

  const formatOrderStatus = (status: string) => {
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
      case 'Rejected':
        return 'Tài xế từ chối';
      case 'ShipperCancelled':
        return 'Tài xế hủy chuyến';
      default:
        return status;
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">
            Quản Lý Đơn Hàng 
          </h1>
        </div>

        <button
          onClick={loadOrders}
          className="flex items-center gap-2 px-4 py-2.5 bg-white border border-slate-200 hover:bg-slate-50 rounded-xl text-sm font-medium text-slate-700 shadow-sm"
        >
          <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin text-blue-600' : ''}`} />
          <span>Làm mới</span>
        </button>
      </div>

      {/* Thông báo khi vừa phân công thành công */}
      {bannerMessage && (
        <div className="flex items-center justify-between p-4 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-sm">
          <div className="flex items-center gap-2 font-medium">
            <CheckCircle className="w-5 h-5 text-emerald-600" />
            <span>{bannerMessage}</span>
          </div>
          <button onClick={() => setBannerMessage(null)} className="text-emerald-600 hover:underline">
            Đóng
          </button>
        </div>
      )}

      {/* Thanh Lọc Trạng Thái & Tìm Kiếm */}
      <div className="bg-white p-4 rounded-2xl border border-slate-200/80 shadow-sm space-y-4">
        <div className="flex flex-wrap gap-2">
          {STATUS_TABS.map((tab) => (
            <button
              key={tab.value}
              onClick={() => {
                setStatusFilter(tab.value);
                setPageIndex(1);
              }}
              className={`px-3.5 py-2 rounded-xl text-xs font-semibold transition ${
                statusFilter === tab.value
                  ? 'bg-blue-600 text-white shadow-sm'
                  : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="flex gap-3">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && loadOrders()}
              placeholder="Tìm theo Mã đơn (ORD-...), Tên hàng, hoặc SĐT người nhận..."
              className="w-full pl-10 pr-4 py-2 rounded-xl border border-slate-200 text-sm focus:border-blue-600 outline-none"
            />
          </div>
          <button
            onClick={() => {
              setPageIndex(1);
              loadOrders();
            }}
            className="px-5 py-2 bg-slate-900 hover:bg-slate-800 text-white text-sm font-medium rounded-xl transition"
          >
            Tìm kiếm
          </button>
        </div>
      </div>

      {/* BẢNG DANH SÁCH ĐƠN HÀNG */}
      <div className="bg-white rounded-2xl border border-slate-200/80 shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-50 text-slate-500 text-xs uppercase border-b border-slate-100">
              <tr>
                <th className="py-3.5 px-4">Mã Đơn / Gói Hàng</th>
                <th className="py-3.5 px-4">Điểm Lấy Hàng</th>
                <th className="py-3.5 px-4">Điểm Giao Hàng</th>
                <th className="py-3.5 px-4">Tiền Thu Hộ / Cước Phí</th>
                <th className="py-3.5 px-4">Tài Xế Đảm Nhận</th>
                <th className="py-3.5 px-4">Trạng Thái</th>
                <th className="py-3.5 px-4 text-right">Thao Tác Điều Phối</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {orders.map((order) => (
                <tr key={order.id} className="hover:bg-slate-50/80 transition">
                  <td className="py-3.5 px-4">
                    <div className="font-bold text-blue-600">{order.orderCode}</div>
                    <div className="text-xs text-slate-500">
                      {order.packageName} ({order.weightKg} kg)
                    </div>
                  </td>

                  <td className="py-3.5 px-4 max-w-[200px]">
                    <div className="font-medium text-slate-800">{order.senderName}</div>
                    <div className="text-xs text-slate-500 truncate" title={order.pickupAddress}>
                      {order.pickupAddress}
                    </div>
                  </td>

                  <td className="py-3.5 px-4 max-w-[200px]">
                    <div className="font-medium text-slate-800">
                      {order.receiverName} ({order.receiverPhone})
                    </div>
                    <div className="text-xs text-slate-500 truncate" title={order.deliveryAddress}>
                      {order.deliveryAddress}
                    </div>
                  </td>

                  <td className="py-3.5 px-4">
                    <div className="font-semibold text-slate-800">{formatVND(order.codAmount)}</div>
                    <div className="text-xs text-slate-500">
                      Phí giao: {formatVND(order.shippingFee)} • {order.estimatedDistanceKm ?? '--'} km
                    </div>
                  </td>

                  <td className="py-3.5 px-4">
                    {order.shipperName ? (
                      <div>
                        <div className="font-semibold text-slate-800">{order.shipperName}</div>
                        <div className="text-xs text-slate-500">{order.shipperPhone}</div>
                      </div>
                    ) : (
                      <span className="text-xs italic text-amber-600">Chưa phân công</span>
                    )}
                  </td>

                  <td className="py-3.5 px-4">
                    <span
                      className={`inline-block px-2.5 py-1 rounded-full text-xs font-semibold border ${getStatusBadgeClass(
                        order.status
                      )}`}
                    >
                      {formatOrderStatus(order.status)}
                    </span>
                  </td>

                  <td className="py-3.5 px-4 text-right space-x-2 whitespace-nowrap">
                    {/* Nút Xem chi tiết */}
                    <button
                      onClick={() => handleViewDetail(order.id)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 hover:bg-slate-100 text-xs font-medium text-slate-700"
                    >
                      <Eye className="w-3.5 h-3.5" />
                      <span>Chi tiết</span>
                    </button>

                    {/* Nút Gợi ý Phân công Shipper bằng thuật toán Weighted Scoring */}
                    {(order.status === 'Pending' || order.status === 'Assigned') && (
                      <button
                        onClick={() => handleOpenSuggestModal(order.id)}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold shadow-sm"
                      >
                       
                        <span>Gợi ý tài xế</span>
                      </button>
                    )}
                  </td>
                </tr>
              ))}

              {orders.length === 0 && !loading && (
                <tr>
                  <td colSpan={7} className="py-10 text-center text-slate-400">
                    Không tìm thấy đơn hàng nào khớp với bộ lọc hiện tại.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        {/* Phân trang */}
        <div className="p-4 border-t border-slate-100 flex items-center justify-between text-xs text-slate-500">
          <span>
            Tổng cộng: <strong>{totalCount}</strong> đơn hàng
          </span>
          <div className="flex gap-2">
            <button
              disabled={pageIndex <= 1}
              onClick={() => setPageIndex((p) => p - 1)}
              className="px-3 py-1.5 rounded-lg border border-slate-200 disabled:opacity-40"
            >
              Trang trước
            </button>
            <span className="px-3 py-1.5 font-semibold text-slate-700">Trang {pageIndex}</span>
            <button
              disabled={orders.length < 10}
              onClick={() => setPageIndex((p) => p + 1)}
              className="px-3 py-1.5 rounded-lg border border-slate-200 disabled:opacity-40"
            >
              Trang sau
            </button>
          </div>
        </div>
      </div>

    
    
      {suggestModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-4xl w-full max-h-[90vh] flex flex-col shadow-2xl overflow-hidden">
            {/* Header Modal */}
            <div className="p-5 bg-gradient-to-r from-blue-600 to-indigo-700 text-white flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div>
                  <h3 className="font-bold text-lg">
                    Đề Xuất Phân Công Tài Xế Theo Trọng Số
                  </h3>
                  <p className="text-xs text-blue-100">
                    Công thức: Tổng điểm = 0.5 × Điểm khoảng cách + 0.3 × Điểm tải trọng + 0.2 × Điểm thời gian
                  </p>
                </div>
              </div>
              <button
                onClick={() => setSuggestModalOpen(false)}
                className="p-1.5 rounded-lg hover:bg-white/20"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Body Modal */}
            <div className="p-6 overflow-y-auto space-y-5">
              {suggestLoading && (
                <div className="py-12 text-center space-y-3">
                  <div className="animate-spin rounded-full h-10 w-10 border-b-2 border-blue-600 mx-auto"></div>
                  <p className="text-sm text-slate-500">
                    Đang tính khoảng cách Haversine/Google Maps và chấm điểm các Shipper khả dụng...
                  </p>
                </div>
              )}

              {!suggestLoading && suggestResult && (
                <>
                  {/* Thông tin điểm lấy hàng của đơn */}
                  <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 flex flex-wrap items-center justify-between gap-4">
                    <div>
                      <div className="text-xs font-semibold text-slate-400 uppercase">
                        Đơn hàng cần phân công
                      </div>
                      <div className="text-base font-bold text-slate-900">
                        {suggestResult.orderCode}
                      </div>
                      <div className="text-xs text-slate-600 flex items-center gap-1 mt-1">
                        <MapPin className="w-3.5 h-3.5 text-blue-600" />
                        <span>Điểm lấy hàng: {suggestResult.pickupAddress}</span>
                      </div>
                    </div>

                    {suggestResult.recommendedShipper && (
                      <button
                        onClick={() =>
                          handleAssignShipper(
                            suggestResult.orderId,
                            suggestResult.recommendedShipper!
                          )
                        }
                        disabled={assigningShipperId !== null}
                        className="px-4 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-sm font-semibold shadow-md flex items-center gap-2"
                      >
                        <Award className="w-4 h-4" />
                        <span>
                          Gán ngay cho Top 1: {suggestResult.recommendedShipper.fullName} (
                          {suggestResult.recommendedShipper.totalScore} đ)
                        </span>
                      </button>
                    )}
                  </div>

                  {/* Bảng Xếp Hạng Ứng Viên Shipper */}
                  {suggestResult.rankedCandidates.length === 0 ? (
                    <div className="p-8 text-center text-amber-700 bg-amber-50 rounded-xl border border-amber-200">
                      Hiện tại không có tài xế nào đang trực tuyến và còn trống tải nhận thêm đơn!
                    </div>
                  ) : (
                    <div className="overflow-x-auto border border-slate-200 rounded-xl">
                      <table className="w-full text-left text-sm">
                        <thead className="bg-slate-100 text-slate-600 text-xs uppercase">
                          <tr>
                            <th className="py-3 px-3">Hạng</th>
                            <th className="py-3 px-3">Tài Xế / Biển Số</th>
                            <th className="py-3 px-3">Khoảng Cách (w1=0.5)</th>
                            <th className="py-3 px-3">Tải Trọng (w2=0.3)</th>
                            <th className="py-3 px-3">Thời Gian Tiếp Cận (w3=0.2)</th>
                            <th className="py-3 px-3">Tổng Điểm</th>
                            <th className="py-3 px-3 text-right">Chọn Gán</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                          {suggestResult.rankedCandidates.map((cand, idx) => (
                            <tr
                              key={cand.shipperId}
                              className={
                                cand.isRecommended
                                  ? 'bg-emerald-50/70 font-medium'
                                  : 'hover:bg-slate-50'
                              }
                            >
                              <td className="py-3 px-3">
                                {cand.isRecommended ? (
                                  <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-bold bg-emerald-600 text-white">
                                    <Award className="w-3.5 h-3.5" /> TOP 1
                                  </span>
                                ) : (
                                  <span className="px-2.5 py-1 rounded-full text-xs font-semibold bg-slate-200 text-slate-700">
                                    #{idx + 1}
                                  </span>
                                )}
                              </td>

                              <td className="py-3 px-3">
                                <div className="font-bold text-slate-900">{cand.fullName}</div>
                                <div className="text-xs text-slate-500">
                                  {cand.licensePlate} • {cand.phoneNumber}
                                </div>
                              </td>

                              <td className="py-3 px-3">
                                <div className="font-semibold text-blue-700">
                                  {cand.distanceScore.toFixed(1)} điểm
                                </div>
                                <div className="text-xs text-slate-500">
                                  Cách {cand.distanceKm.toFixed(2)} km
                                </div>
                              </td>

                              <td className="py-3 px-3">
                                <div className="font-semibold text-indigo-700">
                                  {cand.loadScore.toFixed(1)} điểm
                                </div>
                                <div className="text-xs text-slate-500">
                                  Đang giao: {cand.currentLoad}/{cand.maxActiveOrders} đơn
                                </div>
                              </td>

                              <td className="py-3 px-3">
                                <div className="font-semibold text-purple-700">
                                  {cand.timeScore.toFixed(1)} điểm
                                </div>
                                <div className="text-xs text-slate-500">
                                  ~{cand.estimatedTimeMinutes.toFixed(1)} phút tới lấy
                                </div>
                              </td>

                              <td className="py-3 px-3">
                                <span className="text-base font-extrabold text-emerald-700">
                                  {cand.totalScore.toFixed(2)}
                                </span>
                              </td>

                              <td className="py-3 px-3 text-right">
                                <button
                                  onClick={() =>
                                    handleAssignShipper(suggestResult.orderId, cand)
                                  }
                                  disabled={assigningShipperId !== null}
                                  className="px-3 py-1.5 rounded-lg bg-slate-900 hover:bg-blue-600 text-white text-xs font-semibold transition"
                                >
                                  {assigningShipperId === cand.shipperId
                                    ? 'Đang gán...'
                                    : 'Phân công'}
                                </button>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </>
              )}
            </div>
          </div>
        </div>
      )}

      {/*   MODAL 2: XEM CHI TIẾT ĐƠN HÀNG & LỊCH SỬ ORDER LOGS*/}
      {selectedOrder && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-2xl w-full max-h-[85vh] flex flex-col shadow-2xl overflow-hidden">
            <div className="p-5 border-b border-slate-200 flex items-center justify-between">
              <div>
                <h3 className="font-bold text-lg text-slate-900">
                  Chi Tiết Đơn Hàng: {selectedOrder.orderCode}
                </h3>
                <p className="text-xs text-slate-500">
                  Ngày tạo: {new Date(selectedOrder.createdAt).toLocaleString('vi-VN')}
                </p>
              </div>
              <button
                onClick={() => setSelectedOrder(null)}
                className="p-1.5 rounded-lg hover:bg-slate-100"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-6 overflow-y-auto space-y-4 text-sm">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="p-4 rounded-xl bg-slate-50 border border-slate-200">
                  <div className="text-xs font-bold text-slate-400 uppercase mb-1">
                    Thông tin lấy hàng
                  </div>
                  <div className="font-semibold text-slate-800">
                    {selectedOrder.senderName} - {selectedOrder.senderPhone}
                  </div>
                  <div className="text-xs text-slate-600 mt-1">{selectedOrder.pickupAddress}</div>
                </div>

                <div className="p-4 rounded-xl bg-slate-50 border border-slate-200">
                  <div className="text-xs font-bold text-slate-400 uppercase mb-1">
                    Thông tin giao hàng
                  </div>
                  <div className="font-semibold text-slate-800">
                    {selectedOrder.receiverName} - {selectedOrder.receiverPhone}
                  </div>
                  <div className="text-xs text-slate-600 mt-1">{selectedOrder.deliveryAddress}</div>
                </div>
              </div>

              <div className="p-4 rounded-xl bg-blue-50/60 border border-blue-200 grid grid-cols-3 gap-3 text-center">
                <div>
                  <div className="text-xs text-slate-500">Quãng đường & Phí giao</div>
                  <div className="font-bold text-blue-700 text-base">
                    {selectedOrder.estimatedDistanceKm ?? '--'} km • {formatVND(selectedOrder.shippingFee)}
                  </div>
                </div>
                <div>
                  <div className="text-xs text-slate-500">Thứ tự giao hàng</div>
                  <div className="font-bold text-indigo-700 text-base">
                    {selectedOrder.deliverySequenceOrder
                      ? `Điểm dừng số #${selectedOrder.deliverySequenceOrder}`
                      : 'Chưa xếp tuyến'}
                  </div>
                </div>
                <div>
                  <div className="text-xs text-slate-500">Tài xế phụ trách</div>
                  <div className="font-bold text-slate-800 text-base">
                    {selectedOrder.shipperName || 'Chưa phân công'}
                  </div>
                </div>
              </div>

              {/* Nhật ký hành trình đơn hàng */}
              <div>
                <h4 className="font-bold text-slate-800 mb-2 flex items-center gap-1.5">
                  <Clock className="w-4 h-4 text-blue-600" />
                  <span>Lịch Sử Trạng Thái Đơn Hàng</span>
                </h4>
                <div className="space-y-2 border-l-2 border-blue-200 pl-4 ml-2">
                  {selectedOrder.orderLogs?.map((log) => (
                    <div key={log.id} className="relative">
                      <div className="text-xs font-bold text-blue-700">
                        {formatOrderStatus(log.status)} • {new Date(log.timestamp).toLocaleString('vi-VN')}
                      </div>
                      <div className="text-xs text-slate-600">{log.notes}</div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
