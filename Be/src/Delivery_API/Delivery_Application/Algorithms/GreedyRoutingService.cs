using Delivery_Application.Algorithms.Interface;
using Delivery_Application.DTOs.Algorithm;
using Delivery_Domain.Interfaces;
using Delivery_Infrastructure.Persistence.Scaffolding;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.Logging;
using System;
using System.Collections.Generic;
using System.Globalization;
using System.Linq;
using System.Net.Http;
using System.Text.Json;
using System.Threading.Tasks;
namespace Delivery_Application.Algorithms
{
    public class GreedyRoutingService : IGreedyRoutingService
    {
        private const double EarthRadiusKm = 6371.0;         // Bán kính Trái Đất (km)
        private const double RoadTortuosityFactor = 1.3;     // Hệ số cong đường bộ thực tế đô thị
        private const double AverageUrbanSpeedKmh = 25.0;    // Vận tốc trung bình xe máy nội thành (25 km/h)
        private readonly IShipperRepository _shipperRepository;
        private readonly IOrderRepository _orderRepository;
        private readonly HttpClient _httpClient;
        private readonly IConfiguration _configuration;
        private readonly ILogger<GreedyRoutingService> _logger;
        public GreedyRoutingService(
            IShipperRepository shipperRepository,
            IOrderRepository orderRepository,
            HttpClient httpClient,
            IConfiguration configuration,
            ILogger<GreedyRoutingService> logger)
        {
            _shipperRepository = shipperRepository;
            _orderRepository = orderRepository;
            _httpClient = httpClient;
            _configuration = configuration;
            _logger = logger;
        }
     
        /// Thuật toán Tối ưu Lộ trình Tham lam (Greedy Algorithm):
        ///  Lấy các đơn hàng đang giao của Shipper.
        ///  Lấy ma trận khoảng cách/thời gian từ Google Maps API (hoặc Haversine Fallback).
        ///  Lặp Tham lam (Greedy Nearest Neighbor) chọn điểm giao tiếp theo gần nhất.
        ///  Lưu vào Orders.DeliverySequenceOrder, RouteOptimizations và RouteDetails.
        public async Task<OptimizeRouteResultDto> OptimizeRouteForShipperAsync(int shipperId)
        {
            var shipper = await _shipperRepository.GetByIdAsync(shipperId);
            if (shipper == null)
            {
                _logger.LogError("Không tìm thấy Shipper với ID = {ShipperId} khi tối ưu lộ trình.", shipperId);
                throw new KeyNotFoundException($"Không tìm thấy Shipper có ID = {shipperId}.");
            }
            if (!shipper.CurrentLatitude.HasValue || !shipper.CurrentLongitude.HasValue ||
                (shipper.CurrentLatitude.Value == 0 && shipper.CurrentLongitude.Value == 0))
            {
                throw new InvalidOperationException(
                    $"Shipper {shipper.User?.FullName ?? shipper.LicensePlate} chưa cập nhật vị trí GPS hiện tại nên không thể tính lộ trình.");
            }
            // Lấy tất cả các đơn hàng đang trong tiến trình giao của Shipper này
            var activeOrders = await _orderRepository.GetActiveOrdersByShipperIdAsync(shipperId);
            double startLat = shipper.CurrentLatitude.Value;
            double startLng = shipper.CurrentLongitude.Value;
            if (activeOrders == null || !activeOrders.Any())
            {
                _logger.LogWarning("Shipper ID = {ShipperId} hiện không có đơn hàng nào đang giao để tối ưu lộ trình.", shipperId);
                return new OptimizeRouteResultDto
                {
                    ShipperId = shipper.Id,
                    ShipperName = shipper.User?.FullName ?? "Chưa cập nhật",
                    LicensePlate = shipper.LicensePlate,
                    StartLatitude = startLat,
                    StartLongitude = startLng,
                    TotalOrders = 0,
                    TotalDistanceKm = 0,
                    TotalDurationMinutes = 0,
                    DistanceCalculationMethod = "None",
                    OptimizedAt = DateTime.UtcNow,
                    OrderedStops = new List<OptimizedRouteStopDto>()
                };
            }
            // Kiểm tra tọa độ điểm giao hàng (DeliveryLat, DeliveryLng) của các đơn
            foreach (var order in activeOrders)
            {
                if (order.DeliveryLat < -90 || order.DeliveryLat > 90 ||
                    order.DeliveryLng < -180 || order.DeliveryLng > 180 ||
                    (order.DeliveryLat == 0 && order.DeliveryLng == 0))
                {
                    throw new InvalidOperationException(
                        $"Đơn hàng {order.OrderCode} có tọa độ giao hàng ({order.DeliveryLat}, {order.DeliveryLng}) không hợp lệ.");
                }
            }

            // Đánh chỉ số các nút (Nodes) trên đồ thị:
            // - Node 0: Vị trí xuất phát hiện tại của Shipper (startLat, startLng)
            // - Node 1..N: Tọa độ điểm giao hàng (DeliveryLat, DeliveryLng) của activeOrders[0..N-1]
            int totalNodes = activeOrders.Count + 1;
            var coordinates = new List<(double Lat, double Lng)> { (startLat, startLng) };
            coordinates.AddRange(activeOrders.Select(o => (o.DeliveryLat, o.DeliveryLng)));
            string? googleApiKey = _configuration["GoogleMaps:ApiKey"];
            bool usedGoogleApi = false;
            // Ma trận 2 chiều lưu (DistanceKm, DurationMinutes) từ điểm i đến điểm j
            (double DistanceKm, double DurationMinutes)[,] matrix;
            if (!string.IsNullOrWhiteSpace(googleApiKey) && !googleApiKey.StartsWith("YOUR_"))
            {
                // Thử gọi Google Distance Matrix API để lấy khoảng cách & thời gian đường bộ thực tế
                var googleMatrix = await TryFetchGoogleDistanceMatrixAsync(coordinates, googleApiKey);
                if (googleMatrix != null)
                {
                    matrix = googleMatrix;
                    usedGoogleApi = true;
                    _logger.LogInformation("Đã lấy ma trận khoảng cách thành công từ Google Distance Matrix API cho Shipper {ShipperId}.", shipperId);
                }
                else
                {
                    matrix = BuildHaversineMatrix(coordinates);
                    _logger.LogWarning("Google API không phản hồi hợp lệ. Đã chuyển sang Haversine Matrix cho Shipper {ShipperId}.", shipperId);
                }
            }
            else
            {
                // Sử dụng ma trận Haversine đô thị nếu chưa cấu hình Google API Key
                matrix = BuildHaversineMatrix(coordinates);
                _logger.LogInformation("Sử dụng Haversine Matrix để tính lộ trình cho Shipper {ShipperId}.", shipperId);
            }

            // Tập các chỉ số Node đơn hàng chưa được giao (từ 1 đến N)
            var unvisitedNodeIndices = new HashSet<int>(Enumerable.Range(1, activeOrders.Count));
            int currentNodeIndex = 0; // Bắt đầu tại Node 0 (Vị trí hiện tại của Shipper)
            int currentSequence = 1;  // Thứ tự giao hàng bắt đầu từ 1
            double cumulativeDistanceKm = 0;
            double cumulativeDurationMinutes = 0;
            var orderedStops = new List<OptimizedRouteStopDto>();
            var routeDetailsEntities = new List<RouteDetail>();
            while (unvisitedNodeIndices.Count > 0)
            {
                int nearestNodeIndex = -1;
                double bestDistanceKm = double.MaxValue;
                double bestDurationMinutes = double.MaxValue;
                // [Lựa chọn Tham lam - Greedy Choice]:
                // Duyệt qua tất cả các điểm giao hàng chưa ghé thăm, tìm điểm có thời gian/khoảng cách từ điểm hiện tại ngắn nhất
                foreach (int candidateNodeIndex in unvisitedNodeIndices)
                {
                    var leg = matrix[currentNodeIndex, candidateNodeIndex];
                    // Ưu tiên chọn điểm có khoảng cách ngắn nhất (nếu bằng nhau thì xét thời gian ngắn hơn)
                    if (leg.DistanceKm < bestDistanceKm ||
                        (Math.Abs(leg.DistanceKm - bestDistanceKm) < 0.001 && leg.DurationMinutes < bestDurationMinutes))
                    {
                        bestDistanceKm = leg.DistanceKm;
                        bestDurationMinutes = leg.DurationMinutes;
                        nearestNodeIndex = candidateNodeIndex;
                    }
                }
                // Lấy đối tượng Order tương ứng với Node vừa chọn (vì Node 1 ứng với activeOrders[0])
                var selectedOrder = activeOrders[nearestNodeIndex - 1];
                // Cập nhật thứ tự giao hàng trực tiếp trên Entity Order (để lưu vào cột Orders.DeliverySequenceOrder)
                selectedOrder.DeliverySequenceOrder = currentSequence;
                // Cộng dồn tổng quãng đường và tổng thời gian của cả lộ trình
                cumulativeDistanceKm = Math.Round(cumulativeDistanceKm + bestDistanceKm, 2);
                cumulativeDurationMinutes = Math.Round(cumulativeDurationMinutes + bestDurationMinutes, 2);
                // Tạo bản ghi chi tiết từng chặng cho bảng RouteDetails
                routeDetailsEntities.Add(new RouteDetail
                {
                    OrderId = selectedOrder.Id,
                    SequenceOrder = currentSequence,
                    DistanceFromPreviousKm = bestDistanceKm,
                    DurationFromPreviousMinutes = bestDurationMinutes
                });
                // Tạo DTO trả về cho Frontend (Web Admin / Mobile App)
                orderedStops.Add(new OptimizedRouteStopDto
                {
                    SequenceOrder = currentSequence,
                    OrderId = selectedOrder.Id,
                    OrderCode = selectedOrder.OrderCode,
                    Status = selectedOrder.Status,
                    ReceiverName = selectedOrder.ReceiverName,
                    ReceiverPhone = selectedOrder.ReceiverPhone,
                    DeliveryAddress = selectedOrder.DeliveryAddress,
                    DeliveryLat = selectedOrder.DeliveryLat,
                    DeliveryLng = selectedOrder.DeliveryLng,
                    PackageName = selectedOrder.PackageName,
                    CodAmount = selectedOrder.CodAmount,
                    DistanceFromPreviousKm = bestDistanceKm,
                    DurationFromPreviousMinutes = bestDurationMinutes,
                    CumulativeDistanceKm = cumulativeDistanceKm,
                    CumulativeDurationMinutes = cumulativeDurationMinutes
                });
                // Đánh dấu điểm này đã đi qua và dịch chuyển vị trí hiện tại của Shipper tới điểm vừa giao!
                unvisitedNodeIndices.Remove(nearestNodeIndex);
                currentNodeIndex = nearestNodeIndex;
                currentSequence++;
            }

            string? polylineOverview = null;
            if (usedGoogleApi && !string.IsNullOrWhiteSpace(googleApiKey))
            {
                polylineOverview = await TryFetchGoogleDirectionsPolylineAsync(
                    startLat, startLng, orderedStops, googleApiKey);
            }
            // Nếu không có Polyline từ Google Directions API, tạo chuỗi tọa độ nối các điểm để Frontend vẽ Polyline dễ dàng
            if (string.IsNullOrWhiteSpace(polylineOverview))
            {
                var pathPoints = new List<string>
                {
                    $"{startLat.ToString(CultureInfo.InvariantCulture)},{startLng.ToString(CultureInfo.InvariantCulture)}"
                };
                pathPoints.AddRange(orderedStops.Select(s =>
                    $"{s.DeliveryLat.ToString(CultureInfo.InvariantCulture)},{s.DeliveryLng.ToString(CultureInfo.InvariantCulture)}"));
                polylineOverview = string.Join("|", pathPoints);
            }
            DateTime optimizedAt = DateTime.UtcNow;
            var routeOptimizationEntity = new RouteOptimization
            {
                ShipperId = shipper.Id,
                TotalOrders = orderedStops.Count,
                TotalDistanceKm = cumulativeDistanceKm,
                TotalDurationMinutes = cumulativeDurationMinutes,
                PolylineOverview = polylineOverview,
                OptimizedAt = optimizedAt,
                RouteDetails = routeDetailsEntities
            };
            // Lưu đồng thời bảng RouteOptimizations, bảng RouteDetails và cập nhật Orders.DeliverySequenceOrder
            await _orderRepository.AddRouteOptimizationAsync(routeOptimizationEntity);
            await _orderRepository.SaveChangesAsync();
            _logger.LogInformation(  "Đã tối ưu lộ trình Greedy thành công cho Shipper {ShipperId} ({Count} đơn). Tổng quãng đường: {TotalKm} km, Tổng thời gian: {TotalMin} phút.",
                shipper.Id, orderedStops.Count, cumulativeDistanceKm, cumulativeDurationMinutes);
            return new OptimizeRouteResultDto
            {
                RouteOptimizationId = routeOptimizationEntity.Id,
                ShipperId = shipper.Id,
                ShipperName = shipper.User?.FullName ?? "Chưa cập nhật",
                LicensePlate = shipper.LicensePlate,
                StartLatitude = startLat,
                StartLongitude = startLng,
                TotalOrders = orderedStops.Count,
                TotalDistanceKm = cumulativeDistanceKm,
                TotalDurationMinutes = cumulativeDurationMinutes,
                DistanceCalculationMethod = usedGoogleApi ? "GoogleMapsAPI" : "HaversineFallback",
                PolylineOverview = polylineOverview,
                OptimizedAt = optimizedAt,
                OrderedStops = orderedStops
            };
        }
        #region Helper Methods: Google Distance Matrix / Directions API & Haversine Matrix
        /// Gọi Google Distance Matrix API để lấy ma trận khoảng cách (km) và thời gian di chuyển (phút)
        /// giữa tất cả các tọa độ (Vị trí Shipper + Các điểm giao hàng).
        private async Task<(double DistanceKm, double DurationMinutes)[,]?> TryFetchGoogleDistanceMatrixAsync(List<(double Lat, double Lng)> coordinates, string apiKey)
        {
            try
            {
                int n = coordinates.Count;
                string locationsParam = string.Join("|", coordinates.Select(c =>
                    $"{c.Lat.ToString(CultureInfo.InvariantCulture)},{c.Lng.ToString(CultureInfo.InvariantCulture)}"));
                string url = $"https://maps.googleapis.com/maps/api/distancematrix/json" +
                             $"?origins={Uri.EscapeDataString(locationsParam)}" +
                             $"&destinations={Uri.EscapeDataString(locationsParam)}" +
                             $"&mode=driving&language=vi&key={Uri.EscapeDataString(apiKey)}";
                using var response = await _httpClient.GetAsync(url);
                if (!response.IsSuccessStatusCode) return null;
                var jsonString = await response.Content.ReadAsStringAsync();
                using var doc = JsonDocument.Parse(jsonString);
                var root = doc.RootElement;
                if (root.GetProperty("status").GetString() != "OK")
                {
                    return null;
                }
                var matrix = new (double DistanceKm, double DurationMinutes)[n, n];
                var rows = root.GetProperty("rows");
                for (int i = 0; i < n; i++)
                {
                    var elements = rows[i].GetProperty("elements");
                    for (int j = 0; j < n; j++)
                    {
                        if (i == j)
                        {
                            matrix[i, j] = (0, 0);
                            continue;
                        }
                        var element = elements[j];
                        if (element.GetProperty("status").GetString() == "OK")
                        {
                            // Google trả về distance.value theo Mét và duration.value theo Giây
                            double meters = element.GetProperty("distance").GetProperty("value").GetDouble();
                            double seconds = element.GetProperty("duration").GetProperty("value").GetDouble();
                            matrix[i, j] = (
                                Math.Round(meters / 1000.0, 2),
                                Math.Round(seconds / 60.0, 2)
                            );
                        }
                        else
                        {
                            // Nếu 1 cặp điểm không tìm được đường trên Google thì tính bằng Haversine cho cặp đó
                            matrix[i, j] = CalculateHaversineLeg(
                                coordinates[i].Lat, coordinates[i].Lng,
                                coordinates[j].Lat, coordinates[j].Lng);
                        }
                    }
                }
                return matrix;
            }
            catch (Exception ex)
            {
                _logger.LogWarning(ex, "Lỗi khi gọi Google Distance Matrix API. Hệ thống sẽ chuyển sang Haversine.");
                return null;
            }
        }
        /// Gọi Google Directions API theo đúng thứ tự các điểm dừng đã tối ưu để lấy chuỗi Encoded Polyline vẽ đường đi.
        private async Task<string?> TryFetchGoogleDirectionsPolylineAsync(double startLat, double startLng, List<OptimizedRouteStopDto> orderedStops, string apiKey)
        {
            try
            {
                if (!orderedStops.Any()) return null;
                string origin = $"{startLat.ToString(CultureInfo.InvariantCulture)},{startLng.ToString(CultureInfo.InvariantCulture)}";
                var lastStop = orderedStops.Last();
                string destination = $"{lastStop.DeliveryLat.ToString(CultureInfo.InvariantCulture)},{lastStop.DeliveryLng.ToString(CultureInfo.InvariantCulture)}";
                string waypointsParam = string.Empty;
                if (orderedStops.Count > 1)
                {
                    var intermediateStops = orderedStops.Take(orderedStops.Count - 1)
                        .Select(s => $"{s.DeliveryLat.ToString(CultureInfo.InvariantCulture)},{s.DeliveryLng.ToString(CultureInfo.InvariantCulture)}");
                    waypointsParam = $"&waypoints={Uri.EscapeDataString(string.Join("|", intermediateStops))}";
                }
                string url = $"https://maps.googleapis.com/maps/api/directions/json" +
                             $"?origin={Uri.EscapeDataString(origin)}" +
                             $"&destination={Uri.EscapeDataString(destination)}" +
                             $"{waypointsParam}&mode=driving&key={Uri.EscapeDataString(apiKey)}";
                using var response = await _httpClient.GetAsync(url);
                if (!response.IsSuccessStatusCode) return null;
                var jsonString = await response.Content.ReadAsStringAsync();
                using var doc = JsonDocument.Parse(jsonString);
                var root = doc.RootElement;
                if (root.GetProperty("status").GetString() == "OK")
                {
                    var routes = root.GetProperty("routes");
                    if (routes.GetArrayLength() > 0)
                    {
                        return routes[0].GetProperty("overview_polyline").GetProperty("points").GetString();
                    }
                }
                return null;
            }
            catch (Exception ex)
            {
                _logger.LogWarning(ex, "Không lấy được Polyline từ Google Directions API.");
                return null;
            }
        }
        /// Xây dựng ma trận khoảng cách (km) và thời gian di chuyển (phút) giữa mọi cặp điểm bằng công thức Haversine đô thị.

        private static (double DistanceKm, double DurationMinutes)[,] BuildHaversineMatrix(List<(double Lat, double Lng)> coordinates)
        {
            int n = coordinates.Count;
            var matrix = new (double DistanceKm, double DurationMinutes)[n, n];
            for (int i = 0; i < n; i++)
            {
                for (int j = 0; j < n; j++)
                {
                    if (i == j)
                    {
                        matrix[i, j] = (0, 0);
                    }
                    else
                    {
                        matrix[i, j] = CalculateHaversineLeg(
                            coordinates[i].Lat, coordinates[i].Lng,
                            coordinates[j].Lat, coordinates[j].Lng);
                    }
                }
            }
            return matrix;
        }
        private static (double DistanceKm, double DurationMinutes) CalculateHaversineLeg(double lat1, double lon1, double lat2, double lon2)
        {
            double dLat = DegreesToRadians(lat2 - lat1);
            double dLon = DegreesToRadians(lon2 - lon1);
            double rLat1 = DegreesToRadians(lat1);
            double rLat2 = DegreesToRadians(lat2);
            double a = Math.Sin(dLat / 2.0) * Math.Sin(dLat / 2.0) +
                       Math.Cos(rLat1) * Math.Cos(rLat2) *
                       Math.Sin(dLon / 2.0) * Math.Sin(dLon / 2.0);
            double c = 2.0 * Math.Atan2(Math.Sqrt(a), Math.Sqrt(1.0 - a));
            double distanceKm = Math.Round(EarthRadiusKm * c * RoadTortuosityFactor, 2);
            double durationMinutes = Math.Round((distanceKm / AverageUrbanSpeedKmh) * 60.0, 2);
            return (distanceKm, durationMinutes);
        }
        private static double DegreesToRadians(double degrees)
        {
            return degrees * Math.PI / 180.0;
        }
        #endregion
    }
}
