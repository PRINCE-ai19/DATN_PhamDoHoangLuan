using Delivery_Application.DTOs.Common;
using Delivery_Application.DTOs.Shipper;
using Delivery_Application.Interfaces;
using Delivery_Domain.Interfaces;
using Delivery_Infrastructure.Persistence.Scaffolding;
using System;
using System.Collections.Generic;
using System.Linq;
using System.Threading.Tasks;

namespace Delivery_Application.Services
{
    public class ShipperService : IShipperService
    {
        private readonly IShipperRepository _shipperRepository;
        private readonly IUserRepository _userRepository;
        private readonly IPasswordHasher _passwordHasher;

        public ShipperService(
            IShipperRepository shipperRepository,
            IUserRepository userRepository,
            IPasswordHasher passwordHasher)
        {
            _shipperRepository = shipperRepository;
            _userRepository = userRepository;
            _passwordHasher = passwordHasher;
        }

        public async Task<PagedResultDto<ShipperResponseDto>> GetShippersAsync(ShipperFilterDto filter)
        {
            var (items, totalCount) = await _shipperRepository.GetFilteredAsync(
                filter.IsOnline,
                filter.IsAvailable,
                filter.IsActive,
                filter.VehicleType,
                filter.SearchTerm,
                filter.PageIndex,
                filter.PageSize);

            var dtos = items.Select(MapToResponseDto);
            return new PagedResultDto<ShipperResponseDto>
            {
                Items = dtos,
                TotalCount = totalCount,
                PageIndex = filter.PageIndex,
                PageSize = filter.PageSize
            };
        }

        public async Task<ShipperResponseDto> GetShipperByIdAsync(int id)
        {
            var shipper = await _shipperRepository.GetByIdAsync(id);
            if (shipper == null)
            {
                throw new KeyNotFoundException($"Không tìm thấy Shipper với ID = {id}");
            }
            return MapToResponseDto(shipper);
        }

        public async Task<ShipperResponseDto> CreateShipperByAdminAsync(CreateShipperAdminRequestDto request)
        {
            if (string.IsNullOrWhiteSpace(request.Username) || string.IsNullOrWhiteSpace(request.Password))
                throw new InvalidOperationException("Tên đăng nhập và mật khẩu không được để trống.");

            if (string.IsNullOrWhiteSpace(request.FullName) || string.IsNullOrWhiteSpace(request.PhoneNumber))
                throw new InvalidOperationException("Họ tên và số điện thoại tài xế không được để trống.");

            if (string.IsNullOrWhiteSpace(request.LicensePlate))
                throw new InvalidOperationException("Biển số xe không được để trống.");

            var existingUser = await _userRepository.GetByUsernameAsync(request.Username.Trim());
            if (existingUser != null)
                throw new InvalidOperationException("Tên đăng nhập đã tồn tại trong hệ thống.");

            if (await _shipperRepository.ExistsByPhoneAsync(request.PhoneNumber.Trim()))
                throw new InvalidOperationException("Số điện thoại này đã được đăng ký cho tài khoản khác.");

            if (!string.IsNullOrWhiteSpace(request.Email))
            {
                var existingEmail = await _userRepository.GetByEmailAsync(request.Email.Trim());
                if (existingEmail != null)
                    throw new InvalidOperationException("Địa chỉ Email này đã được sử dụng.");
            }

            if (await _shipperRepository.ExistsByLicensePlateAsync(request.LicensePlate.Trim()))
                throw new InvalidOperationException("Biển số xe này đã được đăng ký cho tài xế khác.");

            var shipperRole = await _userRepository.GetRoleByNameAsync("Shipper")
                           ?? await _userRepository.GetRoleByNameAsync("Tài Xế");

            var newUser = new User
            {
                Username = request.Username.Trim(),
                PasswordHash = _passwordHasher.HashPassword(request.Password),
                FullName = request.FullName.Trim(),
                PhoneNumber = request.PhoneNumber.Trim(),
                Email = string.IsNullOrWhiteSpace(request.Email) ? null : request.Email.Trim(),
                IsActive = true,
                CreatedAt = DateTime.UtcNow
            };

            if (shipperRole != null)
            {
                newUser.Roles.Add(shipperRole);
            }

            await _userRepository.AddAsync(newUser);

            var shipperProfile = new ShipperProfile
            {
                UserId = newUser.Id,
                VehicleType = string.IsNullOrWhiteSpace(request.VehicleType) ? "Xe máy" : request.VehicleType.Trim(),
                LicensePlate = request.LicensePlate.Trim(),
                IsOnline = false,
                IsAvailable = true,
                MaxActiveOrders = request.MaxActiveOrders > 0 ? request.MaxActiveOrders : 5,
                CurrentActiveOrders = 0,
                Rating = 5.0,
                CurrentLatitude = 10.7769,
                CurrentLongitude = 106.7009,
                LastLocationUpdate = DateTime.UtcNow
            };

            await _shipperRepository.AddAsync(shipperProfile);
            await _shipperRepository.SaveChangesAsync();

            var created = await _shipperRepository.GetByIdAsync(shipperProfile.Id);
            return MapToResponseDto(created!);
        }

        public async Task<ShipperResponseDto> UpdateShipperByAdminAsync(int shipperId, UpdateShipperAdminRequestDto request)
        {
            var shipper = await _shipperRepository.GetByIdAsync(shipperId);
            if (shipper == null)
                throw new KeyNotFoundException($"Không tìm thấy tài xế với ID = {shipperId}");

            if (string.IsNullOrWhiteSpace(request.FullName) || string.IsNullOrWhiteSpace(request.PhoneNumber))
                throw new InvalidOperationException("Họ tên và số điện thoại không được để trống.");

            if (string.IsNullOrWhiteSpace(request.LicensePlate))
                throw new InvalidOperationException("Biển số xe không được để trống.");

            if (await _shipperRepository.ExistsByPhoneAsync(request.PhoneNumber.Trim(), shipper.UserId))
                throw new InvalidOperationException("Số điện thoại này đã thuộc về một tài khoản khác.");

            if (await _shipperRepository.ExistsByLicensePlateAsync(request.LicensePlate.Trim(), shipper.Id))
                throw new InvalidOperationException("Biển số xe này đã được đăng ký cho tài xế khác.");

            shipper.User.FullName = request.FullName.Trim();
            shipper.User.PhoneNumber = request.PhoneNumber.Trim();
            shipper.User.Email = string.IsNullOrWhiteSpace(request.Email) ? null : request.Email.Trim();
            shipper.User.UpdatedAt = DateTime.UtcNow;

            shipper.VehicleType = string.IsNullOrWhiteSpace(request.VehicleType) ? "Xe máy" : request.VehicleType.Trim();
            shipper.LicensePlate = request.LicensePlate.Trim();
            if (request.MaxActiveOrders > 0)
            {
                shipper.MaxActiveOrders = request.MaxActiveOrders;
                shipper.IsAvailable = shipper.CurrentActiveOrders < shipper.MaxActiveOrders;
            }

            await _shipperRepository.SaveChangesAsync();
            return MapToResponseDto(shipper);
        }

        public async Task<ShipperResponseDto> ToggleActiveStatusAsync(int shipperId, bool isActive)
        {
            var shipper = await _shipperRepository.GetByIdAsync(shipperId);
            if (shipper == null)
                throw new KeyNotFoundException($"Không tìm thấy tài xế với ID = {shipperId}");

            shipper.User.IsActive = isActive;
            shipper.User.UpdatedAt = DateTime.UtcNow;

            if (!isActive)
            {
                // Khi khóa tài khoản tài xế, tự động chuyển sang Offline để ngừng nhận đơn mới
                shipper.IsOnline = false;
            }

            await _shipperRepository.SaveChangesAsync();
            return MapToResponseDto(shipper);
        }

        public async Task<ShipperResponseDto> UpdateStatusAsync(int shipperId, UpdateShipperStatusDto request)
        {
            var shipper = await _shipperRepository.GetByIdAsync(shipperId);
            if (shipper == null)
            {
                throw new KeyNotFoundException($"Không tìm thấy Shipper với ID = {shipperId}");
            }

            if (request.IsOnline && shipper.User != null && !shipper.User.IsActive)
            {
                throw new InvalidOperationException("Tài khoản đã bị khóa nên không thể bật trạng thái trực tuyến.");
            }

            await _shipperRepository.UpdateStatusAsync(shipperId, request.IsOnline, request.IsAvailable);
            await _shipperRepository.SaveChangesAsync();

            shipper.IsOnline = request.IsOnline;
            shipper.IsAvailable = request.IsAvailable;
            return MapToResponseDto(shipper);
        }

        public async Task<ShipperResponseDto> UpdateLocationAsync(int shipperId, UpdateShipperLocationDto request)
        {
            var shipper = await _shipperRepository.GetByIdAsync(shipperId);
            if (shipper == null)
            {
                throw new KeyNotFoundException($"Không tìm thấy Shipper với ID = {shipperId}");
            }

            await _shipperRepository.UpdateLocationAsync(shipperId, request.Latitude, request.Longitude);

            var gpsHistory = new GpsHistory
            {
                ShipperId = shipperId,
                Latitude = request.Latitude,
                Longitude = request.Longitude,
                RecordedAt = DateTime.UtcNow
            };
            await _shipperRepository.AddGpsHistoryAsync(gpsHistory);
            await _shipperRepository.SaveChangesAsync();

            shipper.CurrentLatitude = request.Latitude;
            shipper.CurrentLongitude = request.Longitude;
            shipper.LastLocationUpdate = DateTime.UtcNow;
            return MapToResponseDto(shipper);
        }

        private static bool IsActiveDeliveryStatus(string? status) =>
            !string.IsNullOrWhiteSpace(status) &&
            (status.Equals("Assigned", StringComparison.OrdinalIgnoreCase) ||
             status.Equals("Accepted", StringComparison.OrdinalIgnoreCase) ||
             status.Equals("PickingUp", StringComparison.OrdinalIgnoreCase) ||
             status.Equals("InTransit", StringComparison.OrdinalIgnoreCase));

        private static ShipperResponseDto MapToResponseDto(ShipperProfile shipper)
        {
            int deliveredCount = shipper.Orders?.Count(o => o.Status == "Delivered") ?? 0;
            int activeCount = shipper.Orders != null
                ? shipper.Orders.Count(o => IsActiveDeliveryStatus(o.Status))
                : shipper.CurrentActiveOrders;
            return new ShipperResponseDto
            {
                Id = shipper.Id,
                UserId = shipper.UserId,
                Username = shipper.User?.Username ?? string.Empty,
                FullName = shipper.User?.FullName ?? string.Empty,
                PhoneNumber = shipper.User?.PhoneNumber ?? string.Empty,
                Email = shipper.User?.Email,
                AvatarUrl = shipper.User?.AvatarUrl,
                IsActive = shipper.User?.IsActive ?? true,
                CreatedAt = shipper.User?.CreatedAt,
                VehicleType = shipper.VehicleType,
                LicensePlate = shipper.LicensePlate,
                IsOnline = shipper.IsOnline,
                IsAvailable = shipper.IsAvailable,
                CurrentLatitude = shipper.CurrentLatitude,
                CurrentLongitude = shipper.CurrentLongitude,
                LastLocationUpdate = shipper.LastLocationUpdate,
                MaxActiveOrders = shipper.MaxActiveOrders,
                CurrentActiveOrders = activeCount,
                TotalDeliveredOrders = deliveredCount,
                Rating = shipper.Rating
            };
        }
    }
}
