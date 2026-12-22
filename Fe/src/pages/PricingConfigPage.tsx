import React, { useEffect, useState } from 'react';
import axios from 'axios';
import {
  BadgeDollarSign,
  Calculator,
  CheckCircle2,
  Clock,
  AlertCircle,
  RefreshCw,
  RotateCcw,
  Route,
  Save,
  ShieldAlert,
} from 'lucide-react';
import { pricingService } from '../services/pricingService';
import type { DeliveryPricingConfig } from '../types';

const SAMPLE_DISTANCES_KM = [1, 3, 5, 10, 15, 20];
const MAX_BASE_FEE = 10_000_000;
const MAX_PRICE_PER_KM = 1_000_000;

const formatVnd = (amount: number): string =>
  `${Math.round(amount).toLocaleString('vi-VN')} đ`;

const formatDateTime = (iso?: string | null): string => {
  if (!iso) return 'Chưa có';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return 'Không xác định';
  return date.toLocaleString('vi-VN', {
    hour12: false,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  });
};

export const PricingConfigPage: React.FC = () => {
  const [activeConfig, setActiveConfig] = useState<DeliveryPricingConfig | null>(null);
  const [baseFeeInput, setBaseFeeInput] = useState<string>('');
  const [pricePerKmInput, setPricePerKmInput] = useState<string>('');
  const [previewDistanceKm, setPreviewDistanceKm] = useState<number>(5);

  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [isSaving, setIsSaving] = useState<boolean>(false);
  const [isMissingConfig, setIsMissingConfig] = useState<boolean>(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  const fetchActiveConfig = async () => {
    setIsLoading(true);
    setErrorMessage(null);
    setIsMissingConfig(false);

    try {
      const res = await pricingService.getActiveConfig();
      if (res.success && res.data) {
        setActiveConfig(res.data);
        setBaseFeeInput(String(res.data.baseFee));
        setPricePerKmInput(String(res.data.pricePerKm));
      } else {
        setErrorMessage(res.message || 'Không thể tải cấu hình phí giao hàng.');
      }
    } catch (err) {
      if (axios.isAxiosError(err)) {
        if (err.response?.status === 404) {
          setActiveConfig(null);
          setIsMissingConfig(true);
          setBaseFeeInput('15000');
          setPricePerKmInput('5000');
        } else {
          setErrorMessage(
            err.response?.data?.message ||
              'Có lỗi xảy ra khi tải cấu hình phí giao hàng.'
          );
        }
      } else {
        setErrorMessage('Không thể kết nối đến máy chủ.');
      }
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchActiveConfig();
  }, []);

  const parsedBaseFee = Number(baseFeeInput);
  const parsedPricePerKm = Number(pricePerKmInput);
  const isFormNumbersValid =
    baseFeeInput.trim() !== '' &&
    pricePerKmInput.trim() !== '' &&
    !Number.isNaN(parsedBaseFee) &&
    !Number.isNaN(parsedPricePerKm) &&
    parsedBaseFee >= 0 &&
    parsedBaseFee <= MAX_BASE_FEE &&
    parsedPricePerKm >= 0 &&
    parsedPricePerKm <= MAX_PRICE_PER_KM;

  const hasChanges =
    !activeConfig ||
    parsedBaseFee !== activeConfig.baseFee ||
    parsedPricePerKm !== activeConfig.pricePerKm;

  const calculateFee = (baseFee: number, pricePerKm: number, km: number): number =>
    Math.round(baseFee + Math.round(km * 100) / 100 * pricePerKm);

  const handleReset = () => {
    if (activeConfig) {
      setBaseFeeInput(String(activeConfig.baseFee));
      setPricePerKmInput(String(activeConfig.pricePerKm));
    }
    setErrorMessage(null);
    setSuccessMessage(null);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);
    setSuccessMessage(null);

    if (baseFeeInput.trim() === '' || Number.isNaN(parsedBaseFee)) {
      setErrorMessage('Vui lòng nhập phí cơ bản hợp lệ.');
      return;
    }
    if (parsedBaseFee < 0 || parsedBaseFee > MAX_BASE_FEE) {
      setErrorMessage(`Phí cơ bản phải nằm trong khoảng từ 0 đến ${formatVnd(MAX_BASE_FEE)}.`);
      return;
    }
    if (pricePerKmInput.trim() === '' || Number.isNaN(parsedPricePerKm)) {
      setErrorMessage('Vui lòng nhập đơn giá mỗi km hợp lệ.');
      return;
    }
    if (parsedPricePerKm < 0 || parsedPricePerKm > MAX_PRICE_PER_KM) {
      setErrorMessage(`Đơn giá mỗi km phải nằm trong khoảng từ 0 đến ${formatVnd(MAX_PRICE_PER_KM)}.`);
      return;
    }

    setIsSaving(true);
    try {
      const res = await pricingService.updatePricingConfig({
        baseFee: parsedBaseFee,
        pricePerKm: parsedPricePerKm,
      });

      if (res.success && res.data) {
        setActiveConfig(res.data);
        setBaseFeeInput(String(res.data.baseFee));
        setPricePerKmInput(String(res.data.pricePerKm));
        setIsMissingConfig(false);
        setSuccessMessage(
          res.message || 'Cập nhật cấu hình phí giao hàng thành công!'
        );
      } else {
        setErrorMessage(res.message || 'Cập nhật cấu hình thất bại.');
      }
    } catch (err) {
      if (axios.isAxiosError(err)) {
        if (err.response?.status === 403) {
          setErrorMessage('Bạn không có quyền Admin để cập nhật cấu hình phí giao hàng.');
        } else {
          setErrorMessage(
            err.response?.data?.message ||
              'Có lỗi xảy ra khi lưu cấu hình phí giao hàng.'
          );
        }
      } else {
        setErrorMessage('Không thể kết nối đến máy chủ.');
      }
    } finally {
      setIsSaving(false);
    }
  };

  const displayBaseFee = isFormNumbersValid
    ? parsedBaseFee
    : activeConfig?.baseFee ?? 0;
  const displayPricePerKm = isFormNumbersValid
    ? parsedPricePerKm
    : activeConfig?.pricePerKm ?? 0;

  return (
    <div className="space-y-6">
      {/* HEADER */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">
            Cấu Hình Phí Giao Hàng
          </h1>
        </div>

        <button
          type="button"
          onClick={fetchActiveConfig}
          disabled={isLoading}
          className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-white border border-slate-200 text-slate-700 hover:bg-slate-50 text-sm font-medium shadow-sm transition disabled:opacity-60"
        >
          <RefreshCw className={`w-4 h-4 ${isLoading ? 'animate-spin' : ''}`} />
          <span>Tải lại</span>
        </button>
      </div>

      {/* ALERTS */}
      {isMissingConfig && (
        <div className="flex items-start gap-3 p-4 rounded-2xl bg-amber-50 border border-amber-200 text-amber-800 text-sm">
          <ShieldAlert className="w-5 h-5 shrink-0 mt-0.5 text-amber-600" />
          <div>
            <div className="font-semibold">Chưa có cấu hình phí giao hàng đang hoạt động</div>
            <p className="mt-0.5 text-amber-700">
              Hệ thống chưa tìm thấy bảng giá đang áp dụng. Vui lòng nhập phí cơ bản và đơn giá/km bên dưới rồi bấm lưu để kích hoạt.
            </p>
          </div>
        </div>
      )}

      {errorMessage && (
        <div className="flex items-start gap-3 p-4 rounded-2xl bg-red-50 border border-red-200 text-red-700 text-sm">
          <AlertCircle className="w-5 h-5 shrink-0 mt-0.5 text-red-600" />
          <span>{errorMessage}</span>
        </div>
      )}

      {successMessage && (
        <div className="flex items-start gap-3 p-4 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-sm">
          <CheckCircle2 className="w-5 h-5 shrink-0 mt-0.5 text-emerald-600" />
          <span>{successMessage}</span>
        </div>
      )}

      {/* KPI CARDS */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="bg-white rounded-2xl p-5 border border-slate-200/80 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
              Phí cơ bản hiện tại (BaseFee)
            </span>
            <div className="w-9 h-9 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center">
              <BadgeDollarSign className="w-5 h-5" />
            </div>
          </div>
          <div className="mt-3 text-2xl font-bold text-blue-600">
            {isLoading ? '...' : activeConfig ? formatVnd(activeConfig.baseFee) : 'Chưa thiết lập'}
          </div>
          <div className="mt-1.5 text-xs text-slate-500">
            Phí mở đơn cố định cho mỗi chuyến giao hàng
          </div>
        </div>

        <div className="bg-white rounded-2xl p-5 border border-slate-200/80 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
              Đơn giá mỗi km (PricePerKm)
            </span>
            <div className="w-9 h-9 rounded-xl bg-violet-50 text-violet-600 flex items-center justify-center">
              <Route className="w-5 h-5" />
            </div>
          </div>
          <div className="mt-3 text-2xl font-bold text-violet-600">
            {isLoading
              ? '...'
              : activeConfig
              ? `${formatVnd(activeConfig.pricePerKm)} / km`
              : 'Chưa thiết lập'}
          </div>
          <div className="mt-1.5 text-xs text-slate-500">
            Nhân với quãng đường thực tế tính từ OSRM
          </div>
        </div>

        <div className="bg-white rounded-2xl p-5 border border-slate-200/80 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
              Trạng thái & Cập nhật gần nhất
            </span>
            <div className="w-9 h-9 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center">
              <Clock className="w-5 h-5" />
            </div>
          </div>
          <div className="mt-3 flex items-center gap-2">
            {activeConfig?.isActive ? (
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold bg-emerald-100 text-emerald-700">
                <span className="w-2 h-2 rounded-full bg-emerald-500" />
                Đang áp dụng (#{activeConfig.id})
              </span>
            ) : (
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold bg-slate-100 text-slate-600">
                Chưa kích hoạt
              </span>
            )}
          </div>
          <div className="mt-2 text-xs text-slate-500">
            Cập nhật: {formatDateTime(activeConfig?.updatedAt || activeConfig?.createdAt)}
          </div>
        </div>
      </div>

      {/* MAIN CONTENT: FORM & SIMULATOR */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* LEFT: UPDATE FORM */}
        <div className="lg:col-span-5 bg-white rounded-2xl p-6 border border-slate-200/80 shadow-sm">
          <div className="flex items-center gap-2.5 mb-5">
            <div className="w-9 h-9 rounded-xl bg-blue-600 text-white flex items-center justify-center">
              <BadgeDollarSign className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base font-bold text-slate-900">
                Cập nhật bảng giá mới
              </h2>
              <p className="text-xs text-slate-500">
                Chỉ tài khoản quản trị viên (Admin) mới được phép lưu thay đổi
              </p>
            </div>
          </div>

          <form onSubmit={handleSubmit} className="space-y-5">
            <div>
              <label
                htmlFor="baseFee"
                className="block text-sm font-semibold text-slate-700 mb-1.5"
              >
                Phí cơ bản (VNĐ)
              </label>
              <div className="relative">
                <input
                  id="baseFee"
                  type="number"
                  min={0}
                  max={MAX_BASE_FEE}
                  step={500}
                  value={baseFeeInput}
                  onChange={(e) => {
                    setBaseFeeInput(e.target.value);
                    setSuccessMessage(null);
                  }}
                  placeholder="Ví dụ: 15000"
                  disabled={isLoading || isSaving}
                  className="w-full px-4 py-2.5 pr-16 rounded-xl border border-slate-300 text-slate-900 font-medium focus:outline-none focus:ring-2 focus:ring-blue-500/30 focus:border-blue-500 transition disabled:bg-slate-100"
                />
                <span className="absolute right-4 top-1/2 -translate-y-1/2 text-xs font-semibold text-slate-400">
                  VNĐ
                </span>
              </div>
              <p className="mt-1 text-xs text-slate-500">
                Giá trị hợp lệ: 0 – 10.000.000 đ
              </p>
            </div>

            <div>
              <label
                htmlFor="pricePerKm"
                className="block text-sm font-semibold text-slate-700 mb-1.5"
              >
                Đơn giá mỗi km (VNĐ / km)
              </label>
              <div className="relative">
                <input
                  id="pricePerKm"
                  type="number"
                  min={0}
                  max={MAX_PRICE_PER_KM}
                  step={500}
                  value={pricePerKmInput}
                  onChange={(e) => {
                    setPricePerKmInput(e.target.value);
                    setSuccessMessage(null);
                  }}
                  placeholder="Ví dụ: 5000"
                  disabled={isLoading || isSaving}
                  className="w-full px-4 py-2.5 pr-20 rounded-xl border border-slate-300 text-slate-900 font-medium focus:outline-none focus:ring-2 focus:ring-blue-500/30 focus:border-blue-500 transition disabled:bg-slate-100"
                />
                <span className="absolute right-4 top-1/2 -translate-y-1/2 text-xs font-semibold text-slate-400">
                  VNĐ/km
                </span>
              </div>
              <p className="mt-1 text-xs text-slate-500">
                Giá trị hợp lệ: 0 – 1.000.000 đ/km
              </p>
            </div>

            <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200/80 text-xs text-slate-600 leading-relaxed">
              Khi bấm <strong>Lưu cấu hình mới</strong>, hệ thống sẽ tự động vô hiệu hóa bảng giá cũ và tạo một bản ghi cấu hình mới ở trạng thái <strong>Đang áp dụng</strong>.
            </div>

            <div className="flex items-center gap-3 pt-1">
              <button
                type="submit"
                disabled={isLoading || isSaving || !isFormNumbersValid || !hasChanges}
                className="flex-1 inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-sm font-semibold shadow-sm shadow-blue-600/20 transition disabled:opacity-50 disabled:cursor-not-allowed"
              >
                <Save className="w-4 h-4" />
                <span>{isSaving ? 'Đang lưu...' : 'Lưu cấu hình mới'}</span>
              </button>

              {activeConfig && (
                <button
                  type="button"
                  onClick={handleReset}
                  disabled={isSaving || !hasChanges}
                  className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-sm font-medium transition disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  <RotateCcw className="w-4 h-4" />
                  <span>Hoàn tác</span>
                </button>
              )}
            </div>
          </form>
        </div>

        {/* RIGHT: INTERACTIVE FEE SIMULATOR */}
        <div className="lg:col-span-7 bg-white rounded-2xl p-6 border border-slate-200/80 shadow-sm flex flex-col justify-between gap-6">
          <div>
            <div className="flex items-center gap-2.5 mb-5">
              <div className="w-9 h-9 rounded-xl bg-emerald-600 text-white flex items-center justify-center">
                <Calculator className="w-5 h-5" />
              </div>
              <div>
                <h2 className="text-base font-bold text-slate-900">
                  Mô phỏng & Ước tính cước phí
                </h2>
                <p className="text-xs text-slate-500">
                  Xem trước phí giao hàng khách phải trả theo mức giá bạn đang nhập
                </p>
              </div>
            </div>

            {/* Interactive slider */}
            <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200/80 space-y-3">
              <div className="flex items-center justify-between">
                <label
                  htmlFor="distanceSlider"
                  className="text-sm font-medium text-slate-700"
                >
                  Quãng đường mô phỏng
                </label>
                <span className="px-3 py-1 rounded-lg bg-blue-100 text-blue-700 text-sm font-bold">
                  {previewDistanceKm} km
                </span>
              </div>

              <input
                id="distanceSlider"
                type="range"
                min={0.5}
                max={30}
                step={0.5}
                value={previewDistanceKm}
                onChange={(e) => setPreviewDistanceKm(Number(e.target.value))}
                className="w-full accent-blue-600 cursor-pointer"
              />

              <div className="flex items-center justify-between pt-2 border-t border-slate-200">
                <span className="text-sm text-slate-600">
                  Cước phí ước tính ({previewDistanceKm} km):
                </span>
                <span className="text-xl font-bold text-emerald-600">
                  {formatVnd(
                    calculateFee(displayBaseFee, displayPricePerKm, previewDistanceKm)
                  )}
                </span>
              </div>
            </div>

            {/* Reference Table */}
            <div className="mt-5 overflow-x-auto">
              <table className="w-full text-sm text-left">
                <thead>
                  <tr className="border-b border-slate-200 text-xs uppercase text-slate-500">
                    <th className="py-2.5 px-3 font-semibold">Quãng đường</th>
                    <th className="py-2.5 px-3 font-semibold text-right">
                      Giá hiện tại
                    </th>
                    <th className="py-2.5 px-3 font-semibold text-right">
                      Giá sau cập nhật
                    </th>
                    <th className="py-2.5 px-3 font-semibold text-right">
                      Chênh lệch
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {SAMPLE_DISTANCES_KM.map((km) => {
                    const currentFee = activeConfig
                      ? calculateFee(activeConfig.baseFee, activeConfig.pricePerKm, km)
                      : null;
                    const newFee = calculateFee(displayBaseFee, displayPricePerKm, km);
                    const diff = currentFee !== null ? newFee - currentFee : null;

                    return (
                      <tr key={km} className="hover:bg-slate-50/80 transition">
                        <td className="py-2.5 px-3 font-medium text-slate-700">
                          {km} km
                        </td>
                        <td className="py-2.5 px-3 text-right text-slate-500">
                          {currentFee !== null ? formatVnd(currentFee) : '—'}
                        </td>
                        <td className="py-2.5 px-3 text-right font-semibold text-slate-900">
                          {formatVnd(newFee)}
                        </td>
                        <td className="py-2.5 px-3 text-right text-xs font-semibold">
                          {diff === null ? (
                            <span className="text-slate-400">—</span>
                          ) : diff === 0 ? (
                            <span className="text-slate-400">Không đổi</span>
                          ) : diff > 0 ? (
                            <span className="text-amber-600">+{formatVnd(diff)}</span>
                          ) : (
                            <span className="text-emerald-600">{formatVnd(diff)}</span>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
