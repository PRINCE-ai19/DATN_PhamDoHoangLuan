using Delivery_Application.DTOs.Tracking;
using Delivery_Application.Interfaces;
using Delivery_Domain.Interfaces;
using Delivery_Infrastructure.Persistence.Scaffolding;
using Microsoft.AspNetCore.SignalR;
using Microsoft.Extensions.Logging;

namespace Delivery_Infrastructure.Hubs;

public class TrackingHub : Hub<ITrackingHubClient>
{
    private readonly IShipperRepository _shipperRepository;
    private readonly ILogger<TrackingHub> _logger;
    public const string ADMIN_GROUP = "WebAdmins";

    public TrackingHub(IShipperRepository shipperRepository, ILogger<TrackingHub> logger)
    {
        _shipperRepository = shipperRepository;
        _logger = logger;
    }

    public override async Task OnConnectedAsync()
    {
        _logger.LogInformation("Client kết nối thành công! ConnectionId: {ConnectionId}", Context.ConnectionId);
        await base.OnConnectedAsync();
    }

    public override async Task OnDisconnectedAsync(Exception? exception)
    {
        _logger.LogWarning("Client ngắt kết nối! ConnectionId: {ConnectionId}", Context.ConnectionId);
        await base.OnDisconnectedAsync(exception);
    }

    //  Web Admin tham gia nhóm theo dõi toàn hệ thống
    public async Task JoinAdminGroup()
    {
        await Groups.AddToGroupAsync(Context.ConnectionId, ADMIN_GROUP);
    }

    //  App Shipper tham gia nhóm riêng để nhận Popup đơn hàng mới Real-time
    public async Task JoinShipperGroup(int shipperId)
    {
        await Groups.AddToGroupAsync(Context.ConnectionId, $"Shipper_{shipperId}");
        _logger.LogInformation("Shipper {ShipperId} đã tham gia nhóm nhận đơn Real-time.", shipperId);
    }

    public async Task LeaveShipperGroup(int shipperId)
    {
        await Groups.RemoveFromGroupAsync(Context.ConnectionId, $"Shipper_{shipperId}");
    }

    //  App Khách hàng tham gia nhóm riêng để nhận thông báo Chấp nhận đơn / Hoàn thành đơn
    public async Task JoinCustomerGroup(int customerId)
    {
        await Groups.AddToGroupAsync(Context.ConnectionId, $"Customer_{customerId}");
        _logger.LogInformation("Customer {CustomerId} đã tham gia nhóm thông báo Real-time.", customerId);
    }

    //  Khách hàng & Shipper tham gia phòng đơn hàng để Chat & nhận cập nhật trạng thái
    public async Task JoinOrderTrackingGroup(int orderId)
    {
        await Groups.AddToGroupAsync(Context.ConnectionId, $"Order_{orderId}");
    }

    //  Khách hàng tham gia theo dõi GPS trực tiếp của 1 Shipper đang giao đơn cho mình
    public async Task JoinShipperTrackingGroup(int shipperId)
    {
        await Groups.AddToGroupAsync(Context.ConnectionId, $"TrackShipper_{shipperId}");
    }

    //  App Shipper gửi tọa độ GPS (từ Mock Location Android hoặc thiết bị thật)
    public async Task SendGpsLocation(GpsLocationDto location)
    {
        try
        {
            await _shipperRepository.UpdateLocationAsync(
                location.ShipperId,
                location.Latitude,
                location.Longitude);

            var gpsHistory = new GpsHistory
            {
                ShipperId = location.ShipperId,
                Latitude = location.Latitude,
                Longitude = location.Longitude,
                RecordedAt = DateTime.UtcNow
            };
            await _shipperRepository.AddGpsHistoryAsync(gpsHistory);
            await _shipperRepository.SaveChangesAsync();

            // Phát tọa độ mới nhất đồng thời cho Web Admin VÀ Khách hàng đang theo dõi Shipper này!
            await Clients.Group(ADMIN_GROUP).ReceiveGpsLocation(location);
            await Clients.Group($"TrackShipper_{location.ShipperId}").ReceiveGpsLocation(location);
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Lỗi khi xử lý vị trí GPS của Shipper ID: {ShipperId}", location.ShipperId);
        }
    }

    //  Phát thông báo thay đổi trạng thái đơn hàng
    public async Task NotifyOrderStatusChanged(int orderId, string newStatus)
    {
        string groupName = $"Order_{orderId}";
        string message = $"Đơn hàng #{orderId} đã chuyển sang trạng thái: {newStatus}";

        await Clients.Group(groupName).ReceiveOrderStatusChanged(orderId, newStatus, message);
        await Clients.Group(ADMIN_GROUP).ReceiveOrderStatusChanged(orderId, newStatus, message);
    }
}
