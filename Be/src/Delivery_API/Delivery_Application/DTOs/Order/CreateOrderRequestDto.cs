using System;
using System.Collections.Generic;
using System.Text;

namespace Delivery_Application.DTOs.Order
{
    public class CreateOrderRequestDto
    {
        public int CustomerId { get; set; }

        // Thông tin người gửi (Pickup)
        public string SenderName { get; set; } = string.Empty;
        public string SenderPhone { get; set; } = string.Empty;
        public string PickupAddress { get; set; } = string.Empty;
        public double PickupLat { get; set; }
        public double PickupLng { get; set; }
        // Thông tin người nhận (Delivery)
        public string ReceiverName { get; set; } = string.Empty;
        public string ReceiverPhone { get; set; } = string.Empty;
        public string DeliveryAddress { get; set; } = string.Empty;
        public double DeliveryLat { get; set; }
        public double DeliveryLng { get; set; }
        // Thông tin gói hàng
        public string PackageName { get; set; } = string.Empty;
        public double WeightKg { get; set; }
        public decimal CodAmount { get; set; } = 0; // Tiền thu hộ COD
        public decimal ShippingFee { get; set; } = 0; // Phí giao hàng
        public double? EstimatedDistanceKm { get; set; }

    }
}
