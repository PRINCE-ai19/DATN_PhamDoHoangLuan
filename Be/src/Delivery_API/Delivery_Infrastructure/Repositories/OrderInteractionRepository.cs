using Delivery_Domain.Interfaces;
using Delivery_Infrastructure.Persistence.Scaffolding;
using Microsoft.EntityFrameworkCore;

namespace Delivery_Infrastructure.Repositories
{
    public class OrderInteractionRepository : IOrderInteractionRepository
    {
        private readonly ApplicationDbContext _context;

        public OrderInteractionRepository(ApplicationDbContext context)
        {
            _context = context;
        }

        public async Task<List<OrderMessage>> GetMessagesByOrderIdAsync(int orderId)
        {
            return await _context.OrderMessages
                .Include(m => m.SenderUser)
                .Where(m => m.OrderId == orderId)
                .OrderBy(m => m.SentAt)
                .ToListAsync();
        }

        public async Task AddMessageAsync(OrderMessage message)
        {
            await _context.OrderMessages.AddAsync(message);
        }

        public async Task<OrderReview?> GetReviewByOrderIdAsync(int orderId)
        {
            return await _context.OrderReviews
                .FirstOrDefaultAsync(r => r.OrderId == orderId);
        }

        public async Task<List<OrderReview>> GetAllReviewsAsync()
        {
            return await _context.OrderReviews
                .Include(r => r.Order)
                .Include(r => r.Shipper).ThenInclude(s => s.User)
                .Include(r => r.Customer).ThenInclude(c => c.User)
                .OrderByDescending(r => r.CreatedAt)
                .ToListAsync();
        }

        public async Task AddReviewAsync(OrderReview review)
        {
            await _context.OrderReviews.AddAsync(review);
        }

        public async Task<double> GetAverageRatingByShipperIdAsync(int shipperId)
        {
            return await _context.OrderReviews
                .Where(r => r.ShipperId == shipperId)
                .AverageAsync(r => (double)r.Rating);
        }

        public async Task SaveChangesAsync()
        {
            await _context.SaveChangesAsync();
        }
    }
}
