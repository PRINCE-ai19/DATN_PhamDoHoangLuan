using System;
using System.Collections.Generic;

namespace Delivery_Infrastructure.Persistence.Scaffolding;

public partial class ShipperProfile
{
    public int Id { get; set; }

    public int UserId { get; set; }

    public string VehicleType { get; set; } = null!;

    public string LicensePlate { get; set; } = null!;

    public double? CurrentLatitude { get; set; }

    public double? CurrentLongitude { get; set; }

    public DateTime? LastLocationUpdate { get; set; }

    public bool IsOnline { get; set; }

    public bool IsAvailable { get; set; }

    public int MaxActiveOrders { get; set; }

    public int CurrentActiveOrders { get; set; }

    public double Rating { get; set; }

    public virtual ICollection<GpsHistory> GpsHistories { get; set; } = new List<GpsHistory>();

    public virtual ICollection<Order> Orders { get; set; } = new List<Order>();

    public virtual ICollection<RouteOptimization> RouteOptimizations { get; set; } = new List<RouteOptimization>();

    public virtual User User { get; set; } = null!;

    public virtual ICollection<WeightedScoringLog> WeightedScoringLogs { get; set; } = new List<WeightedScoringLog>();
}
