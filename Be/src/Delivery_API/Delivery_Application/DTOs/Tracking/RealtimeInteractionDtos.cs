using System;

namespace Delivery_Application.DTOs.Tracking
{
    public class OrderOfferNotificationDto
    {
        public int OrderId { get; set; }
        public string OrderCode { get; set; } = string.Empty;
        public int CustomerId { get; set; }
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
        public decimal CodAmount { get; set; }
        public decimal ShippingFee { get; set; }
        public double? EstimatedDistanceKm { get; set; }
        public DateTime CreatedAt { get; set; }
    }

    public class ChatMessageDto
    {
        public int Id { get; set; }
        public int OrderId { get; set; }
        public int SenderUserId { get; set; }
        public string SenderName { get; set; } = string.Empty;
        public int ReceiverUserId { get; set; }
        public string Content { get; set; } = string.Empty;
        public DateTime SentAt { get; set; }
    }

    public class OrderCompletedNotificationDto
    {
        public int OrderId { get; set; }
        public string OrderCode { get; set; } = string.Empty;
        public int ShipperId { get; set; }
        public string ShipperName { get; set; } = string.Empty;
        public DateTime DeliveredAt { get; set; }
    }
}
