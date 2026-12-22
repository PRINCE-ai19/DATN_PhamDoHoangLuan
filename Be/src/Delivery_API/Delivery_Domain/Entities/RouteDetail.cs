using System;
using System.Collections.Generic;

namespace Delivery_Infrastructure.Persistence.Scaffolding;

public partial class RouteDetail
{
    public int Id { get; set; }

    public int RouteOptimizationId { get; set; }

    public int OrderId { get; set; }

    public int SequenceOrder { get; set; }

    public double DistanceFromPreviousKm { get; set; }

    public double DurationFromPreviousMinutes { get; set; }

    public virtual Order Order { get; set; } = null!;

    public virtual RouteOptimization RouteOptimization { get; set; } = null!;
}
