using System;

namespace Delivery_Infrastructure.Persistence.Scaffolding;

public partial class DeliveryPricingConfig
{
    public int Id { get; set; }
    public decimal BaseFee { get; set; }
    public decimal PricePerKm { get; set; }
    public bool IsActive { get; set; }
    public DateTime CreatedAt { get; set; }
    public DateTime? UpdatedAt { get; set; }
}
