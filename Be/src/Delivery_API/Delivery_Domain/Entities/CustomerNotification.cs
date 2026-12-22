using System;

namespace Delivery_Infrastructure.Persistence.Scaffolding;

public partial class CustomerNotification
{
    public int Id { get; set; }
    public int CustomerId { get; set; }
    public int? OrderId { get; set; }
    public string Title { get; set; } = string.Empty;
    public string Content { get; set; } = string.Empty;
    public string Type { get; set; } = "OrderStatus";
    public string? OrderStatus { get; set; }
    public bool IsRead { get; set; }
    public DateTime CreatedAt { get; set; }

    public virtual Customer Customer { get; set; } = null!;
    public virtual Order? Order { get; set; }
}
