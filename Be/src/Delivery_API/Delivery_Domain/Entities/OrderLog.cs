using System;
using System.Collections.Generic;

namespace Delivery_Infrastructure.Persistence.Scaffolding;

public partial class OrderLog
{
    public int Id { get; set; }

    public int OrderId { get; set; }

    public string Status { get; set; } = null!;

    public int UpdatedByUserId { get; set; }

    public DateTime Timestamp { get; set; }

    public string? Notes { get; set; }

    public string? ProofImageUrl { get; set; }

    public double? CurrentLat { get; set; }

    public double? CurrentLng { get; set; }

    public virtual Order Order { get; set; } = null!;

    public virtual User UpdatedByUser { get; set; } = null!;
}
