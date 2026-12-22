using System.ComponentModel.DataAnnotations;

namespace Delivery_Application.DTOs.Pricing
{
    public class CalculateDeliveryFeeRequestDto
    {
        [Range(-90, 90, ErrorMessage = "Vĩ độ điểm lấy hàng không hợp lệ.")]
        public double PickupLatitude { get; set; }

        [Range(-180, 180, ErrorMessage = "Kinh độ điểm lấy hàng không hợp lệ.")]
        public double PickupLongitude { get; set; }

        [Range(-90, 90, ErrorMessage = "Vĩ độ điểm giao hàng không hợp lệ.")]
        public double DeliveryLatitude { get; set; }

        [Range(-180, 180, ErrorMessage = "Kinh độ điểm giao hàng không hợp lệ.")]
        public double DeliveryLongitude { get; set; }
    }

    public class CalculateDeliveryFeeResponseDto
    {
        public double DistanceKm { get; set; }
        public decimal BaseFee { get; set; }
        public decimal PricePerKm { get; set; }
        public decimal DeliveryFee { get; set; }
        public string DistanceCalculationMethod { get; set; } = string.Empty;
    }

    public class DeliveryPricingConfigDto
    {
        public int Id { get; set; }
        public decimal BaseFee { get; set; }
        public decimal PricePerKm { get; set; }
        public bool IsActive { get; set; }
        public DateTime CreatedAt { get; set; }
        public DateTime? UpdatedAt { get; set; }
    }

    public class UpdateDeliveryPricingConfigDto
    {
        [Range(0, 10000000, ErrorMessage = "Phí cơ bản phải >= 0.")]
        public decimal BaseFee { get; set; }

        [Range(0, 1000000, ErrorMessage = "Đơn giá/km phải >= 0.")]
        public decimal PricePerKm { get; set; }
    }
}
