using Delivery_Application.DTOs.Pricing;
using Delivery_Application.Interfaces;
using Delivery_Domain.Interfaces;
using Delivery_Infrastructure.Persistence.Scaffolding;

namespace Delivery_Application.Services
{
    public class DeliveryPricingService : IDeliveryPricingService
    {
        private readonly IDeliveryPricingRepository _pricingRepository;
        private readonly IDistanceCalculationService _distanceCalculationService;

        public DeliveryPricingService(
            IDeliveryPricingRepository pricingRepository,
            IDistanceCalculationService distanceCalculationService)
        {
            _pricingRepository = pricingRepository;
            _distanceCalculationService = distanceCalculationService;
        }

        public async Task<CalculateDeliveryFeeResponseDto> CalculateDeliveryFeeAsync(CalculateDeliveryFeeRequestDto request)
        {
            if (request.PickupLatitude == 0 && request.PickupLongitude == 0)
                throw new ArgumentException("Tọa độ điểm lấy hàng không hợp lệ.");

            if (request.DeliveryLatitude == 0 && request.DeliveryLongitude == 0)
                throw new ArgumentException("Tọa độ điểm giao hàng không hợp lệ.");

            var config = await _pricingRepository.GetActiveConfigAsync();
            if (config == null)
                throw new InvalidOperationException("Chưa có cấu hình phí giao hàng đang hoạt động trong hệ thống.");

            var (distanceKm, method) = await _distanceCalculationService.CalculateRouteDistanceKmAsync(
                request.PickupLatitude,
                request.PickupLongitude,
                request.DeliveryLatitude,
                request.DeliveryLongitude);

            double roundedDistanceKm = Math.Round(distanceKm, 2);
            decimal deliveryFee = Math.Round(
                config.BaseFee + ((decimal)roundedDistanceKm * config.PricePerKm),
                0,
                MidpointRounding.AwayFromZero);

            return new CalculateDeliveryFeeResponseDto
            {
                DistanceKm = roundedDistanceKm,
                BaseFee = config.BaseFee,
                PricePerKm = config.PricePerKm,
                DeliveryFee = deliveryFee,
                DistanceCalculationMethod = method
            };
        }

        public async Task<DeliveryPricingConfigDto> GetActiveConfigAsync()
        {
            var config = await _pricingRepository.GetActiveConfigAsync();
            if (config == null)
                throw new KeyNotFoundException("Chưa có cấu hình phí giao hàng đang hoạt động.");

            return MapToDto(config);
        }

        public async Task<DeliveryPricingConfigDto> UpdatePricingConfigAsync(UpdateDeliveryPricingConfigDto request)
        {
            if (request.BaseFee < 0 || request.PricePerKm < 0)
                throw new ArgumentException("Phí cơ bản và đơn giá mỗi km phải lớn hơn hoặc bằng 0.");

            var activeConfigs = await _pricingRepository.GetAllActiveConfigsAsync();
            var now = DateTime.UtcNow;

            foreach (var cfg in activeConfigs)
            {
                cfg.IsActive = false;
                cfg.UpdatedAt = now;
            }

            var newConfig = new DeliveryPricingConfig
            {
                BaseFee = request.BaseFee,
                PricePerKm = request.PricePerKm,
                IsActive = true,
                CreatedAt = now,
                UpdatedAt = now
            };

            await _pricingRepository.AddAsync(newConfig);
            await _pricingRepository.SaveChangesAsync();

            return MapToDto(newConfig);
        }

        private static DeliveryPricingConfigDto MapToDto(DeliveryPricingConfig config)
        {
            return new DeliveryPricingConfigDto
            {
                Id = config.Id,
                BaseFee = config.BaseFee,
                PricePerKm = config.PricePerKm,
                IsActive = config.IsActive,
                CreatedAt = config.CreatedAt,
                UpdatedAt = config.UpdatedAt
            };
        }
    }
}
