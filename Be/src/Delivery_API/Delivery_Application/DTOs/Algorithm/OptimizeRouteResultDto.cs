using System;
using System.Collections.Generic;
using System.Text;

namespace Delivery_Application.DTOs.Algorithm
{
    public class OptimizeRouteResultDto  /// DTO kết quả tổng thể trả về sau khi chạy Thuật toán Tham lam (Greedy Algorithm) tối ưu lộ trình giao hàng.
    {
        public int RouteOptimizationId { get; set; }
        public int ShipperId { get; set; }
        public string? ShipperName { get; set; }
        public string? LicensePlate { get; set; } 
        /// Tọa độ xuất phát của Shipper tại thời điểm tính toán lộ trình
        public double StartLatitude { get; set; }
        public double StartLongitude { get; set; }
        public int TotalOrders { get; set; }
        public double TotalDistanceKm { get; set; }
        public double TotalDurationMinutes { get; set; }
        /// Nguồn tính toán khoảng cách ("GoogleMapsAPI" hoặc "HaversineFallback")
        public string? DistanceCalculationMethod { get; set; }
        /// Chuỗi mã hóa đường đi (Encoded Polyline của Google Maps hoặc chuỗi tọa độ nối điểm) để vẽ lên bản đồ
        public string? PolylineOverview { get; set; }
        public DateTime OptimizedAt { get; set; }
        /// Danh sách các điểm dừng giao hàng đã được sắp xếp theo thứ tự tối ưu (1 -> 2 -> 3...)
        public List<OptimizedRouteStopDto> OrderedStops { get; set; } = new List<OptimizedRouteStopDto>();

    }
}
