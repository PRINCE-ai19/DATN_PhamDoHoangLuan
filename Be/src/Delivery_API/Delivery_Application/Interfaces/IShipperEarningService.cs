using Delivery_Application.DTOs.Common;
using Delivery_Application.DTOs.Earning;
using Delivery_Infrastructure.Persistence.Scaffolding;

namespace Delivery_Application.Interfaces
{
    public interface IShipperEarningService
    {
        /// <summary>
        /// Ghi nhận doanh thu khi đơn hàng chuyển sang trạng thái Delivered hợp lệ.
        /// Idempotent: mỗi đơn hàng chỉ được ghi nhận tối đa 1 lần.
        /// </summary>
        Task RecordOrderEarningAsync(Order order);

        Task<ShipperEarningsSummaryDto> GetSummaryByUserIdAsync(int userId);
        Task<PagedResultDto<ShipperEarningItemDto>> GetHistoryByUserIdAsync(int userId, ShipperEarningHistoryQueryDto query);
        Task<ShipperEarningDetailDto> GetDetailByUserIdAsync(int userId, int earningId);
    }
}
