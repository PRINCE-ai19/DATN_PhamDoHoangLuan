using Delivery_Domain.Interfaces;
using Delivery_Infrastructure.Persistence.Scaffolding;
using Microsoft.EntityFrameworkCore;

namespace Delivery_Infrastructure.Repositories
{
    public class ShipperEarningRepository : IShipperEarningRepository
    {
        private readonly ApplicationDbContext _context;

        public ShipperEarningRepository(ApplicationDbContext context)
        {
            _context = context;
        }

        public async Task<bool> ExistsByOrderIdAsync(int orderId)
        {
            return await _context.ShipperEarnings.AnyAsync(e => e.OrderId == orderId);
        }

        public async Task<ShipperEarning?> GetByOrderIdAsync(int orderId)
        {
            return await _context.ShipperEarnings
                .Include(e => e.Order)
                .FirstOrDefaultAsync(e => e.OrderId == orderId);
        }

        public async Task<ShipperEarning?> GetByIdForShipperAsync(int id, int shipperId)
        {
            return await _context.ShipperEarnings
                .Include(e => e.Order)
                .FirstOrDefaultAsync(e => e.Id == id && e.ShipperId == shipperId);
        }

        public async Task<List<ShipperEarning>> GetAllByShipperIdAsync(int shipperId)
        {
            return await _context.ShipperEarnings
                .Where(e => e.ShipperId == shipperId)
                .OrderByDescending(e => e.CreatedAt)
                .ToListAsync();
        }

        public async Task<(List<ShipperEarning> Items, int TotalCount)> GetHistoryAsync(
            int shipperId,
            DateTime? startDate,
            DateTime? endDate,
            int pageIndex,
            int pageSize)
        {
            var query = _context.ShipperEarnings
                .Include(e => e.Order)
                .Where(e => e.ShipperId == shipperId);

            if (startDate.HasValue)
                query = query.Where(e => e.CreatedAt >= startDate.Value);

            if (endDate.HasValue)
                query = query.Where(e => e.CreatedAt <= endDate.Value);

            int totalCount = await query.CountAsync();
            var items = await query
                .OrderByDescending(e => e.CreatedAt)
                .Skip((pageIndex - 1) * pageSize)
                .Take(pageSize)
                .ToListAsync();

            return (items, totalCount);
        }

        public async Task AddAsync(ShipperEarning earning)
        {
            await _context.ShipperEarnings.AddAsync(earning);
        }

        public async Task SaveChangesAsync()
        {
            await _context.SaveChangesAsync();
        }
    }
}
