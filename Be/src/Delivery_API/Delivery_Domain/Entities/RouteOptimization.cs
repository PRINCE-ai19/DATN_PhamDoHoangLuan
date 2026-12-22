using System;
using System.Collections.Generic;

namespace Delivery_Infrastructure.Persistence.Scaffolding;

public partial class RouteOptimization
{
    public int Id { get; set; }

    public int ShipperId { get; set; }

    public int TotalOrders { get; set; }

    public double TotalDistanceKm { get; set; }

    public double TotalDurationMinutes { get; set; }

    public string? PolylineOverview { get; set; }

    public DateTime OptimizedAt { get; set; }

    public virtual ICollection<RouteDetail> RouteDetails { get; set; } = new List<RouteDetail>();

    public virtual ShipperProfile Shipper { get; set; } = null!;
}
