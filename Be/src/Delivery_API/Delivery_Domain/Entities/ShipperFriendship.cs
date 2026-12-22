using System;

namespace Delivery_Infrastructure.Persistence.Scaffolding;

public partial class ShipperFriendship
{
    public int Id { get; set; }
    public int ShipperId { get; set; }
    public int FriendShipperId { get; set; }
    public string Status { get; set; } = "Pending";
    public DateTime CreatedAt { get; set; }
    public DateTime? AcceptedAt { get; set; }
    public DateTime? UpdatedAt { get; set; }

    public virtual ShipperProfile Shipper { get; set; } = null!;
    public virtual ShipperProfile FriendShipper { get; set; } = null!;
}
