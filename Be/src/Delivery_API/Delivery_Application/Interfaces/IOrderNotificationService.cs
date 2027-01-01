using Delivery_Application.DTOs.Tracking;

namespace Delivery_Application.Interfaces
{
    public interface IOrderNotificationService
    {
        Task NotifyOrderOfferedAsync(int shipperId, OrderOfferNotificationDto offer, string adminMessage, int? revokedPreviousShipperId = null);
        Task NotifyOrderAcceptedAsync(int orderId, int customerId, string message);
        Task NotifyOrderRejectedAsync(int orderId, int customerId, string message);
        Task NotifyOrderCancelledByCustomerAsync(int orderId, int? shipperId, int customerId, string message);
        Task NotifyOrderCancelledByShipperAsync(int orderId, int customerId, string message);
        Task NotifyOrderCompletedAsync(int orderId, int customerId, OrderCompletedNotificationDto completedInfo, string statusMessage);
        Task NotifyOrderStatusChangedAsync(int orderId, int customerId, string newStatus, string title, string message);
        Task NotifyChatMessageAsync(int orderId, ChatMessageDto message);
    }
}
