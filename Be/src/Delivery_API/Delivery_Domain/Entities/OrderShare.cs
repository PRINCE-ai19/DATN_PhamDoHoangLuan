using System;

namespace Delivery_Infrastructure.Persistence.Scaffolding;

public partial class OrderShare
{
    public int Id { get; set; }
    public int OrderId { get; set; }
    public int FromShipperId { get; set; }
    public int ToShipperId { get; set; }
    public string ShareType { get; set; } = "FriendSharing";
    public string Status { get; set; } = "Pending";
    public string? Reason { get; set; }
    public DateTime SharedAt { get; set; }
    public DateTime? RespondedAt { get; set; }
    public DateTime ExpiredAt { get; set; }

    public virtual Order Order { get; set; } = null!;
    public virtual ShipperProfile FromShipper { get; set; } = null!;
    public virtual ShipperProfile ToShipper { get; set; } = null!;
}
