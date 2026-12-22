using System.Collections.Generic;
using System.Threading.Tasks;
using Delivery_Application.DTOs.Shipper;

namespace Delivery_Application.Interfaces;

public interface IShipperFriendService
{
    Task<ShipperFriendsOverviewDto> GetFriendsOverviewByUserIdAsync(int userId);
    Task<List<ShipperFriendDto>> GetOnlineAvailableFriendsByUserIdAsync(int userId);
    Task<List<ShipperSearchItemDto>> SearchShippersByUserIdAsync(int userId, string? keyword);
    Task<ShipperFriendRequestDto> SendFriendRequestByUserIdAsync(int userId, int friendShipperId);
    Task<ShipperFriendDto> AcceptFriendRequestByUserIdAsync(int userId, int friendshipId);
    Task RejectFriendRequestByUserIdAsync(int userId, int friendshipId);
    Task RemoveFriendshipByUserIdAsync(int userId, int friendshipId);
}
