using System.Threading.Tasks;
using Delivery_Application.DTOs.OrderShare;
using Delivery_Application.DTOs.Shipper;

namespace Delivery_Application.Interfaces;

public interface IShipperRealtimeNotifier
{
    Task NotifyFriendRequestAsync(int targetShipperId, ShipperFriendRequestDto request);
    Task NotifyFriendRequestAcceptedAsync(int requesterShipperId, ShipperFriendDto acceptedFriend);

    Task NotifyOrderShareReceivedAsync(int toShipperId, OrderShareItemDto share);
    Task NotifyOrderShareAcceptedAsync(int fromShipperId, int toShipperId, OrderShareItemDto share);
    Task NotifyOrderShareRejectedAsync(int fromShipperId, OrderShareItemDto share);
    Task NotifyOrderShareExpiredAsync(int fromShipperId, int toShipperId, OrderShareItemDto share);
    Task NotifyOrderTransferredAsync(int previousShipperId, int newShipperId, OrderTransferredNotificationDto transfer);
    Task NotifyOrderAssignmentFailedAsync(int currentShipperId, OrderAssignmentFailedNotificationDto failure);
}
