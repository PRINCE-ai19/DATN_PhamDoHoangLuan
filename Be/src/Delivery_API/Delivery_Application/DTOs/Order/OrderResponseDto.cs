using System;
using System.Collections.Generic;
using System.Text;

namespace Delivery_Application.DTOs.Order
{
    public class OrderResponseDto
    {
        public int Id { get; set; }
        public string OrderCode { get; set; } = string.Empty;
        public int CustomerId { get; set; }
        public string? CustomerName { get; set; }
        public int? ShipperId { get; set; }
        public string? ShipperName { get; set; }
        public string? ShipperPhone { get; set; }
        public string SenderName { get; set; } = string.Empty;
        public string SenderPhone { get; set; } = string.Empty;
        public string PickupAddress { get; set; } = string.Empty;
        public double PickupLat { get; set; }
        public double PickupLng { get; set; }
        public string ReceiverName { get; set; } = string.Empty;
        public string ReceiverPhone { get; set; } = string.Empty;
        public string DeliveryAddress { get; set; } = string.Empty;
        public double DeliveryLat { get; set; }
        public double DeliveryLng { get; set; }
        public string PackageName { get; set; } = string.Empty;
        public double WeightKg { get; set; }
        public decimal CodAmount { get; set; }
        public decimal ShippingFee { get; set; }
        public string Status { get; set; } = string.Empty;

        public double? EstimatedDistanceKm { get; set; }
        public double? EstimatedEtaMinutes { get; set; }
        public int? DeliverySequenceOrder { get; set; }

        public DateTime CreatedAt { get; set; }
        public DateTime? AssignedAt { get; set; }
        public DateTime? PickedUpAt { get; set; }
        public DateTime? DeliveredAt { get; set; }
        public List<OrderLogDto> OrderLogs { get; set; } = new();

    }
}
