using System.Collections.Generic;
using System.Threading.Tasks;
using Delivery_Application.DTOs.OrderShare;

namespace Delivery_Application.Interfaces;

public interface IOrderShareService
{
    Task<OrderShareItemDto> CreateOrderShareByUserIdAsync(int userId, CreateOrderShareRequestDto dto);
    Task<List<OrderShareItemDto>> GetReceivedSharesByUserIdAsync(int userId);
    Task<List<OrderShareItemDto>> GetSentSharesByUserIdAsync(int userId);
    Task<OrderShareActionResultDto> AcceptOrderShareByUserIdAsync(int userId, int shareId);
    Task<OrderShareActionResultDto> RejectOrderShareByUserIdAsync(int userId, int shareId);
    Task<OrderShareActionResultDto> CancelOrderShareByUserIdAsync(int userId, int shareId);
    Task<List<int>> GetRejectedShipperIdsForOrderAsync(int orderId);
    Task<int> ProcessExpiredSharesAsync();
}
