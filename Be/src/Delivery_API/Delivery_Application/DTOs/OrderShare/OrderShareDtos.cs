using System;

namespace Delivery_Application.DTOs.OrderShare;

public class CreateOrderShareRequestDto
{
    public int OrderId { get; set; }
    public int ToShipperId { get; set; }
    public string? Reason { get; set; }
}

/// <summary>
/// Thông tin chia sẻ đơn hàng gửi tới Shipper được mời.
/// Không lộ tên, SĐT, địa chỉ chi tiết của khách hàng trước khi được xác nhận nhận đơn.
/// </summary>
public class OrderShareItemDto
{
    public int Id { get; set; }
    public int OrderId { get; set; }
    public string OrderCode { get; set; } = string.Empty;
    public int FromShipperId { get; set; }
    public string FromShipperCode { get; set; } = string.Empty;
    public string FromShipperName { get; set; } = string.Empty;
    public int ToShipperId { get; set; }
    public string ToShipperCode { get; set; } = string.Empty;
    public string ToShipperName { get; set; } = string.Empty;
    public string ShareType { get; set; } = "FriendSharing"; // FriendSharing, AutomaticFallback
    public string Status { get; set; } = "Pending";          // Pending, Accepted, Rejected, Expired, Cancelled
    public string? Reason { get; set; }
    public double EstimatedDistanceKm { get; set; }
    public decimal EstimatedShippingFee { get; set; }
    public string PickupArea { get; set; } = string.Empty;
    public string DeliveryArea { get; set; } = string.Empty;
    public string Message { get; set; } = string.Empty;
    public DateTime SharedAt { get; set; }
    public DateTime? RespondedAt { get; set; }
    public DateTime ExpiredAt { get; set; }
    public int RemainingSeconds { get; set; }
}

public class OrderShareActionResultDto
{
    public int ShareId { get; set; }
    public int OrderId { get; set; }
    public string OrderCode { get; set; } = string.Empty;
    public string Status { get; set; } = string.Empty;
    public string Message { get; set; } = string.Empty;
    public int? NewShipperId { get; set; }
    public string? NewShipperName { get; set; }
    public bool FallbackTriggered { get; set; }
    public OrderShareItemDto? FallbackShare { get; set; }
    public bool NeedsReassignment { get; set; }
}

public class OrderTransferredNotificationDto
{
    public int ShareId { get; set; }
    public int OrderId { get; set; }
    public string OrderCode { get; set; } = string.Empty;
    public int PreviousShipperId { get; set; }
    public string PreviousShipperName { get; set; } = string.Empty;
    public int NewShipperId { get; set; }
    public string NewShipperName { get; set; } = string.Empty;
    public string AssignmentType { get; set; } = string.Empty;
    public string Message { get; set; } = string.Empty;
    public DateTime TransferredAt { get; set; }
}

public class OrderAssignmentFailedNotificationDto
{
    public int OrderId { get; set; }
    public string OrderCode { get; set; } = string.Empty;
    public int CurrentShipperId { get; set; }
    public string CurrentShipperName { get; set; } = string.Empty;
    public string Reason { get; set; } = string.Empty;
    public bool NeedsReassignment { get; set; } = true;
    public DateTime OccurredAt { get; set; }
}
