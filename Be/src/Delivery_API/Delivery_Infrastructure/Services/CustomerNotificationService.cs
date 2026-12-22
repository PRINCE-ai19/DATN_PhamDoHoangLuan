using System;
using System.Collections.Generic;
using System.Linq;
using System.Threading.Tasks;
using Delivery_Application.DTOs.Customer;
using Delivery_Application.Interfaces;
using Delivery_Infrastructure.Hubs;
using Delivery_Infrastructure.Persistence.Scaffolding;
using Microsoft.AspNetCore.SignalR;
using Microsoft.EntityFrameworkCore;

namespace Delivery_Infrastructure.Services
{
    public class CustomerNotificationService : ICustomerNotificationService
    {
        private readonly ApplicationDbContext _context;
        private readonly IHubContext<TrackingHub, ITrackingHubClient> _hubContext;

        public CustomerNotificationService(
            ApplicationDbContext context,
            IHubContext<TrackingHub, ITrackingHubClient> hubContext)
        {
            _context = context;
            _hubContext = hubContext;
        }

        public async Task<List<CustomerNotificationDto>> GetNotificationsAsync(int customerId, int limit = 50)
        {
            var safeLimit = Math.Clamp(limit, 1, 100);
            return await _context.CustomerNotifications
                .AsNoTracking()
                .Include(n => n.Order)
                .Where(n => n.CustomerId == customerId)
                .OrderByDescending(n => n.CreatedAt)
                .ThenByDescending(n => n.Id)
                .Take(safeLimit)
                .Select(n => new CustomerNotificationDto
                {
                    Id = n.Id,
                    CustomerId = n.CustomerId,
                    OrderId = n.OrderId,
                    OrderCode = n.Order != null ? n.Order.OrderCode : null,
                    Title = n.Title,
                    Content = n.Content,
                    Type = n.Type,
                    OrderStatus = n.OrderStatus,
                    IsRead = n.IsRead,
                    CreatedAt = n.CreatedAt
                })
                .ToListAsync();
        }

        public async Task<int> GetUnreadCountAsync(int customerId)
        {
            return await _context.CustomerNotifications
                .AsNoTracking()
                .CountAsync(n => n.CustomerId == customerId && !n.IsRead);
        }

        public async Task<bool> MarkAsReadAsync(int notificationId, int customerId)
        {
            var notification = await _context.CustomerNotifications
                .FirstOrDefaultAsync(n => n.Id == notificationId && n.CustomerId == customerId);
            if (notification == null) return false;

            if (!notification.IsRead)
            {
                notification.IsRead = true;
                await _context.SaveChangesAsync();
            }
            return true;
        }

        public async Task<int> MarkAllAsReadAsync(int customerId)
        {
            return await _context.CustomerNotifications
                .Where(n => n.CustomerId == customerId && !n.IsRead)
                .ExecuteUpdateAsync(setters => setters.SetProperty(n => n.IsRead, true));
        }

        public async Task<CustomerNotificationDto> CreateAndPushAsync(
            int customerId,
            int? orderId,
            string title,
            string content,
            string type = "OrderStatus",
            string? orderStatus = null)
        {
            var entity = new CustomerNotification
            {
                CustomerId = customerId,
                OrderId = orderId,
                Title = title,
                Content = content,
                Type = string.IsNullOrWhiteSpace(type) ? "OrderStatus" : type,
                OrderStatus = orderStatus,
                IsRead = false,
                CreatedAt = DateTime.UtcNow
            };

            _context.CustomerNotifications.Add(entity);
            await _context.SaveChangesAsync();

            string? orderCode = null;
            if (orderId.HasValue)
            {
                orderCode = await _context.Orders
                    .AsNoTracking()
                    .Where(o => o.Id == orderId.Value)
                    .Select(o => o.OrderCode)
                    .FirstOrDefaultAsync();
            }

            var dto = new CustomerNotificationDto
            {
                Id = entity.Id,
                CustomerId = entity.CustomerId,
                OrderId = entity.OrderId,
                OrderCode = orderCode,
                Title = entity.Title,
                Content = entity.Content,
                Type = entity.Type,
                OrderStatus = entity.OrderStatus,
                IsRead = entity.IsRead,
                CreatedAt = entity.CreatedAt
            };

            await _hubContext.Clients
                .Group($"Customer_{customerId}")
                .ReceiveCustomerNotification(dto);

            return dto;
        }
    }
}
