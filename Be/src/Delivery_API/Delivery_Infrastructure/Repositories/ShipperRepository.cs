using Delivery_Domain.Interfaces;
using Delivery_Infrastructure.Persistence.Scaffolding;
using Microsoft.EntityFrameworkCore;
using System;
using System.Collections.Generic;
using System.Linq;
using System.Threading.Tasks;

namespace Delivery_Infrastructure.Repositories
{
    public class ShipperRepository : IShipperRepository
    {
        private readonly ApplicationDbContext _context;

        public ShipperRepository(ApplicationDbContext context)
        {
            _context = context;
        }

        public async Task<ShipperProfile?> GetByIdAsync(int id)
        {
            return await _context.ShipperProfiles
                .Include(s => s.User)
                .Include(s => s.Orders)
                .FirstOrDefaultAsync(s => s.Id == id);
        }

        public async Task<ShipperProfile?> GetByUserIdAsync(int userId)
        {
            return await _context.ShipperProfiles
                .Include(s => s.User)
                .Include(s => s.Orders)
                .FirstOrDefaultAsync(s => s.UserId == userId);
        }

        public async Task<(IEnumerable<ShipperProfile> Items, int TotalCount)> GetFilteredAsync(
            bool? isOnline,
            bool? isAvailable,
            bool? isActive,
            string? vehicleType,
            string? searchTerm,
            int pageIndex,
            int pageSize)
        {
            var query = _context.ShipperProfiles
                .Include(s => s.User)
                .Include(s => s.Orders)
                .AsQueryable();

            if (isOnline.HasValue)
            {
                query = query.Where(s => s.IsOnline == isOnline.Value);
            }

            if (isAvailable.HasValue)
            {
                query = query.Where(s => s.IsAvailable == isAvailable.Value);
            }

            if (isActive.HasValue)
            {
                query = query.Where(s => s.User.IsActive == isActive.Value);
            }

            if (!string.IsNullOrWhiteSpace(vehicleType))
            {
                var vt = vehicleType.Trim().ToLower();
                query = query.Where(s => s.VehicleType.ToLower().Contains(vt));
            }

            if (!string.IsNullOrWhiteSpace(searchTerm))
            {
                var search = searchTerm.Trim().ToLower();
                query = query.Where(s =>
                    s.User.FullName.ToLower().Contains(search) ||
                    s.User.Username.ToLower().Contains(search) ||
                    s.User.PhoneNumber.Contains(search) ||
                    s.LicensePlate.ToLower().Contains(search));
            }

            int totalCount = await query.CountAsync();
            var items = await query
                .OrderByDescending(s => s.User.IsActive)
                .ThenByDescending(s => s.IsOnline)
                .ThenByDescending(s => s.Id)
                .Skip((pageIndex - 1) * pageSize)
                .Take(pageSize)
                .ToListAsync();

            return (items, totalCount);
        }

        public async Task<bool> ExistsByLicensePlateAsync(string licensePlate, int? excludeShipperId = null)
        {
            var norm = licensePlate.Trim().ToLower();
            return await _context.ShipperProfiles.AnyAsync(s =>
                s.LicensePlate.ToLower() == norm &&
                (!excludeShipperId.HasValue || s.Id != excludeShipperId.Value));
        }

        public async Task<bool> ExistsByPhoneAsync(string phoneNumber, int? excludeUserId = null)
        {
            var norm = phoneNumber.Trim();
            return await _context.Users.AnyAsync(u =>
                u.PhoneNumber == norm &&
                (!excludeUserId.HasValue || u.Id != excludeUserId.Value));
        }

        public async Task AddAsync(ShipperProfile shipperProfile)
        {
            await _context.ShipperProfiles.AddAsync(shipperProfile);
        }

        public async Task UpdateStatusAsync(int shipperId, bool isOnline, bool isAvailable)
        {
            var shipper = await _context.ShipperProfiles.FindAsync(shipperId);
            if (shipper != null)
            {
                shipper.IsOnline = isOnline;
                shipper.IsAvailable = isAvailable;
            }
        }

        public async Task UpdateLocationAsync(int shipperId, double latitude, double longitude)
        {
            var shipper = await _context.ShipperProfiles.FindAsync(shipperId);
            if (shipper != null)
            {
                shipper.CurrentLatitude = latitude;
                shipper.CurrentLongitude = longitude;
                shipper.LastLocationUpdate = DateTime.UtcNow;
            }
        }

        public async Task AddGpsHistoryAsync(GpsHistory gpsHistory)
        {
            await _context.GpsHistories.AddAsync(gpsHistory);
        }

        public async Task SaveChangesAsync()
        {
            await _context.SaveChangesAsync();
        }

        private static readonly HashSet<string> ActiveOrderStatuses = new(StringComparer.OrdinalIgnoreCase)
        {
            "Assigned", "Accepted", "PickingUp", "InTransit"
        };

        public async Task<List<ShipperProfile>> GetCandidateShippersAsync()
        {
            var candidates = await _context.ShipperProfiles
                .AsNoTracking()
                .Include(s => s.User)
                .Include(s => s.Orders)
                .Where(s => s.User.IsActive == true
                         && s.IsOnline == true
                         && s.IsAvailable == true
                         && s.CurrentLatitude.HasValue
                         && s.CurrentLongitude.HasValue)
                .ToListAsync();

            var eligible = new List<ShipperProfile>();
            foreach (var shipper in candidates)
            {
                int realActiveCount = shipper.Orders?.Count(o => ActiveOrderStatuses.Contains(o.Status)) ?? 0;
                int maxOrders = shipper.MaxActiveOrders > 0 ? shipper.MaxActiveOrders : 5;
                shipper.CurrentActiveOrders = realActiveCount;

                if (realActiveCount < maxOrders)
                {
                    eligible.Add(shipper);
                }
            }

            return eligible;
        }
    }
}
