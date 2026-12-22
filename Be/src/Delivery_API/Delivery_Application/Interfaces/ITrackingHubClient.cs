using System.Threading.Tasks;
using Delivery_Application.DTOs.Customer;
using Delivery_Application.DTOs.OrderShare;
using Delivery_Application.DTOs.Shipper;
using Delivery_Application.DTOs.Tracking;

namespace Delivery_Application.Interfaces
{
    public interface ITrackingHubClient
    {
        // Cập nhật tọa độ GPS thời gian thực cho Web Admin & App Khách hàng
        Task ReceiveGpsLocation(GpsLocationDto location);

        // Cập nhật trạng thái đơn hàng (Accepted, PickingUp, InTransit, Delivered, Rejected...)
        Task ReceiveOrderStatusChanged(int orderId, string newStatus, string message);

        // Bắn Popup đơn hàng mới Real-time tới App Shipper
        Task ReceiveNewOrderOffer(OrderOfferNotificationDto offer);

        // Tin nhắn Chat Real-time 2 chiều giữa Khách hàng và Tài xế
        Task ReceiveChatMessage(ChatMessageDto chatMessage);

        // Bắn thông báo hoàn thành chuyến tới App Khách hàng để mở hộp thoại Đánh giá sao
        Task ReceiveOrderCompleted(OrderCompletedNotificationDto completedInfo);

        // === Sự kiện Kết bạn giữa các Shipper ===
        Task ReceiveFriendRequest(ShipperFriendRequestDto request);
        Task FriendRequestAccepted(ShipperFriendDto acceptedFriend);

        // === Sự kiện Chia sẻ đơn hàng & Chuyển giao đơn ===
        Task ReceiveOrderShare(OrderShareItemDto share);
        Task OrderShareAccepted(OrderShareItemDto share);
        Task OrderShareRejected(OrderShareItemDto share);
        Task OrderShareExpired(OrderShareItemDto share);
        Task OrderTransferred(OrderTransferredNotificationDto transfer);
        Task OrderAssignmentFailed(OrderAssignmentFailedNotificationDto failure);

        // Thông báo đơn hàng lưu DB đẩy Real-time tới App Khách hàng
        Task ReceiveCustomerNotification(CustomerNotificationDto notification);

        // Thông báo chung
        Task ReceiveNotification(string title, string message);
    }
}
