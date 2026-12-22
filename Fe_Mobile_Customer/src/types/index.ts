export interface ApiResponse<T> {
  success: boolean;
  message: string;
  data: T;
}

export interface PagedResult<T> {
  items: T[];
  totalCount: number;
  pageIndex: number;
  pageSize: number;
}

export interface AuthUser {
  userId: number;
  username: string;
  fullName: string;
  email: string;
  role: string;
  token: string;
}

export interface CustomerProfile {
  id: number;
  userId: number;
  username?: string;
  fullName: string;
  phoneNumber: string;
  email?: string | null;
  avatarUrl?: string | null;
  defaultAddress?: string | null;
  defaultLatitude?: number | null;
  defaultLongitude?: number | null;
  totalOrdersPlaced?: number;
}

export interface OrderItem {
  id: number;
  orderCode: string;
  customerId: number;
  shipperId?: number;
  shipperName?: string;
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
  status: string;
  estimatedDistanceKm?: number;
  createdAt: string;
  deliveredAt?: string;
}

export interface ScoredShipper {
  shipperId: number;
  fullName: string;
  phoneNumber: string;
  avatarUrl?: string;
  licensePlate: string;
  vehicleType: string;
  distanceKm: number;
  currentActiveOrders?: number;
  currentLoad?: number;
  maxActiveOrders: number;
  rating?: number;
  distanceScore: number;
  loadScore: number;
  timeScore: number;
  totalScore: number;
  isSelected: boolean;
}

export interface SuggestShippersResult {
  orderId: number;
  orderCode: string;
  pickupAddress: string;
  recommendedShipper?: ScoredShipper;
  rankedCandidates: ScoredShipper[];
}

export interface GpsLocation {
  shipperId: number;
  latitude: number;
  longitude: number;
  speed?: number;
  heading?: number;
  timestamp: string;
}

export interface ChatMessage {
  id: number;
  orderId: number;
  senderUserId: number;
  senderName: string;
  receiverUserId: number;
  content: string;
  sentAt: string;
}

export interface OrderCompletedNotification {
  orderId: number;
  orderCode: string;
  shipperId: number;
  shipperName: string;
  deliveredAt: string;
}

export interface OrderReview {
  id: number;
  orderId: number;
  customerId: number;
  shipperId: number;
  rating: number;
  comment?: string | null;
  createdAt: string;
}

export interface ShipperDetail {
  id: number;
  fullName: string;
  phoneNumber?: string;
  avatarUrl?: string | null;
  vehicleType?: string;
  licensePlate?: string;
  rating: number;
  currentLatitude?: number | null;
  currentLongitude?: number | null;
}

export interface CustomerNotification {
  id: number;
  customerId: number;
  orderId?: number | null;
  orderCode?: string | null;
  title: string;
  content: string;
  type: string;
  orderStatus?: string | null;
  isRead: boolean;
  createdAt: string;
}
