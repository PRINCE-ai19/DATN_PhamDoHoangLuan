using System;
using System.Collections.Generic;

namespace Delivery_Application.DTOs.Shipper;

public class SendFriendRequestDto
{
    public int FriendShipperId { get; set; }
}

public class ShipperFriendDto
{
    public int FriendshipId { get; set; }
    public int ShipperId { get; set; }
    public string ShipperCode { get; set; } = string.Empty;
    public string Username { get; set; } = string.Empty;
    public string FullName { get; set; } = string.Empty;
    public string Phone { get; set; } = string.Empty;
    public string VehicleType { get; set; } = string.Empty;
    public string LicensePlate { get; set; } = string.Empty;
    public double Rating { get; set; }
    public bool IsOnline { get; set; }
    public bool IsAvailable { get; set; }
    public int CurrentActiveOrders { get; set; }
    public int MaxActiveOrders { get; set; }
    public bool CanReceiveOrder { get; set; }
    public string Status { get; set; } = "Accepted";
    public DateTime CreatedAt { get; set; }
    public DateTime? AcceptedAt { get; set; }
}

public class ShipperFriendRequestDto
{
    public int FriendshipId { get; set; }
    public int ShipperId { get; set; }
    public string ShipperCode { get; set; } = string.Empty;
    public string Username { get; set; } = string.Empty;
    public string FullName { get; set; } = string.Empty;
    public string VehicleType { get; set; } = string.Empty;
    public string LicensePlate { get; set; } = string.Empty;
    public double Rating { get; set; }
    public bool IsOnline { get; set; }
    public bool IsAvailable { get; set; }
    public string Status { get; set; } = "Pending";
    public bool IsIncoming { get; set; }
    public DateTime CreatedAt { get; set; }
}

public class ShipperFriendsOverviewDto
{
    public List<ShipperFriendDto> Friends { get; set; } = new();
    public List<ShipperFriendRequestDto> IncomingRequests { get; set; } = new();
    public List<ShipperFriendRequestDto> SentRequests { get; set; } = new();
}

public class ShipperSearchItemDto
{
    public int ShipperId { get; set; }
    public string ShipperCode { get; set; } = string.Empty;
    public string Username { get; set; } = string.Empty;
    public string FullName { get; set; } = string.Empty;
    public string VehicleType { get; set; } = string.Empty;
    public string LicensePlate { get; set; } = string.Empty;
    public double Rating { get; set; }
    public bool IsOnline { get; set; }
    public bool IsAvailable { get; set; }
    public int? FriendshipId { get; set; }
    public string RelationshipStatus { get; set; } = "None"; // None, PendingSent, PendingReceived, Accepted, Blocked
}
