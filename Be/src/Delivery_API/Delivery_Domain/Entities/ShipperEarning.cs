using System;

namespace Delivery_Infrastructure.Persistence.Scaffolding;

public partial class ShipperEarning
{
    public int Id { get; set; }
    public int ShipperId { get; set; }
    public int OrderId { get; set; }
    public decimal DeliveryFee { get; set; }
    public decimal ShipperEarningAmount { get; set; }
    public decimal PlatformFee { get; set; }
    public double DistanceKm { get; set; }
    public DateTime CreatedAt { get; set; }

    public virtual ShipperProfile Shipper { get; set; } = null!;
    public virtual Order Order { get; set; } = null!;
}
