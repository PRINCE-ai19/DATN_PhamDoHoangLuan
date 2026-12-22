using System;
using System.Collections.Generic;

namespace Delivery_Infrastructure.Persistence.Scaffolding;

public partial class GpsHistory
{
    public long Id { get; set; }

    public int ShipperId { get; set; }

    public double Latitude { get; set; }

    public double Longitude { get; set; }

    public double? Speed { get; set; }

    public double? Heading { get; set; }

    public DateTime RecordedAt { get; set; }

    public virtual ShipperProfile Shipper { get; set; } = null!;
}
