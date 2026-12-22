namespace Delivery_Application.Interfaces
{
    public interface IDistanceCalculationService
    {
        /// <summary>
        /// Tính khoảng cách tuyến đường thực tế (km) giữa 2 tọa độ.
        /// Ưu tiên OSRM Routing API; chỉ fallback về Haversine khi OSRM không khả dụng.
        /// </summary>
        Task<(double DistanceKm, string Method)> CalculateRouteDistanceKmAsync(
            double pickupLat,
            double pickupLng,
            double deliveryLat,
            double deliveryLng);
    }
}
