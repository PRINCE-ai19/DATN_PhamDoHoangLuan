import React, { useCallback, useEffect, useState } from 'react';
import axios from 'axios';
import {
  Truck,
  Search,
  RefreshCw,
  Plus,
  Edit3,
  Lock,
  Unlock,
  Phone,
  Mail,
  Star,
  X,
  Save,
  CheckCircle2,
  AlertCircle,
  ChevronLeft,
  ChevronRight,
  Wifi,
  ShieldCheck,
} from 'lucide-react';
import { shipperService } from '../services/shipperService';
import type { ShipperResponse } from '../types';

const PAGE_SIZE = 10;

type FilterTab = 'ALL' | 'ONLINE' | 'OFFLINE' | 'ACTIVE' | 'LOCKED';

const formatDate = (iso?: string): string => {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime()) || d.getFullYear() < 2000) return '—';
  return d.toLocaleDateString('vi-VN');
};

export const ShippersPage: React.FC = () => {
  const [shippers, setShippers] = useState<ShipperResponse[]>([]);
  const [allShippersForStats, setAllShippersForStats] = useState<ShipperResponse[]>([]);
  const [totalCount, setTotalCount] = useState(0);
  const [pageIndex, setPageIndex] = useState(1);
  const [activeTab, setActiveTab] = useState<FilterTab>('ALL');
  const [searchInput, setSearchInput] = useState('');
  const [appliedSearch, setAppliedSearch] = useState('');

  const [loading, setLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [togglingId, setTogglingId] = useState<number | null>(null);

  // Create Modal state
  const [createModalOpen, setCreateModalOpen] = useState(false);
  const [newUsername, setNewUsername] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [newFullName, setNewFullName] = useState('');
  const [newPhone, setNewPhone] = useState('');
  const [newEmail, setNewEmail] = useState('');
  const [newVehicleType, setNewVehicleType] = useState('Xe máy');
  const [newLicensePlate, setNewLicensePlate] = useState('');
  const [newMaxOrders, setNewMaxOrders] = useState(5);

  // Edit Modal state
  const [editingShipper, setEditingShipper] = useState<ShipperResponse | null>(null);
  const [editFullName, setEditFullName] = useState('');
  const [editPhone, setEditPhone] = useState('');
  const [editEmail, setEditEmail] = useState('');
  const [editVehicleType, setEditVehicleType] = useState('Xe máy');
  const [editLicensePlate, setEditLicensePlate] = useState('');
  const [editMaxOrders, setEditMaxOrders] = useState(5);

  const [saving, setSaving] = useState(false);
  const [modalError, setModalError] = useState<string | null>(null);

  const loadShippers = useCallback(async () => {
    setLoading(true);
    setErrorMessage(null);
    try {
      const isOnline =
        activeTab === 'ONLINE' ? true : activeTab === 'OFFLINE' ? false : undefined;
      const isActive =
        activeTab === 'ACTIVE' ? true : activeTab === 'LOCKED' ? false : undefined;

      const [pagedRes, statsRes] = await Promise.all([
        shipperService.getShippers({
          isOnline,
          isActive,
          searchTerm: appliedSearch || undefined,
          pageIndex,
          pageSize: PAGE_SIZE,
        }),
        shipperService.getShippers({ pageIndex: 1, pageSize: 200 }),
      ]);

      if (pagedRes.success && pagedRes.data) {
        setShippers(pagedRes.data.items || []);
        setTotalCount(pagedRes.data.totalCount || 0);
      } else {
        setErrorMessage(pagedRes.message || 'Không thể tải danh sách tài xế.');
      }

      if (statsRes.success && statsRes.data) {
        setAllShippersForStats(statsRes.data.items || []);
      }
    } catch (err) {
      if (axios.isAxiosError(err)) {
        setErrorMessage(err.response?.data?.message || 'Lỗi khi tải danh sách tài xế.');
      } else {
        setErrorMessage('Không thể kết nối đến máy chủ Backend.');
      }
    } finally {
      setLoading(false);
    }
  }, [activeTab, appliedSearch, pageIndex]);

  useEffect(() => {
    loadShippers();
  }, [loadShippers]);

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setPageIndex(1);
    setAppliedSearch(searchInput.trim());
  };

  const openCreateModal = () => {
    setNewUsername('');
    setNewPassword('');
    setNewFullName('');
    setNewPhone('');
    setNewEmail('');
    setNewVehicleType('Xe máy');
    setNewLicensePlate('');
    setNewMaxOrders(5);
    setModalError(null);
    setCreateModalOpen(true);
  };

  const handleCreateShipper = async (e: React.FormEvent) => {
    e.preventDefault();
    setModalError(null);

    if (!newUsername.trim() || !newPassword.trim()) {
      setModalError('Vui lòng nhập tên đăng nhập và mật khẩu.');
      return;
    }
    if (!newFullName.trim() || !newPhone.trim() || !newLicensePlate.trim()) {
      setModalError('Vui lòng nhập đầy đủ họ tên, số điện thoại và biển số xe.');
      return;
    }

    setSaving(true);
    try {
      const res = await shipperService.createShipper({
        username: newUsername.trim(),
        password: newPassword.trim(),
        fullName: newFullName.trim(),
        phoneNumber: newPhone.trim(),
        email: newEmail.trim() || undefined,
        vehicleType: newVehicleType.trim() || 'Xe máy',
        licensePlate: newLicensePlate.trim(),
        maxActiveOrders: Number(newMaxOrders) || 5,
      });

      if (res.success) {
        setCreateModalOpen(false);
        setSuccessMessage(res.message || 'Đã thêm tài xế mới thành công!');
        await loadShippers();
      } else {
        setModalError(res.message || 'Thêm tài xế thất bại.');
      }
    } catch (err) {
      if (axios.isAxiosError(err)) {
        setModalError(err.response?.data?.message || 'Không thể tạo tài xế mới.');
      } else {
        setModalError('Có lỗi xảy ra khi kết nối máy chủ.');
      }
    } finally {
      setSaving(false);
    }
  };

  const openEditModal = (s: ShipperResponse) => {
    setEditingShipper(s);
    setEditFullName(s.fullName || '');
    setEditPhone(s.phoneNumber || '');
    setEditEmail(s.email || '');
    setEditVehicleType(s.vehicleType || 'Xe máy');
    setEditLicensePlate(s.licensePlate || '');
    setEditMaxOrders(s.maxActiveOrders || 5);
    setModalError(null);
  };

  const handleUpdateShipper = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingShipper) return;
    setModalError(null);

    if (!editFullName.trim() || !editPhone.trim() || !editLicensePlate.trim()) {
      setModalError('Họ tên, số điện thoại và biển số xe không được để trống.');
      return;
    }

    setSaving(true);
    try {
      const res = await shipperService.updateShipper(editingShipper.id, {
        fullName: editFullName.trim(),
        phoneNumber: editPhone.trim(),
        email: editEmail.trim() || undefined,
        vehicleType: editVehicleType.trim() || 'Xe máy',
        licensePlate: editLicensePlate.trim(),
        maxActiveOrders: Number(editMaxOrders) || 5,
      });

      if (res.success) {
        setEditingShipper(null);
        setSuccessMessage(res.message || 'Cập nhật hồ sơ tài xế thành công!');
        await loadShippers();
      } else {
        setModalError(res.message || 'Cập nhật thất bại.');
      }
    } catch (err) {
      if (axios.isAxiosError(err)) {
        setModalError(err.response?.data?.message || 'Lỗi khi cập nhật thông tin tài xế.');
      } else {
        setModalError('Có lỗi xảy ra khi kết nối máy chủ.');
      }
    } finally {
      setSaving(false);
    }
  };

  const handleToggleActive = async (s: ShipperResponse) => {
    const nextState = !s.isActive;
    const actionLabel = nextState ? 'MỞ KHÓA' : 'TẠM KHÓA';
    if (
      !window.confirm(
        `Bạn có chắc chắn muốn ${actionLabel} tài khoản của tài xế "${s.fullName}" (${s.licensePlate})?`
      )
    ) {
      return;
    }

    setTogglingId(s.id);
    setErrorMessage(null);
    try {
      const res = await shipperService.toggleShipperActive(s.id, nextState);
      if (res.success) {
        setSuccessMessage(res.message);
        await loadShippers();
      } else {
        setErrorMessage(res.message || 'Không thể thay đổi trạng thái tài khoản.');
      }
    } catch (err) {
      if (axios.isAxiosError(err)) {
        setErrorMessage(err.response?.data?.message || 'Lỗi khi cập nhật trạng thái tài khoản.');
      } else {
        setErrorMessage('Không thể kết nối đến máy chủ.');
      }
    } finally {
      setTogglingId(null);
    }
  };

  const totalShippersStats = allShippersForStats.length;
  const onlineStats = allShippersForStats.filter((s) => s.isOnline).length;
  const activeAccountStats = allShippersForStats.filter((s) => s.isActive !== false).length;
  const avgRatingStats =
    totalShippersStats > 0
      ? (
          allShippersForStats.reduce((sum, s) => sum + (s.rating || 5), 0) / totalShippersStats
        ).toFixed(2)
      : '5.00';

  const totalPages = Math.max(1, Math.ceil(totalCount / PAGE_SIZE));

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Quản Lý Đội Ngũ Tài Xế </h1>
          
        </div>

        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={loadShippers}
            disabled={loading}
            className="flex items-center gap-2 px-4 py-2.5 bg-white border border-slate-200 hover:bg-slate-50 rounded-xl text-sm font-medium text-slate-700 shadow-sm transition"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin text-blue-600' : ''}`} />
            <span>Làm mới</span>
          </button>

          <button
            type="button"
            onClick={openCreateModal}
            className="flex items-center gap-2 px-4 py-2.5 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-sm font-semibold shadow-sm transition"
          >
            <Plus className="w-4 h-4" />
            <span>Thêm Tài xế mới</span>
          </button>
        </div>
      </div>

      {/* Thống kê nhanh */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <div className="bg-white p-5 rounded-2xl border border-slate-200/80 shadow-sm flex items-center justify-between">
          <div>
            <div className="text-xs font-medium text-slate-500 uppercase">Tổng Đội Ngũ Tài Xế</div>
            <div className="text-2xl font-bold text-slate-900 mt-1">{totalShippersStats}</div>
          </div>
          <div className="w-11 h-11 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center">
            <Truck className="w-6 h-6" />
          </div>
        </div>

        <div className="bg-white p-5 rounded-2xl border border-slate-200/80 shadow-sm flex items-center justify-between">
          <div>
            <div className="text-xs font-medium text-slate-500 uppercase">Đang Trực Tuyến (Online)</div>
            <div className="text-2xl font-bold text-emerald-600 mt-1">{onlineStats}</div>
          </div>
          <div className="w-11 h-11 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center">
            <Wifi className="w-6 h-6" />
          </div>
        </div>

        <div className="bg-white p-5 rounded-2xl border border-slate-200/80 shadow-sm flex items-center justify-between">
          <div>
            <div className="text-xs font-medium text-slate-500 uppercase">Tài Khoản Hoạt Động</div>
            <div className="text-2xl font-bold text-slate-900 mt-1">
              {activeAccountStats}{' '}
              <span className="text-xs font-normal text-slate-500">
                ({totalShippersStats - activeAccountStats} khóa)
              </span>
            </div>
          </div>
          <div className="w-11 h-11 rounded-xl bg-indigo-50 text-indigo-600 flex items-center justify-center">
            <ShieldCheck className="w-6 h-6" />
          </div>
        </div>

        <div className="bg-white p-5 rounded-2xl border border-slate-200/80 shadow-sm flex items-center justify-between">
          <div>
            <div className="text-xs font-medium text-slate-500 uppercase">Đánh Giá Trung Bình</div>
            <div className="text-2xl font-bold text-amber-600 mt-1">★ {avgRatingStats}</div>
          </div>
          <div className="w-11 h-11 rounded-xl bg-amber-50 text-amber-500 flex items-center justify-center">
            <Star className="w-6 h-6" />
          </div>
        </div>
      </div>

      {/* Thông báo */}
      {successMessage && (
        <div className="flex items-center justify-between p-4 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-sm">
          <div className="flex items-center gap-2 font-medium">
            <CheckCircle2 className="w-5 h-5 text-emerald-600" />
            <span>{successMessage}</span>
          </div>
          <button
            type="button"
            onClick={() => setSuccessMessage(null)}
            className="text-emerald-700 hover:underline text-xs font-semibold"
          >
            Đóng
          </button>
        </div>
      )}

      {errorMessage && (
        <div className="flex items-center justify-between p-4 rounded-xl bg-red-50 border border-red-200 text-red-700 text-sm">
          <div className="flex items-center gap-2 font-medium">
            <AlertCircle className="w-5 h-5 text-red-600" />
            <span>{errorMessage}</span>
          </div>
          <button
            type="button"
            onClick={() => setErrorMessage(null)}
            className="text-red-700 hover:underline text-xs font-semibold"
          >
            Đóng
          </button>
        </div>
      )}

      {/* Bộ lọc & Bảng dữ liệu */}
      <div className="bg-white rounded-2xl border border-slate-200/80 shadow-sm overflow-hidden">
        <div className="p-4 border-b border-slate-200 space-y-3">
          <div className="flex flex-wrap gap-2">
            {(
              [
                { id: 'ALL', label: 'Tất cả tài xế' },
                { id: 'ONLINE', label: 'Đang trực tuyến (Online)' },
                { id: 'OFFLINE', label: 'Ngoại tuyến (Offline)' },
                { id: 'ACTIVE', label: 'Tài khoản hoạt động' },
                { id: 'LOCKED', label: 'Đang tạm khóa' },
              ] as { id: FilterTab; label: string }[]
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => {
                  setActiveTab(tab.id);
                  setPageIndex(1);
                }}
                className={`px-3.5 py-2 rounded-xl text-xs font-semibold transition ${
                  activeTab === tab.id
                    ? 'bg-blue-600 text-white shadow-sm'
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <form onSubmit={handleSearchSubmit} className="flex items-center gap-2 flex-1 max-w-lg">
              <div className="relative flex-1">
                <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={searchInput}
                  onChange={(e) => setSearchInput(e.target.value)}
                  placeholder="Tìm theo tên tài xế, username, SĐT hoặc biển số xe..."
                  className="w-full pl-10 pr-4 py-2 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/30 focus:border-blue-500"
                />
              </div>
              <button
                type="submit"
                className="px-4 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-sm font-semibold transition"
              >
                Tìm kiếm
              </button>
              {appliedSearch && (
                <button
                  type="button"
                  onClick={() => {
                    setSearchInput('');
                    setAppliedSearch('');
                    setPageIndex(1);
                  }}
                  className="px-3 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-600 text-sm font-medium transition"
                >
                  Xóa lọc
                </button>
              )}
            </form>

            <div className="text-xs text-slate-500 font-medium">
              Hiển thị {shippers.length} / {totalCount} tài xế
            </div>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-xs uppercase text-slate-500">
                <th className="py-3 px-4 font-semibold">Tài xế</th>
                <th className="py-3 px-4 font-semibold">Liên hệ</th>
                <th className="py-3 px-4 font-semibold">Phương tiện</th>
                <th className="py-3 px-4 font-semibold text-center">Tải đơn / Đã giao</th>
                <th className="py-3 px-4 font-semibold text-center">Đánh giá</th>
                <th className="py-3 px-4 font-semibold text-center">Kết nối</th>
                <th className="py-3 px-4 font-semibold text-center">Tài khoản</th>
                <th className="py-3 px-4 font-semibold text-right">Thao tác</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <tr>
                  <td colSpan={8} className="py-12 text-center text-slate-400">
                    Đang tải danh sách tài xế...
                  </td>
                </tr>
              ) : shippers.length === 0 ? (
                <tr>
                  <td colSpan={8} className="py-12 text-center text-slate-400">
                    Không tìm thấy tài xế nào khớp với bộ lọc hiện tại.
                  </td>
                </tr>
              ) : (
                shippers.map((s) => (
                  <tr key={s.id} className="hover:bg-slate-50/70 transition">
                    <td className="py-3.5 px-4">
                      <div className="flex items-center gap-3">
                        <div className="w-9 h-9 rounded-full bg-blue-100 text-blue-700 font-bold flex items-center justify-center shrink-0">
                          {(s.fullName || s.username || 'S').charAt(0).toUpperCase()}
                        </div>
                        <div>
                          <div className="font-semibold text-slate-900">{s.fullName}</div>
                          <div className="text-xs text-slate-500">
                            #{s.id} • @{s.username || '—'} • Tạo: {formatDate(s.createdAt)}
                          </div>
                        </div>
                      </div>
                    </td>

                    <td className="py-3.5 px-4">
                      <div className="flex items-center gap-1.5 text-slate-700 font-medium">
                        <Phone className="w-3.5 h-3.5 text-slate-400" />
                        <span>{s.phoneNumber || '—'}</span>
                      </div>
                      {s.email && (
                        <div className="flex items-center gap-1.5 text-xs text-slate-500 mt-1">
                          <Mail className="w-3.5 h-3.5 text-slate-400" />
                          <span>{s.email}</span>
                        </div>
                      )}
                    </td>

                    <td className="py-3.5 px-4">
                      <div className="font-semibold text-slate-800">{s.licensePlate}</div>
                      <div className="text-xs text-slate-500">{s.vehicleType}</div>
                    </td>

                    <td className="py-3.5 px-4 text-center">
                      <div className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-bold bg-slate-100 text-slate-700">
                        {s.currentActiveOrders} / {s.maxActiveOrders} đơn
                      </div>
                      <div className="text-xs text-slate-500 mt-1">
                        Hoàn tất: <strong>{s.totalDeliveredOrders ?? 0}</strong>
                      </div>
                    </td>

                    <td className="py-3.5 px-4 text-center">
                      <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-bold bg-amber-50 text-amber-700 border border-amber-200">
                        ★ {(s.rating || 5).toFixed(1)}
                      </span>
                    </td>

                    <td className="py-3.5 px-4 text-center">
                      {s.isOnline ? (
                        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200">
                          ● Online
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-semibold bg-slate-100 text-slate-500">
                          Offline
                        </span>
                      )}
                    </td>

                    <td className="py-3.5 px-4 text-center">
                      {s.isActive !== false ? (
                        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-semibold bg-emerald-100 text-emerald-700">
                          Hoạt động
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-semibold bg-red-100 text-red-700">
                          Tạm khóa
                        </span>
                      )}
                    </td>

                    <td className="py-3.5 px-4 text-right space-x-2 whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => openEditModal(s)}
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-blue-50 hover:bg-blue-100 text-blue-700 text-xs font-semibold transition"
                      >
                        <Edit3 className="w-3.5 h-3.5" />
                        <span>Sửa</span>
                      </button>

                      <button
                        type="button"
                        disabled={togglingId === s.id}
                        onClick={() => handleToggleActive(s)}
                        className={`inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-semibold transition ${
                          s.isActive !== false
                            ? 'bg-red-50 hover:bg-red-100 text-red-700'
                            : 'bg-emerald-50 hover:bg-emerald-100 text-emerald-700'
                        }`}
                      >
                        {s.isActive !== false ? (
                          <>
                            <Lock className="w-3.5 h-3.5" />
                            <span>Khóa</span>
                          </>
                        ) : (
                          <>
                            <Unlock className="w-3.5 h-3.5" />
                            <span>Mở khóa</span>
                          </>
                        )}
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {/* Phân trang */}
        <div className="p-4 border-t border-slate-200 flex items-center justify-between text-xs text-slate-500">
          <span>
            Trang <strong>{pageIndex}</strong> / <strong>{totalPages}</strong>
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={pageIndex <= 1}
              onClick={() => setPageIndex((p) => Math.max(1, p - 1))}
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-slate-200 disabled:opacity-40 hover:bg-slate-50 font-medium"
            >
              <ChevronLeft className="w-4 h-4" />
              <span>Trước</span>
            </button>
            <button
              type="button"
              disabled={pageIndex >= totalPages}
              onClick={() => setPageIndex((p) => Math.min(totalPages, p + 1))}
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-slate-200 disabled:opacity-40 hover:bg-slate-50 font-medium"
            >
              <span>Sau</span>
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>

      {/* MODAL THÊM TÀI XẾ MỚI */}
      {createModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-xl max-w-lg w-full overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
              <h3 className="text-lg font-bold text-slate-900">Thêm Hồ Sơ Tài Xế Mới</h3>
              <button
                type="button"
                onClick={() => setCreateModalOpen(false)}
                className="text-slate-400 hover:text-slate-600"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleCreateShipper} className="p-6 space-y-4 text-sm">
              {modalError && (
                <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs font-medium">
                  {modalError}
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">
                    Tên đăng nhập *
                  </label>
                  <input
                    type="text"
                    value={newUsername}
                    onChange={(e) => setNewUsername(e.target.value)}
                    placeholder="VD: shipper05"
                    className="w-full px-3.5 py-2 rounded-xl border border-slate-300 focus:border-blue-500 outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">
                    Mật khẩu khởi tạo *
                  </label>
                  <input
                    type="password"
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    placeholder="Nhập mật khẩu"
                    className="w-full px-3.5 py-2 rounded-xl border border-slate-300 focus:border-blue-500 outline-none"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">
                    Họ và tên tài xế *
                  </label>
                  <input
                    type="text"
                    value={newFullName}
                    onChange={(e) => setNewFullName(e.target.value)}
                    placeholder="VD: Lê Minh Tuấn"
                    className="w-full px-3.5 py-2 rounded-xl border border-slate-300 focus:border-blue-500 outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">
                    Số điện thoại *
                  </label>
                  <input
                    type="text"
                    value={newPhone}
                    onChange={(e) => setNewPhone(e.target.value)}
                    placeholder="VD: 0909123456"
                    className="w-full px-3.5 py-2 rounded-xl border border-slate-300 focus:border-blue-500 outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">Email</label>
                <input
                  type="email"
                  value={newEmail}
                  onChange={(e) => setNewEmail(e.target.value)}
                  placeholder="shipper@delivery.com"
                  className="w-full px-3.5 py-2 rounded-xl border border-slate-300 focus:border-blue-500 outline-none"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">
                    Loại phương tiện
                  </label>
                  <input
                    type="text"
                    value={newVehicleType}
                    onChange={(e) => setNewVehicleType(e.target.value)}
                    placeholder="Xe máy"
                    className="w-full px-3.5 py-2 rounded-xl border border-slate-300 focus:border-blue-500 outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">
                    Biển số xe *
                  </label>
                  <input
                    type="text"
                    value={newLicensePlate}
                    onChange={(e) => setNewLicensePlate(e.target.value)}
                    placeholder="59-P1 678.90"
                    className="w-full px-3.5 py-2 rounded-xl border border-slate-300 focus:border-blue-500 outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">
                    Số đơn tối đa
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={20}
                    value={newMaxOrders}
                    onChange={(e) => setNewMaxOrders(Number(e.target.value))}
                    className="w-full px-3.5 py-2 rounded-xl border border-slate-300 focus:border-blue-500 outline-none"
                  />
                </div>
              </div>

              <div className="pt-3 flex justify-end gap-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setCreateModalOpen(false)}
                  className="px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-medium"
                >
                  Hủy
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="inline-flex items-center gap-2 px-5 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-semibold disabled:opacity-50"
                >
                  <Save className="w-4 h-4" />
                  <span>{saving ? 'Đang tạo...' : 'Tạo tài xế'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL CẬP NHẬT HỒ SƠ TÀI XẾ */}
      {editingShipper && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-xl max-w-lg w-full overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
              <div>
                <h3 className="text-lg font-bold text-slate-900">Chỉnh Sửa Thông Tin Tài Xế</h3>
                <p className="text-xs text-slate-500">
                  Tài khoản: @{editingShipper.username} (#{editingShipper.id})
                </p>
              </div>
              <button
                type="button"
                onClick={() => setEditingShipper(null)}
                className="text-slate-400 hover:text-slate-600"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleUpdateShipper} className="p-6 space-y-4 text-sm">
              {modalError && (
                <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs font-medium">
                  {modalError}
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">
                    Họ và tên *
                  </label>
                  <input
                    type="text"
                    value={editFullName}
                    onChange={(e) => setEditFullName(e.target.value)}
                    className="w-full px-3.5 py-2 rounded-xl border border-slate-300 focus:border-blue-500 outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">
                    Số điện thoại *
                  </label>
                  <input
                    type="text"
                    value={editPhone}
                    onChange={(e) => setEditPhone(e.target.value)}
                    className="w-full px-3.5 py-2 rounded-xl border border-slate-300 focus:border-blue-500 outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">Email</label>
                <input
                  type="email"
                  value={editEmail}
                  onChange={(e) => setEditEmail(e.target.value)}
                  className="w-full px-3.5 py-2 rounded-xl border border-slate-300 focus:border-blue-500 outline-none"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">
                    Loại phương tiện
                  </label>
                  <input
                    type="text"
                    value={editVehicleType}
                    onChange={(e) => setEditVehicleType(e.target.value)}
                    className="w-full px-3.5 py-2 rounded-xl border border-slate-300 focus:border-blue-500 outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">
                    Biển số xe *
                  </label>
                  <input
                    type="text"
                    value={editLicensePlate}
                    onChange={(e) => setEditLicensePlate(e.target.value)}
                    className="w-full px-3.5 py-2 rounded-xl border border-slate-300 focus:border-blue-500 outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">
                    Số đơn tối đa
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={20}
                    value={editMaxOrders}
                    onChange={(e) => setEditMaxOrders(Number(e.target.value))}
                    className="w-full px-3.5 py-2 rounded-xl border border-slate-300 focus:border-blue-500 outline-none"
                  />
                </div>
              </div>

              <div className="pt-3 flex justify-end gap-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setEditingShipper(null)}
                  className="px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-medium"
                >
                  Hủy
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="inline-flex items-center gap-2 px-5 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-semibold disabled:opacity-50"
                >
                  <Save className="w-4 h-4" />
                  <span>{saving ? 'Đang lưu...' : 'Lưu thay đổi'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
