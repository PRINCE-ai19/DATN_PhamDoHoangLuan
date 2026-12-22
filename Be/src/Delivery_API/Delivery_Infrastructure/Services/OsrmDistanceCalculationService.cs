using System.Globalization;
using System.Text.Json;
using Delivery_Application.Interfaces;
using Microsoft.Extensions.Logging;

namespace Delivery_Infrastructure.Services
{
    public class OsrmDistanceCalculationService : IDistanceCalculationService
    {
        private const double EarthRadiusKm = 6371.0;
        private const double RoadFactorFallback = 1.25;

        private readonly HttpClient _httpClient;
        private readonly ILogger<OsrmDistanceCalculationService> _logger;

        public OsrmDistanceCalculationService(HttpClient httpClient, ILogger<OsrmDistanceCalculationService> logger)
        {
            _httpClient = httpClient;
            _httpClient.Timeout = TimeSpan.FromSeconds(5);
            _logger = logger;
        }

        public async Task<(double DistanceKm, string Method)> CalculateRouteDistanceKmAsync(double pickupLat,double pickupLng,double deliveryLat,double deliveryLng)
        {
            // Ưu tiên gọi OSRM Routing API để lấy khoảng cách thực tế theo tuyến đường bộ
            try
            {
                string url = string.Create(
                    CultureInfo.InvariantCulture,
                    $"https://router.project-osrm.org/route/v1/driving/{pickupLng},{pickupLat};{deliveryLng},{deliveryLat}?overview=false");
                using var response = await _httpClient.GetAsync(url);
                if (response.IsSuccessStatusCode)
                {
                    var json = await response.Content.ReadAsStringAsync();
                    using var doc = JsonDocument.Parse(json);
                    if (doc.RootElement.TryGetProperty("routes", out var routes) &&
                        routes.ValueKind == JsonValueKind.Array &&
                        routes.GetArrayLength() > 0)
                    {
                        var distanceMeters = routes[0].GetProperty("distance").GetDouble();
                        double distanceKm = Math.Round(distanceMeters / 1000.0, 2);
                        if (distanceKm < 0.1) distanceKm = 0.1;
                        return (distanceKm, "OSRM_Route");
                    }
                }
            }
            catch (Exception ex)
            {
                _logger.LogWarning(ex, "Không gọi được OSRM API, chuyển sang HaversineFallback.");
            }

            //  Fallback: Haversine x hệ số đường bộ 1.25 (ghi rõ phương pháp trong kết quả)
            double straightKm = CalculateHaversineKm(pickupLat, pickupLng, deliveryLat, deliveryLng);
            double fallbackKm = Math.Round(Math.Max(0.1, straightKm * RoadFactorFallback), 2);
            return (fallbackKm, "HaversineFallback");
        }

        private static double CalculateHaversineKm(double lat1, double lon1, double lat2, double lon2)
        {
            double dLat = DegreesToRadians(lat2 - lat1);
            double dLon = DegreesToRadians(lon2 - lon1);

            double a = Math.Sin(dLat / 2) * Math.Sin(dLat / 2) +
                       Math.Cos(DegreesToRadians(lat1)) * Math.Cos(DegreesToRadians(lat2)) *
                       Math.Sin(dLon / 2) * Math.Sin(dLon / 2);

            double c = 2 * Math.Atan2(Math.Sqrt(a), Math.Sqrt(1 - a));
            return EarthRadiusKm * c;
        }

        private static double DegreesToRadians(double deg) => deg * (Math.PI / 180.0);
    }
}
