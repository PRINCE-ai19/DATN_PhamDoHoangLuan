using System;
using System.Collections.Generic;

namespace Delivery_Infrastructure.Persistence.Scaffolding;

public partial class WeightedScoringLog
{
    public int Id { get; set; }

    public int OrderId { get; set; }

    public int ShipperId { get; set; }

    public double DistanceKm { get; set; }

    public double DistanceScore { get; set; }

    public int CurrentLoad { get; set; }

    public double LoadScore { get; set; }

    public double EstimatedTimeMinutes { get; set; }

    public double TimeScore { get; set; }

    public double TotalScore { get; set; }

    public bool IsSelected { get; set; }

    public DateTime CalculatedAt { get; set; }

    public virtual Order Order { get; set; } = null!;

    public virtual ShipperProfile Shipper { get; set; } = null!;
}
