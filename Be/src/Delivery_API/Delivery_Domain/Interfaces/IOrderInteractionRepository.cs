using Delivery_Infrastructure.Persistence.Scaffolding;

namespace Delivery_Domain.Interfaces
{
    public interface IOrderInteractionRepository
    {
        Task<List<OrderMessage>> GetMessagesByOrderIdAsync(int orderId);
        Task AddMessageAsync(OrderMessage message);
        Task<OrderReview?> GetReviewByOrderIdAsync(int orderId);
        Task<List<OrderReview>> GetAllReviewsAsync();
        Task AddReviewAsync(OrderReview review);
        Task<double> GetAverageRatingByShipperIdAsync(int shipperId);
        Task SaveChangesAsync();
    }
}
