using System;
using System.Collections.Generic;
using System.Linq;
using System.Threading.Tasks;
using Delivery_Domain.Interfaces;
using Delivery_Infrastructure.Persistence.Scaffolding;
using Microsoft.EntityFrameworkCore;

namespace Delivery_Infrastructure.Repositories;

public class ShipperFriendshipRepository : IShipperFriendshipRepository
{
    private readonly ApplicationDbContext _context;

    public ShipperFriendshipRepository(ApplicationDbContext context)
    {
        _context = context;
    }

    public async Task<ShipperFriendship?> GetByIdAsync(int id)
    {
        return await _context.ShipperFriendships
            .Include(f => f.Shipper).ThenInclude(s => s.User)
            .Include(f => f.FriendShipper).ThenInclude(s => s.User)
            .FirstOrDefaultAsync(f => f.Id == id);
    }

    public async Task<ShipperFriendship?> GetBetweenShippersAsync(int shipperIdA, int shipperIdB)
    {
        return await _context.ShipperFriendships
            .Include(f => f.Shipper).ThenInclude(s => s.User)
            .Include(f => f.FriendShipper).ThenInclude(s => s.User)
            .FirstOrDefaultAsync(f =>
                (f.ShipperId == shipperIdA && f.FriendShipperId == shipperIdB) ||
                (f.ShipperId == shipperIdB && f.FriendShipperId == shipperIdA));
    }

    public async Task<List<ShipperFriendship>> GetAllForShipperAsync(int shipperId)
    {
        return await _context.ShipperFriendships
            .Include(f => f.Shipper).ThenInclude(s => s.User)
            .Include(f => f.FriendShipper).ThenInclude(s => s.User)
            .Where(f => (f.ShipperId == shipperId || f.FriendShipperId == shipperId) &&
                        (f.Status == "Accepted" || f.Status == "Pending"))
            .OrderByDescending(f => f.AcceptedAt ?? f.CreatedAt)
            .ToListAsync();
    }

    public async Task<List<ShipperFriendship>> GetAcceptedForShipperAsync(int shipperId)
    {
        return await _context.ShipperFriendships
            .Include(f => f.Shipper).ThenInclude(s => s.User)
            .Include(f => f.FriendShipper).ThenInclude(s => s.User)
            .Where(f => (f.ShipperId == shipperId || f.FriendShipperId == shipperId) &&
                        f.Status == "Accepted")
            .OrderByDescending(f => f.AcceptedAt ?? f.CreatedAt)
            .ToListAsync();
    }

    public async Task<bool> AreFriendsAsync(int shipperIdA, int shipperIdB)
    {
        return await _context.ShipperFriendships.AnyAsync(f =>
            f.Status == "Accepted" &&
            ((f.ShipperId == shipperIdA && f.FriendShipperId == shipperIdB) ||
             (f.ShipperId == shipperIdB && f.FriendShipperId == shipperIdA)));
    }

    public async Task<List<ShipperProfile>> SearchActiveShippersAsync(int excludeShipperId, string? keyword, int limit = 30)
    {
        var query = _context.ShipperProfiles
            .Include(s => s.User)
            .Where(s => s.Id != excludeShipperId && s.User.IsActive);

        if (!string.IsNullOrWhiteSpace(keyword))
        {
            var term = keyword.Trim();
            var upperTerm = term.ToUpper();
            int? parsedId = null;

            if (int.TryParse(term, out int directId))
            {
                parsedId = directId;
            }
            else if (upperTerm.StartsWith("SHP-") && int.TryParse(upperTerm[4..], out int codeId))
            {
                parsedId = codeId;
            }

            query = query.Where(s =>
                s.User.FullName.Contains(term) ||
                s.User.Username.Contains(term) ||
                s.LicensePlate.Contains(term) ||
                (parsedId.HasValue && s.Id == parsedId.Value));
        }

        return await query
            .OrderByDescending(s => s.IsOnline)
            .ThenByDescending(s => s.IsAvailable)
            .ThenBy(s => s.User.FullName)
            .Take(limit)
            .ToListAsync();
    }

    public async Task AddAsync(ShipperFriendship friendship)
    {
        await _context.ShipperFriendships.AddAsync(friendship);
    }

    public void Remove(ShipperFriendship friendship)
    {
        _context.ShipperFriendships.Remove(friendship);
    }

    public async Task SaveChangesAsync()
    {
        await _context.SaveChangesAsync();
    }
}
