using System;

namespace Delivery_Infrastructure.Persistence.Scaffolding;

public partial class OrderReview
{
    public int Id { get; set; }
    public int OrderId { get; set; }
    public int CustomerId { get; set; }
    public int ShipperId { get; set; }
    public int Rating { get; set; }
    public string? Comment { get; set; }
    public DateTime CreatedAt { get; set; }

    public virtual Order Order { get; set; } = null!;
    public virtual Customer Customer { get; set; } = null!;
    public virtual ShipperProfile Shipper { get; set; } = null!;
}
