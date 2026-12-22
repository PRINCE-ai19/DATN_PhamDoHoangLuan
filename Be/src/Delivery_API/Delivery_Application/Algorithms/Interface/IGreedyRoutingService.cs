using Delivery_Application.DTOs.Algorithm;
using System;
using System.Collections.Generic;
using System.Text;

namespace Delivery_Application.Algorithms.Interface
{
    /// Dịch vụ thực thi Thuật toán Tham lam (Greedy Nearest Neighbor Algorithm)
    /// kết hợp Google Directions / Distance Matrix API để tối ưu thứ tự giao hàng cho Shipper.
    public interface IGreedyRoutingService
    {
        /// Tối ưu hóa lộ trình giao các đơn hàng hiện tại của một Shipper,
        /// lưu kết quả vào Orders.DeliverySequenceOrder, RouteOptimizations, RouteDetails.
        Task<OptimizeRouteResultDto> OptimizeRouteForShipperAsync(int shipperId);
    }
}
