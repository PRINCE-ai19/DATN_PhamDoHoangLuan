using System;
using System.Collections.Generic;

namespace Delivery_Infrastructure.Persistence.Scaffolding;

public partial class Order
{
    public int Id { get; set; }

    public string OrderCode { get; set; } = null!;

    public int CustomerId { get; set; }

    public int? ShipperId { get; set; }

    public string SenderName { get; set; } = null!;

    public string SenderPhone { get; set; } = null!;

    public string PickupAddress { get; set; } = null!;

    public double PickupLat { get; set; }

    public double PickupLng { get; set; }

    public string ReceiverName { get; set; } = null!;

    public string ReceiverPhone { get; set; } = null!;

    public string DeliveryAddress { get; set; } = null!;

    public double DeliveryLat { get; set; }

    public double DeliveryLng { get; set; }

    public string PackageName { get; set; } = null!;

    public double WeightKg { get; set; }

    public decimal CodAmount { get; set; }

    public decimal ShippingFee { get; set; }

    public string Status { get; set; } = null!;

    public double? EstimatedDistanceKm { get; set; }

    public double? EstimatedEtaMinutes { get; set; }

    public int? DeliverySequenceOrder { get; set; }

    public DateTime CreatedAt { get; set; }

    public DateTime? AssignedAt { get; set; }

    public DateTime? PickedUpAt { get; set; }

    public DateTime? DeliveredAt { get; set; }

    public bool NeedsReassignment { get; set; }

    public virtual Customer Customer { get; set; } = null!;

    public virtual ICollection<OrderLog> OrderLogs { get; set; } = new List<OrderLog>();

    public virtual ICollection<RouteDetail> RouteDetails { get; set; } = new List<RouteDetail>();

    public virtual ShipperProfile? Shipper { get; set; }

    public virtual ICollection<WeightedScoringLog> WeightedScoringLogs { get; set; } = new List<WeightedScoringLog>();
}
