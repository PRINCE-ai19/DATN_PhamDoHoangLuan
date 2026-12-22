using Delivery_Infrastructure.Persistence.Scaffolding;

namespace Delivery_Domain.Interfaces
{
    public interface IDeliveryPricingRepository
    {
        Task<DeliveryPricingConfig?> GetActiveConfigAsync();
        Task<List<DeliveryPricingConfig>> GetAllActiveConfigsAsync();
        Task AddAsync(DeliveryPricingConfig config);
        Task SaveChangesAsync();
    }
}
