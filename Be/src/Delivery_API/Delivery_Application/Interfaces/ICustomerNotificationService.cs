using System.Collections.Generic;
using System.Threading.Tasks;
using Delivery_Application.DTOs.Customer;

namespace Delivery_Application.Interfaces
{
    public interface ICustomerNotificationService
    {
        Task<List<CustomerNotificationDto>> GetNotificationsAsync(int customerId, int limit = 50);
        Task<int> GetUnreadCountAsync(int customerId);
        Task<bool> MarkAsReadAsync(int notificationId, int customerId);
        Task<int> MarkAllAsReadAsync(int customerId);
        Task<CustomerNotificationDto> CreateAndPushAsync(
            int customerId,
            int? orderId,
            string title,
            string content,
            string type = "OrderStatus",
            string? orderStatus = null);
    }
}
