import React, { useEffect, useState, useRef } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import * as signalR from '@microsoft/signalr';
import { shipperService } from '../services/shipperService';
import type { GpsLocation, OptimizeRouteResult, ShipperResponse } from '../types';
import { Radio, Navigation, Truck, Route, Play, Square, X } from 'lucide-react';

// Tâm bản đồ mặc định: TP. Hồ Chí Minh
const DEFAULT_CENTER: [number, number] = [10.7769, 106.7009];

// Tạo custom DivIcon cho Marker Shipper (hiển thị tên + chấm trạng thái + icon xe)
const createShipperIcon = (shipper: ShipperResponse, isSelected: boolean) => {
  const statusColor = shipper.isOnline ? '#10b981' : '#94a3b8';
  const ringColor = isSelected ? '#2563eb' : '#0f172a';
  const name = shipper.fullName || `Shipper #${shipper.id}`;

  return L.divIcon({
    className: 'custom-shipper-marker',
    html: `
      <div style="display:flex;flex-direction:column;align-items:center;transform:translate(-50%,-100%);pointer-events:auto;">
        <div style="background:${ringColor};color:#ffffff;padding:3px 8px;border-radius:6px;font-size:11px;font-weight:700;white-space:nowrap;box-shadow:0 2px 6px rgba(0,0,0,0.28);margin-bottom:4px;border:1.5px solid #ffffff;">
          ${name}
        </div>
        <div style="width:32px;height:32px;border-radius:9999px;background:${statusColor};border:3px solid #ffffff;box-shadow:0 3px 10px rgba(0,0,0,0.3);display:flex;align-items:center;justify-content:center;font-size:15px;">
          🛵
        </div>
      </div>
    `,
    iconSize: [0, 0],
    iconAnchor: [0, 0],
  });
};

// Tạo custom DivIcon cho từng điểm dừng trong lộ trình Greedy (đánh số 1, 2, 3...)
const createStopIcon = (sequenceOrder: number) =>
  L.divIcon({
    className: 'custom-stop-marker',
    html: `
      <div style="transform:translate(-50%,-50%);width:28px;height:28px;border-radius:9999px;background:#2563eb;color:#ffffff;border:3px solid #ffffff;box-shadow:0 2px 8px rgba(37,99,235,0.45);display:flex;align-items:center;justify-content:center;font-weight:800;font-size:12px;">
        ${sequenceOrder}
      </div>
    `,
    iconSize: [0, 0],
    iconAnchor: [0, 0],
  });

export const LiveTrackingPage: React.FC = () => {
  const [shippers, setShippers] = useState<ShipperResponse[]>([]);
  const [selectedShipper, setSelectedShipper] = useState<ShipperResponse | null>(null);
  const [hubStatus, setHubStatus] = useState<'Disconnected' | 'Connecting' | 'Connected'>(
    'Disconnected'
  );
  const [lastGpsEvent, setLastGpsEvent] = useState<GpsLocation | null>(null);

  // State hiển thị lộ trình tối ưu Greedy trên bản đồ
  const [optimizedRoute, setOptimizedRoute] = useState<OptimizeRouteResult | null>(null);
  const [optimizing, setOptimizing] = useState<boolean>(false);

  // State Bộ giả lập GPS trực tiếp (giúp test di chuyển Marker ngay trên Web Admin)
  const [isSimulating, setIsSimulating] = useState<boolean>(false);
  const hubConnectionRef = useRef<signalR.HubConnection | null>(null);
  const simIntervalRef = useRef<number | null>(null);

  // Refs quản lý bản đồ Leaflet + Marker Shipper + Layer lộ trình Greedy
  const mapContainerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const shipperMarkersRef = useRef<Map<number, L.Marker>>(new Map());
  const routeLayerRef = useRef<L.LayerGroup | null>(null);

  // 1. Khởi tạo bản đồ Leaflet + OpenStreetMap (Miễn phí 100%, không cần API Key)
  useEffect(() => {
    if (!mapContainerRef.current || mapRef.current) return;

    const map = L.map(mapContainerRef.current, {
      center: DEFAULT_CENTER,
      zoom: 13,
      zoomControl: true,
    });

    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; OpenStreetMap contributors',
      maxZoom: 19,
    }).addTo(map);

    routeLayerRef.current = L.layerGroup().addTo(map);
    mapRef.current = map;

    return () => {
      map.remove();
      mapRef.current = null;
      shipperMarkersRef.current.clear();
      routeLayerRef.current = null;
    };
  }, []);

  // 2. Lấy danh sách Shipper & tọa độ ban đầu khi mở trang
  const fetchInitialShippers = async () => {
    try {
      const res = await shipperService.getShippers({ pageIndex: 1, pageSize: 100 });
      if (res.success) {
        setShippers(res.data.items);
      }
    } catch (error) {
      console.error('Lỗi tải danh sách Shipper:', error);
    }
  };

  // 3. KẾT NỐI SIGNALR TỚI BACKEND TRACKINGHUB (/hubs/tracking)
  useEffect(() => {
    fetchInitialShippers();

    const hubUrl =
      import.meta.env.VITE_SIGNALR_HUB_URL || 'http://localhost:5122/hubs/tracking';

    const connection = new signalR.HubConnectionBuilder()
      .withUrl(hubUrl, {
        accessTokenFactory: () => localStorage.getItem('delivery_admin_token') || '',
      })
      .withAutomaticReconnect()
      .configureLogging(signalR.LogLevel.Information)
      .build();

    hubConnectionRef.current = connection;
    setHubStatus('Connecting');

    connection
      .start()
      .then(async () => {
        setHubStatus('Connected');
        await connection.invoke('JoinAdminGroup');
      })
      .catch((err) => {
        console.error('Kết nối SignalR TrackingHub thất bại:', err);
        setHubStatus('Disconnected');
      });

    // LẮNG NGHE SỰ KIỆN REALTIME: Khi Shipper gửi tọa độ GPS mới
    connection.on('ReceiveGpsLocation', (location: GpsLocation) => {
      setLastGpsEvent(location);

      setShippers((prevShippers) =>
        prevShippers.map((s) =>
          s.id === location.shipperId
            ? {
                ...s,
                currentLatitude: location.latitude,
                currentLongitude: location.longitude,
                lastLocationUpdate: location.timestamp,
                isOnline: true,
              }
            : s
        )
      );

      setSelectedShipper((prevSelected) =>
        prevSelected && prevSelected.id === location.shipperId
          ? {
              ...prevSelected,
              currentLatitude: location.latitude,
              currentLongitude: location.longitude,
            }
          : prevSelected
      );
    });

    return () => {
      if (simIntervalRef.current) window.clearInterval(simIntervalRef.current);
      connection.stop();
    };
  }, []);

  // 4. Đồng bộ Marker của các Shipper lên bản đồ Leaflet mỗi khi tọa độ thay đổi
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    const activeIds = new Set<number>();

    shippers
      .filter((s) => s.currentLatitude != null && s.currentLongitude != null)
      .forEach((shipper) => {
        activeIds.add(shipper.id);
        const latLng: [number, number] = [shipper.currentLatitude!, shipper.currentLongitude!];
        const isSelected = selectedShipper?.id === shipper.id;
        const existingMarker = shipperMarkersRef.current.get(shipper.id);

        if (existingMarker) {
          existingMarker.setLatLng(latLng);
          existingMarker.setIcon(createShipperIcon(shipper, isSelected));
        } else {
          const marker = L.marker(latLng, {
            icon: createShipperIcon(shipper, isSelected),
          }).addTo(map);

          marker.on('click', () => {
            setSelectedShipper(shipper);
            map.panTo(latLng, { animate: true });
          });

          shipperMarkersRef.current.set(shipper.id, marker);
        }
      });

    // Xóa marker của shipper không còn trong danh sách
    shipperMarkersRef.current.forEach((marker, id) => {
      if (!activeIds.has(id)) {
        marker.remove();
        shipperMarkersRef.current.delete(id);
      }
    });
  }, [shippers, selectedShipper?.id]);

  // Di chuyển tâm bản đồ khi Admin chọn 1 Shipper từ danh sách bên phải
  const handleSelectShipper = (shipper: ShipperResponse) => {
    setSelectedShipper(shipper);
    if (mapRef.current && shipper.currentLatitude != null && shipper.currentLongitude != null) {
      mapRef.current.flyTo([shipper.currentLatitude, shipper.currentLongitude], 14, {
        duration: 0.6,
      });
    }
  };

  // 5. Vẽ lộ trình tối ưu Greedy (Polyline + các điểm dừng 1 -> 2 -> 3) lên Leaflet
  useEffect(() => {
    const map = mapRef.current;
    const layerGroup = routeLayerRef.current;
    if (!map || !layerGroup) return;

    layerGroup.clearLayers();

    if (!optimizedRoute || optimizedRoute.orderedStops.length === 0) return;

    const points: [number, number][] = [
      [optimizedRoute.startLatitude, optimizedRoute.startLongitude],
      ...optimizedRoute.orderedStops.map(
        (stop): [number, number] => [stop.deliveryLat, stop.deliveryLng]
      ),
    ];

    // Vẽ đường nối lộ trình Greedy
    const polyline = L.polyline(points, {
      color: '#2563EB',
      weight: 4,
      opacity: 0.9,
      dashArray: '8, 6',
    });
    polyline.addTo(layerGroup);

    // Vẽ Marker đánh số thứ tự điểm dừng 1, 2, 3...
    optimizedRoute.orderedStops.forEach((stop) => {
      const stopMarker = L.marker([stop.deliveryLat, stop.deliveryLng], {
        icon: createStopIcon(stop.sequenceOrder),
      });
      stopMarker.bindPopup(`
        <div style="font-size:12px;line-height:1.4;">
          <strong>Điểm giao #${stop.sequenceOrder} (${stop.orderCode})</strong><br/>
          👤 ${stop.receiverName}<br/>
          📍 ${stop.deliveryAddress}<br/>
          🚗 +${stop.distanceFromPreviousKm} km (~${stop.durationFromPreviousMinutes} phút)
        </div>
      `);
      stopMarker.addTo(layerGroup);
    });

    // Tự động thu phóng bản đồ để thấy trọn vẹn cả tuyến đường
    map.fitBounds(polyline.getBounds(), { padding: [50, 50] });
  }, [optimizedRoute]);

  // 6. Hàm gọi Thuật toán Greedy tối ưu thứ tự giao hàng cho Shipper đang chọn
  const handleOptimizeGreedyRoute = async (shipperId: number) => {
    try {
      setOptimizing(true);
      const res = await shipperService.optimizeRoute(shipperId);
      if (res.success) {
        setOptimizedRoute(res.data);
      }
    } catch (error: any) {
      alert(error?.response?.data?.message || 'Không thể tối ưu lộ trình cho Shipper này!');
    } finally {
      setOptimizing(false);
    }
  };

  // 7. Hàm bật/tắt Bộ mô phỏng bắn tọa độ GPS qua SignalR (tiện lợi khi Demo bảo vệ đồ án)
  const toggleGpsSimulation = () => {
    if (isSimulating) {
      if (simIntervalRef.current) window.clearInterval(simIntervalRef.current);
      setIsSimulating(false);
      return;
    }

    const targetShipper = selectedShipper || shippers[0];
    if (!targetShipper) {
      alert('Chưa có Shipper nào để mô phỏng di chuyển!');
      return;
    }

    let currentLat = targetShipper.currentLatitude || DEFAULT_CENTER[0];
    let currentLng = targetShipper.currentLongitude || DEFAULT_CENTER[1];

    setIsSimulating(true);
    simIntervalRef.current = window.setInterval(async () => {
      // Giả lập xe di chuyển một đoạn nhỏ mỗi 2.5 giây
      currentLat += (Math.random() - 0.35) * 0.0015;
      currentLng += (Math.random() - 0.35) * 0.0015;

      if (hubConnectionRef.current?.state === signalR.HubConnectionState.Connected) {
        await hubConnectionRef.current.invoke('SendGpsLocation', {
          shipperId: targetShipper.id,
          latitude: Number(currentLat.toFixed(6)),
          longitude: Number(currentLng.toFixed(6)),
          speed: 32.5,
          heading: 90,
          timestamp: new Date().toISOString(),
        });
      }
    }, 2500);
  };

  return (
    <div className="space-y-6">
      {/* Thanh tiêu đề & Trạng thái kết nối SignalR */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">
            Bản Đồ Giám Sát Thời Gian Thực 
          </h1>
        
        </div>

        <div className="flex items-center gap-3">
          {/* Nút bật/tắt giả lập GPS ngay trên Web để test SignalR */}
          <button
            onClick={toggleGpsSimulation}
            className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold shadow-sm transition ${
              isSimulating
                ? 'bg-red-600 text-white animate-pulse'
                : 'bg-indigo-600 hover:bg-indigo-700 text-white'
            }`}
          >
            {isSimulating ? (
              <>
                <Square className="w-3.5 h-3.5" />
                <span>Dừng Giả Lập GPS</span>
              </>
            ) : (
              <>
                <Play className="w-3.5 h-3.5" />
                <span>Mô Phỏng Xe Di Chuyển (SignalR Test)</span>
              </>
            )}
          </button>

          {/* Huy hiệu trạng thái SignalR */}
          <div
            className={`flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-semibold border ${
              hubStatus === 'Connected'
                ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                : 'bg-amber-50 text-amber-700 border-amber-200'
            }`}
          >
            <Radio className="w-4 h-4 animate-pulse" />
            <span>SignalR Hub: {hubStatus}</span>
          </div>
        </div>
      </div>

      {/* Thanh hiển thị gói tin GPS vừa nhận được */}
      {lastGpsEvent && (
        <div className="p-3 px-4 rounded-xl bg-blue-50 border border-blue-200 text-xs text-blue-800 flex items-center justify-between">
          <span>
            📡 <strong>Tín hiệu GPS mới nhất từ TrackingHub:</strong> Shipper ID #{lastGpsEvent.shipperId} vừa di chuyển tới ({lastGpsEvent.latitude.toFixed(5)}, {lastGpsEvent.longitude.toFixed(5)}) • Tốc độ: {lastGpsEvent.speed ?? 30} km/h
          </span>
          <span className="text-blue-600 font-semibold">
            {new Date(lastGpsEvent.timestamp).toLocaleTimeString('vi-VN')}
          </span>
        </div>
      )}

      {/* BỐ CỤC CHÍNH: BẢN ĐỒ LEAFLET OPENSTREETMAP (3/4) + DANH SÁCH SHIPPER & LỘ TRÌNH GREEDY (1/4) */}
      <div className="grid grid-cols-1 lg:grid-cols-4 gap-6">
        {/* CỘT TRÁI (3/4): BẢN ĐỒ LEAFLET + PANEL THÔNG TIN SHIPPER */}
        <div className="lg:col-span-3 bg-white p-3 rounded-2xl border border-slate-200 shadow-sm relative">
          <div
            ref={mapContainerRef}
            className="w-full h-[620px] rounded-xl overflow-hidden z-0"
          />

          {/* THẺ THÔNG TIN SHIPPER ĐANG CHỌN (Nổi ở góc dưới trái bản đồ) */}
          {selectedShipper && (
            <div className="absolute bottom-6 left-6 z-[1000] bg-white/95 backdrop-blur-sm border border-slate-200 shadow-xl rounded-2xl p-4 w-[280px] space-y-2.5 text-slate-800">
              <div className="flex items-start justify-between gap-2 border-b border-slate-100 pb-2">
                <div className="flex items-center gap-2">
                  <Truck className="w-5 h-5 text-blue-600 shrink-0" />
                  <div>
                    <div className="font-bold text-sm">{selectedShipper.fullName}</div>
                    <div className="text-xs text-slate-500">
                      Biển số: <strong>{selectedShipper.licensePlate}</strong> (
                      {selectedShipper.vehicleType})
                    </div>
                  </div>
                </div>
                <button
                  onClick={() => setSelectedShipper(null)}
                  className="text-slate-400 hover:text-slate-600 p-0.5"
                  title="Đóng"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="text-xs space-y-1">
                <div>
                  📦 <strong>Số đơn đang giao:</strong>{' '}
                  <span className="font-bold text-blue-600">
                    {selectedShipper.currentActiveOrders} / {selectedShipper.maxActiveOrders} đơn
                  </span>
                </div>
                <div>
                  📞 <strong>SĐT:</strong> {selectedShipper.phoneNumber}
                </div>
                {selectedShipper.currentLatitude != null &&
                  selectedShipper.currentLongitude != null && (
                    <div>
                      📍 <strong>Tọa độ:</strong>{' '}
                      {selectedShipper.currentLatitude.toFixed(5)},{' '}
                      {selectedShipper.currentLongitude.toFixed(5)}
                    </div>
                  )}
              </div>

              <button
                onClick={() => handleOptimizeGreedyRoute(selectedShipper.id)}
                disabled={optimizing}
                className="w-full mt-1 py-2 px-3 bg-blue-600 hover:bg-blue-700 disabled:opacity-60 text-white rounded-xl text-xs font-semibold flex items-center justify-center gap-1.5 transition"
              >
                <Route className="w-3.5 h-3.5" />
                <span>
                  {optimizing ? 'Đang tính Greedy...' : 'Xem Lộ Trình Tối Ưu (Greedy)'}
                </span>
              </button>
            </div>
          )}
        </div>

        {/* CỘT PHẢI (1/4): DANH SÁCH SHIPPER & KẾT QUẢ THỨ TỰ GIAO HÀNG GREEDY */}
        <div className="space-y-4">
          <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-sm">
            <h3 className="font-bold text-slate-800 text-sm mb-3 flex items-center gap-2">
              <Navigation className="w-4 h-4 text-blue-600" />
              <span>Danh Sách Shipper Trên Bản Đồ</span>
            </h3>
            <div className="space-y-2 max-h-[260px] overflow-y-auto">
              {shippers.map((s) => (
                <button
                  key={s.id}
                  onClick={() => handleSelectShipper(s)}
                  className={`w-full text-left p-3 rounded-xl border transition ${
                    selectedShipper?.id === s.id
                      ? 'border-blue-600 bg-blue-50/60'
                      : 'border-slate-100 hover:bg-slate-50'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-xs text-slate-800">{s.fullName}</span>
                    <span
                      className={`w-2 h-2 rounded-full ${
                        s.isOnline ? 'bg-emerald-500' : 'bg-slate-300'
                      }`}
                    />
                  </div>
                  <div className="text-xs text-slate-500 mt-0.5">
                    {s.licensePlate} • Đang giao: <strong>{s.currentActiveOrders}</strong> đơn
                  </div>
                </button>
              ))}
            </div>
          </div>

          {/* KẾT QUẢ THUẬT TOÁN GREEDY ROUTING */}
          {optimizedRoute && (
            <div className="bg-white p-4 rounded-2xl border border-blue-200 shadow-sm space-y-3">
              <div className="border-b border-slate-100 pb-2">
                <div className="text-xs font-bold text-blue-600 uppercase">
                  Lộ trình Greedy: {optimizedRoute.shipperName}
                </div>
                <div className="text-xs text-slate-500 mt-0.5">
                  Tổng: <strong>{optimizedRoute.totalDistanceKm} km</strong> •{' '}
                  <strong>{optimizedRoute.totalDurationMinutes} phút</strong>
                </div>
              </div>

              <div className="space-y-2 max-h-[260px] overflow-y-auto">
                {optimizedRoute.orderedStops.map((stop) => (
                  <div
                    key={stop.orderId}
                    className="p-2.5 rounded-xl bg-slate-50 border border-slate-200 text-xs"
                  >
                    <div className="font-bold text-slate-800">
                      Điểm #{stop.sequenceOrder}: {stop.orderCode}
                    </div>
                    <div className="text-slate-600 truncate">{stop.deliveryAddress}</div>
                    <div className="text-blue-600 font-medium mt-1">
                      +{stop.distanceFromPreviousKm} km (~{stop.durationFromPreviousMinutes} phút)
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
