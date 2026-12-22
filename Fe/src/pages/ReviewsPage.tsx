import React, { useCallback, useEffect, useMemo, useState } from 'react';
import axios from 'axios';
import {
  Star,
  MessageSquareText,
  RefreshCw,
  Search,
  ThumbsUp,
  AlertTriangle,
  AlertCircle,
  Truck,
  User,
  Clock,
  ChevronLeft,
  ChevronRight,
} from 'lucide-react';
import { orderService } from '../services/orderService';
import type { OrderReviewAdmin } from '../types';

const PAGE_SIZE = 10;

const formatDateTime = (iso?: string): string => {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleString('vi-VN', {
    hour12: false,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  });
};

export const ReviewsPage: React.FC = () => {
  const [reviews, setReviews] = useState<OrderReviewAdmin[]>([]);
  const [loading, setLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const [searchTerm, setSearchTerm] = useState('');
  const [selectedStar, setSelectedStar] = useState<number | 'ALL'>('ALL');
  const [onlyWithComment, setOnlyWithComment] = useState(false);
  const [currentPage, setCurrentPage] = useState(1);

  const loadReviews = useCallback(async () => {
    setLoading(true);
    setErrorMessage(null);
    try {
      const res = await orderService.getAllReviews();
      if (res.success && Array.isArray(res.data)) {
        setReviews(res.data);
        setCurrentPage(1);
      } else {
        setErrorMessage(res.message || 'Không thể tải danh sách đánh giá.');
      }
    } catch (err) {
      if (axios.isAxiosError(err)) {
        setErrorMessage(
          err.response?.data?.message || 'Có lỗi xảy ra khi tải danh sách đánh giá.'
        );
      } else {
        setErrorMessage('Không thể kết nối đến máy chủ.');
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadReviews();
  }, [loadReviews]);

  const stats = useMemo(() => {
    const total = reviews.length;
    const avg =
      total > 0
        ? reviews.reduce((sum, r) => sum + (r.rating || 0), 0) / total
        : 0;
    const positive = reviews.filter((r) => r.rating >= 4).length;
    const low = reviews.filter((r) => r.rating <= 3).length;
    const positiveRate = total > 0 ? Math.round((positive / total) * 100) : 0;

    const countsByStar: Record<number, number> = { 5: 0, 4: 0, 3: 0, 2: 0, 1: 0 };
    for (const r of reviews) {
      if (countsByStar[r.rating] !== undefined) {
        countsByStar[r.rating] += 1;
      }
    }

    return { total, avg, positive, low, positiveRate, countsByStar };
  }, [reviews]);

  const filteredReviews = useMemo(() => {
    const kw = searchTerm.trim().toLowerCase();
    return reviews.filter((r) => {
      if (selectedStar !== 'ALL' && r.rating !== selectedStar) return false;
      if (onlyWithComment && (!r.comment || r.comment.trim().length === 0)) return false;
      if (kw) {
        const matchOrder = r.orderCode?.toLowerCase().includes(kw);
        const matchCustomer = r.customerName?.toLowerCase().includes(kw);
        const matchShipper = r.shipperName?.toLowerCase().includes(kw);
        const matchComment = r.comment?.toLowerCase().includes(kw);
        return matchOrder || matchCustomer || matchShipper || matchComment;
      }
      return true;
    });
  }, [reviews, searchTerm, selectedStar, onlyWithComment]);

  useEffect(() => {
    setCurrentPage(1);
  }, [searchTerm, selectedStar, onlyWithComment]);

  const totalPages = Math.max(1, Math.ceil(filteredReviews.length / PAGE_SIZE));
  const safePage = Math.min(currentPage, totalPages);
  const startIndex = (safePage - 1) * PAGE_SIZE;

  const paginatedReviews = useMemo(
    () => filteredReviews.slice(startIndex, startIndex + PAGE_SIZE),
    [filteredReviews, startIndex]
  );

  return (
    <div className="space-y-6">
      {/* HEADER */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">
            Quản Lý Đánh Giá & Bình Luận
          </h1>
        </div>

        <button
          type="button"
          onClick={loadReviews}
          disabled={loading}
          className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-white border border-slate-200 text-slate-700 hover:bg-slate-50 text-sm font-medium shadow-sm transition disabled:opacity-60"
        >
          <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
          <span>Tải lại</span>
        </button>
      </div>

      {/* ERROR ALERT */}
      {errorMessage && (
        <div className="flex items-start gap-3 p-4 rounded-2xl bg-red-50 border border-red-200 text-red-700 text-sm">
          <AlertCircle className="w-5 h-5 shrink-0 mt-0.5 text-red-600" />
          <span>{errorMessage}</span>
        </div>
      )}

      {/* KPI CARDS */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white rounded-2xl p-5 border border-slate-200/80 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
              Tổng lượt đánh giá
            </span>
            <div className="w-9 h-9 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center">
              <MessageSquareText className="w-5 h-5" />
            </div>
          </div>
          <div className="mt-3 text-2xl font-bold text-slate-900">{stats.total}</div>
          <div className="mt-1 text-xs text-slate-500">
            Đơn hàng đã được khách hàng chấm sao
          </div>
        </div>

        <div className="bg-white rounded-2xl p-5 border border-slate-200/80 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
              Điểm trung bình
            </span>
            <div className="w-9 h-9 rounded-xl bg-amber-50 text-amber-500 flex items-center justify-center">
              <Star className="w-5 h-5 fill-amber-400" />
            </div>
          </div>
          <div className="mt-3 flex items-baseline gap-1.5">
            <span className="text-2xl font-bold text-amber-600">
              {stats.avg.toFixed(2)}
            </span>
            <span className="text-sm font-semibold text-slate-400">/ 5.0</span>
          </div>
          <div className="mt-1 text-xs text-slate-500">
            Chất lượng phục vụ trung bình toàn hệ thống
          </div>
        </div>

        <div className="bg-white rounded-2xl p-5 border border-slate-200/80 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
              Đánh giá tích cực (4–5 ★)
            </span>
            <div className="w-9 h-9 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center">
              <ThumbsUp className="w-5 h-5" />
            </div>
          </div>
          <div className="mt-3 flex items-baseline gap-2">
            <span className="text-2xl font-bold text-emerald-600">{stats.positive}</span>
            <span className="text-xs font-bold text-emerald-700 bg-emerald-100 px-2 py-0.5 rounded-full">
              {stats.positiveRate}%
            </span>
          </div>
          <div className="mt-1 text-xs text-slate-500">
            Khách hàng hài lòng với chuyến giao
          </div>
        </div>

        <div className="bg-white rounded-2xl p-5 border border-slate-200/80 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
              Cần lưu ý (1–3 ★)
            </span>
            <div className="w-9 h-9 rounded-xl bg-rose-50 text-rose-600 flex items-center justify-center">
              <AlertTriangle className="w-5 h-5" />
            </div>
          </div>
          <div className="mt-3 text-2xl font-bold text-rose-600">{stats.low}</div>
          <div className="mt-1 text-xs text-slate-500">
            Đánh giá thấp cần kiểm tra & cải thiện
          </div>
        </div>
      </div>

      {/* STAR DISTRIBUTION BAR */}
      <div className="bg-white rounded-2xl p-5 border border-slate-200/80 shadow-sm">
        <div className="flex items-center justify-between mb-3">
          <h2 className="text-sm font-bold text-slate-800">
            Phân bố đánh giá theo mức sao (bấm vào từng mức để lọc nhanh)
          </h2>
          {selectedStar !== 'ALL' && (
            <button
              type="button"
              onClick={() => setSelectedStar('ALL')}
              className="text-xs font-semibold text-blue-600 hover:underline"
            >
              Xem tất cả sao
            </button>
          )}
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-5 gap-3">
          {[5, 4, 3, 2, 1].map((star) => {
            const count = stats.countsByStar[star] || 0;
            const pct = stats.total > 0 ? Math.round((count / stats.total) * 100) : 0;
            const active = selectedStar === star;
            return (
              <button
                key={star}
                type="button"
                onClick={() => setSelectedStar(active ? 'ALL' : star)}
                className={`p-3 rounded-xl border text-left transition ${
                  active
                    ? 'border-amber-400 bg-amber-50/70 shadow-sm'
                    : 'border-slate-200 hover:border-slate-300 bg-slate-50/50'
                }`}
              >
                <div className="flex items-center justify-between mb-1.5">
                  <span className="inline-flex items-center gap-1 text-xs font-bold text-slate-800">
                    {star}
                    <Star className="w-3.5 h-3.5 text-amber-500 fill-amber-400" />
                  </span>
                  <span className="text-xs font-semibold text-slate-500">
                    {count} ({pct}%)
                  </span>
                </div>
                <div className="w-full h-2 rounded-full bg-slate-200 overflow-hidden">
                  <div
                    className="h-full rounded-full bg-amber-400 transition-all"
                    style={{ width: `${pct}%` }}
                  />
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* FILTER BAR & TABLE */}
      <div className="bg-white rounded-2xl border border-slate-200/80 shadow-sm overflow-hidden">
        <div className="p-4 border-b border-slate-200 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div className="relative flex-1 max-w-md">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Tìm theo mã đơn, khách hàng, tài xế hoặc bình luận..."
              className="w-full pl-10 pr-4 py-2 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/30 focus:border-blue-500"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setOnlyWithComment((v) => !v)}
              className={`px-3 py-1.5 rounded-xl text-xs font-semibold border transition ${
                onlyWithComment
                  ? 'bg-blue-600 text-white border-blue-600'
                  : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
              }`}
            >
              Chỉ hiện đơn có bình luận
            </button>

            <span className="text-xs text-slate-500 font-medium ml-1">
              Hiển thị <strong>{filteredReviews.length}</strong> / {reviews.length} đánh giá
            </span>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-xs uppercase text-slate-500">
                <th className="py-3 px-4 font-semibold">Mã đơn</th>
                <th className="py-3 px-4 font-semibold">Khách hàng</th>
                <th className="py-3 px-4 font-semibold">Shipper</th>
                <th className="py-3 px-4 font-semibold">Đánh giá sao</th>
                <th className="py-3 px-4 font-semibold">Bình luận / Nhận xét</th>
                <th className="py-3 px-4 font-semibold text-right">Thời gian</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <tr>
                  <td colSpan={6} className="py-12 text-center text-slate-400">
                    Đang tải danh sách đánh giá...
                  </td>
                </tr>
              ) : filteredReviews.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-12 text-center text-slate-400">
                    Không có đánh giá nào phù hợp bộ lọc.
                  </td>
                </tr>
              ) : (
                paginatedReviews.map((r) => (
                  <tr key={r.id} className="hover:bg-slate-50/70 transition">
                    <td className="py-3.5 px-4 whitespace-nowrap">
                      <span className="font-mono font-bold text-blue-600">
                        #{r.orderCode}
                      </span>
                    </td>

                    <td className="py-3.5 px-4 whitespace-nowrap">
                      <div className="flex items-center gap-2 text-slate-800 font-medium">
                        <User className="w-4 h-4 text-slate-400" />
                        <span>{r.customerName || 'Khách hàng'}</span>
                      </div>
                    </td>

                    <td className="py-3.5 px-4 whitespace-nowrap">
                      <div className="flex items-center gap-2 text-slate-700 font-medium">
                        <Truck className="w-4 h-4 text-teal-500" />
                        <span>{r.shipperName || 'Tài xế'}</span>
                      </div>
                    </td>

                    <td className="py-3.5 px-4 whitespace-nowrap">
                      <div className="flex items-center gap-1.5">
                        <div className="flex items-center gap-0.5">
                          {[1, 2, 3, 4, 5].map((s) => (
                            <Star
                              key={s}
                              className={`w-4 h-4 ${
                                s <= r.rating
                                  ? 'text-amber-500 fill-amber-400'
                                  : 'text-slate-200'
                              }`}
                            />
                          ))}
                        </div>
                        <span
                          className={`text-xs font-bold px-2 py-0.5 rounded-full ${
                            r.rating >= 4
                              ? 'bg-emerald-100 text-emerald-700'
                              : r.rating === 3
                              ? 'bg-amber-100 text-amber-700'
                              : 'bg-rose-100 text-rose-700'
                          }`}
                        >
                          {r.rating}/5
                        </span>
                      </div>
                    </td>

                    <td className="py-3.5 px-4 max-w-md">
                      {r.comment && r.comment.trim().length > 0 ? (
                        <p className="text-slate-700 leading-relaxed">{r.comment}</p>
                      ) : (
                        <span className="text-slate-400 italic text-xs">
                          Không có bình luận kèm theo
                        </span>
                      )}
                    </td>

                    <td className="py-3.5 px-4 whitespace-nowrap text-right">
                      <div className="inline-flex items-center gap-1.5 text-xs text-slate-500">
                        <Clock className="w-3.5 h-3.5 text-slate-400" />
                        <span>{formatDateTime(r.createdAt)}</span>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {/* PAGINATION */}
        {!loading && filteredReviews.length > 0 && (
          <div className="p-4 border-t border-slate-200 flex flex-wrap items-center justify-between gap-3 text-sm">
            <span className="text-slate-500 text-xs">
              Hiển thị{' '}
              <strong className="text-slate-700">
                {startIndex + 1}–{Math.min(startIndex + PAGE_SIZE, filteredReviews.length)}
              </strong>{' '}
              / <strong className="text-slate-700">{filteredReviews.length}</strong> đánh giá •
              Trang <strong className="text-slate-700">{safePage}</strong> / {totalPages}
            </span>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                disabled={safePage <= 1}
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-slate-200 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-40"
              >
                <ChevronLeft className="w-4 h-4" />
                <span>Trước</span>
              </button>
              {Array.from({ length: totalPages }, (_, idx) => idx + 1).map((page) => (
                <button
                  key={page}
                  type="button"
                  onClick={() => setCurrentPage(page)}
                  className={`min-w-[32px] px-2.5 py-1.5 rounded-lg text-xs font-semibold border transition ${
                    page === safePage
                      ? 'bg-blue-600 text-white border-blue-600'
                      : 'border-slate-200 text-slate-700 hover:bg-slate-50'
                  }`}
                >
                  {page}
                </button>
              ))}
              <button
                type="button"
                onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                disabled={safePage >= totalPages}
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-slate-200 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-40"
              >
                <span>Sau</span>
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
