namespace Delivery_Application.DTOs.Earning
{
    public class DailyEarningPointDto
    {
        public string Date { get; set; } = string.Empty; // yyyy-MM-dd
        public string Label { get; set; } = string.Empty; // dd/MM
        public decimal Earnings { get; set; }
        public int OrdersCount { get; set; }
    }

    public class ShipperEarningsSummaryDto
    {
        public decimal TodayEarnings { get; set; }
        public int TodayCompletedOrders { get; set; }

        public decimal WeekEarnings { get; set; }
        public int WeekCompletedOrders { get; set; }

        public decimal MonthEarnings { get; set; }
        public int MonthCompletedOrders { get; set; }

        public int TotalCompletedOrders { get; set; }
        public decimal TotalEarnings { get; set; }
        public decimal AverageEarningPerOrder { get; set; }
        public double TotalDistanceKm { get; set; }

        public List<DailyEarningPointDto> Last7DaysChart { get; set; } = new();
        public List<DailyEarningPointDto> MonthDailyChart { get; set; } = new();
    }

    public class ShipperEarningHistoryQueryDto
    {
        public int PageIndex { get; set; } = 1;
        public int PageSize { get; set; } = 10;
        public DateTime? StartDate { get; set; }
        public DateTime? EndDate { get; set; }
    }

    public class ShipperEarningItemDto
    {
        public int Id { get; set; }
        public int OrderId { get; set; }
        public string OrderCode { get; set; } = string.Empty;
        public string PackageName { get; set; } = string.Empty;
        public decimal DeliveryFee { get; set; }
        public decimal ShipperEarning { get; set; }
        public decimal PlatformFee { get; set; }
        public double DistanceKm { get; set; }
        public string Status { get; set; } = "Đã ghi nhận";
        public DateTime CreatedAt { get; set; }
    }

    public class ShipperEarningDetailDto
    {
        public int Id { get; set; }
        public int OrderId { get; set; }
        public string OrderCode { get; set; } = string.Empty;
        public string PackageName { get; set; } = string.Empty;
        public string PickupAddress { get; set; } = string.Empty;
        public string DeliveryAddress { get; set; } = string.Empty;
        public double DistanceKm { get; set; }
        public decimal DeliveryFee { get; set; }
        public decimal PlatformFee { get; set; }
        public decimal ShipperEarning { get; set; }
        public DateTime CompletedAt { get; set; }
        public DateTime CreatedAt { get; set; }
        public string Status { get; set; } = "Đã ghi nhận";
    }
}
