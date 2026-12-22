using Delivery_Application.DTOs.Algorithm;
using System;
using System.Collections.Generic;
using System.Text;

namespace Delivery_Application.Algorithms.Interface
{
    /// Đánh giá và chấm điểm các Shipper khả dụng cho một đơn hàng cụ thể.
    /// Trả về danh sách các Shipper ứng viên đã được sắp xếp từ điểm cao nhất xuống thấp nhất.
    public interface IWeightedScoringService
    {
        /// Chấm điểm các Shipper khả dụng, lưu log vào bảng WeightedScoringLogs
        /// và trả về kết quả đề xuất đầy đủ (Top 1 + Danh sách xếp hạng).
        Task<SuggestShippersResultDto> SuggestShippersForOrderAsync(int orderId);

        /// Hàm tương thích lấy nhanh danh sách các Shipper đã chấm điểm.
        Task<List<ScoredShipperDto>> EvaluateShippersForOrderAsync(int orderId);

        /// Phân công đơn hàng cho Shipper được đề xuất (nếu shipperId = null sẽ tự động lấy Top 1 điểm cao nhất)
        /// Task<bool> AssignOrderToShipperAsync(int orderId, int shipperId);
        Task<SuggestShippersResultDto> AssignSuggestedShipperAsync(int orderId, int? shipperId = null, int? updatedByUserId = null);
    }
}
