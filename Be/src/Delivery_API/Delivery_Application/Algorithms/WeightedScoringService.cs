using Delivery_Application.Algorithms.Interface;
using Delivery_Application.DTOs.Algorithm;
using Delivery_Application.Interfaces;
using Delivery_Domain.Interfaces;
using Delivery_Infrastructure.Persistence.Scaffolding;
using Microsoft.Extensions.Logging;
using System;
using System.Collections.Generic;
using System.Linq;
using System.Threading.Tasks;
namespace Delivery_Application.Algorithms
{
    public class WeightedScoringService : IWeightedScoringService
    {
        // Khai báo các hằng số Trọng số (Weights) theo đúng công thức của đề tài:
        // TotalScore = 0.5 * DistanceScore + 0.3 * LoadScore + 0.2 * TimeScore
        private const double WeightDistance = 0.5; // w1: 50% ưu tiên khoảng cách gần
        private const double WeightLoad = 0.3;     // w2: 30% ưu tiên tải trọng thấp
        private const double WeightTime = 0.2;     // w3: 20% ưu tiên thời gian tiếp cận nhanh

        // Các hằng số phục vụ tính toán vật lý & chuẩn hóa thang điểm [0 - 100]
        private const double EarthRadiusKm = 6371.0;        // Bán kính Trái Đất (km)
        private const double RoadTortuosityFactor = 1.3;    // Hệ số cong đường bộ thực tế đô thị so với đường chim bay
        private const double AverageUrbanSpeedKmh = 25.0;   // Vận tốc trung bình xe máy nội đô (25 km/h)
        private const double MaxAcceptableDistanceKm = 15.0;// Khoảng cách chuẩn tối đa để quy đổi điểm (15 km -> 0 điểm)
        private const double MaxAcceptableTimeMinutes = 45.0;// Thời gian tiếp cận tối đa để quy đổi điểm (45 phút -> 0 điểm)



        private readonly IShipperRepository _shipperRepository;
        private readonly IOrderRepository _orderRepository;
        private readonly IOrderNotificationService _orderNotificationService;
        private readonly ILogger<WeightedScoringService> _logger;

        public WeightedScoringService(
            IShipperRepository shipperRepository,
            IOrderRepository orderRepository,
            IOrderNotificationService orderNotificationService,
            ILogger<WeightedScoringService> logger)
        {
            _shipperRepository = shipperRepository;
            _orderRepository = orderRepository;
            _orderNotificationService = orderNotificationService;
            _logger = logger;

        }

        public async Task<SuggestShippersResultDto> SuggestShippersForOrderAsync(int orderId)
        {
            var order = await _orderRepository.GetByIdAsync(orderId);
            if (order == null)
            {
                _logger.LogError("Không tìm thấy đơn hàng với ID = {OrderId} khi chạy thuật toán phân công.", orderId);
                throw new KeyNotFoundException($"Không tìm thấy đơn hàng có ID = {orderId}.");
            }

            if (order.PickupLat < -90 || order.PickupLat > 90 ||
                order.PickupLng < -180 || order.PickupLng > 180 ||
                (order.PickupLat == 0 && order.PickupLng == 0))
            {
                _logger.LogWarning("Đơn hàng {OrderCode} (ID: {OrderId}) có tọa độ lấy hàng không hợp lệ: ({Lat}, {Lng}).",
                    order.OrderCode, order.Id, order.PickupLat, order.PickupLng);
                throw new InvalidOperationException($"Đơn hàng {order.OrderCode} chưa có tọa độ lấy hàng (GPS) hợp lệ.");
            }

            var candidateShippers = await _shipperRepository.GetCandidateShippersAsync();

            // Loại bỏ các tài xế đã từng hủy chuyến hoặc từ chối đơn hàng này
            var excludedUserIds = (order.OrderLogs ?? new List<OrderLog>())
                .Where(log => (log.Status == "ShipperCancelled" || log.Status == "Rejected")
                              && log.UpdatedByUserId > 0)
                .Select(log => log.UpdatedByUserId)
                .ToHashSet();

            if (candidateShippers != null && excludedUserIds.Count > 0)
            {
                candidateShippers = candidateShippers
                    .Where(s => !excludedUserIds.Contains(s.UserId))
                    .ToList();
            }

            var result = new SuggestShippersResultDto
            {
                OrderId = order.Id,
                OrderCode = order.OrderCode,
                PickupAddress = order.PickupAddress,
                PickupLat = order.PickupLat,
                PickupLng = order.PickupLng,
                TotalCandidates = candidateShippers?.Count ?? 0,
                RankedCandidates = new List<ScoredShipperDto>()
            };

            if (candidateShippers == null || !candidateShippers.Any())
            {
                _logger.LogWarning("Không tìm thấy Shipper nào thỏa mãn ràng buộc cứng cho đơn hàng {OrderCode} (ID: {OrderId}).",
                    order.OrderCode, orderId);
                return result;
            }

            var scoredList = new List<ScoredShipperDto>();

            foreach (var shipper in candidateShippers)
            {
                double shipperLat = shipper.CurrentLatitude!.Value;
                double shipperLng = shipper.CurrentLongitude!.Value;

                double distanceKm = CalculateHaversineDistanceKm(shipperLat, shipperLng, order.PickupLat, order.PickupLng);

                double estimatedTimeMinutes = Math.Round((distanceKm / AverageUrbanSpeedKmh) * 60.0, 2);

                double rawDistanceScore = (1.0 - (distanceKm / MaxAcceptableDistanceKm)) * 100.0;
                double distanceScore = Math.Round(Math.Clamp(rawDistanceScore, 0.0, 100.0), 2);

                int maxOrders = shipper.MaxActiveOrders > 0 ? shipper.MaxActiveOrders : 5;
                double rawLoadScore = (1.0 - ((double)shipper.CurrentActiveOrders / maxOrders)) * 100.0;
                double loadScore = Math.Round(Math.Clamp(rawLoadScore, 0.0, 100.0), 2);

                double rawTimeScore = (1.0 - (estimatedTimeMinutes / MaxAcceptableTimeMinutes)) * 100.0;
                double timeScore = Math.Round(Math.Clamp(rawTimeScore, 0.0, 100.0), 2);

                double totalScore = Math.Round((WeightDistance * distanceScore) +(WeightLoad * loadScore) + (WeightTime * timeScore), 2);

                scoredList.Add(new ScoredShipperDto
                {
                    ShipperId = shipper.Id,
                    FullName = shipper.User?.FullName ?? "Chưa cập nhật",
                    PhoneNumber = shipper.User?.PhoneNumber ?? string.Empty,
                    AvatarUrl = shipper.User?.AvatarUrl,
                    Rating = shipper.Rating,
                    VehicleType = shipper.VehicleType,
                    LicensePlate = shipper.LicensePlate,
                    CurrentLatitude = shipperLat,
                    CurrentLongitude = shipperLng,
                    DistanceKm = distanceKm,
                    DistanceScore = distanceScore,
                    CurrentLoad = shipper.CurrentActiveOrders,
                    MaxActiveOrders = maxOrders,
                    LoadScore = loadScore,
                    EstimatedTimeMinutes = estimatedTimeMinutes,
                    TimeScore = timeScore,
                    TotalScore = totalScore,
                    IsRecommended = false 
                });
            }

            scoredList = scoredList
               .OrderByDescending(s => s.TotalScore)
               .ThenBy(s => s.DistanceKm)
               .ThenBy(s => s.CurrentLoad)
               .ToList();

            var topShipper = scoredList.First();
            topShipper.IsRecommended = true;

            DateTime calculatedAt = DateTime.UtcNow;
            var scoringLogs = scoredList.Select(s => new WeightedScoringLog
            {
                OrderId = order.Id,
                ShipperId = s.ShipperId,
                DistanceKm = s.DistanceKm,
                DistanceScore = s.DistanceScore,
                CurrentLoad = s.CurrentLoad,
                LoadScore = s.LoadScore,
                EstimatedTimeMinutes = s.EstimatedTimeMinutes,
                TimeScore = s.TimeScore,
                TotalScore = s.TotalScore,
                IsSelected = s.IsRecommended, // True cho ứng viên Top 1
                CalculatedAt = calculatedAt
            }).ToList();

            await _orderRepository.AddWeightedScoringLogsAsync(scoringLogs);
            await _orderRepository.SaveChangesAsync();


            _logger.LogInformation(
                "Đã chấm điểm {Count} Shipper cho đơn {OrderCode}. Đề xuất Top 1: ShipperId={ShipperId} ({FullName}) với TotalScore={TotalScore}.",
                scoredList.Count, order.OrderCode, topShipper.ShipperId, topShipper.FullName, topShipper.TotalScore);

            result.RecommendedShipper = topShipper;
            result.RankedCandidates = scoredList;

            return result;
        }

        public async Task<List<ScoredShipperDto>> EvaluateShippersForOrderAsync(int orderId)
        {
            var suggestionResult = await SuggestShippersForOrderAsync(orderId);
            return suggestionResult.RankedCandidates;
        }

        public async Task<SuggestShippersResultDto> AssignSuggestedShipperAsync(int orderId, int? shipperId = null, int? updatedByUserId = null)
        {
            var order = await _orderRepository.GetByIdAsync(orderId);
            if (order == null)
            {
                throw new KeyNotFoundException($"Không tìm thấy đơn hàng có ID = {orderId}.");
            }

            // Chỉ cho phép phân công khi đơn đang ở trạng thái Pending (chờ xử lý) hoặc Assigned (điều phối lại)
            if (!order.Status.Equals("Pending", StringComparison.OrdinalIgnoreCase) &&
                !order.Status.Equals("Assigned", StringComparison.OrdinalIgnoreCase))
            {
                throw new InvalidOperationException(
                    $"Không thể phân công đơn hàng {order.OrderCode} vì đơn đang ở trạng thái '{order.Status}'.");
            }

            // Chạy thuật toán chấm điểm để lấy bảng xếp hạng và lưu log vào WeightedScoringLogs
            var suggestionResult = await SuggestShippersForOrderAsync(orderId);
            if (suggestionResult.RecommendedShipper == null || !suggestionResult.RankedCandidates.Any())
            {
                throw new InvalidOperationException(
                    $"Không có Shipper nào khả dụng lúc này để phân công cho đơn hàng {order.OrderCode}.");
            }

            // Nếu Admin không truyền shipperId cụ thể -> Tự động lấy Shipper Top 1 có điểm cao nhất
            ScoredShipperDto chosenCandidate;
            if (shipperId.HasValue && shipperId.Value > 0)
            {
                chosenCandidate = suggestionResult.RankedCandidates
                    .FirstOrDefault(s => s.ShipperId == shipperId.Value)
                    ?? throw new InvalidOperationException(
                        $"Shipper có ID = {shipperId.Value} không nằm trong danh sách đủ điều kiện nhận đơn lúc này.");
            }
            else
            {
                chosenCandidate = suggestionResult.RecommendedShipper;
            }

            // Lấy thông tin Entity ShipperProfile để cập nhật số đơn đang giao (CurrentActiveOrders)
            var shipperEntity = await _shipperRepository.GetByIdAsync(chosenCandidate.ShipperId);
            if (shipperEntity == null)
            {
                throw new KeyNotFoundException($"Không tìm thấy hồ sơ Shipper có ID = {chosenCandidate.ShipperId}.");
            }

            int? previousShipperId = order.ShipperId;
            if (previousShipperId.HasValue && previousShipperId.Value != shipperEntity.Id)
            {
                var prevShipper = await _shipperRepository.GetByIdAsync(previousShipperId.Value);
                if (prevShipper != null && prevShipper.Orders != null)
                {
                    prevShipper.CurrentActiveOrders = prevShipper.Orders.Count(o =>
                        o.Id != order.Id &&
                        (o.Status == "Assigned" || o.Status == "Accepted" || o.Status == "PickingUp" || o.Status == "InTransit"));
                    int prevMax = prevShipper.MaxActiveOrders > 0 ? prevShipper.MaxActiveOrders : 5;
                    prevShipper.IsAvailable = prevShipper.CurrentActiveOrders < prevMax;
                }
            }

            // 1. Cập nhật thông tin phân công trên Đơn hàng
            order.ShipperId = shipperEntity.Id;
            order.Status = "Assigned";
            order.AssignedAt = DateTime.UtcNow;

            // 2. Đồng bộ chính xác số lượng đơn đang thực hiện của Shipper
            int otherActiveCount = shipperEntity.Orders?.Count(o =>
                o.Id != order.Id &&
                (o.Status == "Assigned" || o.Status == "Accepted" || o.Status == "PickingUp" || o.Status == "InTransit")) ?? 0;
            shipperEntity.CurrentActiveOrders = otherActiveCount + 1;
            int maxAllowed = shipperEntity.MaxActiveOrders > 0 ? shipperEntity.MaxActiveOrders : 5;
            shipperEntity.IsAvailable = shipperEntity.CurrentActiveOrders < maxAllowed;

            // 3. Ghi nhật ký trạng thái vào bảng OrderLogs để theo dõi lịch sử đơn hàng
            int actorUserId = updatedByUserId ?? order.CustomerId;
            var assignLog = new OrderLog
            {
                OrderId = order.Id,
                Status = "Assigned",
                UpdatedByUserId = actorUserId,
                Timestamp = DateTime.UtcNow,
                CurrentLat = chosenCandidate.CurrentLatitude,
                CurrentLng = chosenCandidate.CurrentLongitude,
                Notes = $"Phân công cho Shipper {chosenCandidate.FullName} ({chosenCandidate.LicensePlate}) " +
                        $"bằng thuật toán Weighted Scoring. Tổng điểm: {chosenCandidate.TotalScore}/100 " +
                        $"(Khoảng cách: {chosenCandidate.DistanceKm} km, Tải hiện tại: {chosenCandidate.CurrentLoad}/{chosenCandidate.MaxActiveOrders} đơn, " +
                        $"Thời gian tiếp cận dự kiến: {chosenCandidate.EstimatedTimeMinutes} phút)."
            };

            await _orderRepository.AddLogAsync(assignLog);
            await _orderRepository.SaveChangesAsync();

            await _orderNotificationService.NotifyOrderStatusChangedAsync(
                order.Id,
                order.CustomerId,
                "Assigned",
                "Đã phân công tài xế",
                $"Đơn hàng #{order.OrderCode} đã được phân công cho tài xế {chosenCandidate.FullName} ({chosenCandidate.LicensePlate}).");

            _logger.LogInformation(
                "Đã phân công thành công đơn hàng {OrderCode} cho Shipper {FullName} (ID: {ShipperId}, Điểm: {Score}).",
                order.OrderCode, chosenCandidate.FullName, chosenCandidate.ShipperId, chosenCandidate.TotalScore);

            return suggestionResult;
        }


        /// Tính khoảng cách thực tế ước tính (km) giữa 2 tọa độ GPS bằng công thức Haversine
        /// kết hợp hệ số đường bộ đô thị (RoadTortuosityFactor = 1.3).
        private static double CalculateHaversineDistanceKm(double lat1, double lon1, double lat2, double lon2)
        {
            double dLat = DegreesToRadians(lat2 - lat1);
            double dLon = DegreesToRadians(lon2 - lon1);

            double rLat1 = DegreesToRadians(lat1);
            double rLat2 = DegreesToRadians(lat2);

            double a = Math.Sin(dLat / 2.0) * Math.Sin(dLat / 2.0) +
                       Math.Cos(rLat1) * Math.Cos(rLat2) *
                       Math.Sin(dLon / 2.0) * Math.Sin(dLon / 2.0);

            double c = 2.0 * Math.Atan2(Math.Sqrt(a), Math.Sqrt(1.0 - a));
            double straightLineDistanceKm = EarthRadiusKm * c;

            return Math.Round(straightLineDistanceKm * RoadTortuosityFactor, 2);
        }

        private static double DegreesToRadians(double degrees)
        {
            return degrees * Math.PI / 180.0;
        }

    }
}
