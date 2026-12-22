using Delivery_Infrastructure.Persistence.Scaffolding;
using System.Collections.Generic;
using System.Threading.Tasks;

namespace Delivery_Domain.Interfaces
{
    public interface IShipperRepository
    {
        Task<ShipperProfile?> GetByIdAsync(int id);
        Task<ShipperProfile?> GetByUserIdAsync(int userId);
        Task<(IEnumerable<ShipperProfile> Items, int TotalCount)> GetFilteredAsync(
            bool? isOnline,
            bool? isAvailable,
            bool? isActive,
            string? vehicleType,
            string? searchTerm,
            int pageIndex,
            int pageSize);
        Task<bool> ExistsByLicensePlateAsync(string licensePlate, int? excludeShipperId = null);
        Task<bool> ExistsByPhoneAsync(string phoneNumber, int? excludeUserId = null);
        Task AddAsync(ShipperProfile shipperProfile);
        Task UpdateStatusAsync(int shipperId, bool isOnline, bool isAvailable);
        Task UpdateLocationAsync(int shipperId, double latitude, double longitude);
        Task AddGpsHistoryAsync(GpsHistory gpsHistory);
        Task SaveChangesAsync();
        Task<List<ShipperProfile>> GetCandidateShippersAsync();
    }
}
