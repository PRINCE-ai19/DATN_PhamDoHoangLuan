using System;
using System.Collections.Generic;
using System.Text;

namespace Delivery_Application.DTOs.Algorithm
{
    public class SuggestShippersResultDto
    {
        public int OrderId { get; set; }
        public string? OrderCode { get; set; } 
        public string? PickupAddress { get; set; }
        public double PickupLat { get; set; }
        public double PickupLng { get; set; }

        public int TotalCandidates { get; set; }  /// Tổng số Shipper thỏa mãn ràng buộc cứng (Candidate Pool)

        public ScoredShipperDto? RecommendedShipper { get; set; } /// Shipper có điểm TotalScore cao nhất (null nếu không có ứng viên nào khả dụng)

        public List<ScoredShipperDto> RankedCandidates { get; set; } = new List<ScoredShipperDto>();  /// Danh sách toàn bộ các Shipper ứng viên đã được sắp xếp theo TotalScore giảm dần
    }
}
