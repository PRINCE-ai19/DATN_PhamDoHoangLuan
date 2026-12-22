using System;
using System.Collections.Generic;
using System.Text;

namespace Delivery_Application.DTOs.Algorithm
{
    public class OptimizedRouteStopDto /// DTO biểu diễn thông tin của 1 điểm dừng (1 đơn hàng) trong lộ trình giao hàng đã được tối ưu bằng thuật toán Greedy.
    {
        public int SequenceOrder { get; set; } // Thứ tự giao hàng: 1, 2, 3...
        public int OrderId { get; set; }
        public string OrderCode { get; set; } = string.Empty;
        public string Status { get; set; } = string.Empty;
        public string ReceiverName { get; set; } = string.Empty;
        public string ReceiverPhone { get; set; } = string.Empty;
        public string DeliveryAddress { get; set; } = string.Empty;
        public double DeliveryLat { get; set; }
        public double DeliveryLng { get; set; }
        public string PackageName { get; set; } = string.Empty;
        public decimal CodAmount { get; set; }
        /// Khoảng cách di chuyển từ điểm đứng trước đó đến điểm giao hàng này (Đơn vị: km)
        public double DistanceFromPreviousKm { get; set; }
        /// Thời gian di chuyển dự kiến từ điểm đứng trước đó đến điểm giao hàng này (Đơn vị: phút)
        public double DurationFromPreviousMinutes { get; set; }
        /// Quãng đường cộng dồn tính từ vị trí xuất phát ban đầu của Shipper đến điểm này (Đơn vị: km)
        public double CumulativeDistanceKm { get; set; }
        /// Thời gian cộng dồn tính từ lúc Shipper bắt đầu xuất phát đến điểm này (Đơn vị: phút)
        public double CumulativeDurationMinutes { get; set; }
    }
}
