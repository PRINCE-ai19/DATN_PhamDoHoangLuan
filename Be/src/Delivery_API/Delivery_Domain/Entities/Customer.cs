using System;
using System.Collections.Generic;

namespace Delivery_Infrastructure.Persistence.Scaffolding;

public partial class Customer
{
    public int Id { get; set; }

    public int UserId { get; set; }

    public string? DefaultAddress { get; set; }

    public double? DefaultLatitude { get; set; }

    public double? DefaultLongitude { get; set; }

    public int TotalOrdersPlaced { get; set; }

    public virtual ICollection<Order> Orders { get; set; } = new List<Order>();

    public virtual User User { get; set; } = null!;
}
