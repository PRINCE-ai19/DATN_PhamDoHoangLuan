using Delivery_Domain.Interfaces;
using Delivery_Infrastructure.Persistence.Scaffolding;
using Microsoft.EntityFrameworkCore;

namespace Delivery_Infrastructure.Repositories
{
    public class DeliveryPricingRepository : IDeliveryPricingRepository
    {
        private readonly ApplicationDbContext _context;

        public DeliveryPricingRepository(ApplicationDbContext context)
        {
            _context = context;
        }

        public async Task<DeliveryPricingConfig?> GetActiveConfigAsync()
        {
            return await _context.DeliveryPricingConfigs
                .Where(c => c.IsActive)
                .OrderByDescending(c => c.Id)
                .FirstOrDefaultAsync();
        }

        public async Task<List<DeliveryPricingConfig>> GetAllActiveConfigsAsync()
        {
            return await _context.DeliveryPricingConfigs
                .Where(c => c.IsActive)
                .ToListAsync();
        }

        public async Task AddAsync(DeliveryPricingConfig config)
        {
            await _context.DeliveryPricingConfigs.AddAsync(config);
        }

        public async Task SaveChangesAsync()
        {
            await _context.SaveChangesAsync();
        }
    }
}
