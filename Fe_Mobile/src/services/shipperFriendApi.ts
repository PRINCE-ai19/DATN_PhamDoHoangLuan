import apiClient from './apiClient';

export interface ApiEnvelope<T> {
  success: boolean;
  message: string;
  data: T;
}

export interface ShipperFriendDto {
  friendshipId: number;
  shipperId: number;
  shipperCode: string;
  username: string;
  fullName: string;
  phone: string;
  vehicleType: string;
  licensePlate: string;
  rating: number;
  isOnline: boolean;
  isAvailable: boolean;
  currentActiveOrders: number;
  maxActiveOrders: number;
  canReceiveOrder: boolean;
  status: string;
  createdAt: string;
  acceptedAt?: string | null;
}

export interface ShipperFriendRequestDto {
  friendshipId: number;
  shipperId: number;
  shipperCode: string;
  username: string;
  fullName: string;
  vehicleType: string;
  licensePlate: string;
  rating: number;
  isOnline: boolean;
  isAvailable: boolean;
  status: string;
  isIncoming: boolean;
  createdAt: string;
}

export interface ShipperFriendsOverviewDto {
  friends: ShipperFriendDto[];
  incomingRequests: ShipperFriendRequestDto[];
  sentRequests: ShipperFriendRequestDto[];
}

export interface ShipperSearchItemDto {
  shipperId: number;
  shipperCode: string;
  username: string;
  fullName: string;
  vehicleType: string;
  licensePlate: string;
  rating: number;
  isOnline: boolean;
  isAvailable: boolean;
  friendshipId?: number | null;
  relationshipStatus: 'None' | 'PendingSent' | 'PendingReceived' | 'Accepted' | 'Blocked' | string;
}

export const shipperFriendApi = {
  getFriendsOverview: async (): Promise<ShipperFriendsOverviewDto> => {
    const res = await apiClient.get<ApiEnvelope<ShipperFriendsOverviewDto>>('/shipper-friends');
    return res.data.data;
  },

  getOnlineAvailableFriends: async (orderId?: number): Promise<ShipperFriendDto[]> => {
    const res = await apiClient.get<ApiEnvelope<ShipperFriendDto[]>>('/shipper-friends/online', {
      params: orderId ? { orderId } : undefined,
    });
    return res.data.data;
  },

  searchShippers: async (keyword?: string): Promise<ShipperSearchItemDto[]> => {
    const res = await apiClient.get<ApiEnvelope<ShipperSearchItemDto[]>>('/shipper-friends/search', {
      params: keyword?.trim() ? { keyword: keyword.trim() } : undefined,
    });
    return res.data.data;
  },

  sendFriendRequest: async (friendShipperId: number): Promise<ShipperFriendRequestDto> => {
    const res = await apiClient.post<ApiEnvelope<ShipperFriendRequestDto>>('/shipper-friends/request', {
      friendShipperId,
    });
    return res.data.data;
  },

  acceptFriendRequest: async (friendshipId: number): Promise<ShipperFriendDto> => {
    const res = await apiClient.put<ApiEnvelope<ShipperFriendDto>>(`/shipper-friends/${friendshipId}/accept`);
    return res.data.data;
  },

  rejectFriendRequest: async (friendshipId: number): Promise<void> => {
    await apiClient.put(`/shipper-friends/${friendshipId}/reject`);
  },

  removeFriendship: async (friendshipId: number): Promise<void> => {
    await apiClient.delete(`/shipper-friends/${friendshipId}`);
  },
};
