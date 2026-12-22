using System;

namespace Delivery_Infrastructure.Persistence.Scaffolding;

public partial class OrderAssignmentLog
{
    public int Id { get; set; }
    public int OrderId { get; set; }
    public int? PreviousShipperId { get; set; }
    public int? NewShipperId { get; set; }
    public string AssignmentType { get; set; } = "FriendSharing";
    public string? Reason { get; set; }
    public DateTime CreatedAt { get; set; }

    public virtual Order Order { get; set; } = null!;
    public virtual ShipperProfile? PreviousShipper { get; set; }
    public virtual ShipperProfile? NewShipper { get; set; }
}
