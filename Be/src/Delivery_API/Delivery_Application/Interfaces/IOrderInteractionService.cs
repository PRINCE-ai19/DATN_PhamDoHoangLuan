using Delivery_Application.DTOs.Order;
using Delivery_Application.DTOs.Tracking;

namespace Delivery_Application.Interfaces
{
    public interface IOrderInteractionService
    {
        Task<RequestShipperResultDto> RequestShipperAsync(int orderId, RequestShipperDto request);
        Task<AcceptOrderResultDto> AcceptOrderAsync(int orderId, ShipperActionDto request);
        Task RejectOrderAsync(int orderId, ShipperActionDto request);
        Task CustomerCancelOrderAsync(int orderId, CustomerCancelOrderDto request);
        Task ShipperCancelOrderAsync(int orderId, ShipperCancelOrderDto request);
        Task DeleteOrderAsync(int orderId, int? customerId);
        Task<OrderCompletedNotificationDto> CompleteOrderAsync(int orderId, ShipperActionDto request);
        Task<List<ChatMessageDto>> GetMessagesAsync(int orderId);
        Task<ChatMessageDto> SendMessageAsync(int orderId, SendChatMessageDto request);
        Task<CreateOrderReviewResultDto> CreateReviewAsync(int orderId, CreateOrderReviewDto request);
        Task<OrderReviewDto?> GetReviewByOrderAsync(int orderId);
        Task<List<OrderReviewAdminDto>> GetAllReviewsAsync();
    }
}
