import apiClient from './apiClient';

export interface DailyEarningPoint {
  date: string;
  label: string;
  earnings: number;
  ordersCount: number;
}

export interface ShipperEarningsSummary {
  todayEarnings: number;
  todayCompletedOrders: number;
  weekEarnings: number;
  weekCompletedOrders: number;
  monthEarnings: number;
  monthCompletedOrders: number;
  totalCompletedOrders: number;
  totalEarnings: number;
  averageEarningPerOrder: number;
  totalDistanceKm: number;
  last7DaysChart: DailyEarningPoint[];
  monthDailyChart: DailyEarningPoint[];
}

export interface ShipperEarningItem {
  id: number;
  orderId: number;
  orderCode: string;
  packageName: string;
  deliveryFee: number;
  shipperEarning: number;
  platformFee: number;
  distanceKm: number;
  status: string;
  createdAt: string;
}

export interface PagedEarningHistory {
  items: ShipperEarningItem[];
  totalCount: number;
  pageIndex: number;
  pageSize: number;
}

export interface ShipperEarningDetail {
  id: number;
  orderId: number;
  orderCode: string;
  packageName: string;
  pickupAddress: string;
  deliveryAddress: string;
  distanceKm: number;
  deliveryFee: number;
  platformFee: number;
  shipperEarning: number;
  completedAt: string;
  createdAt: string;
  status: string;
}

export const shipperEarningApi = {
  getSummary: async (): Promise<ShipperEarningsSummary> => {
    const res = await apiClient.get('/shipper-earnings/summary');
    return res.data?.data ?? res.data;
  },

  getHistory: async (params: {
    pageIndex?: number;
    pageSize?: number;
    startDate?: string;
    endDate?: string;
  }): Promise<PagedEarningHistory> => {
    const query: Record<string, any> = {
      pageIndex: params.pageIndex ?? 1,
      pageSize: params.pageSize ?? 10,
    };
    if (params.startDate) query.startDate = params.startDate;
    if (params.endDate) query.endDate = params.endDate;

    const res = await apiClient.get('/shipper-earnings/history', { params: query });
    return res.data?.data ?? res.data;
  },

  getDetail: async (id: number): Promise<ShipperEarningDetail> => {
    const res = await apiClient.get(`/shipper-earnings/${id}`);
    return res.data?.data ?? res.data;
  },
};
