using System;
using System.Collections.Generic;

namespace Delivery_Application.DTOs.Shipper;

public class RegisterShipperDto
{
    public string Username { get; set; } = string.Empty;
    public string Password { get; set; } = string.Empty;
    public string FullName { get; set; } = string.Empty;
    public string Phone { get; set; } = string.Empty;
    public string? Email { get; set; }
    public string VehicleType { get; set; } = "Motorbike"; // Motorbike, Van, etc.
    public string LicensePlate { get; set; } = string.Empty;
}

public class ShipperProfileDetailDto
{
    public int ShipperId { get; set; }
    public int UserId { get; set; }
    public string Username { get; set; } = string.Empty;
    public string FullName { get; set; } = string.Empty;
    public string Phone { get; set; } = string.Empty;
    public string? Email { get; set; }
    public string? AvatarUrl { get; set; }
    public string VehicleType { get; set; } = string.Empty;
    public string LicensePlate { get; set; } = string.Empty;
    public double Rating { get; set; }
    public bool IsOnline { get; set; }
    public bool IsAvailable { get; set; }
    public int TotalCompletedOrders { get; set; }
    public decimal TotalEarnings { get; set; }
}

public class ShipperProfileUpdateDto
{
    public string FullName { get; set; } = string.Empty;
    public string Phone { get; set; } = string.Empty;
    public string LicensePlate { get; set; } = string.Empty;
    public string VehicleType { get; set; } = string.Empty;
    public string? AvatarUrl { get; set; }
}

public class ChangePasswordDto
{
    public string OldPassword { get; set; } = string.Empty;
    public string NewPassword { get; set; } = string.Empty;
}

public class ShipperIncomeSummaryDto
{
    public decimal TodayEarnings { get; set; }
    public int TodayTrips { get; set; }
    public double TodayDistanceKm { get; set; }

    public decimal WeekEarnings { get; set; }
    public int WeekTrips { get; set; }

    public decimal MonthEarnings { get; set; }
    public int MonthTrips { get; set; }

    public decimal WalletBalance { get; set; }
    public decimal TotalCodHolding { get; set; }
}

public class ShipperIncomeItemDto
{
    public int Id { get; set; }
    public int OrderId { get; set; }
    public string OrderCode { get; set; } = string.Empty;
    public string PackageName { get; set; } = string.Empty;
    public string PickupAddress { get; set; } = string.Empty;
    public string DeliveryAddress { get; set; } = string.Empty;
    public decimal DeliveryFeeEarning { get; set; }
    public decimal CodCollected { get; set; }
    public decimal TotalEarned { get; set; }
    public double DistanceKm { get; set; }
    public DateTime CreatedAt { get; set; }
}

public class ShipperNotificationDto
{
    public int Id { get; set; }
    public int ShipperId { get; set; }
    public string Title { get; set; } = string.Empty;
    public string Content { get; set; } = string.Empty;
    public string Type { get; set; } = "System";
    public int? ReferenceId { get; set; }
    public bool IsRead { get; set; }
    public DateTime CreatedAt { get; set; }
}
