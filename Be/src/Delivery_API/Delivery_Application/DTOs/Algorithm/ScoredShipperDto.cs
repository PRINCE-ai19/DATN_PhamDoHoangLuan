using System;
using System.Collections.Generic;
using System.Text;

namespace Delivery_Application.DTOs.Algorithm
{
    /// DTO lưu trữ thông tin chi tiết và bảng điểm đánh giá của một Shipper ứng viên
    /// sau khi chạy qua Thuật toán Chấm điểm Trọng số (Weighted Scoring Algorithm).
    public class ScoredShipperDto
    {
        public int ShipperId { get; set; }

        public string? FullName { get; set; } 
        public string? PhoneNumber { get; set; } 
        public string? AvatarUrl { get; set; }
        public double Rating { get; set; }
        public string? VehicleType { get; set; } 
        public string? LicensePlate { get; set; } 
        public double CurrentLatitude { get; set; }
        public double CurrentLongitude { get; set; }

        public double DistanceKm { get; set; } /// Khoảng cách thực tế từ vị trí hiện tại của Shipper đến điểm lấy hàng (Đơn vị: km)
        public double DistanceScore { get; set; } /// Điểm khoảng cách sau khi chuẩn hóa về thang [0 - 100] (Trọng số w1 = 0.5)

        public int CurrentLoad { get; set; } /// Số lượng đơn hàng Shipper đang thực hiện (CurrentActiveOrders)

        public int MaxActiveOrders { get; set; }  /// Số lượng đơn hàng tối đa mà Shipper được phép nhận (MaxActiveOrders)

        public double LoadScore { get; set; }  /// Điểm tải trọng sau khi chuẩn hóa về thang [0 - 100] (Trọng số w2 = 0.3)

        public double EstimatedTimeMinutes { get; set; } /// Thời gian dự kiến để Shipper di chuyển đến điểm lấy hàng (Đơn vị: phút)

        public double TimeScore { get; set; } /// Điểm thời gian tiếp cận sau khi chuẩn hóa về thang [0 - 100] (Trọng số w3 = 0.2)

        public double TotalScore { get; set; }  /// Tổng điểm trọng số cuối cùng: TotalScore = 0.5 * DistanceScore + 0.3 * LoadScore + 0.2 * TimeScore

        public bool IsRecommended { get; set; } /// Đánh dấu Shipper có điểm số cao nhất (Top 1 được hệ thống đề xuất chọn)


    }
}
