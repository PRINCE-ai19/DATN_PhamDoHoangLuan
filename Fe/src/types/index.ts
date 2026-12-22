// KIỂU BỌC PHẢN HỒI CHUNG TỪ BACKEND API
export interface ApiResponse<T> {
  success: boolean;
  message: string;
  data: T;
  error?: string;
}

// Khớp với PagedResultDto<T> ở Backend
export interface PagedResult<T> {
  items: T[];
  totalCount: number;
  pageIndex: number;
  pageSize: number;
  totalPages: number;
  hasPreviousPage: boolean;
  hasNextPage: boolean;
}

// KIỂU DỮ LIỆU XÁC THỰC (AUTH)
export interface LoginRequest {
  username: string;
  password: string;
}
export interface AuthResponse {
  userId: number;
  username: string;
  fullName: string;
  email: string;
  role: string;
  token: string;
}

// KIỂU DỮ LIỆU ĐƠN HÀNG (ORDERS)
export type OrderStatus =
  | 'Pending'
  | 'Offered'
  | 'Assigned'
  | 'Accepted'
  | 'PickingUp'
  | 'InTransit'
  | 'Delivered'
  | 'Failed'
  | 'Returned'
  | 'Cancelled';

export interface OrderLog {
  id: number;
  orderId: number;
  status: string;
  updatedByUserId: number;
  timestamp: string;
  notes?: string;
  proofImageUrl?: string;
  currentLat?: number;
  currentLng?: number;
}

export interface OrderResponse {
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
  status: OrderStatus | string;
  estimatedDistanceKm?: number;
  estimatedEtaMinutes?: number;
  deliverySequenceOrder?: number; // Kết quả thứ tự giao từ thuật toán Greedy
  createdAt: string;
  assignedAt?: string;
  pickedUpAt?: string;
  deliveredAt?: string;
  orderLogs: OrderLog[];
}

export interface OrderFilter {
  status?: string;
  customerId?: number;
  shipperId?: number;
  searchTerm?: string;
  pageIndex?: number;
  pageSize?: number;
}

export interface CreateOrderRequest {
  customerId: number;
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
  estimatedDistanceKm?: number;
}

// KIỂU DỮ LIỆU THUẬT TOÁN WEIGHTED SCORING
export interface ScoredShipper {
  shipperId: number;
  fullName: string;
  phoneNumber: string;
  vehicleType: string;
  licensePlate: string;
  currentLatitude: number;
  currentLongitude: number;
  distanceKm: number;
  distanceScore: number;         // Điểm khoảng cách [0-100] (w1 = 0.5)
  currentLoad: number;
  maxActiveOrders: number;
  loadScore: number;             // Điểm tải trọng [0-100] (w2 = 0.3)
  estimatedTimeMinutes: number;
  timeScore: number;             // Điểm thời gian tiếp cận [0-100] (w3 = 0.2)
  totalScore: number;            // Tổng điểm = 0.5*Distance + 0.3*Load + 0.2*Time
  rating?: number;
  isRecommended: boolean;        // Shipper Top 1 được đề xuất
}

export interface SuggestShippersResult {
  orderId: number;
  orderCode: string;
  pickupAddress: string;
  pickupLat: number;
  pickupLng: number;
  totalCandidates: number;
  recommendedShipper?: ScoredShipper | null;
  rankedCandidates: ScoredShipper[];
}

// KIỂU DỮ LIỆU SHIPPER, GREEDY ROUTING & GPS REALTIME
export interface ShipperResponse {
  id: number;
  userId: number;
  username: string;
  fullName: string;
  phoneNumber: string;
  email?: string;
  avatarUrl?: string;
  isActive: boolean;
  createdAt?: string;
  vehicleType: string;
  licensePlate: string;
  isOnline: boolean;
  isAvailable: boolean;
  currentLatitude?: number;
  currentLongitude?: number;
  lastLocationUpdate?: string;
  maxActiveOrders: number;
  currentActiveOrders: number;
  totalDeliveredOrders?: number;
  rating: number;
}

export interface CreateShipperAdminRequest {
  username: string;
  password: string;
  fullName: string;
  phoneNumber: string;
  email?: string;
  vehicleType: string;
  licensePlate: string;
  maxActiveOrders: number;
}

export interface UpdateShipperAdminRequest {
  fullName: string;
  phoneNumber: string;
  email?: string;
  vehicleType: string;
  licensePlate: string;
  maxActiveOrders: number;
}

export interface GpsLocation {
  shipperId: number;
  latitude: number;
  longitude: number;
  speed?: number;
  heading?: number;
  timestamp: string;
}

export interface OptimizedRouteStop {
  sequenceOrder: number;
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

export interface OptimizeRouteResult {
  routeOptimizationId: number;
  shipperId: number;
  shipperName: string;
  licensePlate: string;
  startLatitude: number;
  startLongitude: number;
  totalOrders: number;
  totalDistanceKm: number;
  totalDurationMinutes: number;
  distanceCalculationMethod: string;
  polylineOverview?: string;
  optimizedAt: string;
  orderedStops: OptimizedRouteStop[];
}

// KIỂU DỮ LIỆU CẤU HÌNH PHÍ GIAO HÀNG (DELIVERY PRICING CONFIG)
export interface DeliveryPricingConfig {
  id: number;
  baseFee: number;
  pricePerKm: number;
  isActive: boolean;
  createdAt: string;
  updatedAt?: string | null;
}

export interface UpdateDeliveryPricingConfigRequest {
  baseFee: number;
  pricePerKm: number;
}

// KIỂU DỮ LIỆU QUẢN LÝ KHÁCH HÀNG (CUSTOMERS)
export interface CustomerResponse {
  id: number;
  userId: number;
  username?: string;
  fullName?: string;
  phoneNumber?: string;
  email?: string | null;
  avatarUrl?: string | null;
  isActive: boolean;
  createdAt: string;
  defaultAddress?: string | null;
  defaultLatitude?: number | null;
  defaultLongitude?: number | null;
  totalOrdersPlaced: number;
}

export interface CustomerFilter {
  search?: string;
  pageIndex?: number;
  pageSize?: number;
}

export interface UpdateCustomerRequest {
  fullName: string;
  phoneNumber: string;
  email?: string;
  defaultAddress?: string;
  defaultLatitude?: number | null;
  defaultLongitude?: number | null;
}

// KIỂU DỮ LIỆU ĐÁNH GIÁ & BÌNH LUẬN ĐƠN HÀNG (REVIEWS)
export interface OrderReviewAdmin {
  id: number;
  orderId: number;
  orderCode: string;
  customerName: string;
  shipperName: string;
  rating: number;
  comment?: string | null;
  createdAt: string;
}
