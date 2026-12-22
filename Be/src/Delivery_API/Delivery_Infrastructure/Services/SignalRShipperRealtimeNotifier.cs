using System.Threading.Tasks;
using Delivery_Application.DTOs.OrderShare;
using Delivery_Application.DTOs.Shipper;
using Delivery_Application.Interfaces;
using Delivery_Infrastructure.Hubs;
using Microsoft.AspNetCore.SignalR;

namespace Delivery_Infrastructure.Services;

public class SignalRShipperRealtimeNotifier : IShipperRealtimeNotifier
{
    private readonly IHubContext<TrackingHub, ITrackingHubClient> _hubContext;

    public SignalRShipperRealtimeNotifier(IHubContext<TrackingHub, ITrackingHubClient> hubContext)
    {
        _hubContext = hubContext;
    }

    public async Task NotifyFriendRequestAsync(int targetShipperId, ShipperFriendRequestDto request)
    {
        await _hubContext.Clients.Group($"Shipper_{targetShipperId}")
            .ReceiveFriendRequest(request);
    }

    public async Task NotifyFriendRequestAcceptedAsync(int requesterShipperId, ShipperFriendDto acceptedFriend)
    {
        await _hubContext.Clients.Group($"Shipper_{requesterShipperId}")
            .FriendRequestAccepted(acceptedFriend);
    }

    public async Task NotifyOrderShareReceivedAsync(int toShipperId, OrderShareItemDto share)
    {
        await _hubContext.Clients.Group($"Shipper_{toShipperId}")
            .ReceiveOrderShare(share);
    }

    public async Task NotifyOrderShareAcceptedAsync(int fromShipperId, int toShipperId, OrderShareItemDto share)
    {
        await _hubContext.Clients.Group($"Shipper_{fromShipperId}")
            .OrderShareAccepted(share);
        await _hubContext.Clients.Group($"Shipper_{toShipperId}")
            .OrderShareAccepted(share);
    }

    public async Task NotifyOrderShareRejectedAsync(int fromShipperId, OrderShareItemDto share)
    {
        await _hubContext.Clients.Group($"Shipper_{fromShipperId}")
            .OrderShareRejected(share);
    }

    public async Task NotifyOrderShareExpiredAsync(int fromShipperId, int toShipperId, OrderShareItemDto share)
    {
        await _hubContext.Clients.Group($"Shipper_{fromShipperId}")
            .OrderShareExpired(share);
        await _hubContext.Clients.Group($"Shipper_{toShipperId}")
            .OrderShareExpired(share);
    }

    public async Task NotifyOrderTransferredAsync(int previousShipperId, int newShipperId, OrderTransferredNotificationDto transfer)
    {
        await _hubContext.Clients.Group($"Shipper_{previousShipperId}")
            .OrderTransferred(transfer);
        await _hubContext.Clients.Group($"Shipper_{newShipperId}")
            .OrderTransferred(transfer);
        await _hubContext.Clients.Group($"Order_{transfer.OrderId}")
            .ReceiveOrderStatusChanged(transfer.OrderId, "Accepted", transfer.Message);
        await _hubContext.Clients.Group(TrackingHub.ADMIN_GROUP)
            .OrderTransferred(transfer);
    }

    public async Task NotifyOrderAssignmentFailedAsync(int currentShipperId, OrderAssignmentFailedNotificationDto failure)
    {
        await _hubContext.Clients.Group($"Shipper_{currentShipperId}")
            .OrderAssignmentFailed(failure);
        await _hubContext.Clients.Group(TrackingHub.ADMIN_GROUP)
            .OrderAssignmentFailed(failure);
    }
}
