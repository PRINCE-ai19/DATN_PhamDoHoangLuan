using System;
using System.Collections.Generic;
using System.Linq;
using System.Threading.Tasks;
using Delivery_Application.DTOs.Shipper;
using Delivery_Application.Interfaces;
using Delivery_Infrastructure.Hubs;
using Delivery_Infrastructure.Persistence.Scaffolding;
using Microsoft.AspNetCore.SignalR;
using Microsoft.EntityFrameworkCore;

namespace Delivery_Infrastructure.Services;

public class ShipperFeatureService : IShipperFeatureService
{
    private readonly ApplicationDbContext _context;
    private readonly IPasswordHasher _passwordHasher;
    private readonly IHubContext<TrackingHub, ITrackingHubClient> _hubContext;

    public ShipperFeatureService(
        ApplicationDbContext context,
        IPasswordHasher passwordHasher,
        IHubContext<TrackingHub, ITrackingHubClient> hubContext)
    {
        _context = context;
        _passwordHasher = passwordHasher;
        _hubContext = hubContext;
    }

    // ==========================================
    // 1. TÀI KHOẢN & HỒ SƠ CÁ NHÂN
    // ==========================================
    public async Task<ShipperProfileDetailDto> RegisterShipperAsync(RegisterShipperDto dto)
    {
        var existingUser = await _context.Users
            .FirstOrDefaultAsync(u => u.Username == dto.Username || u.PhoneNumber == dto.Phone);
        if (existingUser != null)
        {
            throw new Exception("Tên đăng nhập hoặc số điện thoại đã được đăng ký!");
        }

        var shipperRole = await _context.Roles.FirstOrDefaultAsync(r => r.RoleName == "Tài Xế" || r.RoleName == "Shipper");
        if (shipperRole == null)
        {
            shipperRole = new Role { RoleName = "Tài Xế", Description = "Nhân viên giao hàng" };
            _context.Roles.Add(shipperRole);
            await _context.SaveChangesAsync();
        }

        var user = new User
        {
            Username = dto.Username.Trim(),
            PasswordHash = _passwordHasher.HashPassword(dto.Password),
            FullName = dto.FullName.Trim(),
            PhoneNumber = dto.Phone.Trim(),
            Email = dto.Email?.Trim(),
            IsActive = true,
            CreatedAt = DateTime.UtcNow
        };
        user.Roles.Add(shipperRole);
        _context.Users.Add(user);
        await _context.SaveChangesAsync();

        var shipperProfile = new ShipperProfile
        {
            UserId = user.Id,
            VehicleType = string.IsNullOrWhiteSpace(dto.VehicleType) ? "Xe Máy" : dto.VehicleType.Trim(),
            LicensePlate = dto.LicensePlate.Trim(),
            IsOnline = false,
            IsAvailable = true,
            Rating = 5.0,
            MaxActiveOrders = 5,
            CurrentActiveOrders = 0,
            CurrentLatitude = 10.7769,
            CurrentLongitude = 106.7009,
            LastLocationUpdate = DateTime.UtcNow
        };
        _context.ShipperProfiles.Add(shipperProfile);
        await _context.SaveChangesAsync();

        return new ShipperProfileDetailDto
        {
            ShipperId = shipperProfile.Id,
            UserId = user.Id,
            Username = user.Username,
            FullName = user.FullName,
            Phone = user.PhoneNumber,
            Email = user.Email,
            VehicleType = shipperProfile.VehicleType,
            LicensePlate = shipperProfile.LicensePlate,
            Rating = shipperProfile.Rating,
            IsOnline = shipperProfile.IsOnline,
            IsAvailable = shipperProfile.IsAvailable,
            TotalCompletedOrders = 0,
            TotalEarnings = 0
        };
    }

    public async Task<ShipperProfileDetailDto> GetProfileAsync(int shipperId)
    {
        var shipper = await _context.ShipperProfiles
            .Include(s => s.User)
            .FirstOrDefaultAsync(s => s.Id == shipperId);
        if (shipper == null) throw new Exception("Không tìm thấy thông tin tài xế!");

        var completedCount = await _context.Orders
            .CountAsync(o => o.ShipperId == shipperId && o.Status == "Delivered");

        var totalEarned = await _context.ShipperEarnings
            .Where(i => i.ShipperId == shipperId)
            .SumAsync(i => (decimal?)i.ShipperEarningAmount) ?? 0;

        return new ShipperProfileDetailDto
        {
            ShipperId = shipper.Id,
            UserId = shipper.UserId,
            Username = shipper.User.Username,
            FullName = shipper.User.FullName,
            Phone = shipper.User.PhoneNumber,
            Email = shipper.User.Email,
            AvatarUrl = shipper.User.AvatarUrl,
            VehicleType = shipper.VehicleType,
            LicensePlate = shipper.LicensePlate,
            Rating = shipper.Rating,
            IsOnline = shipper.IsOnline,
            IsAvailable = shipper.IsAvailable,
            TotalCompletedOrders = completedCount,
            TotalEarnings = totalEarned
        };
    }

    public async Task<bool> UpdateProfileAsync(int shipperId, ShipperProfileUpdateDto dto)
    {
        var shipper = await _context.ShipperProfiles
            .Include(s => s.User)
            .FirstOrDefaultAsync(s => s.Id == shipperId);
        if (shipper == null) return false;

        if (!string.IsNullOrWhiteSpace(dto.FullName)) shipper.User.FullName = dto.FullName.Trim();
        if (!string.IsNullOrWhiteSpace(dto.Phone)) shipper.User.PhoneNumber = dto.Phone.Trim();
        if (!string.IsNullOrWhiteSpace(dto.LicensePlate)) shipper.LicensePlate = dto.LicensePlate.Trim();
        if (!string.IsNullOrWhiteSpace(dto.VehicleType)) shipper.VehicleType = dto.VehicleType.Trim();
        if (dto.AvatarUrl != null) shipper.User.AvatarUrl = dto.AvatarUrl.Trim();
        shipper.User.UpdatedAt = DateTime.UtcNow;

        await _context.SaveChangesAsync();
        return true;
    }

    public async Task<string?> UpdateAvatarAsync(int shipperId, string avatarUrl)
    {
        var shipper = await _context.ShipperProfiles
            .Include(s => s.User)
            .FirstOrDefaultAsync(s => s.Id == shipperId);
        if (shipper == null) return null;

        shipper.User.AvatarUrl = avatarUrl;
        shipper.User.UpdatedAt = DateTime.UtcNow;

        await _context.SaveChangesAsync();
        return avatarUrl;
    }

    public async Task<bool> ChangePasswordAsync(int shipperId, ChangePasswordDto dto)
    {
        var shipper = await _context.ShipperProfiles
            .Include(s => s.User)
            .FirstOrDefaultAsync(s => s.Id == shipperId);
        if (shipper == null) return false;

        if (!_passwordHasher.VerifyPassword(dto.OldPassword, shipper.User.PasswordHash))
        {
            throw new Exception("Mật khẩu hiện tại không chính xác!");
        }

        shipper.User.PasswordHash = _passwordHasher.HashPassword(dto.NewPassword);
        await _context.SaveChangesAsync();
        return true;
    }

    // ==========================================
    // 2. THÔNG BÁO HỆ THỐNG
    // ==========================================
    public async Task<List<ShipperNotificationDto>> GetNotificationsAsync(int shipperId)
    {
        var list = await _context.ShipperNotifications
            .Where(n => n.ShipperId == shipperId)
            .OrderByDescending(n => n.CreatedAt)
            .Take(50)
            .ToListAsync();

        return list.Select(n => new ShipperNotificationDto
        {
            Id = n.Id,
            ShipperId = n.ShipperId,
            Title = n.Title,
            Content = n.Content,
            Type = n.Type,
            ReferenceId = n.ReferenceId,
            IsRead = n.IsRead,
            CreatedAt = n.CreatedAt
        }).ToList();
    }

    public async Task<bool> MarkNotificationAsReadAsync(int notificationId)
    {
        var n = await _context.ShipperNotifications.FindAsync(notificationId);
        if (n == null) return false;
        n.IsRead = true;
        await _context.SaveChangesAsync();
        return true;
    }

    public async Task CreateNotificationAsync(int shipperId, string title, string content, string type, int? referenceId = null)
    {
        _context.ShipperNotifications.Add(new ShipperNotification
        {
            ShipperId = shipperId,
            Title = title,
            Content = content,
            Type = string.IsNullOrWhiteSpace(type) ? "System" : type,
            ReferenceId = referenceId,
            IsRead = false,
            CreatedAt = DateTime.UtcNow
        });
        await _context.SaveChangesAsync();
    }
}
