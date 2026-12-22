using System;

namespace Delivery_Infrastructure.Persistence.Scaffolding;

public partial class OrderMessage
{
    public int Id { get; set; }
    public int OrderId { get; set; }
    public int SenderUserId { get; set; }
    public int ReceiverUserId { get; set; }
    public string Content { get; set; } = string.Empty;
    public bool IsRead { get; set; }
    public DateTime SentAt { get; set; }

    public virtual Order Order { get; set; } = null!;
    public virtual User SenderUser { get; set; } = null!;
    public virtual User ReceiverUser { get; set; } = null!;
}
