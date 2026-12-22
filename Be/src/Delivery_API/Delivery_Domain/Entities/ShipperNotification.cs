using System;

namespace Delivery_Infrastructure.Persistence.Scaffolding;

public partial class ShipperNotification
{
    public int Id { get; set; }
    public int ShipperId { get; set; }
    public string Title { get; set; } = string.Empty;
    public string Content { get; set; } = string.Empty;
    public string Type { get; set; } = "System"; // 'OrderOffer', 'OrderShared', 'Income', 'System'
    public int? ReferenceId { get; set; }
    public bool IsRead { get; set; }
    public DateTime CreatedAt { get; set; }

    public virtual ShipperProfile Shipper { get; set; } = null!;
}
