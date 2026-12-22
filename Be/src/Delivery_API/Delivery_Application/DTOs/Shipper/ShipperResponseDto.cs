using System;

namespace Delivery_Application.DTOs.Shipper
{
    public class ShipperResponseDto
    {
        public int Id { get; set; }
        public int UserId { get; set; }
        public string? Username { get; set; }
        public string? FullName { get; set; }
        public string? PhoneNumber { get; set; }
        public string? Email { get; set; }
        public string? AvatarUrl { get; set; }
        public bool IsActive { get; set; } = true;
        public DateTime? CreatedAt { get; set; }
        public string? VehicleType { get; set; }
        public string? LicensePlate { get; set; }
        public bool IsOnline { get; set; }
        public bool IsAvailable { get; set; }
        public double? CurrentLatitude { get; set; }
        public double? CurrentLongitude { get; set; }
        public DateTime? LastLocationUpdate { get; set; }
        public int MaxActiveOrders { get; set; }
        public int CurrentActiveOrders { get; set; }
        public int TotalDeliveredOrders { get; set; }
        public double Rating { get; set; }
    }
}
