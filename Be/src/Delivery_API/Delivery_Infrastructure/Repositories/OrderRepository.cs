using Delivery_Domain.Interfaces;
using Delivery_Infrastructure.Persistence.Scaffolding;
using Microsoft.EntityFrameworkCore;
using System;
using System.Collections.Generic;
using System.Text;

namespace Delivery_Infrastructure.Repositories
{
    public class OrderRepository : IOrderRepository
    {
        private readonly ApplicationDbContext _context;
        public OrderRepository(ApplicationDbContext context)
        {
            _context = context;
        }
        public async Task<Order?> GetByIdAsync(int id)
        {
            return await _context.Orders
                .Include(o => o.Customer)
                    .ThenInclude(c => c.User)
                .Include(o => o.Shipper)
                    .ThenInclude(s => s!.User)
                .Include(o => o.OrderLogs)
                .FirstOrDefaultAsync(o => o.Id == id);
        }
        public async Task<Order?> GetByCodeAsync(string orderCode)
        {
            return await _context.Orders
                .Include(o => o.Customer)
                .Include(o => o.Shipper)
                .Include(o => o.OrderLogs)
                .FirstOrDefaultAsync(o => o.OrderCode == orderCode);
        }

        public async Task<(IEnumerable<Order> Items, int TotalCount)> GetFilteredAsync(string? status,int? customerId,int? shipperId, string? searchTerm, int pageIndex, int pageSize)
        {
            var query = _context.Orders
                .Include(o => o.Customer)
                    .ThenInclude(c => c.User)
                .Include(o => o.Shipper)
                    .ThenInclude(s => s!.User)
                .AsQueryable();
            //  Lọc theo trạng thái (tương thích cả đơn cũ Cancelled khi lọc theo Returned)
            if (!string.IsNullOrWhiteSpace(status))
            {
                var normalized = status.Trim().ToLower();
                if (normalized == "returned" || normalized == "cancelled")
                {
                    query = query.Where(o => o.Status.ToLower() == "returned" || o.Status.ToLower() == "cancelled");
                }
                else
                {
                    query = query.Where(o => o.Status.ToLower() == normalized);
                }
            }
            //  Lọc theo Khách hàng
            if (customerId.HasValue)
            {
                query = query.Where(o => o.CustomerId == customerId.Value);
            }
            //  Lọc theo Shipper
            if (shipperId.HasValue)
            {
                query = query.Where(o => o.ShipperId == shipperId.Value);
            }
            // Tìm kiếm từ khóa (Mã đơn, Tên hàng, SĐT người nhận)
            if (!string.IsNullOrWhiteSpace(searchTerm))
            {
                var search = searchTerm.Trim().ToLower();
                query = query.Where(o =>
                    o.OrderCode.ToLower().Contains(search) ||
                    o.PackageName.ToLower().Contains(search) ||
                    o.ReceiverPhone.Contains(search) ||
                    o.ReceiverName.ToLower().Contains(search));
            }
            int totalCount = await query.CountAsync();
            var items = await query
                .OrderByDescending(o => o.CreatedAt)
                .Skip((pageIndex - 1) * pageSize)
                .Take(pageSize)
                .ToListAsync();
            return (items, totalCount);
        }
        public async Task AddAsync(Order order)
        {
            await _context.Orders.AddAsync(order);
        }
        public async Task AddLogAsync(OrderLog log)
        {
            await _context.OrderLogs.AddAsync(log);
        }
        public async Task DeleteOrderWithDependenciesAsync(int orderId)
        {
            var logs = await _context.OrderLogs.Where(x => x.OrderId == orderId).ToListAsync();
            if (logs.Count > 0) _context.OrderLogs.RemoveRange(logs);

            var messages = await _context.OrderMessages.Where(x => x.OrderId == orderId).ToListAsync();
            if (messages.Count > 0) _context.OrderMessages.RemoveRange(messages);

            var reviews = await _context.OrderReviews.Where(x => x.OrderId == orderId).ToListAsync();
            if (reviews.Count > 0) _context.OrderReviews.RemoveRange(reviews);

            var shares = await _context.OrderShares.Where(x => x.OrderId == orderId).ToListAsync();
            if (shares.Count > 0) _context.OrderShares.RemoveRange(shares);

            var assignLogs = await _context.OrderAssignmentLogs.Where(x => x.OrderId == orderId).ToListAsync();
            if (assignLogs.Count > 0) _context.OrderAssignmentLogs.RemoveRange(assignLogs);

            var scoringLogs = await _context.WeightedScoringLogs.Where(x => x.OrderId == orderId).ToListAsync();
            if (scoringLogs.Count > 0) _context.WeightedScoringLogs.RemoveRange(scoringLogs);

            var routeDetails = await _context.RouteDetails.Where(x => x.OrderId == orderId).ToListAsync();
            if (routeDetails.Count > 0) _context.RouteDetails.RemoveRange(routeDetails);

            var earnings = await _context.ShipperEarnings.Where(x => x.OrderId == orderId).ToListAsync();
            if (earnings.Count > 0) _context.ShipperEarnings.RemoveRange(earnings);

            var order = await _context.Orders.FirstOrDefaultAsync(x => x.Id == orderId);
            if (order != null) _context.Orders.Remove(order);

            await _context.SaveChangesAsync();
        }
        public async Task SaveChangesAsync()
        {
            await _context.SaveChangesAsync();
        }
        public async Task AddWeightedScoringLogsAsync(IEnumerable<WeightedScoringLog> scoringLogs)
        {
            await _context.WeightedScoringLogs.AddRangeAsync(scoringLogs);
        }
        public async Task<List<Order>> GetActiveOrdersByShipperIdAsync(int shipperId)
        {
            // Danh sách các trạng thái đơn hàng được tính là "đang giao" cần sắp xếp thứ tự
            var activeStatuses = new[] { "assigned", "accepted", "pickingup", "intransit" };
            return await _context.Orders
                .Where(o => o.ShipperId == shipperId
                         && activeStatuses.Contains(o.Status.ToLower()))
                .OrderBy(o => o.CreatedAt)
                .ToListAsync();
        }
        public async Task AddRouteOptimizationAsync(RouteOptimization routeOptimization)
        {
            await _context.RouteOptimizations.AddAsync(routeOptimization);
        }
    }
}
