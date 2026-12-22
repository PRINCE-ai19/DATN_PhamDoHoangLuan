using System;
using System.Collections.Generic;
using System.Data;
using System.Linq;
using System.Threading.Tasks;
using Delivery_Application.DTOs.OrderShare;
using Delivery_Application.Interfaces;
using Delivery_Domain.Interfaces;
using Delivery_Infrastructure.Persistence.Scaffolding;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.Logging;

namespace Delivery_Infrastructure.Services;

public class OrderShareService : IOrderShareService
{
    private static readonly HashSet<string> NonShareableStatuses = new(StringComparer.OrdinalIgnoreCase)
    {
        "Delivered", "Completed", "Returned", "Cancelled", "Failed"
    };

    private readonly ApplicationDbContext _context;
    private readonly IShipperFriendshipRepository _friendshipRepository;
    private readonly IFallbackShipperSelector _fallbackSelector;
    private readonly IShipperRealtimeNotifier _realtimeNotifier;
    private readonly ICustomerNotificationService _customerNotificationService;
    private readonly ILogger<OrderShareService> _logger;
    private readonly int _responseTimeoutSeconds;

    public OrderShareService(
        ApplicationDbContext context,
        IShipperFriendshipRepository friendshipRepository,
        IFallbackShipperSelector fallbackSelector,
        IShipperRealtimeNotifier realtimeNotifier,
        ICustomerNotificationService customerNotificationService,
        IConfiguration configuration,
        ILogger<OrderShareService> logger)
    {
        _context = context;
        _friendshipRepository = friendshipRepository;
        _fallbackSelector = fallbackSelector;
        _realtimeNotifier = realtimeNotifier;
        _customerNotificationService = customerNotificationService;
        _logger = logger;

        int configured = configuration.GetValue<int>("OrderSharing:ResponseTimeoutSeconds", 30);
        _responseTimeoutSeconds = configured >= 5 ? configured : 30;
    }

    public async Task<OrderShareItemDto> CreateOrderShareByUserIdAsync(int userId, CreateOrderShareRequestDto dto)
    {
        if (dto == null || dto.OrderId <= 0 || dto.ToShipperId <= 0)
            throw new ArgumentException("Thông tin đơn hàng hoặc Shipper nhận chia sẻ không hợp lệ.");

        var fromShipper = await ResolveActiveShipperByUserIdAsync(userId);
        if (fromShipper.Id == dto.ToShipperId)
            throw new InvalidOperationException("Không thể chia sẻ đơn hàng cho chính mình.");

        var order = await _context.Orders.FirstOrDefaultAsync(o => o.Id == dto.OrderId);
        if (order == null)
            throw new KeyNotFoundException("Không tìm thấy đơn hàng.");

        if (order.ShipperId != fromShipper.Id)
            throw new UnauthorizedAccessException("Chỉ Shipper đang được phân công đơn hàng mới có quyền chia sẻ đơn này.");

        if (NonShareableStatuses.Contains(order.Status))
            throw new InvalidOperationException($"Không thể chia sẻ đơn hàng ở trạng thái {order.Status}.");

        // Kiểm tra đã kết bạn (Accepted)
        bool areFriends = await _friendshipRepository.AreFriendsAsync(fromShipper.Id, dto.ToShipperId);
        if (!areFriends)
            throw new InvalidOperationException("Chỉ có thể chia sẻ đơn hàng cho Shipper đã kết bạn.");

        // Kiểm tra bạn bè đang Online, Available, Active và đủ slot nhận đơn
        var toShipper = await _context.ShipperProfiles
            .Include(s => s.User)
            .FirstOrDefaultAsync(s => s.Id == dto.ToShipperId);

        if (toShipper == null || toShipper.User == null || !toShipper.User.IsActive)
            throw new InvalidOperationException("Shipper được chọn không tồn tại hoặc tài khoản đang bị khóa.");

        if (!toShipper.IsOnline || !toShipper.IsAvailable)
            throw new InvalidOperationException("Shipper được chọn hiện không Online hoặc không sẵn sàng nhận đơn.");

        if (toShipper.CurrentActiveOrders >= toShipper.MaxActiveOrders)
            throw new InvalidOperationException("Shipper được chọn đã đạt giới hạn số đơn hàng đang xử lý.");

        // Kiểm tra không có lời mời đang chờ cho đơn hàng này
        var hasPending = await _context.OrderShares.AnyAsync(s => s.OrderId == order.Id && s.Status == "Pending");
        if (hasPending)
            throw new InvalidOperationException("Đơn hàng này đang có lời mời chia sẻ chờ phản hồi. Vui lòng chờ hoặc hủy lời mời hiện tại.");

        // Không cho chia sẻ lại cho Shipper đã từ chối cùng đơn hàng này
        var alreadyRejected = await _context.OrderShares.AnyAsync(
            s => s.OrderId == order.Id && s.ToShipperId == toShipper.Id && s.Status == "Rejected");
        if (alreadyRejected)
            throw new InvalidOperationException($"Shipper {toShipper.User.FullName} đã từ chối đơn hàng này trước đó. Vui lòng chọn bạn bè khác.");

        var nowUtc = DateTime.UtcNow;
        var share = new OrderShare
        {
            OrderId = order.Id,
            FromShipperId = fromShipper.Id,
            ToShipperId = toShipper.Id,
            ShareType = "FriendSharing",
            Status = "Pending",
            Reason = string.IsNullOrWhiteSpace(dto.Reason) ? null : dto.Reason.Trim(),
            SharedAt = nowUtc,
            ExpiredAt = nowUtc.AddSeconds(_responseTimeoutSeconds)
        };

        _context.OrderShares.Add(share);
        order.NeedsReassignment = false;

        _context.ShipperNotifications.Add(new ShipperNotification
        {
            ShipperId = toShipper.Id,
            Title = "Lời mời chia sẻ đơn hàng",
            Content = $"Có một đơn hàng ({order.OrderCode}) được Shipper {fromShipper.User.FullName} chia sẻ với bạn.",
            Type = "OrderShared",
            ReferenceId = order.Id,
            IsRead = false,
            CreatedAt = nowUtc
        });

        _context.ShipperNotifications.Add(new ShipperNotification
        {
            ShipperId = fromShipper.Id,
            Title = "Đã chia sẻ đơn hàng",
            Content = $"Bạn đã chia sẻ đơn hàng ({order.OrderCode}) cho Shipper {toShipper.User.FullName}.",
            Type = "OrderShared",
            ReferenceId = order.Id,
            IsRead = false,
            CreatedAt = nowUtc
        });

        await _context.SaveChangesAsync();

        var itemDto = MapToShareItemDto(share, order, fromShipper, toShipper);
        await _realtimeNotifier.NotifyOrderShareReceivedAsync(toShipper.Id, itemDto);

        return itemDto;
    }

    public async Task<List<OrderShareItemDto>> GetReceivedSharesByUserIdAsync(int userId)
    {
        var currentShipper = await ResolveActiveShipperByUserIdAsync(userId);

        var list = await _context.OrderShares
            .Include(s => s.Order)
            .Include(s => s.FromShipper).ThenInclude(p => p.User)
            .Include(s => s.ToShipper).ThenInclude(p => p.User)
            .Where(s => s.ToShipperId == currentShipper.Id)
            .OrderByDescending(s => s.Status == "Pending")
            .ThenByDescending(s => s.SharedAt)
            .Take(50)
            .ToListAsync();

        return list.Select(s => MapToShareItemDto(s, s.Order, s.FromShipper, s.ToShipper)).ToList();
    }

    public async Task<List<OrderShareItemDto>> GetSentSharesByUserIdAsync(int userId)
    {
        var currentShipper = await ResolveActiveShipperByUserIdAsync(userId);

        var list = await _context.OrderShares
            .Include(s => s.Order)
            .Include(s => s.FromShipper).ThenInclude(p => p.User)
            .Include(s => s.ToShipper).ThenInclude(p => p.User)
            .Where(s => s.FromShipperId == currentShipper.Id)
            .OrderByDescending(s => s.SharedAt)
            .Take(50)
            .ToListAsync();

        return list.Select(s => MapToShareItemDto(s, s.Order, s.FromShipper, s.ToShipper)).ToList();
    }

    public async Task<OrderShareActionResultDto> AcceptOrderShareByUserIdAsync(int userId, int shareId)
    {
        var toShipper = await ResolveActiveShipperByUserIdAsync(userId);
        var nowUtc = DateTime.UtcNow;

        await using var tx = await _context.Database.BeginTransactionAsync(IsolationLevel.Serializable);
        try
        {
            var share = await _context.OrderShares
                .Include(s => s.Order)
                .Include(s => s.FromShipper).ThenInclude(p => p.User)
                .FirstOrDefaultAsync(s => s.Id == shareId);

            if (share == null)
                throw new KeyNotFoundException("Không tìm thấy lời mời chia sẻ đơn hàng.");

            if (share.ToShipperId != toShipper.Id)
                throw new UnauthorizedAccessException("Bạn không có quyền phản hồi lời mời chia sẻ đơn hàng này.");

            if (share.Status != "Pending")
                throw new InvalidOperationException($"Lời mời chia sẻ đã ở trạng thái {share.Status} và không thể chấp nhận.");

            if (share.ExpiredAt <= nowUtc)
                throw new InvalidOperationException("Lời mời chia sẻ đơn hàng đã hết thời gian phản hồi.");

            // Kiểm tra lại trạng thái của Shipper nhận ngay trong transaction
            var freshToShipper = await _context.ShipperProfiles
                .Include(s => s.User)
                .FirstOrDefaultAsync(s => s.Id == toShipper.Id);

            if (freshToShipper == null || !freshToShipper.User.IsActive || !freshToShipper.IsOnline || !freshToShipper.IsAvailable)
                throw new InvalidOperationException("Bạn cần ở trạng thái Online và Sẵn sàng (Available) để nhận đơn.");

            if (freshToShipper.CurrentActiveOrders >= freshToShipper.MaxActiveOrders)
                throw new InvalidOperationException("Bạn đã đạt giới hạn số đơn hàng đang xử lý.");

            // 1. Cập nhật có điều kiện trên OrderShares để chống race condition
            int shareUpdated = await _context.OrderShares
                .Where(s => s.Id == shareId && s.ToShipperId == toShipper.Id && s.Status == "Pending" && s.ExpiredAt > nowUtc)
                .ExecuteUpdateAsync(setters => setters
                    .SetProperty(s => s.Status, "Accepted")
                    .SetProperty(s => s.RespondedAt, nowUtc));

            if (shareUpdated != 1)
                throw new InvalidOperationException("Lời mời chia sẻ đã được xử lý hoặc đã hết hạn.");

            // 2. Cập nhật có điều kiện trên Orders: chỉ chuyển nếu đơn vẫn thuộc FromShipperId và còn hợp lệ
            int orderUpdated = await _context.Orders
                .Where(o => o.Id == share.OrderId
                            && o.ShipperId == share.FromShipperId
                            && o.Status != "Delivered"
                            && o.Status != "Completed"
                            && o.Status != "Returned"
                            && o.Status != "Cancelled"
                            && o.Status != "Failed")
                .ExecuteUpdateAsync(setters => setters
                    .SetProperty(o => o.ShipperId, toShipper.Id)
                    .SetProperty(o => o.NeedsReassignment, false)
                    .SetProperty(o => o.AssignedAt, nowUtc)
                    .SetProperty(o => o.Status, o => (o.Status == "Assigned" || o.Status == "Offered" || o.Status == "Pending") ? "Accepted" : o.Status));

            if (orderUpdated != 1)
                throw new InvalidOperationException("Đơn hàng không còn hợp lệ hoặc không còn thuộc quyền phụ trách của Shipper chia sẻ.");

            // 3. Hủy toàn bộ lời mời khác (nếu còn Pending) cho đơn hàng này
            await _context.OrderShares
                .Where(s => s.OrderId == share.OrderId && s.Id != shareId && s.Status == "Pending")
                .ExecuteUpdateAsync(setters => setters
                    .SetProperty(s => s.Status, "Cancelled")
                    .SetProperty(s => s.RespondedAt, nowUtc));

            // 4. Cập nhật số đơn đang xử lý của A (-1) và B (+1)
            await _context.ShipperProfiles
                .Where(s => s.Id == share.FromShipperId && s.CurrentActiveOrders > 0)
                .ExecuteUpdateAsync(setters => setters
                    .SetProperty(s => s.CurrentActiveOrders, s => s.CurrentActiveOrders - 1));

            await _context.ShipperProfiles
                .Where(s => s.Id == toShipper.Id)
                .ExecuteUpdateAsync(setters => setters
                    .SetProperty(s => s.CurrentActiveOrders, s => s.CurrentActiveOrders + 1));

            // 5. Ghi nhận lịch sử chuyển giao đơn hàng (OrderAssignmentLogs & OrderLogs)
            string assignmentType = share.ShareType == "AutomaticFallback" ? "AutomaticFallback" : "FriendSharing";
            string fromName = share.FromShipper?.User?.FullName ?? $"Shipper #{share.FromShipperId}";
            string toName = freshToShipper.User.FullName;

            _context.OrderAssignmentLogs.Add(new OrderAssignmentLog
            {
                OrderId = share.OrderId,
                PreviousShipperId = share.FromShipperId,
                NewShipperId = toShipper.Id,
                AssignmentType = assignmentType,
                Reason = string.IsNullOrWhiteSpace(share.Reason)
                    ? $"Chuyển giao đơn hàng từ {fromName} sang {toName} ({assignmentType})."
                    : share.Reason,
                CreatedAt = nowUtc
            });

            _context.OrderLogs.Add(new OrderLog
            {
                OrderId = share.OrderId,
                Status = (share.Order.Status == "Assigned" || share.Order.Status == "Offered" || share.Order.Status == "Pending")
                    ? "Accepted"
                    : share.Order.Status,
                UpdatedByUserId = freshToShipper.UserId,
                Timestamp = nowUtc,
                Notes = $"Đơn hàng đã được chuyển giao từ {fromName} sang {toName}."
            });

            _context.ShipperNotifications.Add(new ShipperNotification
            {
                ShipperId = share.FromShipperId,
                Title = "Đơn hàng đã được chuyển giao",
                Content = $"Shipper {toName} đã chấp nhận nhận đơn {share.Order.OrderCode}.",
                Type = "OrderTransferred",
                ReferenceId = share.OrderId,
                IsRead = false,
                CreatedAt = nowUtc
            });

            _context.ShipperNotifications.Add(new ShipperNotification
            {
                ShipperId = freshToShipper.Id,
                Title = "Đã chấp nhận đơn chia sẻ",
                Content = $"Bạn đã chấp nhận đơn {share.Order.OrderCode} được chia sẻ từ Shipper {fromName}.",
                Type = "OrderAccepted",
                ReferenceId = share.OrderId,
                IsRead = false,
                CreatedAt = nowUtc
            });

            await _context.SaveChangesAsync();
            await tx.CommitAsync();

            // Cập nhật object để map DTO & bắn SignalR sau khi commit thành công
            share.Status = "Accepted";
            share.RespondedAt = nowUtc;
            var shareDto = MapToShareItemDto(share, share.Order, share.FromShipper!, freshToShipper);

            var transferDto = new OrderTransferredNotificationDto
            {
                ShareId = share.Id,
                OrderId = share.OrderId,
                OrderCode = share.Order.OrderCode,
                PreviousShipperId = share.FromShipperId,
                PreviousShipperName = fromName,
                NewShipperId = freshToShipper.Id,
                NewShipperName = toName,
                AssignmentType = assignmentType,
                Message = $"Đơn hàng {share.Order.OrderCode} đã chuyển từ {fromName} sang {toName}.",
                TransferredAt = nowUtc
            };

            await _realtimeNotifier.NotifyOrderShareAcceptedAsync(share.FromShipperId, freshToShipper.Id, shareDto);
            await _realtimeNotifier.NotifyOrderTransferredAsync(share.FromShipperId, freshToShipper.Id, transferDto);
            await _customerNotificationService.CreateAndPushAsync(
                share.Order.CustomerId,
                share.OrderId,
                "Thay đổi tài xế giao hàng",
                $"Đơn hàng #{share.Order.OrderCode} đã được chuyển cho tài xế {toName} tiếp tục giao.",
                "OrderStatus",
                "Accepted");

            return new OrderShareActionResultDto
            {
                ShareId = share.Id,
                OrderId = share.OrderId,
                OrderCode = share.Order.OrderCode,
                Status = "Accepted",
                Message = $"Bạn đã nhận đơn hàng {share.Order.OrderCode} thành công.",
                NewShipperId = freshToShipper.Id,
                NewShipperName = toName
            };
        }
        catch
        {
            await tx.RollbackAsync();
            throw;
        }
    }

    public async Task<OrderShareActionResultDto> RejectOrderShareByUserIdAsync(int userId, int shareId)
    {
        var toShipper = await ResolveActiveShipperByUserIdAsync(userId);
        var nowUtc = DateTime.UtcNow;

        var share = await _context.OrderShares
            .Include(s => s.Order)
            .Include(s => s.FromShipper).ThenInclude(p => p.User)
            .Include(s => s.ToShipper).ThenInclude(p => p.User)
            .FirstOrDefaultAsync(s => s.Id == shareId);

        if (share == null)
            throw new KeyNotFoundException("Không tìm thấy lời mời chia sẻ đơn hàng.");

        if (share.ToShipperId != toShipper.Id)
            throw new UnauthorizedAccessException("Bạn không có quyền từ chối lời mời chia sẻ đơn hàng này.");

        int updated = await _context.OrderShares
            .Where(s => s.Id == shareId && s.ToShipperId == toShipper.Id && s.Status == "Pending")
            .ExecuteUpdateAsync(setters => setters
                .SetProperty(s => s.Status, "Rejected")
                .SetProperty(s => s.RespondedAt, nowUtc));

        if (updated != 1)
            throw new InvalidOperationException("Lời mời chia sẻ không còn ở trạng thái chờ phản hồi.");

        share.Status = "Rejected";
        share.RespondedAt = nowUtc;

        _context.OrderAssignmentLogs.Add(new OrderAssignmentLog
        {
            OrderId = share.OrderId,
            PreviousShipperId = share.FromShipperId,
            NewShipperId = share.ToShipperId,
            AssignmentType = share.ShareType == "AutomaticFallback" ? "AutomaticFallback" : "FriendSharing",
            Reason = $"Shipper {toShipper.User.FullName} đã từ chối lời mời nhận đơn {share.Order.OrderCode}.",
            CreatedAt = nowUtc
        });

        _context.ShipperNotifications.Add(new ShipperNotification
        {
            ShipperId = share.FromShipperId,
            Title = "Bạn bè đã từ chối đơn chia sẻ",
            Content = $"Shipper {toShipper.User.FullName} đã từ chối đơn {share.Order.OrderCode}. Bạn có thể chọn chia sẻ cho bạn bè khác.",
            Type = "OrderShareRejected",
            ReferenceId = share.OrderId,
            IsRead = false,
            CreatedAt = nowUtc
        });

        await _context.SaveChangesAsync();

        var rejectedDto = MapToShareItemDto(share, share.Order, share.FromShipper, share.ToShipper);
        await _realtimeNotifier.NotifyOrderShareRejectedAsync(share.FromShipperId, rejectedDto);

        // Không tự động random sang Shipper khác — giữ nguyên đơn cho Shipper đã chia sẻ để họ tự chọn bạn bè tiếp theo
        return new OrderShareActionResultDto
        {
            ShareId = share.Id,
            OrderId = share.OrderId,
            OrderCode = share.Order.OrderCode,
            Status = "Rejected",
            Message = $"Bạn đã từ chối đơn hàng {share.Order.OrderCode}. Hệ thống đã thông báo lại cho Shipper đã chia sẻ.",
            FallbackTriggered = false,
            FallbackShare = null,
            NeedsReassignment = false
        };
    }

    public async Task<OrderShareActionResultDto> CancelOrderShareByUserIdAsync(int userId, int shareId)
    {
        var fromShipper = await ResolveActiveShipperByUserIdAsync(userId);
        var nowUtc = DateTime.UtcNow;

        var share = await _context.OrderShares
            .Include(s => s.Order)
            .FirstOrDefaultAsync(s => s.Id == shareId);

        if (share == null)
            throw new KeyNotFoundException("Không tìm thấy lời mời chia sẻ đơn hàng.");

        if (share.FromShipperId != fromShipper.Id)
            throw new UnauthorizedAccessException("Chỉ Shipper đã gửi chia sẻ mới có quyền hủy lời mời này.");

        int updated = await _context.OrderShares
            .Where(s => s.Id == shareId && s.FromShipperId == fromShipper.Id && s.Status == "Pending")
            .ExecuteUpdateAsync(setters => setters
                .SetProperty(s => s.Status, "Cancelled")
                .SetProperty(s => s.RespondedAt, nowUtc));

        if (updated != 1)
            throw new InvalidOperationException("Lời mời chia sẻ không còn ở trạng thái chờ để hủy.");

        return new OrderShareActionResultDto
        {
            ShareId = share.Id,
            OrderId = share.OrderId,
            OrderCode = share.Order.OrderCode,
            Status = "Cancelled",
            Message = "Đã hủy lời mời chia sẻ đơn hàng thành công."
        };
    }

    public async Task<List<int>> GetRejectedShipperIdsForOrderAsync(int orderId)
    {
        return await _context.OrderShares
            .AsNoTracking()
            .Where(s => s.OrderId == orderId && s.Status == "Rejected")
            .Select(s => s.ToShipperId)
            .Distinct()
            .ToListAsync();
    }

    public async Task<int> ProcessExpiredSharesAsync()
    {
        var nowUtc = DateTime.UtcNow;

        var expiredShares = await _context.OrderShares
            .Include(s => s.Order)
            .Include(s => s.FromShipper).ThenInclude(p => p.User)
            .Include(s => s.ToShipper).ThenInclude(p => p.User)
            .Where(s => s.Status == "Pending" && s.ExpiredAt <= nowUtc)
            .ToListAsync();

        int processedCount = 0;

        foreach (var share in expiredShares)
        {
            // Atomic update để tránh đụng độ nếu Shipper vừa bấm Accept ở đúng thời điểm hết hạn
            int updated = await _context.OrderShares
                .Where(s => s.Id == share.Id && s.Status == "Pending" && s.ExpiredAt <= nowUtc)
                .ExecuteUpdateAsync(setters => setters
                    .SetProperty(s => s.Status, "Expired")
                    .SetProperty(s => s.RespondedAt, nowUtc));

            if (updated != 1)
                continue;

            processedCount++;
            share.Status = "Expired";
            share.RespondedAt = nowUtc;

            string toName = share.ToShipper?.User?.FullName ?? $"#{share.ToShipperId}";
            _context.OrderAssignmentLogs.Add(new OrderAssignmentLog
            {
                OrderId = share.OrderId,
                PreviousShipperId = share.FromShipperId,
                NewShipperId = share.ToShipperId,
                AssignmentType = share.ShareType == "AutomaticFallback" ? "AutomaticFallback" : "FriendSharing",
                Reason = $"Shipper {toName} không phản hồi sau {_responseTimeoutSeconds} giây (Expired).",
                CreatedAt = nowUtc
            });

            _context.ShipperNotifications.Add(new ShipperNotification
            {
                ShipperId = share.FromShipperId,
                Title = "Lời mời chia sẻ đã hết hạn",
                Content = $"Shipper {toName} không phản hồi lời mời đơn {share.Order.OrderCode}. Bạn có thể chọn chia sẻ cho bạn bè khác.",
                Type = "OrderShareExpired",
                ReferenceId = share.OrderId,
                IsRead = false,
                CreatedAt = nowUtc
            });

            await _context.SaveChangesAsync();

            var expiredDto = MapToShareItemDto(share, share.Order, share.FromShipper, share.ToShipper);
            await _realtimeNotifier.NotifyOrderShareExpiredAsync(share.FromShipperId, share.ToShipperId, expiredDto);
        }

        return processedCount;
    }

    private async Task<(OrderShareItemDto? FallbackShare, bool NeedsReassignment)> TryTriggerAutomaticFallbackAsync(
        int orderId,
        int originalShipperId,
        string? originalReason)
    {
        var order = await _context.Orders.FirstOrDefaultAsync(o => o.Id == orderId);
        if (order == null || order.ShipperId != originalShipperId || NonShareableStatuses.Contains(order.Status))
            return (null, false);

        // Nếu đã có lời mời Pending khác thì không tạo trùng
        if (await _context.OrderShares.AnyAsync(s => s.OrderId == orderId && s.Status == "Pending"))
            return (null, false);

        // Không chọn lại Shipper đã từ chối hoặc hết hạn cho cùng đơn hàng này
        var excludedShipperIds = await _context.OrderShares
            .Where(s => s.OrderId == orderId && (s.Status == "Rejected" || s.Status == "Expired"))
            .Select(s => s.ToShipperId)
            .Distinct()
            .ToListAsync();

        if (!excludedShipperIds.Contains(originalShipperId))
            excludedShipperIds.Add(originalShipperId);

        // Tìm tất cả Shipper Online & Available & Active & đủ slot trong toàn hệ thống (không giới hạn bạn bè)
        var eligibleShippers = await _context.ShipperProfiles
            .Include(s => s.User)
            .Where(s => s.IsOnline
                        && s.IsAvailable
                        && s.User.IsActive
                        && s.CurrentActiveOrders < s.MaxActiveOrders
                        && !excludedShipperIds.Contains(s.Id))
            .ToListAsync();

        var fromShipper = await _context.ShipperProfiles
            .Include(s => s.User)
            .FirstOrDefaultAsync(s => s.Id == originalShipperId);

        var selectedCandidate = _fallbackSelector.SelectCandidate(eligibleShippers, order);
        var nowUtc = DateTime.UtcNow;

        if (selectedCandidate == null)
        {
            // Không còn Shipper phù hợp -> giữ nguyên Shipper hiện tại, đánh dấu cần phân công lại, không hủy đơn
            order.NeedsReassignment = true;
            string failureReason = $"Không tìm thấy Shipper Online phù hợp để chuyển giao đơn {order.OrderCode}. Đơn vẫn được giữ cho Shipper phụ trách hiện tại và cần Admin hỗ trợ phân công lại.";

            _context.OrderAssignmentLogs.Add(new OrderAssignmentLog
            {
                OrderId = order.Id,
                PreviousShipperId = originalShipperId,
                NewShipperId = originalShipperId,
                AssignmentType = "AutomaticFallback",
                Reason = failureReason,
                CreatedAt = nowUtc
            });

            _context.ShipperNotifications.Add(new ShipperNotification
            {
                ShipperId = originalShipperId,
                Title = "Không tìm thấy Shipper nhận đơn",
                Content = failureReason,
                Type = "OrderAssignmentFailed",
                ReferenceId = order.Id,
                IsRead = false,
                CreatedAt = nowUtc
            });

            await _context.SaveChangesAsync();

            await _realtimeNotifier.NotifyOrderAssignmentFailedAsync(originalShipperId, new OrderAssignmentFailedNotificationDto
            {
                OrderId = order.Id,
                OrderCode = order.OrderCode,
                CurrentShipperId = originalShipperId,
                CurrentShipperName = fromShipper?.User?.FullName ?? $"Shipper #{originalShipperId}",
                Reason = failureReason,
                NeedsReassignment = true,
                OccurredAt = nowUtc
            });

            return (null, true);
        }

        // Tạo lời mời mới cho Shipper dự phòng được chọn
        var fallbackShare = new OrderShare
        {
            OrderId = order.Id,
            FromShipperId = originalShipperId,
            ToShipperId = selectedCandidate.Id,
            ShareType = "AutomaticFallback",
            Status = "Pending",
            Reason = string.IsNullOrWhiteSpace(originalReason)
                ? "Hệ thống tự động tìm Shipper hỗ trợ giao đơn."
                : originalReason,
            SharedAt = nowUtc,
            ExpiredAt = nowUtc.AddSeconds(_responseTimeoutSeconds)
        };

        _context.OrderShares.Add(fallbackShare);
        _context.ShipperNotifications.Add(new ShipperNotification
        {
            ShipperId = selectedCandidate.Id,
            Title = "Đơn hàng chia sẻ từ hệ thống",
            Content = $"Hệ thống đề xuất chuyển đơn {order.OrderCode} từ Shipper {fromShipper?.User?.FullName ?? "đồng nghiệp"} cho bạn.",
            Type = "OrderShared",
            ReferenceId = order.Id,
            IsRead = false,
            CreatedAt = nowUtc
        });

        await _context.SaveChangesAsync();

        var dto = MapToShareItemDto(fallbackShare, order, fromShipper!, selectedCandidate);
        await _realtimeNotifier.NotifyOrderShareReceivedAsync(selectedCandidate.Id, dto);

        return (dto, false);
    }

    private async Task<ShipperProfile> ResolveActiveShipperByUserIdAsync(int userId)
    {
        var shipper = await _context.ShipperProfiles
            .Include(s => s.User)
            .FirstOrDefaultAsync(s => s.UserId == userId);

        if (shipper == null || shipper.User == null || !shipper.User.IsActive)
            throw new KeyNotFoundException("Không tìm thấy hồ sơ Shipper đang hoạt động cho tài khoản hiện tại.");

        return shipper;
    }

    private static string FormatShipperCode(int shipperId) => $"SHP-{shipperId:D4}";

    /// <summary>
    /// Ẩn số nhà / địa chỉ chi tiết trước khi Shipper mới xác nhận nhận đơn; chỉ hiển thị khu vực (Phường/Quận/TP).
    /// </summary>
    private static string MaskAddressToArea(string? fullAddress)
    {
        if (string.IsNullOrWhiteSpace(fullAddress))
            return "Khu vực chưa xác định";

        var parts = fullAddress
            .Split(',', StringSplitOptions.RemoveEmptyEntries)
            .Select(p => p.Trim())
            .Where(p => !string.IsNullOrWhiteSpace(p))
            .ToList();

        if (parts.Count >= 2)
            return string.Join(", ", parts.TakeLast(2));

        return "Khu vực nội thành";
    }

    private static OrderShareItemDto MapToShareItemDto(
        OrderShare share,
        Order order,
        ShipperProfile? fromShipper,
        ShipperProfile? toShipper)
    {
        int remaining = share.Status == "Pending"
            ? Math.Max(0, (int)Math.Ceiling((share.ExpiredAt - DateTime.UtcNow).TotalSeconds))
            : 0;

        string fromName = fromShipper?.User?.FullName ?? $"Shipper #{share.FromShipperId}";
        string toName = toShipper?.User?.FullName ?? $"Shipper #{share.ToShipperId}";

        return new OrderShareItemDto
        {
            Id = share.Id,
            OrderId = share.OrderId,
            OrderCode = order.OrderCode,
            FromShipperId = share.FromShipperId,
            FromShipperCode = FormatShipperCode(share.FromShipperId),
            FromShipperName = fromName,
            ToShipperId = share.ToShipperId,
            ToShipperCode = FormatShipperCode(share.ToShipperId),
            ToShipperName = toName,
            ShareType = share.ShareType,
            Status = share.Status,
            Reason = share.Reason,
            EstimatedDistanceKm = Math.Round(order.EstimatedDistanceKm ?? 0, 2),
            EstimatedShippingFee = order.ShippingFee,
            PickupArea = MaskAddressToArea(order.PickupAddress),
            DeliveryArea = MaskAddressToArea(order.DeliveryAddress),
            Message = share.ShareType == "AutomaticFallback"
                ? $"Hệ thống tự động đề xuất đơn {order.OrderCode} (từ Shipper {fromName}) cho bạn."
                : $"Có một đơn hàng được Shipper {fromName} chia sẻ với bạn.",
            SharedAt = share.SharedAt,
            RespondedAt = share.RespondedAt,
            ExpiredAt = share.ExpiredAt,
            RemainingSeconds = remaining
        };
    }
}
