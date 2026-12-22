import { signalrService } from './signalrService';
import { OrderResponseDto } from '../types';

export type StopType = 'START' | 'PICKUP' | 'DELIVERY';

export interface RouteStop {
  id: string;
  type: StopType;
  lat: number;
  lng: number;
  title: string;
  subtitle: string;
  sequenceNumber?: number;
}

export interface RouteWaypoint {
  lat: number;
  lng: number;
  label: string;
  phase: 'START' | 'TO_PICKUP' | 'AT_PICKUP' | 'TO_DELIVERY' | 'AT_DELIVERY' | 'COMPLETED';
}

export interface RoutePlan {
  stops: RouteStop[];
  waypoints: RouteWaypoint[];
}

export interface SimulatorState {
  isRunning: boolean;
  isCompleted: boolean;
  currentWaypoint: RouteWaypoint;
  stepIndex: number;
  totalSteps: number;
  sentPacketsCount: number;
  currentHeading: number;
  currentSpeedKmh: number;
}

// Tọa độ xuất phát CỐ ĐỊNH cho Shipper (ĐH Tài nguyên & Môi trường TP.HCM - Tân Bình)
export const FIXED_SHIPPER_START: RouteStop = {
  id: 'start-fixed',
  type: 'START',
  lat: 10.7968,
  lng: 106.6745,
  title: 'Vị trí xuất phát (Cố định)',
  subtitle: '236B Lê Văn Sỹ, Tân Bình, TP.HCM',
};

// Tuyến đường mẫu TP.HCM (dùng khi Shipper chưa nhận đơn hàng nào)
export const DEFAULT_HCM_STOPS: RouteStop[] = [
  FIXED_SHIPPER_START,
  {
    id: 'demo-pickup',
    type: 'PICKUP',
    lat: 10.7932,
    lng: 106.6663,
    title: 'Điểm lấy hàng mẫu',
    subtitle: '236 Lê Văn Sỹ, Phường 1, Tân Bình',
  },
  {
    id: 'demo-delivery-1',
    type: 'DELIVERY',
    lat: 10.7827,
    lng: 106.6959,
    title: 'Điểm giao #1 (Mẫu)',
    subtitle: 'Hồ Con Rùa, Quận 3, TP.HCM',
    sequenceNumber: 1,
  },
  {
    id: 'demo-delivery-2',
    type: 'DELIVERY',
    lat: 10.7725,
    lng: 106.6980,
    title: 'Điểm giao #2 (Mẫu)',
    subtitle: 'Chợ Bến Thành, Quận 1, TP.HCM',
    sequenceNumber: 2,
  },
];

export const DEFAULT_HCM_WAYPOINTS: RouteWaypoint[] = buildWaypointsFromStops(DEFAULT_HCM_STOPS);

/**
 * Nội suy danh sách các điểm mốc (START -> PICKUP -> DELIVERY 1 -> 2 -> 3)
 * thành chuỗi tọa độ chi tiết để xe di chuyển mượt trên bản đồ
 */
export function buildWaypointsFromStops(stops: RouteStop[], subStepsPerSegment: number = 6): RouteWaypoint[] {
  if (!stops || stops.length === 0) {
    return [
      {
        lat: FIXED_SHIPPER_START.lat,
        lng: FIXED_SHIPPER_START.lng,
        label: FIXED_SHIPPER_START.title,
        phase: 'START',
      },
    ];
  }

  const smoothWaypoints: RouteWaypoint[] = [];

  for (let i = 0; i < stops.length - 1; i++) {
    const start = stops[i];
    const end = stops[i + 1];

    for (let s = 0; s < subStepsPerSegment; s++) {
      const ratio = s / subStepsPerSegment;
      const lat = Number((start.lat + (end.lat - start.lat) * ratio).toFixed(6));
      const lng = Number((start.lng + (end.lng - start.lng) * ratio).toFixed(6));

      let phase: RouteWaypoint['phase'] = 'TO_DELIVERY';
      let label = `Đang di chuyển tới: ${end.title}`;

      if (i === 0 && s === 0) {
        phase = 'START';
        label = `Xuất phát tại: ${start.title}`;
      } else if (s === 0 && start.type === 'PICKUP') {
        phase = 'AT_PICKUP';
        label = `📦 Đã đến điểm lấy hàng: ${start.subtitle}`;
      } else if (s === 0 && start.type === 'DELIVERY') {
        phase = 'AT_DELIVERY';
        label = `✅ Đã đến ${start.title}: ${start.subtitle}`;
      } else if (end.type === 'PICKUP') {
        phase = 'TO_PICKUP';
        label = `🛵 Đang đến điểm lấy hàng: ${end.subtitle}`;
      } else {
        phase = 'TO_DELIVERY';
        label = `🚚 Đang đi giao ${end.title}: ${end.subtitle}`;
      }

      smoothWaypoints.push({ lat, lng, label, phase });
    }
  }

  const lastStop = stops[stops.length - 1];
  smoothWaypoints.push({
    lat: lastStop.lat,
    lng: lastStop.lng,
    label: `🎉 Đã hoàn tất giao hàng tại ${lastStop.title}!`,
    phase: 'COMPLETED',
  });

  return smoothWaypoints;
}

class GpsSimulatorService {
  private timer: ReturnType<typeof setInterval> | null = null;
  private waypoints: RouteWaypoint[] = DEFAULT_HCM_WAYPOINTS;
  private stepIndex: number = 0;
  private sentPacketsCount: number = 0;
  private isRunning: boolean = false;
  private isCompleted: boolean = false;
  private currentHeading: number = 0;
  private currentSpeedKmh: number = 35;
  private listeners: Array<(state: SimulatorState) => void> = [];

  /**
   * Xây dựng đầy đủ tuyến đường (Stops + Smooth Waypoints) từ tọa độ CỐ ĐỊNH của Shipper:
   * Điểm xuất phát cố định -> Điểm lấy hàng (gom các đơn cùng kho) -> Giao hàng #1 -> #2 -> #3
   */
  public buildRoutePlanFromOrders(orders: OrderResponseDto[]): RoutePlan {
    if (!orders || orders.length === 0) {
      return {
        stops: DEFAULT_HCM_STOPS,
        waypoints: DEFAULT_HCM_WAYPOINTS,
      };
    }

    const stops: RouteStop[] = [FIXED_SHIPPER_START];

    // 1. Gom các điểm lấy hàng (Pickup) không trùng tọa độ
    const addedPickups = new Set<string>();
    orders.forEach((o, idx) => {
      const key = `${o.pickupLat.toFixed(4)},${o.pickupLng.toFixed(4)}`;
      if (!addedPickups.has(key)) {
        addedPickups.add(key);
        stops.push({
          id: `pickup-${o.id}-${idx}`,
          type: 'PICKUP',
          lat: o.pickupLat,
          lng: o.pickupLng,
          title: `Điểm lấy hàng (${o.senderName})`,
          subtitle: o.pickupAddress,
        });
      }
    });

    // 2. Thêm lần lượt các điểm giao hàng theo đúng thứ tự tối ưu (1 -> 2 -> 3)
    orders.forEach((o, idx) => {
      const seq = o.deliverySequenceOrder || idx + 1;
      stops.push({
        id: `delivery-${o.id}`,
        type: 'DELIVERY',
        lat: o.deliveryLat,
        lng: o.deliveryLng,
        title: `Giao đơn #${seq} (${o.receiverName})`,
        subtitle: o.deliveryAddress,
        sequenceNumber: seq,
      });
    });

    const waypoints = buildWaypointsFromStops(stops, 6);
    return { stops, waypoints };
  }

  /**
   * Tính góc hướng di chuyển (Heading 0 - 360 độ) giữa 2 điểm GPS
   */
  private calculateHeading(
    lat1: number,
    lng1: number,
    lat2: number,
    lng2: number
  ): number {
    const dLng = ((lng2 - lng1) * Math.PI) / 180;
    const radLat1 = (lat1 * Math.PI) / 180;
    const radLat2 = (lat2 * Math.PI) / 180;

    const y = Math.sin(dLng) * Math.cos(radLat2);
    const x =
      Math.cos(radLat1) * Math.sin(radLat2) -
      Math.sin(radLat1) * Math.cos(radLat2) * Math.cos(dLng);
    const brng = (Math.atan2(y, x) * 180) / Math.PI;
    return Math.round((brng + 360) % 360);
  }

  /**
   * Đặt trước lộ trình (khi chưa bấm Bắt đầu đi) để hiển thị xe ở vị trí xuất phát cố định
   */
  public previewRoute(waypoints: RouteWaypoint[]): void {
    if (this.isRunning) return;
    if (waypoints && waypoints.length > 0) {
      this.waypoints = waypoints;
      this.stepIndex = 0;
      this.isCompleted = false;
      this.notifyListeners();
    }
  }

  /**
   * Reset xe về lại vị trí xuất phát cố định
   */
  public reset(waypoints?: RouteWaypoint[]): void {
    this.stop();
    if (waypoints && waypoints.length > 0) {
      this.waypoints = waypoints;
    }
    this.stepIndex = 0;
    this.isCompleted = false;
    this.sentPacketsCount = 0;
    this.notifyListeners();
  }

  /**
   * Bắt đầu di chuyển từ điểm xuất phát cố định -> điểm lấy hàng -> giao hàng
   * Đồng thời bắn tọa độ qua SignalR lên Web Admin mỗi 2 giây/lần
   */
  public async start(
    shipperId: number,
    customWaypoints?: RouteWaypoint[],
    intervalMs: number = 2000
  ): Promise<void> {
    if (this.isRunning) {
      this.stop();
    }

    if (customWaypoints && customWaypoints.length > 0) {
      this.waypoints = customWaypoints;
    }

    // Nếu trước đó đã hoàn thành hết tuyến thì chạy lại từ đầu
    if (this.isCompleted || this.stepIndex >= this.waypoints.length - 1) {
      this.stepIndex = 0;
      this.isCompleted = false;
    }

    this.isRunning = true;
    this.notifyListeners();

    // Đảm bảo kết nối SignalR TrackingHub đã mở
    try {
      await signalrService.connect();
    } catch (err) {
      console.warn('SignalR chưa kết nối được, vẫn tiếp tục mô phỏng trên Mobile:', err);
    }

    // Gửi ngay vị trí hiện tại
    await this.emitCurrentLocation(shipperId);

    // Di chuyển từng chặng cho đến khi hoàn thành điểm giao cuối cùng
    this.timer = setInterval(async () => {
      if (this.stepIndex >= this.waypoints.length - 1) {
        this.isCompleted = true;
        this.stop();
        return;
      }

      const prevPoint = this.waypoints[this.stepIndex];
      this.stepIndex += 1;
      const nextPoint = this.waypoints[this.stepIndex];

      this.currentHeading = this.calculateHeading(
        prevPoint.lat,
        prevPoint.lng,
        nextPoint.lat,
        nextPoint.lng
      );
      this.currentSpeedKmh = Math.round(30 + Math.random() * 12);

      if (this.stepIndex >= this.waypoints.length - 1) {
        this.isCompleted = true;
      }

      await this.emitCurrentLocation(shipperId);

      if (this.isCompleted) {
        this.stop();
      }
    }, intervalMs);
  }

  private async emitCurrentLocation(shipperId: number): Promise<void> {
    const point = this.waypoints[this.stepIndex];

    try {
      await signalrService.sendGpsLocation({
        shipperId,
        latitude: point.lat,
        longitude: point.lng,
        speed: this.currentSpeedKmh,
        heading: this.currentHeading,
        timestamp: new Date().toISOString(),
      });
      this.sentPacketsCount += 1;
    } catch (err) {
      console.warn('Không gửi được gói GPS lên SignalR:', err);
    }

    this.notifyListeners();
  }

  /**
   * Dừng / Tạm dừng mô phỏng di chuyển
   */
  public stop(): void {
    if (this.timer) {
      clearInterval(this.timer);
      this.timer = null;
    }
    this.isRunning = false;
    this.notifyListeners();
  }

  public getState(): SimulatorState {
    return {
      isRunning: this.isRunning,
      isCompleted: this.isCompleted,
      currentWaypoint: this.waypoints[this.stepIndex] || this.waypoints[0],
      stepIndex: this.stepIndex,
      totalSteps: this.waypoints.length,
      sentPacketsCount: this.sentPacketsCount,
      currentHeading: this.currentHeading,
      currentSpeedKmh: this.currentSpeedKmh,
    };
  }

  public subscribe(listener: (state: SimulatorState) => void): () => void {
    this.listeners.push(listener);
    listener(this.getState());
    return () => {
      this.listeners = this.listeners.filter((l) => l !== listener);
    };
  }

  private notifyListeners(): void {
    const state = this.getState();
    this.listeners.forEach((listener) => listener(state));
  }
}

export const gpsSimulatorService = new GpsSimulatorService();
