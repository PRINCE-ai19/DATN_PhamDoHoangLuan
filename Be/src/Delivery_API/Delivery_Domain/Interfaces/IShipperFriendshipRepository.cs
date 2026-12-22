using System.Collections.Generic;
using System.Threading.Tasks;
using Delivery_Infrastructure.Persistence.Scaffolding;

namespace Delivery_Domain.Interfaces;

public interface IShipperFriendshipRepository
{
    Task<ShipperFriendship?> GetByIdAsync(int id);
    Task<ShipperFriendship?> GetBetweenShippersAsync(int shipperIdA, int shipperIdB);
    Task<List<ShipperFriendship>> GetAllForShipperAsync(int shipperId);
    Task<List<ShipperFriendship>> GetAcceptedForShipperAsync(int shipperId);
    Task<bool> AreFriendsAsync(int shipperIdA, int shipperIdB);
    Task<List<ShipperProfile>> SearchActiveShippersAsync(int excludeShipperId, string? keyword, int limit = 30);
    Task AddAsync(ShipperFriendship friendship);
    void Remove(ShipperFriendship friendship);
    Task SaveChangesAsync();
}
