using System;
using System.Collections.Generic;
using System.Linq;
using System.Threading.Tasks;
using Delivery_Application.DTOs.Shipper;
using Delivery_Application.Interfaces;
using Delivery_Domain.Interfaces;
using Delivery_Infrastructure.Persistence.Scaffolding;

namespace Delivery_Application.Services;

public class ShipperFriendService : IShipperFriendService
{
    private readonly IShipperFriendshipRepository _friendshipRepository;
    private readonly IShipperRepository _shipperRepository;
    private readonly IShipperRealtimeNotifier _realtimeNotifier;
    private readonly IShipperFeatureService _shipperFeatureService;

    public ShipperFriendService(
        IShipperFriendshipRepository friendshipRepository,
        IShipperRepository shipperRepository,
        IShipperRealtimeNotifier realtimeNotifier,
        IShipperFeatureService shipperFeatureService)
    {
        _friendshipRepository = friendshipRepository;
        _shipperRepository = shipperRepository;
        _realtimeNotifier = realtimeNotifier;
        _shipperFeatureService = shipperFeatureService;
    }

    public async Task<ShipperFriendsOverviewDto> GetFriendsOverviewByUserIdAsync(int userId)
    {
        var currentShipper = await ResolveShipperByUserIdAsync(userId);
        var relations = await _friendshipRepository.GetAllForShipperAsync(currentShipper.Id);

        var friends = new List<ShipperFriendDto>();
        var incoming = new List<ShipperFriendRequestDto>();
        var sent = new List<ShipperFriendRequestDto>();

        foreach (var rel in relations)
        {
            bool isSender = rel.ShipperId == currentShipper.Id;
            var other = isSender ? rel.FriendShipper : rel.Shipper;
            if (other?.User == null || !other.User.IsActive)
                continue;

            if (rel.Status == "Accepted")
            {
                friends.Add(MapToFriendDto(rel, other));
            }
            else if (rel.Status == "Pending")
            {
                var reqDto = MapToRequestDto(rel, other, isIncoming: !isSender);
                if (isSender)
                    sent.Add(reqDto);
                else
                    incoming.Add(reqDto);
            }
        }

        return new ShipperFriendsOverviewDto
        {
            Friends = friends
                .OrderByDescending(f => f.CanReceiveOrder)
                .ThenByDescending(f => f.IsOnline)
                .ThenBy(f => f.FullName)
                .ToList(),
            IncomingRequests = incoming.OrderByDescending(r => r.CreatedAt).ToList(),
            SentRequests = sent.OrderByDescending(r => r.CreatedAt).ToList()
        };
    }

    public async Task<List<ShipperFriendDto>> GetOnlineAvailableFriendsByUserIdAsync(int userId)
    {
        var currentShipper = await ResolveShipperByUserIdAsync(userId);
        var accepted = await _friendshipRepository.GetAcceptedForShipperAsync(currentShipper.Id);

        var eligible = new List<ShipperFriendDto>();
        foreach (var rel in accepted)
        {
            var other = rel.ShipperId == currentShipper.Id ? rel.FriendShipper : rel.Shipper;
            if (other?.User == null)
                continue;

            bool canReceive = other.User.IsActive
                && other.IsOnline
                && other.IsAvailable
                && other.CurrentActiveOrders < other.MaxActiveOrders;

            if (canReceive)
            {
                eligible.Add(MapToFriendDto(rel, other));
            }
        }

        return eligible
            .OrderBy(f => f.CurrentActiveOrders)
            .ThenByDescending(f => f.Rating)
            .ThenBy(f => f.FullName)
            .ToList();
    }

    public async Task<List<ShipperSearchItemDto>> SearchShippersByUserIdAsync(int userId, string? keyword)
    {
        var currentShipper = await ResolveShipperByUserIdAsync(userId);
        var matched = await _friendshipRepository.SearchActiveShippersAsync(currentShipper.Id, keyword, 30);
        var myRelations = await _friendshipRepository.GetAllForShipperAsync(currentShipper.Id);

        var relationByOtherId = new Dictionary<int, ShipperFriendship>();
        foreach (var rel in myRelations)
        {
            int otherId = rel.ShipperId == currentShipper.Id ? rel.FriendShipperId : rel.ShipperId;
            relationByOtherId[otherId] = rel;
        }

        return matched.Select(s =>
        {
            string status = "None";
            int? friendshipId = null;

            if (relationByOtherId.TryGetValue(s.Id, out var rel))
            {
                friendshipId = rel.Id;
                if (rel.Status == "Accepted")
                    status = "Accepted";
                else if (rel.Status == "Blocked")
                    status = "Blocked";
                else if (rel.Status == "Pending")
                    status = rel.ShipperId == currentShipper.Id ? "PendingSent" : "PendingReceived";
            }

            return new ShipperSearchItemDto
            {
                ShipperId = s.Id,
                ShipperCode = FormatShipperCode(s.Id),
                Username = s.User.Username,
                FullName = s.User.FullName,
                VehicleType = s.VehicleType,
                LicensePlate = s.LicensePlate,
                Rating = s.Rating,
                IsOnline = s.IsOnline,
                IsAvailable = s.IsAvailable,
                FriendshipId = friendshipId,
                RelationshipStatus = status
            };
        }).ToList();
    }

    public async Task<ShipperFriendRequestDto> SendFriendRequestByUserIdAsync(int userId, int friendShipperId)
    {
        var currentShipper = await ResolveShipperByUserIdAsync(userId);

        if (friendShipperId <= 0)
            throw new ArgumentException("Mã Shipper nhận lời mời không hợp lệ.");

        if (currentShipper.Id == friendShipperId)
            throw new InvalidOperationException("Không thể gửi lời mời kết bạn cho chính mình.");

        var targetShipper = await _shipperRepository.GetByIdAsync(friendShipperId);
        if (targetShipper == null || targetShipper.User == null || !targetShipper.User.IsActive)
            throw new KeyNotFoundException("Không tìm thấy Shipper này hoặc tài khoản đã bị khóa.");

        var existing = await _friendshipRepository.GetBetweenShippersAsync(currentShipper.Id, friendShipperId);
        ShipperFriendship friendship;

        if (existing != null)
        {
            if (existing.Status == "Accepted")
                throw new InvalidOperationException("Hai bạn đã là bạn bè.");
            if (existing.Status == "Pending")
                throw new InvalidOperationException("Đã có lời mời kết bạn đang chờ xác nhận giữa hai bạn.");
            if (existing.Status == "Blocked")
                throw new InvalidOperationException("Không thể gửi lời mời kết bạn tới tài khoản này.");

            // Trường hợp trước đó bị Rejected -> cho phép gửi lại bằng cách cập nhật bản ghi hiện có
            existing.ShipperId = currentShipper.Id;
            existing.FriendShipperId = friendShipperId;
            existing.Status = "Pending";
            existing.CreatedAt = DateTime.UtcNow;
            existing.AcceptedAt = null;
            existing.UpdatedAt = DateTime.UtcNow;
            friendship = existing;
        }
        else
        {
            friendship = new ShipperFriendship
            {
                ShipperId = currentShipper.Id,
                FriendShipperId = friendShipperId,
                Status = "Pending",
                CreatedAt = DateTime.UtcNow
            };
            await _friendshipRepository.AddAsync(friendship);
        }

        await _friendshipRepository.SaveChangesAsync();

        var incomingDtoForTarget = MapToRequestDto(friendship, currentShipper, isIncoming: true);
        await _realtimeNotifier.NotifyFriendRequestAsync(targetShipper.Id, incomingDtoForTarget);

        try
        {
            await _shipperFeatureService.CreateNotificationAsync(
                targetShipper.Id,
                "Lời mời kết bạn mới",
                $"Shipper {currentShipper.User.FullName} đã gửi lời mời kết bạn cho bạn.",
                "FriendRequest",
                friendship.Id);
        }
        catch { }

        return MapToRequestDto(friendship, targetShipper, isIncoming: false);
    }

    public async Task<ShipperFriendDto> AcceptFriendRequestByUserIdAsync(int userId, int friendshipId)
    {
        var currentShipper = await ResolveShipperByUserIdAsync(userId);
        var friendship = await _friendshipRepository.GetByIdAsync(friendshipId);

        if (friendship == null)
            throw new KeyNotFoundException("Không tìm thấy lời mời kết bạn.");

        if (friendship.FriendShipperId != currentShipper.Id)
            throw new UnauthorizedAccessException("Bạn không có quyền chấp nhận lời mời kết bạn này.");

        if (friendship.Status != "Pending")
            throw new InvalidOperationException($"Lời mời kết bạn không ở trạng thái chờ xác nhận (hiện tại: {friendship.Status}).");

        friendship.Status = "Accepted";
        friendship.AcceptedAt = DateTime.UtcNow;
        friendship.UpdatedAt = DateTime.UtcNow;
        await _friendshipRepository.SaveChangesAsync();

        var dtoForSender = MapToFriendDto(friendship, currentShipper);
        await _realtimeNotifier.NotifyFriendRequestAcceptedAsync(friendship.ShipperId, dtoForSender);

        try
        {
            await _shipperFeatureService.CreateNotificationAsync(
                friendship.ShipperId,
                "Lời mời kết bạn được chấp nhận",
                $"Shipper {currentShipper.User.FullName} đã chấp nhận lời mời kết bạn của bạn.",
                "FriendAccepted",
                friendship.Id);
        }
        catch { }

        return MapToFriendDto(friendship, friendship.Shipper);
    }

    public async Task RejectFriendRequestByUserIdAsync(int userId, int friendshipId)
    {
        var currentShipper = await ResolveShipperByUserIdAsync(userId);
        var friendship = await _friendshipRepository.GetByIdAsync(friendshipId);

        if (friendship == null)
            throw new KeyNotFoundException("Không tìm thấy lời mời kết bạn.");

        if (friendship.FriendShipperId != currentShipper.Id)
            throw new UnauthorizedAccessException("Bạn không có quyền từ chối lời mời kết bạn này.");

        if (friendship.Status != "Pending")
            throw new InvalidOperationException("Lời mời kết bạn không ở trạng thái chờ xác nhận.");

        friendship.Status = "Rejected";
        friendship.UpdatedAt = DateTime.UtcNow;
        await _friendshipRepository.SaveChangesAsync();
    }

    public async Task RemoveFriendshipByUserIdAsync(int userId, int friendshipId)
    {
        var currentShipper = await ResolveShipperByUserIdAsync(userId);
        var friendship = await _friendshipRepository.GetByIdAsync(friendshipId);

        if (friendship == null)
            throw new KeyNotFoundException("Không tìm thấy quan hệ bạn bè.");

        if (friendship.ShipperId != currentShipper.Id && friendship.FriendShipperId != currentShipper.Id)
            throw new UnauthorizedAccessException("Bạn không có quyền hủy quan hệ bạn bè này.");

        _friendshipRepository.Remove(friendship);
        await _friendshipRepository.SaveChangesAsync();
    }

    private async Task<ShipperProfile> ResolveShipperByUserIdAsync(int userId)
    {
        var shipper = await _shipperRepository.GetByUserIdAsync(userId);
        if (shipper == null || shipper.User == null || !shipper.User.IsActive)
            throw new KeyNotFoundException("Không tìm thấy hồ sơ Shipper đang hoạt động cho tài khoản hiện tại.");
        return shipper;
    }

    private static string FormatShipperCode(int shipperId) => $"SHP-{shipperId:D4}";

    private static ShipperFriendDto MapToFriendDto(ShipperFriendship rel, ShipperProfile other)
    {
        bool canReceive = other.User.IsActive
            && other.IsOnline
            && other.IsAvailable
            && other.CurrentActiveOrders < other.MaxActiveOrders;

        return new ShipperFriendDto
        {
            FriendshipId = rel.Id,
            ShipperId = other.Id,
            ShipperCode = FormatShipperCode(other.Id),
            Username = other.User.Username,
            FullName = other.User.FullName,
            Phone = other.User.PhoneNumber,
            VehicleType = other.VehicleType,
            LicensePlate = other.LicensePlate,
            Rating = other.Rating,
            IsOnline = other.IsOnline,
            IsAvailable = other.IsAvailable,
            CurrentActiveOrders = other.CurrentActiveOrders,
            MaxActiveOrders = other.MaxActiveOrders,
            CanReceiveOrder = canReceive,
            Status = rel.Status,
            CreatedAt = rel.CreatedAt,
            AcceptedAt = rel.AcceptedAt
        };
    }

    private static ShipperFriendRequestDto MapToRequestDto(ShipperFriendship rel, ShipperProfile other, bool isIncoming)
    {
        return new ShipperFriendRequestDto
        {
            FriendshipId = rel.Id,
            ShipperId = other.Id,
            ShipperCode = FormatShipperCode(other.Id),
            Username = other.User.Username,
            FullName = other.User.FullName,
            VehicleType = other.VehicleType,
            LicensePlate = other.LicensePlate,
            Rating = other.Rating,
            IsOnline = other.IsOnline,
            IsAvailable = other.IsAvailable,
            Status = rel.Status,
            IsIncoming = isIncoming,
            CreatedAt = rel.CreatedAt
        };
    }
}
