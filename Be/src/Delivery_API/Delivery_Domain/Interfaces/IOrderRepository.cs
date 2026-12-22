using Delivery_Infrastructure.Persistence.Scaffolding;
using System;
using System.Collections.Generic;
using System.Text;

namespace Delivery_Domain.Interfaces
{
    public interface IOrderRepository
    {
        Task<Order?> GetByIdAsync(int id);
        Task<Order?> GetByCodeAsync(string orderCode);
        Task<(IEnumerable<Order> Items, int TotalCount)> GetFilteredAsync(
            string? status,
            int? customerId,
            int? shipperId,
            string? searchTerm,
            int pageIndex,
            int pageSize);
        Task AddAsync(Order order);
        Task AddLogAsync(OrderLog log);
        Task DeleteOrderWithDependenciesAsync(int orderId);
        Task SaveChangesAsync();

        //  HÀM NÀY ĐỂ LƯU BẢNG ĐIỂM THUẬT TOÁN WEIGHTED SCORING
        Task AddWeightedScoringLogsAsync(IEnumerable<WeightedScoringLog> scoringLogs);

        ///  BỔ SUNG 2 HÀM NÀY PHỤC VỤ THUẬT TOÁN GREEDY 
        /// Lấy danh sách các đơn hàng đang trong tiến trình giao của một Shipper cụ thể
        /// (Trạng thái: Assigned, Accepted, PickingUp, InTransit).
        Task<List<Order>> GetActiveOrdersByShipperIdAsync(int shipperId);
        /// Lưu kết quả tối ưu lộ trình vào bảng RouteOptimizations (kèm danh sách RouteDetails).
        Task AddRouteOptimizationAsync(RouteOptimization routeOptimization);
    }
}
