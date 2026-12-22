export interface ApiResponse<T> {
  success: boolean;
  message: string;
  data: T;
  error?: string;
}

export interface PagedResult<T> {
  items: T[];
  totalCount: number;
  pageIndex: number;
  pageSize: number;
  totalPages: number;
}


export interface LoginRequestDto {
  username: string;
  password?: string;
}

export interface AuthResponseDto {
  userId: number;
  username: string;
  fullName: string;
  email?: string;
  role: string;
  token: string;
}

//  PHÂN HỆ NHÂN VIÊN GIAO HÀNG (SHIPPER DTOs)
export interface ShipperResponseDto {
  id: number; // Chính là ShipperId (Khóa chính bảng ShipperProfiles)
  userId: number; // Khóa ngoại liên kết bảng Users.Id
  username?: string;
  fullName?: string;
  phoneNumber?: string;
  email?: string;
  avatarUrl?: string;
  vehicleType?: string;
  licensePlate?: string;
  isOnline: boolean;
  isAvailable: boolean;
  currentLatitude?: number;
  currentLongitude?: number;
  lastLocationUpdate?: string;
  maxActiveOrders: number;
  currentActiveOrders: number;
  rating: number;
}

export interface UpdateShipperStatusDto {
  isOnline: boolean;
  isAvailable: boolean;
}

//  PHÂN HỆ ĐƠN HÀNG (ORDER DTOs)
export type OrderStatus = 'Pending' | 'Offered' | 'Assigned' | 'Accepted' | 'PickingUp' | 'InTransit' | 'Delivered' | 'Failed' | 'Returned' | 'Cancelled';

export interface OrderLogDto {
  id: number;
  status: string;
  updatedByUserId: number;
  updatedByUserName?: string;
  timestamp: string;
  notes?: string;
  proofImageUrl?: string;
  currentLat?: number;
  currentLng?: number;
}

export interface OrderResponseDto {
  id: number;
  orderCode: string;
  customerId: number;
  customerName?: string;
  shipperId?: number;
  shipperName?: string;
  shipperPhone?: string;
  senderName: string;
  senderPhone: string;
  pickupAddress: string;
  pickupLat: number;
  pickupLng: number;
  receiverName: string;
  receiverPhone: string;
  deliveryAddress: string;
  deliveryLat: number;
  deliveryLng: number;
  packageName: string;
  weightKg: number;
  codAmount: number;
  shippingFee: number;
  status: OrderStatus;
  estimatedDistanceKm?: number;
  estimatedEtaMinutes?: number;
  deliverySequenceOrder?: number;   // Thứ tự giao hàng từ thuật toán Greedy (1, 2, 3...)
  createdAt: string;
  assignedAt?: string;
  pickedUpAt?: string;
  deliveredAt?: string;
  orderLogs: OrderLogDto[];
}

export interface UpdateOrderStatusDto {
  status: OrderStatus;
  updatedByUserId: number;
  shipperId?: number;
  notes?: string;
  proofImageUrl?: string;
  currentLat?: number;
  currentLng?: number;
}

export interface OrderReviewDto {
  id: number;
  orderId: number;
  customerId: number;
  shipperId: number;
  rating: number;
  comment?: string | null;
  createdAt: string;
}


// PHÂN HỆ THUẬT TOÁN GREEDY & ĐỊNH VỊ GPS (ALGORITHM & TRACKING DTOs)
export interface OptimizedRouteStopDto {
  sequenceOrder: number; // Thứ tự giao: 1, 2, 3...
  orderId: number;
  orderCode: string;
  status: string;
  receiverName: string;
  receiverPhone: string;
  deliveryAddress: string;
  deliveryLat: number;
  deliveryLng: number;
  packageName: string;
  codAmount: number;
  distanceFromPreviousKm: number;
  durationFromPreviousMinutes: number;
  cumulativeDistanceKm: number;
  cumulativeDurationMinutes: number;
}

export interface OptimizeRouteResultDto {
  routeOptimizationId: number;
  shipperId: number;
  shipperName?: string;
  licensePlate?: string;
  startLatitude: number;
  startLongitude: number;
  totalOrders: number;
  totalDistanceKm: number;
  totalDurationMinutes: number;
  distanceCalculationMethod?: string;
  polylineOverview?: string;
  optimizedAt: string;
  orderedStops: OptimizedRouteStopDto[];
}

export interface GpsLocationDto {
  shipperId: number;
  latitude: number;
  longitude: number;
  speed?: number;
  heading?: number;
  timestamp?: string;
}