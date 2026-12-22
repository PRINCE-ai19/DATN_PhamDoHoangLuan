using Delivery_Application.DTOs.Common;
using Delivery_Application.DTOs.Earning;
using Delivery_Application.Interfaces;
using Delivery_Domain.Interfaces;
using Delivery_Infrastructure.Persistence.Scaffolding;

namespace Delivery_Application.Services
{
    public class ShipperEarningService : IShipperEarningService
    {
        // Tỷ lệ phí nền tảng (phiên bản 1 = 0%: Shipper hưởng 100% DeliveryFee; dễ dàng mở rộng sau này)
        private const decimal PlatformFeeRate = 0m;
        private static readonly TimeSpan VietnamOffset = TimeSpan.FromHours(7);

        private readonly IShipperEarningRepository _earningRepository;
        private readonly IShipperRepository _shipperRepository;

        public ShipperEarningService(
            IShipperEarningRepository earningRepository,
            IShipperRepository shipperRepository)
        {
            _earningRepository = earningRepository;
            _shipperRepository = shipperRepository;
        }

        public async Task RecordOrderEarningAsync(Order order)
        {
            if (order == null || !order.ShipperId.HasValue)
                return;

            // Chỉ ghi nhận khi đơn hàng ở trạng thái Delivered / Completed hợp lệ
            bool isCompleted =
                order.Status.Equals("Delivered", StringComparison.OrdinalIgnoreCase) ||
                order.Status.Equals("Completed", StringComparison.OrdinalIgnoreCase);

            if (!isCompleted)
                return;

            // Đảm bảo idempotent: mỗi đơn hàng chỉ ghi nhận thu nhập đúng 1 lần
            if (await _earningRepository.ExistsByOrderIdAsync(order.Id))
                return;

            decimal deliveryFee = order.ShippingFee > 0 ? order.ShippingFee : 0m;
            decimal platformFee = Math.Round(deliveryFee * PlatformFeeRate, 0, MidpointRounding.AwayFromZero);
            decimal shipperEarningAmount = Math.Max(0m, deliveryFee - platformFee);
            double distanceKm = Math.Round(order.EstimatedDistanceKm ?? 0, 2);

            var earning = new ShipperEarning
            {
                ShipperId = order.ShipperId.Value,
                OrderId = order.Id,
                DeliveryFee = deliveryFee,
                ShipperEarningAmount = shipperEarningAmount,
                PlatformFee = platformFee,
                DistanceKm = distanceKm,
                CreatedAt = order.DeliveredAt ?? DateTime.UtcNow
            };

            try
            {
                await _earningRepository.AddAsync(earning);
                await _earningRepository.SaveChangesAsync();
            }
            catch
            {
                // Bảo vệ chống race condition khi 2 request hoàn thành cùng lúc chạm UNIQUE(OrderId)
                if (!await _earningRepository.ExistsByOrderIdAsync(order.Id))
                    throw;
            }
        }

        public async Task<ShipperEarningsSummaryDto> GetSummaryByUserIdAsync(int userId)
        {
            var shipper = await ResolveShipperByUserIdAsync(userId);
            var earnings = await _earningRepository.GetAllByShipperIdAsync(shipper.Id);

            // Chuyển sang giờ Việt Nam (UTC+7) để gom nhóm ngày/tuần/tháng chính xác
            var nowLocal = DateTime.UtcNow.Add(VietnamOffset);
            var todayStartLocal = nowLocal.Date;
            var last7DaysStartLocal = todayStartLocal.AddDays(-6); // 7 ngày gần nhất tính cả hôm nay
            var monthStartLocal = new DateTime(nowLocal.Year, nowLocal.Month, 1);

            var localRecords = earnings.Select(e => new
            {
                Entity = e,
                LocalDate = e.CreatedAt.Add(VietnamOffset).Date
            }).ToList();

            var todayRecords = localRecords.Where(x => x.LocalDate == todayStartLocal).ToList();
            var weekRecords = localRecords.Where(x => x.LocalDate >= last7DaysStartLocal && x.LocalDate <= todayStartLocal).ToList();
            var monthRecords = localRecords.Where(x => x.LocalDate >= monthStartLocal && x.LocalDate <= todayStartLocal).ToList();

            decimal totalEarnings = earnings.Sum(e => e.ShipperEarningAmount);
            int totalOrders = earnings.Count;
            decimal avgPerOrder = totalOrders > 0
                ? Math.Round(totalEarnings / totalOrders, 0, MidpointRounding.AwayFromZero)
                : 0m;

            // Biểu đồ 7 ngày qua
            var last7DaysChart = new List<DailyEarningPointDto>();
            for (int i = 0; i < 7; i++)
            {
                var day = last7DaysStartLocal.AddDays(i);
                var dayItems = localRecords.Where(x => x.LocalDate == day).ToList();
                last7DaysChart.Add(new DailyEarningPointDto
                {
                    Date = day.ToString("yyyy-MM-dd"),
                    Label = day.ToString("dd/MM"),
                    Earnings = dayItems.Sum(x => x.Entity.ShipperEarningAmount),
                    OrdersCount = dayItems.Count
                });
            }

            // Biểu đồ tháng này (nhóm theo từng ngày từ đầu tháng đến hôm nay)
            var monthDailyChart = new List<DailyEarningPointDto>();
            int daysInMonthSoFar = (todayStartLocal - monthStartLocal).Days + 1;
            for (int i = 0; i < daysInMonthSoFar; i++)
            {
                var day = monthStartLocal.AddDays(i);
                var dayItems = localRecords.Where(x => x.LocalDate == day).ToList();
                monthDailyChart.Add(new DailyEarningPointDto
                {
                    Date = day.ToString("yyyy-MM-dd"),
                    Label = day.ToString("dd/MM"),
                    Earnings = dayItems.Sum(x => x.Entity.ShipperEarningAmount),
                    OrdersCount = dayItems.Count
                });
            }

            return new ShipperEarningsSummaryDto
            {
                TodayEarnings = todayRecords.Sum(x => x.Entity.ShipperEarningAmount),
                TodayCompletedOrders = todayRecords.Count,

                WeekEarnings = weekRecords.Sum(x => x.Entity.ShipperEarningAmount),
                WeekCompletedOrders = weekRecords.Count,

                MonthEarnings = monthRecords.Sum(x => x.Entity.ShipperEarningAmount),
                MonthCompletedOrders = monthRecords.Count,

                TotalCompletedOrders = totalOrders,
                TotalEarnings = totalEarnings,
                AverageEarningPerOrder = avgPerOrder,
                TotalDistanceKm = Math.Round(earnings.Sum(e => e.DistanceKm), 2),

                Last7DaysChart = last7DaysChart,
                MonthDailyChart = monthDailyChart
            };
        }

        public async Task<PagedResultDto<ShipperEarningItemDto>> GetHistoryByUserIdAsync(int userId, ShipperEarningHistoryQueryDto query)
        {
            var shipper = await ResolveShipperByUserIdAsync(userId);

            int pageIndex = query.PageIndex < 1 ? 1 : query.PageIndex;
            int pageSize = query.PageSize < 1 ? 10 : Math.Min(query.PageSize, 100);

            // Chuyển StartDate/EndDate từ giờ địa phương (nếu client truyền ngày yyyy-MM-dd) sang UTC
            DateTime? startUtc = query.StartDate.HasValue
                ? query.StartDate.Value.Date.Subtract(VietnamOffset)
                : null;
            DateTime? endUtc = query.EndDate.HasValue
                ? query.EndDate.Value.Date.AddDays(1).AddTicks(-1).Subtract(VietnamOffset)
                : null;

            var (items, totalCount) = await _earningRepository.GetHistoryAsync(
                shipper.Id,
                startUtc,
                endUtc,
                pageIndex,
                pageSize);

            var dtos = items.Select(e => new ShipperEarningItemDto
            {
                Id = e.Id,
                OrderId = e.OrderId,
                OrderCode = e.Order?.OrderCode ?? $"DH{e.OrderId}",
                PackageName = e.Order?.PackageName ?? string.Empty,
                DeliveryFee = e.DeliveryFee,
                ShipperEarning = e.ShipperEarningAmount,
                PlatformFee = e.PlatformFee,
                DistanceKm = Math.Round(e.DistanceKm, 2),
                Status = "Đã ghi nhận",
                CreatedAt = e.CreatedAt
            }).ToList();

            return new PagedResultDto<ShipperEarningItemDto>
            {
                Items = dtos,
                TotalCount = totalCount,
                PageIndex = pageIndex,
                PageSize = pageSize
            };
        }

        public async Task<ShipperEarningDetailDto> GetDetailByUserIdAsync(int userId, int earningId)
        {
            var shipper = await ResolveShipperByUserIdAsync(userId);
            var earning = await _earningRepository.GetByIdForShipperAsync(earningId, shipper.Id);
            if (earning == null)
                throw new KeyNotFoundException("Không tìm thấy khoản thu nhập này hoặc bạn không có quyền xem.");

            return new ShipperEarningDetailDto
            {
                Id = earning.Id,
                OrderId = earning.OrderId,
                OrderCode = earning.Order?.OrderCode ?? $"DH{earning.OrderId}",
                PackageName = earning.Order?.PackageName ?? string.Empty,
                PickupAddress = earning.Order?.PickupAddress ?? string.Empty,
                DeliveryAddress = earning.Order?.DeliveryAddress ?? string.Empty,
                DistanceKm = Math.Round(earning.DistanceKm, 2),
                DeliveryFee = earning.DeliveryFee,
                PlatformFee = earning.PlatformFee,
                ShipperEarning = earning.ShipperEarningAmount,
                CompletedAt = earning.Order?.DeliveredAt ?? earning.CreatedAt,
                CreatedAt = earning.CreatedAt,
                Status = "Đã ghi nhận"
            };
        }

        private async Task<ShipperProfile> ResolveShipperByUserIdAsync(int userId)
        {
            var shipper = await _shipperRepository.GetByUserIdAsync(userId);
            if (shipper == null)
                throw new KeyNotFoundException("Không tìm thấy hồ sơ Shipper cho tài khoản đang đăng nhập.");
            return shipper;
        }
    }
}
