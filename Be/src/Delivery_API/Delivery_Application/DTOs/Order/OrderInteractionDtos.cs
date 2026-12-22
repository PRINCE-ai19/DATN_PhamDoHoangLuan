using Delivery_Application.DTOs.Tracking;

namespace Delivery_Application.DTOs.Order
{
    public class RequestShipperDto
    {
        public int ShipperId { get; set; }
    }

    public class ShipperActionDto
    {
        public int ShipperId { get; set; }
    }

    public class CustomerCancelOrderDto
    {
        public int CustomerId { get; set; }
        public string? Reason { get; set; }
    }

    public class ShipperCancelOrderDto
    {
        public int ShipperId { get; set; }
        public string? Reason { get; set; }
    }

    public class SendChatMessageDto
    {
        public int SenderUserId { get; set; }
        public int ReceiverUserId { get; set; }
        public string Content { get; set; } = string.Empty;
    }

    public class CreateOrderReviewDto
    {
        public int Rating { get; set; }
        public string? Comment { get; set; }
    }

    public class RequestShipperResultDto
    {
        public string Message { get; set; } = string.Empty;
        public OrderOfferNotificationDto Offer { get; set; } = new();
    }

    public class AcceptOrderResultDto
    {
        public int Id { get; set; }
        public string OrderCode { get; set; } = string.Empty;
        public string Status { get; set; } = string.Empty;
        public int ShipperId { get; set; }
    }

    public class CreateOrderReviewResultDto
    {
        public int OrderId { get; set; }
        public int Rating { get; set; }
        public string? Comment { get; set; }
        public double? UpdatedShipperRating { get; set; }
    }

    public class OrderReviewDto
    {
        public int Id { get; set; }
        public int OrderId { get; set; }
        public int CustomerId { get; set; }
        public int ShipperId { get; set; }
        public int Rating { get; set; }
        public string? Comment { get; set; }
        public DateTime CreatedAt { get; set; }
    }

    public class OrderReviewAdminDto
    {
        public int Id { get; set; }
        public int OrderId { get; set; }
        public string OrderCode { get; set; } = string.Empty;
        public string CustomerName { get; set; } = string.Empty;
        public string ShipperName { get; set; } = string.Empty;
        public int Rating { get; set; }
        public string? Comment { get; set; }
        public DateTime CreatedAt { get; set; }
    }
}
