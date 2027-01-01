using Delivery_Application.DTOs.Tracking;
using Delivery_Application.Interfaces;
using Delivery_Infrastructure.Hubs;
using Microsoft.AspNetCore.SignalR;

namespace Delivery_Infrastructure.Services
{
    public class SignalROrderNotificationService : IOrderNotificationService
    {
        private readonly IHubContext<TrackingHub, ITrackingHubClient> _hubContext;
        private readonly ICustomerNotificationService _customerNotificationService;

        public SignalROrderNotificationService(
            IHubContext<TrackingHub, ITrackingHubClient> hubContext,
            ICustomerNotificationService customerNotificationService)
        {
            _hubContext = hubContext;
            _customerNotificationService = customerNotificationService;
        }

        public async Task NotifyOrderOfferedAsync(int shipperId, OrderOfferNotificationDto offer, string adminMessage, int? revokedPreviousShipperId = null)
        {
            if (revokedPreviousShipperId.HasValue && revokedPreviousShipperId.Value > 0 && revokedPreviousShipperId.Value != shipperId)
            {
                await _hubContext.Clients.Group($"Shipper_{revokedPreviousShipperId.Value}")
                    .ReceiveOrderStatusChanged(offer.OrderId, "OfferRevoked", "Đơn hàng đã được điều phối sang tài xế khác.");
            }
            await _hubContext.Clients.Group($"Shipper_{shipperId}").ReceiveNewOrderOffer(offer);
            await _hubContext.Clients.Group(TrackingHub.ADMIN_GROUP)
                .ReceiveOrderStatusChanged(offer.OrderId, "Offered", adminMessage);
        }

        public async Task NotifyOrderAcceptedAsync(int orderId, int customerId, string message)
        {
            await _hubContext.Clients.Group($"Customer_{customerId}").ReceiveOrderStatusChanged(orderId, "Accepted", message);
            await _hubContext.Clients.Group($"Order_{orderId}").ReceiveOrderStatusChanged(orderId, "Accepted", message);
            await _hubContext.Clients.Group(TrackingHub.ADMIN_GROUP).ReceiveOrderStatusChanged(orderId, "Accepted", message);

            await _customerNotificationService.CreateAndPushAsync(
                customerId, orderId, "Tài xế đã nhận đơn", message, "OrderStatus", "Accepted");
        }

        public async Task NotifyOrderRejectedAsync(int orderId, int customerId, string message)
        {
            // Chỉ gửi 1 kênh duy nhất về Customer_{customerId} để tránh App Khách hàng nhận 2 sự kiện Rejected trùng lặp
            await _hubContext.Clients.Group($"Customer_{customerId}").ReceiveOrderStatusChanged(orderId, "Rejected", message);
            await _hubContext.Clients.Group(TrackingHub.ADMIN_GROUP).ReceiveOrderStatusChanged(orderId, "Pending", message);

            await _customerNotificationService.CreateAndPushAsync(
                customerId, orderId, "Tài xế đã từ chối đơn", message, "OrderStatus", "Rejected");
        }

        public async Task NotifyOrderCancelledByCustomerAsync(int orderId, int? shipperId, int customerId, string message)
        {
            if (shipperId.HasValue && shipperId.Value > 0)
            {
                await _hubContext.Clients.Group($"Shipper_{shipperId.Value}")
                    .ReceiveOrderStatusChanged(orderId, "Returned", message);
            }
            await _hubContext.Clients.Group($"Customer_{customerId}")
                .ReceiveOrderStatusChanged(orderId, "Returned", message);
            await _hubContext.Clients.Group($"Order_{orderId}")
                .ReceiveOrderStatusChanged(orderId, "Returned", message);
            await _hubContext.Clients.Group(TrackingHub.ADMIN_GROUP)
                .ReceiveOrderStatusChanged(orderId, "Returned", message);

            await _customerNotificationService.CreateAndPushAsync(
                customerId, orderId, "Đơn hàng đã trả hàng", message, "OrderStatus", "Returned");
        }

        public async Task NotifyOrderCancelledByShipperAsync(int orderId, int customerId, string message)
        {
            await _hubContext.Clients.Group($"Customer_{customerId}")
                .ReceiveOrderStatusChanged(orderId, "ShipperCancelled", message);
            await _hubContext.Clients.Group($"Order_{orderId}")
                .ReceiveOrderStatusChanged(orderId, "ShipperCancelled", message);
            await _hubContext.Clients.Group(TrackingHub.ADMIN_GROUP)
                .ReceiveOrderStatusChanged(orderId, "ShipperCancelled", message);

            await _customerNotificationService.CreateAndPushAsync(
                customerId, orderId, "Tài xế đã hủy chuyến", message, "OrderStatus", "ShipperCancelled");
        }

        public async Task NotifyOrderCompletedAsync(int orderId, int customerId, OrderCompletedNotificationDto completedInfo, string statusMessage)
        {
            await _hubContext.Clients.Group($"Customer_{customerId}").ReceiveOrderCompleted(completedInfo);
            await _hubContext.Clients.Group($"Order_{orderId}").ReceiveOrderCompleted(completedInfo);
            await _hubContext.Clients.Group($"Customer_{customerId}").ReceiveOrderStatusChanged(orderId, "Delivered", statusMessage);
            await _hubContext.Clients.Group(TrackingHub.ADMIN_GROUP).ReceiveOrderStatusChanged(orderId, "Delivered", statusMessage);

            await _customerNotificationService.CreateAndPushAsync(
                customerId, orderId, "Giao hàng thành công", statusMessage, "OrderStatus", "Delivered");
        }

        public async Task NotifyOrderStatusChangedAsync(int orderId, int customerId, string newStatus, string title, string message)
        {
            await _hubContext.Clients.Group($"Customer_{customerId}").ReceiveOrderStatusChanged(orderId, newStatus, message);
            await _hubContext.Clients.Group($"Order_{orderId}").ReceiveOrderStatusChanged(orderId, newStatus, message);
            await _hubContext.Clients.Group(TrackingHub.ADMIN_GROUP).ReceiveOrderStatusChanged(orderId, newStatus, message);

            await _customerNotificationService.CreateAndPushAsync(
                customerId, orderId, title, message, "OrderStatus", newStatus);
        }

        public async Task NotifyChatMessageAsync(int orderId, ChatMessageDto message)
        {
            await _hubContext.Clients.Group($"Order_{orderId}").ReceiveChatMessage(message);
        }
    }
}
