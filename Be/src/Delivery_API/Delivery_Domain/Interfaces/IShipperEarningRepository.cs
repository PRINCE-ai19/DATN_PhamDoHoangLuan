using Delivery_Infrastructure.Persistence.Scaffolding;

namespace Delivery_Domain.Interfaces
{
    public interface IShipperEarningRepository
    {
        Task<bool> ExistsByOrderIdAsync(int orderId);
        Task<ShipperEarning?> GetByOrderIdAsync(int orderId);
        Task<ShipperEarning?> GetByIdForShipperAsync(int id, int shipperId);
        Task<List<ShipperEarning>> GetAllByShipperIdAsync(int shipperId);
        Task<(List<ShipperEarning> Items, int TotalCount)> GetHistoryAsync(
            int shipperId,
            DateTime? startDate,
            DateTime? endDate,
            int pageIndex,
            int pageSize);
        Task AddAsync(ShipperEarning earning);
        Task SaveChangesAsync();
    }
}
