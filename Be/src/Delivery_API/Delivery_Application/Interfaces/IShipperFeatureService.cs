using System;
using System.Collections.Generic;
using System.Threading.Tasks;
using Delivery_Application.DTOs.Shipper;

namespace Delivery_Application.Interfaces;

public interface IShipperFeatureService
{
    // 1. Tài khoản & Hồ sơ cá nhân
    Task<ShipperProfileDetailDto> RegisterShipperAsync(RegisterShipperDto dto);
    Task<ShipperProfileDetailDto> GetProfileAsync(int shipperId);
    Task<bool> UpdateProfileAsync(int shipperId, ShipperProfileUpdateDto dto);
    Task<string?> UpdateAvatarAsync(int shipperId, string avatarUrl);
    Task<bool> ChangePasswordAsync(int shipperId, ChangePasswordDto dto);

    // 2. Thông Báo
    Task<List<ShipperNotificationDto>> GetNotificationsAsync(int shipperId);
    Task<bool> MarkNotificationAsReadAsync(int notificationId);
    Task CreateNotificationAsync(int shipperId, string title, string content, string type, int? referenceId = null);
}
